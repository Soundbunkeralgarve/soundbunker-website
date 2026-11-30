import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withCity} from '../home-hub.js';
import {viatorTransportProviders} from '../travel-directory.js';

test('ticket search leads the homepage and travel has one clear menu', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(page.indexOf('class="hero hero-sales"') < page.indexOf('id="big-four"'), 'event search comes before the travel menu');
  const menu = page.slice(page.indexOf('id="big-four"'), page.indexOf('id="all-places"'));
  for (const route of ['/flights', '/hotels', '/packages', '/trains', '/restaurants']) assert.ok(menu.includes(`href="${route}"`), route);
  assert.doesNotMatch(menu, /Live fares|Real deals|Search any journey/);
  assert.match(page, /id="place-country"/);
  assert.match(page, /id="place-map"/);
  assert.match(page, /id="mood-grid"/);
  assert.doesNotMatch(page, /data-hub-tab=|What are you planning\?|class="trip-explore"/);
  const rails = page.slice(page.indexOf('<div id="rails"'));
  assert.ok(rails.indexOf('id="rail-near"') < rails.indexOf('id="top10"') && rails.indexOf('id="top10"') < rails.indexOf('id="spotlight"'), 'near you, then top 10, in the prime spots');
  assert.equal(withCity('/travel#flights', 'Faro'), '/travel?city=Faro#flights');
  assert.equal(withCity('/hotels', ''), '/hotels');
  const vip = viatorTransportProviders('PT', 'Lisbon').map(p => p.serviceLabel);
  assert.ok(vip.includes('Helicopter flights') && vip.includes('Private jets & charter flights') && vip.includes('Boats & yacht charters'));
});
