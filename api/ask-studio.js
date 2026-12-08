// Compatibility for cached website chats. New help runs in the browser.
// This endpoint never calls AI, a database or messaging APIs.
import { studioHelpReply } from '../studio-help.js';
import { json, parseJson, safeText } from './lib/http.js';
const allowedOrigin = origin => !origin || /^https:\/\/(www\.)?soundbunker\.pt$/.test(origin) || /^https:\/\/soundbunker-website-[a-z0-9-]+-sound-bunker\.vercel\.app$/.test(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin);
export default async function handler(request, response) {
  if (request.method !== 'POST') return json(response, { error: 'Method not allowed' }, 405);
  if (!allowedOrigin(request.headers.origin)) return json(response, { error: 'Not allowed' }, 403);
  let body;
  try { body = await parseJson(request); } catch { return json(response, { error: 'Invalid request' }, 400); }
  if (!body || typeof body !== 'object') return json(response, { error: 'Invalid request' }, 400);
  const message = safeText(body.message, 1500);
  if (!message) return json(response, { error: 'Invalid request' }, 400);
  return json(response, studioHelpReply(message, safeText(body.language, 10)));
}
