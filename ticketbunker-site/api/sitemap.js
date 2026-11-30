// The sitemap lists the fixed pages plus every upcoming public event, so search engines find new shows.
import {CITY_PAGES} from '../city-places.js';
import {GUIDES} from '../guide-content.js';
const SITE='https://theticketbunker.com';
export const PAGES=[['/','daily','1.0'],['/trains','weekly','0.8'],['/flights','daily','0.8'],['/packages','daily','0.8'],['/city-guides','weekly','0.8'],...CITY_PAGES.map(([slug])=>['/guides/'+slug,'monthly','0.7']),...GUIDES.map(g=>['/'+g.slug,'weekly','0.8']),...CITY_PAGES.map(([slug])=>['/'+slug,'daily','0.8']),['/get-around','weekly','0.8'],['/vip','weekly','0.8'],['/advertise','weekly','0.7'],['/for-organisers','weekly','0.9'],['/pricing','weekly','0.8'],['/about','monthly','0.6'],['/contact','monthly','0.5'],['/terms','monthly','0.3'],['/app','weekly','0.7'],['/organiser-app','weekly','0.7'],['/scanner-app','weekly','0.7'],['/check-in-hub','weekly','0.7'],['/deals','daily','0.8'],['/featured','weekly','0.7'],['/refund-policy','monthly','0.4']];
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function publicEventUrls(events,now=Date.now()){
 return [...new Set((events||[]).filter(e=>/^[a-z0-9-]{1,160}$/.test(e?.slug||'')&&e.status==='published'&&!e.public_beta_test&&!e.internal_free_test&&(Date.parse(e.starts_at)>now||Date.parse(e.ends_at)>now)).map(e=>SITE+'/event/'+encodeURIComponent(e.slug)))];
}
export function sitemapXml(eventUrls=[]){
 const rows=[...new Map(PAGES.map(row=>[row[0],row])).values()].map(([path,freq,priority])=>` <url><loc>${SITE}${path}</loc><changefreq>${freq}</changefreq><priority>${priority}</priority></url>`)
  .concat([...new Set(eventUrls)].filter(url=>/^https:\/\/theticketbunker\.com\/event\/[a-z0-9-]{1,160}$/.test(url)).map(url=>` <url><loc>${esc(url)}</loc><changefreq>daily</changefreq><priority>0.7</priority></url>`));
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+rows.join('\n')+'\n</urlset>\n';
}
export default async function handler(req,res){
 if(req.method!=='GET'&&req.method!=='HEAD'){res.setHeader('Allow','GET, HEAD');return res.status(405).end();}
 let urls=[];
 try{urls=await loadPublicEventUrls();}catch{res.setHeader('Retry-After','300');return res.status(503).end();}
 res.setHeader('Content-Type','application/xml; charset=utf-8');res.setHeader('Cache-Control','public, s-maxage=3600, stale-while-revalidate=86400');
 return res.status(200).send(req.method==='HEAD'?'':sitemapXml(urls));
}

// Discovery caps its first page. This read-only endpoint pages through public
// events without loading orders, attendees or payment records.
export async function loadPublicEventUrls(fetcher=fetch,now=Date.now()){
 const events=[];
 for(let page=0;page<45;page++){
  const response=await fetcher('https://www.soundbunker.pt/api/event-sitemap?page='+page,{signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('Event sitemap temporarily unavailable');
  const data=await response.json();
  if(!Array.isArray(data.events))throw Error('Invalid event sitemap response');
  events.push(...data.events);
  if(data.nextPage===null)return publicEventUrls(events,now);
  if(data.nextPage!==page+1)throw Error('Invalid event sitemap page');
 }
 throw Error('Event sitemap needs another shard');
}
