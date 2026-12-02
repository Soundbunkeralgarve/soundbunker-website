import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';

const source = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const actor = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const other = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const event = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const tier = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const order = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const ticket = '11111111-1111-4111-8111-111111111111';

test('a running multi-day event admits once online and via its reserved Hub until its real finish', async () => {
  const db = new PGlite();
  try {
    await db.exec(source('test/fixtures/offline-scanner-schema.sql'));
    await db.exec('ALTER TABLE sb_events ADD COLUMN ends_at timestamptz, ADD COLUMN beta_test_expires_at timestamptz');
    await db.exec(source('SUPABASE_TICKETBUNKER_OFFLINE_SCANNER.sql'));
    await db.exec(source('SUPABASE_TICKETBUNKER_REVIEW_OFFLINE_WINDOW.sql'));
    await db.exec(source('SUPABASE_TICKETBUNKER_MULTIDAY_CHECKIN.sql'));
    await db.query('INSERT INTO auth.users VALUES($1),($2)', [actor, other]);
    await db.query("INSERT INTO profiles(id,role) VALUES($1,'admin'),($2,'user')", [actor, other]);
    await db.query("INSERT INTO sb_events(id,title,venue,status,starts_at,ends_at) VALUES($1,'Three-day festival','Venue','published',now()-interval '48 hours',now()+interval '24 hours')", [event]);
    await db.query("INSERT INTO sb_event_tiers VALUES($1,'Weekend pass')", [tier]);
    await db.query("INSERT INTO sb_event_orders(id,status) VALUES($1,'paid')", [order]);
    await db.query('INSERT INTO sb_event_tickets(id,event_id,order_id,tier_id) VALUES($1,$2,$3,$4)', [ticket, event, order, tier]);
    const scan = async who => (await db.query('SELECT sb_checkin_event_ticket($1,$2) result', [ticket, who || actor])).rows[0].result;
    const resetTicket = () => db.query('UPDATE sb_event_tickets SET checked_in_at=null,checked_in_by=null WHERE id=$1', [ticket]);

    await assert.rejects(scan(other), /Staff access denied/);
    assert.equal((await scan()).status, 'valid', 'day-three admission remains open');
    assert.equal((await scan()).status, 'used', 'repeat entry is still rejected');
    await resetTicket();
    await db.query("UPDATE sb_event_orders SET status='refunded' WHERE id=$1", [order]);
    assert.equal((await scan()).status, 'invalid');
    await db.query("UPDATE sb_event_orders SET status='paid' WHERE id=$1", [order]);

    await db.query("UPDATE sb_events SET ends_at=now()-interval '1 minute' WHERE id=$1", [event]);
    assert.equal((await scan()).status, 'not_open', 'a finished long event cannot admit');
    await db.query("UPDATE sb_events SET starts_at=now()+interval '19 hours',ends_at=now()+interval '3 days' WHERE id=$1", [event]);
    assert.equal((await scan()).status, 'not_open', 'the original opening boundary is retained');
    await db.query("UPDATE sb_events SET starts_at=now()-interval '20 hours',ends_at=now()-interval '18 hours' WHERE id=$1", [event]);
    assert.equal((await scan()).status, 'valid', 'the existing ordinary-event grace window is retained');
    await resetTicket();
    await db.query("UPDATE sb_events SET starts_at=now()-interval '48 hours',ends_at=now()+interval '24 hours' WHERE id=$1", [event]);

    const prepare = async (device, hub) => (await db.query('SELECT tb_prepare_offline_scanner($1,$2,$3,null,1,$4) result', [event, actor, device.repeat(64), hub])).rows[0].result;
    const hub = await prepare('a', true);
    assert.ok(Date.parse(hub.expiresAt) > Date.now() + 23 * 3600000);
    assert.equal(hub.tickets.length, 1);
    await assert.rejects(scan(), /local check-in hub/, 'online entry cannot bypass reserved Hub ownership');
    const synced = (await db.query('SELECT tb_sync_offline_scanner($1,$2,$3,$4::jsonb,true) result', [hub.claimId, actor, 'a'.repeat(64), JSON.stringify([{id: ticket, at: hub.createdAt, staffId: actor}])])).rows[0].result;
    assert.deepEqual(synced.accepted, [ticket]);
    assert.equal((await scan()).status, 'used');
    await resetTicket();
    const lane = await prepare('b', false);
    assert.ok(Date.parse(lane.expiresAt) <= Date.now() + 12 * 3600000, 'standalone permits keep the 12-hour limit');
    await db.query('SELECT tb_sync_offline_scanner($1,$2,$3,\'[]\'::jsonb,true)', [lane.claimId, actor, 'b'.repeat(64)]);

    await db.query("UPDATE sb_events SET internal_free_test=true,starts_at=now()-interval '10 days',ends_at=null,test_expires_at=now()+interval '1 hour' WHERE id=$1", [event]);
    assert.equal((await scan()).status, 'valid', 'an explicitly open private rehearsal still works');
    await resetTicket();
    await db.query("UPDATE sb_events SET test_expires_at=now()-interval '1 minute' WHERE id=$1", [event]);
    assert.equal((await scan()).status, 'not_open');
    await assert.rejects(prepare('c', true), /not open for offline entry/);
  } finally {
    await db.close();
  }
});
