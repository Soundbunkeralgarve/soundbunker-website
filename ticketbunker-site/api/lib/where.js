// Roughly where a visitor is, from the position Vercel's network works out for their internet
// connection. Used once on a first visit to open the closest place we cover. Nothing is stored
// or logged, and no address is ever sent back: only a rounded position.
const num = (v, max) => { const n = Number(v); return v != null && v !== '' && Number.isFinite(n) && Math.abs(n) <= max ? Math.round(n * 100) / 100 : null; };
export function whereFrom(headers = {}) {
  const lat = num(headers['x-vercel-ip-latitude'], 90), lng = num(headers['x-vercel-ip-longitude'], 180);
  const country = /^[A-Z]{2}$/.test(String(headers['x-vercel-ip-country'] || '')) ? headers['x-vercel-ip-country'] : '';
  return lat === null || lng === null ? {} : {lat, lng, country};
}
export function handleWhere(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({error: 'Method not allowed.'}); }
  return res.status(200).json(whereFrom(req.headers));
}
