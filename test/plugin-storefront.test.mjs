import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../plugins.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../plugins.html', import.meta.url), 'utf8');

// Keep the real server-rendered catalogue, including nested action containers.
function gridHTML(id) {
  const start = new RegExp(`<div\\b[^>]*\\bid="${id}"[^>]*>`).exec(html);
  assert.ok(start, `Missing catalogue container ${id}`);
  const contentStart = start.index + start[0].length;
  const tags = /<\/?div\b[^>]*>/g;
  tags.lastIndex = contentStart;
  let depth = 1, match;
  while ((match = tags.exec(html))) {
    depth += match[0].startsWith('</') ? -1 : 1;
    if (!depth) return html.slice(contentStart, match.index);
  }
  throw Error(`Unclosed catalogue container ${id}`);
}
const staticFree = gridHTML('freeGrid');
const staticPaid = gridHTML('pluginGrid');

class Element {
  constructor(innerHTML = '') { this.innerHTML = innerHTML; this.textContent = ''; this.hidden = false; }
  querySelector(selector) {
    return selector === '[data-static-product]' && /\bdata-static-product\b/.test(this.innerHTML) ? {} : null;
  }
  scrollIntoView() {}
}

async function storefront({ outcome = '503', products = [], legacy = false } = {}) {
  const elements = new Map([
    ['#freeGrid', new Element(legacy ? '<article class="plugin-card plugin-loading">Loading the plug-ins...</article>' : staticFree)],
    ['#pluginGrid', new Element(legacy ? '' : staticPaid)],
    ['#pluginMessage', new Element()], ['#try-free', new Element()],
    ['#tryList', new Element()], ['#upgrade', new Element()],
  ]);
  const events = {}, requests = [];
  const document = {
    readyState: 'loading',
    querySelector: selector => elements.get(selector) || null,
    getElementById: id => elements.get('#' + id) || null,
    addEventListener: (type, callback) => { events[type] = callback; },
  };
  const location = { search: '', hash: '' };
  const fetch = async url => {
    requests.push(url);
    if (url === '/api/licence?action=products') {
      if (outcome === 'reject') throw Error('Connection interrupted');
      return { ok: outcome === 'success', status: outcome === 'success' ? 200 : 503,
        json: async () => outcome === 'success' ? { products } : { error: 'Service unavailable' } };
    }
    if (url === '/api/supabase-config') return { ok: true, json: async () => ({ url: 'https://auth.example.test', key: 'public-test-key' }) };
    throw Error('Unexpected request: ' + url);
  };
  const window = {
    SB_PLUGIN_COPY: {}, location,
    supabase: { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }) } }) },
  };
  runInNewContext(source, { document, window, location, fetch, URLSearchParams,
    sessionStorage: { getItem: () => null, setItem() {} } });
  assert.equal(typeof events.DOMContentLoaded, 'function');
  await events.DOMContentLoaded();
  // The anonymous trial sign-in prompt completes independently of the catalogue.
  await new Promise(resolve => setImmediate(resolve));
  return { elements, requests, free: elements.get('#freeGrid'), paid: elements.get('#pluginGrid'), message: elements.get('#pluginMessage') };
}

for (const outcome of ['503', 'reject']) {
  test(`${outcome === '503' ? 'HTTP 503' : 'A network error'} preserves both static product descriptions and explains checkout availability`, async () => {
    assert.match(staticFree, /data-static-product/);
    assert.match(staticPaid, /data-static-product/);
    const view = await storefront({ outcome });
    assert.equal(view.free.innerHTML, staticFree);
    assert.equal(view.paid.innerHTML, staticPaid);
    assert.match(view.free.innerHTML, /Build your mix toolkit with eleven effects/);
    assert.match(view.paid.innerHTML, /Wavetable sound design/);
    assert.match(view.message.textContent, /Live pricing and checkout are temporarily unavailable/i);
    assert.match(view.message.textContent, /bookings@soundbunker\.pt/);
    assert.deepEqual(view.requests, ['/api/licence?action=products']);
  });
}

test('an empty successful catalogue also retains the readable showroom', async () => {
  const view = await storefront({ outcome: 'success', products: [] });
  assert.equal(view.free.innerHTML, staticFree);
  assert.equal(view.paid.innerHTML, staticPaid);
  assert.match(view.message.textContent, /temporarily unavailable/i);
});

test('a live catalogue replaces static cards with current prices and restricts purchase controls to released products', async () => {
  const products = [
    { id: 'armoury', name: 'Current Armoury', tagline: 'Current free effects', free: true, for_sale: true, includes: ['armoury'], price_cents: 0, seats: 2 },
    { id: 'nuclear', name: 'Current Nuclear', tagline: 'Current wavetable instrument', free: false, for_sale: true, includes: ['nuclear'], price_cents: 12900, seats: 2 },
    { id: 'recon', name: 'Current Recon', tagline: 'A future field instrument', free: false, for_sale: false, includes: ['recon'], price_cents: 9900, seats: 2 },
  ];
  const view = await storefront({ outcome: 'success', products });
  assert.doesNotMatch(view.free.innerHTML + view.paid.innerHTML, /data-static-product/);
  assert.match(view.free.innerHTML, /Current Armoury/);
  assert.match(view.free.innerHTML, /data-claim="armoury"/);
  assert.match(view.paid.innerHTML, /Current Nuclear/);
  assert.match(view.paid.innerHTML, /Current wavetable instrument/);
  assert.match(view.paid.innerHTML, /€129/);
  assert.match(view.paid.innerHTML, /data-buy="nuclear"/);
  const soon = view.paid.innerHTML.match(/<article\b[^>]*\bid="recon"[^>]*>([\s\S]*?)<\/article>/)?.[0];
  assert.ok(soon, 'Coming-soon products remain discoverable');
  assert.match(soon, /Coming soon/);
  assert.doesNotMatch(soon, /data-buy|data-claim|€99/);
  assert.equal(view.message.textContent, '');
  assert.ok(view.requests.every(url => !url.includes('checkout')), 'Viewing the catalogue never starts checkout');
});

test('legacy markup without static cards still receives a clear loading failure', async () => {
  const view = await storefront({ legacy: true });
  assert.match(view.free.innerHTML, /The plug-ins could not be loaded just now/);
  assert.match(view.free.innerHTML, /Please refresh in a moment/);
  assert.equal(view.paid.innerHTML, '');
  assert.match(view.message.textContent, /checkout.*unavailable/i);
});
