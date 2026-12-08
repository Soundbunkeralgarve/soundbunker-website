// Event merch shop: choose items, get real delivery options for your address, pay, and
// follow your orders afterwards.
import {api,escapeHtml as esc,money,safeUrl,authClient} from './shared.js';
const $=s=>document.querySelector(s),params=new URLSearchParams(location.search);
const eventId=params.get('event')||'',status=$('#merch-status');
const COUNTRY={GB:'United Kingdom',PT:'Portugal',ES:'Spain',FR:'France',DE:'Germany',IE:'Ireland',IT:'Italy',NL:'Netherlands',BE:'Belgium'};
const longDate=d=>new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(d));
let shop,basket=[],quote=null,requestId=crypto.randomUUID();
const form=$('#merch-order');
function drawBasket(){
 $('#merch-basket').innerHTML=basket.length?basket.map((b,i)=>'<div class="merch-line"><span>'+b.quantity+' × '+esc(b.title)+' ('+esc(b.colour)+', '+esc(b.size)+')</span><span>'+esc(money(b.unitCents*b.quantity,shop.products[0].currency))+' <button type="button" data-remove="'+i+'">Remove</button></span></div>').join(''):'<p class="merch-quiet">Choose a colour and size above, then add it to your order.</p>';
 resetQuote();
}
// Any change to the items or address needs a fresh price before paying.
function resetQuote(){quote=null;requestId=crypto.randomUUID();$('#merch-delivery').hidden=true;}
function address(){const f=form.elements;return {country:f.country.value,line1:f.line1.value,line2:f.line2.value,city:f.city.value,postcode:f.postcode.value,phone:f.phone.value};}
const items=()=>basket.map(b=>({productId:b.productId,variantId:b.variantId,quantity:b.quantity}));
function drawOptions(){
 const cur=quote.currency,fast=quote.options.find(o=>o.kind==='fast'),standard=quote.options.find(o=>o.kind==='standard');
 const risky=standard&&standard.beforeEvent===false;
 $('#merch-advice').textContent=fast?(risky?'Standard delivery is not expected to arrive before the event. Choose fast delivery if you want to wear it on the night.':'Want it for the event? We recommend fast delivery so you are not disappointed.'):(risky?'This is not expected to arrive before the event. You can still order it to enjoy afterwards.':'Order early: each item is printed for you before it is posted.');
 $('#merch-options').innerHTML=quote.options.map(o=>'<label class="merch-option"><input type="radio" name="delivery" value="'+esc(o.id)+'"'+(o.available?'':' disabled')+((fast?o.kind==='fast':true)&&o.available?' checked':'')+'><span><strong>'+esc(o.label)+(o.kind==='fast'?'<span class="tag">RECOMMENDED</span>':'')+'</strong><small>Expected by '+esc(longDate(o.latestDate))+'</small>'+(o.beforeEvent===null?'':'<small class="'+(o.beforeEvent?'yes':'no')+'">'+(o.beforeEvent?'Should arrive before the event':'May not arrive before the event')+'</small>')+(o.available?'':'<small class="no">Not available to this address</small>')+'</span><span class="cost">'+esc(money(o.deliveryCents,cur))+'</span></label>').join('');
 drawTotal();
}
const picked=()=>quote?.options.find(o=>o.id===form.elements.delivery?.value);
function drawTotal(){const o=picked();$('#merch-total').innerHTML=o?'Total '+esc(money(o.totalCents,quote.currency))+'<small>Items '+esc(money(o.itemsCents,quote.currency))+' + delivery '+esc(money(o.deliveryCents,quote.currency))+', including VAT</small>':'';$('#merch-pay').disabled=!o;}
async function loadShop(){
 shop=await api('merch?event='+encodeURIComponent(eventId));
 if(!shop.checkoutEnabled||!shop.products.length){status.textContent='There is no merch on sale for this event right now.';return;}
 $('#merch-title').textContent=shop.event.title+' merch';document.title=shop.event.title+' merch | TicketBunker';
 status.textContent='Printed for this event and posted to you. Prices include VAT.';
 $('#merch-products').innerHTML=shop.products.map((p,i)=>{
  const colours=[...new Set(p.variants.map(v=>v.colour))],pic=safeUrl(p.images[0]?.url);
  return '<article class="merch-card" data-product="'+i+'">'+(pic?'<img src="'+esc(pic)+'" alt="'+esc(p.title)+'" loading="lazy">':'')+'<h3>'+esc(p.title)+'</h3><span class="merch-quiet">'+esc(p.type||'')+(p.sides.length>1?' · printed front and back':'')+'</span><span class="price">'+esc(money(p.priceCents,p.currency))+'</span><div class="merch-row"><label>Colour<select data-colour>'+colours.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></label><label>Size<select data-size></select></label><label>How many<select data-qty>'+[1,2,3,4,5].map(n=>'<option>'+n+'</option>').join('')+'</select></label></div><button class="secondary" type="button" data-add>Add to order</button></article>';
 }).join('');
 document.querySelectorAll('.merch-card').forEach(sizes);
 form.elements.country.innerHTML=shop.countries.map(c=>'<option value="'+c+'">'+esc(COUNTRY[c]||c)+'</option>').join('');
 $('#merch-shop').hidden=false;
}
function sizes(card){const p=shop.products[card.dataset.product],colour=card.querySelector('[data-colour]').value;card.querySelector('[data-size]').innerHTML=p.variants.filter(v=>v.colour===colour).map(v=>'<option value="'+v.id+'">'+esc(v.size)+'</option>').join('');}
$('#merch-products').addEventListener('change',e=>{if(e.target.matches('[data-colour]'))sizes(e.target.closest('.merch-card'));});
$('#merch-products').addEventListener('click',e=>{
 if(!e.target.matches('[data-add]'))return;
 const card=e.target.closest('.merch-card'),p=shop.products[card.dataset.product],variantId=Number(card.querySelector('[data-size]').value),v=p.variants.find(x=>x.id===variantId),quantity=Number(card.querySelector('[data-qty]').value);
 const same=basket.find(b=>b.productId===p.id&&b.variantId===variantId);
 if(same)same.quantity=Math.min(10,same.quantity+quantity);else if(basket.length<6)basket.push({productId:p.id,variantId,quantity,title:p.title,colour:v.colour,size:v.size,unitCents:p.priceCents});
 drawBasket();form.scrollIntoView({behavior:'smooth',block:'start'});
});
$('#merch-basket').addEventListener('click',e=>{if(e.target.dataset.remove!==undefined){basket.splice(Number(e.target.dataset.remove),1);drawBasket();}});
form.addEventListener('input',e=>{if(e.target.name==='delivery')drawTotal();else if(e.target.name!=='terms'&&e.target.name!=='name'&&e.target.name!=='email')resetQuote();});
$('#merch-quote').addEventListener('click',async e=>{
 if(!basket.length){status.textContent='Add something to your order first.';return;}
 for(const name of ['line1','city','postcode','country'])if(!form.elements[name].value.trim()){form.elements[name].focus();status.textContent='Enter your delivery address to see delivery options.';return;}
 e.target.disabled=true;status.textContent='Getting delivery options for your address…';
 try{quote=await api('merch',{action:'quote',eventId,items:items(),address:address()});$('#merch-delivery').hidden=false;drawOptions();status.textContent='';$('#merch-delivery').scrollIntoView({behavior:'smooth',block:'start'});}
 catch(error){status.textContent=error.message;}finally{e.target.disabled=false;}
});
form.addEventListener('submit',async e=>{
 e.preventDefault();const o=picked();if(!o)return;
 if(!form.reportValidity())return;
 $('#merch-pay').disabled=true;status.textContent='Opening secure payment…';
 try{
  let token;try{token=(await (await authClient()).auth.getSession()).data.session?.access_token;}catch{}
  const res=await fetch('/api/merch',{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify({action:'checkout',requestId,eventId,items:items(),address:address(),name:form.elements.name.value,email:form.elements.email.value,shippingId:o.id,expectedTotalCents:o.totalCents,acceptTerms:form.elements.terms.checked})});
  const data=await res.json().catch(()=>({}));
  if(res.ok&&data.url){location.assign(data.url);return;}
  // The delivery price moved since it was shown: show the new one before any payment.
  if(data.quote){quote.options=quote.options.map(x=>x.id===data.quote.id?data.quote:x);requestId=crypto.randomUUID();drawOptions();form.elements.delivery.value=data.quote.id;drawTotal();}
  status.textContent=data.error||'Something went wrong. No payment has been taken.';
 }catch{status.textContent='Something went wrong. No payment has been taken. Please try again.';}
 finally{$('#merch-pay').disabled=!picked();}
});
async function loadOrders(){
 const box=$('#merch-orders'),list=$('#merch-order-list');box.hidden=false;
 try{
  const session=(await (await authClient()).auth.getSession()).data.session;
  if(!session){list.innerHTML='<p>Sign in with the email you used at checkout to follow your order. <a href="/my-tickets">Sign in →</a></p>';return;}
  const {orders}=await api('merch?orders=1',null,session.access_token);
  list.innerHTML=orders.length?orders.map(o=>'<article class="merch-order-card"><h3>'+esc(o.statusText)+'</h3><p>'+o.items.map(i=>i.quantity+' × '+esc(i.title)+' ('+esc(i.colour)+', '+esc(i.size)+')').join('<br>')+'</p><p class="merch-quiet">Ordered '+esc(new Date(o.placedAt).toLocaleDateString('en-GB'))+' · '+esc(money(o.totalCents,o.currency))+(o.expectedBy&&!['delivered','refunded','cancelled'].includes(o.status)?' · expected by '+esc(longDate(o.expectedBy)):'')+'</p>'+o.parcels.map(p=>'<p>'+(p.deliveredAt?'Delivered':'Sent')+(p.carrier?' with '+esc(p.carrier):'')+(safeUrl(p.trackingUrl)?' · <a href="'+esc(safeUrl(p.trackingUrl))+'" target="_blank" rel="noopener">Track this parcel ↗</a>':p.trackingNumber?' · tracking '+esc(p.trackingNumber):'')+'</p>').join('')+'</article>').join(''):'<p>No merch orders yet for this account.</p>';
 }catch(error){list.innerHTML='<p>'+esc(error.message)+'</p>';}
}
(async()=>{
 try{
  if(params.get('paid'))$('#merch-paid').hidden=false;
  if(/^[a-f0-9-]{36}$/i.test(eventId))await loadShop();else status.textContent=params.has('order')||params.has('orders')?'':'Open an event to see its merch.';
  if(params.has('order')||params.has('orders'))await loadOrders();
 }catch(error){status.textContent=error.message;}
})();
