// Organiser merch payouts: when profit moves, that it moves once, and what stops it.
// No real provider is called.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fakeDb,response} from './helpers/merch-fake-db.mjs';
import {runMerchPayouts,reverseForRefund,organiserPayouts,dueAt,orderProfit,payoutWaitDays} from '../api/lib/ticketbunker-merch-payouts.js';
import {refreshMerchCharge} from '../api/lib/ticketbunker-merch-orders.js';
import {createSyncHandler} from '../api/merch-sync.js';

const ENV={TB_MERCH_FEE_ENABLED:'true',TB_MERCH_SALES_ENABLED:'true',TB_MERCH_PAYOUTS_ENABLED:'true'};
const DAY=86400000,NOW=Date.parse('2027-03-01T12:00:00Z');
const at=days=>new Date(NOW+days*DAY).toISOString();
const O1='11111111-1111-4111-8111-111111111111',O2='22222222-2222-4222-8222-222222222222',E='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

function order(id,{org='org1',status='delivered',paid=-60,total=3400,refunded=0,charge='ch_'+id.slice(0,4)}={}){
 return {id,external_id:id.replace(/-/g,''),event_id:E,organiser_profile_id:org,currency:'eur',status,hold_reason:null,disputed:false,refunded_cents:refunded,total_cents:total,paid_at:at(paid),stripe_charge_id:charge,items:[{quantity:1}]};
}
// 30 + 4 delivery - 6.36 VAT - 17.22 printing - 0.76 card fee = 9.66 profit.
const LEDGER=id=>[['retail',3000],['shipping_collected',400],['output_tax',-636],['supplier_cost',-1722],['payment_fee',-76]].map(([kind,amount_cents])=>({order_id:id,organiser_profile_id:'org1',event_id:E,kind,amount_cents,currency:'eur',ref:kind}));

function world({orders=[order(O1)],ledger=LEDGER(O1),shipments=[{order_id:O1,supplier_shipment_id:'s1',shipped_at:at(-50),delivered_at:at(-45)}],organisers}={}){
 const db=fakeDb({
  sb_event_organisers:organisers||[{id:'org1',status:'approved',tax_review_complete:true,stripe_capabilities_ready:true,stripe_account_id:'acct_1'},{id:'org2',status:'approved',tax_review_complete:true,stripe_capabilities_ready:true,stripe_account_id:'acct_2'}],
  tb_merch_orders:orders,tb_merch_ledger:ledger,tb_merch_shipments:shipments
 });
 const s={calls:[],transfers:[],payouts:[],reversals:[],charges:{},balance:{acct_1:100000,acct_2:100000},available:at(-40)};
 for(const o of orders)s.charges[o.stripe_charge_id]={id:o.stripe_charge_id,amount:o.total_cents,amount_refunded:o.refunded_cents,currency:'eur',disputed:false,balance_transaction:{available_on:Math.floor(Date.parse(s.available)/1000)}};
 const seenIdem=new Map();
 const stripe=async(path,{method='GET',body,idem,account}={})=>{
  s.calls.push(method+' '+path+(account?' @'+account:''));
  if(idem&&seenIdem.has(idem))return seenIdem.get(idem);
  let out;
  if(path.startsWith('/v1/charges/')){const c=s.charges[decodeURIComponent(path.slice(12).split('?')[0])];out={...c};}
  else if(path.startsWith('/v1/transfers?')){const g=decodeURIComponent(path.split('transfer_group=')[1]);out={data:s.transfers.filter(t=>t.transfer_group===g)};}
  else if(path==='/v1/transfers'&&method==='POST'){out={id:'tr_'+(s.transfers.length+1),amount:Number(body.amount),currency:body.currency,destination:body.destination,source_transaction:body.source_transaction,transfer_group:body.transfer_group,metadata:{merch_order_id:body['metadata[merch_order_id]']}};s.transfers.push(out);}
  else if(path.endsWith('/reversals')){out={id:'trr_'+(s.reversals.length+1),transfer:path.split('/')[3],amount:Number(body.amount)};s.reversals.push(out);}
  else if(path.startsWith('/v1/transfers/')){const id=path.slice(14);out={...s.transfers.find(t=>t.id===id),amount_reversed:s.reversals.filter(r=>r.transfer===id).reduce((n,r)=>n+r.amount,0)};}
  else if(path.startsWith('/v1/payouts?')){out={data:s.payouts.filter(p=>p.account===account)};}
  else if(path==='/v1/balance'){out={available:[{currency:'eur',amount:s.balance[account]}]};}
  else if(path==='/v1/payouts'&&method==='POST'){out={id:'po_'+(s.payouts.length+1),account,amount:Number(body.amount),currency:body.currency,method:body.method,status:'pending',arrival_date:Math.floor((NOW+3*DAY)/1000),metadata:{ticketbunker_merch_batch:body['metadata[ticketbunker_merch_batch]']}};s.payouts.push(out);}
  else if(path.startsWith('/v1/payouts/')){out={...s.payouts.find(p=>p.id===path.slice(12))};}
  else throw Error('unexpected stripe call '+path);
  if(idem)seenIdem.set(idem,out);
  return out;
 };
 const alerts=[];
 const readiness={platform:async()=>true,account:async acct=>acct!=='acct_unready'};
 const run=(extra={})=>runMerchPayouts(db,{stripe,readiness,alert:async(o,r)=>alerts.push([o.id,r]),env:{...ENV,...extra},now:NOW});
 return {db,s,stripe,run,alerts};
}
const posts=(s,what)=>s.calls.filter(c=>c.startsWith('POST '+what)).length;

test('payout timing: delivery plus the complaint window, with a fallback when no delivery is confirmed',()=>{
 assert.equal(payoutWaitDays({}),30);assert.equal(payoutWaitDays({TB_MERCH_PAYOUT_DAYS:'14'}),14);assert.equal(payoutWaitDays({TB_MERCH_PAYOUT_DAYS:'2'}),30);
 const d=Date.parse('2027-01-01T00:00:00Z');
 assert.equal(dueAt({status:'delivered'},[{shipped_at:'2026-12-20T00:00:00Z',delivered_at:'2027-01-01T00:00:00Z'}],{}),d+30*DAY);
 // Sent but never confirmed delivered: counts as arrived three weeks after it left.
 assert.equal(dueAt({status:'shipped'},[{shipped_at:'2027-01-01T00:00:00Z'}],{}),d+51*DAY);
 assert.equal(dueAt({status:'shipped'},[{shipped_at:null}],{}),null);
 assert.equal(dueAt({status:'in_production'},[],{}),null);
 assert.equal(orderProfit([{kind:'retail',amount_cents:3000}]),null); // no final print cost yet
});

test('a delivered order pays its exact profit once, then one bank payout, and nothing twice',async()=>{
 const w=world();
 assert.deepEqual(await w.run({TB_MERCH_PAYOUTS_ENABLED:'false'}),{status:'disabled'});
 assert.deepEqual(await w.run({TB_MERCH_SALES_ENABLED:'false'}),{status:'disabled'});
 assert.equal(w.s.calls.length,0);
 const first=await w.run();
 assert.equal(first.transferred,1);assert.equal(first.payouts,1);
 const t=w.s.transfers[0];
 assert.equal(t.amount,966);assert.equal(t.destination,'acct_1');assert.equal(t.source_transaction,'ch_1111');assert.equal(t.currency,'eur');
 assert.equal(w.s.payouts[0].amount,966);assert.equal(w.s.payouts[0].account,'acct_1');assert.equal(w.s.payouts[0].method,'standard');
 const row=w.db.rows('tb_merch_payouts')[0];assert.equal(row.status,'transferred');assert.equal(row.stripe_transfer_id,'tr_1');assert.ok(row.batch_id);
 // Running again moves no more money.
 await w.run();await w.run();
 assert.equal(posts(w.s,'/v1/transfers'),1);assert.equal(posts(w.s,'/v1/payouts'),1);
 let mine=await organiserPayouts(w.db,'org1');assert.equal(mine[E].onTheWayCents,966);assert.equal(mine[E].paidCents,0);assert.equal(mine[E].arrivesBy,at(3).slice(0,10));
 // The bank confirms it.
 w.s.payouts[0].status='paid';await w.run();
 assert.equal(w.db.rows('tb_merch_payouts')[0].status,'paid_out');assert.equal(w.db.rows('tb_merch_payout_batches')[0].status,'paid');
 mine=await organiserPayouts(w.db,'org1');assert.equal(mine[E].paidCents,966);assert.equal(mine[E].onTheWayCents,0);
});

test('nothing moves too early, without the final print cost, on a loss, or to an unverified organiser',async()=>{
 const early=world({shipments:[{order_id:O1,supplier_shipment_id:'s1',shipped_at:at(-15),delivered_at:at(-10)}]});
 assert.equal((await early.run()).transferred,0);assert.equal(early.s.transfers.length,0);
 const uncosted=world({ledger:LEDGER(O1).filter(l=>l.kind!=='supplier_cost')});
 await uncosted.run();assert.equal(uncosted.s.transfers.length,0);assert.equal(uncosted.db.rows('tb_merch_payouts').length,0);
 // A reprint made this order lose money: Ticket Bunker absorbs it, the organiser is never charged.
 const loss=world({ledger:[...LEDGER(O1),{order_id:O1,organiser_profile_id:'org1',event_id:E,kind:'reprint_cost',amount_cents:-1722,currency:'eur',ref:'r1'}]});
 const r=await loss.run();assert.equal(r.nothingDue,1);assert.equal(loss.s.transfers.length,0);assert.equal(loss.db.rows('tb_merch_payouts')[0].status,'nothing_due');
 const unverified=world({organisers:[{id:'org1',status:'approved',tax_review_complete:false,stripe_capabilities_ready:true,stripe_account_id:'acct_1'}]});
 assert.equal((await unverified.run()).waiting,1);assert.equal(unverified.s.transfers.length,0);
 // Once verified, the same order is paid on the next run.
 unverified.db.rows('sb_event_organisers')[0].tax_review_complete=true;
 assert.equal((await unverified.run()).transferred,1);
 const held=world({orders:[{...order(O1),hold_reason:'team: checking a complaint'}]});
 await held.run();assert.equal(held.s.transfers.length,0);
});

test('Stripe has the last word: a refund or dispute it knows about stops the transfer and tells the team',async()=>{
 const w=world();
 w.s.charges.ch_1111.amount_refunded=1000; // refunded in Stripe, our copy not updated yet
 const r=await w.run();
 assert.equal(r.changed,1);assert.equal(w.s.transfers.length,0);assert.deepEqual(w.alerts,[[O1,'payout_payment_changed']]);
 const d=world();d.s.charges.ch_1111.disputed=true;await d.run();assert.equal(d.s.transfers.length,0);
});

test('a run that stopped after Stripe made the transfer finishes it without a second one',async()=>{
 const w=world();
 // Stripe has the transfer; our row was left half done ten minutes or more ago.
 w.s.transfers.push({id:'tr_old',amount:966,currency:'eur',destination:'acct_1',source_transaction:'ch_1111',transfer_group:'tb_merch_order_'+O1});
 w.db.rows('tb_merch_payouts').push({order_id:O1,organiser_profile_id:'org1',event_id:E,currency:'eur',amount_cents:966,reversed_cents:0,recipient_account:'acct_1',stripe_charge_id:'ch_1111',funds_available_at:at(-40),status:'transferring',batch_id:null,created_at:at(-1)});
 await w.run();
 assert.equal(posts(w.s,'/v1/transfers'),0);
 assert.equal(w.db.rows('tb_merch_payouts')[0].stripe_transfer_id,'tr_old');assert.equal(w.db.rows('tb_merch_payouts')[0].status,'transferred');
 // A payout created just before a crash is found again rather than repeated.
 const batch=w.db.rows('tb_merch_payout_batches')[0];
 assert.equal(posts(w.s,'/v1/payouts'),1);
 batch.status='waiting';batch.stripe_payout_id=null;await w.run();
 assert.equal(posts(w.s,'/v1/payouts'),1);assert.equal(w.db.rows('tb_merch_payout_batches')[0].stripe_payout_id,'po_1');
});

test('bank payouts wait for released funds and never draw on ticket money',async()=>{
 const pending=world();pending.s.available=at(5);
 for(const c of Object.values(pending.s.charges))c.balance_transaction.available_on=Math.floor((NOW+5*DAY)/1000);
 await pending.run();
 assert.equal(pending.s.transfers.length,1);assert.equal(pending.db.rows('tb_merch_payout_batches').length,0);assert.equal(posts(pending.s,'/v1/payouts'),0);
 const short=world();short.s.balance.acct_1=500;
 await short.run();
 assert.equal(posts(short.s,'/v1/payouts'),0);
 const b=short.db.rows('tb_merch_payout_batches')[0];assert.equal(b.status,'waiting');assert.match(b.message,/starts automatically/);
 short.s.balance.acct_1=966;await short.run();assert.equal(posts(short.s,'/v1/payouts'),1);
});

test('each organiser is paid their own orders in their own payout',async()=>{
 const w=world({orders:[order(O1),order(O2,{org:'org2'})],ledger:[...LEDGER(O1),...LEDGER(O2).map(l=>({...l,organiser_profile_id:'org2'}))],shipments:[{order_id:O1,supplier_shipment_id:'s1',shipped_at:at(-50),delivered_at:at(-45)},{order_id:O2,supplier_shipment_id:'s2',shipped_at:at(-50),delivered_at:at(-45)}]});
 await w.run();
 assert.deepEqual(w.s.transfers.map(t=>t.destination).sort(),['acct_1','acct_2']);
 assert.deepEqual(w.s.payouts.map(p=>[p.account,p.amount]).sort(),[['acct_1',966],['acct_2',966]]);
 assert.equal(JSON.stringify(await organiserPayouts(w.db,'org1')).includes('acct_2'),false);
});

test('a refund after the profit moved takes back the refunded share, once, and alerts the team',async()=>{
 const w=world();await w.run();
 const o=w.db.rows('tb_merch_orders')[0];
 assert.equal(await reverseForRefund(w.db,o,1700,'key1',{stripe:w.stripe}),483); // half the order, half the profit
 assert.equal(await reverseForRefund(w.db,o,1700,'key1',{stripe:w.stripe}),483); // same request repeated: Stripe returns the same reversal
 assert.equal(w.s.reversals.length,1);assert.equal(w.db.rows('tb_merch_payouts')[0].reversed_cents,483); // counted once
 assert.equal(await reverseForRefund(w.db,o,3400,'key2',{stripe:w.stripe}),483); // the rest, never more than was paid
 assert.equal(await reverseForRefund(w.db,o,3400,'key3',{stripe:w.stripe}),0);
 assert.equal(w.db.rows('tb_merch_payouts')[0].reversed_cents,966);
 // A refund made straight in Stripe is caught on the next charge update.
 const x=world();await x.run();
 x.s.charges.ch_1111={...x.s.charges.ch_1111,amount_refunded:3400,refunds:{data:[{id:'re_1',status:'succeeded',amount:3400}]}};
 await refreshMerchCharge(x.db,'ch_1111',{stripe:x.stripe});
 assert.ok(x.db.rows('tb_merch_jobs').some(j=>j.kind==='alert'&&j.payload.reason==='after_payout'));
});

test('the worker pays out every ten minutes and only then',async()=>{
 const w=world();const ran=[];
 const handler=createSyncHandler({database:()=>w.db,supplier:async()=>{throw Error('no supplier');},sendEmail:async()=>{},stripe:w.stripe,readiness:{platform:async()=>true,account:async()=>true},clock:()=>NOW+3*60000,env:{...ENV,CRON_SECRET:'x'.repeat(32),TB_MERCH_PRINTFUL_TOKEN:'t'}});
 const res=response();await handler({method:'GET',headers:{authorization:'Bearer '+'x'.repeat(32)},query:{}},res);
 assert.equal(res.body.payouts,undefined);assert.equal(w.s.transfers.length,0);
 const on=createSyncHandler({database:()=>w.db,supplier:async()=>{throw Error('no supplier');},sendEmail:async()=>{},stripe:w.stripe,readiness:{platform:async()=>true,account:async()=>true},clock:()=>NOW-2*3600000,env:{...ENV,CRON_SECRET:'x'.repeat(32),TB_MERCH_PRINTFUL_TOKEN:'t'}});
 const res2=response();await on.call(null,{method:'GET',headers:{authorization:'Bearer '+'x'.repeat(32)},query:{}},res2);
 assert.equal(res2.body.payouts.transferred,1);ran.push(1);
});

test('a payout the bank refuses is reported once and not retried by itself',async()=>{
 const w=world();await w.run();
 w.s.payouts[0].status='failed';
 await w.run();await w.run();await w.run();
 assert.equal(posts(w.s,'/v1/payouts'),1);
 assert.equal(w.db.rows('tb_merch_payout_batches')[0].status,'failed');
 assert.deepEqual(w.alerts.filter(a=>a[1]==='payout_failed').length,1);
 assert.equal(w.db.rows('tb_merch_payouts')[0].status,'transferred'); // still the organiser's, waiting for the team
});
