import { json, parseJson } from './lib/http.js';
import { requireAdmin } from './lib/supabase-auth.js';
import { createGearCheckout, listGearOrders, markGearShipped } from './lib/gear-orders.js';

export default async function handler(req, res) {
  const action = new URL(req.url, 'http://x').searchParams.get('action');
  try {
    if (req.method === 'POST' && action === 'checkout') {
      const input = await parseJson(req);
      return json(res, { url: await createGearCheckout({ items: input.items, country: input.country, email: input.email }) });
    }
    if (action === 'admin-list' || action === 'ship') {
      const ctx = await requireAdmin(req);
      if (ctx.error) return json(res, { error: ctx.error }, ctx.status);
      if (req.method === 'GET' && action === 'admin-list') return json(res, { orders: await listGearOrders() });
      if (req.method === 'POST' && action === 'ship') return json(res, await markGearShipped(await parseJson(req)));
    }
    return json(res, { error: 'Not found' }, 404);
  } catch (error) {
    if (error.user) return json(res, { error: error.message }, 400);
    console.error('Pro audio store error', error);
    return json(res, { error: 'The store could not complete this request. Please try again or email bookings@soundbunker.pt.' }, 503);
  }
}
