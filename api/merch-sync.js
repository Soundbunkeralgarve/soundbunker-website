// GET (every minute, cron secret): runs the merch work queue and the hourly Printful check.
// POST (Printful webhook, secret key in the address): queues a fresh read of that order.
import {timingSafeEqual,createHash} from 'node:crypto';
import {json,readRawBody} from './lib/http.js';
import {eventsDatabase} from './lib/events.js';
import {printful} from './lib/ticketbunker-merch.js';
import {processJobs,reconcile,supplierWebhook} from './lib/ticketbunker-merch-orders.js';
import {sendTransactionalEmail} from './lib/notify.js';
import {ecbGBPRate} from './lib/invoice-currency.js';
import {ticketBunkerOrigin} from './lib/ticketbunker-stripe.js';
export const config={api:{bodyParser:false}};
const same=(given,expected)=>expected.length>=32&&Buffer.byteLength(given)===Buffer.byteLength(expected)&&timingSafeEqual(Buffer.from(given),Buffer.from(expected));
export function createSyncHandler({database=eventsDatabase,supplier=printful,sendEmail=sendTransactionalEmail,loadFx=ecbGBPRate,env=process.env}={}){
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
   return json(res,{...checked,...worked});
  }catch(error){console.error('Merch sync failed',{code:error.code||'unexpected'});return json(res,{error:'Merch sync needs retry'},503);}
 };
}
export default createSyncHandler();
