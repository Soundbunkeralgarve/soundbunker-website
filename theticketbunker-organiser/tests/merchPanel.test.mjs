import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('the merch panel says coming soon, opens the portal merch page and names no supplier', () => {
  const panel = read('../src/components/MerchPanel.js');
  assert.match(panel, /Coming soon/);
  assert.match(panel, /SITE \+ '\/organiser#merch'/);
  assert.match(panel, /€49 \/ £39/);
  assert.doesNotMatch(panel, /printful|on sale now|buy now|bundle|worldwide/i);
  assert.match(read('../src/screens/EventsScreen.js'), /ListFooterComponent=\{footer\}/);
});
