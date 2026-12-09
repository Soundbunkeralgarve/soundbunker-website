import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {requireUser} from './lib/supabase-auth.js';
import {json,parseJson} from './lib/http.js';
import {MERCH_FEES,FEE_POLICY,MERCH_BUCKET,MAX_ARTWORK_BYTES,RIGHTS_STATEMENTS,RIGHTS_VERSION,approvedProductIds,merchRange,loadMerchProduct,validateDesign,designFingerprint,confirmRights,approvalStatus,printAreas,areaKey,printful,merchError,merchFeeEnabled,merchSalesEnabled,buildQuote,supplierCosts} from './lib/ticketbunker-merch.js';
import {reviewArtwork} from './lib/ticketbunker-merch-review.js';
import {variantFiles,settings,organiserReport} from './lib/ticketbunker-merch-orders.js';
import {organiserPayouts,payoutWaitDays,merchPayoutsEnabled} from './lib/ticketbunker-merch-payouts.js';
import {ticketBunkerStripe,ticketBunkerPaymentsEnabled,ticketBunkerPlatformReadiness,ticketBunkerOrigin} from './lib/ticketbunker-stripe.js';
import {organiserTax} from './lib/organiser-invoicing.js';
import {ecbGBPRate} from './lib/invoice-currency.js';

const uuid=x=>/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(String(x||''));
const result=async query=>{const r=await query;if(r.error)throw r.error;return r.data;};
const iso=(ms=0)=>new Date(Date.now()+ms).toISOString();
const PUBLIC_PRODUCT='id,event_id,title,product_id,product_title,currency,price_cents,variant_ids,placements,revision,version,status,sale_state,paused_reason,rights_confirmed_at,cost_check';
const ART='id,placement,status,evidence,revision,appealed_at,check_attempts';
const MOCKUP_HOSTS=h=>h.endsWith('.printful.com')||h==='printful-upload.s3-accelerate.amazonaws.com';
async function fetchMockup(url){
 const u=new URL(url);if(u.protocol!=='https:'||!MOCKUP_HOSTS(u.hostname))throw Error('Unexpected preview host');
 const r=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok||Number(r.headers.get('content-length')||0)>8000000)throw Error('Preview unavailable');
 return Buffer.from(await r.arrayBuffer());
}
// The fee is a business service to the organiser. The same approved tax rule that drives
// their invoices decides what is shown; with no approved rule the fee cannot be paid.
async function feeTax(db,org){
 try{
  const [billing,rule]=await Promise.all([result(db.from('tb_organiser_billing').select('*').eq('organiser_profile_id',org.id).maybeSingle()),result(db.from('tb_invoice_tax_rules').select('*').eq('organiser_id',org.id).eq('category','merch_service').maybeSingle())]);
  const t=organiserTax(org,billing||{},rule),percent=Number(t.percent),fee=MERCH_FEES[org.currency];
  if(!(percent>=0&&percent<=100))throw Error();
  const net=Math.round(fee*100/(100+percent));
  return {ok:true,percent,taxName:t.tax_name,netCents:net,taxCents:fee-net,basis:{tax_name:t.tax_name,percent,basis:t.basis||null}};
 }catch{return {ok:false};}
}
export function createMerchHandler({authenticate=requireUser,loadProduct=loadMerchProduct,review=reviewArtwork,supplier=printful,stripe=ticketBunkerStripe,platformReady=ticketBunkerPlatformReadiness,loadFx=ecbGBPRate,download=fetchMockup,env=process.env}={}){
 const paymentsOn=()=>ticketBunkerPaymentsEnabled(env);
 const audit=(db,row)=>result(db.from('tb_merch_reviews').insert(row));
 async function refreshStatus(db,product){
  const artworks=await result(db.from('tb_merch_artworks').select(ART).eq('product_id',product.id).eq('revision',product.revision).neq('status','superseded'));
  const status=approvalStatus(product,artworks);
  await result(db.from('tb_merch_products').update({status:status==='artwork_approved'?'artwork_approved':'draft',...(status==='artwork_approved'?{}:{sale_state:product.sale_state==='paused'?'paused':'off'})}).eq('id',product.id).eq('revision',product.revision));
  return {status,artworks};
 }
 // One check at a time per artwork. A check that died is taken over after three minutes.
 async function runCheck(db,ctx,product,artwork,action){
  const claim=patch=>patch.select('*').maybeSingle();
  const start={status:'checking',check_started_at:iso(),check_attempts:artwork.check_attempts+1};
  let mine=await result(claim(db.from('tb_merch_artworks').update(start).eq('id',artwork.id).eq('status','uploading')));
  if(!mine)mine=await result(claim(db.from('tb_merch_artworks').update(start).eq('id',artwork.id).eq('status','checking').lt('check_started_at',iso(-180000))));
  if(!mine)return {busy:true};
  if(mine.check_attempts>6){await result(db.from('tb_merch_artworks').update({status:'rejected',evidence:{technical:{checks:['This file could not be checked. Please upload it again.']},visual:null}}).eq('id',mine.id));throw merchError('This file could not be checked. Please upload it again.',409);}
  try{
   // Compare the current supplier template before relying on saved dimensions.
   const fresh=validateDesign({title:product.title,priceCents:product.price_cents,variantIds:product.variant_ids,placements:product.placements},await loadProduct(product.product_id));
   if(designFingerprint({...fresh,product_id:product.product_id})!==designFingerprint(product))throw merchError('The sizes or print areas for this product have changed. Save this product again before checking.',409,{keep:true});
   const downloaded=await db.storage.from(MERCH_BUCKET).download(mine.object_path);
   if(downloaded.error)throw merchError('Upload has not completed. Retry the artwork check.',409,{keep:true});
   const checked=await review(Buffer.from(await downloaded.data.arrayBuffer()),product,mine.placement);
   const files=[];
   for(const f of checked.printFiles||[]){
    const path=mine.object_path.replace(/original$/,'print-'+f.key+'.png');
    const stored=await db.storage.from(MERCH_BUCKET).upload(path,f.buffer,{contentType:'image/png',upsert:true});
    if(stored.error)throw stored.error;
    files.push({key:f.key,path,width:f.width,height:f.height,position:f.position});
   }
   const evidence={technical:checked.technical,visual:checked.visual,checkedAt:iso()};
   const saved=await result(db.from('tb_merch_artworks').update({status:checked.status,evidence,print_files:files,raw_hash:checked.rawHash,content_hash:checked.hash,review_model:checked.model,review_policy:checked.policy,check_started_at:null}).eq('id',mine.id).eq('status','checking').select('id').maybeSingle());
   if(!saved)return {busy:true};
   await audit(db,{artwork_id:mine.id,product_id:product.id,actor:action==='recheck'?ctx.user.id:null,actor_role:action==='recheck'?'organiser':'system',action:action==='recheck'?'recheck':'auto_check',from_status:artwork.status,to_status:checked.status,reason:(checked.visual?.reason||checked.technical.checks.join(' ')||'').slice(0,600)||null,model:checked.model,policy:checked.policy});
   const {status}=await refreshStatus(db,product);
   return {artwork:{id:mine.id,placement:mine.placement,status:checked.status,evidence},productStatus:status};
  }catch(error){
   // A file that can never print is rejected with the reason; anything else can be retried.
   const fatal=error.merch&&error.status<500&&!error.keep;
   await db.from('tb_merch_artworks').update(fatal?{status:'rejected',check_started_at:null,evidence:{technical:{checks:[error.message]},visual:null,checkedAt:iso()}}:{status:'uploading',check_started_at:null}).eq('id',mine.id).eq('status','checking');
   if(fatal)return {artwork:{id:mine.id,placement:mine.placement,status:'rejected',evidence:{technical:{checks:[error.message]},visual:null}},productStatus:'review'};
   throw error;
  }
 }
 async function signedMockups(db,product){
  const out=[];for(const m of product.mockups||[]){const s=await db.storage.from(MERCH_BUCKET).createSignedUrl(m.path,3600);if(s.data?.signedUrl)out.push({placement:m.placement,colour:m.colour||null,url:s.data.signedUrl});}
  return out;
 }
 return async function handler(req,res){
  if(!['GET','POST'].includes(req.method))return json(res,{error:'Method not allowed'},405);
  const ctx=await authenticate(req,{loadProfile:false});
  if(ctx.error)return json(res,{error:ctx.error},ctx.status);
  if(!ctx.user.email_confirmed_at)return json(res,{error:'Confirm your email first.'},403);
  try{
   const db=ctx.admin;
   const org=await result(db.from('sb_event_organisers').select('id,status,country_code,tax_review_complete,stripe_account_id,stripe_capabilities_ready').eq('owner_user_id',ctx.user.id).maybeSingle());
   if(!org||org.status==='suspended')throw merchError('An active organiser account is required.',403);
   const currency=org.country_code==='GB'?'gbp':org.country_code==='PT'?'eur':null;
   if(!currency)throw merchError('Merch is currently available to UK and Portugal organiser accounts.',409);
   org.currency=currency;
   if(req.method==='GET'){
    const [events,products,entitlements,tax]=await Promise.all([
     result(db.from('sb_events').select('id,title,status,starts_at').eq('organiser_profile_id',org.id).eq('internal_free_test',false).eq('public_beta_test',false).in('status',['draft','published']).order('starts_at',{ascending:false}).limit(200)),
     result(db.from('tb_merch_products').select(PUBLIC_PRODUCT).eq('organiser_profile_id',org.id).neq('status','archived').order('created_at',{ascending:false}).limit(100)),
     result(db.from('tb_merch_entitlements').select('event_id,status,paid_at').eq('organiser_profile_id',org.id)),
     feeTax(db,org)]);
    const range=merchRange(env),extra=approvedProductIds(env).filter(id=>!range.some(r=>r.id===id));
    return json(res,{events,products,currency,feeCents:MERCH_FEES[currency],feeBasis:'per_event',feeTax:tax.ok?{percent:tax.percent,taxName:tax.taxName,netCents:tax.netCents,taxCents:tax.taxCents}:null,platformPercentage:0,
     feeEnabled:merchFeeEnabled(env)&&paymentsOn(),checkoutEnabled:merchSalesEnabled(env)&&paymentsOn(),
     paidEvents:entitlements.filter(e=>e.status==='paid').map(e=>e.event_id),
     range:[...range.map(r=>({id:r.id,label:r.label})),...extra.map(id=>({id,label:null}))],catalogueIds:approvedProductIds(env),
     rights:{version:RIGHTS_VERSION,statements:RIGHTS_STATEMENTS}});
   }
   if(Number(req.headers['content-length']||0)>100000)throw merchError('Request too large.',413);
   const body=await parseJson(req);
   if(body.action==='catalogue')return json(res,{product:await loadProduct(body.productId)});
   if(body.action==='earnings'){
    const [report,paid]=await Promise.all([organiserReport(db,org.id),organiserPayouts(db,org.id).catch(()=>({}))]);
    return json(res,{...report,events:report.events.map(e=>({...e,...(paid[e.eventId]||{paidCents:0,onTheWayCents:0})})),payoutDays:payoutWaitDays(env),payoutsEnabled:merchPayoutsEnabled(env),payoutAccountReady:!!(org.stripe_capabilities_ready&&org.tax_review_complete)});
   }
   const ownEvent=async id=>{
    if(!uuid(id))throw merchError('Choose an event.');
    const event=await result(db.from('sb_events').select('id,title,status,internal_free_test,public_beta_test').eq('id',id).eq('organiser_profile_id',org.id).maybeSingle());
    if(!event||!['draft','published'].includes(event.status)||event.internal_free_test||event.public_beta_test)throw merchError('Choose your own active event.',403);
    return event;
   };
   if(body.action==='fee'){
    // Charged once per organiser and event. Adding products never creates another fee.
    if(!merchFeeEnabled(env)||!paymentsOn())throw merchError('The merch service fee cannot be paid yet. Nothing has been charged.',503);
    if(org.status!=='approved'||!org.tax_review_complete)throw merchError('Finish validating your organiser account before paying for merch.',403);
    const event=await ownEvent(body.eventId),tax=await feeTax(db,org);
    if(!tax.ok)throw merchError('Your tax details need a quick review before this fee can be paid. Contact bookings@theticketbunker.com.',409);
    if(!(await platformReady()).ready)throw merchError('Payments are being checked. Please try again shortly.',503);
    let row=await result(db.from('tb_merch_entitlements').select('*').eq('organiser_profile_id',org.id).eq('event_id',event.id).maybeSingle());
    if(!row){
     const made=await db.from('tb_merch_entitlements').insert({organiser_profile_id:org.id,event_id:event.id,currency,amount_cents:MERCH_FEES[currency],policy:FEE_POLICY,tax_basis:tax.basis}).select('*').single();
     if(made.error&&made.error.code!=='23505')throw made.error;
     row=made.data||await result(db.from('tb_merch_entitlements').select('*').eq('organiser_profile_id',org.id).eq('event_id',event.id).single());
    }
    if(row.status!=='pending')throw merchError(row.status==='paid'?'The merch fee for this event is already paid.':'This merch fee was refunded. Contact bookings@theticketbunker.com to reopen it.',409);
    if(row.stripe_session_id){
     const open=await stripe('/v1/checkout/sessions/'+encodeURIComponent(row.stripe_session_id));
     if(open.payment_status==='paid')throw merchError('Your payment is being confirmed. Refresh in a moment.',409);
     if(open.status==='open'&&open.url?.startsWith('https://checkout.stripe.com/'))return json(res,{url:open.url});
     row=await result(db.from('tb_merch_entitlements').update({attempt:row.attempt+1,stripe_session_id:null,session_expires_at:null}).eq('id',row.id).eq('status','pending').eq('attempt',row.attempt).select('*').maybeSingle());
     if(!row)throw merchError('A payment page was just opened in another window. Refresh to continue.',409);
    }
    const expires=Math.floor(Date.now()/1000)+1805;
    const checkout=await stripe('/v1/checkout/sessions',{method:'POST',idem:'tb-merch-fee-'+row.id+'-'+row.attempt,body:{mode:'payment',customer_email:ctx.user.email,client_reference_id:row.id,success_url:ticketBunkerOrigin+'/organiser?merch=paid#merch',cancel_url:ticketBunkerOrigin+'/organiser?merch=cancelled#merch',expires_at:String(expires),'managed_payments[enabled]':'false','line_items[0][quantity]':'1','line_items[0][price_data][currency]':currency,'line_items[0][price_data][unit_amount]':String(row.amount_cents),'line_items[0][price_data][tax_behavior]':'inclusive','line_items[0][price_data][product_data][name]':'Ticket Bunker event merch service','line_items[0][price_data][product_data][description]':event.title,'tax_id_collection[enabled]':'true',customer_creation:'always','metadata[purchase_type]':'merch_event_fee','metadata[merch_entitlement_id]':row.id,'metadata[event_id]':event.id}});
    if(!checkout.id||!checkout.url?.startsWith('https://checkout.stripe.com/')||checkout.amount_total!==row.amount_cents)throw Error('Merch fee checkout unavailable');
    const attached=await result(db.from('tb_merch_entitlements').update({stripe_session_id:checkout.id,session_expires_at:new Date(expires*1000).toISOString()}).eq('id',row.id).eq('status','pending').eq('attempt',row.attempt).select('id').maybeSingle());
    if(!attached)throw merchError('A payment page was just opened in another window. Refresh to continue.',409);
    return json(res,{url:checkout.url});
   }
   if(body.action==='save'){
    const event=await ownEvent(body.eventId);
    const live=await loadProduct(body.productId),checked=validateDesign(body,live);
    const rights=confirmRights(body.rights,ctx.user.id);
    const label=merchRange(env).find(r=>r.id===Number(body.productId))?.label||live.title;
    const fields={...checked,event_id:event.id,product_id:Number(body.productId),product_title:String(label).slice(0,120),currency,rights_confirmed_at:rights.confirmedAt,rights,updated_at:iso()};
    let product;
    if(body.id){
     if(!uuid(body.id)||!Number.isSafeInteger(body.version)||body.version<1)throw merchError('Refresh your draft before saving.');
     const current=await result(db.from('tb_merch_products').select('*').eq('id',body.id).eq('organiser_profile_id',org.id).neq('status','archived').maybeSingle());
     if(!current||current.version!==body.version)throw merchError('This draft changed in another window. Refresh before editing.',409);
     // Only a change to the product, sizes, colours or print sides needs new artwork.
     // A new name or price keeps the approved artwork, but comes off sale until re-published.
     const sameDesign=designFingerprint(fields)===designFingerprint(current)&&current.event_id===event.id;
     const patch=sameDesign?{...fields,cost_check:fields.price_cents===current.price_cents?current.cost_check:null,sale_state:current.sale_state==='on'&&(fields.price_cents!==current.price_cents||fields.title!==current.title)?'off':current.sale_state}:{...fields,revision:current.revision+1,status:'draft',mockup_task:null,mockups:[],cost_check:null,sale_state:current.sale_state==='paused'?'paused':'off'};
     product=await result(db.from('tb_merch_products').update({...patch,version:current.version+1}).eq('id',current.id).eq('version',current.version).select('*').maybeSingle());
     if(!product)throw merchError('This draft changed in another window. Refresh before editing.',409);
     return json(res,{product,artworkKept:sameDesign});
    }
    // The browser sends the same key if it retries, so a slow connection cannot make two drafts.
    if(!/^[a-f\d-]{16,64}$/i.test(body.clientKey||''))throw merchError('Refresh the page and save again.');
    const count=await result(db.from('tb_merch_products').select('id').eq('organiser_profile_id',org.id).eq('event_id',event.id).neq('status','archived').limit(13));
    const made=await db.from('tb_merch_products').insert({...fields,status:'draft',organiser_profile_id:org.id,idempotency_key:body.clientKey}).select('*').single();
    if(made.error?.code==='23505')product=await result(db.from('tb_merch_products').select('*').eq('organiser_profile_id',org.id).eq('idempotency_key',body.clientKey).single());
    else if(made.error)throw made.error;
    else{product=made.data;if(count.length>=12){await db.from('tb_merch_products').update({status:'archived'}).eq('id',product.id);throw merchError('An event can have up to 12 products. Archive one to add another.',409);}}
    return json(res,{product,artworkKept:false});
   }
   if(!uuid(body.id))throw merchError('Save your product first.');
   const product=await result(db.from('tb_merch_products').select('*').eq('id',body.id).eq('organiser_profile_id',org.id).neq('status','archived').maybeSingle());
   if(!product)throw merchError('Product not found.',404);
   const currentArt=()=>result(db.from('tb_merch_artworks').select('*').eq('product_id',product.id).eq('revision',product.revision).neq('status','superseded'));
   if(body.action==='details'){
    const artworks=await result(db.from('tb_merch_artworks').select(ART).eq('product_id',product.id).eq('revision',product.revision).neq('status','superseded'));
    return json(res,{product,artworks,mockups:await signedMockups(db,product)});
   }
   if(body.action==='archive'){
    await result(db.from('tb_merch_products').update({status:'archived',sale_state:'off',version:product.version+1}).eq('id',product.id));
    return json(res,{archived:true});
   }
   if(body.action==='upload'){
    if(!product.placements.includes(body.placement)||!['image/png','image/jpeg'].includes(body.contentType)||!Number.isSafeInteger(body.fileSize)||body.fileSize<100||body.fileSize>MAX_ARTWORK_BYTES)throw merchError('Choose a PNG or JPEG under 25 MB for the selected print side.');
    const recent=await result(db.from('tb_merch_artworks').select('id').eq('product_id',product.id).gt('created_at',iso(-3600000)).limit(13));
    if(recent.length>=12)throw merchError('That is a lot of uploads in one hour. Please try again a little later.',429);
    // A new file always replaces the last one for that side. Approved art needs a clear yes.
    const existing=(await currentArt()).find(a=>a.placement===body.placement);
    if(existing){
     if(existing.status==='approved'&&body.replace!==true)throw merchError('This side already has approved artwork. Choose "Replace artwork" to swap it.',409);
     if(existing.status==='checking'&&existing.check_started_at>iso(-180000))throw merchError('This artwork is still being checked. Please wait a moment.',409);
     await result(db.from('tb_merch_artworks').update({status:'superseded'}).eq('id',existing.id));
     if(existing.status==='approved')await result(db.from('tb_merch_products').update({status:'draft',sale_state:product.sale_state==='paused'?'paused':'off',mockup_task:null,mockups:[],cost_check:null}).eq('id',product.id));
    }
    const id=randomUUID(),path=ctx.user.id+'/'+product.id+'/'+id+'/original';
    const artwork=await result(db.from('tb_merch_artworks').insert({id,product_id:product.id,revision:product.revision,placement:body.placement,object_path:path}).select('id').single());
    const upload=await db.storage.from(MERCH_BUCKET).createSignedUploadUrl(path,{upsert:false});
    if(upload.error){await db.from('tb_merch_artworks').delete().eq('id',artwork.id);throw upload.error;}
    return json(res,{artworkId:artwork.id,path,token:upload.data.token,bucket:MERCH_BUCKET});
   }
   if(['check','recheck','appeal'].includes(body.action)){
    if(!uuid(body.artworkId))throw merchError('Choose the artwork to check.');
    const artwork=await result(db.from('tb_merch_artworks').select('*').eq('id',body.artworkId).eq('product_id',product.id).eq('revision',product.revision).maybeSingle());
    if(!artwork||artwork.status==='superseded')throw merchError('This artwork belongs to an older draft. Upload it again.',409);
    const view=a=>({id:a.id,placement:a.placement,status:a.status,evidence:a.evidence});
    if(body.action==='appeal'){
     const note=String(body.note||'').trim();
     // Only a design decision can be appealed; a file that is too small has to be replaced.
     if(artwork.status!=='rejected'||!artwork.evidence?.visual)throw merchError('Only a design decision can be sent for a second look. Replace this file instead.',409);
     if(artwork.appealed_at)throw merchError('This design has already been sent to our team.',409);
     if(note.length<10||note.length>600)throw merchError('Tell us in a sentence or two why this design should be allowed.');
     const saved=await result(db.from('tb_merch_artworks').update({status:'needs_review',appeal_note:note,appealed_at:iso()}).eq('id',artwork.id).eq('status','rejected').select('*').maybeSingle());
     if(!saved)throw merchError('This design has already changed. Refresh to see it.',409);
     await audit(db,{artwork_id:artwork.id,product_id:product.id,actor:ctx.user.id,actor_role:'organiser',action:'appeal',from_status:'rejected',to_status:'needs_review',reason:note});
     return json(res,{artwork:view(saved),productStatus:'review'});
    }
    if(body.action==='recheck'){
     // Only when the automatic check never ran. A real "needs a person" decision stays with our team.
     if(artwork.status!=='needs_review'||!artwork.evidence?.visual?.unavailable||artwork.appealed_at)throw merchError('This design is with our team for review.',409);
     if(artwork.check_attempts>=5)throw merchError('We could not check this design automatically. It is with our team for review.',409);
     const reset=await result(db.from('tb_merch_artworks').update({status:'uploading'}).eq('id',artwork.id).eq('status','needs_review').select('*').maybeSingle());
     if(!reset)throw merchError('This design has already changed. Refresh to see it.',409);
     const out=await runCheck(db,ctx,product,{...reset,status:'needs_review'},'recheck');
     return json(res,out.busy?{artwork:view({...artwork,status:'checking'}),retryAfter:5}:out);
    }
    if(!['uploading','checking'].includes(artwork.status))return json(res,{artwork:view(artwork),productStatus:approvalStatus(product,await currentArt())});
    const out=await runCheck(db,ctx,product,artwork,'check');
    return json(res,out.busy?{artwork:view({...artwork,status:'checking'}),retryAfter:5}:out);
   }
   const artworks=await currentArt();
   if(approvalStatus(product,artworks)!=='artwork_approved')throw merchError('All selected artwork needs approval first.',409);
   if(body.action==='mockup'){
    if(product.mockups?.length)return json(res,{status:'completed',mockups:await signedMockups(db,product)});
    const task=product.mockup_task;
    if(task&&Date.now()-task.createdAt<24*3600000&&task.revision===product.revision){
     if(Date.now()-task.createdAt<10000)return json(res,{status:'pending',retryAfter:10});
     const results=[];
     for(const t of task.tasks){
      const r=await supplier('/mockup-generator/task?task_key='+encodeURIComponent(t.key));
      if(r.status==='failed'){await result(db.from('tb_merch_products').update({mockup_task:null}).eq('id',product.id));throw merchError('We could not create this preview. Please try again.',503);}
      if(r.status!=='completed')return json(res,{status:'pending',retryAfter:10});
      results.push(...(r.mockups||[]).map(m=>({...m,colour:t.colours?.[m.variant_ids?.[0]]||null})));
     }
     // Printful's preview links expire, so the pictures are copied into our own storage.
     const kept=[];
     for(const m of results.slice(0,8)){
      const jpg=await sharp(await download(m.mockup_url),{limitInputPixels:40000000}).resize({width:1400,height:1400,fit:'inside',withoutEnlargement:true}).jpeg({quality:86}).toBuffer();
      const path='mockups/'+product.id+'/'+product.revision+'/'+kept.length+'.jpg';
      const stored=await db.storage.from(MERCH_BUCKET).upload(path,jpg,{contentType:'image/jpeg',upsert:true});if(stored.error)throw stored.error;
      kept.push({placement:PLACEMENT_NAME(m.placement),colour:m.colour,path,variantIds:m.variant_ids||[]});
     }
     if(!kept.length)throw merchError('Product previews are not available yet. Please try again.',503);
     const saved={...product,mockups:kept};
     await result(db.from('tb_merch_products').update({mockups:kept,mockup_task:null}).eq('id',product.id).eq('revision',product.revision));
     return json(res,{status:'completed',mockups:await signedMockups(db,saved)});
    }
    const busy=await result(db.from('tb_merch_products').select('id').eq('organiser_profile_id',org.id).gt('mockup_requested_at',iso(-3600000)).limit(7));
    if(busy.length>=6)throw merchError('You have asked for a lot of previews this hour. Please try again a little later.',429);
    // Sizes with different print areas get their own preview task, so every size is covered.
    const groups=new Map();
    for(const v of product.print_profile){const key=product.placements.map(s=>areaKey(v.areas[s])).join('|');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(v);}
    if(groups.size>3)throw merchError('These sizes need too many different previews. Choose fewer sizes for this product.',409);
    const tasks=[];
    for(const variants of groups.values()){
     // One preview per colour is enough to show the design; every size in the group shares the file.
     const perColour=[...new Map(variants.map(v=>[v.color,v])).values()].slice(0,4);
     const files=(await variantFiles(db,product,artworks,perColour[0].id)).map(f=>{const a=perColour[0].areas[f.placement];return {placement:f.placement,image_url:f.url,position:{area_width:a.width,area_height:a.height,width:a.width,height:a.height,top:0,left:0}};});
     const made=await supplier('/mockup-generator/create-task/'+product.product_id,{method:'POST',body:{variant_ids:perColour.map(v=>v.id),format:'jpg',files}});
     if(!made.task_key)throw merchError('Preview generation did not start. Please retry.',503);
     tasks.push({key:made.task_key,colours:Object.fromEntries(perColour.map(v=>[v.id,v.color]))});
    }
    await result(db.from('tb_merch_products').update({mockup_task:{tasks,createdAt:Date.now(),revision:product.revision},mockup_requested_at:iso()}).eq('id',product.id).eq('revision',product.revision));
    return json(res,{status:'pending',retryAfter:10});
   }
   if(body.action==='costs'){
    // Real Printful costs for one item delivered in the organiser's own country, per price band.
    const cfg=settings(currency,org.country_code,env),live=await loadProduct(product.product_id);
    const bands=new Map();
    for(const v of product.print_profile){const price=live.variants.find(x=>x.id===v.id)?.basePrice||'';if(!bands.has(price))bands.set(price,[]);bands.get(price).push(v);}
    if(bands.size>6)throw merchError('These sizes have too many different costs to show at once. Choose fewer sizes.',409);
    const groups=[];
    for(const variants of bands.values()){
     const files=await variantFiles(db,product,artworks,variants[0].id);
     const estimate=await supplier('/orders/estimate-costs',{method:'POST',body:{recipient:{country_code:org.country_code},items:[{variant_id:variants[0].id,quantity:1,files:files.map(f=>({type:f.type,url:f.url}))}]}});
     const costs=supplierCosts(estimate.costs);
     const fx=costs.currency===currency?null:await loadFx(iso().slice(0,10));
     const q=buildQuote({lines:[{unitCents:product.price_cents,quantity:1}],currency,supplier:costs,fx,vatBps:cfg.vatBps,cardFee:cfg.cardFee});
     groups.push({sizes:[...new Set(variants.map(v=>v.size))],variantIds:variants.map(v=>v.id),priceCents:q.retailCents,deliveryPaidByBuyerCents:q.shippingCents,vatCents:q.outputTaxCents,vatPercent:q.vatBps/100,productionAndDeliveryCents:q.supplierTotalCents,cardFeeCents:q.paymentFeeCents,profitCents:q.organiserProfitCents,fx:q.fx});
    }
    const cost_check={priceCents:product.price_cents,revision:product.revision,country:org.country_code,checkedAt:iso(),groups};
    await result(db.from('tb_merch_products').update({cost_check}).eq('id',product.id).eq('version',product.version));
    return json(res,{costs:cost_check});
   }
   if(body.action==='sell'){
    if(body.on!==true){await result(db.from('tb_merch_products').update({sale_state:product.sale_state==='paused'?'paused':'off'}).eq('id',product.id));return json(res,{saleState:product.sale_state==='paused'?'paused':'off'});}
    if(!merchSalesEnabled(env)||!paymentsOn())throw merchError('Merch sales are not open yet. Your product is saved and ready.',503);
    if(product.sale_state==='paused')throw merchError('Our team has paused this product. Contact bookings@theticketbunker.com.',409);
    if(org.status!=='approved'||!org.tax_review_complete||!org.stripe_capabilities_ready)throw merchError('Finish validating your organiser account before selling merch.',403);
    const paid=await result(db.from('tb_merch_entitlements').select('id').eq('organiser_profile_id',org.id).eq('event_id',product.event_id).eq('status','paid').maybeSingle());
    if(!paid)throw merchError('Pay the merch service fee for this event first.',409);
    if(!product.mockups?.length)throw merchError('Create the product preview first, so buyers can see it.',409);
    const c=product.cost_check;
    if(!c||c.priceCents!==product.price_cents||c.revision!==product.revision||Date.parse(c.checkedAt)<Date.now()-7*86400000)throw merchError('Check your costs and profit first.',409);
    if(c.groups.some(g=>g.profitCents<0))throw merchError('At this price some sizes would lose money. Raise the price or remove those sizes.',409);
    await result(db.from('tb_merch_products').update({sale_state:'on'}).eq('id',product.id).eq('version',product.version));
    return json(res,{saleState:'on'});
   }
   return json(res,{error:'This action is unavailable.'},409);
  }catch(error){
   if(!error.merch)console.error('Organiser merch failed',{code:error.code,message:error.message});
   return json(res,{error:error.merch?error.message:'Merch could not be saved or checked. Please retry.',...(error.merch&&error.quote?{quote:error.quote}:{})},error.merch?error.status:503);
  }
 };
}
const PLACEMENT_NAME=p=>p==='back'?'back':'front';
export default createMerchHandler();
