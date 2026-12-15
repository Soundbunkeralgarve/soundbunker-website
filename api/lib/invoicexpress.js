import {queueWebsiteInvoice,invoiceDB} from './invoice-journal.js';
function ixDate(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Lisbon",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).formatToParts(date);
  const get = type => parts.find(part => part.type === type)?.value || "";
  return `${get("day")}/${get("month")}/${get("year")}`;
}

function bookingDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return ixDate();
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

export async function ixRequest(path, { method = "GET", body } = {}) {
  const account = process.env.INVOICEXPRESS_ACCOUNT_NAME;
  const apiKey = process.env.INVOICEXPRESS_API_KEY;
  if (!account || !apiKey) throw new Error("InvoiceXpress is not configured");

  const separator = path.includes("?") ? "&" : "?";
  const url = `https://${account}.app.invoicexpress.com${path}${separator}api_key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, {
    method,
    headers: { accept: "application/json", "content-type": "application/json; charset=utf-8" },
    signal: AbortSignal.timeout(15000),
    body: body ? JSON.stringify(body) : undefined
  });

  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text || null; }
  return { response, data };
}

export async function sendToInvoiceXpressAutomation(metadata, stripeSessionId) {
  if (!process.env.INVOICEXPRESS_ACCOUNT_NAME || !process.env.INVOICEXPRESS_API_KEY) {
    return { skipped: true, reason: "InvoiceXpress is not configured" };
  }

  const total = Number(metadata.total);
  const paid = Number(metadata.paid_now || metadata.deposit);
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(paid) || paid <= 0) {
    throw new Error("Invalid InvoiceXpress totals");
  }

  const today = ixDate();
  const dueDate = bookingDate(metadata.date);
  const customerName = metadata.customer_name || "SoundBunker customer";
  const customerEmail = metadata.customer_email || "";
  const bookingRef = metadata.booking_ref || stripeSessionId;
  const serviceName = metadata.service_name || "SoundBunker service";
  const netUnitPrice = Number((total / 1.23).toFixed(6));
  const balance = Number((total - paid).toFixed(2));

  // Resolve the SoundBunker sequence dynamically so its numeric InvoiceXpress ID
  // does not need to be stored in source code or Vercel.
  const sequencesResult = await ixRequest("/sequences.json");
  if (!sequencesResult.response.ok) {
    console.error("InvoiceXpress sequences lookup failed", sequencesResult.response.status, sequencesResult.data);
    throw new Error(`InvoiceXpress sequences lookup failed (${sequencesResult.response.status})`);
  }
  const sequences = Array.isArray(sequencesResult.data?.sequences)
    ? sequencesResult.data.sequences
    : (sequencesResult.data?.sequences ? [sequencesResult.data.sequences] : []);
  const soundBunkerSequence = sequences.find(sequence =>
    String(sequence?.serie || "").trim().toLowerCase() === "soundbunker"
  );
  const sequenceId = soundBunkerSequence?.current_invoice_sequence_id || soundBunkerSequence?.id;
  if (!sequenceId) throw new Error("InvoiceXpress SoundBunker sequence not found");

  const createBody = {
    invoice: {
      date: today,
      sequence_id: String(sequenceId),
      due_date: dueDate,
      reference: bookingRef,
      observations: [
        `SoundBunker booking ${bookingRef}`,
        metadata.date && metadata.start ? `Session: ${metadata.date} at ${metadata.start}` : null,
        `Paid via Stripe: €${paid.toFixed(2)}`,
        balance > 0 ? `Balance due: €${balance.toFixed(2)}` : "Paid in full",
        metadata.notes ? `Notes: ${metadata.notes}` : null
      ].filter(Boolean).join("\n"),
      client: {
        name: customerName,
        code: (metadata.tax_id || customerEmail || bookingRef).slice(0, 100),
        ...(customerEmail ? { email: customerEmail } : {}),
        ...(metadata.phone ? { phone: metadata.phone } : {}),
        ...(metadata.tax_id ? { fiscal_id: metadata.tax_id } : {})
      },
      items: [{
        name: serviceName.slice(0, 255),
        description: balance > 0 ? `${serviceName} — booking total €${total.toFixed(2)}` : `${serviceName} — paid in full`,
        unit_price: netUnitPrice,
        quantity: 1,
        unit: "service",
        tax: { name: "IVA23" }
      }]
    },
    proprietary_uid: `stripe-${stripeSessionId}`
  };

  return queueWebsiteInvoice({brand:'soundbunker',sessionId:stripeSessionId,body:createBody,paidCents:Math.round(paid*100),documentType:'invoices'});
}


async function ensureCrudeCitySequence() {
  const normalize = data => {
    if (Array.isArray(data?.sequences)) return data.sequences;
    if (data?.sequences && typeof data.sequences === "object") return [data.sequences];
    if (data?.sequence && typeof data.sequence === "object") return [data.sequence];
    return [];
  };
  const findCrude = data => normalize(data).find(row =>
    String(row?.serie || "").trim().toLowerCase() === "crude-city"
  ) || null;
  const receiptId = sequence => sequence?.current_invoice_receipt_sequence_id || null;

  const listed = await ixRequest("/sequences.json");
  if (!listed.response.ok) throw new Error(`InvoiceXpress Crude City sequence lookup failed (${listed.response.status})`);
  let sequence = findCrude(listed.data);
  if (receiptId(sequence)) return String(receiptId(sequence));

  let creationStatus = null;
  if (!sequence) {
    const created = await ixRequest("/sequences.json", {
      method: "POST",
      body: { sequence: { serie: "Crude-City" } }
    });
    creationStatus = {
      status: created.response.status,
      code: String(created.data?.code || ""),
      message: String(created.data?.message || "").slice(0, 120)
    };
    if (created.response.ok) sequence = findCrude(created.data) || normalize(created.data)[0] || null;
    else {
      const retryable =
        (created.response.status === 409 && creationStatus.code === "006") ||
        (created.response.status === 422 && creationStatus.code === "002");
      if (!retryable) {
        throw new Error(`InvoiceXpress Crude City sequence creation rejected ${creationStatus.status}/${creationStatus.code || "unknown"}: ${creationStatus.message || "no message"}`);
      }
    }
    if (receiptId(sequence)) return String(receiptId(sequence));
  }

  // Portuguese sequence registration can take a moment after creation.
  // Re-read the registered sequence briefly rather than falling back to the wrong document-type ID.
  for (let attempt = 0; attempt < 6; attempt++) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, 750));
    const refreshed = await ixRequest("/sequences.json");
    if (!refreshed.response.ok) continue;
    sequence = findCrude(refreshed.data);
    if (receiptId(sequence)) return String(receiptId(sequence));
  }

  throw new Error(`InvoiceXpress Crude City invoice-receipt sequence is not registered yet${creationStatus ? ` (create ${creationStatus.status}/${creationStatus.code || "unknown"}: ${creationStatus.message || "no message"})` : ""}`);
}

export async function probeCrudeCityInvoiceXpress() {
  const sequenceId = await ensureCrudeCitySequence();
  return { ok: true, series: "Crude City", sequence_id: sequenceId };
}

export async function sendCrudeCityInvoice(payload) {
  if (!process.env.INVOICEXPRESS_ACCOUNT_NAME || !process.env.INVOICEXPRESS_API_KEY) {
    throw new Error("InvoiceXpress is not configured");
  }

  const orderId = String(payload?.order_id || "").trim().slice(0, 100);
  const stripeSessionId = String(payload?.stripe_session_id || "").trim().slice(0, 255);
  const totalCents = Number(payload?.total_cents);
  const recipient = payload?.recipient && typeof payload.recipient === "object" ? payload.recipient : {};
  const items = Array.isArray(payload?.items) ? payload.items : [];
  if (!orderId || !/^cs_(?:test_)?[A-Za-z0-9_]+$/.test(stripeSessionId) || !Number.isSafeInteger(totalCents) || totalCents <= 0) {
    throw new Error("Invalid Crude City invoice payload");
  }

  const sequenceId = await ensureCrudeCitySequence();
  const today = ixDate();
  const gross = totalCents / 100;
  const netUnitPrice = Number((gross / 1.23).toFixed(6));
  const customerName = String(recipient.name || "Crude City customer").trim().slice(0, 100);
  const customerEmail = String(recipient.email || "").trim().toLowerCase().slice(0, 254);
  const tax = payload.business_tax;
  const fiscalId = tax ? String(tax.value || "").trim().replace(/^PT(?=\d{9}$)/i,"") : "";
  const iso = String(tax?.country || "").toUpperCase();
  if (tax && (!fiscalId || fiscalId.length > 50 || !/^[A-Z]{2}$/.test(iso) || !recipient.name)) throw Error("Incomplete business billing information");
  const country = tax ? new Intl.DisplayNames(["en"],{type:"region"}).of(iso) : "";
  // Use a distinct billing record so shared emails cannot reuse another company’s details.
  const clientCode = tax ? `cc-business-${orderId}` : String(customerEmail || `crude-city-${orderId}`).slice(0, 100);
  const itemSummary = items.slice(0, 8).map(item => {
    const name = String(item?.name || "Crude City item").trim().slice(0, 120);
    const quantity = Math.max(1, Math.min(100, Number(item?.quantity || 1)));
    return `${name} x${quantity}`;
  }).join("; ").slice(0, 200);

  const body = {
    invoice_receipt: {
      date: today,
      due_date: today,
      sequence_id: sequenceId,
      reference: `Crude City ${orderId}`.slice(0, 255),
      observations: [
        "Crude City online purchase",
        `Order: ${orderId}`,
        `Paid via Stripe: €${gross.toFixed(2)}`,
        `Stripe session: ${stripeSessionId}`
      ].join("\n"),
      client: {
        name: customerName,
        code: clientCode,
        ...(tax ? { fiscal_id: fiscalId, country } : {}),
        ...(customerEmail ? { email: customerEmail } : {}),
        ...(recipient.address1 ? { address: [recipient.address1, recipient.address2].filter(Boolean).join(", ").slice(0, 255) } : {}),
        ...(recipient.city ? { city: String(recipient.city).slice(0, 100) } : {}),
        ...(recipient.zip ? { postal_code: String(recipient.zip).slice(0, 20) } : {})
      },
      items: [{
        name: "Crude City online order",
        description: itemSummary || "Crude City online purchase",
        unit_price: netUnitPrice,
        quantity: 1,
        unit: "unit",
        tax: { name: "IVA23" }
      }]
    },
    proprietary_uid: `crude-city-stripe-${stripeSessionId}`
  };

  return queueWebsiteInvoice({brand:'crude-city',sessionId:stripeSessionId,body,paidCents:totalCents});
}

export async function sendSoundBunkerShopInvoice(checkout, db=invoiceDB()) {
  if(checkout.livemode!==true)return {skipped:true,reason:'Test payment'};
  const found=await db.from('shop_orders').select('*').eq('id',checkout.metadata?.shop_order_id).single();
  const row=found.data;
  if(found.error||!row||checkout.metadata?.purchase_type!=='merchandise'||checkout.client_reference_id!==row.id||checkout.payment_status!=='paid'||checkout.currency!=='eur'||checkout.amount_total!==row.total_cents||(row.stripe_session_id&&row.stripe_session_id!==checkout.id))throw Error('Shop invoice payment mismatch');
  const sequences=await ixRequest('/sequences.json');
  if(!sequences.response.ok)throw Error('Invoice sequence lookup failed');
  const sequence=(sequences.data?.sequences||[]).find(s=>s.serie==='SoundBunker');
  if(!sequence?.current_invoice_receipt_sequence_id)throw Error('SoundBunker invoice-receipt sequence is not registered');
  const recipient=row.recipient||{},today=ixDate();
  const body={invoice_receipt:{date:today,due_date:today,sequence_id:String(sequence.current_invoice_receipt_sequence_id),reference:'SoundBunker shop '+row.id,
    observations:'SoundBunker shop order '+row.id+'\nPaid via Stripe: EUR '+(row.total_cents/100).toFixed(2),
    client:{name:recipient.name||'SoundBunker customer',code:String(recipient.email||row.id).slice(0,100),email:recipient.email,
      ...(recipient.address1?{address:[recipient.address1,recipient.address2].filter(Boolean).join(', ').slice(0,255)}:{}),
      ...(recipient.city?{city:recipient.city}:{}),...(recipient.zip?{postal_code:recipient.zip}:{})},
    items:[{name:'SoundBunker online order',description:(row.items||[]).map(i=>i.name+' x'+i.quantity).join('; ').slice(0,200),unit_price:Number((row.total_cents/123).toFixed(6)),quantity:1,unit:'unit',tax:{name:'IVA23'}}]},proprietary_uid:'soundbunker-shop-'+checkout.id};
  return queueWebsiteInvoice({brand:'soundbunker',sessionId:checkout.id,body,paidCents:row.total_cents},db);
}

// Plug-in licence sales: one invoice-receipt per Stripe checkout, same SoundBunker series and VAT as the shop.
export async function sendPluginLicenceInvoice(checkout, product, email, db=invoiceDB()) {
  if(checkout.livemode!==true)return {skipped:true,reason:'Test payment'};
  if(checkout.metadata?.purchase_type!=='plugin_licence'||checkout.payment_status!=='paid'||checkout.currency!=='eur'||!Number.isSafeInteger(checkout.amount_total)||checkout.amount_total<=0)throw Error('Plug-in invoice payment mismatch');
  const sequences=await ixRequest('/sequences.json');
  if(!sequences.response.ok)throw Error('Invoice sequence lookup failed');
  const sequence=(sequences.data?.sequences||[]).find(s=>s.serie==='SoundBunker');
  if(!sequence?.current_invoice_receipt_sequence_id)throw Error('SoundBunker invoice-receipt sequence is not registered');
  const details=checkout.customer_details||{},address=details.address||{},taxId=(details.tax_ids||[])[0]?.value,today=ixDate();
  const body={invoice_receipt:{date:today,due_date:today,sequence_id:String(sequence.current_invoice_receipt_sequence_id),reference:'SoundBunker plug-in '+checkout.id,
    observations:'SoundBunker plug-in licence: '+product.name+'\nPaid via Stripe: EUR '+(checkout.amount_total/100).toFixed(2),
    client:{name:details.name||'SoundBunker customer',code:String(email).slice(0,100),email,...(taxId?{fiscal_id:taxId}:{}),
      ...(address.line1?{address:[address.line1,address.line2].filter(Boolean).join(', ').slice(0,255)}:{}),
      ...(address.city?{city:address.city}:{}),...(address.postal_code?{postal_code:address.postal_code}:{})},
    items:[{name:product.name+' licence',description:('Software licence, '+product.seats+' computers, macOS and Windows').slice(0,200),unit_price:Number((checkout.amount_total/123).toFixed(6)),quantity:1,unit:'unit',tax:{name:'IVA23'}}]},proprietary_uid:'soundbunker-plugin-'+checkout.id};
  return queueWebsiteInvoice({brand:'soundbunker',sessionId:checkout.id,body,paidCents:checkout.amount_total},db);
}
