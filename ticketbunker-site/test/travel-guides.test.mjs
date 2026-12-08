import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {directoryProviders,tripDestination,tripDates} from '../travel-directory.js';
import {tripOptions,awinLink} from '../trip-partners.js';
import {GUIDES} from '../guide-content.js';
import {guideProviders,providerCards,tripSummary,nextWeekend} from '../trip-guides.js';
import {sitemapXml} from '../api/sitemap.js';
import {CITY_PAGES} from '../city-places.js';
const read = p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const expediaOf = list=>list.find(p=>p.id==='expedia-hotels');
test('hotel destinations infer countries, preserve accents and encode input as data',()=>{
  assert.equal(tripDestination('','Málaga').country,'ES');
  const u=new URL(expediaOf(directoryProviders('stay','PT','Lisbon & Sintra')).url);
  assert.equal(u.searchParams.get('address'),'Lisbon & Sintra, Portugal');
  assert.equal(tripDestination('xx','London\n').city,'London');
  assert.equal(new URL(expediaOf(directoryProviders('stay','','London')).url).searchParams.get('address'),'London, United Kingdom');
});
test('shared travel searches work on native engines without Intl.DisplayNames',async()=>{
  const original=Intl.DisplayNames;
  try{
    Intl.DisplayNames=undefined;
    const {tripDestination:destination,directoryProviders:providers}=await import('../travel-directory.js?without-display-names');
    assert.equal(destination('','London').search,'London, GB');
    assert.equal(new URL(providers('stay','PT','Lisbon').find(p=>p.id==='expedia-hotels').url).searchParams.get('address'),'Lisbon, PT');
  }finally{Intl.DisplayNames=original;}
});
test('dining adapts to countries without inventing a nationwide discount',()=>{
  assert.equal(new URL(directoryProviders('eat','PT','Lisbon')[0].url).hostname,'www.thefork.pt');
  assert.equal(directoryProviders('eat','DE','Berlin').length,1);
  assert.equal(new URL(directoryProviders('eat','DE','Berlin')[0].url).hostname,'www.google.com');
});
test('only individually approved and country-matching affiliate entries gain tracking',()=>{
  const providers=[['stay','Approved',['GB'],true,()=>awinLink(16634,'https://www.hotel.info/')],['stay','Pending',['GB'],false,()=>awinLink(1,'https://example.com/')]];
  const gb=tripOptions('GB','London',{providers}).flatMap(o=>o.partners);
  assert.ok(gb.find(p=>p.name==='Approved'&&p.commercial==='affiliate'));
  assert.ok(!gb.some(p=>p.name==='Pending'));
  assert.ok(!tripOptions('FR','Paris',{providers}).flatMap(o=>o.partners).some(p=>p.name==='Approved'));
});
test('travel guide offers the verified Trip.com flight link without enabling its other products',()=>{
  const items=guideProviders('travel','PT','Lisbon');
  const trip=items.find(p=>p.name==='Search flights on Trip.com');
  assert.equal(trip.category,'Flights');
  assert.equal(trip.url,'https://www.trip.com/flights?Allianceid=11489066&SID=336945869&trip_sub1=&trip_sub3=D21530259');
  assert.match(providerCards([trip]),/rel="sponsored noopener noreferrer"/);
  for(const kind of ['car','eat','transfer'])assert.ok(!guideProviders(kind,'PT','Lisbon').some(p=>new URL(p.url).hostname==='www.trip.com'));
  // Hotels and Flight + Hotel are approved too: tracked, sponsored and on Lisbon's own Trip.com ID.
  const stays=guideProviders('stay','PT','Lisbon').filter(p=>new URL(p.url).hostname==='www.trip.com');
  assert.deepEqual(stays.map(p=>p.id),['tripcom-hotels','tripcom-packages']);
  for(const p of stays){const u=new URL(p.url);assert.equal(p.commercial,'affiliate');assert.equal(u.searchParams.get('Allianceid'),'11489066');assert.equal(u.searchParams.get('SID'),'336945869');}
  assert.equal(new URL(stays[0].url).searchParams.get('city'),'1231');
  assert.match(providerCards(stays),/rel="sponsored noopener noreferrer"/);
});
test('guide consumers invalidate cached parent scripts and render the approved flight link before JavaScript',()=>{
  const guideVersion=/trip-partners\.js\?v=([^']+)/.exec(read('trip-guides.js'))[1];
  const builderVersion=/trip-partners\.js\?v=([^']+)/.exec(read('trip-builder.js'))[1];
  const generator=readFileSync(new URL('../../scripts/build-ticketbunker-guides.mjs',import.meta.url),'utf8');
  assert.ok(generator.includes('trip-guides.js?v='+guideVersion));
  assert.ok(generator.includes('trip-builder.js?v='+builderVersion));
  for(const slug of ['travel','plan-your-trip','hotels','car-hire','restaurants','vip-transfers','stag-hen-weekends']){
    const html=read(slug+'.html');
    assert.ok(html.includes('trip-guides.js?v='+guideVersion),slug+' must request the updated cached parent module');
    assert.equal(html.includes('<h3>Search flights on Trip.com</h3>'),['travel','plan-your-trip','stag-hen-weekends'].includes(slug));
  }
  assert.ok(read('plan-your-trip.html').includes('trip-builder.js?v='+builderVersion));
});
test('all travel hubs have real server-rendered provider links, unique canonicals and sitemap entries',()=>{
  const xml=sitemapXml();
  for(const g of GUIDES){
    const html=read(g.slug+'.html');
    assert.ok(html.includes('rel="canonical" href="https://theticketbunker.com/'+g.slug+'"'));
    assert.equal((html.match(/<h1>/g)||[]).length,1);
    assert.ok(guideProviders(g.kind,'GB','London').length>0);
    assert.match(html,/target="_blank" rel="noopener noreferrer"/);
    assert.ok(xml.includes('https://theticketbunker.com/'+g.slug+'</loc>'));
    assert.match(html,/application\/ld\+json/);
    assert.doesNotMatch(html,/guaranteed savings|guaranteed lowest|approved partner/i);
  }
  assert.match(providerCards([{name:'<script>',url:'https://example.com/?a=1&b=2',category:'A&B',commercial:'direct'}]),/&lt;script&gt;/);
});
test('all destination guides are linked from the directory and discoverable in the sitemap',()=>{
  const html=read('city-guides.html'),xml=sitemapXml();
  for(const [slug] of CITY_PAGES){assert.ok(html.includes('href="/guides/'+slug+'"'));assert.ok(xml.includes('/guides/'+slug+'</loc>'));}
});
test('hotel and car searches open the provider on the chosen dates, guests and rooms',()=>{
  const trip={from:'2026-12-11',to:'2026-12-13',adults:'5',rooms:'2'};
  // Expedia and Booking.com are reached through Stay22's tracked links, so they earn too.
  const [expedia,booking]=directoryProviders('stay','PT','Lisbon',trip).filter(p=>/stay22/.test(p.url)).map(p=>new URL(p.url));
  assert.equal(expedia.origin+expedia.pathname,'https://www.stay22.com/allez/expedia');assert.equal(expedia.searchParams.get('aid'),'theticketbunker');
  assert.equal(expedia.searchParams.get('checkin'),'2026-12-11');assert.equal(expedia.searchParams.get('checkout'),'2026-12-13');assert.equal(expedia.searchParams.get('adults'),'5');
  assert.equal(booking.pathname,'/allez/booking');assert.equal(booking.searchParams.get('address'),'Lisbon, Portugal');
  assert.equal(booking.searchParams.get('checkin'),'2026-12-11');assert.equal(booking.searchParams.get('adults'),'5');
  assert.ok(directoryProviders('stay','PT','Lisbon',trip).every(p=>p.commercial==='affiliate'),'every hotel link earns');
  const carEntry=directoryProviders('car','PT','Lisbon',{from:'2026-12-11',to:'2026-12-14',pickup:'18:30',dropoff:'09:00'})[0],car=new URL(carEntry.url);
  assert.equal(carEntry.commercial,'affiliate');assert.equal(car.pathname,'/allez/expedia');assert.equal(car.searchParams.get('category'),'car');
  assert.equal(car.searchParams.get('address'),'Lisbon, Portugal');assert.equal(car.searchParams.get('checkin'),'2026-12-11');assert.equal(car.searchParams.get('checkout'),'2026-12-14');
  // Bad input never reaches the provider.
  const bad=new URL(expediaOf(directoryProviders('stay','GB','London',{from:'2026-12-13',to:'2026-12-11',adults:'99',rooms:'x'})).url);
  assert.equal(bad.searchParams.get('checkout'),null);assert.equal(bad.searchParams.get('adults'),null);
  assert.deepEqual(tripDates({from:'2026-12-11',to:'2026-12-13',adults:1,rooms:4}),{from:'2026-12-11',to:'2026-12-13',nights:2,adults:1,rooms:1,pickup:'',dropoff:''});
  assert.equal(tripSummary('stay',trip),'Fri 11 Dec → Sun 13 Dec · 2 nights · 5 adults · 2 rooms');
  assert.deepEqual(nextWeekend(new Date('2026-11-25T10:00:00Z')),{from:'2026-11-27',to:'2026-11-29'});
  assert.equal(new URL(expediaOf(tripOptions('GB','London',{trip}).find(o=>o.kind==='stay').partners).url).searchParams.get('checkin'),'2026-12-11');
  for(const page of ['hotels','car-hire'])assert.match(read(page+'.html'),/name="from" type="date"[\s\S]*name="to" type="date"/);
});
