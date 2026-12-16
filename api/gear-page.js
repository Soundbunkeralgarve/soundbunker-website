// Server-rendered product page for the Pro Audio Store: /gear/<sku>
// Gives Google, Meta and shoppers a real landing page with price, delivery and Product structured data.
import { GEAR, BUNDLES } from './lib/gear-catalog.js';
import { INFO } from './lib/gear-info.js';
import { DELIVERY } from './lib/gear-orders.js';

const SITE = 'https://www.soundbunker.pt';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const euro = c => `€${(c / 100).toLocaleString('en-IE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function productUrl(sku) { return `${SITE}/gear/${encodeURIComponent(sku)}`; }
export function productTitle(sku) {
  const [, name] = GEAR[sku] || []; const [brand] = INFO[sku] || [];
  if (!name) return '';
  return BUNDLES[sku] || !brand || name.toLowerCase().startsWith(brand.toLowerCase()) ? name : `${brand} ${name}`;
}
export function productDescription(sku) {
  const [, cat] = INFO[sku] || []; const parts = BUNDLES[sku];
  if (parts) return `${productTitle(sku)}. Bundle includes: ${parts.map(([id, q]) => `${q} × ${GEAR[id]?.[1] || id}`).join(', ')}. One delivery from SoundBunker Algarve, Portugal.`;
  return `${productTitle(sku)} — ${cat || 'pro audio'} from SoundBunker Algarve's Pro Audio Store. New, with manufacturer warranty. Price includes VAT. Delivery to Portugal and Spain.`;
}

export default function handler(req, res) {
  const sku = String(new URL(req.url, 'http://x').searchParams.get('sku') || '').slice(0, 40);
  const item = GEAR[sku];
  if (!item) { res.statusCode = 404; res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(`<!doctype html><meta charset="utf-8"><title>Product not found | SoundBunker</title><meta name="robots" content="noindex"><p style="font-family:sans-serif;padding:40px">This product is no longer available. <a href="/pro-audio.html#store">Back to the Pro Audio Store</a></p>`); }
  const [cents] = item; const [brand = 'SoundBunker', cat = '', gtin = '', img = ''] = INFO[sku] || [];
  const title = productTitle(sku), desc = productDescription(sku), url = productUrl(sku);
  const image = img ? `${SITE}${img}` : `${SITE}/assets/equipment/campaign/pro-audio-real.webp`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product', name: title, sku, mpn: sku, brand: { '@type': 'Brand', name: brand },
    description: desc, image: [image], category: cat, ...(gtin ? { gtin } : {}),
    offers: { '@type': 'Offer', url, priceCurrency: 'EUR', price: (cents / 100).toFixed(2), availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: 'SoundBunker Algarve' },
      shippingDetails: Object.entries(DELIVERY).map(([cc, r]) => ({ '@type': 'OfferShippingDetails', shippingRate: { '@type': 'MonetaryAmount', value: (r.cents / 100).toFixed(2), currency: 'EUR' }, shippingDestination: { '@type': 'DefinedRegion', addressCountry: cc },
        deliveryTime: { '@type': 'ShippingDeliveryTime', handlingTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 2, unitCode: 'DAY' }, transitTime: { '@type': 'QuantitativeValue', minValue: r.min, maxValue: r.max, unitCode: 'DAY' } } })),
      hasMerchantReturnPolicy: { '@type': 'MerchantReturnPolicy', applicableCountry: ['PT', 'ES'], returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: 14, returnMethod: 'https://schema.org/ReturnByMail', returnFees: 'https://schema.org/ReturnShippingFees' } }
  };
  const parts = BUNDLES[sku] ? `<h2>What's in the kit</h2><ul class="gp-parts">${BUNDLES[sku].map(([id, q]) => `<li>${q} × <a href="/gear/${encodeURIComponent(id)}">${esc(GEAR[id]?.[1] || id)}</a></li>`).join('')}</ul>` : '';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | ${euro(cents)} | SoundBunker Pro Audio Store</title>
<meta name="description" content="${esc(desc.slice(0, 155))}"><link rel="canonical" href="${url}">
<meta property="og:type" content="product"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc.slice(0, 200))}"><meta property="og:url" content="${url}"><meta property="og:image" content="${image}">
<meta property="product:price:amount" content="${(cents / 100).toFixed(2)}"><meta property="product:price:currency" content="EUR"><meta property="product:availability" content="in stock"><meta property="product:condition" content="new"><meta property="product:brand" content="${esc(brand)}"><meta property="product:retailer_item_id" content="${esc(sku)}">
<link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/digital-showcase.css?v=20261216"><link rel="stylesheet" href="/store-bar.css?v=20261216"><link rel="stylesheet" href="/gear-store.css?v=20261216-more">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>body{background:#0b0b0e;color:#fff;font-family:Inter,system-ui,sans-serif;margin:0}.gp{max-width:1100px;margin:0 auto;padding:40px 20px 80px;display:grid;grid-template-columns:1fr 1fr;gap:40px}.gp-img{border-radius:16px;overflow:hidden;background:#fff;aspect-ratio:1;display:grid;place-items:center}.gp-img img{width:100%;height:100%;object-fit:${img ? 'contain' : 'cover'}}.gp h1{font-size:clamp(26px,3.4vw,40px);line-height:1.1;margin:8px 0 12px;letter-spacing:-.02em}.gp .brand{font:600 12px/1 'IBM Plex Mono',monospace;letter-spacing:.16em;text-transform:uppercase;color:#c9a6f5}.gp .price{font-size:32px;font-weight:700;margin:16px 0 4px}.gp .vat{color:#8f8b99;font-size:13px}.gp ul.facts{list-style:none;padding:0;margin:20px 0;display:grid;gap:8px;color:#d8d5df}.gp ul.facts li:before{content:'✓ ';color:#7fe0a6}.gp-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}.gp-actions button,.gp-actions a{border:0;border-radius:999px;padding:14px 22px;font:700 15px/1 Inter,sans-serif;cursor:pointer;text-decoration:none}.gp-actions button{background:#a97be0;color:#0b0b0e}.gp-actions a{background:#ffffff14;color:#fff}.gp-parts a{color:#c9a6f5}.gp-crumb{max-width:1100px;margin:0 auto;padding:18px 20px 0;color:#8f8b99;font-size:13px}.gp-crumb a{color:#b9b6c2}@media(max-width:760px){.gp{grid-template-columns:1fr;gap:24px;padding-top:20px}}</style></head>
<body><header style="padding:16px 20px;border-bottom:1px solid #ffffff14"><a href="/"><img src="/soundbunker-logo-white.png" alt="SoundBunker" width="180" height="26" style="height:26px;width:auto"></a></header>
<nav class="sb-storebar" aria-label="SoundBunker store"><div class="sb-storebar-in"><a class="sb-storebar-title" href="/pro-audio.html#store">Store</a><div class="sb-storebar-tabs"><a href="/pro-audio.html#store" aria-current="page">Pro audio</a><a href="/pro-audio.html?cat=DJ#store">DJ gear</a><a href="/pro-audio.html?cat=Studio%20microphones#store">Studio &amp; mics</a><a href="/shop.html">Merch</a><a href="/plugins">Software &amp; plug-ins</a></div><span class="sb-storebar-note">Prices incl. VAT</span></div></nav>
<p class="gp-crumb"><a href="/pro-audio.html#store">Pro Audio Store</a> › <a href="/pro-audio.html?cat=${encodeURIComponent(cat)}#store">${esc(cat)}</a> › ${esc(brand)}</p>
<main class="gp"><div class="gp-img"><img src="${esc(image)}" alt="${esc(title)}" width="1000" height="1000"></div>
<div><span class="brand">${esc(brand)}</span><h1>${esc(title)}</h1><div class="price">${euro(cents)}</div><div class="vat">Price includes VAT${gtin ? ` · EAN ${esc(gtin)}` : ''}</div>
<ul class="facts"><li>New, with full manufacturer warranty</li><li>Delivery to Portugal ${euro(DELIVERY.PT.cents)} · Spain ${euro(DELIVERY.ES.cents)}</li><li>Usually delivered in 4–6 working days</li><li>Availability confirmed within one working day, or a full refund</li><li>Expert advice from SoundBunker's studio team</li></ul>
<div class="gp-actions"><button type="button" id="gp-add">Add to basket</button><a href="/pro-audio.html#store">Keep shopping</a></div>${parts}
<p class="vat" style="margin-top:24px">Questions about this product? <a href="/creative-services?service=pro-audio&amp;equipment=${encodeURIComponent(title)}#enquire" style="color:#c9a6f5">Ask SoundBunker</a></p></div></main>
<script>document.getElementById('gp-add').onclick=function(){var b=new Map(JSON.parse(localStorage.getItem('sb-gear-bag')||'[]'));b.set(${JSON.stringify(sku)},Math.min(5,(b.get(${JSON.stringify(sku)})||0)+1));localStorage.setItem('sb-gear-bag',JSON.stringify([...b]));location.href='/pro-audio.html?bag=open#store';};</script>
</body></html>`;
  res.statusCode = 200;
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.setHeader('cache-control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.end(html);
}
