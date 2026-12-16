import { createClient } from '@supabase/supabase-js';
import { createHmac } from 'node:crypto';
import { json, parseJson, validEmail } from './lib/http.js';
import { sendTransactionalEmail } from './lib/notify.js';

const services = new Set(['Website & app design','Pro Audio & Studio equipment','DJ, PA & Lighting equipment','SoundBunker partner & creator network','Merchandise & e-commerce','Event ticketing & digital platforms','Custom business systems','Merchandise, e-commerce & dropshipping','Podcast recording & production','Location film & audio','Radio jingles & sonic branding','Event filming & performance recording','DJ services','Wedding & event production','Private recording & production','Voice-over recording & production','Audiobook & dialogue production','SoundBunker Connect session','Sound design & custom remote sessions','Another creative project']);
const modes = new Set(['Online / remote','On location','Private appointment at SoundBunker','Let’s discuss the best option']);
const maxBytes = 16384;
const invalid = message => Object.assign(new Error(message), { status: 400 });
function text(input, key, max, required = false, multiline = false) {
  const raw = input[key] ?? '';
  if (typeof raw !== 'string' || raw.length > max || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(raw) || (!multiline && /[\r\n]/.test(raw))) throw invalid('Please check the ' + key + ' field.');
  const value = raw.trim().replace(/\r\n?/g, '\n');
  if (required && !value) throw invalid('Please complete the ' + key + ' field.');
  return value;
}
async function inputBody(req) {
  const length = Number(req.headers?.['content-length']);
  if (Number.isFinite(length) && length > maxBytes) throw Object.assign(new Error('Your enquiry is too large.'), { status: 413 });
  if (req.body !== undefined) {
    const raw = typeof req.body === 'string' || Buffer.isBuffer(req.body) ? req.body : JSON.stringify(req.body);
    if (Buffer.byteLength(raw || '') > maxBytes) throw Object.assign(new Error('Your enquiry is too large.'), { status: 413 });
    return parseJson(req);
  }
  const chunks = []; let size = 0;
  for await (const chunk of req) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += bytes.length;
    if (size > maxBytes) throw Object.assign(new Error('Your enquiry is too large.'), { status: 413 });
    chunks.push(bytes);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function allowedOrigin(origin, env) {
  const allowed = new Set(['https://www.soundbunker.pt', 'https://soundbunker.pt']);
  for (const host of [env.VERCEL_URL, env.VERCEL_PROJECT_PRODUCTION_URL]) if (host && /^[a-z0-9.-]+$/i.test(host)) allowed.add('https://' + host);
  if (env.NODE_ENV !== 'production' && /^http:\/\/localhost(:\d+)?$/.test(origin || '')) return true;
  return typeof origin === 'string' && allowed.has(origin);
}
export function createCreativeEnquiryHandler({ env = process.env, sendEmail = sendTransactionalEmail,
  createDatabase = () => createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } }) } = {}) {
  return async (req, res) => {
    if (req.method !== 'POST') { res.setHeader('allow', 'POST'); return json(res, { error: 'Method not allowed' }, 405); }
    if (!allowedOrigin(req.headers?.origin, env)) return json(res, { error: 'Please send your enquiry from the SoundBunker website.' }, 403);
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers?.['content-type'] || '')) return json(res, { error: 'Invalid request format.' }, 415);
    let input;
    try { input = await inputBody(req); } catch (error) { return json(res, { error: error.status === 413 ? error.message : 'Invalid enquiry.' }, error.status === 413 ? 413 : 400); }
    if (!input || typeof input !== 'object' || Array.isArray(input)) return json(res, { error: 'Invalid enquiry.' }, 400);
    if (input.website) return json(res, { error: 'Could not send this enquiry. Please use the email link.' }, 400);
    let brief;
    try {
      brief = { service: text(input, 'service', 100, true), mode: text(input, 'mode', 80, true), name: text(input, 'name', 120, true), email: text(input, 'email', 200, true).toLowerCase(), date: text(input, 'date', 100), location: text(input, 'location', 160), brief: text(input, 'brief', 3000, true, true) };
      if (!services.has(brief.service) || !modes.has(brief.mode)) throw invalid('Choose an available service and setting.');
      if (!validEmail(brief.email) || /[<>,;:"\\]/.test(brief.email)) throw invalid('Enter a valid email address.');
      if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(input.requestId || '')) throw invalid('Please reload the form and try again.');
    } catch (error) { return json(res, { error: error.message }, 400); }
    if (!env.RESEND_API_KEY || !(env.NOTIFICATION_FROM_EMAIL || env.RESEND_FROM_EMAIL) || !env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return json(res, { error: 'Online enquiries are temporarily unavailable. Please email bookings@soundbunker.pt.' }, 503);
    const digest = value => createHmac('sha256', env.SUPABASE_SECRET_KEY).update('creative-enquiry:' + value).digest('hex');
    try {
      const address = String(req.headers?.['x-vercel-forwarded-for'] || req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim().slice(0, 100);
      // Reuse the existing private atomic 3/email/hour and 10/IP/hour counter.
      // Namespaced HMACs keep enquiry and password-reset budgets separate.
      const limit = await createDatabase().rpc('tb_allow_password_reset', { p_email: digest('email:' + brief.email), p_ip: digest('ip:' + address) });
      if (limit.error) throw new Error('Enquiry limit unavailable');
      if (limit.data !== true) { res.setHeader('retry-after', '3600'); return json(res, { error: 'You have sent several enquiries. Please try later or email bookings@soundbunker.pt.' }, 429); }
      const key = 'creative-enquiry-' + digest(input.requestId + ':' + JSON.stringify(brief));
      const result = await sendEmail({ to: 'bookings@soundbunker.pt', key, subject: 'SoundBunker enquiry · ' + brief.service,
        text: ['New creative enquiry — not a confirmed booking.', '', 'Service: ' + brief.service, 'Setting: ' + brief.mode, 'Name: ' + brief.name, 'Reply to: ' + brief.email, 'Date / deadline: ' + (brief.date || 'To discuss'), 'Town / venue: ' + (brief.location || 'To discuss'), '', 'Project brief:', brief.brief].join('\n') });
      if (typeof result?.id !== 'string' || !result.id) throw new Error('Provider did not acknowledge enquiry');
      return json(res, { ok: true });
    } catch { return json(res, { error: 'We could not confirm your enquiry was sent. Retry or email bookings@soundbunker.pt.' }, 503); }
  };
}
export default createCreativeEnquiryHandler();
