// Airport transfer prices shown on our own page, booked on intui.travel. Vehicles and prices come
// from the intui.travel API (a Travelpayouts partner brand, issued to our project on 8 Dec 2026).
// Off until INTUI_API_KEY is set in Vercel. Prices are the provider's answer at the time shown;
// intui.travel confirms the final price when the visitor books and pays there.
import {safeListing} from './listing-safety.js';

const API = 'https://api.intui.travel/ver1_0/GetAvailCar/';
const LINKS = 'https://api.travelpayouts.com/links/v1/create';
const MARKER = 811245, PROJECT = 606255; // public Travelpayouts account and project IDs
const IATA = /^[A-Z]{3}$/, WHEN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const CURRENCIES = new Set(['GBP', 'EUR']);
const cache = new Map();

const text = (v, max = 160) => String(v ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const whole = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n) : null; };
// Booking links must be intui.travel pages; a partner link must be a Travelpayouts redirect.
export function bookingUrl(v) {
  try { const u = new URL(String(v || '')); return u.protocol === 'https:' && /(^|\.)intui\.travel$/.test(u.hostname) ? u.href : ''; } catch { return ''; }
}
const partnerUrl = v => { try { const u = new URL(String(v || '')); return u.protocol === 'https:' && /(^|\.)(tp\.st|tp\.media|intui\.travel)$/.test(u.hostname) ? u.href : ''; } catch { return ''; } };

// The price for the whole party in the asked currency. The API gives a number, or one value per currency.
export function totalPrice(pricing, currency) {
  const all = pricing?.allprice ?? pricing?.allPrice;
  const pick = all && typeof all === 'object' ? (all[currency] ?? all[currency.toLowerCase()] ?? null) : all;
  const n = Number(typeof pick === 'object' && pick ? pick.price ?? pick.value : pick);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
}

// One vehicle from the API → a card, or null when it has no real price or no safe booking page.
export function transferItem(raw, currency) {
  const info = raw?.info || raw || {}, priceCents = totalPrice(raw?.pricing || info.pricing, currency);
  const url = bookingUrl(info.intuiUrlOrderSingle || info.IntuiUrlOrderSingle);
  if (!priceCents || !url) return null;
  const shared = String(info.vehicle_type || '').toLowerCase() === 'shuttle';
  const kind = text(info.type_vehicle, 40), klass = text(info.vehicle_class, 40);
  const title = [shared ? 'Shared shuttle' : 'Private transfer', kind && !/^n\/?a$/i.test(kind) ? kind : ''].filter(Boolean).join(' · ');
  const item = {
    id: text(info.productid, 40), title, shared, vehicleClass: klass && !/^n\/?a$/i.test(klass) ? klass : '', description: text(info.vehicle_description, 140),
    seats: whole(info.maxpax), bags: whole(info.luggage), minutes: whole(info.transfertime), freeCancelHours: whole(info.free_cancellation),
    perPerson: !!Number(info.perperson), meetGreet: !!Number(raw?.additional?.meet_greet), image: /^https:\/\//.test(info.carImgUrl || '') ? String(info.carImgUrl) : '',
    priceCents, currency: currency.toLowerCase(), url
  };
  return safeListing({title: item.title, description: item.description, seller: 'intui.travel'}) ? item : null;
}

export function normaliseTransfers(json, {currency = 'EUR', direction = 'from'} = {}) {
  if (String(json?.status || '').toLowerCase() !== 'ok') return {quotes: [], listUrl: ''};
  const list = direction === 'to' ? json.returning : json.travelling;
  const seen = new Set(), quotes = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const item = transferItem(raw, currency);
    if (!item || seen.has(item.url)) continue;
    seen.add(item.url); quotes.push(item);
  }
  quotes.sort((a, b) => a.priceCents - b.priceCents);
  return {quotes: quotes.slice(0, 10), listUrl: bookingUrl(json.LocationInfo?.IntuiUrlTransfersList), place: text(json.LocationInfo?.AirportName, 80)};
}

// Turns intui.travel pages into our Travelpayouts partner links (at most 10 per request).
// If that service is not answering, the plain intui.travel pages are kept so visitors can still book.
export async function partnerLinks(urls, {token, fetchImpl = fetch} = {}) {
  const out = new Map();
  if (!token || !urls.length) return out;
  try {
    const r = await fetchImpl(LINKS, {method: 'POST', headers: {'X-Access-Token': token, 'Content-Type': 'application/json'}, signal: AbortSignal.timeout(6000),
      body: JSON.stringify({trs: PROJECT, marker: MARKER, shorten: false, links: urls.slice(0, 10).map(url => ({url, sub_id: 'transfers'}))})});
    if (!r.ok) return out;
    for (const l of (await r.json())?.result?.links || []) { const p = l.code === 'success' ? partnerUrl(l.partner_url) : ''; if (p && l.url) out.set(l.url, p); }
  } catch { /* keep the plain links */ }
  return out;
}

export async function transferQuotes({iata, lat, lng, when, adults = 2, direction = 'from', currency = 'EUR'},
  {key = process.env.INTUI_API_KEY, token = process.env.TRAVELPAYOUTS_TOKEN, fetchImpl = fetch, now = Date.now()} = {}) {
  key = String(key || '').trim(); token = String(token || '').trim();
  if (!key) return {enabled: false, quotes: []};
  const la = Number(lat), lo = Number(lng), people = Number(adults);
  if (!IATA.test(iata) || !WHEN.test(when) || lat === '' || lng === '' || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180 ||
    !Number.isInteger(people) || people < 1 || people > 16 || !CURRENCIES.has(currency) || !['from', 'to'].includes(direction))
    throw Object.assign(Error('Choose an airport, a place, a date and time, and how many people.'), {status: 400});
  if (Date.parse(when + ':00Z') < now - 864e5) throw Object.assign(Error('Choose a date from today onwards.'), {status: 400});
  const id = [iata, la.toFixed(3), lo.toFixed(3), when, people, direction, currency].join('|'), hit = cache.get(id);
  if (hit && hit.until > now) return hit.value;
  const stamp = when + ':00';
  const body = {apikey: key, coordinatesType: 'IG', iata, gpsLatR: la, gpsLngR: lo, bookingType: direction === 'to' ? 3 : 2, adults: people, childs: 0, infants: 0,
    childseat: 0, booster: 0, currency, lang: 'en', multiprice: 0, ...(direction === 'to' ? {departureDateTime: stamp} : {arrivalDateTime: stamp})};
  let json;
  try {
    const r = await fetchImpl(API, {method: 'POST', headers: {'Content-Type': 'application/json', Accept: 'application/json'}, body: JSON.stringify(body), signal: AbortSignal.timeout(12000)});
    if (!r.ok) throw Error('status ' + r.status);
    json = await r.json();
  } catch { throw Error('Transfer prices are not answering right now.'); } // never pass on the request: it carries the key
  if (String(json?.status || '').toLowerCase() === 'authorization_error') throw Error('Transfer prices are not answering right now.');
  const {quotes, listUrl, place} = normaliseTransfers(json, {currency, direction});
  const links = await partnerLinks([...quotes.map(q => q.url), listUrl].filter(Boolean).slice(0, 10), {token, fetchImpl});
  const value = {enabled: true, airport: place || iata, direction, quotes: quotes.map(q => ({...q, url: links.get(q.url) || q.url})),
    listUrl: links.get(listUrl) || listUrl, tracked: links.size > 0, at: new Date(now).toISOString()};
  cache.set(id, {value, until: now + 10 * 60000});
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  return value;
}

export async function handleTransferQuotes(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({error: 'Method not allowed.'}); }
  const q = req.query || {};
  // With no search, say only whether transfer prices are switched on.
  if (!q.iata) return res.status(200).json({enabled: !!String(process.env.INTUI_API_KEY || '').trim()});
  try {
    const out = await transferQuotes({iata: String(q.iata).toUpperCase(), lat: String(q.lat ?? ''), lng: String(q.lng ?? ''), when: String(q.when || ''),
      adults: Number(q.adults || 2), direction: q.direction === 'to' ? 'to' : 'from', currency: String(q.currency || 'EUR').toUpperCase()});
    if (out.enabled) res.setHeader('Cache-Control', 'public, max-age=300');
    return res.status(200).json(out);
  } catch (e) {
    return res.status(e.status || 502).json({error: e.status ? e.message : 'Transfer prices are not answering right now.'});
  }
}
