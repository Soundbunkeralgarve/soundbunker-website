import test from 'node:test';
import assert from 'node:assert/strict';
import {unsafeReason,safeListing} from '../api/lib/listing-safety.js';

test('escort and call-girl spam is dropped', () => {
  assert.equal(unsafeReason({title:'Escorts in Lahore 03148606374 Exclusive Woman Escorts Services'}),'adult');
  assert.equal(unsafeReason({title:'Call Girls in Rawalpindi 18+ Hot & Sexy Call Girls'}),'adult');
  assert.equal(unsafeReason({title:'Luxury Escort Services in Islamabad'}),'adult');
  assert.equal(unsafeReason({title:'Book now 0314 860 6374'}),'phone-number');
});

test('sexual content is dropped; swearing in an event name is allowed', () => {
  for (const title of ['ELIXIR - Erotic Cabaret Show','Vespera, Cabaret Erótico','Soirée érotique','Learn the Art of Burlesque Striptease','The Psychology of Fetish & Kink','Naked Life Drawing'])
    assert.equal(unsafeReason({title}),'adult',title);
  for (const title of ["F*CK Me It's Christmas 2026 @ Studio 338","Don't F**k with Disco",'CUNTYROADS - A Live DJ','Laugh Your Ass Off | Comedy Club','No More Bullshit'])
    assert.ok(safeListing({title}),title);
});

test('ordinary events with look-alike words stay', () => {
  for (const title of ['London Christmas Carol & Charles Dickens Walking Tour','Gagged at the Cockatoo Club','Cocktail masterclass','Arsenal v Spurs','Scunthorpe Christmas Market','Cockney Rejects live','Grown & Sexy - Noir et Blanc','Foxes Burlesque Christmas Party','ABBA Bottomless Brunch hosted by FunnyBoyz Drag Queens','Swingers Crazy Golf','Dick Whittington pantomime','Adults Only Christmas Event','26 - 28 November 2026 Troon','In the Bleep Midwinter: Bleep Test / Those Holy / Dierotica'])
    assert.ok(safeListing({title}),title);
});

test('the feed filters every provider before listing, searching or linking', async () => {
  const {readFile} = await import('node:fs/promises');
  const src = await readFile(new URL('../api/partner-feed.js', import.meta.url), 'utf8');
  assert.match(src, /\.\.\.approvedAttractions\(\)\]\.filter\(safeListing\)/);
  assert.match(src, /adventures\.filter\(safeListing\)/);
  assert.match(src, /!safeListing\(item\)/, '/listing/<id> pages refuse blocked listings too');
});

test('Skiddle listings must be in a place we cover; organisers, deals and food deals are checked too', async () => {
  assert.equal(unsafeReason({provider:'skiddle',title:'Comedy night',city:'Lahore',countryCode:'GB'}),'outside-area');
  assert.equal(unsafeReason({provider:'skiddle',title:'Pub crawl',city:'Melbourne',countryCode:'GB'}),'outside-area');
  assert.ok(safeListing({provider:'skiddle',title:'Friday Night Comedy',city:'Dublin',countryCode:'GB'}));
  assert.ok(safeListing({provider:'skiddle',title:'Gig',city:'Troon',postcode:'KA10 6EH',countryCode:'GB'}));
  assert.ok(safeListing({provider:'skiddle',title:'Ibiza opening',city:'Ibiza',countryCode:'ES'}));
  assert.ok(safeListing({provider:'viator',title:'Lisbon food tour',city:'Lisbon'}),'curated partners are not place-checked');
  assert.equal(unsafeReason({title:'Friday social',description:'Private escort services available, call now'}),'adult');
  const {readFile} = await import('node:fs/promises');
  const read = p => readFile(new URL(p, import.meta.url), 'utf8');
  assert.match(await read('../api/partner-offers.js'), /filter\(o => o && safeListing\(o\)\)/);
  assert.match(await read('../api/lib/food-deals.js'), /!safeListing\(item\)\) continue/);
  assert.match(await read('../../api/events.js'), /event\.data\.filter\(e=>safeListing\(\{title:e\.title,venue:e\.venue,organiser:e\.organiser,description:e\.description\}\)/);
});

test('an ended partner listing shows a site page with ways to carry on, not a bare 404', async () => {
  const {readFile} = await import('node:fs/promises');
  const {unavailablePage} = await import('../api/partner-page.js');
  const shell = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const html = unavailablePage(shell);
  assert.match(html, /<h1>This event is no longer on sale\.<\/h1>/);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /href="\/#all-places"/);
  assert.match(html, /<header\b/);
});

test('city and guide page titles stay short enough for search results', async () => {
  const {readFile} = await import('node:fs/promises');
  const city = await readFile(new URL('../api/city-page.js', import.meta.url), 'utf8');
  const guide = await readFile(new URL('../api/city-guide.js', import.meta.url), 'utf8');
  assert.ok(('Things to do in Stoke-on-Trent: events, gigs & days out | TicketBunker').length <= 70);
  assert.match(city, /events, gigs & days out \| TicketBunker`/);
  assert.match(guide, /' city guide: food, nightlife & tips \| TicketBunker'/);
});
