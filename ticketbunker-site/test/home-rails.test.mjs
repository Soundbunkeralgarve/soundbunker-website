import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as rails from '../sample-listings.js';

const home = fs.readFileSync(new URL('../home.js', import.meta.url), 'utf8');
const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('the homepage only shows real listings: no sample or made-up events remain', () => {
  assert.deepEqual(Object.keys(rails), ['homeRails']);
  assert.doesNotMatch(home, /sampleListings|is-sample|SAMPLE/);
  assert.doesNotMatch(page, /sample-note|Cards marked <b>SAMPLE/);
});

test('rails cover the categories partner feeds and organisers sell', () => {
  assert.deepEqual(rails.homeRails.map(([k]) => k), ['music', 'club', 'festival', 'family', 'comedy', 'shows', 'cinema', 'boat', 'transit', 'transfer', 'sport', 'seasonal', 'daysout', 'dining']);
});

test('an unsold featured spot stays hidden instead of showing an empty promotion', () => {
  assert.match(home, /section\.hidden=!pick/);
  assert.match(home, /if\(!pick\)\{card\.replaceChildren\(\);return;\}/);
  assert.doesNotMatch(home, /Your event here\.|bf-ad/);
  assert.match(page, /id="catalogue-load" role="status"/);
  assert.match(home, /id="retry-catalogue"/);
});
