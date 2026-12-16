// Pro Audio Store orders (dropshipped by Huss Licht & Ton, neutral shipping).
// Stripe is the order record: checkout session metadata holds the basket and the
// payment intent metadata holds fulfilment status and tracking. No trade costs here.
import { GEAR, BUNDLES } from './gear-catalog.js';
import { stripeRequest } from './printful-shop.js';
import { sendTransactionalEmail } from './notify.js';

export const DELIVERY = {
  PT: { cents: 3213, label: 'Delivery to Portugal · DPD', min: 4, max: 6 },
  ES: { cents: 2142, label: 'Delivery to Spain · DPD', min: 3, max: 4 }
};
const MAX_LINES = 10, MAX_QTY = 5;
export const isService = id => String(id).startsWith('SVC-');
const site = () => (process.env.SITE_URL || 'https://www.soundbunker.pt').replace(/\/$/, '');
const studio = () => process.env.GEAR_ORDER_EMAIL || process.env.BOOKING_NOTIFICATION_EMAIL || 'bookings@soundbunker.pt';
const euro = cents => `€${(cents / 100).toFixed(2)}`;
const HUSS = id => `https://www.huss-licht-ton.de/advanced_search_result.php?keywords=${encodeURIComponent(id)}`;

export function priceBasket(input) {
  if (!Array.isArray(input) || !input.length) throw Object.assign(Error('Your basket is empty.'), { user: true });
  if (input.length > MAX_LINES) throw Object.assign(Error(`Please order up to ${MAX_LINES} different items at a time.`), { user: true });
  const lines = [], seen = new Set();
  for (const raw of input) {
    const id = String(raw?.id || '').slice(0, 40), qty = Math.trunc(Number(raw?.qty));
    const item = GEAR[id];
    if (!item) throw Object.assign(Error('An item in your basket is no longer available. Please refresh the page.'), { user: true });
    if (!(qty >= 1 && qty <= MAX_QTY)) throw Object.assign(Error(`Choose a quantity between 1 and ${MAX_QTY}.`), { user: true });
    if (seen.has(id)) continue; seen.add(id);
    lines.push({ id, qty, cents: item[0], name: item[1] });
  }
  return lines;
}

export async function createGearCheckout({ items, country, email }) {
  const lines = priceBasket(items);
  const servicesOnly = lines.every(l => isService(l.id));
  const rate = DELIVERY[String(country || '').toUpperCase()] || (servicesOnly ? DELIVERY.PT : null);
  if (!rate) throw Object.assign(Error('We currently deliver the Pro Audio range to Portugal and Spain.'), { user: true });
  const cc = DELIVERY[String(country || '').toUpperCase()] ? String(country).toUpperCase() : 'PT';
  const body = new URLSearchParams({
    mode: 'payment', locale: 'auto',
    success_url: `${site()}/pro-audio.html?order=thanks&ref={CHECKOUT_SESSION_ID}#store`,
    cancel_url: `${site()}/pro-audio.html#store`,
    'shipping_address_collection[allowed_countries][0]': cc,
    'phone_number_collection[enabled]': 'true',
    'shipping_options[0][shipping_rate_data][type]': 'fixed_amount',
    'shipping_options[0][shipping_rate_data][display_name]': rate.label,
    'shipping_options[0][shipping_rate_data][fixed_amount][amount]': String(rate.cents),
    'shipping_options[0][shipping_rate_data][fixed_amount][currency]': 'eur',
    'shipping_options[0][shipping_rate_data][delivery_estimate][minimum][unit]': 'business_day',
    'shipping_options[0][shipping_rate_data][delivery_estimate][minimum][value]': String(rate.min),
    'shipping_options[0][shipping_rate_data][delivery_estimate][maximum][unit]': 'business_day',
    'shipping_options[0][shipping_rate_data][delivery_estimate][maximum][value]': String(rate.max),
    'metadata[purchase_type]': 'pro_audio',
    'metadata[gear_items]': lines.map(l => `${l.id}:${l.qty}`).join(','),
    'metadata[gear_country]': cc,
    'payment_intent_data[metadata][purchase_type]': 'pro_audio',
    'payment_intent_data[metadata][gear_status]': 'paid',
    'payment_intent_data[description]': 'SoundBunker Pro Audio order',
    'custom_text[submit][message]': 'Prices include VAT. We confirm availability within one working day; if an item is unavailable you get a full refund for it.'
  });
  if (servicesOnly) { for (const k of [...body.keys()]) if (k.startsWith('shipping_')) body.delete(k); }
  if (email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) body.set('customer_email', String(email).slice(0, 200));
  lines.forEach((l, i) => {
    body.set(`line_items[${i}][quantity]`, String(l.qty));
    body.set(`line_items[${i}][price_data][currency]`, 'eur');
    body.set(`line_items[${i}][price_data][unit_amount]`, String(l.cents));
    body.set(`line_items[${i}][price_data][product_data][name]`, l.name);
    body.set(`line_items[${i}][price_data][product_data][metadata][sku]`, l.id);
  });
  const session = await stripeRequest('/checkout/sessions', body);
  return session.url;
}

function shippingOf(checkout) {
  const s = checkout.collected_information?.shipping_details || checkout.shipping_details || {};
  const a = s.address || {};
  return { name: s.name || checkout.customer_details?.name || '', line1: a.line1 || '', line2: a.line2 || '', postcode: a.postal_code || '', city: a.city || '', country: a.country || '' };
}
function itemsOf(checkout) {
  return String(checkout.metadata?.gear_items || '').split(',').filter(Boolean).map(pair => {
    const [id, q] = pair.split(':'); const item = GEAR[id]; return { id, qty: Number(q) || 1, name: item ? item[1] : id, cents: item ? item[0] : 0, parts: (BUNDLES[id] || []).map(([pid, pq]) => ({ id: pid, qty: pq * (Number(q) || 1), name: GEAR[pid] ? GEAR[pid][1] : pid })) };
  });
}

// Called from the signed Stripe webhook after a paid checkout.
export async function fulfilGearCheckout(checkout) {
  if (checkout.metadata?.purchase_type !== 'pro_audio' || checkout.payment_status !== 'paid') return { status: 'ignored' };
  const items = itemsOf(checkout), ship = shippingOf(checkout), cust = checkout.customer_details || {};
  const ref = checkout.id.slice(-10).toUpperCase(), test = checkout.livemode !== true;
  const total = euro(checkout.amount_total || 0);
  const lines = items.map(i => isService(i.id) ? `• ${i.qty} × ${i.name} — ${euro(i.cents * i.qty)}\n  SOUNDBUNKER SERVICE (not Huss): email the customer to book a time.` : i.parts.length ? `• ${i.qty} × ${i.name} (bundle) — ${euro(i.cents * i.qty)}. Add these to your Huss cart:\n${i.parts.map(p => `    - ${p.qty} × ${p.name} (Huss item ${p.id})\n      ${HUSS(p.id)}`).join('\n')}` : `• ${i.qty} × ${i.name} (Huss item ${i.id}) — ${euro(i.cents * i.qty)}\n  ${HUSS(i.id)}`).join('\n');
  const address = [ship.name, ship.line1, ship.line2, `${ship.postcode} ${ship.city}`, ship.country].filter(Boolean).join('\n');
  await sendTransactionalEmail({
    to: studio(), key: `gear-studio-${checkout.id}`,
    subject: `${test ? '[TEST] ' : ''}New Pro Audio order ${ref} — place it with Huss (${total})`,
    text: `A customer has paid for a Pro Audio order.${test ? '\n\nTEST MODE — do not place this with Huss.' : ''}\n\nPLACE THIS ORDER WITH HUSS\n1. Log in at huss-licht-ton.de and add these items to your cart:\n${lines}\n\n2. At checkout choose "Edit address" → new shipping address:\n${address}\nPhone: ${cust.phone || '—'}\n\n3. Choose "Neutral Shipment (Drop-Shipping)".\n\nWhen Huss sends the DPD tracking number, add it at ${site()}/gear-admin.html and the customer is emailed automatically.\n\nCustomer: ${cust.name || ship.name} · ${cust.email || ''}\nOrder total paid: ${total} (incl. delivery)\nStripe: ${checkout.id}`
  });
  if (cust.email) await sendTransactionalEmail({
    to: cust.email, key: `gear-customer-${checkout.id}`,
    subject: `Your SoundBunker order ${ref} is confirmed`,
    text: `Hi ${(cust.name || ship.name || '').split(' ')[0] || 'there'},\n\nThank you for your order with SoundBunker Algarve.\n\n${items.map(i => `• ${i.qty} × ${i.name} — ${euro(i.cents * i.qty)}`).join('\n')}\n\nTotal paid (incl. VAT and delivery): ${total}\n\nDelivering to:\n${address}\n\nWe confirm availability within one working day and send your tracking link as soon as your parcel ships. If anything is unavailable, we refund it in full.\n\nQuestions? Just reply to this email.\n\nSoundBunker Algarve`
  });
  return { status: 'notified' };
}

const TRACK = {
  DPD: n => `https://tracking.dpd.de/status/en_US/parcel/${encodeURIComponent(n)}`,
  DHL: n => `https://www.dhl.com/pt-en/home/tracking/tracking-parcel.html?submit=1&tracking-id=${encodeURIComponent(n)}`,
  GLS: n => `https://gls-group.com/PT/en/parcel-tracking?match=${encodeURIComponent(n)}`
};

export async function listGearOrders() {
  const res = await stripeRequest('/checkout/sessions?limit=100&expand[]=data.payment_intent');
  return (res.data || []).filter(s => s.metadata?.purchase_type === 'pro_audio' && s.payment_status === 'paid').map(s => ({
    id: s.id, ref: s.id.slice(-10).toUpperCase(), created: s.created * 1000, total: s.amount_total, livemode: s.livemode,
    customer: s.customer_details?.name || '', email: s.customer_details?.email || '', phone: s.customer_details?.phone || '',
    ship: shippingOf(s), items: itemsOf(s).flatMap(i => i.parts.length ? i.parts.map(p => ({ id: p.id, qty: p.qty, name: `${p.name} (in ${i.name})`, huss: HUSS(p.id) })) : [{ id: i.id, qty: i.qty, name: i.name, huss: HUSS(i.id) }]),
    status: s.payment_intent?.metadata?.gear_status || 'paid', carrier: s.payment_intent?.metadata?.gear_carrier || '', tracking: s.payment_intent?.metadata?.gear_tracking || ''
  }));
}

export async function markGearShipped({ id, carrier, tracking }) {
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(String(id || ''))) throw Object.assign(Error('Order not found'), { user: true });
  const c = String(carrier || 'DPD').toUpperCase(); if (!TRACK[c]) throw Object.assign(Error('Choose DPD, DHL or GLS'), { user: true });
  const n = String(tracking || '').replace(/\s+/g, ''); if (!/^[A-Za-z0-9-]{6,40}$/.test(n)) throw Object.assign(Error('Check the tracking number'), { user: true });
  const s = await stripeRequest(`/checkout/sessions/${encodeURIComponent(id)}?expand[]=payment_intent`);
  if (s.metadata?.purchase_type !== 'pro_audio' || s.payment_status !== 'paid') throw Object.assign(Error('Order not found'), { user: true });
  const pi = typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id;
  await stripeRequest(`/payment_intents/${encodeURIComponent(pi)}`, new URLSearchParams({ 'metadata[gear_status]': 'shipped', 'metadata[gear_carrier]': c, 'metadata[gear_tracking]': n }));
  const email = s.customer_details?.email, ref = s.id.slice(-10).toUpperCase(), link = TRACK[c](n);
  if (email) await sendTransactionalEmail({
    to: email, key: `gear-shipped-${s.id}-${n}`, subject: `Your SoundBunker order ${ref} has shipped`,
    text: `Hi ${(s.customer_details?.name || '').split(' ')[0] || 'there'},\n\nGood news — your order ${ref} is on its way with ${c}.\n\nTracking number: ${n}\nTrack your parcel: ${link}\n\nIt usually arrives within the delivery time shown at checkout. If you have any questions, just reply to this email.\n\nSoundBunker Algarve`
  });
  return { ok: true, link };
}
