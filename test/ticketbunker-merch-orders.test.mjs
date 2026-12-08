// Checkout, verified payment, ledger, supplier work queue, delivery updates and reporting,
// including replays and failures. No real provider is called.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fakeDb,response} from './helpers/merch-fake-db.mjs';
import {readFile} from 'node:fs/promises';
import {deliveryChoices,publicQuote,createMerchCheckout,fulfilMerchFee,fulfilMerchOrder,refreshMerchCharge,processJobs,reconcile,supplierWebhook,buyerOrders,organiserReport,buyerEmail,storefront} from '../api/lib/ticketbunker-merch-orders.js';
import {merchError} from '../api/lib/ticketbunker-merch.js';
import {createShopHandler} from '../api/merch.js';
import {createSyncHandler} from '../api/merch-sync.js';
import {createAdminHandler} from '../api/merch-admin.js';

const ENV={TB_MERCH_FEE_ENABLED:'true',TB_MERCH_SALES_ENABLED:'true',TB_MERCH_OUTPUT_VAT_BPS:'{"PT":2300,"GB":2000}',TB_MERCH_CARD_FEE:'150,25,20',TB_MERCH_FUNDING_CONFIRMED:'true',TB_MERCH_ALERT_EMAIL:'team@example.com'};
const E='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',P='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',PRINT='u1/p/a/print-1800x2400.png';
const area={width:1800,height:2400,dpi:150,printfileId:1};
const day=n=>new Date(Date.now()+n*86400000).toISOString();
function world(){
 const db=fakeDb({
  sb_event_organisers:[{id:'org1',owner_user_id:'u1',status:'approved',tax_review_complete:true,stripe_account_id:'acct_x',stripe_capabilities_ready:true}],
  sb_events:[{id:E,organiser_profile_id:'org1',title:'Friday Sessions',slug:'friday',status:'published',currency:'eur',internal_free_test:false,public_beta_test:false,starts_at:day(30),ends_at:day(31)}],
  tb_merch_entitlements:[{id:'ent1',organiser_profile_id:'org1',event_id:E,status:'paid'}],
  tb_merch_products:[{id:P,organiser_profile_id:'org1',event_id:E,title:'Event tee',product_id:71,product_title:'T-shirt',currency:'eur',price_cents:3000,variant_ids:[4012,4013],placements:['front'],print_profile:[{id:4012,color:'White',colorCode:'#ffffff',size:'M',areas:{front:area}},{id:4013,color:'White',colorCode:'#ffffff',size:'L',areas:{front:area}}],revision:1,version:1,status:'artwork_approved',sale_state:'on',rights_confirmed_at:'x',mockups:[{placement:'front',path:'mockups/1.jpg'}]}],
  tb_merch_artworks:[{id:'art1',product_id:P,revision:1,placement:'front',status:'approved',print_files:[{key:'1800x2400',path:PRINT}],content_hash:'norm',raw_hash:'raw'}]
 });
 db.files.set(PRINT,Buffer.from('png'));db.files.set('mockups/1.jpg',Buffer.from('jpg'));
 const calls=[],remote={order:null,postFails:0,confirmFails:0,vat:'3.22',total:'17.22'};
 const costs=()=>({currency:'EUR',subtotal:'10.00',shipping:'4.00',vat:remote.vat,total:remote.total});
 const supplier=async(path,{method='GET',body}={})=>{
  calls.push(method+' '+path);
  if(path==='/shipping/rates')return [{id:'STANDARD',name:'Flat rate',rate:'4.00',currency:'EUR',minDeliveryDays:5,maxDeliveryDays:8},{id:'EXPRESS',name:'Express',rate:'9.00',currency:'EUR',minDeliveryDays:1,maxDeliveryDays:2},{id:'bad id',rate:'1.00',maxDeliveryDays:1}];
  if(path==='/orders/estimate-costs')return {costs:body.shipping==='EXPRESS'?{currency:'EUR',subtotal:'10.00',shipping:'9.00',vat:'4.37',total:'23.37'}:costs()};
  if(path.startsWith('/orders/@')){if(!remote.order||'/orders/@'+remote.order.external_id!==path)throw merchError('missing',503,{supplierStatus:404});return {...remote.order};}
  if(path==='/orders'&&method==='POST'){
   // Printful creates the order, but the answer can be lost on the way back.
   remote.order={id:9001,external_id:body.external_id,store:19200103,status:'draft',costs:costs(),items:body.items.map(i=>({variant_id:i.variant_id,quantity:i.quantity,files:i.files})),shipping:body.shipping,recipient:body.recipient,shipments:[]};
   if(remote.postFails-->0)throw merchError('timeout',503,{uncertain:true});
   return {...remote.order};
  }
  if(path==='/orders/9001/confirm'){remote.order.status='pending';if(remote.confirmFails-->0)throw merchError('timeout',503,{uncertain:true});return {...remote.order};}
  if(path==='/orders/9001'&&method==='DELETE'){remote.order.status='canceled';return {...remote.order};}
  if(path==='/orders/9001')return {...remote.order};
  throw Error('unexpected supplier call '+path);
 };
 const sessions=[],charge={id:'ch_1',paid:true,captured:true,amount:3492,currency:'eur',created:1796000000,disputed:false,balance_transaction:{fee:80,currency:'eur'},refunds:{data:[]}};
 const stripe=async(path,o={})=>{
  if(path==='/v1/checkout/sessions'){const total=Object.keys(o.body).filter(k=>/unit_amount/.test(k)).reduce((s,k)=>s+Number(o.body[k])*Number(o.body[k.replace('[price_data][unit_amount]','[quantity]')]),0);sessions.push(o);return {id:'cs_'+sessions.length,url:'https://checkout.stripe.com/c/'+sessions.length,status:'open',amount_total:total};}
  if(path.startsWith('/v1/checkout/sessions/'))return {status:'open',url:'https://checkout.stripe.com/c/1'};
  if(path.startsWith('/v1/payment_intents/'))return {status:'succeeded',latest_charge:charge};
  if(path.startsWith('/v1/charges/'))return charge;
  if(path==='/v1/refunds')return {status:'succeeded'};
  throw Error('unexpected stripe call '+path);
 };
 const sent=[];
 const deps={supplier,loadFx:async()=>({rate:0.84,date:'2026-12-08',base:'EUR',quote:'GBP'}),sendEmail:async m=>{sent.push(m);},origin:'https://theticketbunker.com',env:ENV};
 const input={requestId:'cccccccc-cccc-4ccc-8ccc-cccccccccccc',eventId:E,name:'Alex Buyer',email:'Alex@Example.com',acceptTerms:true,shippingId:'STANDARD',expectedTotalCents:3492,items:[{productId:P,variantId:4012,quantity:1}],address:{country:'pt',line1:'Rua 1',city:'Faro',postcode:'8000-123'}};
 const checkout=(extra={})=>createMerchCheckout({db,supplier,stripe,loadFx:deps.loadFx,input:{...input,...extra},origin:deps.origin,env:ENV});
 const paidEvent=()=>{const o=db.rows('tb_merch_orders')[0];return {id:o.stripe_session_id,client_reference_id:o.id,payment_status:'paid',currency:'eur',amount_total:3492,payment_intent:'pi_1',metadata:{purchase_type:'merch_order',merch_order_id:o.id}};};
 const run=()=>processJobs(db,deps);
 const dueNow=()=>db.rows('tb_merch_jobs').forEach(j=>{if(j.status==='queued'){j.run_after=day(-1);j.lease_until=null;}});
 const order=()=>db.rows('tb_merch_orders')[0];
 return {db,calls,remote,supplier,stripe,sessions,charge,sent,deps,input,checkout,paidEvent,run,dueNow,order};
}
const count=(list,text)=>list.filter(c=>c===text).length;

test('buyers are offered standard and fast delivery, with a clear before-the-event answer',()=>{
 const rates=[{id:'STANDARD',name:'Flat',rate:'4.00',maxDeliveryDays:8},{id:'EXPRESS',name:'Express',rate:'9.00',maxDeliveryDays:2},{id:'PRIORITY',name:'Mid',rate:'6.00',maxDeliveryDays:5}];
 const soon=deliveryChoices(rates,5,day(9));
 assert.deepEqual(soon.map(c=>[c.id,c.kind,c.label,c.beforeEvent]),[['STANDARD','standard','Standard delivery',false],['EXPRESS','fast','Fast delivery',true]]);
 assert.deepEqual(deliveryChoices(rates,5,day(60)).map(c=>c.beforeEvent),[true,true]);
 assert.equal(deliveryChoices([rates[0]],5,day(60)).length,1);assert.deepEqual(deliveryChoices([{id:'X',rate:'1.00'}],5,day(60)),[]);
});
test('the shop is empty while sales are off, and shows only products that are ready',async()=>{
 const w=world();
 assert.deepEqual((await storefront(w.db,E,{})).products,[]);
 const shop=await storefront(w.db,E,ENV);
 assert.equal(shop.products.length,1);assert.deepEqual(shop.countries,['GB','PT']);assert.equal(shop.products[0].images.length,1);assert.equal(shop.products[0].type,'T-shirt');
 assert.equal(JSON.stringify(shop).includes('print_profile'),false);
 w.db.rows('tb_merch_entitlements')[0].status='pending';assert.deepEqual((await storefront(w.db,E,ENV)).products,[]);
 const res=response();await createShopHandler({database:()=>w.db,env:{}})({method:'POST',headers:{},body:{action:'checkout'}},res);assert.equal(res.statusCode,503);
});
test('a quote shows the buyer totals and delivery only, never costs or profit',async()=>{
 const w=world();
 const q=await publicQuote({db:w.db,supplier:w.supplier,loadFx:w.deps.loadFx,input:w.input,env:ENV});
 assert.deepEqual(q.options.map(o=>[o.kind,o.itemsCents,o.deliveryCents,o.totalCents,o.available,o.beforeEvent]),[['standard',3000,492,3492,true,true],['fast',3000,1107,4107,true,true]]);
 assert.equal(/profit|supplier|fee/i.test(JSON.stringify(q)),false);
 await assert.rejects(publicQuote({db:w.db,supplier:w.supplier,loadFx:w.deps.loadFx,input:{...w.input,address:{country:'US'}},env:ENV}),/cannot deliver/);
});
test('checkout saves an unchangeable record of exactly what was bought and charges exactly the quote',async()=>{
 const w=world();
 const stale=await w.checkout({expectedTotalCents:3400}).catch(e=>e);
 assert.equal(stale.status,409);assert.equal(stale.quote.totalCents,3492);assert.equal(w.db.rows('tb_merch_orders').length,0);
 await assert.rejects(w.checkout({acceptTerms:false}),/terms/);await assert.rejects(w.checkout({items:[{productId:P,variantId:9999,quantity:1}]}),/no longer available/);
 const out=await w.checkout();assert.match(out.url,/^https:\/\/checkout\.stripe\.com\//);
 const o=w.order(),form=w.sessions[0].body;
 assert.match(o.external_id,/^[a-f0-9]{32}$/);assert.equal(o.external_id,o.id.replace(/-/g,''));assert.equal(o.email,'alex@example.com');
 assert.deepEqual([o.retail_cents,o.shipping_cents,o.total_cents,o.output_tax_cents,o.supplier_estimate_cents],[3000,492,3492,653,1722]);
 assert.deepEqual(o.items[0].files,[{placement:'front',artworkId:'art1',contentHash:'norm',rawHash:'raw',printPath:PRINT,areaKey:'1800x2400'}]);assert.equal(o.items[0].revision,1);
 assert.equal(form['managed_payments[enabled]'],'false');assert.equal(form['metadata[purchase_type]'],'merch_order');assert.equal(form['line_items[1][price_data][unit_amount]'],'492');assert.equal(w.sessions[0].idem,'tb-merch-order-'+o.id);
 // Pressing pay twice returns the same payment page and never a second order.
 assert.equal((await w.checkout()).url,out.url);assert.equal(w.db.rows('tb_merch_orders').length,1);assert.equal(w.sessions.length,1);
});
test('only a payment that matches the saved order marks it paid, and replays change nothing',async()=>{
 const w=world();await w.checkout();const event=w.paidEvent();
 for(const bad of [{amount_total:3491},{currency:'gbp'},{id:'cs_other'},{payment_status:'unpaid'},{client_reference_id:'x'}])await assert.rejects(fulfilMerchOrder(w.db,{...event,...bad},{stripe:w.stripe}),/mismatch/);
 assert.equal(w.order().status,'reserved');assert.equal(w.db.rows('tb_merch_jobs').length,0);
 await fulfilMerchOrder(w.db,event,{stripe:w.stripe});await fulfilMerchOrder(w.db,event,{stripe:w.stripe});
 assert.equal(w.order().status,'paid');assert.equal(w.order().stripe_charge_id,'ch_1');
 assert.deepEqual(w.db.rows('tb_merch_ledger').map(l=>[l.kind,l.amount_cents]),[['retail',3000],['shipping_collected',492],['output_tax',-653],['payment_fee',-80]]);
 assert.deepEqual(w.db.rows('tb_merch_jobs').map(j=>j.kind).sort(),['email','supplier_draft']);
});
test('the merch fee is marked paid once, only for the exact amount',async()=>{
 const db=fakeDb({tb_merch_entitlements:[{id:'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',status:'pending',currency:'eur',amount_cents:4900,policy:'2026-12-07-per-event',stripe_session_id:'cs_fee'}]});
 const paid={id:'cs_fee',client_reference_id:'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',payment_status:'paid',currency:'eur',amount_total:4900,payment_intent:'pi_f',metadata:{purchase_type:'merch_event_fee',merch_entitlement_id:'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'}};
 await assert.rejects(fulfilMerchFee(db,{...paid,amount_total:100}),/mismatch/);
 assert.equal((await fulfilMerchFee(db,paid)).status,'paid');assert.equal((await fulfilMerchFee(db,paid)).status,'paid');assert.equal(db.rows('tb_merch_entitlements')[0].status,'paid');
});
test('one paid order becomes one Printful order, confirmed once, even when Printful times out',async()=>{
 const w=world();await w.checkout();await fulfilMerchOrder(w.db,w.paidEvent(),{stripe:w.stripe});
 w.remote.postFails=1;w.remote.confirmFails=1;
 await w.run(); // create reaches Printful but the answer is lost
 assert.equal(w.order().status,'paid');assert.ok(w.order().supplier_requested_at);
 w.dueNow();await w.run(); // retry looks the order up by its fixed reference instead of creating another
 assert.equal(w.order().status,'supplier_draft');assert.equal(w.order().supplier_order_id,9001);assert.equal(count(w.calls,'POST /orders'),1);assert.ok(w.calls.includes('GET /orders/@'+w.order().external_id));
 w.dueNow();await w.run(); // confirm reaches Printful, answer lost
 w.dueNow();await w.run(); // retry sees it is already confirmed
 assert.equal(w.order().status,'confirmed');assert.equal(count(w.calls,'POST /orders/9001/confirm'),1);
 assert.deepEqual(w.db.rows('tb_merch_ledger').filter(l=>l.kind==='supplier_cost').map(l=>l.amount_cents),[-1722]);
 // Replaying the signed payment afterwards queues nothing new.
 await fulfilMerchOrder(w.db,w.paidEvent(),{stripe:w.stripe});w.dueNow();await w.run();
 assert.equal(count(w.calls,'POST /orders'),1);assert.equal(count(w.calls,'POST /orders/9001/confirm'),1);
 assert.equal(w.sent.filter(m=>/confirmed/.test(m.subject)).length,1);
});
test('an order is not sent to print without confirmed funding, at a loss, or with missing artwork',async()=>{
 let w=world();await w.checkout();await fulfilMerchOrder(w.db,w.paidEvent(),{stripe:w.stripe});
 w.deps.env={...ENV,TB_MERCH_FUNDING_CONFIRMED:''};await w.run();w.dueNow();await w.run();
 assert.equal(w.order().hold_reason,'funding_unconfirmed');assert.equal(count(w.calls,'POST /orders/9001/confirm'),0);assert.equal(w.remote.order.status,'draft');
 w=world();await w.checkout();await fulfilMerchOrder(w.db,w.paidEvent(),{stripe:w.stripe});
 w.remote.vat='20.00';w.remote.total='34.00';await w.run();w.dueNow();await w.run();
 assert.equal(w.order().hold_reason,'cost_changed');assert.equal(count(w.calls,'POST /orders/9001/confirm'),0);
 w=world();await w.checkout();await fulfilMerchOrder(w.db,w.paidEvent(),{stripe:w.stripe});
 w.db.files.delete(PRINT);await w.run();
 assert.equal(w.order().hold_reason,'artwork_missing');assert.equal(count(w.calls,'POST /orders'),0);
 w.dueNow();await w.run();assert.ok(w.sent.some(m=>m.to==='team@example.com'&&/missing/.test(m.text)));
});
test('a refund before printing stops the order; replays do not double count',async()=>{
 const w=world();await w.checkout();await fulfilMerchOrder(w.db,w.paidEvent(),{stripe:w.stripe});await w.run();
 w.charge.refunds={data:[{id:'re_1',status:'succeeded',amount:3492},{id:'re_p',status:'pending',amount:1}]};
 await refreshMerchCharge(w.db,'ch_1',{stripe:w.stripe});await refreshMerchCharge(w.db,'ch_1',{stripe:w.stripe});
 assert.equal(w.order().status,'refunded');assert.equal(w.order().refunded_cents,3492);
 assert.deepEqual(w.db.rows('tb_merch_ledger').filter(l=>/refund/.test(l.kind)).map(l=>[l.kind,l.amount_cents]),[['refund',-3492],['output_tax_refund',653]]);
 w.dueNow();await w.run();w.dueNow();await w.run();
 assert.equal(w.remote.order.status,'canceled');assert.equal(count(w.calls,'POST /orders/9001/confirm'),0);assert.equal(w.sent.filter(m=>/refunded/.test(m.subject)).length,1);
 assert.equal(await refreshMerchCharge(w.db,'ch_unknown',{stripe:w.stripe}),null);
});
async function confirmedOrder(){const w=world();await w.checkout({items:[{productId:P,variantId:4012,quantity:1},{productId:P,variantId:4013,quantity:1}],expectedTotalCents:6492});
 w.charge.amount=6492;const e={...w.paidEvent(),amount_total:6492};await fulfilMerchOrder(w.db,e,{stripe:w.stripe});await w.run();w.dueNow();await w.run();w.dueNow();await w.run();return w;}
test('shipping updates email the buyer once each: part sent, all sent, then delivered only on courier evidence',async()=>{
 const w=await confirmedOrder();assert.equal(w.order().status,'confirmed');w.sent.length=0;
 const sync=async()=>{await reconcile(w.db,Date.now()+3600000*(++hours));w.dueNow();await w.run();};let hours=0;
 w.remote.order.status='partial';w.remote.order.shipments=[{id:501,carrier:'CTT',tracking_number:'AB1',tracking_url:'https://track.example/AB1',shipped_at:1796100000,items:[{item_id:1,quantity:1}]}];
 await sync();await sync();
 assert.equal(w.order().status,'partially_shipped');assert.deepEqual(w.sent.map(m=>m.subject),['Part of your merch order is on its way']);assert.match(w.sent[0].text,/track\.example\/AB1/);
 w.remote.order.status='fulfilled';w.remote.order.shipments.push({id:502,carrier:'CTT',tracking_number:'AB2',tracking_url:'javascript:alert(1)',shipped_at:1796200000,items:[{item_id:2,quantity:1}]});
 await sync();await sync();
 assert.equal(w.order().status,'shipped');assert.deepEqual(w.sent.map(m=>m.subject),['Part of your merch order is on its way','Your merch is on its way']);
 assert.equal(w.db.rows('tb_merch_shipments').length,2);assert.equal(w.db.rows('tb_merch_shipments')[1].tracking_url,null);
 // "Fulfilled" at Printful is not delivery.
 assert.equal(w.sent.some(m=>/delivered/.test(m.subject)),false);
 w.remote.order.shipments.forEach(s=>s.delivered_at=1796300000);await sync();await sync();
 assert.equal(w.order().status,'delivered');assert.equal(w.sent.filter(m=>/delivered/.test(m.subject)).length,1);
 assert.equal(new Set(w.sent.map(m=>m.key)).size,w.sent.length);
});
test('holds, failures and late deliveries tell the buyer and the team once, not every hour',async()=>{
 const w=await confirmedOrder();w.sent.length=0;let hours=0;
 const sync=async()=>{await reconcile(w.db,Date.now()+3600000*(++hours));w.dueNow();await w.run();w.dueNow();await w.run();};
 w.remote.order.status='onhold';await sync();await sync();await sync();
 assert.equal(w.order().hold_reason,'supplier_hold');assert.equal(w.sent.filter(m=>m.to==='alex@example.com').length,1);assert.equal(w.sent.filter(m=>m.to==='team@example.com').length,1);
 w.remote.order.status='inprocess';await sync();assert.equal(w.order().hold_reason,null);assert.equal(w.order().status,'in_production');
 w.db.rows('tb_merch_orders')[0].latest_delivery_date='2026-01-01';await sync();await sync();
 assert.equal(w.sent.filter(m=>/longer than expected/.test(m.subject)).length,1);
});
test('a Printful message only triggers a fresh read; wrong store, repeats and unknown orders do nothing',async()=>{
 const w=await confirmedOrder();const ext=w.order().external_id,before=w.db.rows('tb_merch_jobs').length;
 assert.deepEqual(await supplierWebhook(w.db,{type:'package_shipped',store:555,data:{order:{external_id:ext,status:'fulfilled'}}},'k0'),{ignored:'store'});
 assert.deepEqual(await supplierWebhook(w.db,{type:'package_shipped',store:19200103,data:{order:{external_id:'f'.repeat(32)}}},'k1'),{ignored:'unknown'});
 assert.deepEqual(await supplierWebhook(w.db,{type:'package_shipped',store:19200103,data:{order:{external_id:ext,status:'fulfilled'}}},'k2'),{queued:true});
 assert.deepEqual(await supplierWebhook(w.db,{type:'package_shipped',store:19200103,data:{order:{external_id:ext,status:'fulfilled'}}},'k2'),{duplicate:true});
 assert.equal(w.db.rows('tb_merch_jobs').length,before+1);
 w.dueNow();await w.run();assert.equal(w.order().status,'confirmed'); // the claimed "fulfilled" was not believed
 const handler=createSyncHandler({database:()=>w.db,env:{TB_MERCH_WEBHOOK_KEY:'k'.repeat(40),CRON_SECRET:'c'.repeat(40)}});
 let res=response();await handler({method:'POST',query:{key:'wrong'},headers:{},body:'{}'},res);assert.equal(res.statusCode,401);
 res=response();await handler({method:'GET',query:{},headers:{authorization:'Bearer nope'}},res);assert.equal(res.statusCode,401);
 res=response();await handler({method:'GET',query:{},headers:{authorization:'Bearer '+'c'.repeat(40)}},res);assert.deepEqual(res.body,{status:'disabled'});
});
test('a job that keeps failing stops and alerts the team; a paid order that never reaches Printful is flagged',async()=>{
 const w=world();await w.checkout();await fulfilMerchOrder(w.db,w.paidEvent(),{stripe:w.stripe});
 w.deps.supplier=async()=>{throw merchError('down',503);};
 for(let i=0;i<9;i++){w.dueNow();await w.run();}
 const job=w.db.rows('tb_merch_jobs').find(j=>j.kind==='supplier_draft');assert.equal(job.status,'failed');assert.ok(w.db.rows('tb_merch_jobs').some(j=>/job_failed/.test(j.dedupe_key)));
 w.db.rows('tb_merch_orders')[0].paid_at=day(-1);await reconcile(w.db);await reconcile(w.db);
 assert.equal(w.db.rows('tb_merch_jobs').filter(j=>/not_sent/.test(j.dedupe_key)).length,1);
});
test('buyers see only their own orders; organisers see money and units but no buyer details',async()=>{
 const w=await confirmedOrder();
 const mine=await buyerOrders(w.db,{id:'buyer',email:'alex@example.com',email_confirmed_at:'yes'});
 assert.equal(mine.length,1);assert.equal(mine[0].statusText,'Sent to the printers');assert.equal(mine[0].items.length,2);assert.equal('address' in mine[0],false);
 assert.equal((await buyerOrders(w.db,{id:'other',email:'someone@else.com',email_confirmed_at:'yes'})).length,0);
 assert.equal((await buyerOrders(w.db,{id:'other',email:'alex@example.com',email_confirmed_at:null})).length,0);
 const report=await organiserReport(w.db,'org1'),e=report.events[0],text=JSON.stringify(report);
 assert.equal(/alex|Rua|Faro|8000/i.test(text),false);assert.equal(report.platformPercentage,0);
 assert.deepEqual([e.orders,e.units,e.salesCents,e.deliveryCents,e.taxCents,e.productionCents,e.cardFeesCents],[1,2,6000,492,1214,1722,80]);
 assert.equal(e.profitCents,6000+492-1214-1722-80);assert.equal(e.pendingProfitCents,e.profitCents);assert.equal(e.settledProfitCents,0);
 assert.equal((await organiserReport(w.db,'org2')).events.length,0);
});
test('profit is not reported until the real Printful bill is known',async()=>{
 const w=world();await w.checkout();await fulfilMerchOrder(w.db,w.paidEvent(),{stripe:w.stripe});
 const e=(await organiserReport(w.db,'org1')).events[0];assert.equal(e.costsPending,1);assert.equal(e.profitCents,0);assert.equal(e.salesCents,3000);
});
test('team tools need admin access, a reason, and leave an audit trail',async()=>{
 const w=await confirmedOrder();
 w.db.rows('tb_merch_artworks').push({id:'dddddddd-dddd-4ddd-8ddd-dddddddddddd',product_id:P,revision:1,placement:'back',status:'needs_review',evidence:{technical:{status:'technical_pass'},visual:{decision:'review',reason:'Possible brand.'}},print_files:[{key:'k',path:'x'}],object_path:'o'});
 const as=admin=>createAdminHandler({authenticate:async()=>({user:{id:'admin1',email:'a@b.c',email_confirmed_at:'y'},admin:w.db}),isAdmin:async()=>admin,supplier:w.supplier,stripe:w.stripe});
 const post=async(body,admin=true)=>{const res=response();await as(admin)({method:'POST',headers:{},body},res);return {code:res.statusCode,...res.body};};
 assert.equal((await post({action:'hold',orderId:w.order().id,reason:'Checking address'},false)).code,403);
 assert.equal((await post({action:'decide',artworkId:'dddddddd-dddd-4ddd-8ddd-dddddddddddd',decision:'reject',reason:''})).code,400);
 assert.equal((await post({action:'decide',artworkId:'dddddddd-dddd-4ddd-8ddd-dddddddddddd',decision:'reject',reason:'Uses a sportswear logo without permission.'})).status,'rejected');
 assert.equal((await post({action:'decide',artworkId:'dddddddd-dddd-4ddd-8ddd-dddddddddddd',decision:'approve',reason:'Changed my mind'})).code,409);
 const audit=w.db.rows('tb_merch_reviews')[0];assert.deepEqual([audit.actor,audit.actor_role,audit.action,audit.to_status],['admin1','admin','reject','rejected']);assert.match(audit.reason,/sportswear/);
 assert.equal((await post({action:'hold',orderId:w.order().id,reason:'Checking address'})).held,true);assert.match(w.order().hold_reason,/^team: /);
 assert.equal((await post({action:'release',orderId:w.order().id})).next,'sync');assert.equal(w.order().hold_reason,null);
 assert.equal((await post({action:'refund',orderId:w.order().id,amountCents:999999,reason:'Damaged item',clientKey:'ffffffff-ffff-4fff-8fff-ffffffffffff'})).code,400);
 assert.equal((await post({action:'refund',orderId:w.order().id,amountCents:500,reason:'Damaged item',clientKey:'ffffffff-ffff-4fff-8fff-ffffffffffff'})).refundStatus,'succeeded');
 assert.equal((await post({action:'pauseProduct',productId:P,reason:'Rights complaint received'})).saleState,'paused');assert.deepEqual((await storefront(w.db,E,ENV)).products,[]);
});
test('the shop answers before any set-up, and the team can check the Printful token without writing anything',async()=>{
 let res=response();await createShopHandler({database:()=>{throw Error('Events database not configured');},env:{}})({method:'GET',query:{event:E},headers:{}},res);
 assert.equal(res.statusCode,200);assert.deepEqual(res.body,{checkoutEnabled:false,products:[],countries:[]});
 const calls=[];const admin=supplier=>createAdminHandler({authenticate:async()=>({user:{id:'a',email:'a@b.c',email_confirmed_at:'y'},admin:fakeDb()}),isAdmin:async()=>true,supplier});
 res=response();await admin(async(p,o={})=>{calls.push((o.method||'GET')+' '+p);return {id:19200103,name:'Ticket Bunker',type:'native'};})({method:'POST',headers:{},body:{action:'checkStore'}},res);
 assert.equal(res.body.ok,true);assert.equal(res.body.storeName,'Ticket Bunker');assert.deepEqual(calls,['GET /stores/19200103']);
 res=response();await admin(async()=>{throw merchError('Printful is temporarily unavailable. Please try again.',503,{supplierStatus:403});})({method:'POST',headers:{},body:{action:'checkStore'}},res);
 assert.deepEqual([res.body.ok,res.body.printfulStatus],[false,403]);
});
test('organisers and buyers are never shown who prints the goods',async()=>{
 const files=['../ticketbunker-site/organiser-merch.js','../ticketbunker-site/merch.js','../ticketbunker-site/merch.html','../ticketbunker-site/merch.css','../ticketbunker-site/organiser-merch.css'];
 for(const f of files)assert.doesNotMatch(await readFile(new URL(f,import.meta.url),'utf8'),/printful/i,f);
 const portal=await readFile(new URL('../ticketbunker-site/organiser.html',import.meta.url),'utf8');
 assert.doesNotMatch(portal.slice(portal.indexOf('id="page-merch"'),portal.indexOf('id="page-promotions"')),/printful/i);
 // Every message the server can show an organiser or buyer.
 for(const f of ['../api/organiser-merch.js','../api/merch.js','../api/lib/ticketbunker-merch.js','../api/lib/ticketbunker-merch-review.js','../api/lib/ticketbunker-merch-orders.js']){
  const src=await readFile(new URL(f,import.meta.url),'utf8');
  for(const m of src.matchAll(/merchError\('([^']*)'/g))assert.doesNotMatch(m[1],/printful/i,f+': '+m[1]);
 }
 const order={id:'o1',name:'Alex Buyer',total_cents:3492,currency:'eur',latest_delivery_date:'2026-12-20',items:[{quantity:1,title:'Event tee',colour:'White',size:'M'}]};
 for(const kind of ['accepted','shipped','partial','problem','delayed','delivered','refunded'])assert.doesNotMatch(JSON.stringify(buyerEmail(kind,order,{tracking_number:'AB1',carrier:'CTT'})),/printful/i);
 // The parcel carries Ticket Bunker's name, and a tracking page on the supplier's domain is not passed on.
 const w=await confirmedOrder();
 w.remote.order.status='fulfilled';w.remote.order.shipments=[{id:1,carrier:'CTT',tracking_number:'AB1',tracking_url:'https://www.printful.com/track/AB1',shipped_at:1796100000,items:[{item_id:1,quantity:2}]}];
 await reconcile(w.db,Date.now()+3600000);w.dueNow();await w.run();w.dueNow();await w.run();
 assert.equal(w.db.rows('tb_merch_shipments')[0].tracking_url,null);assert.equal(w.db.rows('tb_merch_shipments')[0].tracking_number,'AB1');
 assert.doesNotMatch(JSON.stringify(w.sent.filter(m=>m.to==='alex@example.com')),/printful/i);
 assert.doesNotMatch(JSON.stringify(await buyerOrders(w.db,{id:'b',email:'alex@example.com',email_confirmed_at:'y'})),/printful/i);
 assert.doesNotMatch(JSON.stringify(await organiserReport(w.db,'org1')),/printful/i);
});
test('buyer emails are plain, name the items and never promise a date we do not have',()=>{
 const order={id:'o1',name:'Alex Buyer',total_cents:3492,currency:'eur',latest_delivery_date:'2026-12-20',items:[{quantity:1,title:'Event tee',colour:'White',size:'M'}]};
 assert.match(buyerEmail('accepted',order).text,/1 × Event tee \(White, M\)[\s\S]*20 December 2026/);
 assert.doesNotMatch(buyerEmail('delayed',order).text,/will arrive (on|by)/);assert.match(buyerEmail('problem',order).text,/money back/);assert.equal(buyerEmail('nope',order),null);
});
