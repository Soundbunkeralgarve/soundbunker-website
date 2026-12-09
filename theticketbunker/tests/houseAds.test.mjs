import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withHouseAds, houseAd, houseAdLink, houseAdImage} from '../lib/houseAds.js';
import {HOUSE_ADS} from '../lib/site.js';

const rows = n => Array.from({length: n}, (_, i) => ({key: 'e' + i}));

test('organiser adverts are spaced out between listings and never sit together', () => {
  const out = withHouseAds(rows(30));
  const at = out.map((r, i) => r.houseAd ? i : -1).filter(i => i >= 0);
  assert.equal(at[0], 5);
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 9);
  assert.ok(!out.at(-1).houseAd, 'never the last row');
  assert.equal(new Set(out.map(r => r.key)).size, out.length, 'every row has its own key');
  assert.equal(withHouseAds(rows(3)).length, 3, 'short lists get none');
  assert.equal(out.filter(r => !r.houseAd).length, 30, 'no listing is replaced');
});

test('adverts use the website wording, open theticketbunker.com and keep merch as coming soon', () => {
  assert.equal(houseAd(0), HOUSE_ADS[0]);
  assert.notEqual(houseAd(0), houseAd(1));
  for (const ad of HOUSE_ADS) {
    assert.match(houseAdLink(ad), /^https:\/\/theticketbunker\.com\/(for-organisers|featured)/);
    assert.match(houseAdImage(ad), /^https:\/\/theticketbunker\.com\/assets\//);
    assert.doesNotMatch(ad.title + ad.text + ad.tag, /printful|on sale now|buy now|bundle|worldwide/i);
  }
  assert.match(HOUSE_ADS.find(a => a.key === 'merch').tag, /coming soon/i);
  const list = readFileSync(new URL('../src/components/SplitList.js', import.meta.url), 'utf8');
  assert.match(list, /item\.houseAd \? <HouseAd/);
  for (const screen of ['TicketScreen', 'TicketsScreen']) assert.doesNotMatch(readFileSync(new URL(`../src/screens/${screen}.js`, import.meta.url), 'utf8'), /HouseAd/, screen + ' stays advert-free');
});
