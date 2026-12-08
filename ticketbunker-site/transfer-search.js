// Airport transfer search on our own page: real vehicles and prices from intui.travel
// (/api/transfer-quotes), booked and paid for on intui.travel. The whole block stays hidden
// until the server says transfer prices are switched on, so nothing is dressed up as a search.
import {CITY_PAGES} from './city-places.js?v=20261122';
import {CITY_COORDS} from './city-coords.js?v=20261122';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
// [IATA code, name shown, the city page it serves]
export const AIRPORTS = Object.freeze([
  ['LHR', 'London Heathrow', 'london'], ['LGW', 'London Gatwick', 'london'], ['STN', 'London Stansted', 'london'], ['LTN', 'London Luton', 'london'], ['LCY', 'London City', 'london'],
  ['MAN', 'Manchester', 'manchester'], ['BHX', 'Birmingham', 'birmingham'], ['BRS', 'Bristol', 'bristol'], ['LPL', 'Liverpool', 'liverpool'], ['LBA', 'Leeds Bradford', 'leeds'],
  ['NCL', 'Newcastle', 'newcastle'], ['EDI', 'Edinburgh', 'edinburgh'], ['GLA', 'Glasgow', 'glasgow'], ['BFS', 'Belfast International', 'belfast'], ['DUB', 'Dublin', 'dublin'],
  ['FAO', 'Faro (Algarve)', 'algarve'], ['LIS', 'Lisbon', 'lisbon'], ['OPO', 'Porto', 'porto'], ['FNC', 'Madeira (Funchal)', 'madeira'],
  ['BCN', 'Barcelona', 'barcelona'], ['MAD', 'Madrid', 'madrid'], ['AGP', 'Málaga', 'malaga'], ['ALC', 'Alicante', 'alicante'], ['SVQ', 'Seville', 'seville'], ['VLC', 'Valencia', 'valencia'],
  ['IBZ', 'Ibiza', 'ibiza'], ['PMI', 'Palma de Mallorca', 'mallorca'], ['TFS', 'Tenerife South', 'tenerife'], ['LPA', 'Gran Canaria', 'gran-canaria'], ['ACE', 'Lanzarote', 'lanzarote'],
  ['CDG', 'Paris Charles de Gaulle', 'paris'], ['ORY', 'Paris Orly', 'paris'], ['NCE', 'Nice', 'nice'], ['AMS', 'Amsterdam Schiphol', 'amsterdam'], ['BRU', 'Brussels', 'brussels'],
  ['BER', 'Berlin', 'berlin'], ['MUC', 'Munich', 'munich'], ['FCO', 'Rome Fiumicino', 'rome'], ['MXP', 'Milan Malpensa', 'milan'], ['VCE', 'Venice', 'venice'],
  ['PRG', 'Prague', 'prague'], ['BUD', 'Budapest', 'budapest'], ['VIE', 'Vienna', 'vienna'], ['ATH', 'Athens', 'athens'], ['CPH', 'Copenhagen', 'copenhagen']]);
const PLACES = CITY_PAGES.filter(([slug]) => CITY_COORDS[slug]).map(([slug, name]) => [slug, name.replace(/^the /, '')]);
export const placeFor = typed => { const want = String(typed || '').trim().toLowerCase(); return PLACES.find(([slug, name]) => name.toLowerCase() === want || slug === want) || null; };
const POUNDS = new Set(['london', 'manchester', 'birmingham', 'bristol', 'liverpool', 'leeds', 'newcastle', 'edinburgh', 'glasgow', 'belfast']);
export const currencyFor = iata => POUNDS.has(AIRPORTS.find(([code]) => code === iata)?.[2]) ? 'GBP' : 'EUR';
const money = (cents, cur) => new Intl.NumberFormat('en-GB', {style: 'currency', currency: String(cur || 'eur').toUpperCase()}).format(cents / 100);
const clock = iso => { try { return new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}).format(new Date(iso)); } catch { return ''; } };

export function transferCard(q, checkedAt) {
  const facts = [q.seats ? `Up to ${q.seats} people` : '', q.bags ? `${q.bags} bags` : '', q.minutes ? `About ${q.minutes} min` : '',
    q.freeCancelHours ? `Free cancellation up to ${q.freeCancelHours}h before` : '', q.meetGreet ? 'Driver meets you with a name sign' : ''].filter(Boolean);
  return `<article class="ts-card">${q.image ? `<img src="${esc(q.image)}" alt="" loading="lazy">` : '<span class="ts-noimg" aria-hidden="true"></span>'}<div class="ts-body">
<span class="ts-tag">${esc(q.vehicleClass || (q.shared ? 'Shared' : 'Private'))}</span><h3>${esc(q.title)}</h3>${q.description ? `<p>${esc(q.description)}</p>` : ''}
<ul>${facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
<div class="ts-price"><small>From</small> <b>${esc(money(q.priceCents, q.currency))}</b><span>${q.perPerson ? 'for your group, priced per person' : 'for the vehicle'} · checked ${esc(clock(checkedAt))}</span></div>
<a class="ts-go" href="${esc(q.url)}" target="_blank" rel="sponsored noopener noreferrer">Book on intui.travel ↗</a></div></article>`;
}

export function resultsHtml(data) {
  if (!data.quotes?.length) return `<div class="ts-empty"><b>No transfers found for that trip</b><p>Try another time, a nearby airport or fewer people. We only show real prices.</p></div>`;
  return `<p class="ts-note">${data.quotes.length} option${data.quotes.length > 1 ? 's' : ''} from ${esc(data.airport)}, cheapest first. You book and pay on intui.travel, which confirms the final price before you pay. TicketBunker may earn commission.</p>
<div class="ts-grid">${data.quotes.map(q => transferCard(q, data.at)).join('')}</div>${data.listUrl ? `<p class="ts-more"><a href="${esc(data.listUrl)}" target="_blank" rel="sponsored noopener noreferrer">See every vehicle for this trip on intui.travel ↗</a></p>` : ''}`;
}

const CSS = `.ts{padding:56px 0 36px;background:#07070b;color:#f4f6f8}.ts h2{font:900 clamp(2rem,4vw,3rem)/1 'Barlow Condensed',Impact,sans-serif;text-transform:uppercase;margin:0 0 8px}.ts h2 em{font-style:normal;color:#00e0a6}
.ts-lead{color:#a7adb6;margin:0 0 18px;max-width:60ch}.ts-form{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;padding:20px;border-radius:22px;background:linear-gradient(180deg,#16161f,#0e0e16);border:1px solid #00e0a659}
.ts-form label{display:flex;flex-direction:column;gap:6px;flex:1 1 150px;min-width:0;font:600 13px 'DM Sans',Arial,sans-serif;color:#c3c8cf}.ts-form label.ts-wide{flex:2 1 220px}
.ts-form input,.ts-form select{min-height:48px;border-radius:12px;border:1px solid #2c2c3a;background:#07070b;color:#fff;padding:0 12px;font:600 15px 'DM Sans',Arial,sans-serif;width:100%;box-sizing:border-box}
.ts-form button,.ts-go{min-height:48px;border:0;border-radius:999px;background:#00e0a6;color:#04140d;font:800 15px 'DM Sans',Arial,sans-serif;padding:0 22px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center}
.ts-form button:hover,.ts-go:hover{background:#ff4f9a;color:#20030f}.ts-msg{margin:12px 0 0;color:#ff4f9a;font-weight:600}.ts-note{color:#a7adb6;font-size:14px;margin:18px 0 12px}
.ts-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:18px}.ts-card{background:#101018;border:1px solid #2c2c3a;border-radius:20px;overflow:hidden;display:flex;flex-direction:column}
.ts-card img,.ts-noimg{display:block;width:100%;height:150px;object-fit:contain;background:#16161f}.ts-body{padding:16px;display:flex;flex-direction:column;gap:8px;flex:1}
.ts-tag{font:800 11px/1 'DM Sans',Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#00e0a6}.ts-card h3{font:800 24px/1.05 'Barlow Condensed',Impact,sans-serif;text-transform:uppercase;margin:0}
.ts-card p{margin:0;color:#a7adb6;font-size:14px}.ts-card ul{margin:0;padding-left:18px;color:#c3c8cf;font-size:14px;line-height:1.6}.ts-price{margin-top:auto}.ts-price small{text-transform:uppercase;font-weight:700;font-size:11px;letter-spacing:.08em}
.ts-price b{font:900 30px/1 'Barlow Condensed',Impact,sans-serif}.ts-price span{display:block;color:#a7adb6;font-size:12px;margin-top:4px}.ts-empty{padding:26px;border:1px dashed #2c2c3a;border-radius:18px;margin-top:18px}.ts-empty p{color:#a7adb6;margin:6px 0 0}
.ts-more{margin:16px 0 0}.ts-more a{color:#00e0a6;font-weight:700}@media(max-width:560px){.ts{padding:40px 0 24px}.ts .wrap{padding:0 16px}.ts-grid{grid-template-columns:1fr}.ts-form button{width:100%}}`;

export async function mountTransferSearch(root, {fetchImpl = fetch, doc = globalThis.document, loc = globalThis.location} = {}) {
  let on = false;
  try { on = (await (await fetchImpl('/api/transfer-quotes')).json()).enabled === true; } catch { /* stays hidden */ }
  if (!on) return false;
  const s = doc.createElement('style'); s.textContent = CSS; doc.head.append(s);
  const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10), q = new URLSearchParams(loc.search), city = placeFor(q.get('city')) || placeFor('london');
  const first = AIRPORTS.find(([, , slug]) => slug === city[0]) || AIRPORTS[0];
  root.innerHTML = `<div class="wrap"><h2>Airport transfer <em>prices.</em></h2><p class="ts-lead">Search a private car or shared shuttle between the airport and where you are staying. Real prices show here; you book and pay on intui.travel.</p>
<form class="ts-form"><label>Direction<select name="direction"><option value="from">From the airport</option><option value="to">To the airport</option></select></label>
<label class="ts-wide">Airport<select name="iata">${AIRPORTS.map(([code, name]) => `<option value="${code}"${code === first[0] ? ' selected' : ''}>${esc(name)} (${code})</option>`).join('')}</select></label>
<label class="ts-wide">Town or city<input name="place" list="ts-places" value="${esc(city[1])}" autocomplete="off" required><datalist id="ts-places">${PLACES.map(([, name]) => `<option value="${esc(name)}">`).join('')}</datalist></label>
<label>Date<input name="date" type="date" value="${tomorrow}" min="${new Date().toISOString().slice(0, 10)}" required></label><label>Time<input name="time" type="time" value="12:00" step="300" required></label>
<label>People<select name="adults">${[1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 16].map(n => `<option${n === 2 ? ' selected' : ''}>${n}</option>`).join('')}</select></label><button type="submit">Search transfers</button></form>
<p class="ts-msg" role="status" hidden></p><div data-ts-results aria-live="polite"></div></div>`;
  root.hidden = false;
  const form = root.querySelector('form'), box = root.querySelector('[data-ts-results]'), msg = root.querySelector('.ts-msg');
  const say = t => { msg.textContent = t; msg.hidden = !t; };
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const f = form.elements, place = placeFor(f.place.value);
    if (!place) return say('Pick a town or city from the list.');
    const [lat, lng] = CITY_COORDS[place[0]];
    say(''); box.innerHTML = '<p class="ts-note">Checking transfer prices…</p>';
    try {
      const r = await fetchImpl('/api/transfer-quotes?' + new URLSearchParams({iata: f.iata.value, lat, lng, when: f.date.value + 'T' + f.time.value.slice(0, 5), adults: f.adults.value, direction: f.direction.value, currency: currencyFor(f.iata.value)}));
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      box.innerHTML = resultsHtml(j);
    } catch (err) { box.innerHTML = ''; say(err.message || 'Transfer prices are not answering right now. Please try again in a minute.'); }
  });
  return true;
}

if (typeof document !== 'undefined') {
  const start = () => document.querySelectorAll('[data-transfer-search]').forEach(root => { if (!root.dataset.mounted) { root.dataset.mounted = '1'; mountTransferSearch(root); } });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true}); else start();
}
