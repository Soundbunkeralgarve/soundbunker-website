// Merch profit payouts. Ticket Bunker keeps none of the organiser's merch profit.
//
// 1. Transfer: once an order has been delivered and the complaint window has passed,
//    its exact profit (the order's ledger total) is moved to the organiser's Stripe
//    account, tied to the buyer's charge (source_transaction).
// 2. Payout: transferred profit whose funds Stripe has made available is paid to the
//    organiser's bank in one standard payout per organiser and currency.
//
// Every step looks for its own earlier result in Stripe before creating anything, so a
// crash or a repeated run never moves money twice. Nothing here trusts a browser.
import {randomUUID} from 'node:crypto';
import {merchSalesEnabled} from './ticketbunker-merch.js';

const ok=async query=>{const r=await query;if(r.error)throw r.error;return r.data;};
const DAY=86400000;
export const merchPayoutsEnabled=(env=process.env)=>env.TB_MERCH_PAYOUTS_ENABLED==='true'&&merchSalesEnabled(env);
// Days after delivery before profit moves: the buyer is told they can report a fault within 30.
export function payoutWaitDays(env=process.env){const n=Number(env.TB_MERCH_PAYOUT_DAYS||30);return Number.isInteger(n)&&n>=7&&n<=90?n:30;}
// Couriers do not always confirm delivery. A parcel sent three weeks ago with no word
// counts as arrived; a missing parcel would already have been reported by the buyer.
const ASSUMED_ARRIVAL_DAYS=21;

export function arrivedAt(order,shipments){
 if(!shipments.length)return null;
 if(order.status==='delivered'){const t=Math.max(...shipments.map(s=>Date.parse(s.delivered_at||s.shipped_at||'')).filter(Number.isFinite));return Number.isFinite(t)?t:null;}
 if(order.status==='shipped'&&shipments.every(s=>s.shipped_at))return Math.max(...shipments.map(s=>Date.parse(s.shipped_at)))+ASSUMED_ARRIVAL_DAYS*DAY;
 return null;
}
export function dueAt(order,shipments,env=process.env){const t=arrivedAt(order,shipments);return t==null?null:t+payoutWaitDays(env)*DAY;}
// The organiser's profit on one order: money in less VAT, printing, card fee and refunds.
export function orderProfit(lines){
 if(!lines.some(l=>l.kind==='supplier_cost'))return null; // final print cost not known yet
 return lines.reduce((s,l)=>s+l.amount_cents,0);
}

async function organiserAccount(db,organiserId,cache,readiness){
 if(cache.has(organiserId))return cache.get(organiserId);
 const org=await ok(db.from('sb_event_organisers').select('id,status,stripe_account_id,stripe_capabilities_ready,tax_review_complete').eq('id',organiserId).maybeSingle());
 let account=null;
 if(org?.status==='approved'&&org.tax_review_complete&&org.stripe_capabilities_ready&&org.stripe_account_id&&(await readiness.account(org.stripe_account_id)))account=org.stripe_account_id;
 cache.set(organiserId,account);return account;
}

// Step 1 for one order. Returns what happened, for the run summary.
async function transferOrder(db,order,account,amount,{stripe}){
 const charge=await stripe('/v1/charges/'+encodeURIComponent(order.stripe_charge_id)+'?expand[]=balance_transaction');
 // Stripe has the final word on refunds and disputes, not our copy of the order.
 if(charge.id!==order.stripe_charge_id||charge.amount!==order.total_cents||charge.disputed||charge.amount_refunded!==order.refunded_cents||charge.currency!==order.currency)return 'changed';
 const availableOn=charge.balance_transaction?.available_on?new Date(charge.balance_transaction.available_on*1000).toISOString():null;
 const claimed=await db.from('tb_merch_payouts').insert({order_id:order.id,organiser_profile_id:order.organiser_profile_id,event_id:order.event_id,currency:order.currency,amount_cents:amount,recipient_account:account,stripe_charge_id:charge.id,funds_available_at:availableOn,status:'transferring'});
 if(claimed.error){if(claimed.error.code==='23505')return 'claimed';throw claimed.error;}
 return finishTransfer(db,{order_id:order.id,event_id:order.event_id,currency:order.currency,amount_cents:amount,recipient_account:account,stripe_charge_id:charge.id},{stripe});
}
async function finishTransfer(db,row,{stripe}){
 const group='tb_merch_order_'+row.order_id;
 const found=await stripe('/v1/transfers?limit=10&transfer_group='+encodeURIComponent(group));
 if((found.data||[]).length>1)throw Error('Duplicate merch transfer needs review');
 const transfer=found.data?.[0]||await stripe('/v1/transfers',{method:'POST',idem:'tb-merch-transfer-'+row.order_id,body:{amount:String(row.amount_cents),currency:row.currency,destination:row.recipient_account,source_transaction:row.stripe_charge_id,transfer_group:group,'metadata[merch_order_id]':row.order_id,'metadata[event_id]':row.event_id,'metadata[purpose]':'merch_profit'}});
 if(transfer.amount!==row.amount_cents||transfer.currency!==row.currency||transfer.destination!==row.recipient_account||transfer.source_transaction!==row.stripe_charge_id)throw Error('Merch transfer does not match');
 await ok(db.from('tb_merch_payouts').update({status:'transferred',stripe_transfer_id:transfer.id,transferred_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('order_id',row.order_id).eq('status','transferring'));
 return 'transferred';
}

// Step 2: one standard payout per organiser and currency for funds Stripe has released.
// A payout the bank refuses stays with its batch and is not retried: the team is told once
// and sorts out the bank details first, rather than the worker trying every ten minutes.
async function payoutBatch(db,batch,{stripe,now}){
 if(batch.status==='processing'){
  const p=await stripe('/v1/payouts/'+encodeURIComponent(batch.stripe_payout_id),{account:batch.recipient_account});
  const status=p.status==='paid'?'paid':['failed','canceled'].includes(p.status)?'failed':'processing';
  if(status!=='processing'){
   await ok(db.from('tb_merch_payout_batches').update({status,message:status==='paid'?'Paid to your bank.':'Your bank did not accept this payment. Our team has been told.',updated_at:new Date(now).toISOString()}).eq('id',batch.id));
   if(status==='paid')await ok(db.from('tb_merch_payouts').update({status:'paid_out',updated_at:new Date(now).toISOString()}).eq('batch_id',batch.id));
  }
  return status;
 }
 // Look for this batch's payout first: an earlier run may have created it and then stopped.
 const since=Math.floor(Date.parse(batch.created_at)/1000)-3600;
 const listed=await stripe('/v1/payouts?limit=100&created[gte]='+since,{account:batch.recipient_account});
 let payout=(listed.data||[]).find(p=>p.metadata?.ticketbunker_merch_batch===batch.id);
 if(!payout){
  const balance=await stripe('/v1/balance',{account:batch.recipient_account});
  const available=(balance.available||[]).filter(b=>b.currency===batch.currency).reduce((s,b)=>s+b.amount,0);
  if(available<batch.amount_cents){
   await ok(db.from('tb_merch_payout_batches').update({message:'Waiting for the payment provider to release the funds. This starts automatically.',updated_at:new Date(now).toISOString()}).eq('id',batch.id));
   return 'waiting';
  }
  payout=await stripe('/v1/payouts',{method:'POST',account:batch.recipient_account,idem:'tb-merch-payout-'+batch.id,body:{amount:String(batch.amount_cents),currency:batch.currency,method:'standard','metadata[ticketbunker_merch_batch]':batch.id}});
 }
 if(payout.amount!==batch.amount_cents||payout.currency!==batch.currency)throw Error('Merch payout does not match');
 const status=payout.status==='paid'?'paid':['failed','canceled'].includes(payout.status)?'failed':'processing';
 await ok(db.from('tb_merch_payout_batches').update({status,stripe_payout_id:payout.id,arrival_at:payout.arrival_date?new Date(payout.arrival_date*1000).toISOString():null,message:status==='paid'?'Paid to your bank.':status==='failed'?'Your bank did not accept this payment. Our team has been told.':'On its way to your bank. It normally arrives in 2 to 3 working days.',updated_at:new Date(now).toISOString()}).eq('id',batch.id));
 if(status==='paid')await ok(db.from('tb_merch_payouts').update({status:'paid_out',updated_at:new Date(now).toISOString()}).eq('batch_id',batch.id));
 return status;
}

export async function runMerchPayouts(db,{stripe,readiness,alert=async()=>{},env=process.env,now=Date.now()}){
 if(!merchPayoutsEnabled(env))return {status:'disabled'};
 if(!(await readiness.platform()))return {status:'platform_not_ready'};
 const summary={transferred:0,nothingDue:0,waiting:0,changed:0,payouts:0,errors:0};
 const cache=new Map(),wait=payoutWaitDays(env);

 // Transfers. Nothing can be due before the wait has passed since payment.
 const candidates=await ok(db.from('tb_merch_orders').select('*').in('status',['delivered','shipped']).eq('disputed',false).is('hold_reason',null).lt('paid_at',new Date(now-wait*DAY).toISOString()).order('paid_at').limit(200));
 const done=candidates.length?await ok(db.from('tb_merch_payouts').select('order_id').in('order_id',candidates.map(o=>o.id))):[];
 const seen=new Set(done.map(d=>d.order_id));
 for(const order of candidates){
  if(seen.has(order.id)||!order.stripe_charge_id)continue;
  try{
   const shipments=await ok(db.from('tb_merch_shipments').select('shipped_at,delivered_at').eq('order_id',order.id));
   const due=dueAt(order,shipments,env);
   if(due==null||due>now)continue;
   const amount=orderProfit(await ok(db.from('tb_merch_ledger').select('kind,amount_cents,currency').eq('order_id',order.id)));
   if(amount==null)continue;
   if(amount<=0){
    // A loss-making order (for example after a reprint) is absorbed, never charged to the organiser.
    const r=await db.from('tb_merch_payouts').insert({order_id:order.id,organiser_profile_id:order.organiser_profile_id,event_id:order.event_id,currency:order.currency,amount_cents:0,status:'nothing_due'});
    if(r.error&&r.error.code!=='23505')throw r.error;summary.nothingDue++;continue;
   }
   const account=await organiserAccount(db,order.organiser_profile_id,cache,readiness);
   if(!account){summary.waiting++;continue;}
   const result=await transferOrder(db,order,account,amount,{stripe});
   if(result==='transferred')summary.transferred++;
   else if(result==='changed'){summary.changed++;await alert(order,'payout_payment_changed');}
  }catch(error){summary.errors++;console.error('Merch transfer failed',{order:order.id,code:error.code||'merch_transfer'});}
 }
 // Finish any transfer a crashed run left half done.
 for(const row of await ok(db.from('tb_merch_payouts').select('*').eq('status','transferring').lt('created_at',new Date(now-10*60000).toISOString()).limit(50))){
  try{if(await finishTransfer(db,row,{stripe})==='transferred')summary.transferred++;}catch(error){summary.errors++;console.error('Merch transfer retry failed',{order:row.order_id,code:error.code||'merch_transfer'});}
 }

 // Payouts. Only funds Stripe has already released, so ticket money is never drawn on.
 const ready=await ok(db.from('tb_merch_payouts').select('order_id,recipient_account,currency,amount_cents,funds_available_at').eq('status','transferred').is('batch_id',null).limit(1000));
 const groups=new Map();
 for(const r of ready){
  if(!r.funds_available_at||Date.parse(r.funds_available_at)>now)continue;
  const key=r.recipient_account+':'+r.currency;(groups.get(key)||groups.set(key,[]).get(key)).push(r);
 }
 for(const rows of groups.values()){
  const open=await ok(db.from('tb_merch_payout_batches').select('id').eq('recipient_account',rows[0].recipient_account).eq('currency',rows[0].currency).in('status',['waiting','processing']).limit(1));
  if(open.length)continue; // one payout at a time per account and currency
  const id=randomUUID(),amount=rows.reduce((s,r)=>s+r.amount_cents,0);
  await ok(db.from('tb_merch_payout_batches').insert({id,recipient_account:rows[0].recipient_account,currency:rows[0].currency,amount_cents:amount,status:'waiting',created_at:new Date(now).toISOString()}));
  const claimed=await ok(db.from('tb_merch_payouts').update({batch_id:id,updated_at:new Date(now).toISOString()}).in('order_id',rows.map(r=>r.order_id)).eq('status','transferred').is('batch_id',null).select('order_id,amount_cents'));
  const total=claimed.reduce((s,r)=>s+r.amount_cents,0);
  if(total!==amount){
   // Another run took some of these orders. Keep the batch only for what this run holds.
   if(!claimed.length){await ok(db.from('tb_merch_payout_batches').delete().eq('id',id));continue;}
   await ok(db.from('tb_merch_payout_batches').update({amount_cents:total}).eq('id',id));
  }
 }
 for(const batch of await ok(db.from('tb_merch_payout_batches').select('*').in('status',['waiting','processing']).order('created_at').limit(50))){
  try{const s=await payoutBatch(db,batch,{stripe,now});if(s==='processing'||s==='paid')summary.payouts++;if(s==='failed')await alert({id:batch.id,name:'payout'},'payout_failed');}
  catch(error){summary.errors++;console.error('Merch payout failed',{batch:batch.id,code:error.code||'merch_payout'});}
 }
 return summary;
}

// A refund after profit has moved: take back what the organiser was paid for the refunded share.
export async function reverseForRefund(db,order,refundCents,key,{stripe}){
 const row=await ok(db.from('tb_merch_payouts').select('*').eq('order_id',order.id).maybeSingle());
 if(!row||!row.stripe_transfer_id||!['transferred','paid_out'].includes(row.status))return 0;
 const left=row.amount_cents-(row.reversed_cents||0);
 const amount=Math.min(left,Math.ceil(row.amount_cents*refundCents/order.total_cents));
 if(amount<=0)return 0;
 const reversal=await stripe('/v1/transfers/'+encodeURIComponent(row.stripe_transfer_id)+'/reversals',{method:'POST',idem:'tb-merch-reversal-'+order.id+'-'+key,body:{amount:String(amount),'metadata[merch_order_id]':order.id}});
 if(reversal.amount!==amount)throw Error('Merch transfer reversal does not match');
 // Stripe's own running total, so a repeated request is never counted twice.
 const transfer=await stripe('/v1/transfers/'+encodeURIComponent(row.stripe_transfer_id));
 if(!Number.isSafeInteger(transfer.amount_reversed)||transfer.amount_reversed>row.amount_cents)throw Error('Merch transfer reversal total does not match');
 await ok(db.from('tb_merch_payouts').update({reversed_cents:transfer.amount_reversed,updated_at:new Date().toISOString()}).eq('order_id',order.id));
 return amount;
}

// What the organiser sees: paid, on the way and still to come, per event.
export async function organiserPayouts(db,organiserId){
 const rows=await ok(db.from('tb_merch_payouts').select('event_id,currency,amount_cents,reversed_cents,status,batch_id').eq('organiser_profile_id',organiserId).limit(5000));
 const batchIds=[...new Set(rows.map(r=>r.batch_id).filter(Boolean))];
 const batches=batchIds.length?await ok(db.from('tb_merch_payout_batches').select('id,status,arrival_at').in('id',batchIds)):[];
 const out={};
 for(const r of rows){
  const e=out[r.event_id]||={paidCents:0,onTheWayCents:0};
  const net=r.amount_cents-(r.reversed_cents||0),b=batches.find(x=>x.id===r.batch_id);
  if(r.status==='paid_out')e.paidCents+=net;else if(['transferring','transferred'].includes(r.status)){e.onTheWayCents+=net;if(b?.arrival_at)e.arrivesBy=b.arrival_at.slice(0,10);}
 }
 return out;
}
