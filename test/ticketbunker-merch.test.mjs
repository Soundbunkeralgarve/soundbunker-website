import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {PGlite} from '@electric-sql/pglite';
import {MERCH_FEES,catalogueProduct,validateDesign,fitArtwork,preflightArtwork,parseVisualReview,approvalStatus,earningsBreakdown,printful} from '../api/lib/ticketbunker-merch.js';
import {reviewArtwork} from '../api/lib/ticketbunker-merch-review.js';
import {createMerchHandler} from '../api/organiser-merch.js';
const area={width:1800,height:2400,dpi:150,printfileId:1};
const product={id:71,variants:[{id:4012,color:'White',size:'M',areas:{front:area,back:area}},{id:4017,color:'Black',size:'M',areas:{front:area}}]};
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
test('database migration enforces private records and storage with no browser writes',async()=>{
 const db=new PGlite();try{
  await db.exec("create role anon;create role authenticated;create role service_role;create table sb_event_organisers(id uuid primary key);create table sb_events(id uuid primary key);create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);");
  await db.exec(await readFile(new URL('../docs/ticketbunker-merch-schema.sql',import.meta.url),'utf8'));
  const tables=await db.query("select relname,relrowsecurity from pg_class where relname in ('tb_merch_products','tb_merch_artworks')");assert.equal(tables.rows.length,2);assert.ok(tables.rows.every(x=>x.relrowsecurity));
  const bucket=await db.query("select public,file_size_limit from storage.buckets where id='ticket-bunker-merch'");assert.equal(bucket.rows[0].public,false);assert.equal(Number(bucket.rows[0].file_size_limit),26214400);
  await db.exec('set role authenticated');await assert.rejects(db.query('select * from tb_merch_products'),/permission denied/);
 }finally{await db.close();}
});
