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

const CSS = `.mp{background:#0b0b12;border-bottom:1px solid #1f1f2b;color:#c3c8cf;font:600 13px/1.2 'DM Sans',Arial,sans-serif}
.mp-in{display:flex;align-items:center;gap:6px 16px;padding:7px 0;white-space:nowrap;overflow-x:auto;scrollbar-width:none}.mp-in::-webkit-scrollbar{display:none}
.mp-where{color:#f4f6f8;font-weight:800}.mp-where em{font-style:normal;color:#00e0a6}
.mp-link,.mp-esim{background:none;border:0;padding:0;color:#c3c8cf;font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}.mp-link:hover,.mp-esim:hover{color:#00e0a6}
.mp-esim{margin-left:auto}.mp-msg{color:#ff4f9a}@media(max-width:560px){.mp .wrap{padding:0 14px}.mp-esim{margin-left:0}}
/* The Events / Flights / Hotels tiles sit right under this line, as one compact row. */
.shop-home .big-four.bf-top{padding:10px 0 12px!important}.bf-top .bf4{min-height:0!important;height:104px!important;aspect-ratio:auto!important}
.bf-top .bf4 small,.bf-top .bf4-tag{display:none!important}.bf-top .bf4 b{font-size:26px!important}
@media(min-width:761px){.bf-top .bf4-grid{grid-template-columns:repeat(6,minmax(0,1fr))!important}.bf-top .bf4 b{font-size:22px!important}}`;

// An Events tile for the visitor's place, to lead the row of travel tiles.
export function eventsTile(place) {
  const href = place ? '/' + place.slug + '#city-hub' : '/#discover';
  return `<a class="bf4 bf4-events" href="${esc(href)}"><img loading="lazy" src="/assets/hero/live.jpg" alt=""><span class="bf4-tag">What’s on</span><b>Events</b><small>${place ? 'Everything on in ' + esc(place.name) : 'Gigs, shows and days out'}</small></a>`;
}

export function barHtml(place, {source = 'chosen'} = {}) {
  // One quiet line: where we are showing, and a way to change it. Everything else on the page
  // already follows this place, so nothing more is needed up here.
  const esim = ESIM.url ? `<a class="mp-esim" href="${esc(ESIM.url)}" target="_blank" rel="sponsored noopener noreferrer" title="Mobile data abroad with ${esc(ESIM.name)}. You buy from ${esc(ESIM.name)}; TicketBunker may earn commission.">${esc(ESIM.label)} ↗</a>` : '';
  if (!place) return `<div class="wrap"><div class="mp-in"><span class="mp-where">Where are you?</span><button type="button" class="mp-link" data-mp-exact>Use my location</button><a class="mp-link" href="/?choose=1#all-places">Choose a place</a>${esim}<span class="mp-msg" role="status" hidden></span></div></div>`;
  const near = source === 'exact' || source === 'approx';
  return `<div class="wrap"><div class="mp-in"><span class="mp-where">📍 ${near ? 'Near you: ' : ''}<em>${esc(place.name)}</em></span><a class="mp-link" href="/?choose=1#all-places">Change</a><button type="button" class="mp-link" data-mp-exact>Use my exact location</button>${esim}<span class="mp-msg" role="status" hidden></span></div></div>`;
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
    bar.innerHTML = barHtml(place, {source});
    // Easy to navigate: the Events, Flights, Hotels, Holidays, Trains and Food tiles go straight under this line, above the hero.
    const tiles = document.getElementById('big-four');
    if (tiles && !tiles.classList.contains('bf-top')) {
      tiles.classList.add('bf-top'); bar.after(tiles);
      tiles.querySelector('.bf4-grid')?.insertAdjacentHTML('afterbegin', eventsTile(place));
    }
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
