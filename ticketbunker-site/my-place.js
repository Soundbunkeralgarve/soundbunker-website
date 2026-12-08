// Location first. The site opens on the visitor's own place: the one they chose before, or
// the closest of our towns and cities to where they are. A bar under the header always says
// which place is showing, lets them use their exact location or choose another place, and
// links everything for that place: events, hotels, transfers, flights, food and getting around.
// Only the chosen place is remembered on the device. Exact coordinates stay in this tab only.
import {CITY_PAGES} from './city-places.js?v=20261122';
import {CITY_COORDS, nearestCities} from './city-coords.js?v=20261122';

export const PLACE_KEY = 'tb-my-place', EXACT_KEY = 'tb-my-point', NEAR_KM = 150;
// Travel eSIM offer: Airalo's Europe plans through our Travelpayouts partner link (made 8 Dec 2026).
// To swap in another eSIM partner, change the name and link here.
export const ESIM = Object.freeze({name: 'Airalo', label: 'Travel eSIM', url: 'https://airalo.tpx.lv/bdYFzbbP'});
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const cityRow = slug => CITY_PAGES.find(([s]) => s === slug) || null;
const cityName = row => row[1].replace(/^the /, '');

// The closest place we cover to a point, or null when the visitor is too far from all of them.
export function closestPlace(lat, lng, maxKm = NEAR_KM) {
  const la = Number(lat), lo = Number(lng);
  if (lat === '' || lat == null || lng === '' || lng == null || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
  const [best] = nearestCities([la, lo], 1), row = best && cityRow(best.slug);
  return row && best.km <= maxKm ? {slug: row[0], name: cityName(row), country: row[2], km: Math.round(best.km)} : null;
}

// Everything for one place, each on our own pages. `point` is the visitor's exact position when known.
export function placeLinks(place, point = null) {
  const where = {city: place.name, country: place.country};
  const near = point ? {lat: point.lat.toFixed(5), lng: point.lng.toFixed(5), near: 'you'} : {};
  return [
    ['events', 'Events', '/' + place.slug + '#city-hub'],
    ['hotels', point ? 'Hotels near me' : 'Hotels', '/hotels?' + new URLSearchParams({...near, ...where})],
    ['transfers', 'Transfers', '/vip-transfers?' + new URLSearchParams(where)],
    ['flights', 'Flights', '/flights?' + new URLSearchParams({from: place.name}) + '#flights'],
    ['food', 'Food & drink', '/restaurants?' + new URLSearchParams(where)],
    ['around', 'Get around', '/get-around?' + new URLSearchParams({city: place.slug})],
    ...(ESIM.url ? [['esim', ESIM.label + ' ↗', ESIM.url]] : [])
  ];
}

// Should the plain homepage move to the visitor's place? Never for a search, a shared link,
// "choose another place", or a robot (a crawler must keep seeing the national homepage).
export function shouldGoToPlace({pathname = '/', search = '', hash = '', webdriver = false, agent = ''} = {}) {
  if (pathname !== '/' && pathname !== '/index' && pathname !== '/index.html') return false;
  if (new URLSearchParams(search).toString() || (hash && hash !== '#')) return false;
  return !webdriver && !/bot|crawl|spider|slurp|preview|lighthouse|headless/i.test(agent);
}

const CSS = `.mp{background:#0b0b12;border-bottom:1px solid #1f1f2b;color:#f4f6f8;font-family:'DM Sans',Arial,sans-serif}
.mp-in{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:10px 0}.mp-where{font-weight:800;font-size:15px}.mp-where em{font-style:normal;color:#00e0a6}
.mp-where small{display:block;font-weight:500;font-size:12px;color:#a7adb6}.mp-btn{min-height:38px;border-radius:999px;border:1px solid #2c2c3a;background:none;color:#f4f6f8;font:700 13px 'DM Sans',Arial,sans-serif;padding:0 14px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}
.mp-btn:hover{border-color:#00e0a6;color:#00e0a6}.mp-plan{border-color:#00e0a6;color:#00e0a6;margin-left:auto}@media(max-width:760px){.mp-plan{margin-left:0}}.mp-links{display:flex;gap:8px;overflow-x:auto;padding:0 0 10px;scrollbar-width:none}.mp-links::-webkit-scrollbar{display:none}
.mp-links a{flex:0 0 auto;border-radius:999px;background:#16161f;color:#f4f6f8;font:700 14px 'DM Sans',Arial,sans-serif;padding:10px 16px;text-decoration:none;border:1px solid #2c2c3a}
.mp-links a:hover,.mp-links a:first-child{background:#00e0a6;color:#04140d;border-color:#00e0a6}.mp-msg{flex:1 1 100%;margin:0;color:#ff4f9a;font-size:13px;font-weight:600}
@media(max-width:560px){.mp .wrap{padding:0 14px}.mp-in{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding:8px 0;gap:8px}.mp-in::-webkit-scrollbar{display:none}.mp-where{flex:0 0 auto;font-size:14px}.mp-where small{display:none}.mp-btn{flex:0 0 auto;min-height:34px;padding:0 12px;white-space:nowrap}.mp-plan{margin-left:0}.mp-msg{flex:0 0 auto}.mp-links{padding-bottom:8px}.mp-links a{padding:8px 14px;font-size:13px}}`;

export function barHtml(place, {source = 'chosen', point = null} = {}) {
  if (!place) return `<div class="wrap"><div class="mp-in"><span class="mp-where">Where are you?<small>Pick your place and we show what’s on, hotels, transfers and more for it.</small></span>
<button type="button" class="mp-btn" data-mp-exact>◎ Use my location</button><a class="mp-btn" href="/?choose=1#all-places">Choose a place</a><a class="mp-btn mp-plan" href="/plan-your-trip">Going somewhere else? Let us help you plan →</a><p class="mp-msg" role="status" hidden></p></div></div>`;
  const near = source === 'exact' || source === 'approx';
  const note = {exact: 'The closest place to you', approx: 'The closest place to you, from your internet connection', chosen: 'The place you chose'}[source] || 'The place you chose';
  return `<div class="wrap"><div class="mp-in"><span class="mp-where">📍 ${near ? 'Near you: ' : ''}<em>${esc(place.name)}</em><small>${esc(note)}</small></span>
<button type="button" class="mp-btn" data-mp-exact>◎ Use my exact location</button><a class="mp-btn" href="/?choose=1#all-places">Choose another place</a><a class="mp-btn mp-plan" href="/plan-your-trip">Going somewhere else? Let us help you plan →</a><p class="mp-msg" role="status" hidden></p></div>
<nav class="mp-links" aria-label="Everything in ${esc(place.name)}">${placeLinks(place, point).map(([kind, label, url]) => /^https:/.test(url) ? `<a href="${esc(url)}" data-mp="${kind}" target="_blank" rel="sponsored noopener noreferrer" title="Mobile data abroad with ${esc(ESIM.name)}. You buy from ${esc(ESIM.name)}; TicketBunker may earn commission.">${esc(label)}</a>` : `<a href="${esc(url)}" data-mp="${kind}">${esc(label)}</a>`).join('')}</nav></div>`;
}

if (typeof document !== 'undefined') {
  const read = (store, key) => { try { return JSON.parse(store.getItem(key) || 'null'); } catch { return null; } };
  const write = (store, key, value) => { try { store.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } };
  const here = window.__TB_CITY ? cityRow(window.__TB_CITY.slug) : null;
  let saved = read(localStorage, PLACE_KEY);
  if (saved && !cityRow(saved.slug)) saved = null;
  const point = (() => { const p = read(sessionStorage, EXACT_KEY); return p && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? p : null; })();
  const go = slug => location.replace('/' + slug);
  const remember = (place, source) => write(localStorage, PLACE_KEY, {slug: place.slug, source, at: Date.now()});

  const draw = (place, source) => {
    if (!document.getElementById('mp-css')) { const s = document.createElement('style'); s.id = 'mp-css'; s.textContent = CSS; document.head.append(s); }
    let bar = document.querySelector('.mp');
    if (!bar) { bar = document.createElement('div'); bar.className = 'mp'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Your place'); document.querySelector('header')?.after(bar); }
    const mine = place && point && closestPlace(point.lat, point.lng)?.slug === place.slug ? point : null;
    bar.innerHTML = barHtml(place, {source, point: mine});
    const msg = bar.querySelector('.mp-msg'), say = t => { msg.textContent = t; msg.hidden = !t; };
    bar.querySelector('[data-mp-exact]').onclick = () => {
      if (!navigator.geolocation) return say('This browser cannot share your location. Choose a place instead.');
      say('Finding you…');
      navigator.geolocation.getCurrentPosition(p => {
        const found = closestPlace(p.coords.latitude, p.coords.longitude);
        if (!found) return say('You are outside the places we cover so far. Choose a place instead.');
        write(sessionStorage, EXACT_KEY, {lat: p.coords.latitude, lng: p.coords.longitude});
        remember(found, 'exact');
        if (here && here[0] === found.slug) location.reload(); else location.assign('/' + found.slug);
      }, () => say('We could not get your location. Choose a place instead.'), {timeout: 12000, maximumAge: 300000});
    };
  };

  if (here) {
    // A city page: this is now their place.
    const place = {slug: here[0], name: cityName(here), country: here[2]};
    const source = saved?.slug === place.slug ? saved.source : 'chosen';
    remember(place, source); draw(place, source);
  } else if (shouldGoToPlace({pathname: location.pathname, search: location.search, hash: location.hash, webdriver: navigator.webdriver, agent: navigator.userAgent})) {
    if (saved) go(saved.slug);
    else {
      draw(null);
      // First visit: the closest place to their internet connection, with no permission prompt.
      fetch('/api/where', {signal: AbortSignal.timeout(4000)}).then(r => r.ok ? r.json() : {}).then(w => {
        const found = closestPlace(w.lat, w.lng);
        if (found) { remember(found, 'approx'); go(found.slug); }
      }).catch(() => { /* the bar stays, asking where they are */ });
    }
  } else if (location.pathname === '/' || location.pathname === '/index') {
    const row = saved && cityRow(saved.slug);
    draw(row ? {slug: row[0], name: cityName(row), country: row[2]} : null, saved?.source);
  }
}
