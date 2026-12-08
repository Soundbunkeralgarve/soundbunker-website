// The visitor's own place (set by my-place.js), so every page opens on it and not on London.
// Only the place is kept on the device; an exact position, when shared, lives in this tab only.
import {CITY_PAGES} from './city-places.js?v=20261122';
export function savedPlace(store = globalThis.localStorage) {
  try {
    const s = JSON.parse(store?.getItem('tb-my-place') || 'null'), row = s && CITY_PAGES.find(([slug]) => slug === s.slug);
    return row ? {slug: row[0], name: row[1].replace(/^the /, ''), country: row[2]} : null;
  } catch { return null; }
}
export function savedPoint(store = globalThis.sessionStorage) {
  try { const p = JSON.parse(store?.getItem('tb-my-point') || 'null'); return p && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? {lat: p.lat, lng: p.lng} : null; } catch { return null; }
}
