import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createCreativeEnquiryHandler } from '../api/creative-enquiry.js';
const env={NODE_ENV:'production',RESEND_API_KEY:'test-key',NOTIFICATION_FROM_EMAIL:'test@example.com',SUPABASE_URL:'https://example.test',SUPABASE_SECRET_KEY:'test-secret'};
const valid={requestId:'7b85e382-f7e3-4fce-9272-3f1502f0a935',service:'Website & app design',mode:'Online / remote',name:'A & B',email:'client@example.com',brief:'Website with a client portal. <script>test</script>',date:'Flexible',location:'Online',website:''};
function setup({limit={data:true,error:null},send,settings=env}={}){
 const sent=[],calls=[];
 const handler=createCreativeEnquiryHandler({env:settings,createDatabase:()=>({rpc:async(name,args)=>{calls.push({name,args});return limit}}),sendEmail:async message=>{sent.push(message);return send?send(message):{id:'provider-test-id'}}});
 const invoke=async(body=valid,overrides={})=>{
  const req={method:'POST',headers:{origin:'https://www.soundbunker.pt','content-type':'application/json','x-forwarded-for':'203.0.113.5'},body,...overrides};
  const res={headers:{},setHeader(k,v){this.headers[k]=v},end(v){this.body=JSON.parse(v)}};
  await handler(req,res);return res;
 };
 return {invoke,sent,calls};
}
test('accepts a valid enquiry only after provider acknowledgement and sends only to the studio',async()=>{
 const x=setup();const r=await x.invoke();assert.equal(r.statusCode,200);assert.equal(r.body.ok,true);assert.equal(x.sent.length,1);
 assert.equal(x.sent[0].to,'bookings@soundbunker.pt');assert.match(x.sent[0].text,/Reply to: client@example.com/);assert.match(x.sent[0].text,/not a confirmed booking/);assert.match(x.sent[0].key,/^creative-enquiry-[a-f0-9]{64}$/);
 assert.equal(x.calls[0].name,'tb_allow_password_reset');for(const value of Object.values(x.calls[0].args))assert.match(value,/^[a-f0-9]{64}$/);
 assert.ok(!JSON.stringify(x.calls).includes('client@example.com'));assert.ok(!JSON.stringify(x.calls).includes('203.0.113.5'));
 await x.invoke();assert.equal(x.sent[0].key,x.sent[1].key);await x.invoke({...valid,brief:'Different project'});assert.notEqual(x.sent[1].key,x.sent[2].key);
});
test('accepts a Connect remote-session enquiry through the same studio-only delivery flow',async()=>{
 const x=setup();const r=await x.invoke({...valid,service:'SoundBunker Connect session',mode:'Online / remote',brief:'A remote production session to develop my track.'});
 assert.equal(r.statusCode,200);assert.equal(r.body.ok,true);assert.equal(x.sent.length,1);
 assert.equal(x.sent[0].to,'bookings@soundbunker.pt');assert.equal(x.sent[0].subject,'SoundBunker enquiry · SoundBunker Connect session');
 assert.match(x.sent[0].text,/Service: SoundBunker Connect session/);assert.match(x.sent[0].text,/Setting: Online \/ remote/);assert.match(x.sent[0].text,/not a confirmed booking/);
});

test('rejects unknown services, modes, invalid types, excessive fields and header injection before database or email',async()=>{
 for(const change of [{service:'Free cash'},{mode:'Anywhere unknown'},{name:[]},{name:'a'.repeat(121)},{brief:'a'.repeat(3001)},{email:'name@example.com\r\nBcc: victim@example.com'},{email:'<bad@example.com>'},{requestId:'not-a-uuid'},{brief:''},{location:'Town\nNewline'}]){
  const x=setup();const r=await x.invoke({...valid,...change});assert.equal(r.statusCode,400,JSON.stringify(change));assert.equal(x.sent.length,0);assert.equal(x.calls.length,0);
 }
});
test('rejects malformed or oversized bodies and honeypot submissions',async()=>{
 for(const [body,status] of [['{broken',400],['a'.repeat(17000),413],[null,400],[[],400],[{...valid,website:'spam.example'},400]]){
  const x=setup();const r=await x.invoke(body);assert.equal(r.statusCode,status);assert.equal(x.sent.length,0);assert.equal(x.calls.length,0);
 }
 const x=setup();const r=await x.invoke(valid,{headers:{origin:'https://www.soundbunker.pt','content-type':'application/json','content-length':'99999'}});assert.equal(r.statusCode,413);
});
test('rejects unsupported methods, cross-origin posts and non-JSON content',async()=>{
 const x=setup();assert.equal((await x.invoke(valid,{method:'GET'})).statusCode,405);
 for(const origin of ['https://soundbunker.pt.evil.example','null',undefined])assert.equal((await x.invoke(valid,{headers:{origin,'content-type':'application/json'}})).statusCode,403);
 assert.equal((await x.invoke(valid,{headers:{origin:'https://soundbunker.pt','content-type':'text/plain'}})).statusCode,415);assert.equal(x.sent.length,0);
});
test('fails closed for rate limits, missing configuration, unavailable counters and email errors',async()=>{
 let x=setup({limit:{data:false}});let r=await x.invoke();assert.equal(r.statusCode,429);assert.equal(r.headers['retry-after'],'3600');assert.equal(x.sent.length,0);
 x=setup({limit:{error:{message:'Unavailable'}}});r=await x.invoke();assert.equal(r.statusCode,503);assert.equal(x.sent.length,0);
 x=setup({settings:{...env,RESEND_API_KEY:''}});r=await x.invoke();assert.equal(r.statusCode,503);assert.equal(x.calls.length,0);
 for(const send of [async()=>{throw Error('Provider failure')},async()=>({}),async()=>({error:'Rejected'})]){
  x=setup({send});r=await x.invoke();assert.equal(r.statusCode,503);assert.equal(r.body.ok,undefined);assert.match(r.body.error,/could not confirm/);
 }
});

const enquiryPage = readFileSync(new URL('../creative-services.html', import.meta.url), 'utf8');
const enquiryScript = [...enquiryPage.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
 .map(match=>match[1]).find(script=>script.includes("document.querySelector('#creative-enquiry')"));
function enquiryForm(search='') {
 const events=new Map(), presets=[];
 const service={value:'',addEventListener:(type,fn)=>events.set('service:'+type,fn)},mode={value:''};
 const submit={disabled:false,textContent:'Send enquiry'},feedback={hidden:true};
 const form={elements:{service,mode},querySelector:()=>submit,addEventListener:(type,fn)=>events.set(type,fn)};
 const link={dataset:{enquireService:'Location film & audio'},addEventListener:(type,fn)=>presets.push(fn)};
 const nodes={'#year':{},'#creative-enquiry':form,'#creative-draft':feedback,'#creative-status':{},'#creative-draft-link':{}};
 let requests=0;
 runInNewContext(enquiryScript,{document:{querySelector:selector=>nodes[selector],querySelectorAll:()=>[link]},location:{search},URLSearchParams,
  fetch:()=>{requests++;throw Error('Preset must not submit an enquiry');}});
 return {service,mode,submit,feedback,events,presets,requests:()=>requests};
}
test('known Connect and private links preset the form without submitting and leave other service choices usable',()=>{
 assert.match(enquiryPage,/<option>SoundBunker Connect session<\/option>/);
 for(const [slug,service,mode]of [['connect','SoundBunker Connect session','Online / remote'],['private','Private recording & production','Private appointment at SoundBunker']]){
  const x=enquiryForm('?service='+slug);assert.equal(x.service.value,service);assert.equal(x.mode.value,mode);assert.equal(x.requests(),0);assert.equal(x.submit.disabled,false);
  x.presets[0]({});assert.equal(x.service.value,'Location film & audio');assert.equal(x.mode.value,'On location');assert.equal(x.requests(),0);
 }
 for(const search of ['', '?service=unknown','?service=__proto__','?service=%3Cscript%3E','?service=connect-extra']){
  const x=enquiryForm(search);assert.equal(x.service.value,'');assert.equal(x.mode.value,'');assert.equal(x.requests(),0);
 }
});
