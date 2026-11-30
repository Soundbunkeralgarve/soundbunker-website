import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {sitemapXml,loadPublicEventUrls,publicEventUrls} from '../api/sitemap.js';
import {eventHtml,eventStructuredData,publicEvent} from '../api/event-page.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const NOW=Date.parse('2026-11-30T12:00:00Z');
const event={slug:'live-night',title:'Live <Night>',status:'published',starts_at:'2026-12-10T21:00:00Z',ends_at:'2026-12-11T01:00:00Z',venue:'The Hall',venue_city:'London',country_code:'GB',venue_timezone:'Europe/London',organiser:'A & B Events',description:'An evening of live music.',image_url:'https://example.com/poster.jpg',currency:'gbp',paymentsEnabled:true,tiers:[{name:'General',price_cents:1500,remaining:10},{name:'Early bird',price_cents:1000,remaining:0}]};
test('all canonical public fixed pages are listed once, with private and preview pages excluded',()=>{
 const urls=[...sitemapXml().matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
 assert.equal(urls.length,new Set(urls).size);
 for(const file of readdirSync(new URL('../',import.meta.url)).filter(f=>f.endsWith('.html'))){
  const html=read(file);
  if(/<meta[^>]+noindex/i.test(html))continue;
  const canonical=html.match(/<link[^>]+(?:rel="canonical"[^>]+href="([^"]+)"|href="([^"]+)"[^>]+rel="canonical")/i);
  if(canonical)assert.ok(urls.includes(canonical[1]||canonical[2]),file);
 }
 for(const path of ['/account','/organiser','/event-preview','/support','/control-room','/event-ticket'])assert.ok(!urls.includes('https://theticketbunker.com'+path),path);
});
test('public app landing pages are not blocked by private path prefixes, and private shells remain noindex',()=>{
 const robots=read('robots.txt');
 const rules=[...robots.matchAll(/^Disallow:\s*(\S+)/gm)].map(m=>m[1]);
 for(const path of ['/organiser-app','/scanner-app','/app','/check-in-hub'])assert.ok(!rules.some(rule=>path.startsWith(rule)),path);
 for(const path of ['account','organiser','event-ticket','checkout-complete','control-room'])assert.match(read(path+'.html'),/<meta[^>]+noindex/i,path);
 assert.ok(rules.includes('/api/'),'API and attachment endpoints stay out of crawling');
});
test('native sitemap follows subsequent pages beyond the discovery cap and fails instead of publishing partial results',async()=>{
 const pages=[];
 const fetcher=async url=>{const page=Number(new URL(url).searchParams.get('page'));pages.push(page);return {ok:true,json:async()=>({events:Array.from({length:page?2:1000},(_,i)=>({...event,slug:'event-'+(page*1000+i)})),nextPage:page?null:1})};};
 const urls=await loadPublicEventUrls(fetcher,NOW);
 assert.equal(urls.length,1002);assert.deepEqual(pages,[0,1]);
 await assert.rejects(loadPublicEventUrls(async url=>new URL(url).searchParams.get('page')==='0'?{ok:true,json:async()=>({events:[event],nextPage:1})}:{ok:false},NOW));
 assert.deepEqual(publicEventUrls([event,{...event,slug:'../private'},{...event,public_beta_test:true},{...event,internal_free_test:true}],NOW),['https://theticketbunker.com/event/live-night']);
});
test('ongoing public events stay discoverable until their recorded finish',()=>{
 const ongoing={...event,starts_at:'2026-11-29T21:00:00Z',ends_at:'2026-12-01T01:00:00Z'};
 assert.equal(publicEvent(ongoing,NOW),true);
 assert.equal(publicEvent({...ongoing,ends_at:'2026-11-30T01:00:00Z'},NOW),false);
 assert.equal(publicEvent({...ongoing,public_beta_test:true},NOW),false);
 assert.equal(publicEventUrls([ongoing],NOW).length,1);
});
test('native event HTML includes crawlable event facts and one set of metadata before scripts run',()=>{
 const html=eventHtml(read('event.html'),event);
 for(const value of ['Live &lt;Night&gt;','A &amp; B Events','The Hall, London','An evening of live music.'])assert.ok(html.includes(value),value);
 assert.doesNotMatch(html,/Loading event details/);
 assert.doesNotMatch(html,/<meta[^>]+noindex/i);
 assert.match(read('event.html'),/<meta[^>]+noindex/i);
 assert.equal((html.match(/<title>/g)||[]).length,1);
 assert.equal((html.match(/name="description"/g)||[]).length,1);
 assert.equal((html.match(/rel="canonical"/g)||[]).length,1);
 const json=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(json.name,event.title);assert.equal(json.organizer.name,event.organiser);
 assert.equal(json.eventStatus,'https://schema.org/EventScheduled');
 assert.equal(json.offers[0].availability,'https://schema.org/InStock');
 assert.equal(json.offers[1].availability,'https://schema.org/SoldOut');
 assert.equal(json.offers[0].price,'15.00');
 assert.ok(!Object.hasOwn(json.offers[0],'validFrom'),'an unknown on-sale date is not fabricated');
});
test('event markup does not invent a host, stock, artwork or sale date to satisfy optional fields',()=>{
 const json=eventStructuredData({...event,organiser:'',image_url:'javascript:alert(1)',paymentsEnabled:false});
 assert.ok(!json.organizer);assert.ok(!json.image);assert.ok(!json.offers);
 assert.ok(!eventStructuredData({...event,tiers:[{name:'Unknown stock',price_cents:1000}]}).offers);
 const html=eventHtml(read('event.html'),{...event,description:'Text </script><script>alert(1)</script>'});
 assert.doesNotMatch(html,/<script>alert\(1\)<\/script>/);
});
