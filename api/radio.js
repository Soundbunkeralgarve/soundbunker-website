import {createClient} from '@supabase/supabase-js';
import {json,parseJson} from './lib/http.js';
import {requireAdmin} from './lib/supabase-auth.js';
import {RadioError,checked,planArgs,airArgs,isPoll,boothSegments,activeBooth,listenerArgs,reviewArgs} from './lib/radio-core.js';
import {dispatchPush} from './lib/radio-push.js';

export default async function handler(req,res) {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','private, no-store');
  const env=process.env;
  try {
    if(!['GET','POST'].includes(req.method))throw new RadioError(405,'Use GET or POST.');
    const write=req.method==='POST';
    if(write && !/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw new RadioError(415,'Send JSON.');
    if(write && Number(req.headers['content-length'])>98304)throw new RadioError(413,'Message too long.');
    const body=write?await parseJson(req).catch(()=>null):null;
    if(write && (!body || typeof body!=='object' || Array.isArray(body) || Buffer.byteLength(JSON.stringify(body))>(body.action==='plan'?98304:12288)))
      throw new RadioError(400,'Invalid request body.');
    const action=write?body.action:new URL(req.url,'https://www.soundbunker.pt').searchParams.get('action');
    if(!write && !['chat','desk','booth','plan'].includes(action))throw new RadioError(400,'Select chat, desk or booth.');
    if(!env.SUPABASE_URL||!env.SUPABASE_SECRET_KEY)throw new RadioError(503,'Studio connection unavailable.');
    const staff=(!write && ['desk','plan'].includes(action)) || (write && ['review','alert','plan','air'].includes(action));
    let db;
    if(staff){
      const ctx=await requireAdmin(req);
      if(ctx.error)throw new RadioError(ctx.status,'Please sign in with a SoundBunker admin account.');
      db=ctx.admin;
    }else{
      db=createClient(env.SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    }
    const rpc=async(op,args={})=>checked(await db.rpc('radio_dispatch',{op,args}));
    if(write && ['poll','edition','booth','shoutouts'].includes(action) && !isPoll(req.headers.authorization,env.RADIO_POLL_SECRET))
      throw new RadioError(403,'Invalid station credentials.');
    if(action==='plan'){
      if(write)return json(res,await rpc('save-plan',planArgs(body)));
      const {data,error}=await db.from('radio_plan').select('revision,slots,picks,scanned_at').eq('singleton',true).maybeSingle();
      if(error||!data)throw new RadioError(503,'Private plan unavailable.');
      return json(res,{ok:true,...data});
    }
    if(write && action==='air')return json(res,await rpc('air',airArgs(body)));
    if(write && action==='shoutouts')return json(res,await rpc('shoutouts'));
    if(action==='booth'){
      if(write){
        const segments=boothSegments(body.segments);
        const {error}=await db.from('radio_booth').upsert({singleton:true,segments},{onConflict:'singleton'});
        if(error)throw new RadioError(503,'Presenter cues unavailable.');
        return json(res,{ok:true});
      }
      const {data,error}=await db.from('radio_booth').select('segments').eq('singleton',true).maybeSingle();
      if(error)throw new RadioError(503,'Presenter cues unavailable.');
      const {cue,ttl}=activeBooth(data?.segments??[]);
      if(ttl && !req.headers.authorization && !req.headers.cookie)
        res.setHeader('Cache-Control','public, max-age=0, s-maxage='+ttl+', must-revalidate');
      return json(res,{ok:true,cue});
    }
    if(write && action==='edition'){
      const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
      const {data,error}=await db.from('radio_editions').select('segments').eq('edition_date',date).maybeSingle();
      if(error)throw new RadioError(503,'Daily edition unavailable.');
      return json(res,{ok:true,date,segments:data?.segments||[]});
    }
    if(write && ['poll','alert'].includes(action))
      return json(res,await dispatchPush({db,rpc,manual:action==='alert'}));
    if(staff)return json(res,write?await rpc('review',reviewArgs(body)):await rpc('desk'));
    if(env.RADIO_MESSAGING_ENABLED!=='true' && !(write&&action==='unsubscribe'))
      throw new RadioError(503,'Listener messaging is not open yet.');
    if(!write)return json(res,await rpc('chat-feed'));
    if(action==='subscribe' && (!env.EXPO_ACCESS_TOKEN||!env.RADIO_AZURACAST_NOWPLAYING_URL))
      throw new RadioError(503,'Live alerts are not available yet.');
    const ip=env.VERCEL==='1'?String(req.headers['x-forwarded-for']||'unknown').split(',')[0].trim():req.socket?.remoteAddress||'unknown';
    const args=listenerArgs(body,ip,env.RADIO_HMAC_SECRET);
    return json(res,await rpc(action,args));
  }catch(error){
    if(error instanceof RadioError)return json(res,{error:error.message},error.status);
    return json(res,{error:'Radio service unavailable. Please try again later.'},503);
  }
}
