import {createHash} from 'node:crypto';

export const MERCH_FEES = Object.freeze({eur:4900,gbp:3900});
export const FEE_POLICY = '2026-12-07-per-event';
export const REVIEW_POLICY = '2026-12-08.1';
export const TICKET_BUNKER_STORE_ID = 19200103;
export const MERCH_BUCKET = 'ticket-bunker-merch';
export const MAX_ARTWORK_BYTES = 25 * 1024 * 1024;
export const PLACEMENTS = Object.freeze(['front','back']);
export const fingerprint = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
// `merch` marks a message written for the organiser or buyer. Storage and database errors
// also carry a `status`, so that alone must never decide what is shown.
export function merchError(message,status=400,extra={}){return Object.assign(Error(message),{status,merch:true,...extra});}
// The range is deliberately small and the same for every organiser: one T-shirt, one hoodie,
// one cap. TB_MERCH_RANGE names the Printful product behind each ("tee:71,hoodie:146,cap:206")
// and is only filled in once each blank has been checked with Printful.
export const RANGE_LABELS=Object.freeze({tee:'T-shirt',hoodie:'Hoodie',cap:'Cap'});
export function merchRange(env=process.env){
 const out=[];
 for(const part of String(env.TB_MERCH_RANGE||'').split(',')){
  const m=/^(tee|hoodie|cap):(\d{1,7})$/.exec(part.trim());
  if(m&&Number(m[2])>0&&!out.some(x=>x.type===m[1]||x.id===Number(m[2])))out.push({type:m[1],id:Number(m[2]),label:RANGE_LABELS[m[1]]});
 }
 return out;
}
export function approvedProductIds(env=process.env){
 const listed=String(env.TB_MERCH_PRODUCT_IDS||'').split(',').filter(Boolean).map(Number).filter(x=>Number.isSafeInteger(x)&&x>0);
 return [...new Set([...merchRange(env).map(x=>x.id),...listed])].slice(0,12);
}
// Fee collection and customer sales each need their own switch, on top of live payments.
export const merchFeeEnabled=(env=process.env)=>env.TB_MERCH_FEE_ENABLED==='true';
export const merchSalesEnabled=(env=process.env)=>merchFeeEnabled(env)&&env.TB_MERCH_SALES_ENABLED==='true';

/* ---------- Printful ---------- */
const storeChecks=new Map();
function credentials(env){
 // Owner decision 8 Dec 2026: Ticket Bunker is a separate shop inside the same SoundBunker
 // Printful account. With TB_MERCH_SHARE_ACCOUNT_TOKEN=true the account's existing token is
 // used, but every call is still addressed to the Ticket Bunker store and nothing is written
 // until Printful confirms that token can reach it. A token limited to another shop fails that check.
 const shared=env.TB_MERCH_SHARE_ACCOUNT_TOKEN==='true',own=env.TB_MERCH_PRINTFUL_TOKEN;
 const token=own||(shared?env.PRINTFUL_TOKEN:''),store=env.TB_MERCH_PRINTFUL_STORE_ID;
 if(!token||String(store)!==String(TICKET_BUNKER_STORE_ID)||(!shared&&token===env.PRINTFUL_TOKEN))throw merchError('Merch fulfilment is being configured. Your drafts are safe.',503);
 return {token,store:String(store)};
}
async function call(path,{method='GET',body,fetcher=fetch,env=process.env}={}){
 const {token,store}=credentials(env);
 let response;
 try{response=await fetcher('https://api.printful.com'+path,{method,headers:{authorization:'Bearer '+token,'X-PF-Store-Id':store,'content-type':'application/json'},body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(20000)});}
 // No answer: for a write we cannot know whether Printful acted on it.
 catch{throw merchError('Our print service did not answer in time. Please try again.',503,{uncertain:method!=='GET'});}
 if(!response.ok)throw merchError(response.status===429?'Product checks are busy. Please retry shortly.':'Our print service is temporarily unavailable. Please try again.',503,{supplierStatus:response.status,uncertain:method!=='GET'&&response.status>=500});
 const data=await response.json().catch(()=>null);
 if(!data||data.code!==200||!data.result)throw merchError('Our print service gave an incomplete answer. Please try again.',503,{uncertain:method!=='GET'});
 return data.result;
}
// Proves the token really belongs to the Ticket Bunker store before anything is written.
export async function verifyStore({fetcher=fetch,env=process.env,now=Date.now()}={}){
 const {token}=credentials(env),key=fingerprint(token);
 if(storeChecks.get(key)>now)return true;
 const store=await call('/stores/'+TICKET_BUNKER_STORE_ID,{fetcher,env});
 if(Number(store.id)!==TICKET_BUNKER_STORE_ID)throw merchError('Merch fulfilment is being configured. Your drafts are safe.',503);
 storeChecks.set(key,now+600000);return true;
}
export const forgetStoreChecks=()=>storeChecks.clear();
export async function printful(path,options={}){
 if((options.method||'GET')!=='GET')await verifyStore(options);
 return call(path,options);
}

/* ---------- Catalogue and design ---------- */
// Hoodie hoods cover the top of a back print, and Printful does not keep a requested
// position reliably. A product listed here ("146:4.5" = product 146, art starts 4.5 inches
// below the top of the back print area) gets its artwork placed lower on our own print file.
export function lowerBackInches(productId,env=process.env){
 for(const part of String(env.TB_MERCH_LOWER_BACK||'').split(',')){
  const m=/^(\d+):(\d(?:\.\d)?)$/.exec(part.trim());if(m&&Number(m[1])===Number(productId)&&Number(m[2])>=1&&Number(m[2])<=6)return Number(m[2]);
 }
 return 0;
}
// Products in the standard range offer the same short list of colours and sizes to every
// organiser. TB_MERCH_COLOURS / TB_MERCH_SIZES (comma-separated) replace the lists.
export const STANDARD_COLOURS=Object.freeze(['Black','White','Navy','Athletic Heather','Sport Grey']);
export const STANDARD_SIZES=Object.freeze(['S','M','L','XL','2XL']);
const listed=(value,fallback)=>{const v=String(value||'').split(',').map(x=>x.trim()).filter(Boolean).slice(0,12);return v.length?v:fallback;};
export function catalogueProduct(catalogue,templates,env=process.env){
 const standard=merchRange(env).some(r=>r.id===Number(catalogue.product.id));
 const colours=listed(env.TB_MERCH_COLOURS,STANDARD_COLOURS),sizes=listed(env.TB_MERCH_SIZES,STANDARD_SIZES);
 const files=new Map((templates.printfiles||[]).map(x=>[x.printfile_id,x]));
 const mapping=new Map((templates.variant_printfiles||[]).map(x=>[x.variant_id,x.placements]));
 const lower=lowerBackInches(catalogue.product.id,env);
 const variants=(catalogue.variants||[]).filter(v=>v.in_stock===true&&(!standard||(colours.includes(v.color)&&sizes.includes(v.size)))).sort((a,b)=>standard?colours.indexOf(a.color)-colours.indexOf(b.color)||sizes.indexOf(a.size)-sizes.indexOf(b.size):0).flatMap(v=>{
  const areas={};for(const side of PLACEMENTS){const file=files.get(mapping.get(v.id)?.[side]);if(file&&file.fill_mode==='fit'&&file.width>0&&file.height>0&&file.dpi>=150){
   areas[side]={width:file.width,height:file.height,dpi:file.dpi,printfileId:file.printfile_id};
   const inset=side==='back'?Math.round(lower*file.dpi):0;if(inset>0&&inset<file.height*.6)areas[side].topInset=inset;
  }}
  if(!Object.keys(areas).length)return [];
  // Printful reports stock per fulfilment region. It is kept as evidence, but whether an item
  // can reach a buyer is decided by a live delivery quote for that buyer's address.
  const stockRegions=(Array.isArray(v.availability_status)?v.availability_status:[]).filter(s=>s?.status==='in_stock'&&typeof s.region==='string').map(s=>s.region).slice(0,20);
  return [{id:v.id,color:v.color,colorCode:/^#[a-f\d]{6}$/i.test(v.color_code)?v.color_code:'#888888',size:v.size,basePrice:typeof v.price==='string'?v.price:null,stockRegions,areas}];
 });
 // Organisers and buyers are never shown who prints the goods, so the supplier's own
 // picture link and product wording stay on the server.
 return {id:catalogue.product.id,title:String(catalogue.product.type_name||catalogue.product.title||'').replace(/printful/ig,'').trim(),variants};
}
export async function loadMerchProduct(id,call=printful){
 if(!approvedProductIds().includes(Number(id)))throw merchError('Choose an available merch product.');
 const [catalogue,templates]=await Promise.all([call('/products/'+Number(id)),call('/mockup-generator/printfiles/'+Number(id)+'?technique=DTG')]);
 return catalogueProduct(catalogue,templates);
}
// Sexual-services adverts in a partner feed got the Android app suspended. Anything an
// organiser names is checked the same way before it can be saved.
const ADULT=/\b(?:escorts?|call ?girls?|erotic\w*|erotique\w*|erotik\w*|sexo|fetish\w*|kink\w*|bdsm|striptease|strip ?clubs?|strippers?|lap ?danc\w*|onlyfans|brothel\w*|porn\w*|xxx|sex ?(?:work\w*|services?|party|parties|shows?)|hook ?ups?|nude|naked|massage girls?|happy ending)\b/i;
export function merchTextIssue(text){
 const plain=String(text||'').normalize('NFD').replace(/[̀-ͯ]/g,'');
 if(ADULT.test(plain))return 'Product names cannot include adult or sexual-services wording.';
 if(/(?:\+?\d[ -]?){10,}/.test(plain))return 'Product names cannot include phone numbers.';
 if(/https?:\/\/|www\./i.test(plain))return 'Product names cannot include web links.';
 return '';
}
export function validateDesign(input,product){
 const title=String(input.title||'').trim();
 if(title.length<3||title.length>120)throw merchError('Give your product a name of 3–120 characters.');
 const issue=merchTextIssue(title);if(issue)throw merchError(issue);
 if(!Number.isSafeInteger(input.priceCents)||input.priceCents<100||input.priceCents>100000)throw merchError('Enter a selling price between 1 and 1,000.');
 if(!Array.isArray(input.variantIds)||!input.variantIds.length||input.variantIds.length>100)throw merchError('Choose at least one size and colour.');
 const ids=[...new Set(input.variantIds)];
 const variants=ids.map(id=>product.variants.find(v=>v.id===id));
 if(variants.some(v=>!v))throw merchError('A selected size or colour is unavailable. Refresh the product options.');
 if(!Array.isArray(input.placements)||!input.placements.length||input.placements.length>2||input.placements.some(p=>!PLACEMENTS.includes(p))||new Set(input.placements).size!==input.placements.length)throw merchError('Choose front, back, or both.');
 if(variants.some(v=>input.placements.some(p=>!v.areas[p])))throw merchError('A selected size or colour does not support your print sides.');
 const placements=PLACEMENTS.filter(p=>input.placements.includes(p));
 return {title,price_cents:input.priceCents,variant_ids:ids,placements,print_profile:variants.map(v=>({id:v.id,color:v.color,colorCode:v.colorCode,size:v.size,areas:Object.fromEntries(placements.map(p=>[p,v.areas[p]]))}))};
}
// Every statement must be ticked separately and a name typed, each time a design is saved.
// The wording version is stored with the answer so we can show exactly what was agreed.
export const RIGHTS_VERSION='2026-12-08.1';
export const RIGHTS_STATEMENTS=Object.freeze({
 owner:'I made this artwork myself, or I have written permission from whoever did to print and sell it.',
 thirdParty:'It does not use anyone else\'s logo, brand, band or artist name, character, photo or artwork without their written permission.',
 people:'Anyone who can be recognised in it has agreed to appear on merchandise that is sold.',
 liable:'I understand Ticket Bunker can remove this product and refund buyers if someone complains about it, and that I am responsible for any claim about the artwork.'
});
export function confirmRights(input,userId,now=new Date()){
 const name=String(input?.name||'').replace(/\s+/g,' ').trim();
 if(!input||Object.keys(RIGHTS_STATEMENTS).some(k=>input[k]!==true))throw merchError('Tick every artwork rights statement to continue.');
 if(name.length<4||name.length>120||!/\s/.test(name)||merchTextIssue(name))throw merchError('Type your full name to confirm the artwork rights.');
 return {version:RIGHTS_VERSION,statements:Object.keys(RIGHTS_STATEMENTS),name,userId,confirmedAt:now.toISOString()};
}
// What the artwork approval is tied to. A new name or price does not change it.
export function designFingerprint(d){
 return fingerprint({product:Number(d.product_id),variants:[...d.variant_ids].sort((a,b)=>a-b),placements:[...d.placements].sort(),profile:[...d.print_profile].sort((a,b)=>a.id-b.id).map(v=>[v.id,PLACEMENTS.map(p=>{const a=v.areas[p];return a?[a.width,a.height,a.dpi,a.topInset||0]:null;})])});
}
// One print file per distinct print area, so every size uses a file made for it.
export const areaKey=area=>area.width+'x'+area.height+(area.topInset?'-'+area.topInset:'');
export function printAreas(profiles,side){
 const seen=new Map();for(const v of profiles){const a=v.areas[side];if(a&&!seen.has(areaKey(a)))seen.set(areaKey(a),a);}
 return [...seen.entries()].map(([key,area])=>({key,area}));
}
// The same fit is used for the resolution check, the print file, the preview and the order.
// Centred by default; with a top inset the art starts at the inset and shrinks to fit below it.
export function fitArtwork(width,height,area){
 if(![width,height,area?.width,area?.height,area?.dpi].every(x=>Number.isFinite(x)&&x>0))throw merchError('Print dimensions are unavailable.');
 const inset=area.topInset||0,room=area.height-inset;
 const scale=Math.min(area.width/width,room/height),w=Math.round(width*scale),h=Math.round(height*scale);
 return {position:{area_width:area.width,area_height:area.height,width:w,height:h,left:Math.floor((area.width-w)/2),top:inset?inset:Math.floor((area.height-h)/2)},effectiveDpi:Math.floor(area.dpi/scale),minimumDpi:Math.max(150,area.dpi)};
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

/* ---------- Money ----------
 Every amount is a whole number of minor units (cents or pence); nothing is stored or added
 as a decimal. Rounding policy:
  - Supplier amounts arrive as decimal text and are read digit by digit, never as floats.
  - Estimates round against the organiser: supplier costs, currency conversion and the card
    fee estimate round up, so a quoted profit is never higher than the arithmetic allows.
  - VAT inside a tax-inclusive price rounds half up to the nearest minor unit.
  - The ledger records what was actually charged and billed, not the estimate. */
export function toCents(value){
 const m=/^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(String(value??'').trim());
 if(!m)throw merchError('A complete cost and tax quote is required.',503);
 return Number(m[1])*100+Number((m[2]||'').padEnd(2,'0'));
}
const whole=v=>Number.isSafeInteger(v)&&v>=0;
// fx.rate is the ECB reference rate: 1 EUR = rate GBP.
export function convertCents(cents,from,to,fx,{bufferBps=0}={}){
 if(!whole(cents)||!['eur','gbp'].includes(from)||!['eur','gbp'].includes(to))throw merchError('A complete cost and tax quote is required.',503);
 if(from===to)return cents;
 const micro=Math.round(Number(fx?.rate)*1e6);
 if(!Number.isSafeInteger(micro)||micro<50000||micro>10000000||!whole(bufferBps)||bufferBps>1000)throw merchError('A verified exchange rate is required for this quote.',503);
 const n=BigInt(cents)*BigInt(10000+bufferBps),m=BigInt(micro);
 const [num,den]=from==='eur'?[n*m,10000n*1000000n]:[n*1000000n,10000n*m];
 return Number((num+den-1n)/den);
}
export function cardFeeModel(currency,env=process.env){
 const m=/^(\d{1,4}),(\d{1,3}),(\d{1,3})$/.exec(String(env.TB_MERCH_CARD_FEE||'').trim());
 if(!m||Number(m[1])>1000)return null;
 return {bps:Number(m[1]),fixedCents:Number(currency==='gbp'?m[3]:m[2])};
}
// Output VAT is charged only where a rate has been configured for the buyer's country.
// A country with no entry cannot be delivered to; nothing is guessed.
export function outputVatBps(country,env=process.env){
 try{const v=JSON.parse(env.TB_MERCH_OUTPUT_VAT_BPS||'{}')[String(country||'').toUpperCase()];return Number.isSafeInteger(v)&&v>=0&&v<=3000?v:null;}catch{return null;}
}
export const deliveryCountries=(env=process.env)=>{try{return Object.keys(JSON.parse(env.TB_MERCH_OUTPUT_VAT_BPS||'{}')).filter(c=>/^[A-Z]{2}$/.test(c)&&outputVatBps(c,env)!==null).sort();}catch{return [];}};
export function supplierCosts(costs){
 const currency=String(costs?.currency||'').toLowerCase();
 if(!['eur','gbp'].includes(currency))throw merchError('Print costs came back in a currency we cannot use.',503);
 const part=k=>costs[k]==null?0:toCents(costs[k]);
 const out={currency,subtotalCents:part('subtotal'),discountCents:part('discount'),shippingCents:part('shipping'),digitizationCents:part('digitization'),additionalCents:part('additional_fee'),fulfilmentCents:part('fulfillment_fee'),taxCents:part('tax')+part('vat'),totalCents:toCents(costs.total)};
 // The parts must explain the total, otherwise a cost is hidden somewhere.
 if(out.subtotalCents-out.discountCents+out.shippingCents+out.digitizationCents+out.additionalCents+out.fulfilmentCents+out.taxCents!==out.totalCents)throw merchError('The print costs do not add up. The quote needs checking.',503);
 return out;
}
// lines: [{unitCents, quantity}] at the organiser's tax-inclusive selling price.
export function buildQuote({lines,currency,supplier,fx=null,vatBps,cardFee,fxBufferBps=200}){
 if(!Array.isArray(lines)||!lines.length||lines.some(l=>!whole(l.unitCents)||!Number.isSafeInteger(l.quantity)||l.quantity<1||l.quantity>20))throw merchError('Choose what you would like to order.');
 if(!whole(vatBps)||!cardFee||!whole(cardFee.bps)||!whole(cardFee.fixedCents))throw merchError('A complete cost and tax quote is required.',503);
 const conv=c=>convertCents(c,supplier.currency,currency,fx,{bufferBps:fxBufferBps});
 const retailCents=lines.reduce((s,l)=>s+l.unitCents*l.quantity,0);
 // Delivery is passed on at cost: Printful's shipping plus the tax Printful adds to it.
 const base=supplier.totalCents-supplier.taxCents;
 const shippingTax=base>0?Math.ceil(supplier.taxCents*supplier.shippingCents/base):0;
 const shippingCents=conv(supplier.shippingCents+shippingTax);
 const totalCents=retailCents+shippingCents;
 const outputTaxCents=Math.floor((totalCents*vatBps*2+(10000+vatBps))/(2*(10000+vatBps)));
 const supplierTotalCents=conv(supplier.totalCents);
 const paymentFeeCents=Math.ceil(totalCents*cardFee.bps/10000)+cardFee.fixedCents;
 const {organiserProfitCents}=earningsBreakdown({retailCents,shippingCollectedCents:shippingCents,outputTaxCents,supplierTotalCents,paymentFeeCents});
 return {currency,retailCents,shippingCents,totalCents,outputTaxCents,vatBps,supplierTotalCents,supplierCurrency:supplier.currency,paymentFeeCents,organiserProfitCents,fx:supplier.currency===currency?null:{rate:fx.rate,date:fx.date,bufferBps:fxBufferBps}};
}
export function earningsBreakdown({retailCents,shippingCollectedCents,outputTaxCents,supplierTotalCents,paymentFeeCents}){
 const values=[retailCents,shippingCollectedCents,outputTaxCents,supplierTotalCents,paymentFeeCents];
 if(values.some(v=>!Number.isSafeInteger(v)||v<0))throw merchError('A complete cost and tax quote is required.');
 return {organiserProfitCents:retailCents+shippingCollectedCents-outputTaxCents-supplierTotalCents-paymentFeeCents,platformPercentage:0,flatEventFee:MERCH_FEES};
}

/* ---------- Orders ---------- */
// Printful allows 32 characters; a UUID without hyphens is exactly that, and never changes
// between attempts, so a retry can only ever find or create the same supplier order.
export function externalId(uuid){
 const id=String(uuid||'').replace(/-/g,'').toLowerCase();
 if(!/^[a-f0-9]{32}$/.test(id))throw merchError('Order reference is invalid.',500);
 return id;
}
export const SUPPLIER_STATUS=Object.freeze({draft:'supplier_draft',pending:'confirmed',inprocess:'in_production',partial:'partially_shipped',fulfilled:'shipped',failed:'failed',canceled:'cancelled'});
export const OPEN_ORDER_STATES=Object.freeze(['paid','supplier_draft','confirmed','in_production','partially_shipped','shipped']);
