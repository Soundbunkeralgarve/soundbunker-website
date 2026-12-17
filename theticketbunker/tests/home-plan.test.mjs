import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {placeLinks, elsewhere, ownFirst, HERO_CLIPS, MERCH_ADVERT} from '../lib/home-plan.js';
import {cityRow} from '../lib/listings.js';
import {cityBySlug} from '../lib/site.js';

const site = p => new URL('../../ticketbunker-site/' + p, import.meta.url);

test('the place tiles open the website searches for that place, on the pages that exist', () => {
  const links = placeLinks(cityRow(cityBySlug('algarve')));
  assert.deepEqual(links.map(l => l.key), ['events', 'hotels', 'flights', 'food', 'transfers']);
  assert.equal(links[0].city.slug, 'algarve');
  for (const l of links.slice(1)) {
    const u = new URL(l.url);
    assert.equal(u.origin, 'https://theticketbunker.com');
    assert.ok(existsSync(site(u.pathname.slice(1) + '.html')), u.pathname);
  }
  assert.equal(new URL(links[1].url).searchParams.get('city'), 'Algarve');
  assert.equal(new URL(links[2].url).searchParams.get('from'), 'Algarve');
  assert.deepEqual(placeLinks(null), []);
});

test('the hero film, city photos and merch picture are files the website serves', () => {
  for (const c of HERO_CLIPS) assert.ok(existsSync(site(new URL(c.uri).pathname.slice(1))), c.uri);
  const cities = elsewhere('london');
  assert.equal(cities.length, 10);
  assert.ok(!cities.some(c => c.slug === 'london'));
  for (const c of cities) assert.ok(existsSync(site(new URL(c.image).pathname.slice(1))), c.image);
  assert.ok(existsSync(site(new URL(MERCH_ADVERT.image).pathname.slice(1))));
});

test('TicketBunker tickets lead the home picks', () => {
  assert.deepEqual(ownFirst([{id: 1, source: 'skiddle'}, {id: 2, source: 'ticketbunker'}]).map(i => i.id), [2, 1]);
  const home = readFileSync(new URL('../src/screens/HomeScreen.js', import.meta.url), 'utf8');
  assert.match(home, /ownFirst\(mixTypes/);
  assert.match(home, /<HeroFilm\/>/);
});
