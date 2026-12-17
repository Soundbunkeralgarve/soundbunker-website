import {createHash,timingSafeEqual} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {requireUser} from './lib/supabase-auth.js';
import {json,parseJson,validEmail} from './lib/http.js';
import {alertSettings,watch} from './lib/dj-alerts.js';

const SLOTS='sbfm_dj_slots',AUDIO='sbfm_dj_audio',CTRL='sbfm_dj_control';
const FIELDS='id,email,name,title,begins,finishes,state,seq,received,first_live,assigned_id';
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const BYTES=96012;
class Issue extends Error {
  constructor(status,message){super(message);this.status=status}
}
function ensure(ok,status=400,message='Invalid request.'){
  if(!ok)throw new Issue(status,message);
}
function required(value,max){
  const s=typeof value==='string'?value.trim():'';
  ensure(s&&s.length<=max&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(s));
  return s;
}
function slotId(value){
  ensure(typeof value==='string'&&UUID.test(value));
  return value.toLowerCase();
}
function number(value){
  ensure(/^[1-9]\d{0,9}$/.test(value||'')&&+value<=2147483647);
  return +value;
}
const missing='This slot or audio block is no longer available.';
const inactive='The slot is closed. Check your booking and the studio clock.';
const changed='The signal changed. Refresh the slot and try again.';
const denied='Studio access required.';
function checked({error,data}){
  if(error?.code==='23P01')throw new Issue(409,'That time overlaps an existing slot. Choose a free time.');
  if(error?.code==='23505')throw new Issue(409,'Another input is sending. Check your other devices.');
  if(error)throw new Issue(503,'The booth is temporarily unavailable. Please retry.');
  return data;
}
const one=async q=>checked(await q.maybeSingle());
const assigned=(x,u)=>x.email===u.email&&(!x.assigned_id||x.assigned_id===u.id);
const fresh=(x,t)=>x.seq>0&&x.received!=null&&x.received>t-8000&&x.received<=t+1000;
const open=(x,t)=>x&&x.state!=='cancelled'&&x.finishes>t;
const live=(x,t)=>open(x,t)&&x.state==='live'&&x.begins<=t&&fresh(x,t)&&Number.isInteger(x.first_live)&&x.first_live>0;
const describe=x=>({id:x.id,name:x.name,title:x.title,start:x.begins,end:x.finishes,seq:x.seq,last:x.received});
const cleanup=async db=>checked(await db.from(AUDIO).delete().lt('stamp',Date.now()-20000));
const getSlot=(db,id)=>one(db.from(SLOTS).select(FIELDS).eq('id',id).neq('state','cancelled').gt('finishes',Date.now()));
async function context(req,asInput=false){
  ensure(/^Bearer [^\s]+$/.test(req.headers.authorization||''),401,'Please sign in.');
  const auth=await requireUser(req,{loadProfile:false});
  ensure(!auth.error,auth.status||401,'Please sign in again.');
  const {admin:db,user}=auth;
  ensure(user?.email_confirmed_at&&user.email&&user.id&&!user.is_anonymous,403,'Verify your SoundBunker email before opening the booth.');
  const who={db,id:user.id,email:user.email.trim().toLowerCase()};
  // Sending never requires or confers producer rights.
  if(asInput)return {...who,owner:false};
  const ctrl=await one(db.from(CTRL).select('owner_id').eq('singleton',true));
  ensure(ctrl?.owner_id,503,'Station owner unavailable.');
  const owner=ctrl.owner_id===user.id&&(await one(db.from('profiles').select('role').eq('id',user.id)))?.role==='admin';
  return {...who,owner};
}
async function relayAccess(req){
  const key=req.headers['x-sbfm-relay'];
  ensure(typeof key==='string'&&key.length>0&&key.length<=512,403,denied);
  const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  const ctrl=await one(db.from(CTRL).select('relay_hash').eq('singleton',true));
  ensure(/^[a-f0-9]{64}$/i.test(ctrl?.relay_hash||'')&&timingSafeEqual(
    Buffer.from(ctrl.relay_hash,'hex'),createHash('sha256').update(key).digest()),403,denied);
  return db;
}
function validBlock(b){
  return Buffer.isBuffer(b)&&b.length===BYTES&&b.toString('latin1',0,4)==='SBD1'&&b[6]<=88&&b[10]<=88&&!b[7]&&!b[11];
}
async function readBlock(req){
  ensure(/^application\/octet-stream(?:;|$)/i.test(req.headers['content-type']||''),415,'Use binary DJ audio.');
  ensure(!req.headers['content-length']||Number(req.headers['content-length'])===BYTES);
  let b=req.body;
  if(b instanceof Uint8Array)b=Buffer.from(b);
  else if(b==null){
    const chunks=[];let length=0;
    for await(const part of req){
      length+=part.length;
      ensure(length<=BYTES,413,'Audio block too long.');
      chunks.push(Buffer.from(part));
    }
    b=Buffer.concat(chunks);
  }
  ensure(validBlock(b),400,'Invalid DJ audio block.');
  return b;
}
async function serve(db,id,n,relay,res){
  // Read the payload first, then authorise against fresh slot state. A cut,
  // stop, expiry or new handover invalidates any older in-flight request.
  const block=await one(db.from(AUDIO).select('payload,stamp').eq('slot_id',id).eq('n',n).gte('stamp',Date.now()-15000));
  ensure(block,404,missing);
  const x=await getSlot(db,id),t=Date.now();
  ensure(open(x,t)&&fresh(x,t)&&t>=x.begins-900000&&n<=x.seq&&n>x.seq-8&&block.stamp>=t-15000&&block.stamp<=x.received,404,missing);
  if(relay)ensure(live(x,t)&&n>=x.first_live&&block.stamp>=x.begins,404,missing);
  const bytes=Buffer.from(block.payload,'base64');
  ensure(validBlock(bytes),404,missing);
  res.setHeader('Content-Type','application/octet-stream');
  res.setHeader('Content-Length',String(bytes.length));
  res.statusCode=200;
  res.end(bytes);
}
async function relay(req,res,q){
  const db=await relayAccess(req);
  if(q.has('id')||q.has('seq'))return serve(db,slotId(q.get('id')),number(q.get('seq')),true,res);
  const t=Date.now();
  const [x]=await Promise.all([one(db.from(SLOTS).select(FIELDS).eq('state','live').lte('begins',t).gt('finishes',t).gt('received',t-8000)),cleanup(db)]);
  const now=Date.now();
  return json(res,{now,slot:live(x,now)?{...describe(x),first:x.first_live}:null});
}
async function list(u){
  let query=u.db.from(SLOTS).select(FIELDS).neq('state','cancelled').gt('finishes',Date.now());
  if(!u.owner)query=query.eq('email',u.email);
  const [rows]=await Promise.all([query.order('begins'),cleanup(u.db)]);
  const now=Date.now();
  return {now,owner:u.owner,slots:checked(rows).filter(x=>open(x,now)&&(u.owner||assigned(x,u))).map(x=>({
    ...describe(x),state:live(x,now)?'live':'standby',...(u.owner?{email:x.email}:{})
  }))};
}
async function book(u,body){
  ensure(u.owner,403,denied);
  const email=required(body.email,254).toLowerCase(),name=required(body.name,60),title=required(body.title,100);
  const {start,end}=body,t=Date.now();
  ensure(validEmail(email),400,'Enter the DJ’s verified account email.');
  ensure(Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=t-60000&&start<=t+31622400000&&end-start>=300000&&end-start<=14400000&&(end-start)%60000===0,400,'Choose a start within one year and a duration of 5 to 240 minutes.');
  const x=await one(u.db.from(SLOTS).insert({email,name,title,begins:start,finishes:end}).select('id'));
  ensure(x,409,changed);
  return {ok:true,id:x.id};
}
function update(db,x,values,t){
  let q=db.from(SLOTS).update(values).eq('id',x.id).eq('state',x.state).eq('seq',x.seq)
    .eq('begins',x.begins).eq('finishes',x.finishes).gt('finishes',t);
  for(const k of ['received','assigned_id','first_live'])q=x[k]==null?q.is(k,null):q.eq(k,x[k]);
  return q;
}
async function sendAudio(u,id,b){
  const db=u.db;
  const [x]=await Promise.all([getSlot(db,id),cleanup(db)]);
  const t=Date.now();
  ensure(open(x,t)&&assigned(x,u),403,'Only the assigned DJ can send audio.');
  ensure(x.begins<=t+900000,409,inactive);
  ensure(x.received==null||x.received<=t-600,429,'Audio arrived too quickly. Check for another open booth.');
  const seq=x.seq+1;
  // The unique key reserves this position. Only the slot update makes the
  // block visible to readers. Never advance past a failed insert.
  checked(await db.from(AUDIO).insert({slot_id:id,n:seq,stamp:t,payload:b.toString('base64')}));
  let committed=false;
  try{
    let row=x;
    for(let attempt=0;attempt<3;attempt++){
      const at=Date.now();
      ensure(open(row,at)&&assigned(row,u)&&row.seq===x.seq&&row.received===x.received&&at-t<7000,409,changed);
      const stayLive=live(row,at);
      const patch={seq,received:t,assigned_id:u.id,state:stayLive?'live':'standby',first_live:stayLive?row.first_live:null};
      const done=await one(update(db,row,patch,at).eq('email',u.email).lte('begins',at+900000).select('id'));
      if(done){committed=true;break}
      row=await getSlot(db,id);
    }
    ensure(committed,409,changed);
  }finally{
    if(!committed)await db.from(AUDIO).delete().eq('slot_id',id).eq('n',seq).eq('stamp',t);
  }
  if(seq>8)checked(await db.from(AUDIO).delete().eq('slot_id',id).lte('n',seq-8));
  return {ok:true,seq};
}
async function control(u,action,id){
  const db=u.db;
  ensure(action==='stop'||u.owner,403,denied);
  for(let attempt=0;attempt<3;attempt++){
    const x=await getSlot(db,id),t=Date.now();
    ensure(open(x,t),404,missing);
    if(action==='stop')ensure(assigned(x,u),403,'Only the assigned DJ can stop sending.');
    if(action==='live'){
      ensure(x.begins<=t,409,'Wait for the scheduled start.');
      ensure(fresh(x,t),409,'Wait for a fresh DJ signal.');
      if(live(x,t))return {ok:true};
    }
    const clear=action==='cancel'||action==='stop';
    // Skip the block spanning the producer’s take so private soundcheck
    // material cannot enter the relay.
    const patch={state:action==='cancel'?'cancelled':action==='live'?'live':'standby',first_live:action==='live'?x.seq+2:null};
    // Producer cuts are intentional. A DJ disappearing or stopping early
    // leaves this take armed, even if they reconnect before the next check.
    if(action==='standby')patch.push_muted=true;
    if(action==='live'){patch.push_muted=false;patch.push_take=t}
    // Invalidate an upload that reserved seq+1 concurrently, even if
    // received was null when the user stopped their very first block.
    if(clear){patch.received=null;patch.seq=x.seq+1}
    let q=update(db,x,patch,t);
    if(action==='live')q=q.lte('begins',t).gt('received',t-8000);
    if(action==='stop')q=q.eq('email',u.email);
    if(!await one(q.select('id')))continue;
    if(clear)checked(await db.from(AUDIO).delete().eq('slot_id',id).lte('n',x.seq+1));
    return {ok:true};
  }
  throw new Issue(409,changed);
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  try{
    ensure(['GET','POST'].includes(req.method),405,'Use GET or POST.');
    const q=new URL(req.url,'https://www.soundbunker.pt').searchParams;
    const action=q.get('action');
    if(action==='watch')return await watch(req,res);
    if(req.method==='GET'&&action==='relay')return await relay(req,res,q);
    const u=await context(req,req.method==='POST'&&action==='audio');
    if(req.method==='GET'){
      if(action==='alerts')return await alertSettings(u,null,res);
      if(action==='monitor'){
        ensure(u.owner,403,denied);
        return await serve(u.db,slotId(q.get('id')),number(q.get('seq')),false,res);
      }
      ensure(!action||action==='list');
      return json(res,await list(u));
    }
    if(action==='audio')return json(res,await sendAudio(u,slotId(q.get('id')),await readBlock(req)));
    ensure(!action);
    ensure(/^application\/json(?:;|$)/i.test(req.headers['content-type']||''),415,'Send JSON.');
    ensure(Number(req.headers['content-length']||0)<=4096,413,'Request too long.');
    const body=await parseJson(req).catch(()=>null);
    ensure(body&&typeof body==='object'&&!Array.isArray(body)&&Buffer.byteLength(JSON.stringify(body))<=4096);
    if(body.action==='book')return json(res,await book(u,body));
    if(body.action==='subscribe'||body.action==='unsubscribe')return await alertSettings(u,body,res);
    ensure(['live','standby','cancel','stop'].includes(body.action));
    return json(res,await control(u,body.action,slotId(body.id)));
  }catch(e){
    if(e instanceof Issue)return json(res,{error:e.message},e.status);
    return json(res,{error:'Studio unavailable. Refresh and retry.'},503);
  }
}
