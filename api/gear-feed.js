// Product feeds for Google Merchant Center (RSS 2.0 with g: namespace), Meta Commerce (CSV)
// and a product sitemap. Google and Meta require an image, so feed items without one are skipped
// unless ?all=1 is passed (for checking). Prices include VAT.
import { GEAR, BUNDLES } from './lib/gear-catalog.js';
import { INFO } from './lib/gear-info.js';
import { DELIVERY } from './lib/gear-orders.js';
import { productUrl, productTitle, productDescription } from './gear-page.js';

const SITE = 'https://www.soundbunker.pt';
const x = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const csv = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
const GOOGLE_CAT = { 'Studio microphones': 'Electronics > Audio > Audio Components > Microphones', 'Microphones': 'Electronics > Audio > Audio Components > Microphones', 'Wireless': 'Electronics > Audio > Audio Components > Microphones', 'Headphones': 'Electronics > Audio > Audio Components > Headphones & Headsets > Headphones', 'Audio interfaces': 'Electronics > Audio > Professional & Studio Audio > Studio Recording Bundles', 'Studio monitors': 'Electronics > Audio > Audio Components > Speakers > Studio Monitors', 'Mixers': 'Electronics > Audio > Professional & Studio Audio > Audio Mixers', 'DJ': 'Electronics > Audio > DJ & Specialty Audio > DJ Mixers', 'Turntables & vinyl': 'Electronics > Audio > Audio Players & Recorders > Record Players & Turntables', 'PA speakers': 'Electronics > Audio > Professional & Studio Audio > PA Systems', 'Stands & DJ tables': 'Electronics > Audio > Audio Accessories', 'Accessories': 'Electronics > Audio > Audio Accessories', 'Cables': 'Electronics > Electronics Accessories > Cables > Audio & Video Cables', 'Bundles': 'Electronics > Audio > Professional & Studio Audio > Studio Recording Bundles' };

function items(all) {
  return Object.keys(GEAR).map(sku => {
    const [cents] = GEAR[sku]; const [brand = 'SoundBunker', cat = '', gtin = '', img = ''] = INFO[sku] || [];
    return { sku, cents, brand, cat, gtin, image: img ? `${SITE}${img}` : '', title: productTitle(sku), desc: productDescription(sku), url: productUrl(sku), bundle: !!BUNDLES[sku] };
  }).filter(i => !i.sku.startsWith('SVC-') && (all || i.image));
}

export default function handler(req, res) {
  const q = new URL(req.url, 'http://x').searchParams, format = q.get('format'), all = q.get('all') === '1';
  res.setHeader('cache-control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  if (format === 'sitemap') {
    res.setHeader('content-type', 'application/xml; charset=utf-8');
    return res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(GEAR).map(s => `<url><loc>${x(productUrl(s))}</loc><changefreq>weekly</changefreq><priority>0.5</priority></url>`).join('\n')}\n</urlset>\n`);
  }
  const list = items(all);
  if (format === 'meta') {
    res.setHeader('content-type', 'text/csv; charset=utf-8');
    const head = ['id', 'title', 'description', 'availability', 'condition', 'price', 'link', 'image_link', 'brand', 'gtin', 'google_product_category', 'product_type'];
    return res.end([head.join(','), ...list.map(i => [i.sku, i.title.slice(0, 150), i.desc.slice(0, 5000), 'in stock', 'new', `${(i.cents / 100).toFixed(2)} EUR`, i.url, i.image, i.brand, i.gtin, GOOGLE_CAT[i.cat] || '', i.cat].map(csv).join(','))].join('\n') + '\n');
  }
  if (format === 'google') {
    res.setHeader('content-type', 'application/xml; charset=utf-8');
    const ship = Object.entries(DELIVERY).map(([cc, r]) => `<g:shipping><g:country>${cc}</g:country><g:service>DPD</g:service><g:price>${(r.cents / 100).toFixed(2)} EUR</g:price><g:min_transit_time>${r.min}</g:min_transit_time><g:max_transit_time>${r.max}</g:max_transit_time></g:shipping>`).join('');
    const body = list.map(i => `<item><g:id>${x(i.sku)}</g:id><title>${x(i.title.slice(0, 150))}</title><description>${x(i.desc.slice(0, 5000))}</description><link>${x(i.url)}</link><g:image_link>${x(i.image)}</g:image_link><g:availability>in_stock</g:availability><g:condition>new</g:condition><g:price>${(i.cents / 100).toFixed(2)} EUR</g:price><g:brand>${x(i.brand)}</g:brand>${i.gtin ? `<g:gtin>${x(i.gtin)}</g:gtin>` : `<g:mpn>${x(i.sku)}</g:mpn>`}${i.bundle ? '<g:is_bundle>yes</g:is_bundle>' : ''}<g:google_product_category>${x(GOOGLE_CAT[i.cat] || 'Electronics > Audio')}</g:google_product_category><g:product_type>${x(i.cat)}</g:product_type>${ship}</item>`).join('\n');
    return res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>SoundBunker Pro Audio Store</title><link>${SITE}/pro-audio.html</link><description>Pro audio, DJ and studio equipment from SoundBunker Algarve</description>\n${body}\n</channel></rss>\n`);
  }
  res.statusCode = 404; res.setHeader('content-type', 'application/json'); res.end('{"error":"Use format=google, meta or sitemap"}');
}
