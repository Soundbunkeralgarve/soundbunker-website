// Hotels on our own page: a live map and list of places to stay around a point, with current
// prices from the booking sites (Booking.com, Expedia, Vrbo and others) supplied by Stay22's
// map. The visitor searches and compares here; they leave only to book and pay with the
// provider they pick. Nothing is priced by us and nothing is shown until the ID below is set.
//
// STAY22_AID is Steve's Stay22 affiliate ID (public: it appears in the map address, it is not
// a secret). While it is empty the map stays off and the page keeps its Trip.com search.
export const STAY22_AID = 'theticketbunker';

const DAY = /^\d{4}-\d{2}-\d{2}$/, AID = /^[A-Za-z0-9_-]{2,40}$/;
export const hotelMapOn = (aid = STAY22_AID) => AID.test(aid) && aid !== 'demo_affiliate_id';
const whole = (v, lo, hi, fallback) => { const n = Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : fallback; };

// The map address for a place and stay. Coordinates win over a typed place name.
export function stayMapSrc({aid = STAY22_AID, lat, lng, address = '', checkin = '', checkout = '', adults = 2, children = 0, rooms = 1, currency = '', campaign = 'hotels', zoom = 13, wide = true, view = ''} = {}) {
  if (!hotelMapOn(aid)) return '';
  const p = new URLSearchParams({aid});
  const la = Number(lat), lo = Number(lng), point = lat !== '' && lat != null && lng !== '' && lng != null && Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180;
  if (point) { p.set('lat', la.toFixed(5)); p.set('lng', lo.toFixed(5)); }
  else if (String(address).trim()) p.set('address', String(address).trim().slice(0, 120));
  else return '';
  if (DAY.test(checkin) && DAY.test(checkout) && checkout > checkin) { p.set('checkin', checkin); p.set('checkout', checkout); }
  p.set('adults', String(whole(adults, 1, 30, 2)));
  if (whole(children, 1, 8, 0)) p.set('children', String(whole(children, 1, 8, 0)));
  p.set('rooms', String(whole(rooms, 1, 8, 1)));
  const cur = String(currency).toUpperCase();
  if (cur === 'GBP' || cur === 'EUR') p.set('currency', cur);
  p.set('campaign', String(campaign).toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 40) || 'hotels');
  p.set('zoom', String(whole(zoom, 3, 18, 13)));
  for (const [k, v] of Object.entries({ljs: 'en', mapstyle: 'dark', maincolor: '00e0a6', viewmode: view || (wide ? 'all' : 'map'), scroll: 'disabled'})) p.set(k, v);
  // Only ever sent as true: listviewexpand=false makes Stay22's list view come up empty (seen live, 8 Dec 2026).
  if (!view && wide) p.set('listviewexpand', 'true');
  // Our own form sets the place, dates and guests, so Stay22's copies of those controls are hidden.
  // The list keeps only the hotel cards: no search bar, filters or footer of its own.
  for (const k of ['hidecheckinout', 'hideguestpicker', 'hidemodeswitcher', 'hidefooter']) p.set(k, 'true');
  if (view === 'listview') for (const k of ['hidesearchbar', 'hidefilters', 'hidesettings']) p.set(k, 'true');
  return 'https://www.stay22.com/embed/gm?' + p;
}

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const CSS = `.hm{margin:6px 0 28px}.hm-head{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:baseline;justify-content:space-between;margin:0 0 12px}
.hm-head h3{font:900 30px/1 'Barlow Condensed',Impact,sans-serif;text-transform:uppercase;color:#fff;margin:0}.hm-head h3 em{font-style:normal;color:#00e0a6}
.hm-head p{margin:0;color:#a7adb6;font:500 14px/1.4 'DM Sans',Arial,sans-serif}
.hm-frame{display:block;width:100%;border:1px solid #2c2c3a;border-radius:20px;background:#101018}.hm-map{height:460px}.hm-list{height:900px;border:0;border-radius:18px;background:transparent;color-scheme:normal}
.hm-list-h{font:900 24px/1 'Barlow Condensed',Impact,sans-serif;text-transform:uppercase;color:#fff;margin:22px 0 10px}
.hm-note{margin:10px 0 0;color:#a7adb6;font:500 13px/1.5 'DM Sans',Arial,sans-serif}
.hm-near{min-height:48px;border-radius:999px;border:1px solid #00e0a6;background:none;color:#00e0a6;font:800 15px 'DM Sans',Arial,sans-serif;padding:0 18px;cursor:pointer}
.hm-near:hover{background:#00e0a6;color:#04140d}.hm-msg{margin:8px 0 0;color:#ff4f9a;font:600 14px 'DM Sans',Arial,sans-serif}
@media(max-width:560px){.hm-frame{border-radius:14px}.hm-map{height:380px}.hm-list{height:780px;border-radius:12px}.hm-head h3{font-size:26px}.hm-list-h{font-size:22px}}`;

// Draws the map for one search into `box`. Returns false when there is nothing to show.
export function showHotelMap(box, {label = '', ...search} = {}, {doc = document, width = doc.defaultView?.innerWidth || 1024} = {}) {
  // The map first, then the actual places to stay listed underneath it (photo, rating, price),
  // both from the same live search. `width` is kept for callers; the layout is the same on every screen.
  const src = stayMapSrc({...search, view: 'map'}), list = stayMapSrc({...search, view: 'listview'});
  if (!src) return false;
  if (!doc.getElementById('hm-css')) { const s = doc.createElement('style'); s.id = 'hm-css'; s.textContent = CSS; doc.head.append(s); }
  const stay = search.checkin && search.checkout ? `${search.checkin} to ${search.checkout} · ` : '';
  const place = esc(label || 'your search');
  box.innerHTML = `<div class="hm"><div class="hm-head"><h3>Places to stay near <em>${place}</em></h3><p>${esc(stay)}${esc(String(whole(search.adults, 1, 30, 2)))} adults${whole(search.children, 1, 8, 0) ? ' · ' + whole(search.children, 1, 8, 0) + (whole(search.children, 1, 8, 0) === 1 ? ' child' : ' children') : ''} · ${whole(search.rooms, 1, 8, 1)} ${whole(search.rooms, 1, 8, 1) === 1 ? 'room' : 'rooms'}</p></div>
<iframe class="hm-frame hm-map" title="Map of places to stay near ${place}, with current prices" src="${esc(src)}" loading="eager" referrerpolicy="strict-origin-when-cross-origin" allow="geolocation 'none'"></iframe>
<h4 class="hm-list-h">Hotels and places to stay near ${place}</h4>
<iframe class="hm-frame hm-list" title="List of hotels and places to stay near ${place}, with photos, ratings and current prices" src="${esc(list)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="geolocation 'none'"></iframe>
<p class="hm-note">Set your dates, guests and rooms above first: the prices below are for exactly those. Then open a place to finish the booking and pay with that provider (Booking.com, Expedia, Vrbo or the one named). They confirm the final price before you pay. TicketBunker may earn commission. Map and list by Stay22.</p></div>`;
  return true;
}
