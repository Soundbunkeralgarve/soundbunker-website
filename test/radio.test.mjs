import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {boothSegments,activeBooth,listenerArgs,reviewArgs,isPoll,stationLive} from '../api/lib/radio-core.js';
import {dispatchPush} from '../api/lib/radio-push.js';

const secret='testonly'.repeat(6);
const base={clientId:randomUUID(),name:'Listener',text:'Good set!',action:'chat'};
const listener=(input={})=>listenerArgs({...base,...input},'192.0.2.1',secret);
test('radio inputs fail closed and discard client-supplied privileges',async()=>{
  for(const input of [{action:'desk'},{action:'signal'},{action:'claim'},{action:'review'},{action:'poll'},
    {clientId:'invalid'},{text:''},{name:'a'.repeat(41)},{text:'b'.repeat(361)},{contact:'private'},
    {kind:'published'},{action:'report',id:'invalid'},{action:'subscribe',token:'not-a-token'}])
    assert.throws(()=>listener(input));
  const args=listener({status:'published',authorId:'forge',contact:'',role:'admin'});
  assert.equal(args.status,undefined);
  assert.equal(args.role,undefined);
  assert.notEqual(args.authorId,'forge');
  assert.equal(args.authorId,listener().authorId);
  assert.ok(!JSON.stringify(args).includes(base.clientId));
  assert.ok(!JSON.stringify(args).includes('192.0.2.1'));
  assert.throws(()=>reviewArgs({decision:'publish',id:randomUUID()}));
  assert.equal(isPoll('Bearer '+secret,secret),true);
  assert.equal(isPoll('Bearer '+secret+' ',secret),false);
  assert.equal(isPoll('Bearer undefined',undefined),false);
  const state=(value)=>stationLive('https://radio.example/api',async()=>({ok:true,json:async()=>value}));
  assert.equal(await state({live:{is_live:true}}),true);
  assert.equal(await state({live:{is_live:true},is_online:false}),false);
  await assert.rejects(state({live:{is_live:'true'}}));
});

test('Postgres roles, private isolation, premoderation, blocks, limits, one-shot push',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec('create role anon;create role authenticated;create role service_role bypassrls');
  const sql=await readFile(new URL('../db/radio.sql',import.meta.url),'utf8');
  await db.exec(sql);
  await db.exec(sql);
  async function rpc(op,args={}) {
    return (await db.query('select public.radio_dispatch($1,$2::jsonb) result',[op,JSON.stringify(args)])).rows[0].result;
  }
  for(const role of ['anon','authenticated']){
    await db.exec('set role '+role);
    await assert.rejects(rpc('desk'),/permission denied/);
    await assert.rejects(db.query('select * from public.radio_devices'),/permission denied/);
    await assert.rejects(db.query('select * from public.radio_messages'),/permission denied/);
    await db.exec('reset role');
  }
  assert.equal((await db.query("select count(*) as n from pg_class where relname like 'radio_%' and relkind='r' and relrowsecurity")).rows[0].n,5);
  await db.exec('set role service_role');
  const contact='private@example.test';
  await rpc('studio',listener({action:'studio',text:'Private only',contact}));
  await rpc('chat',listener());
  const {messages}=await rpc('desk');
  const priv=messages.find(m=>m.channel==='studio'),chat=messages.find(m=>m.channel==='chat');
  assert.equal(priv.contact,contact);
  assert.equal(chat.status,'pending');
  assert.equal(priv.status,'private');
  assert.deepEqual((await rpc('chat-feed')).messages,[]);
  assert.equal((await rpc('review',{id:priv.id,decision:'approve'})).code,'conflict');
  await assert.rejects(db.query("update public.radio_messages set status='published' where channel='studio'"),/check constraint/);
  await rpc('review',{id:chat.id,decision:'approve'});
  const feed=await rpc('chat-feed');
  assert.equal(feed.messages.length,1);
  assert.equal(feed.messages[0].text,base.text);
  assert.deepEqual(Object.keys(feed.messages[0]).sort(),['authorId','createdAt','id','name','text']);
  assert.ok(!JSON.stringify(feed).includes('Private only'));
  await rpc('report',{...listener(),id:chat.id});
  assert.equal((await rpc('chat-feed')).messages.length,0);
  assert.equal((await rpc('desk')).messages.find(m=>m.id===chat.id).status,'reported');
  await rpc('review',{id:chat.id,decision:'block'});
  assert.equal((await rpc('desk')).messages.length,0);
  assert.equal((await rpc('studio',listener())).code,'blocked');
  const other=listener({clientId:randomUUID()});
  for(let i=0;i<6;i++)assert.equal((await rpc('chat',other)).ok,true);
  assert.equal((await rpc('studio',other)).code,'rate');
  const token='ExpoPushToken[abc123456789]';
  const sub=listener({action:'subscribe',token,clientId:randomUUID()});
  await rpc('subscribe',sub);
  await rpc('subscribe',sub);
  let live=false;
  const opts={rpc,manual:true,env:{EXPO_ACCESS_TOKEN:'test',RADIO_AZURACAST_NOWPLAYING_URL:'https://test.example'},
    liveStatus:async()=>live,send:async(path,payload)=>{
      assert.equal(path,'send');assert.equal(payload.length,1);assert.equal(payload[0].to,token);assert.equal(payload[0].title,'SoundBunker FM');
      return [{status:'ok',id:'ticket1'}];
    }};
  await assert.rejects(dispatchPush(opts),/not reporting/);
  live=true;
  assert.deepEqual(await dispatchPush(opts),{ok:true,queued:1,failed:0});
  assert.equal((await db.query('select ticket from public.radio_devices')).rows[0].ticket,'ticket1');
  await assert.rejects(dispatchPush(opts),/already/);
  assert.deepEqual(await rpc('claim'),[]);
  await rpc('signal',{live:false});
  assert.equal((await rpc('signal',{live:true})).code,'duplicate');
  await rpc('unsubscribe',sub);
  assert.deepEqual((await db.query('select * from public.radio_devices')).rows,[]);
  await db.exec("update public.radio_messages set created_at=now()-interval '10 days'");
  await rpc('maintain');
  assert.deepEqual((await db.query('select * from public.radio_messages')).rows,[]);
});

test('UTC booth intervals, cache edges and host allowlist',()=>{
  const row={title:'News',hosts:['Kit'],kind:'news',starts:'2027-01-08T10:00:00.000000+00:00',expires:'2027-01-08T10:00:30Z'};
  const now=Date.parse(row.starts);
  assert.deepEqual(activeBooth([row],now-1),{cue:null,ttl:0});
  assert.deepEqual(activeBooth([row],now),{cue:row,ttl:2});
  assert.deepEqual(activeBooth([row],now+29999),{cue:row,ttl:0});
  assert.deepEqual(activeBooth([row],now+30000),{cue:null,ttl:2});
  for(const override of [{hosts:[]},{hosts:['Nova','Nova']},{hosts:['Kit','Billy']},{hosts:['Kit','Nova','Kit']},
    {expires:'2027-01-08T10:30:00Z'},{expires:row.starts},{starts:row.expires},{starts:'2027-02-31T10:00:00Z'},
    {starts:'2027-01-08T10:00:00+02:00'},{starts:'2027-01-08T10:00:00'},{kind:'unknown'},{title:'<script>'}]){
    const rows=[{...row,...override}];
    assert.throws(()=>boothSegments(rows));
    assert.equal(activeBooth(rows,now).cue,null);
  }
  assert.throws(()=>boothSegments(Array(65).fill(row)));
  assert.deepEqual(boothSegments([{...row,secret:'internal'}]),[row]);
});

test('Postgres restricts the booth to service role and permits replacing a single playlist',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec('create role anon;create role authenticated;create role service_role bypassrls');
  const sql=await readFile(new URL('../db/radio-booth.sql',import.meta.url),'utf8');
  await db.exec(sql);await db.exec(sql);
  assert.equal((await db.query("select relrowsecurity from pg_class where relname='radio_booth'")).rows[0].relrowsecurity,true);
  for(const role of ['anon','authenticated']){
    await db.exec('set role '+role);
    await assert.rejects(db.query('select * from public.radio_booth'),/permission denied/);
    await assert.rejects(db.query('insert into public.radio_booth default values'),/permission denied/);
    await db.exec('reset role');
  }
  await db.exec('set role service_role');
  const update=segments=>db.query('insert into public.radio_booth(singleton,segments) values(true,$1::jsonb) on conflict(singleton) do update set segments=excluded.segments',[JSON.stringify(segments)]);
  await update([{hosts:['Kit']}]);
  await assert.rejects(update(Array(65).fill({})),/check constraint/);
  await update([]);
  assert.deepEqual((await db.query('select * from public.radio_booth')).rows,[{singleton:true,segments:[]}]);
});

test('private show planner, revision checks and on-air consent',async t=>{
  const {planArgs,airArgs}=await import('../api/lib/radio-core.js');
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec('create role anon;create role authenticated;create role service_role bypassrls');
  for(const file of ['radio.sql','radio-programming.sql','radio-programming.sql','radio-candidates.sql','radio-candidates.sql'])
    await db.exec(await readFile(new URL('../db/'+file,import.meta.url),'utf8'));
  const rpc=async(op,args={})=>(await db.query('select public.radio_dispatch($1,$2::jsonb) result',[op,JSON.stringify(args)])).rows[0].result;
  for(const role of ['anon','authenticated']){
    await db.exec('set role '+role);
    await assert.rejects(rpc('plan'),/permission denied/);
    await assert.rejects(rpc('shoutouts'),/permission denied/);
    await assert.rejects(db.query('select * from public.radio_plan'),/permission denied/);
    await db.exec('reset role');
  }
  await db.exec('set role service_role');
  const slots={'5-3':{folder:'Guest Mixes',focus:'Breakbeat',notes:'DJ set'}};
  const payload=planArgs({revision:0,slots});
  assert.equal((await rpc('plan')).revision,0);
  assert.equal((await rpc('save-plan',payload)).revision,1);
  assert.deepEqual((await rpc('plan')).slots,slots);
  assert.equal((await rpc('save-plan',payload)).code,'conflict');
  for(const slots of [null,{'0-5':{}},{'6-0':{folder:'https://test.com'}},{'0-1':{focus:'a\nb'}}])
    assert.throws(()=>planArgs({revision:1,slots}));
  const shout={action:'studio',kind:'shoutout',contact:'nobody@example.test',text:'Sensitive original'};
  for(const row of [shout,{...shout,kind:'request',airConsent:true},{...shout,airConsent:'true'},{...shout,airConsent:true}])
    await rpc('studio',listener(row));
  assert.deepEqual((await rpc('shoutouts')).segments,[]);
  const ms=(await rpc('desk')).messages;
  const pending=ms.filter(m=>m.airStatus==='pending');
  assert.equal(pending.length,1);
  const text='Big up everyone listening in Faro!';
  for(const m of ms)if(!m.airStatus)assert.equal((await rpc('air',airArgs({id:m.id,text}))).code,'conflict');
  const id=pending[0].id;
  for(const bad of ['www.example.test','@name','test@mail.pt','123','<tag>','a'.repeat(141)])assert.throws(()=>airArgs({id,text:bad}));
  assert.equal((await rpc('air',airArgs({id,text}))).ok,true);
  assert.equal((await rpc('air',airArgs({id,text}))).code,'conflict');
  assert.deepEqual((await rpc('shoutouts')).segments,[{id:'shoutout-'+id,text}]);
  assert.deepEqual((await rpc('shoutouts')).segments,[]);
  assert.deepEqual((await rpc('chat-feed')).messages,[]);
});
