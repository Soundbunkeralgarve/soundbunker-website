import {createECDH, ECDH, createHash, createHmac, timingSafeEqual} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {json} from './http.js';

const DEVICES='sbfm_dj_devices';
const digest=value=>createHash('sha256').update(value).digest();
const fingerprint=endpoint=>digest(endpoint).toString('hex');
const endpointPattern=/^https:\/\/(?:web\.push\.apple\.com\/|fcm\.googleapis\.com\/(?:wp|fcm\/send)\/|updates\.push\.services\.mozilla\.com\/wpush\/v[12]\/)[A-Za-z0-9_:~-]{16,1900}={0,2}$/;
const failed='Broadcast alerts are unavailable. Try again shortly.';
const denied='Studio access required.';

function data(result){
  if(result.error)throw Error(failed);
  return result.data;
}

// Only the three browser push services are destinations. Reject even an
// otherwise valid URL if it has credentials, ports, query or extra segments.
// web-push uses https.request, with no redirect following.
export function checkedSubscription(input){
  const endpoint=input?.endpoint,auth=input?.keys?.auth,p256dh=input?.keys?.p256dh;
  if(typeof endpoint!=='string'||!endpointPattern.test(endpoint))return null;
  if(typeof auth!=='string'||typeof p256dh!=='string')return null;
  const a=Buffer.from(auth,'base64url'),p=Buffer.from(p256dh,'base64url');
  if(a.length!==16||p.length!==65||p[0]!==4||a.toString('base64url')!==auth||p.toString('base64url')!==p256dh)return null;
  try{ECDH.convertKey(p,'prime256v1')}catch{return null}
  return {endpoint,keys:{auth,p256dh}};
}

async function vapid(db){
  const {seed}=data(await db.from('sbfm_dj_push_key').select('seed').eq('singleton',true).single());
  if(typeof seed!=='string'||seed.length<64)throw Error(failed);
  const curve=createECDH('prime256v1');
  for(let n=0;n<4;n++){
    const secret=createHmac('sha256',seed).update('soundbunker-fm/broadcast/vapid/v1/'+n).digest();
    try{curve.setPrivateKey(secret)}catch{continue}
    return {subject:'https://www.soundbunker.pt/radio/',privateKey:secret.toString('base64url'),
      publicKey:curve.getPublicKey('base64url','uncompressed')};
  }
  throw Error(failed);
}

async function notify(subscription,kind,vapidDetails,TTL){
  const {default:webPush}=await import('web-push');
  const body=kind==='test'?'Test notification received. You can now receive broadcast alerts.':
    'Check the DJ feed. Open Broadcast to review the handover.';
  await webPush.sendNotification(subscription,JSON.stringify({kind,title:'SoundBunker FM',body}),
    {vapidDetails,TTL,urgency:'high',timeout:6000,topic:'sb-broadcast-'+kind});
}

// The caller must pass the verified identity from radio-dj context().
export async function alertSettings(u,body,res){
  if(!u.owner)return json(res,{error:denied},403);
  const {db,id}=u;
  try{
    if(!body)return json(res,{ok:true,publicKey:(await vapid(db)).publicKey});
    const sub=checkedSubscription(body.subscription);
    if(!sub)return json(res,{error:'This browser subscription is not supported. Try Safari, Chrome or Firefox.'},400);
    const key={owner_id:id,fingerprint:fingerprint(sub.endpoint)};
    if(body.action==='unsubscribe'){
      data(await db.from(DEVICES).delete().match(key));
    }else if(body.action==='subscribe'){
      const keys=await vapid(db);
      try{await notify(sub,'test',keys,90)}
      catch{return json(res,{error:'The test notification could not be sent. Check permissions and try again.'},502)}
      data(await db.from(DEVICES).upsert({...key,subscription:sub},{onConflict:'owner_id,fingerprint'}));
    }else return json(res,{error:'Unknown alert setting.'},400);
    return json(res,{ok:true});
  }catch{return json(res,{error:failed},503)}
}

export function cronAccess(authorization,secret){
  return typeof secret==='string'&&secret.trim().length>0&&typeof authorization==='string'
    &&timingSafeEqual(digest(authorization),digest('Bearer '+secret));
}

export async function sendAlerts(db){
  // Fetch the signing key first so a transient key read error cannot waste
  // a claim. The SQL claim checks the current station owner AND admin role.
  const keys=await vapid(db);
  const claims=data(await db.rpc('sbfm_claim_dj_alerts'));
  const result={sent:0,expired:0,retry:0};
  await Promise.all(claims.map(async row=>{
    const {owner_id,fingerprint:key,incident}=row;
    const match={owner_id,fingerprint:key,last_incident:incident};
    const sub=checkedSubscription(row.subscription);
    const ttl=Math.min(90,Math.floor((row.finishes-Date.now())/1000));
    if(!(ttl>0))return;
    if(sub&&fingerprint(sub.endpoint)===key){
      try{
        await notify(sub,'interruption',keys,ttl);
        result.sent++;
        return;
      }catch(e){
        if(![404,410].includes(e.statusCode)){
          // Release only this incident for a retry on the next active check.
          data(await db.from(DEVICES).update({last_incident:null}).match(match));
          result.retry++;
          return;
        }
      }
    }
    data(await db.from(DEVICES).delete().match(match));
    result.expired++;
  }));
  return result;
}

export async function watch(req,res){
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='GET')return json(res,{error:'Use GET.'},405);
  if(!cronAccess(req.headers.authorization,process.env.CRON_SECRET))return json(res,{error:'Unauthorized'},401);
  try{
    const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,
      {auth:{persistSession:false,autoRefreshToken:false}});
    const counts=await sendAlerts(db);
    return json(res,{ok:counts.retry===0,...counts},counts.retry?503:200);
  }catch{return json(res,{error:failed},503)}
}
