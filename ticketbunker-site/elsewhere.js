// "Going somewhere else?": a short row of big city cards near the top of the main page, so a
// visitor planning a trip can jump straight to what's on in London, Dublin, Barcelona and the rest.
// No counts or prices here: each card only names the city and what it is known for, and opens
// that city's own page, where the live listings are.
import {CITY_PAGES} from './city-places.js?v=20261122';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const ELSEWHERE = Object.freeze(['london', 'dublin', 'barcelona', 'amsterdam', 'manchester', 'lisbon', 'paris', 'edinburgh', 'berlin', 'ibiza', 'rome', 'prague', 'algarve']);
const SHOWN = 10;

// Own tickets first, everything else after, each group keeping its order.
export const ownFirst = list => [...list.filter(i => i?.source === 'ticketbunker'), ...list.filter(i => i?.source !== 'ticketbunker')];

export function elsewhereHtml(here = '') {
  const cities = ELSEWHERE.filter(s => s !== here).map(s => CITY_PAGES.find(([slug]) => slug === s)).filter(Boolean).slice(0, SHOWN);
  if (!cities.length) return '';
  const cards = cities.map(([slug, label, , , blurb]) => `<a class="ew-card" href="/${esc(slug)}#city-hub"><img src="/assets/city-photos/pdf/${esc(slug)}.jpg" alt="" loading="lazy"><span class="ew-shade"></span><span class="ew-copy"><strong>${esc(label)}</strong><small>${esc(String(blurb || '').replace(/^./, c => c.toUpperCase()))}</small></span></a>`).join('');
  return `<div class="wrap"><div class="section-head"><div><span class="label">Going somewhere else?</span><h2 id="elsewhere-h">Let us help you <em>plan it.</em></h2></div><a class="head-link" href="/?choose=1#all-places">All places →</a></div><div class="ew-track">${cards}</div></div>`;
}

export const ELSEWHERE_CSS = `.elsewhere{padding:26px 0 8px}.elsewhere .section-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin:0 0 14px}
.elsewhere h2{font:900 clamp(34px,5vw,56px)/.92 'Barlow Condensed',Impact,sans-serif;text-transform:uppercase;color:#fff;margin:4px 0 0}.elsewhere h2 em{font-style:normal;color:#00e0a6}
.ew-track{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(200px,1fr);gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;padding-bottom:6px}.ew-track::-webkit-scrollbar{display:none}
.ew-card{position:relative;isolation:isolate;display:flex;align-items:flex-end;min-height:230px;border-radius:18px;overflow:hidden;scroll-snap-align:start;text-decoration:none;color:#fff;border:1px solid #23232f;transition:transform .2s}
.ew-card:hover{transform:translateY(-3px);border-color:#00e0a6}.ew-card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;transition:transform 6s ease}.ew-card:hover img{transform:scale(1.08)}
.ew-shade{position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,#07070b00 35%,#07070bd9 100%)}
.ew-copy{display:flex;flex-direction:column;gap:4px;padding:16px}.ew-copy strong{font:900 34px/.9 'Barlow Condensed',Impact,sans-serif;text-transform:uppercase}.ew-copy small{font:600 13px/1.35 'DM Sans',Arial,sans-serif;color:#dfe5e8;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.top-merch{padding:10px 0 4px}
@media(max-width:760px){.ew-track{grid-auto-columns:68%}.ew-card{min-height:200px}.elsewhere{padding-top:20px}}`;
