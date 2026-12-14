import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const workerSource = await readFile(new URL('../soundbunker-sw.js', import.meta.url), 'utf8');
const mediaSource = await readFile(new URL('../media-performance.js', import.meta.url), 'utf8');

function workerHarness() {
  const listeners = new Map();
  const cache = new Map();
  const deleted = [];
  let network = async () => new Response('Live response');
  const context = {
    URL, Response,
    self: { location: { origin: 'https://www.soundbunker.pt' }, addEventListener: (name, callback) => listeners.set(name, callback), skipWaiting: async () => {}, clients: { claim: async () => {} } },
    caches: {
      open: async () => ({ put: async (key, value) => cache.set(key, value), match: async key => cache.get(key) }),
      keys: async () => ['soundbunker-offline-v0', 'soundbunker-offline-v1', 'another-product-cache'],
      delete: async key => deleted.push(key)
    },
    fetch: request => network(request)
  };
  vm.runInNewContext(workerSource, context);
  return {
    cache, deleted,
    setNetwork: callback => { network = callback; },
    async lifecycle(name) { let pending; listeners.get(name)({ waitUntil: promise => { pending = promise; } }); await pending; },
    fetch(path, options = {}) {
      let response;
      const request = { url: new URL(path, 'https://www.soundbunker.pt').href, method: options.method || 'GET', mode: options.mode || 'navigate' };
      listeners.get('fetch')({ request, respondWith: promise => { response = promise; } });
      return response;
    }
  };
}

test('worker never intercepts private pages, auth queries, API, downloads, other origins or writes', async () => {
  const app = workerHarness();
  await app.lifecycle('install');
  const offlineEntries = app.cache.size;
  for (const path of ['/client', '/client.html', '/admin', '/api/services', '/api/checkout', '/invoice/123', '/plugin-success.html', '/assets/client-file.wav', '/?code=secret', 'https://checkout.stripe.com/payment']) {
    assert.equal(app.fetch(path), undefined, path);
  }
  assert.equal(app.fetch('/', { method: 'POST' }), undefined);
  assert.equal(app.fetch('/', { mode: 'cors' }), undefined);
  assert.equal(app.cache.size, offlineEntries);
});

test('public navigation stays live and only the generic fallback is cached', async () => {
  const app = workerHarness();
  await app.lifecycle('install');
  const before = [...app.cache.keys()];
  const live = await app.fetch('/creative-services');
  assert.equal(await live.text(), 'Live response');
  assert.deepEqual([...app.cache.keys()], before);
  app.setNetwork(async () => { throw new TypeError('offline'); });
  const offline = await app.fetch('/one-to-one');
  assert.equal(offline.status, 503);
  const html = await offline.text();
  assert.match(html, /You’re offline/);
  assert.match(html, /No booking, payment or upload has been sent/);
  assert.deepEqual([...app.cache.keys()], before);
  await app.lifecycle('activate');
  assert.deepEqual(app.deleted, ['soundbunker-offline-v0']);
});

function mediaHarness({ reduce = false, saveData = false, blocked = false } = {}) {
  const motionEvents = new Map();
  const videoEvents = new Map();
  const buttonEvents = new Map();
  const documentEvents = new Map();
  const frameClasses = new Set();
  const sourceNodes = [];
  const button = { attrs: {}, setAttribute(name, value) { this.attrs[name] = value; }, addEventListener(name, callback) { buttonEvents.set(name, callback); } };
  const video = {
    dataset: { videoSrc: 'studio.mp4' }, paused: true, ended: false, playCalls: 0,
    parentElement: { classList: { add: name => frameClasses.add(name), remove: name => frameClasses.delete(name) } },
    setAttribute() {}, removeAttribute() {}, getAttribute() { return undefined; },
    querySelector: () => sourceNodes[0], append: node => sourceNodes.push(node), load() {},
    closest: () => ({ querySelector: () => ({ append() {} }) }),
    addEventListener: (name, callback) => videoEvents.set(name, callback),
    play() {
      this.playCalls++;
      if (blocked) return Promise.reject(new Error('Autoplay blocked'));
      this.paused = false;
      videoEvents.get('playing')?.();
      return Promise.resolve();
    },
    pause() { this.paused = true; videoEvents.get('pause')?.(); }
  };
  const motion = { matches: reduce, addEventListener: (name, callback) => motionEvents.set(name, callback) };
  const document = { readyState: 'complete', hidden: false, querySelector: selector => selector === '.hero-media video' ? video : undefined, createElement: tag => tag === 'button' ? button : {}, addEventListener: (name, callback) => documentEvents.set(name, callback) };
  // A narrow mobile viewport is deliberately supplied: it must not disable video.
  const window = { innerWidth: 390, addEventListener() {} };
  vm.runInNewContext(mediaSource, { document, window, navigator: { connection: { saveData } }, matchMedia: query => query.includes('reduced-motion') ? motion : { matches: true }, Promise });
  return { video, motion, sourceNodes, frameClasses, button, buttonEvents, document, documentEvents, motionEvents };
}

test('mobile hero can play muted inline and user can pause it', () => {
  const app = mediaHarness();
  assert.equal(app.video.playCalls, 1);
  assert.equal(app.video.muted, true);
  assert.equal(app.video.playsInline, true);
  assert.equal(app.video.loop, true);
  assert.equal(app.sourceNodes.length, 1);
  assert.equal(app.frameClasses.has('media-video-ready'), true);
  app.buttonEvents.get('click')();
  assert.equal(app.video.paused, true);
  assert.equal(app.button.attrs['aria-pressed'], 'false');
  app.document.hidden = false;
  app.documentEvents.get('visibilitychange')();
  assert.equal(app.video.playCalls, 1, 'User pause survives visibility changes');
});

test('reduced motion and save-data keep the poster without fetching video automatically', () => {
  for (const options of [{ reduce: true }, { saveData: true }]) {
    const app = mediaHarness(options);
    assert.equal(app.video.playCalls, 0);
    assert.equal(app.sourceNodes.length, 0);
    assert.equal(app.frameClasses.has('media-video-ready'), false);
  }
  const app = mediaHarness();
  app.motion.matches = true;
  app.motionEvents.get('change')();
  assert.equal(app.video.paused, true);
});

test('blocked autoplay keeps the poster and Play control available', async () => {
  const app = mediaHarness({ blocked: true });
  await Promise.resolve();
  assert.equal(app.frameClasses.has('media-video-ready'), false);
  assert.equal(app.button.attrs['aria-pressed'], 'false');
  assert.equal(app.button.textContent, 'Play video');
});
