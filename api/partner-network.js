import { createClient } from '@supabase/supabase-js';
import { createHmac, randomUUID } from 'node:crypto';
import { json, validEmail } from './lib/http.js';
import { requireAdmin } from './lib/supabase-auth.js';

const TABLE = 'sb_partner_applications';
const categories = new Set(['Studio & audio','Sound & lighting','DJ & musicians','Video & photography','Event production','Web & apps','Design & marketing','Equipment supply','Merchandise & printing','Tutoring','Installation & repair','Other']);
const kinds = new Set(['Company','Freelancer','Distributor','Other']);
const states = new Set(['prospect','submitted','review','approved','paused','declined']);
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const bad = message => Object.assign(new Error(message), { status: 400 });
function field(input, key, max, required = false, lines = false) {
  const raw = input[key] ?? '';
  if (typeof raw !== 'string' || raw.length > max || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(raw) || (!lines && /[\r\n]/.test(raw))) throw bad('Check the ' + key.replaceAll('_',' ') + ' field.');
  const value = raw.trim().replace(/\r\n?/g, '\n');
  if (required && !value) throw bad('Complete the ' + key.replaceAll('_',' ') + ' field.');
  return value;
}
export function cleanApplication(input, prospect = false) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw bad('Invalid application.');
  const row = {
    business_name: field(input,'business_name',150,true), contact_name: field(input,'contact_name',120,!prospect),
    email: field(input,'email',200,!prospect).toLowerCase(), phone: field(input,'phone',50),
    website: field(input,'website',400), kind: field(input,'kind',30,true), region: field(input,'region',180,true),
    rates: field(input,'rates',1200,false,true), availability: field(input,'availability',600,false,true),
    description: field(input,'description',1800,!prospect,true), insurance: field(input,'insurance',30) || 'Not provided',
    language: input.language === 'pt' ? 'pt' : 'en'
  };
  if (row.email && (!validEmail(row.email) || /[<>,;:"\\]/.test(row.email))) throw bad('Enter a valid contact email.');
  if (row.website) {
    let url; try { url = new URL(row.website); } catch { throw bad('Enter the full portfolio or website URL.'); }
    if (!['https:','http:'].includes(url.protocol) || url.username || url.password) throw bad('Enter a valid website URL.');
    row.website = url.toString();
    if (row.website.length > 400) throw bad('The website URL is too long.');
  }
  if (!kinds.has(row.kind) || !['Yes','No','Not applicable','Not provided'].includes(row.insurance)) throw bad('Select an available partner type and insurance option.');
  if (!Array.isArray(input.categories) || !input.categories.length || input.categories.length > categories.size || !input.categories.every(x => categories.has(x))) throw bad('Choose at least one service category.');
  row.categories = [...new Set(input.categories)];
  if (!prospect && input.consent !== true) throw bad('Confirm the application privacy notice.');
  return row;
}
function allowedOrigin(origin, env) {
  const allowed = new Set(['https://www.soundbunker.pt','https://soundbunker.pt']);
  for (const host of [env.VERCEL_URL, env.VERCEL_PROJECT_PRODUCTION_URL]) if (host && /^[a-z0-9.-]+$/i.test(host)) allowed.add('https://' + host);
  if (env.NODE_ENV !== 'production' && /^http:\/\/localhost(:\d+)?$/.test(origin || '')) return true;
  return typeof origin === 'string' && allowed.has(origin);
}
async function body(req) {
  const max = 16384;
  if (Number(req.headers?.['content-length']) > max) throw Object.assign(new Error('Application is too large.'),{status:413});
  if (req.body !== undefined) {
    const raw = typeof req.body === 'string' || Buffer.isBuffer(req.body) ? req.body : JSON.stringify(req.body);
    if (Buffer.byteLength(raw || '') > max) throw Object.assign(new Error('Application is too large.'),{status:413});
    return JSON.parse(String(raw));
  }
  let bytes = 0; const chunks = [];
  for await (const chunk of req) {
    const b = Buffer.from(chunk); bytes += b.length;
    if (bytes > max) throw Object.assign(new Error('Application is too large.'),{status:413});
    chunks.push(b);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export function createPartnerHandler({env=process.env, authenticate=requireAdmin,
  database=()=>createClient(env.SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false}})}={}) {
  return async (req,res)=>{
    const action = String(req.query?.action || 'apply');
    let input;
    if (req.method === 'POST') {
      if (!allowedOrigin(req.headers?.origin,env)) return json(res,{error:'Use the SoundBunker website to submit.'},403);
      if (!/^application\/json(?:\s*;|$)/i.test(req.headers?.['content-type']||'')) return json(res,{error:'Invalid request format.'},415);
      try { input = await body(req); if (!input || typeof input !== 'object' || Array.isArray(input)) throw bad('Invalid request.'); }
      catch(e) { return json(res,{error:e.status===413?e.message:'Invalid application.'},e.status===413?413:400); }
    }
    try {
      if (action === 'apply' && req.method === 'POST') {
        if (input.trap || !uuid.test(input.request_id||'')) throw bad('Reload the form and try again.');
        const row = cleanApplication(input);
        if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return json(res,{error:'Applications are temporarily unavailable.'},503);
        const db = database();
        const digest = value => createHmac('sha256',env.SUPABASE_SECRET_KEY).update('sb-partner:'+value).digest('hex');
        const address = String(req.headers?.['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim().slice(0,100);
        const limit = await db.rpc('tb_allow_password_reset',{p_email:digest('email:'+row.email),p_ip:digest('ip:'+address)});
        if (limit.error) throw new Error('Rate limiter unavailable');
        if (limit.data !== true) { res.setHeader('retry-after','3600'); return json(res,{error:'Too many applications. Try again later.'},429); }
        const result = await db.from(TABLE).insert({...row,request_id:input.request_id,source:'application',status:'submitted',consent_at:new Date().toISOString()});
        if (result.error && result.error.code!=='23505') throw result.error;
        return json(res,{ok:true,request_id:input.request_id},201);
      }
      if (!['admin-list','admin-create','admin-update'].includes(action)) return json(res,{error:'Method not allowed'},405);
      const ctx = await authenticate(req);
      if (ctx.error) return json(res,{error:ctx.error},ctx.status);
      if (action==='admin-list' && req.method==='GET') {
        const result=await ctx.admin.from(TABLE).select('*').order('updated_at',{ascending:false}).limit(250);
        if (result.error) throw result.error;
        return json(res,{partners:result.data||[],limit:250});
      }
      if (req.method !== 'POST') return json(res,{error:'Method not allowed'},405);
      if (action==='admin-create') {
        const row=cleanApplication(input,true);
        const result=await ctx.admin.from(TABLE).insert({...row,request_id:randomUUID(),source:'prospect',status:'prospect',admin_notes:field(input,'admin_notes',3000,false,true)}).select('*').single();
        if (result.error) throw result.error;
        return json(res,{partner:result.data},201);
      }
      if (action==='admin-update') {
        if (!uuid.test(input.id||'') || !states.has(input.status) || typeof input.updated_at!=='string') throw bad('Check the record and status.');
        const update={status:input.status,admin_notes:field(input,'admin_notes',3000,false,true),agreed_rates:field(input,'agreed_rates',1200,false,true),agreed_availability:field(input,'agreed_availability',600,false,true),updated_at:new Date().toISOString()};
        if (input.status==='approved' && (!update.agreed_rates || !update.agreed_availability || !update.admin_notes)) throw bad('Record agreed pricing, availability and vetting notes before approval.');
        const result=await ctx.admin.from(TABLE).update(update).eq('id',input.id).eq('updated_at',input.updated_at).select('*').maybeSingle();
        if (result.error) throw result.error;
        if (!result.data) return json(res,{error:'Record changed; refresh before saving.'},409);
        return json(res,{partner:result.data});
      }
      return json(res,{error:'Method not allowed'},405);
    } catch(e) {
      if (e.status===400) return json(res,{error:e.message},400);
      console.error('Partner network operation failed',e.code||e.name||'error');
      return json(res,{error:'Could not save or load this record. Please try again.'},503);
    }
  };
}
export default createPartnerHandler();
