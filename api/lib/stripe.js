import { createHmac, timingSafeEqual } from "node:crypto";

export async function createCheckoutSession({ session, booking, origin, bookingRef, quote, voucher }) {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("Stripe is not configured");
  const locale = booking.language === "pt" ? "pt" : booking.language === "fr" ? "fr" : "en-GB";
  const balance = (quote.total - quote.due).toFixed(2);
  const timing = session.remoteProduction ? 'Remote production. SoundBunker will email you to plan the project.' : `${booking.date} at ${booking.time}.`;
  const returnPath = { mixing: '/mixing-mastering.html#book', production: '/production.html#booking', photography: '/photography.html#book', tuition: '/one-to-one#book-session' }[session.group] || '/#book';
  const metadata = {
    booking_ref: bookingRef,
    service_id: booking.service,
    service_name: session.name,
    date: session.noSlot ? "" : booking.date,
    start: session.noSlot ? "" : booking.time,
    hours: String(session.hours || 0),
    total: String(quote.total),
    deposit: String(session.deposit),
    discount_code: quote.code,
    discount_eur: String(quote.discount),
    paid_now: String(quote.due),
    voucher_code: voucher?.code || '',
    voucher_credit: String(voucher?.credit || 0),
    customer_name: booking.name,
    customer_email: booking.email,
    phone: booking.phone,
    tax_id: booking.taxId || "",
    notes: booking.notes || "",
    language: booking.language || "en"
  };
  const body = new URLSearchParams({
    mode: "payment",
    submit_type: "book",
    success_url: `${origin}/success.html?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}${returnPath}`,
    customer_email: booking.email,
    customer_creation: "always",
    locale,
    client_reference_id: bookingRef,
    expires_at: String(Math.floor(Date.now() / 1000) + 1805),
    "phone_number_collection[enabled]": "true",
    "tax_id_collection[enabled]": "true",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(Math.round(quote.due * 100)),
    "line_items[0][price_data][product_data][name]": session.fullPayment ? `SoundBunker — ${session.name}` : `SoundBunker booking deposit — ${session.name}`,
    "line_items[0][price_data][product_data][description]": session.noSlot && !session.remoteProduction
      ? `Paid in full. VAT included.${quote.code ? ` Code ${quote.code}: €${quote.discount} off.` : ''}${voucher ? ` Gift credit €${voucher.credit}.` : ''}`
      : `${timing} Total after credit €${quote.total}, paid today €${quote.due}. Balance €${balance}.${quote.code ? ` Code ${quote.code} applied.` : ''}${voucher ? ` Gift credit €${voucher.credit}.` : ''}`
  });
  Object.entries(metadata).forEach(([key, value]) => body.set(`metadata[${key}]`, String(value).slice(0, 500)));
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "content-type": "application/x-www-form-urlencoded" }, body });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "Stripe Checkout could not be created");
  return data;
}

export function verifyStripeSignature(rawBody, signatureHeader, secret = process.env.STRIPE_WEBHOOK_SECRET) {
  if (!secret || !signatureHeader) return false;
  const parts=String(signatureHeader).split(',').map(x=>x.trim().split('='));
  const timestamp=parts.find(([key])=>key==='t')?.[1];
  if(!/^\d+$/.test(timestamp||'')||Math.abs(Date.now()/1000-Number(timestamp))>300)return false;
  const expected=createHmac('sha256',secret).update(`${timestamp}.${rawBody}`).digest();
  return parts.filter(([key,value])=>key==='v1'&&/^[a-f0-9]{64}$/i.test(value||'')).some(([,value])=>timingSafeEqual(expected,Buffer.from(value,'hex')));
}
