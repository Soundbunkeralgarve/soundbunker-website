import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {SourceTextModule,SyntheticModule} from 'node:vm';
import {createHmac,randomUUID} from 'node:crypto';
import {test} from 'node:test';

const source=await readFile(new URL('../api/partner-network.js',import.meta.url),'utf8');
const modules={
  '@supabase/supabase-js':{createClient:()=>{throw Error('Unexpected real DB')}},
  'node:crypto':{createHmac,randomUUID},
  './lib/http.js':{json:(res,payload,status=200)=>{res.statusCode=status;res.end(JSON.stringify(payload));},validEmail:s=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)},
  './lib/supabase-auth.js':{requireAdmin:async()=>({error:'Not signed in',status:401})}
};
const module=new SourceTextModule(source);
await module.link(async spec=>{const values=modules[spec];if(!values)throw Error('Unexpected dependency '+spec);return new SyntheticModule(Object.keys(values),function(){for(const [k,v] of Object.entries(values))this.setExport(k,v);});});
await module.evaluate();
const {createPartnerHandler,cleanApplication}=module.namespace;
const valid=()=>({business_name:'Test company',contact_name:'Test Contact',email:'test@example.com',kind:'Freelancer',categories:['Video & photography'],region:'Algarve',description:'Video production',consent:true,request_id:randomUUID()});
const env={SUPABASE_URL:'https://example.invalid',SUPABASE_SECRET_KEY:'test-only-not-real',NODE_ENV:'production'};
const response=()=>({statusCode:0,headers:{},setHeader(k,v){this.headers[k]=v;},end(raw){this.payload=JSON.parse(raw);}});
async function request(handler,body,action='apply',options={}){const res=response();await handler({method:'POST',query:{action},headers:{origin:'https://www.soundbunker.pt','content-type':'application/json'},body,...options},res);return res;}
test('valid application is cleaned; invalid categories, consent and URLs are rejected',()=>{assert.equal(cleanApplication(valid()).email,'test@example.com');assert.throws(()=>cleanApplication({...valid(),consent:false}));assert.throws(()=>cleanApplication({...valid(),categories:['No such category']}));assert.throws(()=>cleanApplication({...valid(),website:'javascript:alert(1)'}));});
test('public applications only write an unapproved submitted record; ignore malicious status and notes',async()=>{let row;const db={rpc:async()=>({data:true}),from:()=>({insert:async value=>{row=value;return {error:null};}})};const handler=createPartnerHandler({env,database:()=>db});const result=await request(handler,{...valid(),status:'approved',admin_notes:'injected',source:'prospect'});assert.equal(result.statusCode,201);assert.equal(row.status,'submitted');assert.equal(row.source,'application');assert.equal(row.admin_notes,undefined);assert.equal(typeof row.consent_at,'string');});
test('origin, consent and request size are checked before database use',async()=>{const handler=createPartnerHandler({env,database:()=>{throw Error('DB should not be called');}});assert.equal((await request(handler,valid(),'apply',{headers:{origin:'https://other.invalid','content-type':'application/json'}})).statusCode,403);assert.equal((await request(handler,{...valid(),consent:false})).statusCode,400);assert.equal((await request(handler,{...valid(),description:'x'.repeat(20000)})).statusCode,413);});
test('rate limit blocks creation, and duplicate requests are idempotent',async()=>{const blocked=createPartnerHandler({env,database:()=>({rpc:async()=>({data:false}),from:()=>{throw Error('must not insert');}})});assert.equal((await request(blocked,valid())).statusCode,429);const duplicate=createPartnerHandler({env,database:()=>({rpc:async()=>({data:true}),from:()=>({insert:async()=>({error:{code:'23505'}})})})});assert.equal((await request(duplicate,valid())).statusCode,201);});
test('admin endpoints require admin session; approval must have agreed rates, coverage and vetting notes',async()=>{let called=0;const denied=createPartnerHandler({env,authenticate:async()=>({error:'Admin access required',status:403}),database:()=>{throw Error('unexpected');}});assert.equal((await request(denied,valid(),'admin-create')).statusCode,403);const approved=createPartnerHandler({env,authenticate:async()=>({admin:{from:()=>{called++;throw Error('unexpected write');}}})});assert.equal((await request(approved,{id:randomUUID(),status:'approved',updated_at:new Date().toISOString(),admin_notes:''},'admin-update')).statusCode,400);assert.equal(called,0);});
