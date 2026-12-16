let sb; const message = document.querySelector('#message');
async function api(action, body) {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { location.href = '/client'; throw Error('Please sign in with your studio admin account.'); }
  const r = await fetch(`/api/gear?action=${action}`, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${session.access_token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const data = await r.json(); if (!r.ok) throw Error(data.error); return data;
}
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k !== '')); return e; };
async function load() {
  message.textContent = 'Loading…';
  try {
    const { orders } = await api('admin-list'); const root = document.querySelector('#orders'); root.replaceChildren();
    for (const o of orders) {
      const card = el('section', { className: 'go' });
      const head = el('p', {}, el('strong', { textContent: `Order ${o.ref}` }), ` · ${new Date(o.created).toLocaleString('en-GB')} · €${(o.total / 100).toFixed(2)} `, el('span', { className: `badge ${o.status === 'shipped' ? 'shipped' : ''}`, textContent: o.status }), o.livemode ? '' : el('span', { className: 'badge test', textContent: ' test ' }));
      card.append(head, el('p', { textContent: `${o.customer} · ${o.email} · ${o.phone}` }));
      card.append(el('p', { textContent: `Ship to: ${[o.ship.name, o.ship.line1, o.ship.line2, o.ship.postcode, o.ship.city, o.ship.country].filter(Boolean).join(', ')}` }));
      for (const i of o.items) card.append(el('p', {}, `${i.qty} × ${i.name} (Huss ${i.id}) `, el('a', { href: i.huss, target: '_blank', rel: 'noopener', textContent: 'find at Huss ↗' })));
      if (o.status === 'shipped') card.append(el('p', { textContent: `Shipped with ${o.carrier}: ${o.tracking}` }));
      const carrier = el('select', {}, ...['DPD', 'DHL', 'GLS'].map(c => new Option(c, c)));
      if (o.carrier) carrier.value = o.carrier;
      const tracking = el('input', { placeholder: 'Tracking number', value: o.tracking || '' });
      const send = el('button', { className: 'shop-button', type: 'button', textContent: o.status === 'shipped' ? 'Update tracking & re-email' : 'Mark shipped & email customer' });
      send.onclick = async () => { send.disabled = true; try { await api('ship', { id: o.id, carrier: carrier.value, tracking: tracking.value }); message.textContent = `Tracking emailed to ${o.email}.`; await load(); } catch (e) { message.textContent = e.message; send.disabled = false; } };
      card.append(el('div', { className: 'row' }, carrier, tracking, send));
      root.append(card);
    }
    message.textContent = orders.length ? '' : 'No Pro Audio orders yet.';
  } catch (e) { message.textContent = e.message; }
}
(async () => { try { const r = await fetch('/api/supabase-config'); const config = await r.json(); if (!r.ok) throw Error(config.error); sb = window.supabase.createClient(config.url, config.key); await load(); } catch (e) { message.textContent = e.message; } })();
document.querySelector('#reload').onclick = load;
