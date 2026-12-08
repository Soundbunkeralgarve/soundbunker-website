import test from 'node:test';
import assert from 'node:assert/strict';
import {HOUSE_ADS, houseCard, houseBanner, withHouseCards} from '../house-ads.js';

test('house adverts are spaced out and never sit together', () => {
  const out = withHouseCards(Array.from({length: 30}, (_, i) => 'L' + i));
  const ads = out.map((c, i) => c.includes('data-house-ad') ? i : -1).filter(i => i >= 0);
  assert.equal(ads[0], 5);
  for (let i = 1; i < ads.length; i++) assert.ok(ads[i] - ads[i - 1] >= 9);
  assert.ok(!out.at(-1).includes('data-house-ad'), 'never the last card');
  assert.deepEqual(withHouseCards(['a', 'b', 'c']), ['a', 'b', 'c']);
});

test('house adverts are our own, link to our pages and keep to the wording rules', () => {
  const all = HOUSE_ADS.map((_, i) => houseCard(i) + houseBanner(i)).join('');
  assert.match(all, /TicketBunker · for organisers/);
  assert.ok(HOUSE_ADS.every(a => a.href.startsWith('/for-organisers') || a.href === '/featured'));
  assert.ok(!/target="_blank"|rel="sponsored"/.test(all));
  assert.doesNotMatch(all, /printful|on sale now|buy now|bundle|worldwide/i);
  const merch = HOUSE_ADS.find(a => a.key === 'merch');
  assert.match(merch.tag, /coming soon/i);
  assert.notEqual(houseCard(0), houseCard(1), 'the message varies');
});
