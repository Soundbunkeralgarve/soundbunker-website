import {eventsDatabase} from './lib/events.js';

const PAGE_SIZE=1000;
export async function eventSitemapPage(db,page,now=Date.now()){
 const response=await db.from('sb_events')
  .select('id,slug,status,starts_at,ends_at,public_beta_test,internal_free_test')
  .eq('status','published').eq('public_beta_test',false).eq('internal_free_test',false)
  .or('starts_at.gt.'+new Date(now).toISOString()+',ends_at.gt.'+new Date(now).toISOString()).order('starts_at',{ascending:true}).order('id',{ascending:true})
  .range(page*PAGE_SIZE,(page+1)*PAGE_SIZE-1);
 if(response.error)throw response.error;
 const events=(response.data||[]).map(({slug,status,starts_at,ends_at,public_beta_test,internal_free_test})=>({slug,status,starts_at,ends_at,public_beta_test,internal_free_test}));
 return {events,nextPage:events.length===PAGE_SIZE?page+1:null};
}
export default async function handler(req,res){
 if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');return res.status(405).end();}
 const raw=String(req.query?.page??'0');
 if(!/^(0|[1-9]\d?)$/.test(raw))return res.status(400).json({error:'Invalid sitemap page'});
 try{
  const data=await eventSitemapPage(eventsDatabase(),Number(raw));
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','public, s-maxage=300');
  return res.status(200).send(req.method==='HEAD'?'':JSON.stringify(data));
 }catch{res.setHeader('Retry-After','300');return res.status(503).json({error:'Event sitemap temporarily unavailable'});}
}
