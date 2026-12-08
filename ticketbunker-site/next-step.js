// "What's next" after a partner booking. Partner sites take the payment in a new tab and we
// cannot bring the visitor back from there, but our own tab stays open behind it. When they
// return to it after tapping Book, this shows one simple next step: a place to stay for the
// same dates, then getting there. Nothing here claims a booking was made.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const later = (iso, days) => new Date(Date.parse(iso + 'T00:00:00Z') + days * 864e5).toISOString().slice(0, 10);

// The event's own calendar day where it happens, or '' for open-dated listings.
export function listingDay(item) {
  if (!item?.startsAt || Number.isNaN(Date.parse(item.startsAt))) return '';
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: item.timezone || 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit'})
      .formatToParts(new Date(item.startsAt)).map(x => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}`;
  } catch { return ''; }
}

// The next steps for a listing, all on our own pages: stay first, then getting there.
export function nextSteps(item = {}, today = new Date().toISOString().slice(0, 10)) {
  const day = listingDay(item), dates = day && day >= today ? {from: day, to: later(day, 2), adults: '2'} : {};
  const place = Number.isFinite(item.lat) && Number.isFinite(item.lng) ? {lat: String(item.lat), lng: String(item.lng), near: item.venue || item.city || ''} : {};
  const where = {city: item.city || '', country: item.countryCode || ''};
  if (!where.city && !place.lat) return [];
  return [
    {kind: 'stay', label: place.lat ? 'Find a hotel near the venue' : 'Find a hotel in ' + where.city, url: '/hotels?' + new URLSearchParams({...place, ...where, ...dates})},
    {kind: 'travel', label: 'Sort how you get there', url: '/travel?' + new URLSearchParams({...where, ...(dates.from ? {depart: dates.from, back: dates.to} : {})}) + '#flights'}
  ];
}

export function nextStepHtml(item, seller, steps) {
  return `<div class="ns-box"><button type="button" class="ns-x" aria-label="Close">×</button><small>Next step</small>
<b>Back from ${esc(seller || 'booking')}? Sort the rest of your trip.</b>
<div class="ns-actions">${steps.map((s, n) => `<a class="${n ? 'ns-alt' : 'ns-go'}" href="${esc(s.url)}">${esc(s.label)}</a>`).join('')}</div></div>`;
}

const CSS = `.ns{position:fixed;left:0;right:0;bottom:0;z-index:2147481000;padding:14px;display:grid;place-items:center;pointer-events:none;font-family:'DM Sans',Arial,sans-serif}
.ns-box{pointer-events:auto;position:relative;width:min(560px,100%);background:#101018;color:#f4f6f8;border:1px solid #00e0a6;border-radius:20px;padding:18px 20px;box-shadow:0 24px 70px #000c}
.ns-box small{display:block;font:800 11px/1 'DM Sans',Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#00e0a6;margin-bottom:6px}
.ns-box b{display:block;font:800 22px/1.1 'Barlow Condensed',Impact,sans-serif;text-transform:uppercase;margin-right:28px}
.ns-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}.ns-go,.ns-alt{border-radius:999px;padding:12px 18px;font-weight:800;font-size:15px;text-decoration:none}
.ns-go{background:#00e0a6;color:#04140d}.ns-alt{border:1px solid #2c2c3a;color:#f4f6f8}.ns-x{position:absolute;top:8px;right:12px;background:none;border:0;color:#a7adb6;font-size:24px;cursor:pointer}
@media(max-width:560px){.ns{padding:10px 10px 84px}.ns-go,.ns-alt{flex:1 1 100%;text-align:center}}`;

// Wires the listing page: after a tap on its Book button, show the next step when this tab is seen again.
export function wireNextStep(item, {doc = globalThis.document} = {}) {
  const steps = nextSteps(item), book = doc?.querySelector('a.partner-book');
  if (!book || !steps.length) return false;
  let left = false, shown = false;
  const show = () => {
    if (shown) return; shown = true;
    const style = doc.createElement('style'); style.textContent = CSS; doc.head.append(style);
    const box = doc.createElement('div'); box.className = 'ns'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Next step for your trip');
    box.innerHTML = nextStepHtml(item, item.seller, steps);
    box.addEventListener('click', e => { if (e.target.closest('.ns-x')) box.remove(); });
    doc.body.append(box);
  };
  // Capture phase, so it still counts when the coupon pop-up handles the tap first.
  doc.addEventListener('click', e => { if (e.target.closest?.('a.partner-book, .tb-coupon-go, .tb-coupon-skip')) left = true; }, true);
  doc.addEventListener('visibilitychange', () => { if (left && doc.visibilityState === 'visible') show(); });
  globalThis.addEventListener?.('focus', () => { if (left) show(); });
  return true;
}
