// Public merch shop for an event: what is on sale, delivery quotes, checkout and My orders.
import {json,parseJson} from './lib/http.js';
import {eventsDatabase} from './lib/events.js';
import {optionalUser} from './lib/supabase-auth.js';
import {printful,merchSalesEnabled} from './lib/ticketbunker-merch.js';
import {storefront,publicQuote,createMerchCheckout,buyerOrders} from './lib/ticketbunker-merch-orders.js';
import {ticketBunkerStripe,ticketBunkerPaymentsEnabled,ticketBunkerPlatformReadiness,ticketBunkerOrigin} from './lib/ticketbunker-stripe.js';
import {ecbGBPRate} from './lib/invoice-currency.js';
const UUID=/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
export function createShopHandler({database=eventsDatabase,supplier=printful,stripe=ticketBunkerStripe,platformReady=ticketBunkerPlatformReadiness,loadFx=ecbGBPRate,currentUser=optionalUser,env=process.env}={}){
 const open=()=>merchSalesEnabled(env)&&ticketBunkerPaymentsEnabled(env);
 return async function handler(req,res){
  if(!['GET','POST'].includes(req.method))return json(res,{error:'Method not allowed'},405);
  try{
   // Looked up only when needed, so the shop answers "nothing on sale" even before set-up.
   let made;const db=new Proxy({},{get:(_,k)=>{made||=database();const v=made[k];return typeof v==='function'?v.bind(made):v;}});
   if(req.method==='GET'){
    if(req.query?.orders!==undefined){
     const user=await currentUser(req);if(!user)return json(res,{error:'Sign in to see your orders.'},401);
     return json(res,{orders:await buyerOrders(db,user)});
    }
    const event=String(req.query?.event||'');
    if(!UUID.test(event))return json(res,{error:'Choose an event.'},400);
    // With sales switched off the shop is simply empty; nothing can be bought.
    return json(res,open()?{checkoutEnabled:true,...await storefront(db,event,env)}:{checkoutEnabled:false,products:[],countries:[]});
   }
   if(Number(req.headers['content-length']||0)>20000)return json(res,{error:'Request too large.'},413);
   if(!open())return json(res,{error:'Merch is not on sale yet. No payment has been taken.'},503);
   const input=await parseJson(req);
   if(input.action==='quote')return json(res,await publicQuote({db,supplier,loadFx,input,env}));
   if(input.action==='checkout'){
    if(!(await platformReady()).ready)return json(res,{error:'Payment checks are incomplete. Please try again later.'},503);
    return json(res,await createMerchCheckout({db,supplier,stripe,loadFx,input,user:await currentUser(req),origin:ticketBunkerOrigin,env}));
   }
   return json(res,{error:'This action is unavailable.'},400);
  }catch(error){
   if(!error.merch)console.error('Merch shop failed',{code:error.code||'unexpected'});
   return json(res,{error:error.merch?error.message:'Something went wrong. No payment has been taken. Please try again.',...(error.merch&&error.quote?{quote:error.quote}:{})},error.merch?error.status:503);
  }
 };
}
export default createShopHandler();
