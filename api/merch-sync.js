// GET (every minute, cron secret): runs the merch work queue and the hourly Printful check,
// and every ten minutes pays organisers the profit on delivered orders.
// POST (Printful webhook, secret key in the address): queues a fresh read of that order.
import {timingSafeEqual,createHash} from 'node:crypto';
import {json,readRawBody} from './lib/http.js';
import {eventsDatabase} from './lib/events.js';
import {printful} from './lib/ticketbunker-merch.js';
import {processJobs,reconcile,supplierWebhook} from './lib/ticketbunker-merch-orders.js';
import {sendTransactionalEmail} from './lib/notify.js';
import {ecbGBPRate} from './lib/invoice-currency.js';
import {ticketBunkerOrigin,ticketBunkerStripe,ticketBunkerPlatformReadiness} from './lib/ticketbunker-stripe.js';
import {runMerchPayouts} from './lib/ticketbunker-merch-payouts.js';
import {fetchConnectStatus} from './organiser-connect.js';
const liveReadiness={platform:async()=>(await ticketBunkerPlatformReadiness()).ready===true,account:async acct=>(await fetchConnectStatus(acct)).ready===true};
export const config={api:{bodyParser:false}};
const same=(given,expected)=>expected.length>=32&&Buffer.byteLength(given)===Buffer.byteLength(expected)&&timingSafeEqual(Buffer.from(given),Buffer.from(expected));
export function createSyncHandler({database=eventsDatabase,supplier=printful,sendEmail=sendTransactionalEmail,loadFx=ecbGBPRate,stripe=ticketBunkerStripe,readiness=liveReadiness,clock=()=>Date.now(),env=process.env}={}){
 return async function handler(req,res){
  try{
   if(req.method==='POST'){
    if(!same(String(req.query?.key||''),env.TB_MERCH_WEBHOOK_KEY||''))return json(res,{error:'Not authorised'},401);
    const raw=await readRawBody(req);if(raw.length>200000)return json(res,{error:'Too large'},413);
    let payload;try{payload=JSON.parse(raw);}catch{return json(res,{error:'Invalid message'},400);}
    return json(res,{received:true,...await supplierWebhook(database(),payload,createHash('sha256').update(raw).digest('hex'))});
   }
   if(req.method!=='GET')return json(res,{error:'Method not allowed'},405);
   if(!same(String(req.headers.authorization||'').replace(/^Bearer /,''),env.CRON_SECRET||''))return json(res,{error:'Not authorised'},401);
   if(!env.TB_MERCH_PRINTFUL_TOKEN&&env.TB_MERCH_SHARE_ACCOUNT_TOKEN!=='true')return json(res,{status:'disabled'});
   const db=database();
   const checked=await reconcile(db);
   const worked=await processJobs(db,{supplier,sendEmail,loadFx,origin:ticketBunkerOrigin,env});
   let payouts=null;
   if(new Date(clock()).getUTCMinutes()%10===0){
    const alert=async(ref,reason)=>{const to=env.TB_MERCH_ALERT_EMAIL||env.BOOKING_NOTIFICATION_EMAIL;if(to)await sendEmail({to,subject:'Merch payout needs attention',text:'Reference '+ref.id+': '+(reason==='payout_failed'?'the organiser\'s bank did not accept a merch payout.':'the buyer\'s payment changed (refund or dispute) after delivery, so the profit was not paid out.')+'\n\nOpen the control room: '+ticketBunkerOrigin+'/control-room#merch',key:'merch-payout-alert:'+ref.id+':'+reason,brand:'ticketbunker'}).catch(()=>{});};
    payouts=await runMerchPayouts(db,{stripe,readiness,alert,env,now:clock()}).catch(error=>{console.error('Merch payouts failed',{code:error.code||'unexpected'});return {status:'retry'};});
   }
   return json(res,{...checked,...worked,...(payouts?{payouts}:{})});
  }catch(error){console.error('Merch sync failed',{code:error.code||'unexpected'});return json(res,{error:'Merch sync needs retry'},503);}
 };
}
export default createSyncHandler();
