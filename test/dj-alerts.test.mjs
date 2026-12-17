import test from 'node:test';
import assert from 'node:assert/strict';
import {createECDH,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import webPush from 'web-push';
import {alertSettings,checkedSubscription,sendAlerts,cronAccess} from '../api/lib/dj-alerts.js';
import radio from '../api/radio-dj.js';
import watch from '../api/dj-watch.js';

const token='only-a-test:AAAAAAAAA-0123456789';
const keys={auth:randomBytes(16).toString('base64url'),p256dh:createECDH('prime256v1').generateKeys('base64url')};
const subscription={endpoint:'https://web.push.apple.com/'+token,keys};
function response(){
  return {setHeader(){},end(s){this.payload=JSON.parse(s)}};
}
test('push endpoints and keys are constrained, including the new FCM route',()=>{
  for(const path of ['web.push.apple.com/','fcm.googleapis.com/fcm/send/','fcm.googleapis.com/wp/','updates.push.services.mozilla.com/wpush/v2/']){
    const endpoint='https://'+path+token;
    assert.deepEqual(checkedSubscription({endpoint,keys,extra:true}),{endpoint,keys});
  }
  for(const endpoint of ['https://localhost/'+token,'http://web.push.apple.com/'+token,'https://web.push.apple.com.example.org/'+token,
    'https://web.push.apple.com@localhost/'+token,'https://web.push.apple.com:8080/'+token,
    'https://fcm.googleapis.com/'+token,subscription.endpoint+'?extra=1',subscription.endpoint+'#x',subscription.endpoint+'/../foo']){
    assert.equal(checkedSubscription({endpoint,keys}),null);
  }
  for(const invalid of [{},{...keys,auth:keys.auth+'='},{...keys,p256dh:Buffer.from([4,...new Uint8Array(64)]).toString('base64url')}]){
    assert.equal(checkedSubscription({...subscription,keys:invalid}),null);
  }
});
test('auth is fail-closed for both cron routes, anonymous visitors and guest DJs',async()=>{
  for(const [auth,secret] of [['Bearer undefined',undefined],['Bearer ',''],['Bearer different','secret'],['secret','secret']]){
    assert.equal(cronAccess(auth,secret),false);
  }
  assert.equal(cronAccess('Bearer example','example'),true);
  for(const [handler,url] of [[watch,'/api/dj-watch'],[radio,'/api/radio-dj?action=watch'],[radio,'/api/radio-dj?action=alerts']]){
    const res=response();
    await handler({method:'GET',headers:{},url},res);
    assert.equal(res.statusCode,401);
  }
  for(const body of [null,{action:'subscribe',subscription},{action:'unsubscribe',subscription}]){
    const res=response();
    await alertSettings({owner:false},body,res);
    assert.equal(res.statusCode,403);
  }
});
test('test push is validated before opt-in. Server-only claims contain no private message content',async t=>{
  const pushed=[],devices=[],changes=[],seed=randomBytes(32).toString('hex');
  let delivery=201;
  t.mock.method(webPush,'sendNotification',async(sub,payload,opts)=>{
    const req=webPush.generateRequestDetails(sub,payload,opts);
    assert.ok(req.headers.Authorization.startsWith('vapid '));
    assert.equal(req.body.includes(payload),false);
    if(delivery!==201)throw Object.assign(Error(sub.endpoint),{statusCode:delivery});
    pushed.push(JSON.parse(payload));
  });
  const db={
    from(table){
      if(table==='sbfm_dj_push_key')return {select:()=>({eq:()=>({single:()=>({data:{seed}})})})};
      assert.equal(table,'sbfm_dj_devices');
      return {upsert:row=>{devices.push(row);return {}},update:patch=>({match:fields=>{changes.push({fields,patch});return {}}}),
        delete:()=>({match:fields=>{changes.push({fields});return {}}})};
    },
    rpc(name){assert.equal(name,'sbfm_claim_dj_alerts');return {data:devices.map(row=>({...row,finishes:Date.now()+100000,incident:'private'}))}}
  };
  const u={db,owner:true,id:'private-owner-id'};
  async function settings(body){
    const res=response();
    await alertSettings(u,body,res);
    return res;
  }
  const {payload}=await settings(null);
  assert.deepEqual(Object.keys(payload).sort(),['ok','publicKey']);
  assert.equal(Buffer.from(payload.publicKey,'base64url').length,65);
  assert.deepEqual((await settings(null)).payload,payload);
  assert.equal((await sendAlerts(db)).sent,0);
  assert.equal((await settings({action:'subscribe',subscription:{}})).statusCode,400);
  assert.equal(pushed.length,0);
  delivery=401;
  const fail=await settings({action:'subscribe',subscription});
  assert.equal(fail.statusCode,502);
  assert.equal(JSON.stringify(fail.payload).includes(token),false);
  assert.equal(devices.length,0);
  delivery=201;
  assert.equal((await settings({action:'subscribe',subscription})).payload.ok,true);
  assert.equal(pushed.length,1);
  assert.equal(pushed[0].kind,'test');
  assert.equal((await sendAlerts(db)).sent,1);
  assert.equal(pushed[1].kind,'interruption');
  assert.doesNotMatch(JSON.stringify(pushed),/private|only-a-test/);
  delivery=503;
  assert.equal((await sendAlerts(db)).retry,1);
  assert.equal(changes[0].patch.last_incident,null);
  delivery=410;
  assert.equal((await sendAlerts(db)).expired,1);
  assert.equal(changes[1].fields.last_incident,'private');
  assert.equal((await settings({action:'unsubscribe',subscription})).payload.ok,true);
  assert.equal(changes[2].fields.owner_id,u.id);
  assert.equal(pushed.length,2);
});
test('database claims only one warning per opted-in device per missed start or dropped take',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec(`create role service_role bypassrls; create role authenticated; create role anon;
    create table profiles (id uuid primary key, role text);
    create table sbfm_dj_control (owner_id uuid,singleton boolean);
    create table sbfm_dj_slots (id uuid default gen_random_uuid(),begins bigint,finishes bigint,received bigint,state text);
    grant select on profiles,sbfm_dj_slots,sbfm_dj_control to service_role;
    insert into profiles values(gen_random_uuid(),'admin');
    insert into sbfm_dj_control select id,true from profiles;`);
  const sql=await readFile(new URL('../db/dj-alerts.sql',import.meta.url),'utf8');
  await db.exec(sql);await db.exec(sql);
  for(const role of ['anon','authenticated']){
    await db.exec('set role '+role);
    for(const source of ['sbfm_dj_push_key','sbfm_dj_devices','sbfm_claim_dj_alerts()']){
      await assert.rejects(db.exec('select * from '+source),/permission denied/);
    }
    await db.exec('reset role');
  }
  const ms='floor(extract(epoch from statement_timestamp())*1000)::bigint';
  async function claims(n){
    await db.exec('set role service_role');
    const {rows}=await db.query('select * from public.sbfm_claim_dj_alerts()');
    assert.equal(rows.length,n);
    await db.exec('reset role');
  }
  const change=async(fields,n)=>{await db.exec('update sbfm_dj_slots set '+fields);await claims(n)};
  await db.exec(`insert into sbfm_dj_slots (begins,finishes,state) values (${ms}-100000,${ms}+500000,'standby')`);
  await claims(0);
  await db.exec(`insert into sbfm_dj_devices(owner_id,fingerprint,subscription) select id,repeat('a',64),'{}' from profiles`);
  await change('begins='+ms+'-1000',0);
  await change('begins='+ms+'-100000',1);
  await claims(0);
  await change("state='live',push_take=1,received="+ms,0);
  await change('received='+ms+'-10000',1);
  await change("state='standby',received=null",0);
  await change("state='standby',push_muted=true,push_take=2",0);
  await change("push_muted=false,received="+ms,1);
  await change("state='cancelled',push_take=3",0);
  await db.exec("update profiles set role='client'");
  await change("state='live',received=null",0);
  await db.exec("update profiles set role='admin'");
  await change("finishes="+ms+'-1000',0);
});
