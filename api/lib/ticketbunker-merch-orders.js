// Merch orders: delivery quotes, checkout, verified payment, the supplier work queue,
// delivery tracking, buyer emails and earnings. Nothing here trusts a browser, a return
// URL or an incoming supplier message: payment comes from a signed Stripe event checked
// against the saved order, and supplier state is always read back from Printful.
import {randomUUID} from 'node:crypto';
import {MERCH_BUCKET,MERCH_FEES,FEE_POLICY,TICKET_BUNKER_STORE_ID,SUPPLIER_STATUS,OPEN_ORDER_STATES,merchError,areaKey,buildQuote,supplierCosts,convertCents,toCents,cardFeeModel,outputVatBps,deliveryCountries,externalId,approvalStatus,merchSalesEnabled} from './ticketbunker-merch.js';

const UUID=/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const ok=async query=>{const r=await query;if(r.error)throw r.error;return r.data;};
const today=()=>new Date().toISOString().slice(0,10);
const clean=(v,max)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max);
export const enqueue=(db,kind,orderId,key,payload={},runAfter=new Date())=>ok(db.from('tb_merch_jobs').upsert({kind,order_id:orderId,dedupe_key:key,payload,run_after:new Date(runAfter).toISOString()},{onConflict:'dedupe_key',ignoreDuplicates:true}));
const ledger=(db,order,rows)=>ok(db.from('tb_merch_ledger').upsert(rows.map(([kind,amount_cents,ref='',detail=null])=>({order_id:order.id,organiser_profile_id:order.organiser_profile_id,event_id:order.event_id,kind,amount_cents,currency:order.currency,ref,detail})),{onConflict:'order_id,kind,ref',ignoreDuplicates:true}));

/* ---------- Print files for a variant ---------- */
export async function variantFiles(db,product,artworks,variantId,seconds=3600){
 const variant=product.print_profile.find(v=>v.id===variantId);
 if(!variant||approvalStatus(product,artworks)!=='artwork_approved')throw merchError('This product is not ready to order.',409);
 const files=[];
 for(const side of product.placements){
  const art=artworks.find(a=>a.revision===product.revision&&a.placement===side&&a.status==='approved');
  const file=(art.print_files||[]).find(f=>f.key===areaKey(variant.areas[side]));
  if(!file)throw merchError('This product needs its artwork checked again before it can be ordered.',409);
  const signed=await db.storage.from(MERCH_BUCKET).createSignedUrl(file.path,seconds);
  if(signed.error||!signed.data?.signedUrl)throw merchError('Print files are unavailable. Please try again.',503);
  files.push({placement:side,type:side==='front'?'default':'back',url:signed.data.signedUrl,snapshot:{placement:side,artworkId:art.id,contentHash:art.content_hash,rawHash:art.raw_hash,printPath:file.path,areaKey:file.key}});
 }
 return files;
}
const supplierItem=(variantId,quantity,files)=>({variant_id:variantId,quantity,files:files.map(f=>({type:f.type,url:f.url}))});

/* ---------- Quotes ---------- */
export function settings(currency,country,env=process.env){
 const vatBps=outputVatBps(country,env),cardFee=cardFeeModel(currency,env);
 if(vatBps===null)throw merchError('We cannot deliver merch to that country yet.',409);
 if(!cardFee)throw merchError('Merch pricing is being set up. Please try again later.',503);
 const production=Number(env.TB_MERCH_PRODUCTION_DAYS||5);
 return {vatBps,cardFee,productionDays:Number.isInteger(production)&&production>=1&&production<=15?production:5};
}
async function fxFor(supplierCurrency,currency,loadFx){
 if(supplierCurrency===currency)return null;
 const fx=await loadFx(today());
 if(fx?.base!=='EUR'||fx?.quote!=='GBP')throw merchError('A verified exchange rate is required for this quote.',503);
 return fx;
}
// Buyers get at most two delivery choices: the cheapest, and a faster one when there is one.
export function deliveryChoices(rates,productionDays,eventStartsAt,now=Date.now()){
 const usable=(rates||[]).map(r=>({id:String(r.id||''),name:clean(r.name,80),rate:r.rate,currency:String(r.currency||'').toLowerCase(),min:Number(r.minDeliveryDays),max:Number(r.maxDeliveryDays)})).filter(r=>/^[A-Z0-9_]{2,40}$/.test(r.id)&&Number.isInteger(r.max)&&r.max>0&&r.max<60);
 if(!usable.length)return [];
 const cents=r=>toCents(r.rate);
 const standard=[...usable].sort((a,b)=>cents(a)-cents(b)||a.max-b.max)[0];
 const fastest=[...usable].sort((a,b)=>a.max-b.max||cents(a)-cents(b))[0];
 const event=Date.parse(eventStartsAt);
 return [standard,...(fastest.id!==standard.id&&fastest.max<standard.max?[fastest]:[])].map((r,i)=>{
  const latest=new Date(now+(productionDays+r.max)*86400000).toISOString().slice(0,10);
  // A day's margin: "arrives on the day" is not good enough for something to wear to the event.
  return {id:r.id,kind:i?'fast':'standard',label:i?'Fast delivery':'Standard delivery',latestDate:latest,beforeEvent:Number.isFinite(event)?Date.parse(latest)<event-86400000:null};
 });
}
// lines: [{product, artworks, variantId, quantity}] for one event and one currency.
export async function quoteLines({db,supplier,lines,address,shippingId=null,eventStartsAt=null,loadFx,env=process.env}){
 const currency=lines[0].product.currency,cfg=settings(currency,address.country,env);
 const recipient={country_code:address.country,...(address.state?{state_code:address.state}:{}),...(address.postcode?{zip:address.postcode}:{}),...(address.city?{city:address.city}:{}),...(address.line1?{address1:address.line1}:{})};
 const items=[];for(const l of lines)items.push(supplierItem(l.variantId,l.quantity,await variantFiles(db,l.product,l.artworks,l.variantId)));
 // A delivery rate for this exact address is the evidence the items can reach this buyer.
 let rates;
 try{rates=await supplier('/shipping/rates',{method:'POST',body:{recipient,items:items.map(i=>({variant_id:i.variant_id,quantity:i.quantity}))}});}
 catch(e){if(e.supplierStatus===400)throw merchError('One of these items cannot be delivered to that address right now.',409);throw e;}
 const choices=deliveryChoices(rates,cfg.productionDays,eventStartsAt);
 if(!choices.length)throw merchError('One of these items cannot be delivered to that address right now.',409);
 const wanted=shippingId?choices.filter(c=>c.id===shippingId):choices;
 if(!wanted.length)throw merchError('That delivery option is no longer offered. Please choose again.',409);
 const options=await Promise.all(wanted.map(async choice=>{
  const estimate=await supplier('/orders/estimate-costs',{method:'POST',body:{recipient,shipping:choice.id,items}});
  const costs=supplierCosts(estimate.costs);
  const quote=buildQuote({lines:lines.map(l=>({unitCents:l.product.price_cents,quantity:l.quantity})),currency,supplier:costs,fx:await fxFor(costs.currency,currency,loadFx),vatBps:cfg.vatBps,cardFee:cfg.cardFee});
  return {...choice,quote,supplier:costs};
 }));
 return {currency,options};
}
// What a buyer may see: totals and delivery, never the organiser's costs or profit.
export const publicOption=o=>({id:o.id,kind:o.kind,label:o.label,latestDate:o.latestDate,beforeEvent:o.beforeEvent,itemsCents:o.quote.retailCents,deliveryCents:o.quote.shippingCents,totalCents:o.quote.totalCents,available:o.quote.organiserProfitCents>=0});

/* ---------- Storefront ---------- */
export async function saleContext(db,eventId,env=process.env){
 const event=await ok(db.from('sb_events').select('id,title,slug,status,currency,starts_at,ends_at,organiser_profile_id,internal_free_test,public_beta_test').eq('id',eventId).maybeSingle());
 if(!event||event.status!=='published'||event.internal_free_test||event.public_beta_test||!event.organiser_profile_id||Date.parse(event.ends_at||event.starts_at)<=Date.now())return null;
 if(!merchSalesEnabled(env))return {event,products:[]};
 const [paid,org]=await Promise.all([
  ok(db.from('tb_merch_entitlements').select('id').eq('event_id',event.id).eq('organiser_profile_id',event.organiser_profile_id).eq('status','paid').maybeSingle()),
  ok(db.from('sb_event_organisers').select('id,status,stripe_account_id,stripe_capabilities_ready,tax_review_complete').eq('id',event.organiser_profile_id).maybeSingle())]);
 if(!paid||org?.status!=='approved'||!org.tax_review_complete||!org.stripe_capabilities_ready)return {event,products:[]};
 const products=await ok(db.from('tb_merch_products').select('*').eq('event_id',event.id).eq('organiser_profile_id',event.organiser_profile_id).eq('status','artwork_approved').eq('sale_state','on').limit(12));
 return {event,org,products:products.filter(p=>p.currency===event.currency)};
}
export async function storefront(db,eventId,env=process.env){
 const ctx=await saleContext(db,eventId,env);
 if(!ctx?.products.length)return {products:[],countries:[]};
 const products=[];
 for(const p of ctx.products){
  const images=[];
  for(const m of (p.mockups||[]).slice(0,4)){const s=await db.storage.from(MERCH_BUCKET).createSignedUrl(m.path,21600);if(s.data?.signedUrl)images.push({placement:m.placement,url:s.data.signedUrl});}
  products.push({id:p.id,title:p.title,type:p.product_title,priceCents:p.price_cents,currency:p.currency,sides:p.placements,images,variants:p.print_profile.map(v=>({id:v.id,colour:v.color,colourCode:v.colorCode,size:v.size}))});
 }
 return {event:{id:ctx.event.id,title:ctx.event.title,startsAt:ctx.event.starts_at},products,countries:deliveryCountries(env)};
}
export function cleanAddress(a={},env=process.env){
 const out={country:clean(a.country,2).toUpperCase(),line1:clean(a.line1,100),line2:clean(a.line2,100),city:clean(a.city,60),postcode:clean(a.postcode,16).toUpperCase(),state:clean(a.state,3).toUpperCase(),phone:clean(a.phone,24)};
 if(!deliveryCountries(env).includes(out.country))throw merchError('We cannot deliver merch to that country yet.',409);
 return out;
}
async function resolveLines(db,ctx,items){
 if(!Array.isArray(items)||!items.length||items.length>6)throw merchError('Choose what you would like to order.');
 const lines=[];
 for(const item of items){
  const product=ctx.products.find(p=>p.id===item.productId);
  if(!product||!product.variant_ids.includes(item.variantId)||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>10)throw merchError('One of these items is no longer available. Refresh and choose again.',409);
  if(lines.some(l=>l.product.id===product.id&&l.variantId===item.variantId))throw merchError('Each size and colour can be listed once. Change the quantity instead.');
  const artworks=await ok(db.from('tb_merch_artworks').select('id,revision,placement,status,print_files,content_hash,raw_hash').eq('product_id',product.id).eq('revision',product.revision).eq('status','approved'));
  lines.push({product,artworks,variantId:item.variantId,quantity:item.quantity});
 }
 return lines;
}
export async function publicQuote({db,supplier,loadFx,input,env=process.env}){
 if(!UUID.test(input.eventId||''))throw merchError('Choose an event.');
 const ctx=await saleContext(db,input.eventId,env);
 if(!ctx?.products.length)throw merchError('Merch for this event is not on sale.',409);
 const address=cleanAddress(input.address,env);
 const quoted=await quoteLines({db,supplier,lines:await resolveLines(db,ctx,input.items),address,eventStartsAt:ctx.event.starts_at,loadFx,env});
 return {currency:quoted.currency,options:quoted.options.map(publicOption),eventStartsAt:ctx.event.starts_at};
}

/* ---------- Checkout ---------- */
export async function createMerchCheckout({db,supplier,stripe,loadFx,input,user=null,origin,env=process.env}){
 const email=clean(input.email,254).toLowerCase(),name=clean(input.name,120);
 if(!UUID.test(input.requestId||'')||!UUID.test(input.eventId||'')||name.length<2||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||input.acceptTerms!==true||!Number.isSafeInteger(input.expectedTotalCents))throw merchError('Check your name, email, delivery address and the terms box.');
 const address=cleanAddress(input.address,env);
 if(address.line1.length<3||address.city.length<2||address.postcode.length<3)throw merchError('Enter your full delivery address.');
 const again=await ok(db.from('tb_merch_orders').select('id,status,stripe_session_id').eq('request_id',input.requestId).maybeSingle());
 if(again){
  if(again.status==='reserved'&&again.stripe_session_id){const s=await stripe('/v1/checkout/sessions/'+encodeURIComponent(again.stripe_session_id));if(s.status==='open'&&s.url?.startsWith('https://checkout.stripe.com/'))return {url:s.url};}
  throw merchError('This order has already moved on. Check your email or My orders before starting again.',409);
 }
 const ctx=await saleContext(db,input.eventId,env);
 if(!ctx?.products.length)throw merchError('Merch for this event is not on sale.',409);
 const lines=await resolveLines(db,ctx,input.items);
 const quoted=await quoteLines({db,supplier,lines,address,shippingId:clean(input.shippingId,40),eventStartsAt:ctx.event.starts_at,loadFx,env});
 const option=quoted.options[0],q=option.quote;
 // The buyer pays exactly what they were shown, or sees the new price before paying.
 if(q.organiserProfitCents<0)throw merchError('This item cannot be delivered to that address at its current price.',409);
 if(q.totalCents!==input.expectedTotalCents)throw merchError('The delivery price has changed. Please check the new total.',409,{quote:publicOption(option)});
 const id=randomUUID(),items=[];
 for(const l of lines){
  const v=l.product.print_profile.find(x=>x.id===l.variantId),files=await variantFiles(db,l.product,l.artworks,l.variantId,60);
  items.push({productId:l.product.id,title:l.product.title,type:l.product.product_title,supplierProductId:l.product.product_id,variantId:l.variantId,colour:v.color,size:v.size,quantity:l.quantity,unitCents:l.product.price_cents,revision:l.product.revision,files:files.map(f=>f.snapshot)});
 }
 const order=await ok(db.from('tb_merch_orders').insert({id,external_id:externalId(id),request_id:input.requestId,event_id:ctx.event.id,organiser_profile_id:ctx.event.organiser_profile_id,buyer_user_id:user?.id||null,email,name,currency:q.currency,items,address,
  quote:{delivery:{id:option.id,kind:option.kind,label:option.label,latestDate:option.latestDate,beforeEvent:option.beforeEvent},vatBps:q.vatBps,paymentFeeEstimateCents:q.paymentFeeCents,profitEstimateCents:q.organiserProfitCents,fx:q.fx,supplier:option.supplier,quotedAt:new Date().toISOString()},
  retail_cents:q.retailCents,shipping_cents:q.shippingCents,total_cents:q.totalCents,output_tax_cents:q.outputTaxCents,supplier_estimate_cents:q.supplierTotalCents,latest_delivery_date:option.latestDate}).select('id').single());
 const form={mode:'payment',customer_email:email,client_reference_id:order.id,success_url:origin+'/merch?order='+order.id+'&paid=1',cancel_url:origin+'/event/'+encodeURIComponent(ctx.event.slug||'')+'?merch=cancelled',expires_at:String(Math.floor(Date.now()/1000)+1805),'payment_method_types[0]':'card','managed_payments[enabled]':'false','metadata[purchase_type]':'merch_order','metadata[merch_order_id]':order.id,'metadata[event_id]':ctx.event.id};
 items.forEach((it,i)=>{form[`line_items[${i}][quantity]`]=String(it.quantity);form[`line_items[${i}][price_data][currency]`]=q.currency;form[`line_items[${i}][price_data][unit_amount]`]=String(it.unitCents);form[`line_items[${i}][price_data][tax_behavior]`]='inclusive';form[`line_items[${i}][price_data][product_data][name]`]=clean(it.title+' · '+it.colour+' · '+it.size,120);});
 if(q.shippingCents>0){const i=items.length;form[`line_items[${i}][quantity]`]='1';form[`line_items[${i}][price_data][currency]`]=q.currency;form[`line_items[${i}][price_data][unit_amount]`]=String(q.shippingCents);form[`line_items[${i}][price_data][tax_behavior]`]='inclusive';form[`line_items[${i}][price_data][product_data][name]`]=option.label;}
 const checkout=await stripe('/v1/checkout/sessions',{method:'POST',body:form,idem:'tb-merch-order-'+order.id});
 if(!checkout.id||!checkout.url?.startsWith('https://checkout.stripe.com/')||checkout.amount_total!==q.totalCents)throw Error('Invalid merch checkout');
 const attached=await ok(db.from('tb_merch_orders').update({stripe_session_id:checkout.id}).eq('id',order.id).eq('status','reserved').select('id').maybeSingle());
 if(!attached)throw Error('Could not attach merch checkout');
 return {url:checkout.url};
}

/* ---------- Verified payment ---------- */
const live=checkout=>process.env.VERCEL_ENV!=='production'||checkout.livemode===true;
export async function fulfilMerchFee(db,checkout){
 const id=checkout.metadata?.merch_entitlement_id;
 if(!live(checkout)||!UUID.test(id||''))throw Error('Merch fee reference missing');
 const row=await ok(db.from('tb_merch_entitlements').select('*').eq('id',id).single());
 if(checkout.metadata.purchase_type!=='merch_event_fee'||checkout.client_reference_id!==row.id||row.stripe_session_id!==checkout.id||checkout.payment_status!=='paid'||checkout.currency?.toLowerCase()!==row.currency||checkout.amount_total!==row.amount_cents||row.amount_cents!==MERCH_FEES[row.currency]||row.policy!==FEE_POLICY)throw Error('Merch fee payment mismatch');
 if(row.status==='paid')return {status:'paid'};
 const saved=await ok(db.from('tb_merch_entitlements').update({status:'paid',paid_at:new Date().toISOString(),stripe_payment_intent:typeof checkout.payment_intent==='string'?checkout.payment_intent:checkout.payment_intent?.id||null}).eq('id',row.id).eq('status','pending').select('id').maybeSingle());
 return {status:saved?'paid':'duplicate'};
}
export async function fulfilMerchOrder(db,checkout,{stripe}){
 const id=checkout.metadata?.merch_order_id;
 if(!live(checkout)||!UUID.test(id||''))throw Error('Merch order reference missing');
 const order=await ok(db.from('tb_merch_orders').select('*').eq('id',id).single());
 if(checkout.metadata.purchase_type!=='merch_order'||checkout.client_reference_id!==order.id||order.stripe_session_id!==checkout.id||checkout.payment_status!=='paid'||checkout.currency?.toLowerCase()!==order.currency||checkout.amount_total!==order.total_cents)throw Error('Merch order payment mismatch');
 const pi=typeof checkout.payment_intent==='string'?checkout.payment_intent:checkout.payment_intent?.id;
 const payment=await stripe('/v1/payment_intents/'+encodeURIComponent(pi)+'?expand[]=latest_charge.balance_transaction');
 const charge=payment?.latest_charge,balance=charge?.balance_transaction;
 if(payment?.status!=='succeeded'||typeof charge!=='object'||charge.paid!==true||charge.captured!==true||charge.amount!==order.total_cents||charge.currency!==order.currency||!balance||typeof balance!=='object'||!Number.isSafeInteger(balance.fee))throw Error('Merch charge reconciliation pending');
 // Stripe reports its fee in the currency the money settles in.
 let fee=balance.fee;
 if(balance.currency!==order.currency){const rate=Number(balance.exchange_rate);if(!(rate>0))throw Error('Merch fee conversion pending');fee=Math.ceil(balance.fee/rate);}
 if(order.status==='reserved'){
  const paid=await ok(db.from('tb_merch_orders').update({status:'paid',paid_at:new Date(charge.created*1000).toISOString(),stripe_payment_intent:pi,stripe_charge_id:charge.id,updated_at:new Date().toISOString()}).eq('id',order.id).eq('status','reserved').select('id').maybeSingle());
  if(!paid&&(await ok(db.from('tb_merch_orders').select('status').eq('id',order.id).single())).status==='reserved')throw Error('Merch order could not be marked paid');
 }else if(order.stripe_charge_id!==charge.id)throw Error('Merch order was paid by a different charge');
 // Safe to repeat: each line and each job exists at most once.
 await ledger(db,order,[['retail',order.retail_cents,'sale'],['shipping_collected',order.shipping_cents,'sale'],['output_tax',-order.output_tax_cents,'sale',{vatBps:order.quote?.vatBps}],['payment_fee',-fee,charge.id,{settlementCurrency:balance.currency}]]);
 await enqueue(db,'supplier_draft',order.id,'supplier_draft:'+order.id);
 await enqueue(db,'email',order.id,'email:'+order.id+':accepted',{kind:'accepted'});
 return {status:'paid'};
}
// Refunds and disputes, always read back from Stripe.
export async function refreshMerchCharge(db,chargeId,{stripe}){
 const order=await ok(db.from('tb_merch_orders').select('*').eq('stripe_charge_id',chargeId).maybeSingle());
 if(!order)return null;
 const charge=await stripe('/v1/charges/'+encodeURIComponent(chargeId));
 const refunds=charge.refunds?.data||(await stripe('/v1/refunds?charge='+encodeURIComponent(chargeId)+'&limit=100')).data||[];
 if(charge.id!==chargeId||charge.amount!==order.total_cents)throw Error('Merch charge mismatch');
 const done=refunds.filter(r=>r.status==='succeeded'&&Number.isSafeInteger(r.amount)&&r.amount>0);
 const refunded=done.reduce((s,r)=>s+r.amount,0);
 if(refunded>order.total_cents)throw Error('Merch refund exceeds the order');
 for(const r of done)await ledger(db,order,[['refund',-r.amount,r.id],['output_tax_refund',Math.round(order.output_tax_cents*r.amount/order.total_cents),r.id]]);
 const early=['paid','supplier_draft'].includes(order.status),full=refunded===order.total_cents;
 const patch={refunded_cents:refunded,disputed:charge.disputed===true,updated_at:new Date().toISOString()};
 // Money back before anything was sent to print: the supplier order must not go ahead.
 if(full&&early)patch.status='refunded';
 else if(charge.disputed===true&&early&&!order.hold_reason)patch.hold_reason='dispute';
 await ok(db.from('tb_merch_orders').update(patch).eq('id',order.id));
 if(full&&early&&order.supplier_order_id)await enqueue(db,'supplier_cancel',order.id,'supplier_cancel:'+order.id);
 if(full)await enqueue(db,'email',order.id,'email:'+order.id+':refunded',{kind:'refunded'});
 // Profit already paid to the organiser: a person checks the share is taken back.
 if(refunded>order.refunded_cents||(charge.disputed===true&&!order.disputed)){
  const paid=await ok(db.from('tb_merch_payouts').select('status').eq('order_id',order.id).maybeSingle());
  if(paid&&['transferred','paid_out'].includes(paid.status))await enqueue(db,'alert',order.id,'alert:'+order.id+':after_payout:'+refunded+':'+(charge.disputed===true),{reason:'after_payout'});
 }
 return {refunded,full};
}

/* ---------- Supplier work queue ---------- */
const findSupplierOrder=async(supplier,order)=>{try{return await supplier('/orders/@'+order.external_id);}catch(e){if(e.supplierStatus===404)return null;throw e;}};
function sameOrder(remote,order){
 if(!remote||remote.external_id!==order.external_id||(remote.store!=null&&Number(remote.store)!==TICKET_BUNKER_STORE_ID)||!Number.isSafeInteger(remote.id))throw merchError('Supplier order does not match.',503);
 return remote;
}
async function draftBody(db,order){
 const a=order.address,items=[];
 for(const it of order.items){
  const files=[];
  for(const f of it.files){
   // The exact file that was approved and paid for; a week is long enough for Printful to fetch it.
   const signed=await db.storage.from(MERCH_BUCKET).createSignedUrl(f.printPath,604800);
   if(signed.error||!signed.data?.signedUrl)throw merchError('Approved print file is missing.',503,{hold:'artwork_missing'});
   files.push({type:f.placement==='front'?'default':'back',url:signed.data.signedUrl});
  }
  items.push({external_id:(order.external_id.slice(0,24)+String(items.length).padStart(2,'0')),variant_id:it.variantId,quantity:it.quantity,retail_price:(it.unitCents/100).toFixed(2),name:it.title,files});
 }
 return {external_id:order.external_id,shipping:order.quote.delivery.id,packing_slip:{store_name:'Ticket Bunker',email:'bookings@theticketbunker.com',message:'Thanks for your order. Questions? Email bookings@theticketbunker.com'},recipient:{name:order.name,address1:a.line1,...(a.line2?{address2:a.line2}:{}),city:a.city,...(a.state?{state_code:a.state}:{}),country_code:a.country,zip:a.postcode,email:order.email,...(a.phone?{phone:a.phone}:{})},items};
}
const hold=(db,order,reason)=>ok(db.from('tb_merch_orders').update({hold_reason:reason,updated_at:new Date().toISOString()}).eq('id',order.id)).then(()=>enqueue(db,'alert',order.id,'alert:'+order.id+':'+reason,{reason}));
const payable=o=>o.refunded_cents===0&&!o.disputed&&!o.hold_reason;

export const handlers={
 // Step 1: an unconfirmed draft. Printful makes and charges nothing for a draft.
 async supplier_draft(db,job,order,{supplier}){
  if(order.status!=='paid'||!payable(order))return;
  // If an earlier attempt may have reached Printful, look for it before creating anything.
  let remote=order.supplier_requested_at?await findSupplierOrder(supplier,order):null;
  if(!remote){
   const body=await draftBody(db,order);
   await ok(db.from('tb_merch_orders').update({supplier_requested_at:new Date().toISOString()}).eq('id',order.id));
   remote=await supplier('/orders',{method:'POST',body});
  }
  sameOrder(remote,order);
  if(remote.status!=='draft')throw merchError('Supplier order is not a draft.',503,{hold:'supplier_state'});
  await ok(db.from('tb_merch_orders').update({status:'supplier_draft',supplier_order_id:remote.id,supplier_status:remote.status,supplier_costs:remote.costs||null,supplier_synced_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',order.id).eq('status','paid'));
  await enqueue(db,'supplier_confirm',order.id,'supplier_confirm:'+order.id);
 },
 // Step 2: confirm only when payment, artwork, cost and supplier funding all still hold.
 async supplier_confirm(db,job,order,{supplier,loadFx,env=process.env}){
  if(order.status!=='supplier_draft'||!payable(order))return;
  const remote=sameOrder(await supplier('/orders/'+order.supplier_order_id),order);
  if(remote.status==='draft'){
   if(env.TB_MERCH_FUNDING_CONFIRMED!=='true')return hold(db,order,'funding_unconfirmed');
   const costs=supplierCosts(remote.costs);
   const fx=costs.currency===order.currency?null:await loadFx(today());
   const actual=convertCents(costs.totalCents,costs.currency,order.currency,fx);
   // Never print at a loss the buyer's payment does not cover.
   if(actual>order.total_cents-order.output_tax_cents-(order.quote?.paymentFeeEstimateCents||0))return hold(db,order,'cost_changed');
   if(remote.items?.length!==order.items.length||order.items.some((it,i)=>remote.items[i]?.variant_id!==it.variantId||remote.items[i]?.quantity!==it.quantity))return hold(db,order,'supplier_items_changed');
   await supplier('/orders/'+order.supplier_order_id+'/confirm',{method:'POST'});
  }else if(!['pending','inprocess','partial','fulfilled'].includes(remote.status))return hold(db,order,'supplier_state');
  // Already confirmed (by this attempt or an earlier one that timed out): never confirm twice.
  const confirmed=sameOrder(await supplier('/orders/'+order.supplier_order_id),order);
  const costs=supplierCosts(confirmed.costs),fx=costs.currency===order.currency?null:await loadFx(today());
  await ledger(db,order,[['supplier_cost',-convertCents(costs.totalCents,costs.currency,order.currency,fx),'order',{supplier:costs,fx:fx?{rate:fx.rate,date:fx.date}:null}]]);
  await ok(db.from('tb_merch_orders').update({status:SUPPLIER_STATUS[confirmed.status]||'confirmed',supplier_status:confirmed.status,supplier_costs:confirmed.costs,supplier_synced_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',order.id).eq('status','supplier_draft'));
 },
 async supplier_cancel(db,job,order,{supplier}){
  if(!order.supplier_order_id)return;
  const remote=sameOrder(await supplier('/orders/'+order.supplier_order_id),order);
  if(['draft','pending','onhold'].includes(remote.status))await supplier('/orders/'+order.supplier_order_id,{method:'DELETE'});
  else if(remote.status!=='canceled')await enqueue(db,'alert',order.id,'alert:'+order.id+':cancel_too_late',{reason:'cancel_too_late'});
  await ok(db.from('tb_merch_orders').update({supplier_status:'canceled',supplier_synced_at:new Date().toISOString()}).eq('id',order.id));
 },
 async sync(db,job,order,{supplier}){
  if(!order.supplier_order_id)return;
  const remote=sameOrder(await supplier('/orders/'+order.supplier_order_id),order);
  const patch={supplier_status:remote.status,supplier_synced_at:new Date().toISOString(),updated_at:new Date().toISOString()};
  const total=order.items.reduce((s,i)=>s+i.quantity,0);let shippedUnits=0,delivered=0;const shipments=Array.isArray(remote.shipments)?remote.shipments:[];
  for(const s of shipments){
   if(!s?.id)continue;
   const units=(s.items||[]).reduce((n,i)=>n+(Number(i.quantity)||0),0);shippedUnits+=units;
   // Printful's "fulfilled" means handed to the courier. Delivered needs the courier's own word.
   const deliveredAt=s.delivered_at?new Date(s.delivered_at*1000||s.delivered_at).toISOString():null;if(deliveredAt)delivered++;
   // A tracking page on the print supplier's own domain would name them, so only the courier's is kept.
   let tracking=null;try{const u=new URL(s.tracking_url);if(u.protocol==='https:'&&!/printful/i.test(u.hostname))tracking=u.href;}catch{}
   await ok(db.from('tb_merch_shipments').upsert({order_id:order.id,supplier_shipment_id:String(s.id),carrier:clean(s.carrier,60),service:clean(s.service,80),tracking_number:clean(s.tracking_number,80),tracking_url:tracking,items:(s.items||[]).map(i=>({itemId:i.item_id,quantity:i.quantity})),shipped_at:s.shipped_at?new Date(s.shipped_at*1000).toISOString():null,delivered_at:deliveredAt},{onConflict:'supplier_shipment_id'}));
   await enqueue(db,'email',order.id,'email:'+order.id+':shipped:'+s.id,{kind:shippedUnits<total?'partial':'shipped',shipment:String(s.id)});
  }
  const mapped=SUPPLIER_STATUS[remote.status];
  if(!['refunded','cancelled'].includes(order.status)||mapped==='cancelled'){
   if(shipments.length&&delivered===shipments.length&&shippedUnits>=total)patch.status='delivered';
   else if(mapped&&mapped!=='supplier_draft')patch.status=mapped;
  }
  if(remote.status==='onhold'&&order.hold_reason!=='supplier_hold'){patch.hold_reason='supplier_hold';await enqueue(db,'email',order.id,'email:'+order.id+':problem:onhold',{kind:'problem'});await enqueue(db,'alert',order.id,'alert:'+order.id+':supplier_hold',{reason:'supplier_hold'});}
  if(remote.status!=='onhold'&&order.hold_reason==='supplier_hold')patch.hold_reason=null;
  if(remote.status==='failed'){await enqueue(db,'email',order.id,'email:'+order.id+':problem:failed',{kind:'problem'});await enqueue(db,'alert',order.id,'alert:'+order.id+':supplier_failed',{reason:'supplier_failed'});}
  if(patch.status==='delivered'&&order.status!=='delivered')await enqueue(db,'email',order.id,'email:'+order.id+':delivered',{kind:'delivered'});
  await ok(db.from('tb_merch_orders').update(patch).eq('id',order.id));
 },
 async email(db,job,order,{sendEmail,origin}){
  const shipment=job.payload.shipment?await ok(db.from('tb_merch_shipments').select('*').eq('supplier_shipment_id',job.payload.shipment).maybeSingle()):null;
  const mail=buyerEmail(job.payload.kind,order,shipment,origin);
  if(mail)await sendEmail({to:order.email,subject:mail.subject,text:mail.text,key:job.dedupe_key,brand:'ticketbunker'});
 },
 async alert(db,job,order,{sendEmail,env=process.env}){
  const to=env.TB_MERCH_ALERT_EMAIL||env.BOOKING_NOTIFICATION_EMAIL;if(!to)throw merchError('Alert address is not configured.',503);
  await sendEmail({to,subject:'Merch order needs attention: '+(ALERTS[job.payload.reason]||job.payload.reason),text:'Order '+order.id+' for '+order.name+' needs attention.\n\nReason: '+(ALERTS[job.payload.reason]||job.payload.reason)+'\n\nOpen the control room to deal with it: '+(env.TB_ORIGIN||'https://theticketbunker.com')+'/control-room#merch',key:job.dedupe_key,brand:'ticketbunker'});
 }
};
const ALERTS={funding_unconfirmed:'Printful billing has not been confirmed, so the order was not sent to print.',cost_changed:'Printful now charges more than this order can cover.',supplier_items_changed:'The Printful draft does not match what the buyer ordered.',supplier_state:'The Printful order is in an unexpected state.',artwork_missing:'An approved print file is missing.',supplier_hold:'Printful has put the order on hold.',supplier_failed:'Printful could not make this order.',cancel_too_late:'The buyer was refunded but Printful had already started the order.',not_sent:'Paid more than 30 minutes ago and still not with Printful.',job_failed:'An automatic step kept failing.',no_tracking:'Marked as sent but no tracking number yet.',dispute:'The buyer has disputed the payment with their bank.',after_payout:'This order was refunded or disputed after its profit was paid to the organiser. Check the transfer was taken back in Stripe.',reversal_failed:'The refund went through but taking back the organiser\'s share failed. Reverse the transfer in Stripe.'};
const fmt=(c,cur)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:cur.toUpperCase()}).format(c/100);
const dateText=d=>new Intl.DateTimeFormat('en-GB',{dateStyle:'long',timeZone:'UTC'}).format(new Date(d));
export function buyerEmail(kind,order,shipment,origin='https://theticketbunker.com'){
 const list=order.items.map(i=>i.quantity+' × '+i.title+' ('+i.colour+', '+i.size+')').join('\n'),link='\n\nSee your order: '+origin+'/merch?order='+order.id;
 const track=shipment?.tracking_url?'\n\nTrack it: '+shipment.tracking_url:shipment?.tracking_number?'\n\nTracking number: '+shipment.tracking_number+(shipment.carrier?' ('+shipment.carrier+')':''):'';
 const hi='Hi '+order.name.split(' ')[0]+',\n\n';
 if(kind==='accepted')return {subject:'Order confirmed · your event merch',text:hi+'Thanks, your payment of '+fmt(order.total_cents,order.currency)+' has gone through and your order is confirmed.\n\n'+list+'\n\nEach item is printed to order. We expect it to arrive by '+dateText(order.latest_delivery_date)+', and we will email you when it is on its way.'+link};
 if(kind==='shipped')return {subject:'Your merch is on its way',text:hi+'Your order has been handed to the courier.'+track+link};
 if(kind==='partial')return {subject:'Part of your merch order is on its way',text:hi+'Part of your order has been handed to the courier. The rest is still being printed and will follow in a separate parcel. We will email you again when it leaves.'+track+link};
 if(kind==='problem')return {subject:'An update on your merch order',text:hi+'There is a problem with your order at the printers and we are looking into it now. You do not need to do anything. We will email you as soon as we know more, and if it cannot be made you will get your money back.'+link};
 if(kind==='delayed')return {subject:'Your merch order is taking longer than expected',text:hi+'Your order has not arrived by the date we expected ('+dateText(order.latest_delivery_date)+'). We are sorry. We are checking with the printers and the courier and will email you when we have a confirmed update.'+track+link};
 if(kind==='delivered')return {subject:'Your merch has been delivered',text:hi+'The courier has confirmed your order was delivered. Enjoy the event.\n\nIf anything is wrong with it, reply to this email with a photo within 30 days.'+link};
 if(kind==='refunded')return {subject:'Your merch order has been refunded',text:hi+'We have refunded '+fmt(order.total_cents,order.currency)+' to the card you paid with. It usually shows within 5 to 10 working days.'+link};
 return null;
}
export async function processJobs(db,deps,{limit=10,budgetMs=40000}={}){
 const started=Date.now(),token=randomUUID();let done=0,retried=0;
 const jobs=await ok(db.rpc('tb_merch_claim_jobs',{p_token:token,p_limit:limit,p_seconds:120}))||[];
 for(const job of jobs){
  if(Date.now()-started>budgetMs)break; // The lease lapses and the job is picked up next run.
  const mine=q=>q.eq('id',job.id).eq('lease_token',token);
  try{
   const order=job.order_id?await ok(db.from('tb_merch_orders').select('*').eq('id',job.order_id).single()):null;
   await handlers[job.kind](db,job,order,deps);
   await ok(mine(db.from('tb_merch_jobs').update({status:'done',done_at:new Date().toISOString(),lease_token:null,lease_until:null,last_error:null})));done++;
  }catch(error){
   retried++;
   if(error.hold&&job.order_id)await hold(db,{id:job.order_id},error.hold).catch(()=>{});
   const final=!!error.hold||job.attempts>=8;
   await ok(mine(db.from('tb_merch_jobs').update({status:final?'failed':'queued',lease_token:null,lease_until:null,last_error:clean(error.merch?error.message:(error.code||'unexpected_error'),200),run_after:new Date(Date.now()+Math.min(3600,30*2**Math.min(job.attempts,7))*1000).toISOString()})));
   if(final&&!error.hold&&job.order_id&&job.kind!=='alert')await enqueue(db,'alert',job.order_id,'alert:'+job.order_id+':job_failed:'+job.kind,{reason:'job_failed'}).catch(()=>{});
  }
 }
 return {claimed:jobs.length,done,retried};
}
// At least hourly: re-read every open order from Printful in case a message was missed,
// and raise the alarm on anything that has gone quiet.
export async function reconcile(db,now=Date.now()){
 const hour=new Date(now).toISOString().slice(0,13),stale=new Date(now-55*60000).toISOString();
 const open=await ok(db.from('tb_merch_orders').select('id,status,paid_at,supplier_order_id,supplier_synced_at,hold_reason,latest_delivery_date').in('status',OPEN_ORDER_STATES).limit(500));
 let queued=0;
 for(const o of open){
  if(o.supplier_order_id&&(!o.supplier_synced_at||o.supplier_synced_at<stale)){await enqueue(db,'sync',o.id,'sync:'+o.id+':'+hour);queued++;}
  if(o.status==='paid'&&!o.hold_reason&&Date.parse(o.paid_at)<now-30*60000)await enqueue(db,'alert',o.id,'alert:'+o.id+':not_sent',{reason:'not_sent'});
  if(['confirmed','in_production','partially_shipped','shipped'].includes(o.status)&&o.latest_delivery_date&&o.latest_delivery_date<new Date(now).toISOString().slice(0,10)){await enqueue(db,'email',o.id,'email:'+o.id+':delayed:'+o.latest_delivery_date,{kind:'delayed'});await enqueue(db,'alert',o.id,'alert:'+o.id+':late:'+o.latest_delivery_date,{reason:'Delivery is later than the date the buyer was given.'});}
 }
 return {open:open.length,queued};
}
// A message from Printful only tells us to look. It never changes an order by itself.
export async function supplierWebhook(db,payload,key){
 if(Number(payload?.store)!==TICKET_BUNKER_STORE_ID)return {ignored:'store'};
 const ext=String(payload?.data?.order?.external_id||'');
 if(!/^[a-f0-9]{32}$/.test(ext))return {ignored:'order'};
 const seen=await db.from('tb_merch_supplier_events').insert({event_key:key,event_type:clean(payload.type,40)});
 if(seen.error)return seen.error.code==='23505'?{duplicate:true}:Promise.reject(seen.error);
 const order=await ok(db.from('tb_merch_orders').select('id').eq('external_id',ext).maybeSingle());
 if(!order)return {ignored:'unknown'};
 await enqueue(db,'sync',order.id,'sync:'+order.id+':wh:'+key.slice(0,24));
 return {queued:true};
}

/* ---------- Reporting ---------- */
const STATUS_TEXT={reserved:'Waiting for payment',paid:'Paid · getting ready to print',supplier_draft:'Paid · getting ready to print',confirmed:'Sent to the printers',in_production:'Being printed',partially_shipped:'Part of your order is on its way',shipped:'On its way',delivered:'Delivered',failed:'Problem at the printers · we are on it',cancelled:'Cancelled',refunded:'Refunded'};
export async function buyerOrders(db,user){
 const email=user.email_confirmed_at&&user.email?user.email.toLowerCase():null;
 const mine=await ok(db.from('tb_merch_orders').select('id,email,buyer_user_id,currency,items,total_cents,shipping_cents,status,hold_reason,latest_delivery_date,created_at,event_id').or('buyer_user_id.eq.'+user.id+(email?',email.eq.'+email.replace(/[,()"\\]/g,''):'')).neq('status','reserved').order('created_at',{ascending:false}).limit(50));
 const owned=mine.filter(o=>o.buyer_user_id===user.id||(email&&o.email===email));
 const ships=owned.length?await ok(db.from('tb_merch_shipments').select('order_id,carrier,tracking_number,tracking_url,shipped_at,delivered_at').in('order_id',owned.map(o=>o.id))):[];
 return owned.map(o=>({id:o.id,placedAt:o.created_at,status:o.status,statusText:o.hold_reason==='supplier_hold'?STATUS_TEXT.failed:STATUS_TEXT[o.status],currency:o.currency,totalCents:o.total_cents,deliveryCents:o.shipping_cents,expectedBy:o.latest_delivery_date,items:o.items.map(i=>({title:i.title,colour:i.colour,size:i.size,quantity:i.quantity,unitCents:i.unitCents})),parcels:ships.filter(s=>s.order_id===o.id).map(s=>({carrier:s.carrier,trackingNumber:s.tracking_number,trackingUrl:s.tracking_url,sentAt:s.shipped_at,deliveredAt:s.delivered_at}))}));
}
// Organisers see money and units, never a buyer's name, email or address.
export async function organiserReport(db,organiserId){
 const [orders,lines,fees]=await Promise.all([
  ok(db.from('tb_merch_orders').select('id,event_id,currency,items,status,hold_reason,refunded_cents,total_cents').eq('organiser_profile_id',organiserId).neq('status','reserved').limit(2000)),
  ok(db.from('tb_merch_ledger').select('order_id,event_id,kind,amount_cents,currency').eq('organiser_profile_id',organiserId).limit(20000)),
  ok(db.from('tb_merch_entitlements').select('event_id,currency,amount_cents,status,paid_at').eq('organiser_profile_id',organiserId))]);
 const events={};
 for(const o of orders){
  const e=events[o.event_id]||={eventId:o.event_id,currency:o.currency,orders:0,units:0,salesCents:0,deliveryCents:0,taxCents:0,productionCents:0,cardFeesCents:0,refundsCents:0,profitCents:0,settledProfitCents:0,pendingProfitCents:0,needsAttention:0,costsPending:0};
  const mine=lines.filter(l=>l.order_id===o.id),sum=k=>mine.filter(l=>k.includes(l.kind)).reduce((s,l)=>s+l.amount_cents,0);
  const net=mine.reduce((s,l)=>s+l.amount_cents,0),costed=mine.some(l=>l.kind==='supplier_cost')||['refunded','cancelled'].includes(o.status);
  e.orders++;e.units+=o.items.reduce((s,i)=>s+i.quantity,0);e.salesCents+=sum(['retail']);e.deliveryCents+=sum(['shipping_collected']);e.taxCents+=-sum(['output_tax','output_tax_refund']);e.productionCents+=-sum(['supplier_cost','supplier_refund','reprint_cost']);e.cardFeesCents+=-sum(['payment_fee']);e.refundsCents+=-sum(['refund']);
  // Profit only counts once the real Printful bill for the order is known.
  if(!costed){e.costsPending++;continue;}
  e.profitCents+=net;if(o.status==='delivered'&&!o.hold_reason)e.settledProfitCents+=net;else e.pendingProfitCents+=net;
  if(o.hold_reason||o.status==='failed')e.needsAttention++;
 }
 return {events:Object.values(events),fees:fees.map(f=>({eventId:f.event_id,currency:f.currency,amountCents:f.amount_cents,status:f.status,paidAt:f.paid_at})),platformPercentage:0};
}
