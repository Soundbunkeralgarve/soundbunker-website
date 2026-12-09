import test from 'node:test';
import assert from 'node:assert/strict';
import {STAY22_AID, hotelMapOn, stayMapSrc, showHotelMap} from '../hotel-map.js';
import {hotelCard} from '../travel-page.js';

test('the hotel map stays off until a real affiliate ID is set, and never ships the demo ID', () => {
  assert.equal(hotelMapOn(''), false);
  assert.equal(hotelMapOn('demo_affiliate_id'), false);
  assert.equal(hotelMapOn('bad id!'), false);
  assert.equal(hotelMapOn('theticketbunker'), true);
  assert.notEqual(STAY22_AID, 'demo_affiliate_id');
  assert.equal(stayMapSrc({aid: '', lat: 53.48, lng: -2.24}), '');
});

test('the map address carries the place, stay, guests and currency, and nothing personal', () => {
  const src = stayMapSrc({aid: 'tb', lat: 53.4808, lng: -2.2426, checkin: '2027-01-15', checkout: '2027-01-17', adults: 2, currency: 'gbp', campaign: 'Hotels Search'});
  const u = new URL(src);
  assert.equal(u.origin + u.pathname, 'https://www.stay22.com/embed/gm');
  assert.deepEqual(Object.fromEntries(u.searchParams), {aid: 'tb', lat: '53.48080', lng: '-2.24260', checkin: '2027-01-15', checkout: '2027-01-17', adults: '2', rooms: '1',
    currency: 'GBP', campaign: 'hotels-search', zoom: '13', ljs: 'en', mapstyle: 'dark', maincolor: '00e0a6', viewmode: 'all', scroll: 'disabled', listviewexpand: 'true', hidecheckinout: 'true', hideguestpicker: 'true', hidemodeswitcher: 'true', hidefooter: 'true'});
  // A typed town is used when there are no coordinates; bad dates and odd currencies are left out.
  const typed = new URL(stayMapSrc({aid: 'tb', address: ' Whitby ', checkin: '2027-01-17', checkout: '2027-01-15', currency: 'usd', wide: false}));
  assert.equal(typed.searchParams.get('address'), 'Whitby');
  assert.equal(typed.searchParams.has('checkin'), false); assert.equal(typed.searchParams.has('currency'), false);
  assert.equal(typed.searchParams.get('viewmode'), 'map');
  assert.equal(stayMapSrc({aid: 'tb'}), '');
  assert.equal(stayMapSrc({aid: 'tb', lat: 200, lng: 0}), '');
});

test('the map block names who takes the booking and escapes the place name', () => {
  const box = {innerHTML: ''}, doc = {getElementById: () => ({}), defaultView: {innerWidth: 1200}};
  assert.equal(showHotelMap(box, {aid: 'tb', address: 'Leeds', label: '<b>Leeds</b>', adults: 2}, {doc}), true);
  assert.match(box.innerHTML, /Places to stay near <em>&lt;b&gt;Leeds&lt;\/b&gt;<\/em>/);
  assert.match(box.innerHTML, /finish the booking and pay with that provider/);
  assert.match(box.innerHTML, /They confirm the final price before you pay/);
  assert.equal(showHotelMap(box, {aid: '', address: 'Leeds'}, {doc}), false);
});

test('city cards keep the Trip.com link, and offer the on-site map only when it is on', () => {
  const trip = {from: '2027-01-15', to: '2027-01-17', adults: 2};
  assert.match(hotelCard('london', trip), /class="tp-go" href="https:\/\/www\.trip\.com\/hotels\/list/);
  const on = hotelCard('london', trip, {onSite: true});
  assert.match(on, /<button type="button" class="tp-go" data-map-city="london">See hotels &amp; prices<\/button>/);
  assert.match(on, /class="tp-alt" href="https:\/\/www\.trip\.com\/hotels\/list/);
});

test('under each block the visitor gets everything else for the place, and the same stay on other tracked sites', async () => {
  const {placeOptions, alsoCompare} = await import('../travel-page.js');
  const place = {slug: 'algarve', name: 'Algarve', country: 'PT'};
  const html = placeOptions(place, 'hotels');
  assert.match(html, /Everything else in Algarve/);
  assert.deepEqual([...html.matchAll(/data-more="([a-z]+)"/g)].map(m => m[1]), ['events', 'flights', 'transfers', 'food', 'cars', 'trains', 'around']);
  assert.ok([...html.matchAll(/href="([^"]+)"/g)].every(m => m[1].startsWith('/')), 'all on our own pages');
  assert.match(html, /href="\/flights\?from=Algarve#flights"/);
  assert.equal(placeOptions(null), '');
  const also = alsoCompare('lisbon', {from: '2027-01-15', to: '2027-01-17', adults: 2});
  assert.match(also, /Trip\.com ↗/); assert.match(also, /stay22\.com\/allez\/booking\?aid=theticketbunker&amp;address=Lisbon%2C\+PT&amp;checkin=2027-01-15/);
  assert.match(also, /stay22\.com\/allez\/expedia/);
  for (const a of also.match(/<a [^>]+>/g)) assert.match(a, /rel="sponsored noopener noreferrer"/);
  assert.equal(alsoCompare('', {}), '');
});

test('the hotel block shows the map and, under it, the actual list of places from the same search', () => {
  const box = {innerHTML: ''}, doc = {getElementById: () => ({}), defaultView: {innerWidth: 390}};
  assert.equal(showHotelMap(box, {aid: 'tb', lat: 37.09, lng: -8.25, label: 'Algarve', checkin: '2027-01-15', checkout: '2027-01-17', adults: 2, currency: 'eur'}, {doc}), true);
  const frames = [...box.innerHTML.matchAll(/<iframe class="hm-frame (hm-\w+)"[^>]*src="([^"]+)"/g)].map(m => [m[1], new URL(m[2].replaceAll('&amp;', '&'))]);
  assert.deepEqual(frames.map(f => [f[0], f[1].searchParams.get('viewmode')]), [['hm-map', 'map'], ['hm-list', 'listview']]);
  // listviewexpand=false empties Stay22's list, so the map and list frames never carry that setting.
  assert.ok(frames.every(f => !f[1].searchParams.has('listviewexpand')));
  for (const key of ['aid', 'lat', 'lng', 'checkin', 'checkout', 'adults', 'currency']) assert.equal(frames[0][1].searchParams.get(key), frames[1][1].searchParams.get(key), key + ' matches in both');
  assert.match(box.innerHTML, /Hotels and places to stay near Algarve/);
});

test('children and rooms chosen on our page are carried into the map and the list', () => {
  const u = new URL(stayMapSrc({aid: 'tb', lat: 37.09, lng: -8.25, checkin: '2027-01-15', checkout: '2027-01-17', adults: 2, children: 2, rooms: 2, view: 'listview'}));
  assert.equal(u.searchParams.get('children'), '2'); assert.equal(u.searchParams.get('rooms'), '2'); assert.equal(u.searchParams.get('adults'), '2');
  assert.equal(new URL(stayMapSrc({aid: 'tb', lat: 37.09, lng: -8.25, children: 0})).searchParams.has('children'), false);
  const box = {innerHTML: ''}, doc = {getElementById: () => ({}), defaultView: {innerWidth: 390}};
  showHotelMap(box, {aid: 'tb', lat: 37.09, lng: -8.25, label: 'Algarve', adults: 2, children: 1, rooms: 2}, {doc});
  assert.match(box.innerHTML, /2 adults · 1 child · 2 rooms/);
  assert.match(box.innerHTML, /Set your dates, guests and rooms above first/);
});

test('the hotel list shows only the hotel cards: our own form does the searching', () => {
  const u = new URL(stayMapSrc({aid: 'tb', lat: 51.5, lng: -0.12, view: 'listview'}));
  for (const k of ['hidesearchbar', 'hidefilters', 'hidecheckinout', 'hideguestpicker']) assert.equal(u.searchParams.get(k), 'true', k);
});
