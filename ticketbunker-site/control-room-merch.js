// Team tools for event merch: review designs, hold or release orders, refund, pause a product.
import {authClient,api,escapeHtml as esc,money,safeUrl} from './shared.js';
const $=s=>document.querySelector(s);
const HOLD={funding_unconfirmed:'Printful billing not confirmed',cost_changed:'Printful now costs more than the order covers',supplier_items_changed:'Printful draft does not match the order',supplier_state:'Unexpected state at Printful',artwork_missing:'Print file missing',supplier_hold:'On hold at Printful',dispute:'Payment disputed'};
const STATUS={paid:'Paid, not yet at Printful',supplier_draft:'Draft at Printful',confirmed:'Sent to print',in_production:'Being printed',partially_shipped:'Partly sent',shipped:'Sent',delivered:'Delivered',failed:'Failed at Printful',cancelled:'Cancelled',refunded:'Refunded'};
async function token(){const sb=await authClient(),{data}=await sb.auth.getSession();if(!data.session)throw Error('Sign in to your owner account.');return data.session.access_token;}
const say=t=>{$('#merch-admin-status').textContent=t;};
async function load(){
 let data;try{data=await api('merch-admin',null,await token());}catch(e){say(e.message==='Sign in to your owner account.'?'':'Merch records are not available yet.');return;}
 $('#merch-admin-queue').innerHTML=data.queue.length?data.queue.map(a=>{const p=a.tb_merch_products||{},img=safeUrl(a.imageUrl);return '<article class="commercial-record"><h3>'+esc(p.title||'Product')+' · '+esc(a.placement)+'</h3>'+(img?'<p><a href="'+esc(img)+'" target="_blank" rel="noopener"><img src="'+esc(img)+'" alt="Artwork to review" style="max-width:260px;max-height:260px;background:#ddd;border-radius:8px"></a></p>':'')+'<p>'+esc(a.evidence?.visual?.reason||'Needs a person to decide.')+(a.appeal_note?'<br><strong>Organiser says:</strong> '+esc(a.appeal_note):'')+'<br>Rights confirmed by '+esc(p.rights?.name||'not recorded')+'</p><button class="secondary" type="button" data-art="'+esc(a.id)+'" data-decision="approve">Approve</button> <button class="secondary" type="button" data-art="'+esc(a.id)+'" data-decision="reject">Reject</button></article>';}).join(''):'<p class="muted">No designs are waiting.</p>';
 $('#merch-admin-orders').innerHTML=data.orders.length?data.orders.map(o=>'<article class="commercial-record"><h3>'+esc(o.name)+' · '+money(o.total_cents,o.currency)+'</h3><p>'+esc(STATUS[o.status]||o.status)+(o.hold_reason?' · <strong>HELD: '+esc(HOLD[o.hold_reason]||o.hold_reason)+'</strong>':'')+(o.disputed?' · <strong>Payment disputed</strong>':'')+(o.refunded_cents?' · refunded '+money(o.refunded_cents,o.currency):'')+'<br>'+o.items.map(i=>i.quantity+' × '+esc(i.title)+' ('+esc(i.colour)+', '+esc(i.size)+')').join(', ')+'<br>'+esc(o.email)+' · ordered '+esc(new Date(o.created_at).toLocaleDateString('en-GB'))+(o.latest_delivery_date?' · due by '+esc(o.latest_delivery_date):'')+(o.supplier_order_id?' · Printful order '+esc(o.supplier_order_id):'')+'</p>'+(o.hold_reason?'<button class="secondary" type="button" data-order="'+esc(o.id)+'" data-do="release">Release hold</button> ':'<button class="secondary" type="button" data-order="'+esc(o.id)+'" data-do="hold">Hold</button> ')+(o.refunded_cents<o.total_cents&&o.status!=='reserved'?'<button class="secondary" type="button" data-order="'+esc(o.id)+'" data-do="refund" data-left="'+(o.total_cents-o.refunded_cents)+'" data-currency="'+esc(o.currency)+'">Refund</button> ':'')+(o.supplier_order_id?'<button class="secondary" type="button" data-order="'+esc(o.id)+'" data-do="reprint">Reprint draft</button>':'')+'</article>').join(''):'<p class="muted">No merch orders yet.</p>';
 const PAY={waiting:'Waiting for funds',processing:'On its way to the bank',paid:'Paid',failed:'Bank refused it'};
 const pay=$('#merch-admin-payouts');if(pay)pay.innerHTML=(data.payouts||[]).length?data.payouts.map(p=>'<p>'+money(p.amount_cents,p.currency)+' · '+esc(PAY[p.status]||p.status)+(p.arrival_at?' · arrives '+esc(p.arrival_at.slice(0,10)):'')+' · started '+esc(new Date(p.created_at).toLocaleDateString('en-GB'))+'</p>').join(''):'<p>No organiser payouts yet.</p>';
 say(data.failedJobs.length?data.failedJobs.length+' automatic step(s) have stopped and need a look.':'');
}
$('#merch')?.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 let body;
 if(b.dataset.art){const reason=prompt(b.dataset.decision==='approve'?'Why is this design OK to print? (recorded)':'Why is this design being rejected? The organiser sees this.');if(!reason)return;body={action:'decide',artworkId:b.dataset.art,decision:b.dataset.decision,reason};}
 else if(b.dataset.do==='hold'){const reason=prompt('Why hold this order? (recorded)');if(!reason)return;body={action:'hold',orderId:b.dataset.order,reason};}
 else if(b.dataset.do==='release'){if(!confirm('Release this order so it carries on to Printful?'))return;body={action:'release',orderId:b.dataset.order};}
 else if(b.dataset.do==='refund'){
  const left=Number(b.dataset.left),answer=prompt('Refund how much? Up to '+money(left,b.dataset.currency)+'. Type the amount, for example '+(left/100).toFixed(2));if(!answer)return;
  const amountCents=Math.round(Number(answer)*100),reason=prompt('Reason for the refund (recorded)');if(!reason)return;
  if(!confirm('Refund '+money(amountCents,b.dataset.currency)+' to the buyer’s card? This cannot be undone.'))return;
  body={action:'refund',orderId:b.dataset.order,amountCents,reason,clientKey:crypto.randomUUID()};
 }else if(b.dataset.do==='reprint'){const reason=prompt('Why is a reprint needed? This creates an unconfirmed draft at Printful for you to check and confirm there.');if(!reason)return;body={action:'reprint',orderId:b.dataset.order,reason};}
 else return;
 b.disabled=true;say('Saving…');
 try{await api('merch-admin',body,await token());await load();say('Done.');}catch(error){say(error.message);b.disabled=false;}
});
new MutationObserver(()=>{if(!$('#admin-content').hidden)load();}).observe($('#admin-content'),{attributes:true,attributeFilter:['hidden']});
if(!$('#admin-content').hidden)load();
