import {readFile} from 'node:fs/promises';
const SITE='https://theticketbunker.com';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeHttps=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}};
export const publicEvent=(event,now=Date.now())=>event?.status==='published'&&!event.public_beta_test&&!event.internal_free_test&&(Date.parse(event.starts_at)>now||Date.parse(event.ends_at)>now);
export function socialMeta(event){
 const url='https://theticketbunker.com/event/'+encodeURIComponent(event.slug);
 const description=[event.venue,event.venue_city,event.description].filter(Boolean).join(' · ').slice(0,250);
 let image='https://theticketbunker.com/brand-icon.png';try{const u=new URL(event.image_url);if(u.protocol==='https:')image=u.href;}catch{}
 return `<title>${esc(event.title)} | TicketBunker</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${esc(url)}"><meta property="og:type" content="website"><meta property="og:site_name" content="TicketBunker"><meta property="og:title" content="${esc(event.title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(image)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(event.title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${esc(image)}">`;
}
export function eventStructuredData(event){
 const url=SITE+'/event/'+encodeURIComponent(event.slug);
 const result={'@context':'https://schema.org','@type':'Event',name:event.title,url,startDate:event.starts_at,
  eventStatus:'https://schema.org/EventScheduled',eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode',
  ...(event.ends_at?{endDate:event.ends_at}:{}),...(event.description?{description:event.description}:{}),
  ...(safeHttps(event.image_url)?{image:[safeHttps(event.image_url)]}:{}),
  ...(event.organiser?{organizer:{'@type':'Organization',name:event.organiser}}:{}),
  location:{'@type':'Place',name:event.venue,address:{'@type':'PostalAddress',...(event.venue_address?{streetAddress:event.venue_address}:{}),...(event.venue_city?{addressLocality:event.venue_city}:{}),...(/^[A-Z]{2}$/.test(event.country_code||'')?{addressCountry:event.country_code}:{})}}};
 // A price alone does not prove stock. Native inventory supplies each tier's
 // remaining allocation, and offers only appear while online sales are enabled.
 const offers=event.paymentsEnabled?(event.tiers||[]).filter(t=>Number.isInteger(t.price_cents)&&t.price_cents>=0&&Number.isInteger(t.remaining)&&t.remaining>=0).map(t=>({'@type':'Offer',name:t.name,url,price:(t.price_cents/100).toFixed(2),priceCurrency:String(event.currency||'eur').toUpperCase(),availability:'https://schema.org/'+(t.remaining>0?'InStock':'SoldOut'),...(Number.isFinite(Date.parse(t.sales_start_at))?{validFrom:t.sales_start_at}:{})})):[];
 if(offers.length)result.offers=offers;
 return result;
}
export function eventHtml(shell,event){
 const place=[event.venue,event.venue_city].filter(Boolean).join(', '),image=safeHttps(event.image_url);
 let when=event.starts_at;try{when=new Intl.DateTimeFormat('en-GB',{dateStyle:'full',timeStyle:'short',timeZone:event.venue_timezone||'Europe/Lisbon'}).format(new Date(event.starts_at));}catch{}
 const summary=`<header class="event-heading"><h1>${esc(event.title)}</h1>${event.organiser?`<p>Presented by ${esc(event.organiser)}</p>`:''}</header><div class="event-main">${image?`<img class="event-poster" src="${esc(image)}" alt="${esc(event.title)} event poster" fetchpriority="high">`:''}<section class="event-section"><h2>Venue &amp; times</h2><p>${esc(place)}</p><p>${esc(when)}</p></section>${event.description?`<section class="event-section"><h2>About the event</h2><p>${esc(event.description).replace(/\r?\n/g,'<br>')}</p></section>`:''}<p><a href="#tickets">Choose tickets</a></p><noscript><p>Enable JavaScript to choose tickets and book this event.</p></noscript></div>`;
 const cleaned=shell.replace(/<meta\b[^>]*name=["']robots["'][^>]*>/gi,'').replace(/<title>[\s\S]*?<\/title>/gi,'').replace(/<meta\b[^>]*(?:name=["'](?:description|twitter:[^"']+)["']|property=["']og:[^"']+["'])[^>]*>/gi,'').replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi,'');
 return cleaned.replace('</head>',socialMeta(event)+`<script type="application/ld+json">${JSON.stringify(eventStructuredData(event)).replace(/</g,'\\u003c')}</script></head>`)
  .replace(/(<main\b[^>]*id="event-root"[^>]*>)[\s\S]*?(<\/main>)/,(_,open,close)=>open+summary+close);
}
export default async function handler(req,res){
 if(req.method!=='GET'&&req.method!=='HEAD'){res.setHeader('Allow','GET, HEAD');return res.status(405).end();}
 const slug=typeof req.query.slug==='string'?req.query.slug:'';
 try{
  const [shell,response]=await Promise.all([readFile(new URL('../event.html',import.meta.url),'utf8'),fetch('https://www.soundbunker.pt/api/events?slug='+encodeURIComponent(slug),{signal:AbortSignal.timeout(10000)})]);
  if(!response.ok)throw Error('Event catalogue unavailable');
  const data=await response.json();
  const event=(data.events||[]).find(e=>e.slug===slug&&publicEvent(e));
  let html=shell;
  if(event)html=eventHtml(shell,event);
  else html=shell.replace('</head>','<meta name="robots" content="noindex"></head>');
  res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','no-store');
  return res.status(event?200:404).send(req.method==='HEAD'?'':html);
 }catch{res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','no-store');return res.status(503).send(req.method==='HEAD'?'':'<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Event temporarily unavailable | TicketBunker</title><main><h1>Event details are temporarily unavailable</h1><p>Please refresh in a moment.</p><a href="/">Find events</a></main></html>');}
}
