const root=document.querySelector('#page-merch');
const $=s=>root.querySelector(s);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state,product,draft,dirty=true,loading=false,previewTimer,clientKey=crypto.randomUUID();
const money=(n,c='eur')=>new Intl.NumberFormat('en-GB',{style:'currency',currency:c.toUpperCase()}).format(n/100);
async function api(body){
 const session=await window.ticketbunkerAuth?.auth.getSession();
 if(!session?.data?.session)throw Error('Sign in to your organiser account first.');
 const r=await fetch('/api/organiser-merch',{method:body?'POST':'GET',headers:{authorization:'Bearer '+session.data.session.access_token,...body?{'content-type':'application/json'}:{}},body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(60000)});
 const data=await r.json().catch(()=>({}));if(!r.ok)throw Error(data.error||'Merch is temporarily unavailable.');return data;
}
function message(text,error=false){$('#merch-message').textContent=text;$('#merch-message').classList.toggle('error',error);}
function selected(name){return Array.from(root.querySelectorAll('input[name="'+name+'"]:checked')).map(e=>e.value);}
function chosenVariants(){return product?.variants.filter(v=>selected('merch-color').includes(v.color)&&selected('merch-size').includes(v.size)).map(v=>v.id)||[];}
const SALE={on:['On sale',''],paused:['Paused by our team','warn'],off:['Not on sale','off']};
function renderSaved(){
 $('#merch-saved').innerHTML=state.products.length?state.products.map(p=>{const tag=p.status==='artwork_approved'?SALE[p.sale_state]||SALE.off:['Needs artwork','off'];return '<li><strong>'+esc(p.title)+'</strong><span class="merch-tag '+tag[1]+'">'+tag[0]+'</span><span>'+esc(p.product_title||'Product')+' · '+esc(money(p.price_cents,p.currency))+'</span><button class="ghost" data-merch-edit="'+esc(p.id)+'" type="button">Open product</button></li>';}).join(''):'<li>Your saved products will appear here.</li>';
}
function renderFee(){
 const eventId=$('#merch-event').value,panel=$('#merch-fee-panel'),fee=money(state.feeCents,state.currency);
 if(!eventId){panel.innerHTML='<p class="merch-muted">Choose an event to see its fee.</p>';return;}
 if(state.paidEvents.includes(eventId)){panel.innerHTML='<p><strong>Paid for this event.</strong></p><p class="merch-muted">Add as many products as you like. There is nothing more to pay.</p>';return;}
 const tax=state.feeTax?'This '+fee+' includes '+(state.feeTax.taxName==='IVA23'?'IVA':'tax')+' at '+state.feeTax.percent+'% ('+money(state.feeTax.netCents,state.currency)+' + '+money(state.feeTax.taxCents,state.currency)+' tax).':'We need to confirm your tax details before this fee can be paid. Email bookings@theticketbunker.com.';
 panel.innerHTML='<p><strong>'+fee+' once for this event.</strong></p><p class="merch-muted">'+esc(tax)+' You get an invoice by email.</p>'+(state.feeEnabled&&state.feeTax?'<button class="primary" id="merch-fee-pay" type="button">Pay '+fee+' →</button>':'<p class="merch-muted">Payment for merch is not open yet. Nothing is charged, and you can build and check your products now.</p>');
}
function renderRights(){
 $('#merch-rights').innerHTML=Object.entries(state.rights.statements).map(([key,text])=>'<label class="merch-check"><input type="checkbox" name="merch-right" value="'+esc(key)+'" required><span>'+esc(text)+'</span></label>').join('');
}
function steps(){
 const ready=!dirty&&draft?.status==='artwork_approved';
 $('#merch-preview-button').disabled=!ready;$('#merch-costs-button').disabled=!ready;
 $('#merch-sell-button').disabled=!ready||!state.checkoutEnabled;
 $('#merch-sell-button').textContent=draft?.sale_state==='on'?'Take off sale':state.checkoutEnabled?'Put on sale':'Sales open soon';
}
function invalidate(){dirty=true;clearTimeout(previewTimer);$('#merch-previews').replaceChildren();$('#merch-costs').replaceChildren();root.querySelectorAll('[data-merch-upload]').forEach(x=>x.disabled=true);$('#merch-selection').textContent=chosenVariants().length+' size and colour combinations selected. Save to continue.';steps();}
function renderProduct(){
 $('#merch-blank').hidden=!product.image;if(product.image){$('#merch-blank').src=product.image;$('#merch-blank').alt=product.title+' blank product';}
 const colors=[...new Set(product.variants.map(v=>v.color))],sizes=[...new Set(product.variants.map(v=>v.size))];
 $('#merch-colors').innerHTML=colors.length?colors.map(c=>'<label class="merch-choice"><input type="checkbox" name="merch-color" value="'+esc(c)+'"><i style="background:'+product.variants.find(v=>v.color===c).colorCode+'"></i>'+esc(c)+'</label>').join(''):'<span class="merch-muted">This product is not available to print yet.</span>';
 $('#merch-sizes').innerHTML=sizes.map(s=>'<label class="merch-choice"><input type="checkbox" name="merch-size" value="'+esc(s)+'">'+esc(s)+'</label>').join('');
 for(const side of ['front','back']){
  const supported=product.variants.some(v=>v.areas[side]);const input=$('[name="merch-side"][value="'+side+'"]');input.disabled=!supported;input.checked=side==='front'&&supported;
 }
 invalidate();
}
function costsTable(c){
 const cur=state.currency,row=(label,key,sign='')=>'<tr><td>'+label+'</td>'+c.groups.map(g=>'<td>'+sign+money(g[key],cur)+'</td>').join('')+'</tr>';
 return '<h3>What you make on each sale</h3><div class="merch-table-wrap"><table class="merch-costs"><thead><tr><th>Sizes</th>'+c.groups.map(g=>'<th>'+esc(g.sizes.join(', '))+'</th>').join('')+'</tr></thead><tbody>'+row('Your price','priceCents')+row('Delivery paid by the buyer','deliveryPaidByBuyerCents','+ ')+row('VAT ('+c.groups[0].vatPercent+'%)','vatCents','− ')+row('Printing and delivery','productionAndDeliveryCents','− ')+row('Card fee (estimate)','cardFeeCents','− ')+'<tr class="profit"><td>Your profit</td>'+c.groups.map(g=>'<td class="'+(g.profitCents<0?'loss':'')+'">'+money(g.profitCents,cur)+'</td>').join('')+'</tr></tbody></table></div><p class="merch-muted">For one item posted within '+(c.country==='GB'?'the UK':'Portugal')+', using print prices checked on '+esc(new Date(c.checkedAt).toLocaleDateString('en-GB'))+'. Other countries cost more to post and the buyer pays that. Ticket Bunker takes 0% of this. The '+money(state.feeCents,cur)+' event fee is separate.'+(c.groups.some(g=>g.fx)?' Print costs are in euros; we convert at the European Central Bank rate and round up.':'')+'</p>';
}
function slot(side,art){
 const out=$('#merch-'+side+'-status'),actions=$('#merch-'+side+'-actions'),input=$('[data-merch-upload="'+side+'"]');
 actions.replaceChildren();input.disabled=dirty||!draft?.placements.includes(side);
 if(!art){out.textContent=draft&&!dirty?'Upload your artwork to check it.':'Save your product before uploading.';return;}
 const e=art.evidence||{},why=e.technical?.checks?.join(' ')||e.visual?.reason||'';
 out.textContent={approved:'Approved for this side and your colours.',needs_review:art.appealed_at?'With our team for a second look. We will email you.':e.visual?.unavailable?'We could not check this design automatically just now.':'A person on our team needs to look at this. '+why,rejected:'Not approved. '+why,checking:'Checking…',uploading:'Upload not finished. Choose the file again.'}[art.status]||'';
 const add=(label,fn)=>{const b=document.createElement('button');b.type='button';b.className='ghost';b.textContent=label;b.onclick=fn;actions.append(b);};
 if(art.status==='needs_review'&&e.visual?.unavailable&&!art.appealed_at)add('Check again',()=>recheck(side,art));
 if(art.status==='rejected'&&e.visual&&!art.appealed_at)add('Ask our team to look again',()=>appeal(side,art));
 if(art.status==='approved'){input.dataset.replace='1';}else delete input.dataset.replace;
}
async function refreshDetails(){
 const detail=await api({action:'details',id:draft.id});draft=detail.product;
 for(const side of ['front','back'])slot(side,detail.artworks.find(a=>a.placement===side));
 state.products=[draft,...state.products.filter(p=>p.id!==draft.id)];renderSaved();steps();
 $('#merch-previews').innerHTML=(detail.mockups||[]).map(m=>'<figure><img src="'+esc(m.url)+'" alt="'+esc(m.placement)+' preview"><figcaption>'+esc(m.placement)+(m.colour?' · '+esc(m.colour):'')+'</figcaption></figure>').join('');
 $('#merch-costs').innerHTML=draft.cost_check&&draft.cost_check.priceCents===draft.price_cents?costsTable(draft.cost_check):'';
 return detail;
}
async function recheck(side,art){
 $('#merch-'+side+'-status').textContent='Checking again…';
 try{await api({action:'recheck',id:draft.id,artworkId:art.id});await refreshDetails();}catch(e){message(e.message,true);await refreshDetails().catch(()=>{});}
}
async function appeal(side,art){
 const note=prompt('Tell us in a sentence or two why this design should be allowed (for example, it is your own band logo).');if(!note)return;
 try{await api({action:'appeal',id:draft.id,artworkId:art.id,note});message('Sent to our team. We will email you with the answer.');await refreshDetails();}catch(e){message(e.message,true);}
}
async function load(){
 if(loading||state)return;loading=true;
 try{
  state=await api();$('#merch-fee').textContent=money(state.feeCents,state.currency)+' per event';
  $('#merch-price-label').textContent='Selling price ('+state.currency.toUpperCase()+', including VAT)';
  $('#merch-event').innerHTML='<option value="">Choose your event</option>'+state.events.map(e=>'<option value="'+esc(e.id)+'">'+esc(e.title)+'</option>').join('');
  $('#merch-product').innerHTML='<option value="">Choose a product</option>'+state.range.map(r=>'<option value="'+r.id+'">'+esc(r.label||'Product '+r.id)+'</option>').join('');
  renderRights();renderSaved();renderFee();steps();
  const back=new URLSearchParams(location.search).get('merch');
  message(back==='paid'?'Thanks. Your payment is being confirmed and will show here in a moment.':back==='cancelled'?'Payment cancelled. Nothing was charged.':state.range.length?'Choose an event and a product to get started.':'The product range is being set up. You will be able to start here soon.');
  loadEarnings();
 }catch(e){message(e.message,true);}finally{loading=false;}
}
async function loadEarnings(){
 try{
  const r=await api({action:'earnings'});
  $('#merch-earnings').innerHTML=r.events.length?r.events.map(e=>{const title=state.events.find(x=>x.id===e.eventId)?.title||'Event',c=e.currency;return '<p><strong>'+esc(title)+'</strong><br>'+e.units+' item'+(e.units===1?'':'s')+' sold in '+e.orders+' order'+(e.orders===1?'':'s')+'<br>Sales '+money(e.salesCents,c)+' · delivery '+money(e.deliveryCents,c)+'<br>VAT −'+money(e.taxCents,c)+' · printing and delivery −'+money(e.productionCents,c)+' · card fees −'+money(e.cardFeesCents,c)+(e.refundsCents?' · refunds −'+money(e.refundsCents,c):'')+'<br><strong>Profit so far '+money(e.profitCents,c)+'</strong> ('+money(e.settledProfitCents,c)+' on delivered orders, '+money(e.pendingProfitCents,c)+' still on the way)'+(e.paidCents||e.onTheWayCents?'<br>Paid to your bank '+money(e.paidCents,c)+(e.onTheWayCents?' · on its way '+money(e.onTheWayCents,c)+(e.arrivesBy?' (expected by '+esc(e.arrivesBy)+')':''):''):'')+(e.costsPending?'<br>'+e.costsPending+' new order'+(e.costsPending===1?'':'s')+' waiting for the final print cost':'')+(e.needsAttention?'<br>'+e.needsAttention+' order'+(e.needsAttention===1?' needs':'s need')+' our team’s attention':'')+'</p>';}).join('')+'<p class="merch-muted">Your profit on each order is paid to your bank automatically '+Number(r.payoutDays||30)+' days after it is delivered, so there is time to sort out any problem with an item first. Ticket Bunker keeps none of it.'+(r.payoutAccountReady?'':' Finish validating your account to get paid.')+'</p>':'<p class="merch-muted">Sales and profit appear here once merch is on sale.</p>';
 }catch{/* earnings are optional on this screen */}
}
$('#merch-event').addEventListener('change',renderFee);
$('#merch-fee-panel').addEventListener('click',async e=>{
 if(e.target.id!=='merch-fee-pay')return;e.target.disabled=true;
 try{const r=await api({action:'fee',eventId:$('#merch-event').value});location.assign(r.url);}catch(error){message(error.message,true);e.target.disabled=false;}
});
$('#merch-product').addEventListener('change',async e=>{
 if(!e.target.value)return;message('Checking sizes, colours and print areas…');
 const requested=e.target.value;product=null;draft=null;clientKey=crypto.randomUUID();$('#merch-save').disabled=true;
 try{const data=await api({action:'catalogue',productId:Number(requested)});if(requested!==e.target.value)return;product=data.product;renderProduct();message(product.variants.length?'Pick your colours and sizes.':'This product is not available to print yet.');}catch(error){if(requested===e.target.value){product=null;message(error.message,true);}}finally{if(requested===e.target.value)$('#merch-save').disabled=false;}
});
$('#merch-form').addEventListener('input',e=>{if(e.target.type!=='file')invalidate();for(const side of ['front','back'])$('#merch-'+side+'-card').hidden=!selected('merch-side').includes(side);});
$('#merch-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!product)return message('Choose a product first.',true);
 const button=$('#merch-save');button.disabled=true;
 try{
  const rights=Object.fromEntries(Object.keys(state.rights.statements).map(k=>[k,selected('merch-right').includes(k)]));rights.name=$('#merch-rights-name').value;
  const data=await api({action:'save',...(draft?{id:draft.id,version:draft.version}:{clientKey}),eventId:$('#merch-event').value,productId:product.id,title:$('#merch-title').value,priceCents:Math.round(Number($('#merch-price').value)*100),variantIds:chosenVariants(),placements:selected('merch-side'),rights});
  draft=data.product;dirty=false;
  await refreshDetails();
  message(data.artworkKept?'Saved. Your approved artwork is kept.':'Saved. Now upload artwork for each print side.');$('#merch-selection').textContent=draft.variant_ids.length+' size and colour combinations saved.';
 }catch(error){message(error.message,true);}finally{button.disabled=false;}
});
for(const side of ['front','back']){
 $('[data-merch-upload="'+side+'"]').addEventListener('change',async e=>{
  const file=e.target.files[0];if(!file||!draft||dirty)return;
  if(e.target.dataset.replace&&!confirm('Replace the approved artwork on this side? The new file will be checked again.')){e.target.value='';return;}
  const savedId=draft.id,out=$('#merch-'+side+'-status');e.target.disabled=true;out.textContent='Uploading your artwork…';
  try{
   const upload=await api({action:'upload',id:savedId,placement:side,contentType:file.type,fileSize:file.size,replace:!!e.target.dataset.replace});
   const sent=await window.ticketbunkerAuth.storage.from(upload.bucket).uploadToSignedUrl(upload.path,upload.token,file,{contentType:file.type,upsert:false});
   if(sent.error)throw Error('The upload did not finish. Choose the file again.');
   out.textContent='Checking print size, transparency and how it looks on your colours…';
   let checked=await api({action:'check',id:savedId,artworkId:upload.artworkId});
   for(let i=0;i<6&&checked.retryAfter;i++){await new Promise(r=>setTimeout(r,checked.retryAfter*1000));checked=await api({action:'check',id:savedId,artworkId:upload.artworkId});}
   if(draft?.id!==savedId)return;
   await refreshDetails();
   message(draft.status==='artwork_approved'?'All artwork approved. Create your product preview next.':'Artwork check saved.');
  }catch(error){out.textContent=error.message;message(error.message,true);}
  finally{e.target.value='';if(draft?.id===savedId&&!dirty)e.target.disabled=false;}
 });
}
async function preview(expected={id:draft.id,revision:draft.revision}){
 try{
  const data=await api({action:'mockup',id:expected.id});
  if(dirty||draft.id!==expected.id||draft.revision!==expected.revision)return;
  if(data.status==='pending'){message('Making your product preview. This takes about a minute…');previewTimer=setTimeout(()=>preview(expected),Math.max(10,data.retryAfter||10)*1000);return;}
  await refreshDetails();message('Your preview is ready. Check costs and profit next.');
 }catch(error){message(error.message,true);}finally{steps();}
}
$('#merch-preview-button').addEventListener('click',()=>{$('#merch-preview-button').disabled=true;preview();});
$('#merch-costs-button').addEventListener('click',async e=>{
 e.target.disabled=true;message('Getting real printing and delivery prices…');
 try{const r=await api({action:'costs',id:draft.id});draft.cost_check=r.costs;$('#merch-costs').innerHTML=costsTable(r.costs);message(r.costs.groups.some(g=>g.profitCents<0)?'At this price some sizes would lose money. Raise the price or remove those sizes.':'Costs checked.',r.costs.groups.some(g=>g.profitCents<0));}catch(error){message(error.message,true);}finally{steps();}
});
$('#merch-sell-button').addEventListener('click',async e=>{
 e.target.disabled=true;
 try{const r=await api({action:'sell',id:draft.id,on:draft.sale_state!=='on'});draft.sale_state=r.saleState;state.products=[draft,...state.products.filter(p=>p.id!==draft.id)];renderSaved();message(r.saleState==='on'?'On sale. Buyers can now order this from your event page.':'Taken off sale.');}catch(error){message(error.message,true);}finally{steps();}
});
window.addEventListener('ticketbunker:page',e=>{if(e.detail==='merch')load();else clearTimeout(previewTimer);});
window.addEventListener('ticketbunker:ready',()=>{if(!root.hidden)load();});
$('#merch-saved').addEventListener('click',async e=>{
 const button=e.target.closest('[data-merch-edit]');if(!button)return;
 try{
  const detail=await api({action:'details',id:button.dataset.merchEdit});const data=await api({action:'catalogue',productId:detail.product.product_id});
  product=data.product;renderProduct();draft=detail.product;
  $('#merch-event').value=draft.event_id;$('#merch-product').value=String(draft.product_id);$('#merch-title').value=draft.title;$('#merch-price').value=(draft.price_cents/100).toFixed(2);renderFee();
  const active=product.variants.filter(v=>draft.variant_ids.includes(v.id));
  root.querySelectorAll('[name="merch-color"]').forEach(x=>x.checked=active.some(v=>v.color===x.value));root.querySelectorAll('[name="merch-size"]').forEach(x=>x.checked=active.some(v=>v.size===x.value));
  root.querySelectorAll('[name="merch-side"]').forEach(x=>x.checked=draft.placements.includes(x.value));
  for(const side of ['front','back'])$('#merch-'+side+'-card').hidden=!draft.placements.includes(side);
  // Colour and size boxes can describe more combinations than were saved.
  dirty=JSON.stringify(chosenVariants().slice().sort())!==JSON.stringify(draft.variant_ids.slice().sort());
  await refreshDetails();
  message(dirty?'Some sizes or colours have changed since you saved. Save again to continue.':'Product opened. To change the name or price, confirm the artwork rights again and save.');
 }catch(error){message(error.message,true);}
});
