import test from 'node:test';
import assert from 'node:assert/strict';
import {transferQuotes, normaliseTransfers, transferItem, totalPrice, bookingUrl, handleTransferQuotes} from '../api/lib/transfer-quotes.js';
import {transferCard, resultsHtml, mountTransferSearch, AIRPORTS, currencyFor, placeFor} from '../transfer-search.js';

// Made-up answer in the documented shape, for tests only. Never shown to visitors.
const car = (over = {}, price = 54.5) => ({info: {productid: 'p1', transfertime: 35, free_cancellation: 24, maxpax: 4, luggage: 3, perperson: 0, vehicle_type: 'private',
  vehicle_description: 'Sedan, 2022', vehicle_class: 'Standard', type_vehicle: 'Sedan', carImgUrl: 'https://www.intui.travel/img/car.jpg',
  intuiUrlOrderSingle: 'https://www.intui.travel/transfer/order/?id=p1', ...over}, additional: {meet_greet: 1}, pricing: {allprice: price}});
const answer = {status: 'ok', LocationInfo: {AirportName: 'Faro Airport', IntuiUrlTransfersList: 'https://www.intui.travel/transfer/search/?x=1'},
  travelling: [car({productid: 'p2', intuiUrlOrderSingle: 'https://www.intui.travel/transfer/order/?id=p2', vehicle_type: 'shuttle', perperson: 1, type_vehicle: 'Minibus'}, 21),
    car(), car({productid: 'p3', intuiUrlOrderSingle: 'https://evil.example/x'}), car({productid: 'p4', intuiUrlOrderSingle: 'https://www.intui.travel/transfer/order/?id=p4'}, 0)],
  returning: [car({productid: 'r1', intuiUrlOrderSingle: 'https://www.intui.travel/transfer/order/?id=r1'}, 60)]};
const search = {iata: 'FAO', lat: '37.09', lng: '-8.25', when: '2027-01-15T14:00', adults: 2, direction: 'from', currency: 'EUR'};
const now = Date.parse('2026-12-08T12:00:00Z');

test('transfer prices stay off without a key and never call the supplier', async () => {
  let calls = 0;
  assert.deepEqual(await transferQuotes(search, {key: '', fetchImpl: () => { calls++; }}), {enabled: false, quotes: []});
  assert.equal(calls, 0);
});

test('only vehicles with a real price and an intui.travel booking page are kept, cheapest first', () => {
  const {quotes, listUrl, place} = normaliseTransfers(answer, {currency: 'EUR'});
  assert.deepEqual(quotes.map(q => [q.id, q.priceCents]), [['p2', 2100], ['p1', 5450]]);
  assert.equal(quotes[0].title, 'Shared shuttle · Minibus'); assert.equal(quotes[0].perPerson, true);
  assert.equal(quotes[1].title, 'Private transfer · Sedan'); assert.equal(quotes[1].seats, 4); assert.equal(quotes[1].meetGreet, true);
  assert.equal(listUrl, 'https://www.intui.travel/transfer/search/?x=1'); assert.equal(place, 'Faro Airport');
  assert.deepEqual(normaliseTransfers(answer, {currency: 'EUR', direction: 'to'}).quotes.map(q => q.id), ['r1']);
  assert.deepEqual(normaliseTransfers({status: 'wrong_params'}, {}).quotes, []);
  assert.equal(totalPrice({allprice: {EUR: '40.10', GBP: 35}}, 'GBP'), 3500);
  assert.equal(totalPrice({allprice: 'abc'}, 'EUR'), null);
  assert.equal(bookingUrl('http://www.intui.travel/x'), ''); assert.equal(bookingUrl('https://intui.travel.evil.com/x'), '');
  assert.equal(transferItem(car({vehicle_description: 'escort service'}), 'EUR'), null);
});

test('a search sends the documented request, swaps in partner links and stamps when it was checked', async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push([url, JSON.parse(init.body), init.headers]);
    if (url.includes('intui')) return {ok: true, json: async () => answer};
    return {ok: true, json: async () => ({result: {links: [{url: 'https://www.intui.travel/transfer/order/?id=p1', code: 'success', partner_url: 'https://intui.tp.st/abc'},
      {url: 'https://www.intui.travel/transfer/order/?id=p2', code: 'failed', partner_url: ''}]}})};
  };
  const out = await transferQuotes(search, {key: 'k', token: 't', fetchImpl, now});
  assert.equal(seen[0][0], 'https://api.intui.travel/ver1_0/GetAvailCar/');
  assert.deepEqual(seen[0][1], {apikey: 'k', coordinatesType: 'IG', iata: 'FAO', gpsLatR: 37.09, gpsLngR: -8.25, bookingType: 2, adults: 2, childs: 0, infants: 0, childseat: 0, booster: 0,
    currency: 'EUR', lang: 'en', multiprice: 0, arrivalDateTime: '2027-01-15T14:00:00'});
  assert.equal(seen[1][2]['X-Access-Token'], 't'); assert.equal(seen[1][1].marker, 811245); assert.equal(seen[1][1].trs, 606255);
  assert.equal(out.quotes[1].url, 'https://intui.tp.st/abc');            // partner link
  assert.equal(out.quotes[0].url, 'https://www.intui.travel/transfer/order/?id=p2'); // kept when no partner link came back
  assert.equal(out.at, '2026-12-08T12:00:00.000Z'); assert.equal(out.airport, 'Faro Airport');
  assert.doesNotMatch(JSON.stringify(out), /"k"|apikey/);
});

test('bad searches are refused before any supplier call, and supplier errors never leak the request', async () => {
  let calls = 0; const fetchImpl = async () => { calls++; throw Error('https://api.intui.travel/?apikey=SECRET'); };
  for (const bad of [{iata: 'faro'}, {when: '2027-01-15'}, {lat: ''}, {adults: 40}, {currency: 'USD'}, {when: '2020-01-01T10:00'}])
    await assert.rejects(transferQuotes({...search, ...bad}, {key: 'k', fetchImpl, now}), e => e.status === 400);
  assert.equal(calls, 0);
  await assert.rejects(transferQuotes({...search, lat: '38.1'}, {key: 'k', fetchImpl, now}), e => !e.status && !/SECRET/.test(e.message));
});

test('the page endpoint reports on or off with no search, and only answers GET', async () => {
  const res = () => ({h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }});
  const old = process.env.INTUI_API_KEY; delete process.env.INTUI_API_KEY;
  const a = res(); await handleTransferQuotes({method: 'GET', query: {}}, a); assert.deepEqual(a.body, {enabled: false});
  const b = res(); await handleTransferQuotes({method: 'POST', query: {}}, b); assert.equal(b.code, 405);
  if (old) process.env.INTUI_API_KEY = old;
});

test('cards say "from", when the price was checked and who takes the booking', () => {
  const data = {airport: 'Faro Airport', at: '2026-12-08T12:00:00.000Z', listUrl: 'https://www.intui.travel/transfer/search/?x=1', quotes: normaliseTransfers(answer, {currency: 'EUR'}).quotes};
  const html = resultsHtml(data);
  assert.match(html, /<small>From<\/small> <b>€21\.00<\/b><span>for your group, priced per person · checked 8 Dec/);
  assert.match(html, /Book on intui\.travel ↗/); assert.match(html, /rel="sponsored noopener noreferrer"/);
  assert.match(html, /You book and pay on intui\.travel, which confirms the final price before you pay/);
  assert.match(transferCard(data.quotes[1], data.at), /Up to 4 people<\/li><li>3 bags<\/li><li>About 35 min<\/li><li>Free cancellation up to 24h before/);
  assert.match(resultsHtml({quotes: []}), /No transfers found for that trip/);
});

test('the search box stays hidden unless the server says transfer prices are on', async () => {
  const root = {hidden: true, innerHTML: ''};
  assert.equal(await mountTransferSearch(root, {fetchImpl: async () => ({json: async () => ({enabled: false})})}), false);
  assert.equal(root.hidden, true); assert.equal(root.innerHTML, '');
  assert.equal(currencyFor('MAN'), 'GBP'); assert.equal(currencyFor('FAO'), 'EUR');
  assert.equal(placeFor('  Lisbon ')?.[0], 'lisbon'); assert.equal(placeFor('Atlantis'), null);
  assert.equal(new Set(AIRPORTS.map(a => a[0])).size, AIRPORTS.length);
});
