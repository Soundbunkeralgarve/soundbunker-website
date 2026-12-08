import test from 'node:test';
import assert from 'node:assert/strict';
import {closestPlace, placeLinks, shouldGoToPlace, barHtml} from '../my-place.js';
import {whereFrom, handleWhere} from '../api/lib/where.js';

test('the closest place we cover is found for a position, and nowhere is forced on far-away visitors', () => {
  assert.equal(closestPlace(53.48, -2.24).slug, 'manchester');
  assert.equal(closestPlace(38.72, -9.14).slug, 'lisbon');
  assert.equal(closestPlace(40.71, -74.0), null, 'New York is not near any place we cover');
  assert.equal(closestPlace('', ''), null); assert.equal(closestPlace(200, 0), null);
});

test('everything for a place is linked on our own pages, around the visitor when their exact position is known', () => {
  const place = {slug: 'manchester', name: 'Manchester', country: 'GB'};
  assert.deepEqual(placeLinks(place).map(l => l[0]), ['events', 'hotels', 'transfers', 'flights', 'food', 'around', 'esim']);
  assert.ok(placeLinks(place).filter(l => l[0] !== 'esim').every(l => l[2].startsWith('/')));
  // The eSIM offer is the one partner link in the row: tracked and marked as sponsored.
  assert.equal(placeLinks(place).at(-1)[2], 'https://airalo.tpx.lv/bdYFzbbP');
  assert.equal(placeLinks(place)[1][2], '/hotels?city=Manchester&country=GB');
  const near = placeLinks(place, {lat: 53.4801, lng: -2.2401});
  assert.equal(near[1][1], 'Hotels near me');
  assert.equal(near[1][2], '/hotels?lat=53.48010&lng=-2.24010&near=you&city=Manchester&country=GB');
});

test('only the plain homepage moves to the visitor’s place, never a search, a shared link or a crawler', () => {
  assert.equal(shouldGoToPlace({pathname: '/'}), true);
  assert.equal(shouldGoToPlace({pathname: '/', search: '?choose=1'}), false);
  assert.equal(shouldGoToPlace({pathname: '/', search: '?q=oasis'}), false);
  assert.equal(shouldGoToPlace({pathname: '/', hash: '#all-places'}), false);
  assert.equal(shouldGoToPlace({pathname: '/hotels'}), false);
  assert.equal(shouldGoToPlace({pathname: '/', agent: 'Mozilla/5.0 (compatible; Googlebot/2.1)'}), false);
  assert.equal(shouldGoToPlace({pathname: '/', webdriver: true}), false);
});

test('the bar is one quiet line: the place, a way to change it, exact location and the eSIM offer', () => {
  const html = barHtml({slug: 'leeds', name: '<Leeds>', country: 'GB'}, {source: 'approx'});
  assert.match(html, /Near you: <em>&lt;Leeds&gt;<\/em>/);
  assert.match(html, /href="\/\?choose=1#all-places">Change<\/a>/);
  assert.match(html, /data-mp-exact>Use my exact location</);
  assert.match(html, /class="mp-esim" href="https:\/\/airalo\.tpx\.lv\/bdYFzbbP" target="_blank" rel="sponsored noopener noreferrer"/);
  assert.doesNotMatch(html, /mp-links|mp-btn/, 'no rows of buttons at the top');
  assert.doesNotMatch(barHtml({slug: 'leeds', name: 'Leeds', country: 'GB'}, {source: 'chosen'}), /Near you/);
  assert.match(barHtml(null), /Where are you\?/);
});

test('the rough position comes only from the network headers, rounded, and is never cached', () => {
  assert.deepEqual(whereFrom({'x-vercel-ip-latitude': '53.48123', 'x-vercel-ip-longitude': '-2.24567', 'x-vercel-ip-country': 'GB', 'x-forwarded-for': '1.2.3.4'}), {lat: 53.48, lng: -2.25, country: 'GB'});
  assert.deepEqual(whereFrom({}), {}); assert.deepEqual(whereFrom({'x-vercel-ip-latitude': 'abc', 'x-vercel-ip-longitude': '1'}), {});
  const res = {h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }};
  handleWhere({method: 'GET', headers: {}}, res);
  assert.equal(res.h['Cache-Control'], 'private, no-store'); assert.deepEqual(res.body, {});
});

test('every page can start from the visitor’s saved place; a bad or missing value falls back safely', async () => {
  const {savedPlace, savedPoint} = await import('../saved-place.js');
  const store = v => ({getItem: () => v});
  assert.deepEqual(savedPlace(store('{"slug":"algarve","source":"approx"}')), {slug: 'algarve', name: 'Algarve', country: 'PT'});
  assert.equal(savedPlace(store('{"slug":"atlantis"}')), null);
  assert.equal(savedPlace(store('not json')), null); assert.equal(savedPlace(store(null)), null);
  assert.deepEqual(savedPoint(store('{"lat":37.1,"lng":-8.0}')), {lat: 37.1, lng: -8});
  assert.equal(savedPoint(store('{"lat":"x"}')), null);
});

test('nothing the server loads is imported with a ?v= version (the host cannot bundle those and the page fails)', async () => {
  const {readFileSync, existsSync, readdirSync} = await import('node:fs');
  const {dirname, resolve} = await import('node:path');
  const {fileURLToPath} = await import('node:url');
  const root = fileURLToPath(new URL('../', import.meta.url)), seen = new Set(), bad = [];
  const walk = file => {
    if (seen.has(file) || !existsSync(file)) return; seen.add(file);
    for (const m of readFileSync(file, 'utf8').matchAll(/(?:import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]|import\s*['"](\.[^'"]+)['"]/g)) {
      const spec = m[1] || m[2];
      if (spec.includes('?')) bad.push(file.replace(root, '') + ' -> ' + spec);
      walk(resolve(dirname(file), spec.split('?')[0]));
    }
  };
  for (const f of readdirSync(resolve(root, 'api')).filter(f => f.endsWith('.js'))) walk(resolve(root, 'api', f));
  assert.ok(seen.size > 20, 'the walk found the server files');
  assert.deepEqual(bad, []);
});

test('the Events tile leads the row and points at the visitor’s own place', async () => {
  const {eventsTile} = await import('../my-place.js');
  assert.match(eventsTile({slug: 'algarve', name: 'Algarve', country: 'PT'}), /class="bf4 bf4-events" href="\/algarve#city-hub"[\s\S]*<b>Events<\/b><small>Everything on in Algarve</);
  assert.match(eventsTile(null), /href="\/#discover"/);
});
