const root=document.querySelector('#page-merch');
const $=s=>root.querySelector(s);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state,product,draft,dirty=true,loading=false,previewTimer;
const artworkIds={};
const money=(n,c='eur')=>new Intl.NumberFormat('en-GB',{style:'currency',currency:c.toUpperCase()}).format(n/100);
async function api(body){
 const session=await window.ticketbunkerAuth?.auth.getSession();
 if(!session?.data?.session)throw Error('Sign in to your organiser account first.');
 const r=await fetch('/api/organiser-merch',{method:body?'POST':'GET',headers:{authorization:'Bearer '+session.data.session.access_token,...body?{'content-type':'application/json'}:{}},body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(60000)});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Merch is temporarily unavailable.');return data;
}
function message(text,error=false){$('#merch-message').textContent=text;$('#merch-message').classList.toggle('error',error);}
function selected(name){return Array.from(root.querySelectorAll('input[name="'+name+'"]:checked')).map(e=>e.value);}
function chosenVariants(){return product?.variants.filter(v=>selected('merch-color').includes(v.color)&&selected('merch-size').includes(v.size)).map(v=>v.id)||[];}
function renderSaved(){
 $('#merch-saved').innerHTML=state.products.length?state.products.map(p=>'<li><strong>'+esc(p.title)+'</strong><span>'+esc(p.status==='artwork_approved'?'Artwork approved':'Draft')+' · '+esc(money(p.price_cents,p.currency))+'</span><button class="ghost" data-merch-edit="'+esc(p.id)+'" type="button">Open product</button></li>').join(''):'<li>Your saved products will appear here.</li>';
}
function invalidate(){dirty=true;clearTimeout(previewTimer);$('#merch-preview-button').disabled=true;$('#merch-previews').replaceChildren();root.querySelectorAll('[data-merch-upload]').forEach(x=>x.disabled=true);$('#merch-selection').textContent=chosenVariants().length+' available size and colour combinations selected. Save to check new artwork.';}
function renderProduct(){
 $('#merch-blank').src=product.image;$('#merch-blank').alt=product.title+' blank product';$('#merch-blank').hidden=false;
 const colors=[...new Set(product.variants.map(v=>v.color))],sizes=[...new Set(product.variants.map(v=>v.size))];
 $('#merch-colors').innerHTML=colors.map(c=>'<label class="merch-choice"><input type="checkbox" name="merch-color" value="'+esc(c)+'"><i style="background:'+product.variants.find(v=>v.color===c).colorCode+'"></i>'+esc(c)+'</label>').join('');
 $('#merch-sizes').innerHTML=sizes.map(s=>'<label class="merch-choice"><input type="checkbox" name="merch-size" value="'+esc(s)+'">'+esc(s)+'</label>').join('');
 for(const side of ['front','back']){
  const supported=product.variants.some(v=>v.areas[side]);const input=$('[name="merch-side"][value="'+side+'"]');input.disabled=!supported;input.checked=side==='front'&&supported;
 }
 invalidate();
}
async function load(){
 if(loading||state)return;loading=true;
 try{
  state=await api();$('#merch-fee').textContent=money(state.feeCents,state.currency)+' per event';
  $('#merch-price-label').textContent='Selling price ('+state.currency.toUpperCase()+')';
  $('#merch-event').innerHTML='<option value="">Choose your event</option>'+state.events.map(e=>'<option value="'+esc(e.id)+'">'+esc(e.title)+'</option>').join('');
  $('#merch-product').innerHTML='<option value="">Choose a product</option>'+state.catalogueIds.map(id=>'<option value="'+id+'">Load product '+id+'</option>').join('');
  renderSaved();
  message(state.catalogueIds.length?'Choose an event and product to get started.':'The Printful product range is being configured. Merch sales are not open yet.');
 }catch(e){message(e.message,true);}finally{loading=false;}
}
$('#merch-product').addEventListener('change',async e=>{
 if(!e.target.value)return;message('Checking available sizes, colours and print areas…');
 const requested=e.target.value;product=null;draft=null;$('#merch-save').disabled=true;
 try{const data=await api({action:'catalogue',productId:Number(requested)});if(requested!==e.target.value)return;product=data.product;renderProduct();e.target.selectedOptions[0].textContent=product.title;message('Product options checked with Printful.');}catch(error){if(requested===e.target.value){product=null;message(error.message,true);}}finally{if(requested===e.target.value)$('#merch-save').disabled=false;}
});
$('#merch-form').addEventListener('input',e=>{if(e.target.type!=='file')invalidate();for(const side of ['front','back'])$('#merch-'+side+'-card').hidden=!selected('merch-side').includes(side);});
$('#merch-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!product)return message('Choose a product first.',true);
 const button=$('#merch-save');button.disabled=true;
 try{
  const data=await api({action:'save',...(draft?{id:draft.id,revision:draft.revision}:{}),eventId:$('#merch-event').value,productId:product.id,title:$('#merch-title').value,priceCents:Math.round(Number($('#merch-price').value)*100),variantIds:chosenVariants(),placements:selected('merch-side'),rightsConfirmed:$('#merch-rights').checked});
  draft=data.product;dirty=false;Object.keys(artworkIds).forEach(k=>delete artworkIds[k]);
  for(const side of ['front','back']){const slot=$('[data-merch-upload="'+side+'"]');slot.disabled=!draft.placements.includes(side);$('#merch-'+side+'-status').textContent='Upload artwork to run the print and visual checks.';}
  message('Draft saved. Upload artwork for each selected print side.');$('#merch-selection').textContent=draft.variant_ids.length+' size and colour combinations saved.';
  state.products=[draft,...state.products.filter(p=>p.id!==draft.id)];renderSaved();
 }catch(error){message(error.message,true);}finally{button.disabled=false;}
});
for(const side of ['front','back']){
 $('[data-merch-upload="'+side+'"]').addEventListener('change',async e=>{
  const file=e.target.files[0];if(!file||!draft||dirty)return;
  const savedId=draft.id,savedRevision=draft.revision;
  const out=$('#merch-'+side+'-status');e.target.disabled=true;out.textContent='Uploading original artwork…';
  try{
   const upload=await api({action:'upload',id:savedId,placement:side,contentType:file.type,fileSize:file.size});artworkIds[side]=upload.artworkId;
   const sent=await window.ticketbunkerAuth.storage.from(upload.bucket).uploadToSignedUrl(upload.path,upload.token,file,{contentType:file.type,upsert:false});
   if(sent.error)throw Error('Upload did not complete. Save your draft again and retry the file.');
   out.textContent='Checking print resolution, transparency and design suitability…';
   const checked=await api({action:'check',id:savedId,artworkId:upload.artworkId});
   if(dirty||draft.id!==savedId||draft.revision!==savedRevision)return;
   const evidence=checked.artwork.evidence;
   out.textContent=checked.artwork.status==='approved'?'Approved for this print side and selected colours.':checked.artwork.status==='needs_review'?'Saved for review. '+(evidence.visual?.reason||''):(evidence.technical?.checks.join(' ')||evidence.visual?.reason||'Please replace this artwork.');
   $('#merch-preview-button').disabled=checked.productStatus!=='artwork_approved';
   draft.status=checked.productStatus==='artwork_approved'?'artwork_approved':'draft';state.products=[draft,...state.products.filter(p=>p.id!==draft.id)];renderSaved();
   message(checked.productStatus==='artwork_approved'?'All artwork approved. Generate your Printful product preview.':'Artwork check saved.');
  }catch(error){out.textContent=error.message;message(error.message,true);}
 });
}
async function preview(expected={id:draft.id,revision:draft.revision}){
 try{
  const data=await api({action:'mockup',id:expected.id});
  if(dirty||draft.id!==expected.id||draft.revision!==expected.revision)return;
  if(data.status==='pending'){message('Printful is generating your product preview…');previewTimer=setTimeout(()=>preview(expected),Math.max(10,data.retryAfter||10)*1000);return;}
  if(data.status!=='completed'||!data.mockups?.length)throw Error('Product previews are not available yet. Please try again.');
  $('#merch-previews').innerHTML=data.mockups.map(m=>'<figure><img src="'+esc(m.url)+'" alt="'+esc(m.placement)+' product preview"><figcaption>'+esc(m.placement)+' · Printful preview</figcaption></figure>').join('');
  message('Product previews ready. Artwork approval is separate from making a product available for sale.');
 }catch(error){message(error.message,true);}finally{if(!dirty)$('#merch-preview-button').disabled=false;}
}
$('#merch-preview-button').addEventListener('click',()=>{$('#merch-preview-button').disabled=true;preview();});
window.addEventListener('ticketbunker:page',e=>{if(e.detail==='merch')load();else clearTimeout(previewTimer);});
window.addEventListener('ticketbunker:ready',()=>{if(!root.hidden)load();});
$('#merch-saved').addEventListener('click',async e=>{
 const button=e.target.closest('[data-merch-edit]');if(!button)return;
 try{
  const detail=await api({action:'details',id:button.dataset.merchEdit});const data=await api({action:'catalogue',productId:detail.product.product_id});
  product=data.product;renderProduct();draft=detail.product;
  $('#merch-event').value=draft.event_id;$('#merch-product').value=String(draft.product_id);$('#merch-title').value=draft.title;$('#merch-price').value=(draft.price_cents/100).toFixed(2);$('#merch-rights').checked=!!draft.rights_confirmed_at;
  const active=product.variants.filter(v=>draft.variant_ids.includes(v.id));
  root.querySelectorAll('[name="merch-color"]').forEach(x=>x.checked=active.some(v=>v.color===x.value));root.querySelectorAll('[name="merch-size"]').forEach(x=>x.checked=active.some(v=>v.size===x.value));
  root.querySelectorAll('[name="merch-side"]').forEach(x=>x.checked=draft.placements.includes(x.value));
  for(const side of ['front','back']){
   $('#merch-'+side+'-card').hidden=!draft.placements.includes(side);const art=detail.artworks.find(a=>a.placement===side);$('#merch-'+side+'-status').textContent=art?art.status.replaceAll('_',' ')+(art.evidence?.visual?.reason?' · '+art.evidence.visual.reason:''):'Upload artwork to run the checks.';$('[data-merch-upload="'+side+'"]').disabled=!!art||!draft.placements.includes(side);
  }
  // Loading a subset via separate colour/size controls may expand combinations.
  dirty=JSON.stringify(chosenVariants().slice().sort())!==JSON.stringify(draft.variant_ids.slice().sort());
  $('#merch-preview-button').disabled=dirty||draft.status!=='artwork_approved';
  message(dirty?'Product options changed. Save and upload again to check the current range.':'Draft loaded. Save again to replace artwork or change options.');
 }catch(error){message(error.message,true);}
});
