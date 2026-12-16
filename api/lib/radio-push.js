import {RadioError, stationLive} from './radio-core.js';
import {setTimeout as delay} from 'node:timers/promises';

async function expo(path,payload,key){
  const res=await fetch('https://exp.host/--/api/v2/push/'+path,{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(6500),
    headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},
    body:JSON.stringify(payload)
  });
  if(!res.ok)throw new Error('Push request failed');
  const {data}=await res.json();
  if(!data)throw new Error('Push result unavailable');
  return data;
}

async function receipts(db,key){
  const {data,error}=await db.from('radio_devices').select('ticket')
    .lt('ticket_time',new Date(Date.now()-900000).toISOString()).order('ticket_time').limit(500);
  if(error)throw new Error('Receipt lookup failed');
  if(!data.length)return;
  const ids=data.map(d=>d.ticket);
  const outcomes=await expo('getReceipts',{ids},key);
  const invalid=ids.filter(id=>outcomes[id]?.details?.error==='DeviceNotRegistered');
  const done=ids.filter(id=>outcomes[id] && !invalid.includes(id));
  if(invalid.length && (await db.from('radio_devices').delete().in('ticket',invalid)).error)throw new Error('Receipt update failed');
  // Keep the list below typical PostgREST URL length limits.
  for(let i=0;i<done.length;i+=75){
    const res=await db.from('radio_devices').update({ticket:null,ticket_time:null}).in('ticket',done.slice(i,i+75));
    if(res.error)throw new Error('Receipt update failed');
  }
}

export async function dispatchPush({db,rpc,manual,env=process.env,liveStatus=stationLive,send=expo}){
  const key=env.EXPO_ACCESS_TOKEN;
  if(!manual)await rpc('maintain',{});
  if(!key||!env.RADIO_AZURACAST_NOWPLAYING_URL)
    throw new RadioError(503,'Live alerts are not configured.');
  if(!manual)await receipts(db,key);
  const live=await liveStatus(env.RADIO_AZURACAST_NOWPLAYING_URL);
  const signal=await rpc('signal',{live});
  if(signal.code==='offline'){
    if(manual)throw new RadioError(409,'AzuraCast is not reporting a live presenter.');
    return {ok:true,queued:0,failed:0};
  }
  if(manual&&signal.code==='duplicate')throw new RadioError(409,'This live session has already been announced or is in cooldown.');
  let queued=0,failed=0;
  // Bounded work. The next poll drains remaining listeners, up to 10 minutes.
  for(let batch=0;batch<4;batch++){
    const tokens=await rpc('claim',{});
    if(!tokens.length)break;
    const payload=tokens.map(to=>({to,title:'SoundBunker FM',body:'Live from the studio. Tap to tune in.',
      sound:'default',channelId:'live',ttl:600,data:{type:'live'}}));
    let tickets;
    try{tickets=await send('send',payload,key);}catch{failed+=tokens.length;break;}
    const removed=[];
    const updates=[];
    tokens.forEach((token,index)=>{
      const ticket=tickets[index];
      if(ticket?.status==='ok'&&ticket.id){
        queued++;
        updates.push({token,ticket:ticket.id});
      }else{
        failed++;
        if(ticket?.details?.error==='DeviceNotRegistered')removed.push(token);
      }
    });
    if(updates.length)await rpc('tickets',{tickets:updates});
    if(removed.length && (await db.from('radio_devices').delete().in('token',removed)).error)throw new Error('Invalid token cleanup failed');
    if(tokens.length<100)break;
    await delay(250);
  }
  return {ok:true,queued,failed};
}
