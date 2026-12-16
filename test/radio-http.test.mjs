import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import * as radioCore from '../api/lib/radio-core.js';

test('radio HTTP boundaries and error redaction',async()=>{
  // The main site test command already uses --experimental-vm-modules.
  const calls=[];
  const env={SUPABASE_URL:'https://example.test',SUPABASE_SECRET_KEY:'dummy',VERCEL:'1',
    RADIO_HMAC_SECRET:'x'.repeat(48),RADIO_POLL_SECRET:'p'.repeat(50)};
  let stored=null;
  const headers={};
  const db={from:table=>{
    if(table==='radio_plan')return {
      select(){return this;},eq(){return this;},async maybeSingle(){return {data:{slots:{},revision:1,picks:{'0-1':[{title:'Testing'}]}}};}
    };
    assert.equal(table,'radio_booth');
    return {
      async upsert(row){stored=row.segments;return {error:null};},
      select(cols){assert.equal(cols,'segments');return this;},
      eq(key,value){assert.equal(key,'singleton');assert.equal(value,true);return this;},
      async maybeSingle(){return {data:stored?{segments:stored}:null};}
    };
  },rpc:async(name,body)=>{
    calls.push({name,...body});
    if(body.args?.name==='fail')return {error:{message:'do not disclose any details'}};
    return {data:{ok:true}};
  }};
  const context=vm.createContext({process:{env},Buffer,URL});
  const dependencies={
    '@supabase/supabase-js':{createClient:()=>db},
    './lib/http.js':{json:(res,data,status=200)=>({data,status}),parseJson:async req=>req.body},
    './lib/supabase-auth.js':{requireAdmin:async req=>req.headers.authorization==='Bearer admin'?{admin:db}:{error:'denied',status:403}},
    './lib/radio-core.js':radioCore,
    './lib/radio-push.js':{dispatchPush:async({manual})=>({manual})}
  };
  const entry=new vm.SourceTextModule(await readFile(new URL('../api/radio.js',import.meta.url),'utf8'),{context});
  await entry.link(spec=>{
    const mod=dependencies[spec];
    return new vm.SyntheticModule(Object.keys(mod),function(){for(const [k,v] of Object.entries(mod))this.setExport(k,v);},{context});
  });
  await entry.evaluate();
  const request=(body,authorization='',query='chat')=>entry.namespace.default({
    method:body?'POST':'GET',body,url:'/api/radio?action='+query,
    headers:{authorization,'content-type':'application/json','x-forwarded-for':'192.0.2.9'}
  },{setHeader(k,v){headers[k]=v;}});
  const now=Date.now();
  const cue={hosts:['Kit','Nova'],title:'Studio news',kind:'news',
    starts:new Date(now-30000).toISOString(),expires:new Date(now+30000).toISOString()};
  const write={action:'booth',segments:[{...cue,role:'sensitive',contact:'private'},{
    ...cue,title:'Upcoming',starts:new Date(now+60000).toISOString(),expires:new Date(now+90000).toISOString()}]};
  const pollToken='Bearer '+env.RADIO_POLL_SECRET;
  const readBooth=()=>request(undefined,'','booth');
  assert.equal((await readBooth()).data.cue,null);
  assert.equal((await request(write)).status,403);
  assert.equal((await request(write,'Bearer admin')).status,403);
  assert.equal(stored,null);
  assert.equal((await request({...write,segments:[{...cue,hosts:['unknown']}]},pollToken)).status,400);
  assert.equal((await request(write,pollToken)).status,200);
  assert.equal(headers['Cache-Control'],'private, no-store');
  assert.deepEqual(stored[0],cue);
  const output=await readBooth();
  assert.equal(output.data.ok,true);
  assert.deepEqual(output.data.cue,cue);
  assert.match(headers['Cache-Control'],/s-maxage=2/);
  assert.equal((await request(undefined,'Bearer admin','booth')).status,200);
  assert.equal(headers['Cache-Control'],'private, no-store');
  assert.equal((await request({action:'booth',segments:[]},pollToken)).status,200);
  assert.equal((await readBooth()).data.cue,null);

  const studio={name:'Test',text:'Hi',clientId:randomUUID(),action:'studio',contact:'listener@example.test'};
  assert.equal((await request(studio)).status,503);
  assert.equal((await request(undefined,'','desk')).status,403);
  assert.equal((await request({action:'review'})).status,403);
  assert.equal((await request({action:'alert'})).status,403);
  assert.equal((await request({action:'poll'},'Bearer admin')).status,403);
  assert.equal((await request({action:'edition'},'Bearer admin')).status,403);
  assert.equal((await request({action:'poll'},'Bearer '+env.RADIO_POLL_SECRET)).data.manual,false);
  assert.equal((await request({action:'alert'},'Bearer admin')).data.manual,true);
  assert.equal(calls.length,0);
  env.RADIO_MESSAGING_ENABLED='true';
  for(const action of ['claim','desk','tickets','signal','maintain','chat-feed'])assert.equal((await request({...studio,action})).status,400);
  assert.equal((await request({...studio,action:'chat'})).status,400);
  assert.equal(calls.length,0);
  assert.equal((await request(studio)).status,200);
  assert.equal(calls[0].op,'studio');
  assert.equal(calls[0].args.contact,studio.contact);
  assert.equal((await request(undefined,'','chat')).status,200);
  assert.equal(calls[1].op,'chat-feed');
  assert.equal((await request(undefined,'Bearer admin','desk')).status,200);
  assert.equal(calls[2].op,'desk');
  const error=await request({...studio,name:'fail'});
  assert.equal(error.status,503);
  assert.ok(!JSON.stringify(error).includes('disclose'));
  assert.ok(!JSON.stringify(error).includes(studio.contact));
  for(const req of [{action:'air'},{action:'plan'},{action:'shoutouts'}])
    assert.equal((await request(req)).status,403);
  assert.equal((await request(undefined,'','plan')).status,403);
  assert.equal((await request(undefined,'Bearer admin','plan')).data.picks['0-1'][0].title,'Testing');
  assert.equal((await request({action:'plan',slots:{},revision:0},'Bearer admin')).status,200);
  assert.equal(calls.at(-1).op,'save-plan');
  assert.equal((await request({action:'shoutouts'},'Bearer admin')).status,403);
  assert.equal((await request({action:'shoutouts'},pollToken)).status,200);
  assert.equal(calls.at(-1).op,'shoutouts');
});
