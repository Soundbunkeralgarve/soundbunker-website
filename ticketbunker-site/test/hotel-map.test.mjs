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
    currency: 'GBP', campaign: 'hotels-search', zoom: '13', ljs: 'en', mapstyle: 'dark', maincolor: '00e0a6', viewmode: 'all', listviewexpand: 'true', scroll: 'disabled'});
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
  assert.match(box.innerHTML, /book and pay with that provider/);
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
