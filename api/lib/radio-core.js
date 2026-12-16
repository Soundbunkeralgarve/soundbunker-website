import {createHmac, timingSafeEqual} from 'node:crypto';

export class RadioError extends Error {
  constructor(status, message) { super(message); this.status=status; }
}
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const tokenPattern = /^(?:ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,250}\]$/;
function field(value,label,limit) {
  const clean = typeof value==='string' ? value.trim() : '';
  if (!clean || clean.length>limit || /[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(clean))
    throw new RadioError(400,'Enter '+label+' (1–'+limit+' characters).');
  return clean;
}
function messageId(id) {
  if(typeof id!=='string' || !uuid.test(id))throw new RadioError(400,'Invalid message.');
  return id;
}
export function reviewArgs(input){
  if(!['approve','remove','block'].includes(input.decision))throw new RadioError(400,'Select a moderation action.');
  return {id:messageId(input.id),decision:input.decision};
}
export function listenerArgs(input,ip,secret) {
  if(!['chat','studio','report','subscribe','unsubscribe'].includes(input.action))
    throw new RadioError(400,'Invalid radio action.');
  if(typeof input.clientId!=='string'||!uuid.test(input.clientId))throw new RadioError(400,'Invalid listener ID.');
  if(!secret || secret.length<32)throw new RadioError(503,'The studio is not connected yet.');
  const hash=s=>createHmac('sha256',secret).update(s).digest('hex');
  const args={authorId:hash('listener:'+input.clientId.toLowerCase()),ip:hash('address:'+ip)};
  if(input.action==='report')return {...args,id:messageId(input.id)};
  if(['subscribe','unsubscribe'].includes(input.action)){
    if(typeof input.token!=='string'||!tokenPattern.test(input.token))throw new RadioError(400,'Invalid notification token.');
    return {...args,token:input.token};
  }
  const studio=input.action==='studio';
  const name=field(input.name,'your name',40);
  const text=field(input.text,'a message',studio?800:360);
  const kind=input.kind??'message';
  if(!['message','shoutout','request'].includes(kind))throw new RadioError(400,'Invalid message type.');
  if(!studio && input.contact)throw new RadioError(400,'Contact details belong in a private studio message.');
  const contact=studio && input.contact ? field(input.contact,'contact details',160) : null;
  return {...args,name,text,kind,contact,airConsent:studio && kind==='shoutout' && input.airConsent===true};
}
export function isPoll(header,secret) {
  if(!secret||secret.length<32||typeof header!=='string')return false;
  const input=Buffer.from(header), expected=Buffer.from('Bearer '+secret);
  return input.length===expected.length && timingSafeEqual(input,expected);
}
export function checked({data,error}){
  if(error || data===null || data===undefined)throw new RadioError(503,'The studio is temporarily unavailable.');
  const errors = {
    rate:[429,'Please wait a minute before trying again.'],
    blocked:[403,'Posting is disabled for this listener.'],
    missing:[404,'That message is no longer available.'],
    conflict:[409,'That action is unavailable. Refresh the inbox.']
  };
  if(Object.hasOwn(errors,data.code))throw new RadioError(...errors[data.code]);
  return data;
}
export async function stationLive(url,request=fetch) {
  const endpoint=new URL(url);
  if(endpoint.protocol!=='https:' || endpoint.username || endpoint.password)throw new Error('Station URL');
  const res=await request(endpoint,{redirect:'error',signal:AbortSignal.timeout(6000),cache:'no-store'});
  if(!res.ok)throw new Error('Station unavailable');
  const state=await res.json();
  if(typeof state?.live?.is_live!=='boolean')throw new Error('Missing live state');
  return state.live.is_live && state.is_online!==false;
}

const boothKinds=new Set(['clock','news','weather','comedy','fact','intro','advert','ident','shoutout']);
function timeUTC(value) {
  if(typeof value!=='string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|\+00:00)$/.test(value))return NaN;
  const ms=Date.parse(value);
  return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,19)===value.slice(0,19)?ms:NaN;
}
export function boothSegments(rows) {
  const invalid=()=>{throw new RadioError(400,'Invalid presenter cues.');};
  if(!Array.isArray(rows)||rows.length>64)invalid();
  return rows.map(row=>{
    const {hosts,title,kind,starts,expires}=row||{};
    const start=timeUTC(starts), end=timeUTC(expires);
    if(!Array.isArray(hosts)||hosts.length<1||hosts.length>2||new Set(hosts).size!==hosts.length||
      !hosts.every(name=>name==='Nova'||name==='Kit')||!boothKinds.has(kind)||
      typeof title!=='string'||!title.trim()||title.length>100||/[\p{Cc}\p{Cf}<>]/u.test(title)||
      !(end>start)||end-start>900000)invalid();
    // Never store or echo internal role, scripts, media URLs or credentials.
    return {hosts,title:title.trim(),kind,starts,expires};
  }).sort((a,b)=>Date.parse(a.starts)-Date.parse(b.starts));
}
export function activeBooth(rows,now=Date.now()){
  let cue=null, next=now+2000;
  try {
    for(const segment of boothSegments(rows)){
      const from=Date.parse(segment.starts), until=Date.parse(segment.expires);
      if(from>now){next=Math.min(next,from);break;}
      if(until>now){cue=segment;next=Math.min(next,until);}
    }
  } catch {return {cue:null,ttl:0};}
  return {cue,ttl:Math.floor((next-now)/1000)};
}

export function planArgs(input) {
  const {revision,slots}=input;
  const fail=()=>{throw new RadioError(400,'Check the weekly plan and its folder names.');};
  if(!Number.isSafeInteger(revision)||revision<0||revision>2147483646||!slots||Array.isArray(slots)||typeof slots!=='object')fail();
  const out={};
  for(const [key,row] of Object.entries(slots)){
    if(!/^[0-6]-[0-4]$/.test(key)||!row||Array.isArray(row)||typeof row!=='object')fail();
    out[key]={};
    for(const [field,limit] of Object.entries({focus:80,folder:150,notes:240})){
      const val=row[field]??'';
      if(typeof val!=='string'||val.length>limit||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(val))fail();
      out[key][field]=val.trim();
    }
    if(/(?:[a-z][a-z0-9+.-]*:\/\/|www\.|^\/\/|^(?:data|mailto):)/i.test(out[key].folder))fail();
  }
  return {revision,slots:out};
}
export function airArgs(body){
  const text=field(body.text,'the approved greeting',140);
  if(/[\p{N}@<>{}[\]\\/:_\r\n]|\bwww\.|\w\.(?:com|pt|co|net|org|io|uk)\b/iu.test(text))
    throw new RadioError(400,'Use a short spoken greeting without digits, contact details or links.');
  return {id:messageId(body.id),text};
}
