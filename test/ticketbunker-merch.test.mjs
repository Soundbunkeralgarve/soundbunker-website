import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {PGlite} from '@electric-sql/pglite';
import {MERCH_FEES,catalogueProduct,validateDesign,fitArtwork,preflightArtwork,parseVisualReview,approvalStatus,earningsBreakdown,printful,forgetStoreChecks,designFingerprint,confirmRights,merchTextIssue,toCents,convertCents,buildQuote,supplierCosts,externalId,merchRange,approvedProductIds,RIGHTS_STATEMENTS} from '../api/lib/ticketbunker-merch.js';
import {fakeDb} from './helpers/merch-fake-db.mjs';
import {reviewArtwork} from '../api/lib/ticketbunker-merch-review.js';
import {createMerchHandler} from '../api/organiser-merch.js';
const area={width:1800,height:2400,dpi:150,printfileId:1};
const product={id:71,title:'Unisex tee',variants:[{id:4012,color:'White',colorCode:'#ffffff',size:'M',basePrice:'9.25',areas:{front:area,back:area}},{id:4017,color:'Black',colorCode:'#000000',size:'M',basePrice:'9.25',areas:{front:area}}]};
const input={title:'Event tee',priceCents:3000,variantIds:[4012],placements:['front','back']};
const profile=validateDesign(input,product);

test('flat merch fee is once per event and does not take a profit percentage',()=>{
 assert.deepEqual(MERCH_FEES,{eur:4900,gbp:3900});
 const result=earningsBreakdown({retailCents:3000,shippingCollectedCents:500,outputTaxCents:500,supplierTotalCents:1500,paymentFeeCents:100});
 assert.equal(result.organiserProfitCents,1400);assert.equal(result.platformPercentage,0);
 assert.throws(()=>earningsBreakdown({retailCents:3000}),/complete cost and tax/);
});
test('supplier catalogue excludes out of stock variants and unsupported print sides',()=>{
 const result=catalogueProduct({product:{id:71,title:'Tee'},variants:[{id:1,in_stock:true,color:'White',color_code:'#ffffff',size:'M'},{id:2,in_stock:false},{id:3,in_stock:true}]},{printfiles:[{printfile_id:1,...area,fill_mode:'fit'}],variant_printfiles:[{variant_id:1,placements:{front:1}},{variant_id:2,placements:{front:1}}]});
 assert.equal(result.variants.length,1);assert.deepEqual(Object.keys(result.variants[0].areas),['front']);
});
test('every chosen variant must support both requested print sides',()=>{
 assert.throws(()=>validateDesign({...input,variantIds:[4012,4017]},product),/does not support/);
 assert.throws(()=>validateDesign({...input,variantIds:[999]},product),/unavailable/);
 assert.throws(()=>validateDesign({...input,placements:['front','front']},product));
 assert.throws(()=>validateDesign({...input,priceCents:NaN},product));
});
test('actual print size determines DPI, with one shared centred position',()=>{
 assert.deepEqual(fitArtwork(1800,1800,area),{position:{area_width:1800,area_height:2400,width:1800,height:1800,left:0,top:300},effectiveDpi:150,minimumDpi:150});
 const small=preflightArtwork({width:900,height:900,format:'png'},profile.print_profile,'front');
 assert.equal(small.status,'rejected');assert.equal(small.fits[0].effectiveDpi,75);
});
test('preflight checks each selected variant template',()=>{
 const profiles=[...profile.print_profile,{id:5,areas:{front:{width:3600,height:4800,dpi:150}}}];
 assert.equal(preflightArtwork({width:1800,height:2400,format:'png'},profiles,'front').status,'rejected');
 assert.equal(preflightArtwork({width:1800,height:2400,format:'png',hasVisiblePixels:false},profile.print_profile,'front').status,'rejected');
});
test('artwork approval requires rights confirmation and the current revision of every print side',()=>{
 const p={revision:2,placements:['front','back'],rights_confirmed_at:'2026-12-07'};
 const a=[{revision:2,placement:'front',status:'approved'},{revision:1,placement:'back',status:'approved'}];
 assert.equal(approvalStatus(p,a),'review');a[1].revision=2;assert.equal(approvalStatus(p,a),'artwork_approved');
 assert.equal(approvalStatus({...p,rights_confirmed_at:null},a),'review');
});
test('malformed, overlong and unknown visual decisions never auto-approve',()=>{
 for(const raw of ['pass','```json\n{"decision":"pass","reason":"OK"}\n```','{"decision":"approved","reason":"OK"}',JSON.stringify({decision:'pass',reason:'x'.repeat(601)})])assert.equal(parseVisualReview(raw).decision,'review');
 assert.equal(parseVisualReview('{"decision":"pass","reason":"Clean graphic"}').decision,'pass');
});
test('Printful credentials never fall back to Crude City or SoundBunker store tokens',async()=>{
 let called=false;
 await assert.rejects(printful('/store',{env:{PRINTFUL_TOKEN:'wrong-store'},fetcher:()=>{called=true;}}),/being configured/);assert.equal(called,false);
 let headers;await printful('/store',{env:{TB_MERCH_PRINTFUL_TOKEN:'dedicated',TB_MERCH_PRINTFUL_STORE_ID:'19200103'},fetcher:async(u,o)=>{headers=o.headers;return {ok:true,json:async()=>({code:200,result:{id:19200103}})};}});
 assert.equal(headers['X-PF-Store-Id'],'19200103');assert.equal(headers.authorization,'Bearer dedicated');
});
test('supplier rate limits return a recoverable error without an immediate retry',async()=>{
 let calls=0;await assert.rejects(printful('/products/71',{env:{TB_MERCH_PRINTFUL_TOKEN:'dedicated',TB_MERCH_PRINTFUL_STORE_ID:'19200103'},fetcher:async()=>{calls++;return {ok:false,status:429};}}),/busy/);assert.equal(calls,1);
});
test('corrupt artwork is rejected before any external visual review',async()=>{
 let calls=0;await assert.rejects(reviewArtwork(Buffer.from('not an image'),profile,'front',{reviewer:async()=>{calls++;}}),/valid PNG/);assert.equal(calls,0);
});
test('low resolution and fully transparent artwork never reaches auto-approval',async()=>{
 for(const [size,alpha] of [[200,1],[1800,0]]){
  const bytes=await sharp({create:{width:size,height:size,channels:4,background:{r:0,g:100,b:100,alpha}}}).png().toBuffer();
  let calls=0;const checked=await reviewArtwork(bytes,profile,'front',{reviewer:async()=>{calls++;}});assert.equal(checked.status,'rejected');assert.equal(calls,0);
 }
});
test('server review records image identity and does not resize the print original',async()=>{
 const bytes=await sharp({create:{width:1800,height:2400,channels:4,background:{r:0,g:100,b:100,alpha:1}}}).png().toBuffer();
 const checked=await reviewArtwork(bytes,profile,'front',{reviewer:async()=>({content:[{type:'text',text:'{"decision":"pass","reason":"Clear artwork with suitable contrast."}'}]})});
 assert.equal(checked.status,'approved');assert.match(checked.hash,/^[a-f0-9]{64}$/);const meta=await sharp(checked.normalized).metadata();assert.equal(meta.width,1800);assert.equal(meta.height,2400);
 const failed=await reviewArtwork(bytes,profile,'front',{reviewer:async()=>{throw Error('offline');}});assert.equal(failed.status,'needs_review');
});
function response(){return {setHeader(){},end(s){this.body=JSON.parse(s);}};}
test('organiser endpoint rejects unsigned and unverified users before database access',async()=>{
 let res=response();await createMerchHandler({authenticate:async()=>({error:'Not signed in',status:401})})({method:'GET',headers:{}},res);assert.equal(res.statusCode,401);
 res=response();await createMerchHandler({authenticate:async()=>({user:{id:'u'},admin:{}})})({method:'GET',headers:{}},res);assert.equal(res.statusCode,403);
});
test('foreign products cannot be inspected or used for upload',async()=>{
 const seen=[];const db={from(table){const q={select(){return q;},eq(key,value){seen.push([table,key,value]);return q;},neq(){return q;},async maybeSingle(){return {data:table==='sb_event_organisers'?{id:'my-org',status:'approved',country_code:'PT'}:null};}};return q;}};
 const res=response();await createMerchHandler({authenticate:async()=>({user:{id:'me',email_confirmed_at:'yes'},admin:db})})({method:'POST',headers:{},body:{action:'details',id:'11111111-1111-4111-8111-111111111111'}},res);
 assert.equal(res.statusCode,404);assert.ok(seen.some(([table,key,value])=>table==='tb_merch_products'&&key==='organiser_profile_id'&&value==='my-org'));
});
test('database migration is private, repeatable and enforces one fee, one order and one job',async()=>{
 const db=new PGlite();try{
  await db.exec("create role anon;create role authenticated;create role service_role;create table sb_event_organisers(id uuid primary key);create table sb_events(id uuid primary key);create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);");
  const sql=await readFile(new URL('../docs/ticketbunker-merch-schema.sql',import.meta.url),'utf8');
  await db.exec(sql);await db.exec(sql); // a second run changes nothing and does not fail
  const tables=await db.query("select relname,relrowsecurity from pg_class where relname like 'tb_merch_%' and relkind='r'");assert.equal(tables.rows.length,11);assert.ok(tables.rows.every(x=>x.relrowsecurity));
  const bucket=await db.query("select public,file_size_limit from storage.buckets where id='ticket-bunker-merch'");assert.equal(bucket.rows[0].public,false);assert.equal(Number(bucket.rows[0].file_size_limit),26214400);
  const o='11111111-1111-4111-8111-111111111111',e='22222222-2222-4222-8222-222222222222';
  await db.exec(`insert into sb_event_organisers values('${o}');insert into sb_events values('${e}');insert into tb_merch_entitlements(organiser_profile_id,event_id,currency,amount_cents,policy) values('${o}','${e}','eur',4900,'p')`);
  await assert.rejects(db.exec(`insert into tb_merch_entitlements(organiser_profile_id,event_id,currency,amount_cents,policy) values('${o}','${e}','eur',4900,'p')`),/duplicate key/);
  await db.exec("insert into tb_merch_jobs(kind,dedupe_key) values('alert','a'),('alert','b')");
  await assert.rejects(db.exec("insert into tb_merch_jobs(kind,dedupe_key) values('alert','a')"),/duplicate key/);
  // Two workers never receive the same job, and a job is not handed out again while leased.
  const first=await db.query("select id from tb_merch_claim_jobs('33333333-3333-4333-8333-333333333333',1,120)");
  const second=await db.query("select id from tb_merch_claim_jobs('44444444-4444-4444-8444-444444444444',5,120)");
  assert.equal(first.rows.length,1);assert.equal(second.rows.length,1);assert.notEqual(first.rows[0].id,second.rows[0].id);
  assert.equal((await db.query("select id from tb_merch_claim_jobs('55555555-5555-4555-8555-555555555555',5,120)")).rows.length,0);
  await assert.rejects(db.exec(`insert into tb_merch_orders(external_id,request_id,event_id,organiser_profile_id,email,name,currency,items,address,quote,retail_cents,shipping_cents,total_cents,output_tax_cents,supplier_estimate_cents) values('not-hex','${o}','${e}','${o}','a@b.c','A','eur','[]','{}','{}',100,0,100,0,1)`),/check constraint/);
  // The separate payout migration runs cleanly on top of the live tables, twice.
  const payouts=await readFile(new URL('../docs/ticketbunker-merch-payouts.sql',import.meta.url),'utf8');
  await db.exec(payouts);await db.exec(payouts);
  const ord='66666666-6666-4666-8666-666666666666';
  await db.exec(`insert into tb_merch_orders(id,external_id,request_id,event_id,organiser_profile_id,email,name,currency,items,address,quote,retail_cents,shipping_cents,total_cents,output_tax_cents,supplier_estimate_cents) values('${ord}','${'a'.repeat(32)}','${ord}','${e}','${o}','a@b.c','A','eur','[]','{}','{}',100,0,100,0,1)`);
  // A payout row needs an account and a charge unless nothing is due, and is one per order.
  await assert.rejects(db.exec(`insert into tb_merch_payouts(order_id,organiser_profile_id,event_id,currency,amount_cents) values('${ord}','${o}','${e}','eur',500)`),/check constraint/);
  await db.exec(`insert into tb_merch_payouts(order_id,organiser_profile_id,event_id,currency,amount_cents,recipient_account,stripe_charge_id) values('${ord}','${o}','${e}','eur',500,'acct_1','ch_1')`);
  await assert.rejects(db.exec(`insert into tb_merch_payouts(order_id,organiser_profile_id,event_id,currency,amount_cents,status) values('${ord}','${o}','${e}','eur',0,'nothing_due')`),/duplicate key/);
  await assert.rejects(db.exec(`update tb_merch_payouts set reversed_cents=600 where order_id='${ord}'`),/check constraint/);
  await db.exec('set role authenticated');await assert.rejects(db.query('select * from tb_merch_products'),/permission denied/);await assert.rejects(db.query('select * from tb_merch_orders'),/permission denied/);await assert.rejects(db.query('select * from tb_merch_payouts'),/permission denied/);
 }finally{await db.close();}
});

/* ---------- Creator hardening ---------- */
const STORE={TB_MERCH_PRINTFUL_TOKEN:'dedicated',TB_MERCH_PRINTFUL_STORE_ID:'19200103'};
const reply=result=>({ok:true,json:async()=>({code:200,result})});
test('nothing is written to Printful until the token is proven to belong to store 19200103',async()=>{
 forgetStoreChecks();const calls=[];
 await assert.rejects(printful('/orders',{method:'POST',body:{},env:STORE,fetcher:async(u,o)=>{calls.push(o.method+' '+u);return reply({id:555,name:'Crude City'});}}),/being configured/);
 assert.deepEqual(calls,['GET https://api.printful.com/stores/19200103']);
 forgetStoreChecks();calls.length=0;
 await printful('/orders',{method:'POST',body:{},env:STORE,fetcher:async(u,o)=>{calls.push(o.method);return reply({id:19200103});}});
 await printful('/orders',{method:'POST',body:{},env:STORE,fetcher:async(u,o)=>{calls.push(o.method);return reply({id:1});}});
 assert.deepEqual(calls,['GET','POST','POST']); // checked once, then remembered for ten minutes
 let called=false;
 for(const env of [{...STORE,TB_MERCH_PRINTFUL_STORE_ID:'555'},{...STORE,PRINTFUL_TOKEN:'dedicated'}])await assert.rejects(printful('/products/1',{env,fetcher:()=>{called=true;}}),/being configured/);
 assert.equal(called,false);
});
test('the shared account token is used only when switched on, and still only for the Ticket Bunker store',async()=>{
 forgetStoreChecks();let called=false;
 await assert.rejects(printful('/products/1',{env:{PRINTFUL_TOKEN:'account',TB_MERCH_PRINTFUL_STORE_ID:'19200103'},fetcher:()=>{called=true;}}),/being configured/);assert.equal(called,false);
 const env={PRINTFUL_TOKEN:'account',PRINTFUL_STORE_ID:'555',TB_MERCH_PRINTFUL_STORE_ID:'19200103',TB_MERCH_SHARE_ACCOUNT_TOKEN:'true'},seen=[];
 await printful('/orders',{method:'POST',body:{},env,fetcher:async(u,o)=>{seen.push([o.method,u.replace('https://api.printful.com',''),o.headers['X-PF-Store-Id'],o.headers.authorization]);return reply({id:19200103});}});
 assert.deepEqual(seen,[['GET','/stores/19200103','19200103','Bearer account'],['POST','/orders','19200103','Bearer account']]);
 // A token that can only see another shop cannot be used.
 forgetStoreChecks();let wrote=false;
 await assert.rejects(printful('/orders',{method:'POST',body:{},env,fetcher:async(u,o)=>{if(o.method==='POST')wrote=true;return {ok:false,status:403};}}));assert.equal(wrote,false);
});
test('a write with no answer is marked uncertain so the caller looks before retrying',async()=>{
 forgetStoreChecks();let n=0;
 const error=await printful('/orders',{method:'POST',body:{},env:STORE,fetcher:async()=>{if(n++===0)return reply({id:19200103});throw Error('timeout');}}).catch(e=>e);
 assert.equal(error.uncertain,true);
});
test('the standard range is one T-shirt, one hoodie and one cap',()=>{
 assert.deepEqual(merchRange({TB_MERCH_RANGE:'tee:71,hoodie:146,cap:206,tee:99,mug:1,hoodie:x'}),[{type:'tee',id:71,label:'T-shirt'},{type:'hoodie',id:146,label:'Hoodie'},{type:'cap',id:206,label:'Cap'}]);
 assert.deepEqual(approvedProductIds({TB_MERCH_RANGE:'tee:71',TB_MERCH_PRODUCT_IDS:'71,5'}),[71,5]);assert.deepEqual(merchRange({}),[]);
});
test('standard range products offer only the standard colours and sizes, in a fixed order',()=>{
 const v=(id,color,size)=>({id,in_stock:true,color,color_code:'#111111',size,price:'11.95'});
 const cat={product:{id:71,title:'Tee'},variants:[v(1,'Neon Pink','M'),v(2,'White','XL'),v(3,'Black','5XL'),v(4,'Black','M'),v(5,'Black','S'),v(6,'Navy','XS')]};
 const tpl={printfiles:[{printfile_id:1,...area,fill_mode:'fit'}],variant_printfiles:[1,2,3,4,5,6].map(i=>({variant_id:i,placements:{front:1}}))};
 assert.deepEqual(catalogueProduct(cat,tpl,{TB_MERCH_RANGE:'tee:71'}).variants.map(x=>x.color+' '+x.size),['Black S','Black M','White XL']);
 assert.equal(catalogueProduct(cat,tpl,{}).variants.length,6); // not in the range: untouched
 assert.deepEqual(catalogueProduct(cat,tpl,{TB_MERCH_RANGE:'tee:71',TB_MERCH_COLOURS:'Neon Pink',TB_MERCH_SIZES:'M'}).variants.map(x=>x.color),['Neon Pink']);
});
test('image rights need every statement ticked and a typed full name',()=>{
 const all=Object.fromEntries(Object.keys(RIGHTS_STATEMENTS).map(k=>[k,true]));
 for(const key of Object.keys(all))assert.throws(()=>confirmRights({...all,name:'Sam Jones',[key]:false},'u'),/Tick every/);
 assert.throws(()=>confirmRights({...all,name:'Sam'},'u'),/full name/);assert.throws(()=>confirmRights(null,'u'),/Tick every/);
 const saved=confirmRights({...all,name:' Sam  Jones '},'u1');assert.equal(saved.name,'Sam Jones');assert.equal(saved.userId,'u1');assert.equal(saved.statements.length,4);assert.match(saved.version,/^2026/);
});
test('product names are checked for adult wording, phone numbers and links',()=>{
 assert.ok(merchTextIssue('Escort service tee'));assert.ok(merchTextIssue('Call 07700 900 123 now'));assert.ok(merchTextIssue('visit www.example.com'));
 assert.equal(merchTextIssue('F*** Mondays Tour Tee 2027'),'');
 assert.throws(()=>validateDesign({...input,title:'Erótico night tee'},product),/adult/);
});
test('a hoodie back preset starts the art lower and shrinks it to fit',()=>{
 const p=catalogueProduct({product:{id:146,title:'Hoodie'},variants:[{id:1,in_stock:true,color:'Black',color_code:'#000000',size:'M',price:'20.00',availability_status:[{region:'EU',status:'in_stock'},{region:'US',status:'out_of_stock'}]}]},{printfiles:[{printfile_id:1,...area,fill_mode:'fit'}],variant_printfiles:[{variant_id:1,placements:{front:1,back:1}}]},{TB_MERCH_LOWER_BACK:'146:4.5'});
 assert.equal(p.variants[0].areas.back.topInset,675);assert.equal(p.variants[0].areas.front.topInset,undefined);assert.deepEqual(p.variants[0].stockRegions,['EU']);
 const fit=fitArtwork(1800,2400,p.variants[0].areas.back);
 assert.equal(fit.position.top,675);assert.equal(fit.position.height,1725);assert.ok(fit.position.top+fit.position.height<=2400);assert.equal(fit.position.left,Math.floor((1800-fit.position.width)/2));
});
test('every size gets a full-size print file with the art already in position',async()=>{
 const two={print_profile:[{id:1,color:'White',colorCode:'#ffffff',areas:{back:{...area,topInset:675}}},{id:2,color:'Black',colorCode:'#000000',areas:{back:{width:3600,height:4800,dpi:300,topInset:1350}}}]};
 const bytes=await sharp({create:{width:3600,height:3600,channels:4,background:{r:200,g:0,b:0,alpha:1}}}).png().toBuffer();
 let sheet;const checked=await reviewArtwork(bytes,two,'back',{reviewer:async a=>{sheet=a.messages[0].content[1].source.data;return {stop_reason:'end_turn',content:[{type:'text',text:'{"decision":"pass","reason":"Clear."}'}]};}});
 assert.deepEqual(checked.printFiles.map(f=>f.key),['1800x2400-675','3600x4800-1350']);
 for(const f of checked.printFiles){const m=await sharp(f.buffer).metadata();assert.equal(m.width,f.width);assert.equal(m.height,f.height);
  const {data,info}=await sharp(f.buffer).raw().toBuffer({resolveWithObject:true});const alpha=(x,y)=>data[(y*info.width+x)*4+3];
  assert.equal(alpha(Math.floor(f.width/2),f.position.top-5),0);assert.equal(alpha(Math.floor(f.width/2),f.position.top+5),255);}
 const meta=await sharp(Buffer.from(sheet,'base64')).metadata();assert.equal(meta.width,1120); // shown on both garment colours
 assert.match(checked.rawHash,/^[a-f0-9]{64}$/);assert.match(checked.hash,/^[a-f0-9]{64}$/);assert.equal(checked.policy,'2026-12-08.1');assert.equal(checked.model,'injected');
});
test('a refusal or cut-off review answer goes to a person, and an offline reviewer is marked retryable',async()=>{
 const bytes=await sharp({create:{width:1800,height:2400,channels:4,background:{r:0,g:100,b:100,alpha:1}}}).png().toBuffer();
 const refused=await reviewArtwork(bytes,profile,'front',{reviewer:async()=>({stop_reason:'refusal',content:[{type:'text',text:'{"decision":"pass","reason":"x"}'}]})});
 assert.equal(refused.status,'needs_review');assert.equal(refused.visual.unavailable,undefined);
 const offline=await reviewArtwork(bytes,profile,'front',{reviewer:async()=>{throw Error('offline');}});
 assert.equal(offline.status,'needs_review');assert.equal(offline.visual.unavailable,true);assert.equal(offline.model,null);
});
test('money is whole minor units with documented rounding',()=>{
 assert.equal(toCents('12.5'),1250);assert.equal(toCents('0.07'),7);assert.equal(toCents(9),900);
 for(const bad of ['12.345','-1','1e3','',null,'12,50'])assert.throws(()=>toCents(bad),/complete cost/);
 const fx={rate:0.8421,date:'2026-12-08',base:'EUR',quote:'GBP'};
 assert.equal(convertCents(1000,'eur','gbp',fx),843);assert.equal(convertCents(1000,'gbp','eur',fx),1188);assert.equal(convertCents(1000,'eur','eur',null),1000);
 assert.equal(convertCents(1000,'eur','gbp',fx,{bufferBps:200}),859);assert.throws(()=>convertCents(1000,'eur','gbp',null),/exchange rate/);
 const costs=supplierCosts({currency:'EUR',subtotal:'10.00',shipping:'4.00',vat:'3.22',total:'17.22'});
 assert.throws(()=>supplierCosts({currency:'EUR',subtotal:'10.00',shipping:'4.00',total:'17.22'}),/do not add up/);assert.throws(()=>supplierCosts({currency:'USD',total:'1.00',subtotal:'1.00'}),/currency we cannot use/);
 const q=buildQuote({lines:[{unitCents:3000,quantity:1}],currency:'eur',supplier:costs,vatBps:2300,cardFee:{bps:150,fixedCents:25}});
 assert.deepEqual([q.retailCents,q.shippingCents,q.totalCents,q.outputTaxCents,q.supplierTotalCents,q.paymentFeeCents,q.organiserProfitCents],[3000,492,3492,653,1722,78,1039]);
 assert.equal(q.organiserProfitCents,q.retailCents+q.shippingCents-q.outputTaxCents-q.supplierTotalCents-q.paymentFeeCents);
 const gbp=buildQuote({lines:[{unitCents:2500,quantity:2}],currency:'gbp',supplier:costs,fx,vatBps:2000,cardFee:{bps:150,fixedCents:20}});
 assert.equal(gbp.supplierTotalCents,convertCents(1722,'eur','gbp',fx,{bufferBps:200}));assert.equal(gbp.fx.bufferBps,200);
 assert.throws(()=>buildQuote({lines:[{unitCents:3000,quantity:1}],currency:'eur',supplier:costs,vatBps:null,cardFee:{bps:1,fixedCents:1}}),/complete cost/);
 assert.equal(externalId('11111111-2222-4333-8444-555555555555'),'11111111222243338444555555555555');assert.throws(()=>externalId('nope'));
});

const ORG={id:'org1',owner_user_id:'u1',status:'approved',country_code:'PT',tax_review_complete:true,stripe_account_id:'acct_x',stripe_capabilities_ready:true};
const EVENT={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',organiser_profile_id:'org1',title:'Friday Sessions',slug:'friday',status:'published',currency:'eur',internal_free_test:false,public_beta_test:false,starts_at:new Date(Date.now()+30*86400000).toISOString(),ends_at:new Date(Date.now()+31*86400000).toISOString()};
const RIGHTS={...Object.fromEntries(Object.keys(RIGHTS_STATEMENTS).map(k=>[k,true])),name:'Sam Jones'};
const PAY={TICKETBUNKER_STRIPE_SECRET_KEY:'sk_live_test',TICKETBUNKER_STRIPE_ACCOUNT_ID:'acct_1',EVENTS_MARKETPLACE_PAYMENTS_ENABLED:'true',TICKETBUNKER_PAYMENTS_ENABLED:'true',TICKETBUNKER_STRIPE_WEBHOOK_SECRET:'w',TICKETBUNKER_CONNECT_WEBHOOK_SECRET:'c'};
const passed=(status='approved',visual={decision:'pass',reason:'Clear.'})=>async()=>({status,technical:{status:'technical_pass',checks:[],fits:[]},visual,rawHash:'raw',hash:'norm',model:'model-x',policy:'2026-12-08.1',printFiles:[{key:'1800x2400',width:1800,height:2400,position:{},buffer:Buffer.from('png')}]});
function studio(options={}){
 const db=options.db||fakeDb({sb_event_organisers:[ORG],sb_events:[EVENT],tb_organiser_billing:[{organiser_profile_id:'org1',country_code:'PT',postal_code:'8000-123'}],tb_invoice_tax_rules:[]});
 const handler=createMerchHandler({authenticate:async()=>({user:{id:'u1',email:'sam@example.com',email_confirmed_at:'yes'},admin:db}),loadProduct:async()=>product,review:passed(),supplier:async()=>{throw Error('no supplier');},...options});
 const post=async body=>{const res=response();await handler({method:body?'POST':'GET',headers:{},body},res);return {code:res.statusCode,...res.body};};
 return {db,post};
}
const draft={action:'save',clientKey:'cccccccc-cccc-4ccc-8ccc-cccccccccccc',eventId:EVENT.id,productId:71,title:'Event tee',priceCents:3000,variantIds:[4012],placements:['front'],rights:RIGHTS};
test('a repeated first save makes one draft, and the rights record is stored',async()=>{
 const {db,post}=studio();
 const a=await post(draft),b=await post(draft);
 assert.equal(a.code,200);assert.equal(a.product.id,b.product.id);assert.equal(db.rows('tb_merch_products').length,1);
 assert.equal(a.product.rights.name,'Sam Jones');assert.equal(a.product.rights.userId,'u1');
 assert.equal((await post({...draft,clientKey:'dddddddd-dddd-4ddd-8ddd-dddddddddddd',rights:{...RIGHTS,thirdParty:false}})).code,400);
});
test('a new name or price keeps approved artwork; new sizes or sides need new artwork',async()=>{
 const {db,post}=studio();const {product:p}=await post(draft);
 const up=await post({action:'upload',id:p.id,placement:'front',contentType:'image/png',fileSize:5000});db.files.set(up.path,Buffer.from('original'));
 assert.equal((await post({action:'check',id:p.id,artworkId:up.artworkId})).productStatus,'artwork_approved');
 const renamed=await post({...draft,id:p.id,version:1,title:'Event tee 2027',priceCents:3200});
 assert.equal(renamed.artworkKept,true);assert.equal(renamed.product.revision,1);assert.equal(renamed.product.version,2);assert.equal(renamed.product.status,'artwork_approved');
 assert.equal((await post({...draft,id:p.id,version:1})).code,409); // stale window
 const resized=await post({...draft,id:p.id,version:2,placements:['front','back']});
 assert.equal(resized.artworkKept,false);assert.equal(resized.product.revision,2);assert.equal(resized.product.status,'draft');
});
test('an upload slot always works again after a lost check, and approved art needs a clear replace',async()=>{
 const {db,post}=studio();const {product:p}=await post(draft);
 const first=await post({action:'upload',id:p.id,placement:'front',contentType:'image/png',fileSize:5000});
 // The browser closed before the file arrived. Uploading again replaces the stuck slot.
 const second=await post({action:'upload',id:p.id,placement:'front',contentType:'image/png',fileSize:5000});
 assert.equal(second.code,200);assert.equal(db.rows('tb_merch_artworks').find(a=>a.id===first.artworkId).status,'superseded');
 assert.equal((await post({action:'check',id:p.id,artworkId:second.artworkId})).code,409); // file missing: recoverable
 assert.equal(db.rows('tb_merch_artworks').find(a=>a.id===second.artworkId).status,'uploading');
 db.files.set(second.path,Buffer.from('original'));
 const ok=await post({action:'check',id:p.id,artworkId:second.artworkId});assert.equal(ok.artwork.status,'approved');
 const art=db.rows('tb_merch_artworks').find(a=>a.id===second.artworkId);
 assert.deepEqual([art.raw_hash,art.content_hash,art.review_model,art.review_policy],['raw','norm','model-x','2026-12-08.1']);assert.ok(db.files.has(art.print_files[0].path));
 assert.equal((await post({action:'upload',id:p.id,placement:'front',contentType:'image/png',fileSize:5000})).code,409);
 assert.equal((await post({action:'upload',id:p.id,placement:'front',contentType:'image/png',fileSize:5000,replace:true})).code,200);
 assert.equal(db.rows('tb_merch_products')[0].status,'draft');
});
test('an unavailable check can be run again; a real decision goes to the team with an audit trail',async()=>{
 let mode='offline';
 const review=(...a)=>mode==='offline'?passed('needs_review',{decision:'review',unavailable:true,reason:'Not available.'})(...a):mode==='reject'?passed('rejected',{decision:'reject',reason:'Unreadable text.'})(...a):passed()(...a);
 const {db,post}=studio({review});const {product:p}=await post(draft);
 const up=await post({action:'upload',id:p.id,placement:'front',contentType:'image/png',fileSize:5000});db.files.set(up.path,Buffer.from('original'));
 assert.equal((await post({action:'check',id:p.id,artworkId:up.artworkId})).artwork.status,'needs_review');
 mode='reject';
 assert.equal((await post({action:'recheck',id:p.id,artworkId:up.artworkId})).artwork.status,'rejected');
 assert.equal((await post({action:'recheck',id:p.id,artworkId:up.artworkId})).code,409);
 assert.equal((await post({action:'appeal',id:p.id,artworkId:up.artworkId,note:'short'})).code,400);
 assert.equal((await post({action:'appeal',id:p.id,artworkId:up.artworkId,note:'The text is our band logo and prints fine.'})).artwork.status,'needs_review');
 assert.equal((await post({action:'appeal',id:p.id,artworkId:up.artworkId,note:'Asking a second time for the same design.'})).code,409);
 assert.equal((await post({action:'recheck',id:p.id,artworkId:up.artworkId})).code,409); // appealed designs stay with a person
 assert.deepEqual(db.rows('tb_merch_reviews').map(r=>[r.actor_role,r.action,r.to_status]),[['system','auto_check','needs_review'],['organiser','recheck','rejected'],['organiser','appeal','needs_review']]);
});
test('a file that can never print is rejected with its reason instead of sticking',async()=>{
 const {db,post}=studio({review:async()=>{throw Object.assign(Error('This file cannot be printed.'),{status:400,merch:true});}});const {product:p}=await post(draft);
 const up=await post({action:'upload',id:p.id,placement:'front',contentType:'image/png',fileSize:5000});db.files.set(up.path,Buffer.from('x'));
 const out=await post({action:'check',id:p.id,artworkId:up.artworkId});assert.equal(out.artwork.status,'rejected');assert.match(out.artwork.evidence.technical.checks[0],/cannot be printed/);
});
test('storage and database errors are never shown to the organiser',async()=>{
 const db=fakeDb({sb_event_organisers:[ORG],sb_events:[EVENT]});const from=db.from;
 db.from=t=>t==='tb_merch_products'?{select(){return this;},eq(){return this;},neq(){return this;},order(){return this;},limit(){return Promise.resolve({error:{status:400,message:'relation "tb_merch_products" does not exist'}});}}:from(t);
 const out=await studio({db}).post(null);assert.equal(out.code,503);assert.doesNotMatch(out.error,/relation/);
});
test('the fee and sales switches are off unless explicitly turned on',async()=>{
 const off=await studio().post(null);assert.equal(off.feeEnabled,false);assert.equal(off.checkoutEnabled,false);assert.equal(off.feeCents,4900);assert.deepEqual(off.feeTax,{percent:23,taxName:'IVA23',netCents:3984,taxCents:916});
 assert.equal((await studio().post({action:'fee',eventId:EVENT.id})).code,503);
 assert.equal((await studio({env:{...PAY,TB_MERCH_FEE_ENABLED:'true'}}).post(null)).checkoutEnabled,false);
});
test('the merch fee is one payment per event, however often the button is pressed',async()=>{
 const sessions=[];
 const stripe=async(path,o={})=>{if(o.method==='POST'){sessions.push(o);return {id:'cs_'+sessions.length,url:'https://checkout.stripe.com/c/'+sessions.length,status:'open',amount_total:Number(o.body['line_items[0][price_data][unit_amount]'])};}return {id:path.split('/').pop(),status:'open',payment_status:'unpaid',url:'https://checkout.stripe.com/c/1'};};
 const {db,post}=studio({stripe,platformReady:async()=>({ready:true}),env:{...PAY,TB_MERCH_FEE_ENABLED:'true'}});
 const a=await post({action:'fee',eventId:EVENT.id}),b=await post({action:'fee',eventId:EVENT.id});
 assert.equal(a.url,b.url);assert.equal(sessions.length,1);assert.equal(db.rows('tb_merch_entitlements').length,1);
 assert.equal(sessions[0].body['line_items[0][price_data][unit_amount]'],'4900');assert.equal(sessions[0].body['managed_payments[enabled]'],'false');assert.equal(sessions[0].body['line_items[0][price_data][tax_behavior]'],'inclusive');assert.match(sessions[0].idem,/^tb-merch-fee-.+-1$/);
 db.rows('tb_merch_entitlements')[0].status='paid';
 assert.match((await post({action:'fee',eventId:EVENT.id})).error,/already paid/);
 // Without an approved tax treatment the fee cannot be taken.
 const uk=studio({stripe,platformReady:async()=>({ready:true}),env:{...PAY,TB_MERCH_FEE_ENABLED:'true'},db:fakeDb({sb_event_organisers:[{...ORG,country_code:'GB'}],sb_events:[{...EVENT,currency:'gbp'}],tb_organiser_billing:[{organiser_profile_id:'org1',country_code:'GB',postal_code:'M1 1AA'}],tb_invoice_tax_rules:[]})});
 assert.match((await uk.post({action:'fee',eventId:EVENT.id})).error,/tax details/);assert.equal((await uk.post(null)).feeTax,null);
});
test('a product cannot go on sale without the fee, a preview and a cost check that makes money',async()=>{
 const env={...PAY,TB_MERCH_FEE_ENABLED:'true',TB_MERCH_SALES_ENABLED:'true',TB_MERCH_OUTPUT_VAT_BPS:'{"PT":2300}',TB_MERCH_CARD_FEE:'150,25,20'};
 let total='17.22';
 const supplier=async(path)=>{assert.equal(path,'/orders/estimate-costs');return {costs:{currency:'EUR',subtotal:'10.00',shipping:'4.00',vat:total==='17.22'?'3.22':'30.00',total}};};
 const {db,post}=studio({supplier,env});const {product:p}=await post(draft);
 const up=await post({action:'upload',id:p.id,placement:'front',contentType:'image/png',fileSize:5000});db.files.set(up.path,Buffer.from('o'));await post({action:'check',id:p.id,artworkId:up.artworkId});
 const sell=()=>post({action:'sell',id:p.id,on:true});
 assert.match((await sell()).error,/service fee/);
 db.rows('tb_merch_entitlements').push({organiser_profile_id:'org1',event_id:EVENT.id,status:'paid'});
 assert.match((await sell()).error,/preview first/);
 db.rows('tb_merch_products')[0].mockups=[{placement:'front',path:'m.jpg'}];
 assert.match((await sell()).error,/costs and profit/);
 const costs=(await post({action:'costs',id:p.id})).costs;
 assert.deepEqual(costs.groups[0],{sizes:['M'],variantIds:[4012],priceCents:3000,deliveryPaidByBuyerCents:492,vatCents:653,vatPercent:23,productionAndDeliveryCents:1722,cardFeeCents:78,profitCents:1039,fx:null});
 assert.equal((await sell()).saleState,'on');
 total='44.00';await post({action:'sell',id:p.id,on:false});await post({action:'costs',id:p.id});
 assert.match((await sell()).error,/lose money/);
});
