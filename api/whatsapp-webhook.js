// WhatsApp automation retired at the owner's request, 8 December 2026.
// Acknowledge old deliveries without storage, replies, translation or paid API calls.
// Cancelling the provider subscription is a separate account action.
export const config = { api: { bodyParser: false } };
export default function handler(request, response) {
  response.setHeader('cache-control', 'no-store');
  response.setHeader('content-type', 'text/plain; charset=utf-8');
  if (request.method === 'POST') {
    response.statusCode = 200;
    return response.end('Automation disabled');
  }
  // Old resume links and verification requests cannot enable the bot.
  response.statusCode = request.method === 'GET' ? 410 : 405;
  return response.end('WhatsApp automation is switched off.');
}
