import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {elsewhereHtml, ownFirst, ELSEWHERE} from '../elsewhere.js';

test('other-city cards open real city pages with real photos, and skip the city you are in', () => {
  const html = elsewhereHtml('london');
  assert.ok(!html.includes('href="/london#'));
  const links = [...html.matchAll(/href="\/([a-z-]+)#city-hub"/g)].map(m => m[1]);
  assert.equal(links.length, 10);
  for (const slug of links) assert.ok(existsSync(new URL(`../assets/city-photos/pdf/${slug}.jpg`, import.meta.url)), slug);
  for (const slug of ELSEWHERE) assert.ok(existsSync(new URL(`../assets/city-photos/pdf/${slug}.jpg`, import.meta.url)), slug);
  // No made-up counts or prices on these cards.
  assert.doesNotMatch(html, /[£€]\d|on sale/);
});

test('TicketBunker tickets come first, the rest keep their order', () => {
  const list = [{id: 1, source: 'skiddle'}, {id: 2, source: 'ticketbunker'}, {id: 3, source: 'awin'}, {id: 4, source: 'ticketbunker'}];
  assert.deepEqual(ownFirst(list).map(i => i.id), [2, 4, 1, 3]);
});

test('the main page puts our tickets, other cities and the merch advert near the top', () => {
  const home = readFileSync(new URL('../home.js', import.meta.url), 'utf8');
  assert.match(home, /houseBanner\(1\)/);
  assert.match(home, /ownFirst\(mixSellers/);
  assert.match(home, /from '\.\/elsewhere\.js\?v=/);
});

test('phone hero film waits for a touch when the phone blocks autoplay, instead of giving up', () => {
  const js = readFileSync(new URL('../mobile-hero.js', import.meta.url), 'utf8');
  assert.match(js, /NotAllowedError/);
  assert.match(js, /touchstart/);
  assert.doesNotMatch(js, /catch\(\(\) => \{ film\.remove\(\)/);
  const css = readFileSync(new URL('../mobile-hero.css', import.meta.url), 'utf8');
  assert.match(css, /@keyframes mh-drift/);
});
