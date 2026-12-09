// Ticket Bunker team tools for merch: design review, pausing products, holding orders,
// refunds and reprints. Every decision records who made it and why.
import {createHash} from 'node:crypto';
import {json,parseJson} from './lib/http.js';
import {requireUser} from './lib/supabase-auth.js';
import {ticketBunkerAdmin} from './lib/ticketbunker-commercial.js';
import {MERCH_BUCKET,approvalStatus,merchError,printful,externalId,merchRange} from './lib/ticketbunker-merch.js';
import {enqueue} from './lib/ticketbunker-merch-orders.js';
import {reverseForRefund} from './lib/ticketbunker-merch-payouts.js';
import {ticketBunkerStripe} from './lib/ticketbunker-stripe.js';
const uuid=x=>/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(String(x||''));
const ok=async q=>{const r=await q;if(r.error)throw r.error;return r.data;};
const why=v=>{const s=String(v||'').trim();if(s.length<5||s.length>600)throw merchError('Give a short reason (5 to 600 characters).');return s;};
export function createAdminHandler({authenticate=requireUser,isAdmin=ticketBunkerAdmin,supplier=printful,stripe=ticketBunkerStripe}={}){
 return async function handler(req,res){
  if(!['GET','POST'].includes(req.method))return json(res,{error:'Method not allowed'},405);
  const ctx=await authenticate(req,{loadProfile:false});if(ctx.error)return json(res,{error:ctx.error},ctx.status);
  try{
   if(!await isAdmin(ctx))return json(res,{error:'TicketBunker admin access required'},403);
   const db=ctx.admin,now=()=>new Date().toISOString();
   if(req.method==='GET'){
    const [queue,orders,jobs,payouts]=await Promise.all([
     ok(db.from('tb_merch_artworks').select('id,product_id,placement,status,evidence,appeal_note,appealed_at,object_path,created_at,tb_merch_products(title,organiser_profile_id,event_id,rights)').eq('status','needs_review').order('created_at').limit(50)),
     ok(db.from('tb_merch_orders').select('id,name,email,status,hold_reason,total_cents,refunded_cents,disputed,currency,items,supplier_order_id,supplier_status,latest_delivery_date,created_at').neq('status','reserved').order('created_at',{ascending:false}).limit(200)),
     ok(db.from('tb_merch_jobs').select('id,kind,order_id,attempts,last_error,created_at').eq('status','failed').order('created_at',{ascending:false}).limit(50)),
     // Until the payout tables exist the rest of the merch tools still load.
     ok(db.from('tb_merch_payout_batches').select('id,currency,amount_cents,status,message,arrival_at,created_at').order('created_at',{ascending:false}).limit(30)).catch(()=>[])]);
    for(const a of queue){const s=await db.storage.from(MERCH_BUCKET).createSignedUrl(a.object_path,900);a.imageUrl=s.data?.signedUrl||null;delete a.object_path;}
    return json(res,{queue,orders,failedJobs:jobs,payouts});
   }
   const b=await parseJson(req);
   // Proves the saved Printful token reaches the Ticket Bunker shop. Reads only; writes nothing.
   if(b.action==='checkStore'){
    try{const store=await supplier('/stores/19200103');return json(res,{ok:Number(store.id)===19200103,storeName:String(store.name||'').slice(0,80),storeType:String(store.type||'').slice(0,40),range:merchRange().map(r=>r.label)});}
    catch(e){return json(res,{ok:false,reason:e.merch?e.message:'Printful could not be reached.',printfulStatus:e.supplierStatus||null});}
   }
   if(b.action==='decide'){
    if(!uuid(b.artworkId)||!['approve','reject'].includes(b.decision))throw merchError('Choose approve or reject.');
    const reason=why(b.reason),to=b.decision==='approve'?'approved':'rejected';
    const art=await ok(db.from('tb_merch_artworks').select('*').eq('id',b.artworkId).maybeSingle());
    // Approval is only possible for a file that passed the print checks and has print files.
    if(!art||art.status!=='needs_review')throw merchError('This design is no longer waiting for review.',409);
    if(to==='approved'&&(art.evidence?.technical?.status!=='technical_pass'||!art.print_files?.length))throw merchError('This file did not pass the print checks, so it cannot be approved.',409);
    const saved=await ok(db.from('tb_merch_artworks').update({status:to,decided_by:ctx.user.id,decided_at:now(),decision_reason:reason,evidence:{...art.evidence,visual:{decision:b.decision==='approve'?'pass':'reject',reason,byPerson:true}}}).eq('id',art.id).eq('status','needs_review').select('id').maybeSingle());
    if(!saved)throw merchError('This design is no longer waiting for review.',409);
    await ok(db.from('tb_merch_reviews').insert({artwork_id:art.id,product_id:art.product_id,actor:ctx.user.id,actor_role:'admin',action:b.decision,from_status:'needs_review',to_status:to,reason}));
    const product=await ok(db.from('tb_merch_products').select('*').eq('id',art.product_id).single());
    const arts=await ok(db.from('tb_merch_artworks').select('revision,placement,status').eq('product_id',product.id).eq('revision',product.revision).neq('status','superseded'));
    await ok(db.from('tb_merch_products').update({status:approvalStatus(product,arts)==='artwork_approved'?'artwork_approved':'draft'}).eq('id',product.id).eq('revision',product.revision));
    return json(res,{status:to});
   }
   if(b.action==='pauseProduct'){
    if(!uuid(b.productId))throw merchError('Choose a product.');
    const reason=b.pause===false?null:why(b.reason);
    await ok(db.from('tb_merch_products').update({sale_state:b.pause===false?'off':'paused',paused_reason:reason,paused_by:b.pause===false?null:ctx.user.id}).eq('id',b.productId));
    return json(res,{saleState:b.pause===false?'off':'paused'});
   }
   if(!uuid(b.orderId))throw merchError('Choose an order.');
   const order=await ok(db.from('tb_merch_orders').select('*').eq('id',b.orderId).maybeSingle());
   if(!order)throw merchError('Order not found.',404);
   if(b.action==='hold'){
    const reason=why(b.reason);
    await ok(db.from('tb_merch_orders').update({hold_reason:'team: '+reason,hold_by:ctx.user.id,updated_at:now()}).eq('id',order.id));
    return json(res,{held:true});
   }
   if(b.action==='release'){
    // Releasing queues the next step again under a new key; the supplier lookup still prevents a second order.
    if(order.disputed)throw merchError('This payment is disputed. Resolve the dispute before releasing.',409);
    await ok(db.from('tb_merch_orders').update({hold_reason:null,hold_by:ctx.user.id,updated_at:now()}).eq('id',order.id));
    const kind=order.status==='paid'?'supplier_draft':order.status==='supplier_draft'?'supplier_confirm':'sync';
    await enqueue(db,kind,order.id,kind+':'+order.id+':release:'+Date.now());
    return json(res,{released:true,next:kind});
   }
   if(b.action==='refund'){
    const amount=b.amountCents,reason=why(b.reason);
    if(!order.stripe_payment_intent||!Number.isSafeInteger(amount)||amount<1||amount>order.total_cents-order.refunded_cents||!/^[a-f\d-]{16,64}$/i.test(b.clientKey||''))throw merchError('Enter an amount up to what is left on this order.');
    const refund=await stripe('/v1/refunds',{method:'POST',idem:'tb-merch-refund-'+order.id+'-'+b.clientKey,body:{payment_intent:order.stripe_payment_intent,amount:String(amount),reason:'requested_by_customer','metadata[merch_order_id]':order.id,'metadata[admin]':ctx.user.id,'metadata[note]':reason.slice(0,400)}});
    // If the profit was already paid to the organiser, take back the refunded share of it.
    let reversedCents=0;
    try{reversedCents=await reverseForRefund(db,order,amount,b.clientKey,{stripe});}
    catch{await enqueue(db,'alert',order.id,'alert:'+order.id+':reversal:'+b.clientKey,{reason:'reversal_failed'});return json(res,{refundStatus:refund.status,reversal:'failed'});}
    // The ledger is updated when Stripe confirms the refund, not from this request.
    return json(res,{refundStatus:refund.status,reversedCents});
   }
   if(b.action==='reprint'){
    // A replacement is created at Printful as an unconfirmed draft. A person checks and confirms it there.
    const reason=why(b.reason),n=Number(b.number||1);if(!Number.isInteger(n)||n<1||n>3||!order.supplier_order_id)throw merchError('This order cannot be reprinted yet.',409);
    const ext=externalId(createHash('sha256').update(order.id+':reprint:'+n).digest('hex').slice(0,32));
    let remote;try{remote=await supplier('/orders/@'+ext);}catch(e){if(e.supplierStatus!==404)throw e;}
    if(!remote){
     const original=await supplier('/orders/'+order.supplier_order_id);
     remote=await supplier('/orders',{method:'POST',body:{external_id:ext,shipping:original.shipping,recipient:original.recipient,items:original.items.map(i=>({variant_id:i.variant_id,quantity:i.quantity,files:i.files.map(f=>({type:f.type,url:f.url}))}))}});
    }
    await enqueue(db,'alert',order.id,'alert:'+order.id+':reprint:'+n,{reason:'Reprint draft '+remote.id+' created: '+reason});
    return json(res,{supplierOrderId:remote.id,status:remote.status});
   }
   return json(res,{error:'This action is unavailable.'},400);
  }catch(error){
   if(!error.merch)console.error('Merch admin failed',{code:error.code||'unexpected'});
   return json(res,{error:error.merch?error.message:'That did not go through. Please retry.'},error.merch?error.status:503);
  }
 };
}
export default createAdminHandler();
