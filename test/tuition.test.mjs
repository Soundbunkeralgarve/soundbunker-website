import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { projectInput,sessionInput,sessionUrl,sessionPublic,belongsToClient } from '../api/lib/tuition.js';
import { sessions } from '../api/lib/catalog.js';
import { serviceList,effectiveBookableSession } from '../api/lib/site-services.js';
import handler from '../api/tuition.js';
import followup from '../api/tuition-followup.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('€400 buys two two-hour sessions and an included second session cannot be purchased directly',async()=>{
 assert.equal(sessions['tuition-track-package'].price,400);assert.equal(sessions['tuition-track-package'].deposit,400);
 assert.equal(sessions['tuition-track-package'].hours,2);assert.equal(sessions['tuition-track-package'].packageSessions,2);
 assert.equal(serviceList().filter(s=>s.group==='tuition').length,1);
 assert.equal(await effectiveBookableSession('tuition-package-second'),null);
});
test('brief validates the agreed package and bounds private notes',()=>{
 const good={title:'My track',daw:'Cubase',experience:'beginner',session_choice:'two_sessions',workflow:'lofty_daw',goals:'Bass house',terms:true,midi_keyboard:'Launchkey'};
 assert.equal(projectInput(good).midi_keyboard,'Launchkey');
 assert.throws(()=>projectInput({...good,terms:false}));assert.throws(()=>projectInput({...good,session_choice:'free'}));
 assert.throws(()=>projectInput({...good,workflow:'admin'}));assert.equal(projectInput({...good,goals:'a'.repeat(2500)}).goals.length,2000);
});
test('private links use intended services and recording requires consent',()=>{
 assert.equal(sessionUrl('https://eu01webcast.audiomovers.com/listen/123','audio'),'https://eu01webcast.audiomovers.com/listen/123');
 assert.throws(()=>sessionUrl('https://audiomovers.com.evil.example/listen','audio'));
 assert.throws(()=>sessionUrl('javascript:alert(1)','meeting'));assert.throws(()=>sessionUrl('https://user:pass@zoom.us/j/123','meeting'));
 assert.throws(()=>sessionInput({recording_url:'https://www.dropbox.com/s/a/test.mp4'}));
 assert.ok(sessionInput({recording_url:'https://www.dropbox.com/s/a/test.mp4',recording_consent:true}).recording_consent);
 assert.equal(sessionPublic({meeting_url:'https://zoom.us/j/1',audio_url:'x'},{status:'needs_attention'}).meeting_url,'');
 assert.equal(belongsToClient({user_id:'a'},{user_id:'b'},'same@x.com'),false);
});
test('both tuition endpoints reject unauthenticated access',async()=>{
 for(const endpoint of [handler,followup])for(const method of ['GET','POST']){
  const response={setHeader(){},end(v){this.body=JSON.parse(v)}};
  await endpoint({method,headers:{},url:'/api/tuition'},response);assert.equal(response.statusCode,401);
 }
});
test('included follow-up enforces payment, owner, one credit, calendar confirmation and private grants in Postgres',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create table public.profiles(id uuid primary key,role text);create table public.vouchers(id uuid primary key,code text,status text,expires_at timestamptz,remaining_eur numeric,amount_eur numeric);`);
  const adminSql=read('SUPABASE_ADMIN_PORTAL_21_SEPT_2026.sql');
  const end=adminSql.indexOf('end $$;',adminSql.indexOf('create or replace function public.reserve_site_booking'))+7;
  await db.exec(adminSql.slice(0,end));
  await db.exec(read('SUPABASE_ONE_TO_ONE.sql'));
  await db.exec('grant usage on schema public,auth to service_role;grant all on all tables in schema public to service_role;');
  const owner='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',other='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',root='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  await db.query('insert into auth.users values($1),($2)',[owner,other]);
  await db.query("insert into bookings(id,user_id,service_id,status,stripe_session_id,total_eur,paid_eur,start_at,customer_name,customer_email) values($1,$2,'tuition-track-package','confirmed','cs_test_package',400,400,'2099-01-01T10:00:00Z','Client','client@example.com')",[root,owner]);
  await db.exec('set role service_role');
  const reserve=(user,date='2099-01-02',time='10:00')=>db.query('select to_jsonb(public.reserve_tuition_followup($1,$2,$3,$4)) as booking',[root,user,date,time]);
  await assert.rejects(reserve(other),/paid, confirmed/);
  await assert.rejects(reserve(owner,'2098-01-01'),/after your first/);
  await assert.rejects(reserve(owner,'2099-01-02','99:00'),/available time/);
  await db.query('update bookings set paid_eur=100 where id=$1',[root]);await assert.rejects(reserve(owner),/paid, confirmed/);
  await db.query('update bookings set paid_eur=null where id=$1',[root]);await assert.rejects(reserve(owner),/paid, confirmed/);
  await db.query('update bookings set paid_eur=400 where id=$1',[root]);
  await db.query("insert into bookings(user_id,service_id,status,start_at,end_at) values($1,'other','confirmed','2099-01-04T10:00:00Z','2099-01-04T12:00:00Z')",[other]);
  await assert.rejects(reserve(owner,'2099-01-04'),/just been booked/);
  const first=(await reserve(owner)).rows[0].booking;
  assert.equal(first.service_id,'tuition-package-second');assert.equal(Number(first.total_eur),0);
  const repeated=(await reserve(owner)).rows[0].booking;assert.equal(first.id,repeated.id);
  await assert.rejects(reserve(owner,'2099-01-03'),/being confirmed/);
  await assert.rejects(db.query('select confirm_tuition_followup($1,$2,$3,null)',[root,owner,first.id]),/could not be confirmed/);
  await assert.rejects(db.query('select confirm_tuition_followup($1,$2,$3,$4)',[root,other,first.id,'calendar-id']),/paid, confirmed/);
  const confirmed=(await db.query('select to_jsonb(confirm_tuition_followup($1,$2,$3,$4)) as booking',[root,owner,first.id,'calendar-id'])).rows[0].booking;
  assert.equal(confirmed.status,'confirmed');assert.equal(confirmed.stripe_session_id,null);assert.equal(Number(confirmed.paid_eur),0);
  assert.equal((await reserve(owner,'2099-01-03')).rows[0].booking.id,first.id);
  assert.equal((await db.query('select count(*)::int as n from tuition_package_followups')).rows[0].n,1);
  await db.exec('reset role');
  const grants=(await db.query("select has_table_privilege('anon','tuition_projects','select') as anon,has_table_privilege('authenticated','tuition_sessions','select') as auth,has_function_privilege('authenticated','reserve_tuition_followup(uuid,uuid,date,text)','execute') as fn")).rows[0];
  assert.deepEqual(grants,{anon:false,auth:false,fn:false});
  const rls=(await db.query("select bool_and(relrowsecurity) as secured from pg_class where relname in ('tuition_projects','tuition_sessions','tuition_package_followups')")).rows[0];assert.equal(rls.secured,true);
 }finally{await db.close();}
});
