// Full travel pages: flight deals, Flight + Hotel packages, hotels by city and food & drink deals.
// Fares are real recently found prices (Travelpayouts) and food deals are live Viator products;
// hotels and packages open Trip.com with the dates already in. Nothing is priced that we don't have.
import {FLIGHT_CITIES, initialFlightDates} from './flight-search.js?v=20261130-worldwide';
import {TRIPCOM, TRIPCOM_CITIES, tripcomCity, tripcomHotelsUrl, tripcomPackageUrl} from './trip-packages.js?v=20261208';
import {hotelMapOn, showHotelMap} from './hotel-map.js?v=20261208-opts';
import {CITY_COORDS} from './city-coords.js?v=20261122';
import {savedPlace, savedPoint} from './saved-place.js?v=20261208';
import {allezUrl} from './travel-directory.js?v=20261208-paid2';
import {CITY_PAGES} from './city-places.js?v=20261122';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
// IATA city code → our city photo (assets/city-photos/pdf/<slug>.jpg).
export const CODE_SLUG = Object.freeze({LON: 'london', MAN: 'manchester', LPL: 'liverpool', BHX: 'birmingham', BRS: 'bristol', LBA: 'leeds', NCL: 'newcastle',
  EDI: 'edinburgh', GLA: 'glasgow', BFS: 'belfast', DUB: 'dublin', ORK: 'cork', FAO: 'algarve', LIS: 'lisbon', OPO: 'porto', FNC: 'madeira', BCN: 'barcelona',
  MAD: 'madrid', AGP: 'malaga', ALC: 'alicante', SVQ: 'seville', VLC: 'valencia', IBZ: 'ibiza', PMI: 'mallorca', TCI: 'tenerife', LPA: 'gran-canaria',
  ACE: 'lanzarote', PAR: 'paris', NCE: 'nice', AMS: 'amsterdam', BRU: 'brussels', BER: 'berlin', MUC: 'munich', HAM: 'hamburg', FRA: 'frankfurt',
  PRG: 'prague', BUD: 'budapest', VIE: 'vienna', KRK: 'krakow', WAW: 'warsaw', ROM: 'rome', MIL: 'milan', VCE: 'venice', NAP: 'naples', ATH: 'athens',
  CPH: 'copenhagen', STO: 'stockholm', OSL: 'oslo', ZRH: 'zurich', GVA: 'geneva', BOD: 'bordeaux', LYS: 'lyon', MRS: 'marseille', FLR: 'florence',
  BLQ: 'bologna', SPU: 'split', DBV: 'dubrovnik', MLA: 'malta', HER: 'crete', CFU: 'corfu', RHO: 'rhodes', PFO: 'paphos', BIO: 'bilbao', SOF: 'sofia',
  RIX: 'riga', TLL: 'tallinn', VNO: 'vilnius', GDN: 'gdansk', BTS: 'bratislava', LJU: 'ljubljana', ZAG: 'zagreb', CGN: 'cologne', HEL: 'helsinki'});
const NAMES = Object.fromEntries(FLIGHT_CITIES.map(([n, c]) => [c, n.replace(/ \(.*\)$/, '')]));
const nameOf = code => NAMES[code] || (CODE_SLUG[code] || code).replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
export const ORIGINS = Object.freeze(['LON', 'MAN', 'BHX', 'BRS', 'EDI', 'GLA', 'DUB', 'LIS', 'FAO', 'OPO', 'MAD', 'BCN', 'PAR', 'AMS']);
const ZONE_ORIGIN = {'Europe/London': 'LON', 'Europe/Dublin': 'DUB', 'Europe/Lisbon': 'LIS', 'Europe/Madrid': 'MAD', 'Europe/Paris': 'PAR', 'Europe/Amsterdam': 'AMS'};
const day = iso => new Intl.DateTimeFormat('en-GB', {weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC'}).format(new Date(iso.slice(0, 10) + 'T00:00:00Z'));
const money = (n, cur) => new Intl.NumberFormat('en-GB', {style: 'currency', currency: String(cur || 'gbp').toUpperCase(), maximumFractionDigits: 0}).format(n);
// Pounds for visitors in the UK, euros for the rest of Europe; elsewhere Trip.com decides.
export const visitorCurrency = (zone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } })()) =>
  ['Europe/London', 'Europe/Belfast', 'Europe/Jersey', 'Europe/Guernsey', 'Europe/Isle_of_Man'].includes(zone) ? 'gbp' : /^(Europe|Atlantic\/(Madeira|Azores|Canary))\//.test(zone + '/') ? 'eur' : '';
const nights = n => n + (n === 1 ? ' night' : ' nights');
const track = url => { for (const [k, v] of Object.entries(TRIPCOM)) url.searchParams.set(k, v); return url.href; };

// Trip.com flight results for a route and dates (checked 26 Nov 2026: opens the filled search).
export function tripcomFlightsUrl({from, to, depart, back = '', adults = 1, currency = 'gbp'}) {
  const url = new URL('https://www.trip.com/flights/showfarefirst');
  for (const [k, v] of Object.entries({dcity: from.toLowerCase(), acity: to.toLowerCase(), ddate: depart, ...(back ? {rdate: back} : {}), triptype: back ? 'rt' : 'ow',
    class: 'y', quantity: adults, locale: 'en-GB', curr: String(currency).toUpperCase()})) url.searchParams.set(k, String(v));
  return track(url);
}
const photo = code => CODE_SLUG[code] ? `<img src="/assets/city-photos/pdf/${CODE_SLUG[code]}.jpg" alt="" loading="lazy">` : '<span class="tp-nophoto" aria-hidden="true"></span>';

export function flightCard(d, from) {
  const depart = d.departAt.slice(0, 10), back = d.returnAt ? d.returnAt.slice(0, 10) : '';
  return `<article class="tp-card">${photo(d.city)}<div class="tp-body"><span class="tp-tag">${d.stops === 0 ? 'Direct' : d.stops + ' stop' + (d.stops > 1 ? 's' : '')} · ${esc(d.airlineName)}</span>
<h3>${esc(nameOf(from))} → ${esc(nameOf(d.city))}</h3><p>${esc(day(depart))}${back ? ' – ' + esc(day(back)) : ' · one way'}</p>
<div class="tp-price"><b>${esc(money(d.price, d.currency))}</b><small>${back ? 'return' : 'one way'}, 1 adult · found on Aviasales</small></div>
<div class="tp-actions"><a class="tp-go" href="${esc(tripcomFlightsUrl({from, to: d.city, depart, back, currency: d.currency}))}" target="_blank" rel="sponsored noopener">Check price on Trip.com ↗</a>
<a class="tp-alt" href="${esc(d.url)}" target="_blank" rel="sponsored noopener">Check on Aviasales</a></div></div></article>`;
}

export function packageCard(d, from) {
  const slug = CODE_SLUG[d.city], m = slug && tripcomCity('', slug);
  if (!m) return '';
  const trip = {from: d.departAt.slice(0, 10), to: (d.returnAt || '').slice(0, 10), adults: 2, currency: d.currency};
  if (!trip.to) return '';
  return `<article class="tp-card">${photo(d.city)}<div class="tp-body"><span class="tp-tag">Flight + Hotel · ${esc(day(trip.from))} – ${esc(day(trip.to))}</span>
<h3>${esc(nameOf(d.city))}</h3><p>Fly from ${esc(nameOf(from))} and stay ${nights(Math.round((Date.parse(trip.to) - Date.parse(trip.from)) / 864e5))}.</p>
<div class="tp-price"><b>${esc(money(d.price, d.currency))}</b><small>flights from, return per adult · hotel priced on Trip.com</small></div>
<div class="tp-actions"><a class="tp-go" href="${esc(tripcomPackageUrl(m, trip, from))}" target="_blank" rel="sponsored noopener">Flight + Hotel on Trip.com ↗</a>
<a class="tp-alt" href="${esc(tripcomHotelsUrl(m, trip))}" target="_blank" rel="sponsored noopener">Hotel only</a></div></div></article>`;
}

// Everything else for a place, listed under each block so nobody has to hunt for it.
const MORE_CSS = `.tp-more{margin:26px 0 6px}.tp-more-row{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px;margin-top:10px}
.tp-more-row a{display:block;padding:14px 16px;border-radius:16px;background:#101018;border:1px solid #2c2c3a;color:#f4f6f8;text-decoration:none}
.tp-more-row a:hover{border-color:#00e0a6}.tp-more-row b{display:block;font:800 19px/1.1 'Barlow Condensed',Impact,sans-serif;text-transform:uppercase}
.tp-more-row small{display:block;margin-top:4px;color:#a7adb6;font:500 13px 'DM Sans',Arial,sans-serif}.tp-also{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin:14px 0 0;color:#a7adb6;font:600 14px 'DM Sans',Arial,sans-serif}
.tp-also a{border-radius:999px;border:1px solid #2c2c3a;color:#f4f6f8;padding:9px 14px;text-decoration:none;font-weight:700}.tp-also a:hover{border-color:#00e0a6;color:#00e0a6}
@media(max-width:560px){.tp-more-row{grid-template-columns:1fr 1fr}.tp-more-row a{padding:12px}}`;
const placeBySlug = slug => { const row = CITY_PAGES.find(([s]) => s === slug); return row ? {slug: row[0], name: row[1].replace(/^the /, ''), country: row[2]} : null; };
export function placeOptions(place, skip = '') {
  if (!place) return '';
  const where = new URLSearchParams({city: place.name, country: place.country});
  const links = [
    ['events', 'Events', 'Everything on', '/' + place.slug + '#city-hub'],
    ['hotels', 'Hotels', 'Live prices on the map', '/hotels?' + where],
    ['flights', 'Flights', 'Real fares from here', '/flights?' + new URLSearchParams({from: place.name}) + '#flights'],
    ['transfers', 'Taxis, limos & transfers', 'Private rides, helicopters, boats', '/vip-transfers?' + where],
    ['food', 'Food & drink', 'Tours, tastings and tables', '/restaurants?' + where],
    ['cars', 'Car hire', 'Compare cars and prices', '/car-hire?' + where],
    ['trains', 'Trains', 'UK and Europe rail', '/trains'],
    ['around', 'Get around', 'Stops, routes and taxis', '/get-around?' + new URLSearchParams({city: place.slug})]
  ].filter(l => l[0] !== skip);
  return `<nav class="tp-more" aria-label="Everything else in ${esc(place.name)}"><span class="tp-sub">Everything else in ${esc(place.name)}</span><div class="tp-more-row">${links.map(([kind, label, note, url]) => `<a href="${esc(url)}" data-more="${kind}"><b>${esc(label)}</b><small>${esc(note)}</small></a>`).join('')}</div></nav>`;
}
// Other places to book the same stay, all tracked: Trip.com, Booking.com and Expedia.
export function alsoCompare(slug, trip) {
  const m = slug && tripcomCity('', slug), place = slug && placeBySlug(slug);
  if (!place) return '';
  const stay = {address: place.name + ', ' + place.country, checkin: trip.from, checkout: trip.to, adults: trip.adults, ...(trip.children ? {children: trip.children} : {})};
  const links = [m && ['Trip.com', tripcomHotelsUrl(m, trip)], ['Booking.com', allezUrl('booking', stay, 'hotels-also')], ['Expedia', allezUrl('expedia', stay, 'hotels-also')]].filter(l => l && l[1]);
  return links.length ? `<p class="tp-also">Compare the same stay on ${links.map(([name, url]) => `<a href="${esc(url)}" target="_blank" rel="sponsored noopener noreferrer">${esc(name)} ↗</a>`).join('')}</p>` : '';
}
// Adds the list for the visitor's own place to the end of a block (flights, city breaks, food, trains).
const addMore = (root, skip) => { const html = placeOptions(savedPlace(), skip); if (!html) return; withMoreCss(); root.querySelector('.tp-more')?.remove(); root.querySelector('.wrap')?.insertAdjacentHTML('beforeend', html); };
const withMoreCss = () => { if (typeof document !== 'undefined' && !document.getElementById('tp-more-css')) { const s = document.createElement('style'); s.id = 'tp-more-css'; s.textContent = MORE_CSS; document.head.append(s); } };

export const HOTEL_CITIES = Object.freeze(['london', 'manchester', 'edinburgh', 'glasgow', 'liverpool', 'birmingham', 'dublin', 'lisbon', 'porto', 'algarve', 'madeira',
  'barcelona', 'madrid', 'seville', 'malaga', 'ibiza', 'mallorca', 'paris', 'amsterdam', 'brussels', 'berlin', 'rome', 'milan', 'prague', 'budapest', 'vienna',
  'copenhagen', 'athens']);
export function hotelCard(slug, trip, {onSite = false} = {}) {
  const m = tripcomCity('', slug);
  if (!m) return '';
  const name = m.name.replace(/\b\w/g, c => c.toUpperCase());
  return `<article class="tp-card tp-hotel"><img src="/assets/city-photos/pdf/${slug}.jpg" alt="" loading="lazy"><div class="tp-body"><span class="tp-tag">Hotels · ${esc(day(trip.from))} – ${esc(day(trip.to))} · ${trip.adults} adult${trip.adults > 1 ? 's' : ''}</span>
<h3>${esc(name)}</h3><p>Hotels, apartments and stays across ${esc(name)}, with live prices for your dates.</p>
<div class="tp-actions">${onSite ? `<button type="button" class="tp-go" data-map-city="${esc(slug)}">See hotels &amp; prices</button><a class="tp-alt" href="${esc(tripcomHotelsUrl(m, trip))}" target="_blank" rel="sponsored noopener">Trip.com ↗</a>` : `<a class="tp-go" href="${esc(tripcomHotelsUrl(m, trip))}" target="_blank" rel="sponsored noopener">See hotels on Trip.com ↗</a>`}
${m.airport && m.airport !== 'LON' ? `<a class="tp-alt" href="${esc(tripcomPackageUrl(m, trip, 'LON'))}" target="_blank" rel="sponsored noopener">Add flights</a>` : ''}</div></div></article>`;
}

export function foodCard(d) {
  return `<article class="tp-card tp-food"><img src="${esc(d.image)}" alt="" loading="lazy"><div class="tp-body"><span class="tp-tag">Food &amp; drink · ${esc(d.city)}</span>
<h3>${esc(d.title)}</h3>${d.rating ? `<p class="tp-stars">★ ${d.rating.toFixed(1)} <small>(${d.reviews.toLocaleString('en-GB')} reviews)</small></p>` : ''}
${Number.isFinite(d.priceCents) ? `<div class="tp-price"><b>${esc(money(d.priceCents / 100, d.currency))}</b><small>from, per person</small></div>` : ''}
<div class="tp-actions"><a class="tp-go" href="${esc(d.url)}" target="_blank" rel="sponsored noopener">Book on Viator ↗</a></div></div></article>`;
}

const cityName = slug => (TRIPCOM_CITIES[slug]?.[2] || slug).replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const cityOptions = (needAirport = false) => Object.keys(TRIPCOM_CITIES).filter(k => !needAirport || TRIPCOM_CITIES[k][1]).sort()
  .map(k => `<option value="${esc(cityName(k))}">`).join('');
const slugFor = name => Object.keys(TRIPCOM_CITIES).find(k => cityName(k).toLowerCase() === String(name || '').trim().toLowerCase()) || '';
const open = url => window.open(url, '_blank', 'noopener');
const today = () => new Date().toISOString().slice(0, 10);
const plusDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
// A search box for a specific trip, above the deals. Dates use the one-block calendar (date-range.js).
function searchBox(kind, dates) {
  const guests = `<label>Guests<select name="adults">${[1, 2, 3, 4, 5, 6].map(n => `<option${n === 2 ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
  const d = `<label>${kind === 'trains' ? 'Travel date' : 'Check-in'}<input name="from" type="date" value="${dates.depart}" min="${today()}"></label>${kind === 'trains' ? '' : `<label>Check-out<input name="to" type="date" value="${dates.back}"></label>`}`;
  const fields = {
    hotels: `<label class="tp-wide">Where to?<input name="city" list="tp-cities" placeholder="Any city, e.g. Lisbon" autocomplete="off" required></label><datalist id="tp-cities">${cityOptions()}</datalist>${d}${guests.replace('>Guests<', '>Adults<')}<label>Children<select name="children">${[0, 1, 2, 3, 4].map(n => `<option>${n}</option>`).join('')}</select></label><label>Rooms<select name="rooms">${[1, 2, 3, 4].map(n => `<option>${n}</option>`).join('')}</select></label>`,
    packages: `<label>Flying from<select name="origin">${ORIGINS.map(c => `<option value="${c}">${esc(nameOf(c))}</option>`).join('')}</select></label><label class="tp-wide">Going to<input name="city" list="tp-cities" placeholder="e.g. Barcelona" autocomplete="off" required></label><datalist id="tp-cities">${cityOptions(true)}</datalist>${d}${guests}`,
    trains: `<label class="tp-wide">From<input name="a" placeholder="e.g. London" autocomplete="off" required></label><label class="tp-wide">To<input name="b" placeholder="e.g. Manchester" autocomplete="off" required></label>${d}<label>Region<select name="zone"><option value="uk">UK trains</option><option value="europe">Europe trains</option></select></label>`
  }[kind];
  const label = {hotels: 'Search hotels', packages: 'Search Flight + Hotel', trains: 'Search trains'}[kind];
  return `<form class="tp-search" data-tp-search="${kind}"><b class="tp-search-h">${kind === 'hotels' ? 'Find a specific hotel' : kind === 'packages' ? 'Build your own Flight + Hotel' : 'Search any train journey'}</b><div class="tp-search-row">${fields}<button class="tp-go" type="submit">${label} ↗</button></div><p class="tp-search-note">Opens Trip.com with your search filled in, with live prices and availability.</p></form>`;
}
function wireSearch(root) {
  root.addEventListener('submit', e => {
    const form = e.target.closest('[data-tp-search]'); if (!form) return;
    e.preventDefault();
    const f = form.elements, kind = form.dataset.tpSearch;
    const trip = {from: f.from.value || today(), to: f.to?.value || '', adults: Number(f.adults?.value) || 2, currency: visitorCurrency()};
    if (trip.to && trip.to <= trip.from) trip.to = plusDays(trip.from, 2);
    if (!trip.to) trip.to = plusDays(trip.from, 2);
    if (kind === 'trains') {
      const uk = f.zone.value === 'uk';
      return open(`https://www.trip.com/trains/${uk ? 'uk' : 'europe'}/?Allianceid=${TRIPCOM.Allianceid}&SID=${TRIPCOM.SID}`);
    }
    const slug = slugFor(f.city.value), m = slug && tripcomCity('', slug);
    if (kind === 'hotels') return open(tripcomHotelsUrl(m || null, trip));
    open(m?.airport ? tripcomPackageUrl(m, trip, f.origin.value) : `https://www.trip.com/packages/?Allianceid=${TRIPCOM.Allianceid}&SID=${TRIPCOM.SID}`);
  });
}

// Popular rail routes for the trains page (Trip.com sells UK and European rail).
export const RAIL_ROUTES = Object.freeze([['London', 'Manchester', 'manchester', 'uk', '2h 10m'], ['London', 'Edinburgh', 'edinburgh', 'uk', '4h 20m'],
  ['London', 'Birmingham', 'birmingham', 'uk', '1h 25m'], ['London', 'Liverpool', 'liverpool', 'uk', '2h 15m'], ['Manchester', 'Glasgow', 'glasgow', 'uk', '3h 15m'],
  ['London', 'Bristol', 'bristol', 'uk', '1h 35m'], ['London', 'Paris', 'paris', 'europe', '2h 20m'], ['London', 'Brussels', 'brussels', 'europe', '2h 00m'],
  ['London', 'Amsterdam', 'amsterdam', 'europe', '4h 00m'], ['Madrid', 'Barcelona', 'barcelona', 'europe', '2h 30m'], ['Lisbon', 'Porto', 'porto', 'europe', '2h 50m'],
  ['Paris', 'Amsterdam', 'amsterdam', 'europe', '3h 20m'], ['Rome', 'Florence', 'florence', 'europe', '1h 35m'], ['Milan', 'Venice', 'venice', 'europe', '2h 25m'],
  ['Madrid', 'Seville', 'seville', 'europe', '2h 30m'], ['Berlin', 'Prague', 'prague', 'europe', '4h 15m']]);
export function railCard([a, b, slug, zone, time]) {
  return `<article class="tp-card tp-hotel"><img src="/assets/city-photos/pdf/${slug}.jpg" alt="" loading="lazy"><div class="tp-body"><span class="tp-tag">Train · about ${esc(time)}</span>
<h3>${esc(a)} → ${esc(b)}</h3><p>City centre to city centre, e-ticket on your phone. Pick your time and fare on Trip.com.</p>
<div class="tp-actions"><a class="tp-go" href="https://www.trip.com/trains/${zone}/?Allianceid=${TRIPCOM.Allianceid}&amp;SID=${TRIPCOM.SID}" target="_blank" rel="sponsored noopener">Search this train ↗</a></div></div></article>`;
}

const empty = (title, text, href, label) => `<div class="tp-empty"><b>${esc(title)}</b><p>${esc(text)}</p>${href ? `<a class="tp-go" href="${esc(href)}" target="_blank" rel="sponsored noopener">${esc(label)} ↗</a>` : ''}</div>`;
const chips = (list, current, attr) => `<div class="tp-chips" role="toolbar">${list.map(([v, l]) => `<button type="button" ${attr}="${esc(v)}" aria-pressed="${v === current}">${esc(l)}</button>`).join('')}</div>`;

async function mountDeals(root, kind) {
  const zone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } })();
  let from = new URLSearchParams(location.search).get('from')?.toUpperCase();
  // No airport in the address: fly from the visitor's own place when it has one, else guess by time zone.
  if (!ORIGINS.includes(from)) { const mine = savedPlace()?.slug; from = ORIGINS.find(code => CODE_SLUG[code] === mine) || ZONE_ORIGIN[zone] || 'LON'; }
  let filter = 'all';
  const draw = async () => {
    root.innerHTML = `<div class="wrap"><div class="tp-head"><div><span class="tp-label">${kind === 'flights' ? 'Recently found flight deals' : 'Flight + Hotel deals'}</span>
<h2>${kind === 'flights' ? 'Flight deals from' : 'City breaks from'} <em>${esc(nameOf(from))}</em></h2></div><p>${kind === 'flights' ? 'Fares recently found on Aviasales, for one adult. Check current prices with Aviasales or compare the same dates on Trip.com; prices may differ.' : 'Real flight fares paired with a hotel for the same dates. Trip.com prices the hotel and the bundle live.'}</p></div>
<span class="tp-sub">Flying from</span>${chips(ORIGINS.map(c => [c, nameOf(c)]), from, 'data-from')}
${kind === 'flights' ? chips([['all', 'All deals'], ['direct', 'Direct only'], ['cheap', 'Under ' + (['LON', 'MAN', 'BHX', 'BRS', 'EDI', 'GLA'].includes(from) ? '£' : '€') + '60']], filter, 'data-filter') : ''}
${kind === 'packages' ? searchBox('packages', initialFlightDates({})) : ''}<div class="tp-grid" aria-live="polite"><div class="tp-loading">Checking recent fares from ${esc(nameOf(from))}…</div></div></div>`;
    addMore(root, kind === 'flights' ? 'flights' : '');
    const grid = root.querySelector('.tp-grid');
    const currency = ['LON', 'MAN', 'BHX', 'BRS', 'EDI', 'GLA'].includes(from) ? 'gbp' : 'eur';
    try {
      const r = await fetch('/api/flight-deals?' + new URLSearchParams({from, currency})), j = await r.json();
      if (!r.ok) throw Error(j.error);
      let deals = (j.deals || []).filter(d => CODE_SLUG[d.city] && d.city !== from);
      if (filter === 'direct') deals = deals.filter(d => d.stops === 0);
      if (filter === 'cheap') deals = deals.filter(d => d.price < 60);
      const html = deals.map(d => kind === 'flights' ? flightCard(d, from) : packageCard(d, from)).join('');
      const dates = initialFlightDates({});
      grid.innerHTML = html || empty(`No saved ${kind === 'flights' ? 'fares' : 'deals'} from ${nameOf(from)} right now`, 'We only show real fares, and none match this filter. Try another departure city, or search live on Trip.com.',
        tripcomFlightsUrl({from, to: from === 'LON' ? 'BCN' : 'LON', depart: dates.depart, back: dates.back, currency}), 'Search flights on Trip.com');
    } catch {
      grid.innerHTML = empty('Fares are not answering right now', 'Please try again in a minute, or search live on Trip.com.', 'https://www.trip.com/flights/?Allianceid=11489066&SID=336945869', 'Search flights on Trip.com');
    }
  };
  wireSearch(root);
  root.addEventListener('click', e => {
    const f = e.target.closest('[data-from]'), t = e.target.closest('[data-filter]');
    if (f) { from = f.dataset.from; history.replaceState(null, '', '?from=' + from + location.hash); draw(); }
    if (t) { filter = t.dataset.filter; draw(); }
  });
  draw();
}

function mountHotels(root) {
  const dates = initialFlightDates({}), onSite = hotelMapOn();
  root.innerHTML = `<div class="wrap"><div class="tp-head"><div><span class="tp-label">Hotels by city</span><h2>Where are you <em>staying?</em></h2></div>
<p>${onSite ? 'Search any town or city and compare places to stay with live prices, right here. You only leave to book and pay with the provider you pick.' : 'Pick your dates once and every city below opens Trip.com with live hotel prices for that stay.'}</p></div>
${searchBox('hotels', dates)}<div data-hotel-map></div><span class="tp-sub">Or pick a popular city: prices for the dates above</span>
<div class="tp-grid"></div></div>`;
  const form = root.querySelector('[data-tp-search]'), grid = root.querySelector('.tp-grid'), mapBox = root.querySelector('[data-hotel-map]');
  wireSearch(root);
  const stay = () => { const f = form.elements, t = {from: f.from.value, to: f.to.value > f.from.value ? f.to.value : '', adults: Number(f.adults.value) || 2, children: Number(f.children?.value) || 0, rooms: Number(f.rooms?.value) || 1, currency: visitorCurrency()};
    if (!t.to) t.to = plusDays(t.from || today(), 2); return t; };
  const draw = () => { grid.innerHTML = HOTEL_CITIES.map(s => hotelCard(s, stay(), {onSite})).join(''); };
  form.addEventListener('change', draw); form.addEventListener('input', draw);
  draw();
  if (!onSite) return;
  // Results on our own page: the search and the city cards draw the live map instead of leaving.
  form.querySelector('.tp-go').textContent = 'Search hotels';
  form.querySelector('.tp-search-note').textContent = 'Results show here with live prices. You book and pay with the provider you choose.';
  form.querySelector('.tp-search-row').insertAdjacentHTML('beforeend', '<button type="button" class="hm-near" data-near-me>◎ Hotels near me</button>');
  form.insertAdjacentHTML('beforeend', '<p class="hm-msg" role="status" hidden></p>');
  const msg = form.querySelector('.hm-msg'), say = text => { msg.textContent = text; msg.hidden = !text; };
  let shown = null;
  const show = (place, campaign, {jump = true} = {}) => {
    const t = stay(); shown = {place, campaign};
    if (!showHotelMap(mapBox, {...place, checkin: t.from, checkout: t.to, adults: t.adults, children: t.children, rooms: t.rooms, currency: t.currency, campaign})) return say('Type a town or city to search.');
    // Under the map: the same stay on other booking sites, then everything else in that place.
    const slug = place.slug || (place.address ? '' : savedPlace()?.slug) || '';
    withMoreCss(); mapBox.insertAdjacentHTML('beforeend', alsoCompare(slug, {from: t.from, to: t.to, adults: t.adults, children: t.children, rooms: t.rooms, currency: t.currency}) + placeOptions(placeBySlug(slug), 'hotels'));
    say('');
    if (jump === 'now') {
      // Land on the search and local results, once the page has settled and only if the visitor has not scrolled.
      // 'instant': the site's smooth scrolling can stall while a page is still loading or in a background tab.
      const land = () => { if (scrollY < 80) form.scrollIntoView({block: 'start', behavior: 'instant'}); };
      if (document.readyState === 'complete') setTimeout(land, 150); else addEventListener('load', () => setTimeout(land, 150), {once: true});
    } else if (jump) mapBox.scrollIntoView({behavior: 'smooth', block: 'start'});
  };
  // Changing the dates, guests or rooms updates the map and the list for the place already showing.
  form.addEventListener('change', e => { if (shown && e.target.name !== 'city') show(shown.place, shown.campaign, {jump: false}); });
  const cityPlace = slug => { const c = CITY_COORDS[slug]; return c ? {lat: c[0], lng: c[1], label: cityName(slug), zoom: 13, slug} : null; };
  form.addEventListener('submit', e => {
    e.preventDefault(); e.stopPropagation();
    const typed = form.elements.city.value.trim(), slug = slugFor(typed);
    show((slug && cityPlace(slug)) || {address: typed, label: typed, zoom: 13}, 'hotels-search');
  });
  root.addEventListener('click', e => {
    const city = e.target.closest('[data-map-city]');
    if (city) { const place = cityPlace(city.dataset.mapCity); if (place) { form.elements.city.value = place.label; show(place, 'hotels-city'); } return; }
    if (!e.target.closest('[data-near-me]')) return;
    if (!navigator.geolocation) return say('This browser cannot share your location. Type a town or city instead.');
    say('Finding where you are…');
    navigator.geolocation.getCurrentPosition(p => show({lat: p.coords.latitude, lng: p.coords.longitude, label: 'you', zoom: 14}, 'hotels-near-me'),
      () => say('We could not get your location. Type a town or city instead.'), {timeout: 10000, maximumAge: 300000});
  });
  // Arriving from an event or city page: /hotels?city=Leeds, or ?lat=&lng=&near=<venue>.
  const q = new URLSearchParams(location.search), lat = q.get('lat'), lng = q.get('lng'), city = (q.get('city') || '').trim();
  // A stay passed in the address (from a weekend card) fills the form first.
  const day = /^\d{4}-\d{2}-\d{2}$/, qFrom = q.get('from') || '', qTo = q.get('to') || '', people = Number(q.get('adults'));
  if (day.test(qFrom) && day.test(qTo) && qTo > qFrom && qFrom >= today()) { form.elements.from.value = qFrom; form.elements.to.value = qTo; }
  if ([1, 2, 3, 4, 5, 6].includes(people)) form.elements.adults.value = String(people);
  draw();
  if (lat && lng) show({lat, lng, label: (q.get('near') || '').slice(0, 80) || 'your event', zoom: 15}, 'hotels-venue');
  else if (city) { form.elements.city.value = city; const slug = slugFor(city); show((slug && cityPlace(slug)) || {address: [city, q.get('country') || ''].filter(Boolean).join(', '), label: city, zoom: 13}, 'hotels-link'); }
  else {
    // No place in the address: show hotels for the visitor's own place straight away
    // (around their exact position when they shared it). The search box above changes it.
    const mine = savedPlace(), at = savedPoint(), c = mine && CITY_COORDS[mine.slug];
    if (mine && c) {
      form.elements.city.value = mine.name;
      show(at ? {lat: at.lat, lng: at.lng, label: 'you', zoom: 14, slug: mine.slug} : {lat: c[0], lng: c[1], label: mine.name, zoom: 13, slug: mine.slug}, 'hotels-my-place', {jump: location.hash ? false : 'now'});
    }
  }
}

// The cities api/lib/food-deals.js can search (Viator destinations).
export const FOOD_CITIES = Object.freeze(['London', 'Edinburgh', 'Dublin', 'Lisbon', 'Porto', 'Algarve', 'Madeira', 'Barcelona', 'Madrid', 'Seville', 'Malaga', 'Ibiza', 'Paris', 'Amsterdam', 'Rome']);
async function mountFood(root) {
  let city = new URLSearchParams(location.search).get('city') || savedPlace()?.name || 'London';
  if (!FOOD_CITIES.some(c => c.toLowerCase() === city.toLowerCase())) city = 'London';
  const draw = async () => {
    root.innerHTML = `<div class="wrap"><div class="tp-head"><div><span class="tp-label">Food &amp; drink deals</span><h2>Eat and drink in <em>${esc(city)}</em></h2></div>
<p>Food tours, tastings, tapas nights, dinner cruises and cooking classes, with real prices and reviews. Booked on Viator.</p></div>
${chips(FOOD_CITIES.map(c => [c, c]), city, 'data-city')}<div class="tp-grid"><div class="tp-loading">Finding food &amp; drink in ${esc(city)}…</div></div></div>`;
    addMore(root, 'food');
    const grid = root.querySelector('.tp-grid');
    try {
      const r = await fetch('/api/food-deals?city=' + encodeURIComponent(city)), j = await r.json();
      if (!r.ok) throw Error(j.error);
      grid.innerHTML = (j.deals || []).map(foodCard).join('') || empty(`No food deals in ${city} yet`, 'Try another city, or see restaurants below.', '', '');
    } catch { grid.innerHTML = empty('Food deals are not answering right now', 'Please try again in a minute.', '', ''); }
  };
  root.addEventListener('click', e => { const b = e.target.closest('[data-city]'); if (b) { city = b.dataset.city; draw(); } });
  draw();
}

function mountTrains(root) {
  root.innerHTML = `<div class="wrap"><div class="tp-head"><div><span class="tp-label">Trains</span><h2>Take the <em>train.</em></h2></div>
<p>UK and European rail on Trip.com: e-tickets, advance fares and railcards. Search your journey, or start from a popular route.</p></div>
${searchBox('trains', initialFlightDates({}))}<span class="tp-sub">Popular routes</span><div class="tp-grid">${RAIL_ROUTES.map(railCard).join('')}</div></div>`;
  wireSearch(root);
  addMore(root, 'trains');
}

if (typeof document !== 'undefined') {
  const start = () => document.querySelectorAll('[data-travel-page]').forEach(root => {
    if (root.dataset.mounted) return; root.dataset.mounted = '1';
    const kind = root.dataset.travelPage;
    if (kind === 'flights' || kind === 'packages') mountDeals(root, kind);
    else if (kind === 'hotels') mountHotels(root);
    else if (kind === 'food') mountFood(root);
    else if (kind === 'trains') mountTrains(root);
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true}); else start();
}
