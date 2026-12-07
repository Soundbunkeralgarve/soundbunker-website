import {randomUUID} from 'node:crypto';
import {requireUser} from './lib/supabase-auth.js';
import {json,parseJson} from './lib/http.js';
import {MERCH_FEES,MERCH_BUCKET,MAX_ARTWORK_BYTES,approvedProductIds,loadMerchProduct,validateDesign,approvalStatus,printful,merchError} from './lib/ticketbunker-merch.js';
import {reviewArtwork} from './lib/ticketbunker-merch-review.js';

const uuid=x=>/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(String(x||''));
const result=async query=>{const r=await query;if(r.error)throw r.error;return r.data;};
export function createMerchHandler({authenticate=requireUser,loadProduct=loadMerchProduct,review=reviewArtwork,supplier=printful}={}){
 return async function handler(req,res){
  if(!['GET','POST'].includes(req.method))return json(res,{error:'Method not allowed'},405);
  const ctx=await authenticate(req,{loadProfile:false});
  if(ctx.error)return json(res,{error:ctx.error},ctx.status);
  if(!ctx.user.email_confirmed_at)return json(res,{error:'Confirm your email first.'},403);
  try{
   const db=ctx.admin;
   const org=await result(db.from('sb_event_organisers').select('id,status,country_code').eq('owner_user_id',ctx.user.id).maybeSingle());
   if(!org||org.status==='suspended')throw merchError('An active organiser account is required.',403);
   const currency=org.country_code==='GB'?'gbp':org.country_code==='PT'?'eur':null;
   if(!currency)throw merchError('Merch is currently available to UK and Portugal organiser accounts.',409);
   if(req.method==='GET'){
    const [events,products]=await Promise.all([
     result(db.from('sb_events').select('id,title,status').eq('organiser_profile_id',org.id).eq('internal_free_test',false).eq('public_beta_test',false).in('status',['draft','published']).order('starts_at',{ascending:false}).limit(200)),
     result(db.from('tb_merch_products').select('id,event_id,title,product_id,currency,price_cents,variant_ids,placements,revision,status,rights_confirmed_at').eq('organiser_profile_id',org.id).neq('status','archived').order('created_at',{ascending:false}).limit(100))
    ]);
    const productsReady=approvedProductIds();
    return json(res,{events,products,currency,feeCents:MERCH_FEES[currency],feeBasis:'per_event',platformPercentage:0,checkoutEnabled:false,catalogueIds:productsReady});
   }
   if(Number(req.headers['content-length']||0)>100000)throw merchError('Request too large.',413);
   const body=await parseJson(req);
   if(body.action==='catalogue')return json(res,{product:await loadProduct(body.productId)});
   if(body.action==='save'){
    if(!uuid(body.eventId))throw merchError('Choose an event.');
    const event=await result(db.from('sb_events').select('id,status,internal_free_test,public_beta_test').eq('id',body.eventId).eq('organiser_profile_id',org.id).maybeSingle());
    if(!event||!['draft','published'].includes(event.status)||event.internal_free_test||event.public_beta_test)throw merchError('Choose your own active event.',403);
    const checked=validateDesign(body,await loadProduct(body.productId));
    if(body.rightsConfirmed!==true)throw merchError('Confirm you own this artwork or have permission to sell it.');
    const fields={...checked,event_id:event.id,product_id:Number(body.productId),currency,rights_confirmed_at:new Date().toISOString(),status:'draft',mockup_task:null,updated_at:new Date().toISOString()};
    let product;
    if(body.id){
     if(!uuid(body.id)||!Number.isSafeInteger(body.revision)||body.revision<1)throw merchError('Refresh your draft before saving.');
     product=await result(db.from('tb_merch_products').update({...fields,revision:body.revision+1}).eq('id',body.id).eq('organiser_profile_id',org.id).eq('revision',body.revision).neq('status','archived').select('*').maybeSingle());
     if(!product)throw merchError('This draft changed in another window. Refresh before editing.',409);
    }else{
     product=await result(db.from('tb_merch_products').insert({...fields,organiser_profile_id:org.id}).select('*').single());
    }
    return json(res,{product});
   }
   if(!uuid(body.id))throw merchError('Save your product first.');
   const product=await result(db.from('tb_merch_products').select('*').eq('id',body.id).eq('organiser_profile_id',org.id).neq('status','archived').maybeSingle());
   if(!product)throw merchError('Product not found.',404);
   if(body.action==='details'){
    const artworks=await result(db.from('tb_merch_artworks').select('id,placement,status,evidence,revision').eq('product_id',product.id).eq('revision',product.revision));
    return json(res,{product,artworks});
   }
   if(body.action==='mockup'){
    const artworks=await result(db.from('tb_merch_artworks').select('*').eq('product_id',product.id).eq('revision',product.revision));
    if(approvalStatus(product,artworks)!=='artwork_approved')throw merchError('All selected artwork needs approval before a product preview can be generated.',409);
    if(product.mockup_task&&Date.now()-product.mockup_task.createdAt<24*3600000){
     if(Date.now()-product.mockup_task.createdAt<10000)return json(res,{status:'pending',retryAfter:10});
     const task=await supplier('/mockup-generator/task?task_key='+encodeURIComponent(product.mockup_task.key));
     if(task.status==='failed')throw merchError('Printful could not create this preview. Save your product again to retry.',503);
     return json(res,{status:task.status,mockups:(task.mockups||[]).flatMap(m=>{
      try{const u=new URL(m.mockup_url);return u.protocol==='https:'&&u.hostname.endsWith('.printful.com')?[{placement:m.placement,url:u.href,variantIds:m.variant_ids}]:[];}catch{return [];}
     }),retryAfter:10,temporary:true});
    }
    const first=product.print_profile[0],compatible=product.print_profile.filter(v=>JSON.stringify(v.areas)===JSON.stringify(first.areas));
    const files=[];
    for(const side of product.placements){
     const art=artworks.find(a=>a.placement===side&&a.status==='approved');
     const signed=await db.storage.from(MERCH_BUCKET).createSignedUrl(art.print_path,3600);
     if(signed.error)throw signed.error;
     const fit=art.evidence.technical.fits.find(x=>x.variantId===first.id);
     files.push({placement:side,image_url:signed.data.signedUrl,position:fit.position});
    }
    const task=await supplier('/mockup-generator/create-task/'+product.product_id,{method:'POST',body:{variant_ids:compatible.map(v=>v.id),format:'jpg',files}});
    if(!task.task_key)throw merchError('Preview generation did not start. Please retry.',503);
    await result(db.from('tb_merch_products').update({mockup_task:{key:task.task_key,createdAt:Date.now()}}).eq('id',product.id).eq('revision',product.revision));
    return json(res,{status:'pending',retryAfter:10});
   }
   if(body.action==='upload'){
    if(!product.placements.includes(body.placement)||!['image/png','image/jpeg'].includes(body.contentType)||!Number.isSafeInteger(body.fileSize)||body.fileSize<100||body.fileSize>MAX_ARTWORK_BYTES)throw merchError('Choose a PNG or JPEG under 25 MB for the selected print side.');
    // At most one immutable upload per side/revision. Save again to replace artwork.
    const id=randomUUID(),path=ctx.user.id+'/'+product.id+'/'+id+'/original';
    const artwork=await result(db.from('tb_merch_artworks').insert({id,product_id:product.id,revision:product.revision,placement:body.placement,object_path:path}).select('id').single());
    const upload=await db.storage.from(MERCH_BUCKET).createSignedUploadUrl(path,{upsert:false});
    if(upload.error){await db.from('tb_merch_artworks').delete().eq('id',artwork.id);throw upload.error;}
    return json(res,{artworkId:artwork.id,path,token:upload.data.token,bucket:MERCH_BUCKET});
   }
   if(body.action==='check'){
    if(!uuid(body.artworkId))throw merchError('Choose the artwork to check.');
    const artwork=await result(db.from('tb_merch_artworks').select('*').eq('id',body.artworkId).eq('product_id',product.id).eq('revision',product.revision).maybeSingle());
    if(!artwork)throw merchError('This artwork belongs to an older draft. Save and upload it again.',409);
    if(!['uploading','checking'].includes(artwork.status))return json(res,{artwork:{id:artwork.id,status:artwork.status,evidence:artwork.evidence}});
    // Compare current supplier template before checking previously saved dimensions.
    const live=await loadProduct(product.product_id);
    const fresh=validateDesign({title:product.title,priceCents:product.price_cents,variantIds:product.variant_ids,placements:product.placements},live);
    if(JSON.stringify(fresh.print_profile)!==JSON.stringify(product.print_profile))throw merchError('Product options changed at Printful. Save this product again before checking.',409);
    const downloaded=await db.storage.from(MERCH_BUCKET).download(artwork.object_path);
    if(downloaded.error)throw merchError('Upload has not completed. Retry the artwork check.',409);
    const checked=await review(Buffer.from(await downloaded.data.arrayBuffer()),product,artwork.placement);
    const printPath=artwork.object_path.replace(/original$/,'print.png');
    const stored=await db.storage.from(MERCH_BUCKET).upload(printPath,checked.normalized,{contentType:'image/png',upsert:false});
    // A concurrent check can have stored identical immutable output already.
    if(stored.error&&!/already exists|duplicate/i.test(stored.error.message||''))throw stored.error;
    const evidence={technical:checked.technical,visual:checked.visual,checkedAt:new Date().toISOString()};
    await result(db.from('tb_merch_artworks').update({status:checked.status,evidence,print_path:printPath,content_hash:checked.hash}).eq('id',artwork.id));
    const artworks=await result(db.from('tb_merch_artworks').select('id,placement,status,revision,evidence').eq('product_id',product.id).eq('revision',product.revision));
    const status=approvalStatus(product,artworks);
    await result(db.from('tb_merch_products').update({status:status==='artwork_approved'?'artwork_approved':'draft'}).eq('id',product.id).eq('revision',product.revision));
    return json(res,{artwork:{id:artwork.id,status:checked.status,evidence},productStatus:status});
   }
   return json(res,{error:'This action is unavailable. Product sales are not enabled yet.'},409);
  }catch(error){
   if(!error.status)console.error('Organiser merch failed',{code:error.code,message:error.message});
   return json(res,{error:error.status?error.message:error.code==='23505'?'Artwork already exists for this draft. Save again to replace it.':'Merch could not be saved or checked. Please retry.'},error.status||503);
  }
 };
}
export default createMerchHandler();
