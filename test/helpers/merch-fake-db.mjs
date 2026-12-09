// A small in-memory stand-in for the Supabase client, covering only what the merch code uses.
import {randomUUID} from 'node:crypto';
const UNIQUE={
 tb_merch_products:[['organiser_profile_id','idempotency_key']],
 tb_merch_entitlements:[['organiser_profile_id','event_id'],['stripe_session_id']],
 tb_merch_orders:[['external_id'],['request_id'],['stripe_session_id'],['stripe_charge_id'],['supplier_order_id']],
 tb_merch_ledger:[['order_id','kind','ref']],
 tb_merch_jobs:[['dedupe_key']],
 tb_merch_shipments:[['supplier_shipment_id']],
 tb_merch_supplier_events:[['event_key']],
 tb_merch_artworks:[['object_path']],
 tb_merch_payouts:[['order_id'],['stripe_transfer_id']],
 tb_merch_payout_batches:[['stripe_payout_id']]
};
const DEFAULTS={
 tb_merch_products:()=>({revision:1,version:1,status:'draft',sale_state:'off',mockups:[],mockup_task:null,cost_check:null,created_at:new Date().toISOString()}),
 tb_merch_artworks:()=>({status:'uploading',print_files:[],check_attempts:0,evidence:null,appealed_at:null,check_started_at:null,created_at:new Date().toISOString()}),
 tb_merch_entitlements:()=>({status:'pending',attempt:1,stripe_session_id:null}),
 tb_merch_orders:()=>({status:'reserved',hold_reason:null,refunded_cents:0,disputed:false,supplier_order_id:null,supplier_requested_at:null,supplier_synced_at:null,stripe_charge_id:null,created_at:new Date().toISOString()}),
 tb_merch_jobs:()=>({status:'queued',attempts:0,lease_token:null,lease_until:null,payload:{},created_at:new Date().toISOString()}),
 tb_merch_ledger:()=>({ref:''}),
 tb_merch_payouts:()=>({status:'transferring',reversed_cents:0,batch_id:null,stripe_transfer_id:null,created_at:new Date().toISOString()})
};
export function fakeDb(seed={}){
 const tables=Object.fromEntries(Object.entries(seed).map(([k,v])=>[k,v.map(r=>({...r}))]));
 const files=new Map();
 const rows=t=>tables[t]||=[];
 const clash=(t,row,skip)=>(UNIQUE[t]||[]).some(keys=>keys.every(k=>row[k]!=null)&&rows(t).some(r=>r!==skip&&keys.every(k=>r[k]===row[k])));
 function query(table){
  const filters=[];let op='select',payload,options={},wantRows=false,mode='many',max=Infinity,sort;
  const match=()=>rows(table).filter(r=>filters.every(f=>f(r)));
  const run=()=>{
   let out;
   if(op==='select'){out=match();if(sort)out=[...out].sort((a,b)=>(a[sort.key]>b[sort.key]?1:-1)*(sort.asc?1:-1));out=out.slice(0,max);}
   else if(op==='insert'||op==='upsert'){
    out=[];
    for(const input of Array.isArray(payload)?payload:[payload]){
     const row={...(DEFAULTS[table]?.()||{}),id:randomUUID(),...input};
     if(op==='upsert'){
      const keys=String(options.onConflict||'').split(',');
      const existing=rows(table).find(r=>keys.every(k=>(r[k]??'')===(row[k]??'')));
      if(existing){if(!options.ignoreDuplicates)Object.assign(existing,input);out.push(existing);continue;}
     }
     if(clash(table,row))return {data:null,error:{code:'23505',message:'duplicate key'}};
     rows(table).push(row);out.push(row);
    }
   }else if(op==='update'){
    out=match();
    for(const r of out){const next={...r,...payload};if(clash(table,next,r))return {data:null,error:{code:'23505',message:'duplicate key'}};Object.assign(r,payload);}
   }else if(op==='delete'){out=match();tables[table]=rows(table).filter(r=>!out.includes(r));}
   out=out.map(r=>({...r}));
   if(mode==='single')return out.length===1?{data:out[0],error:null}:{data:null,error:{code:'PGRST116',message:'expected one row'}};
   if(mode==='maybe')return {data:out[0]||null,error:null};
   return {data:op==='select'||wantRows?out:null,error:null};
  };
  const q={
   select(){if(op!=='select')wantRows=true;return q;},
   insert(v){op='insert';payload=v;return q;},upsert(v,o={}){op='upsert';payload=v;options=o;return q;},
   update(v){op='update';payload=v;return q;},delete(){op='delete';return q;},
   eq(k,v){filters.push(r=>r[k]===v);return q;},neq(k,v){filters.push(r=>r[k]!==v);return q;},
   in(k,v){filters.push(r=>v.includes(r[k]));return q;},is(k,v){filters.push(r=>(r[k]??null)===v);return q;},
   gt(k,v){filters.push(r=>r[k]!=null&&r[k]>v);return q;},lt(k,v){filters.push(r=>r[k]!=null&&r[k]<v);return q;},
   or(expr){const parts=expr.split(',').map(p=>{const [k,,...v]=p.split('.');return [k,v.join('.')];});filters.push(r=>parts.some(([k,v])=>String(r[k])===v));return q;},
   order(key,o={}){sort={key,asc:o.ascending!==false};return q;},limit(n){max=n;return q;},
   single(){mode='single';return Promise.resolve(run());},maybeSingle(){mode='maybe';return Promise.resolve(run());},
   then(a,b){return Promise.resolve(run()).then(a,b);}
  };
  return q;
 }
 return {
  tables,files,rows,from:query,
  async rpc(name,args){
   if(name!=='tb_merch_claim_jobs')return {data:null,error:{message:'unknown function'}};
   const now=new Date().toISOString();
   const due=rows('tb_merch_jobs').filter(j=>j.status==='queued'&&j.run_after<=now&&(!j.lease_until||j.lease_until<now)).sort((a,b)=>a.run_after>b.run_after?1:-1).slice(0,args.p_limit);
   for(const j of due){j.lease_token=args.p_token;j.lease_until=new Date(Date.now()+args.p_seconds*1000).toISOString();j.attempts++;}
   return {data:due.map(j=>({...j})),error:null};
  },
  storage:{from:()=>({
   async createSignedUrl(path){return files.has(path)?{data:{signedUrl:'https://storage.test/'+path+'?sig=1'},error:null}:{data:null,error:{message:'not found'}};},
   async createSignedUploadUrl(path){return {data:{token:'upload-token',path},error:null};},
   async upload(path,body){files.set(path,body);return {data:{path},error:null};},
   async download(path){const b=files.get(path);return b?{data:{arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)},error:null}:{data:null,error:{message:'not found'}};}
  })}
 };
}
export function response(){return {setHeader(){},end(s){this.body=JSON.parse(s);}};}
