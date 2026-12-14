/* Generic offline screen only. No real page HTML, customer files, API responses,
 * auth data, booking requests, or payment information enters this cache. */
const CACHE_NAME = 'soundbunker-offline-v1';
const OFFLINE_KEY = '/__soundbunker_offline__';
const PUBLIC_PAGES = new Set(['/', '/index', '/creative-services', '/one-to-one', '/mixing-mastering', '/production', '/plugins', '/retreats', '/record-label', '/blog', '/shop', '/terms', '/privacy']);
const OFFLINE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#100d14"><title>SoundBunker · Offline</title><style>html{background:#100d14;color:#fff;font:18px/1.6 system-ui,sans-serif}body{margin:0;min-height:100svh;display:grid;place-items:center}main{max-width:620px;padding:36px 24px}b{display:inline-block;color:#d89cff;letter-spacing:.08em}h1{font-size:clamp(36px,7vw,54px);line-height:1.1;margin:20px 0}p{color:#cec0d7}a{color:#e1b4ff;text-underline-offset:5px}a:focus-visible{outline:3px solid #e1b4ff;outline-offset:5px}.actions{display:flex;flex-wrap:wrap;gap:24px;margin-top:28px}</style></head><body><main><b>SOUNDBUNKER</b><h1>You’re offline.</h1><p>Reconnect to explore services, book a session, make a payment or open your private client area. Your files and account information are kept out of the offline cache.</p><p>No booking, payment or upload has been sent from this screen.</p><div class="actions"><a href="/">Try SoundBunker again</a><a href="mailto:bookings@soundbunker.pt">Email SoundBunker</a></div></main></body></html>`;
function offlineResponse() {
  return new Response(OFFLINE_HTML, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(OFFLINE_KEY, offlineResponse())).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  // Leave other products' caches alone; only this worker's old versions expire.
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('soundbunker-offline-') && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  if (request.method !== 'GET' || request.mode !== 'navigate' || url.origin !== self.location.origin || url.search || url.hash || !PUBLIC_PAGES.has(path)) return;
  // Always fetch live content. Even public HTML is not stored, because a page
  // can later gain personalized content or change its booking availability.
  event.respondWith(fetch(request).catch(async () => (await caches.open(CACHE_NAME)).match(OFFLINE_KEY).then(cached => cached || offlineResponse())));
});
