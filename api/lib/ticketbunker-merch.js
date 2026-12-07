import {createHash} from 'node:crypto';

export const MERCH_FEES = Object.freeze({eur:4900,gbp:3900});
export const MERCH_BUCKET = 'ticket-bunker-merch';
export const MAX_ARTWORK_BYTES = 25 * 1024 * 1024;
export const PLACEMENTS = Object.freeze(['front','back']);
export const fingerprint = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function merchError(message,status=400){return Object.assign(Error(message),{status});}
export function approvedProductIds(env=process.env){
 return String(env.TB_MERCH_PRODUCT_IDS||'').split(',').filter(Boolean).map(Number).filter(x=>Number.isSafeInteger(x)&&x>0).slice(0,12);
}
export async function printful(path,{method='GET',body,fetcher=fetch,env=process.env}={}){
 if(!env.TB_MERCH_PRINTFUL_TOKEN||!env.TB_MERCH_PRINTFUL_STORE_ID)throw merchError('Merch fulfilment is being configured. Your drafts are safe.',503);
 const response=await fetcher('https://api.printful.com'+path,{method,headers:{authorization:'Bearer '+env.TB_MERCH_PRINTFUL_TOKEN,'X-PF-Store-Id':env.TB_MERCH_PRINTFUL_STORE_ID,'content-type':'application/json'},body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw merchError(response.status===429?'Product checks are busy. Please retry shortly.':'Printful is temporarily unavailable. Please try again.',503);
 const data=await response.json();if(data.code!==200||!data.result)throw merchError('Printful returned an incomplete response.',503);
 return data.result;
}
export function catalogueProduct(catalogue,templates){
 const files=new Map((templates.printfiles||[]).map(x=>[x.printfile_id,x]));
 const mapping=new Map((templates.variant_printfiles||[]).map(x=>[x.variant_id,x.placements]));
 const variants=(catalogue.variants||[]).filter(v=>v.in_stock===true).flatMap(v=>{
  const areas={};for(const side of PLACEMENTS){const file=files.get(mapping.get(v.id)?.[side]);if(file&&file.fill_mode==='fit'&&file.width>0&&file.height>0&&file.dpi>=150)areas[side]={width:file.width,height:file.height,dpi:file.dpi,printfileId:file.printfile_id};}
  if(!Object.keys(areas).length)return [];
  return [{id:v.id,color:v.color,colorCode:/^#[a-f\d]{6}$/i.test(v.color_code)?v.color_code:'#888888',size:v.size,areas}];
 });
 return {id:catalogue.product.id,title:catalogue.product.title,image:catalogue.product.image,variants};
}
export async function loadMerchProduct(id,call=printful){
 if(!approvedProductIds().includes(Number(id)))throw merchError('Choose an available merch product.');
 const [catalogue,templates]=await Promise.all([call('/products/'+Number(id)),call('/mockup-generator/printfiles/'+Number(id)+'?technique=DTG')]);
 return catalogueProduct(catalogue,templates);
}
export function validateDesign(input,product){
 const title=String(input.title||'').trim();
 if(title.length<3||title.length>120)throw merchError('Give your product a name of 3–120 characters.');
 if(!Number.isSafeInteger(input.priceCents)||input.priceCents<100||input.priceCents>100000)throw merchError('Enter a selling price between 1 and 1,000.');
 if(!Array.isArray(input.variantIds)||!input.variantIds.length||input.variantIds.length>100)throw merchError('Choose at least one size and colour.');
 const ids=[...new Set(input.variantIds)];
 const variants=ids.map(id=>product.variants.find(v=>v.id===id));
 if(variants.some(v=>!v))throw merchError('A selected size or colour is unavailable. Refresh the product options.');
 if(!Array.isArray(input.placements)||!input.placements.length||input.placements.length>2||input.placements.some(p=>!PLACEMENTS.includes(p))||new Set(input.placements).size!==input.placements.length)throw merchError('Choose front, back, or both.');
 if(variants.some(v=>input.placements.some(p=>!v.areas[p])))throw merchError('A selected size or colour does not support your print sides.');
 return {title,price_cents:input.priceCents,variant_ids:ids,placements:input.placements,print_profile:variants.map(v=>({id:v.id,color:v.color,areas:Object.fromEntries(input.placements.map(p=>[p,v.areas[p]]))}))};
}
// The same centred fit is used for preflight, previews and supplier files.
export function fitArtwork(width,height,area){
 if(![width,height,area?.width,area?.height,area?.dpi].every(x=>Number.isFinite(x)&&x>0))throw merchError('Print dimensions are unavailable.');
 const scale=Math.min(area.width/width,area.height/height),w=Math.round(width*scale),h=Math.round(height*scale);
 return {position:{area_width:area.width,area_height:area.height,width:w,height:h,left:Math.floor((area.width-w)/2),top:Math.floor((area.height-h)/2)},effectiveDpi:Math.floor(area.dpi/scale),minimumDpi:Math.max(150,area.dpi)};
}
export function preflightArtwork({width,height,format,pages=1,hasVisiblePixels=true},profiles,side){
 const checks=[];
 if(!['png','jpeg'].includes(format)||pages!==1)checks.push('Use a single PNG or JPEG image.');
 if(!hasVisiblePixels)checks.push('This artwork is empty or fully transparent.');
 const fits=profiles.map(v=>({variantId:v.id,...fitArtwork(width,height,v.areas[side])}));
 if(fits.some(x=>x.effectiveDpi<x.minimumDpi))checks.push('The artwork is too small at the selected print size. Upload a higher resolution original.');
 return {status:checks.length?'rejected':'technical_pass',checks,fits};
}
export function parseVisualReview(text){
 try{
  const value=JSON.parse(text);
  if(!['pass','review','reject'].includes(value.decision)||typeof value.reason!=='string'||value.reason.length>600)throw Error();
  return {decision:value.decision,reason:value.reason};
 }catch{return {decision:'review',reason:'The visual check could not reach a reliable result. A person needs to review this design.'};}
}
export function approvalStatus(product,artworks){
 const current=artworks.filter(a=>a.revision===product.revision);
 if(!product.rights_confirmed_at)return 'review';
 if(product.placements.some(side=>!current.some(a=>a.placement===side&&a.status==='approved')))return 'review';
 return 'artwork_approved';
}
export function earningsBreakdown({retailCents,shippingCollectedCents,outputTaxCents,supplierTotalCents,paymentFeeCents}){
 const values=[retailCents,shippingCollectedCents,outputTaxCents,supplierTotalCents,paymentFeeCents];
 if(values.some(v=>!Number.isSafeInteger(v)||v<0))throw merchError('A complete cost and tax quote is required.');
 return {organiserProfitCents:retailCents+shippingCollectedCents-outputTaxCents-supplierTotalCents-paymentFeeCents,platformPercentage:0,flatEventFee:MERCH_FEES};
}
