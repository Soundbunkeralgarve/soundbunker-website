(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const grid = $('gs-grid'); if (!grid) return;
  const euro = c => new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(c / 100);
  const DELIVERY = { PT: 3213, ES: 2142 };
  const ORDER = ['Bundles', 'Setup services', 'Studio microphones', 'Microphones', 'Headphones', 'Audio interfaces', 'Studio monitors', 'Mixers', 'DJ', 'Turntables & vinyl', 'Wireless', 'PA speakers', 'Musician accessories', 'Stands & DJ tables', 'Accessories', 'Cables'];
  const FEATURED = ['Neumann', 'Shure', 'Sennheiser', 'Allen & Heath', 'AKG', 'Audio-Technica', 'Beyerdynamic', 'RØDE', 'Rode', 'Yamaha'];
  const PAGE = 48;
  let all = [], view = [], shown = PAGE, cat = '';
  const bag = new Map(JSON.parse(localStorage.getItem('sb-gear-bag') || '[]'));
  const save = () => localStorage.setItem('sb-gear-bag', JSON.stringify([...bag]));
  const byId = id => all.find(p => p.id === id);

  function card(p) {
    const el = document.createElement('article'); el.className = 'gs-card';
    const b = document.createElement('span'); b.className = 'gs-brand'; b.textContent = p.b;
    const h = document.createElement('h3'); const hl = document.createElement('a'); hl.href = `/gear/${encodeURIComponent(p.id)}`; hl.className = 'gs-link'; h.append(hl); hl.textContent = p.n.replace(new RegExp('^' + p.b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*', 'i'), '');
    const c = document.createElement('span'); c.className = 'gs-cat'; c.textContent = p.c;
    const f = document.createElement('div'); f.className = 'gs-foot';
    const pr = document.createElement('strong'); pr.textContent = euro(p.p);
    const add = document.createElement('button'); add.type = 'button'; add.className = 'gs-add'; add.textContent = bag.has(p.id) ? 'In basket ✓' : 'Add to basket';
    add.setAttribute('aria-label', `Add ${p.n} to basket`);
    add.onclick = () => { bag.set(p.id, Math.min(5, (bag.get(p.id) || 0) + 1)); save(); add.textContent = 'In basket ✓'; renderBag(); pulse(); };
    f.append(pr, add); el.append(b, h, c, f);
    if (p.svc) { el.classList.add('gs-bundle'); const n = document.createElement('a'); n.className = 'gs-save'; n.href = '/creative-services?service=studio-build#enquire'; n.textContent = 'Need it installed in the Algarve? Ask for an on-site quote →'; c.after(n); }
    if (p.was) { const up = document.createElement('button'); up.type = 'button'; up.className = 'gs-upsell'; up.textContent = '+ Add a 1-hour setup session with Lofty (€100)'; up.onclick = () => { bag.set('SVC-SETUP-REMOTE', 1); save(); renderBag(); pulse(); up.textContent = 'Setup session added ✓'; }; el.append(up); }
    if (p.was) { el.classList.add('gs-bundle'); const sv = document.createElement('span'); sv.className = 'gs-save'; sv.textContent = `Save ${euro(p.was - p.p)} vs buying separately · one delivery`; c.after(sv); }
    return el;
  }
  function apply() {
    const q = $('gs-q').value.trim().toLowerCase().split(/\s+/).filter(Boolean), brand = $('gs-brand').value, sort = $('gs-sort').value;
    view = all.filter(p => (!cat || p.c === cat) && (!brand || p.b === brand) && q.every(t => (p.n + ' ' + p.c).toLowerCase().includes(t)));
    if (sort === 'low') view.sort((a, b) => a.p - b.p); else if (sort === 'high') view.sort((a, b) => b.p - a.p);
    else if (sort === 'az') view.sort((a, b) => a.n.localeCompare(b.n));
    else view.sort((a, b) => (ORDER.indexOf(a.c) - ORDER.indexOf(b.c)) || ((FEATURED.indexOf(a.b) + 1 || 99) - (FEATURED.indexOf(b.b) + 1 || 99)) || b.p - a.p);
    shown = PAGE; draw();
  }
  function draw() {
    grid.replaceChildren(...view.slice(0, shown).map(card));
    $('gs-count').textContent = `${view.length.toLocaleString('en')} product${view.length === 1 ? '' : 's'}`;
    $('gs-more').hidden = view.length <= shown;
  }
  const BLURB = { 'Studio microphones': 'Condensers for vocals & instruments', 'Microphones': 'Stage, podcast & instrument mics', 'Headphones': 'Studio, DJ & in-ear monitoring', 'Audio interfaces': 'Record at home or in the studio', 'Studio monitors': 'Accurate nearfield speakers', 'Mixers': 'Analogue & digital mixing desks', 'DJ': 'DJ mixers & turntables', 'Wireless': 'Radio mics & in-ear systems', 'PA speakers': 'Active speakers for live sound', 'Bundles': 'Ready-made kits, one delivery', 'Setup services': 'Lofty sets up your new gear with you', 'Turntables & vinyl': 'Turntables, cartridges & styli', 'Stands & DJ tables': 'Mic arms, stands & DJ tables', 'Accessories': 'Pop filters, shock mounts, DI boxes', 'Cables': 'XLR, jack & instrument cables', 'Musician accessories': 'Guitar & music stands, seats, synth & DJ covers' };
  function tiles() {
    const box = $('gs-tiles'); if (!box) return;
    box.replaceChildren(...ORDER.filter(c => all.some(p => p.c === c)).map(c => {
      const items = all.filter(p => p.c === c), min = Math.min(...items.map(p => p.p));
      const b = document.createElement('button'); b.type = 'button'; b.className = 'gs-tile';
      const t = document.createElement('strong'); t.textContent = c === 'DJ' ? 'DJ gear' : c;
      const d = document.createElement('span'); d.textContent = BLURB[c] || '';
      const m = document.createElement('em'); m.textContent = `${items.length} product${items.length === 1 ? "" : "s"} · from ${euro(min)}`;
      b.append(t, d, m); b.onclick = () => { setCat(c); $('gs-count').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      return b;
    }));
  }
  function chips() {
    const box = $('gs-cats'); const cats = ['', ...ORDER.filter(c => all.some(p => p.c === c))];
    box.replaceChildren(...cats.map(c => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c || 'All'; b.setAttribute('aria-pressed', String(c === cat)); b.onclick = () => setCat(c); return b; }));
  }
  function renderBag() {
    const lines = $('gs-lines'); let sub = 0, count = 0;
    const rows = [...bag].map(([id, qty]) => {
      const p = byId(id); if (!p) { bag.delete(id); return null; }
      sub += p.p * qty; count += qty;
      const r = document.createElement('div'); r.className = 'gs-line';
      const n = document.createElement('span'); n.textContent = p.n;
      const q = document.createElement('span'); q.className = 'gs-qty';
      const minus = document.createElement('button'); minus.type = 'button'; minus.textContent = '−'; minus.setAttribute('aria-label', 'One fewer');
      const val = document.createElement('b'); val.textContent = qty;
      const plus = document.createElement('button'); plus.type = 'button'; plus.textContent = '+'; plus.setAttribute('aria-label', 'One more');
      minus.onclick = () => { qty > 1 ? bag.set(id, qty - 1) : bag.delete(id); save(); renderBag(); draw(); };
      plus.onclick = () => { bag.set(id, Math.min(5, qty + 1)); save(); renderBag(); };
      q.append(minus, val, plus);
      const pr = document.createElement('strong'); pr.textContent = euro(p.p * qty);
      r.append(n, q, pr); return r;
    }).filter(Boolean);
    lines.replaceChildren(...(rows.length ? rows : [Object.assign(document.createElement('p'), { className: 'gs-empty', textContent: 'Your basket is empty.' })]));
    const physical = [...bag.keys()].some(id => !String(id).startsWith('SVC-'));
    const del = count && physical ? DELIVERY[$('gs-country').value] : 0;
    $('gs-sub').textContent = euro(sub); $('gs-del').textContent = euro(del); $('gs-tot').textContent = euro(sub + del);
    $('gs-bag-count').textContent = count; $('gs-pay').disabled = !count;
    save();
  }
  function pulse() { const b = $('gs-bag-btn'); b.classList.remove('gs-pulse'); void b.offsetWidth; b.classList.add('gs-pulse'); }
  function openBag(open) { $('gs-bag').hidden = !open; $('gs-bag-btn').setAttribute('aria-expanded', String(open)); if (open) $('gs-bag-close').focus(); }
  $('gs-bag-btn').onclick = () => openBag($('gs-bag').hidden);
  $('gs-bag-close').onclick = () => openBag(false);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('gs-bag').hidden) openBag(false); });
  $('gs-country').onchange = renderBag;
  $('gs-more').onclick = () => { shown += PAGE; draw(); };
  let t; $('gs-q').oninput = () => { clearTimeout(t); t = setTimeout(apply, 150); };
  $('gs-brand').onchange = apply; $('gs-sort').onchange = apply;
  $('gs-pay').onclick = async () => {
    const btn = $('gs-pay'), err = $('gs-err'); err.textContent = ''; btn.disabled = true; btn.textContent = 'Opening secure checkout…';
    try {
      const r = await fetch('/api/gear?action=checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ items: [...bag].map(([id, qty]) => ({ id, qty })), country: $('gs-country').value, email: $('gs-email').value.trim() }) });
      const d = await r.json(); if (!r.ok || !d.url) throw Error(d.error || 'Checkout is unavailable right now.');
      location.href = d.url;
    } catch (e) { err.textContent = e.message; btn.disabled = false; btn.textContent = 'Checkout securely'; }
  };
  function syncBar() {
    document.querySelectorAll('.sb-storebar a[href^="/pro-audio.html"]').forEach(a => {
      const c = new URL(a.href, location.href).searchParams.get('cat') || '';
      if (a.classList.contains('sb-storebar-title')) return;
      a.toggleAttribute('aria-current', c === cat); if (c === cat) a.setAttribute('aria-current', 'page');
    });
  }
  function setCat(c) {
    cat = all.some(p => p.c === c) ? c : '';
    [...$('gs-cats').children].forEach(x => x.setAttribute('aria-pressed', String((x.textContent === 'All' ? '' : x.textContent) === cat)));
    apply(); syncBar();
    const u = new URL(location.href); cat ? u.searchParams.set('cat', cat) : u.searchParams.delete('cat'); history.replaceState(null, '', u);
  }
  const params = new URLSearchParams(location.search);
  if (params.get('bag') === 'open') setTimeout(() => openBag(true), 400);
  if (params.get('order') === 'thanks') { $('gs-thanks').hidden = false; bag.clear(); save(); }
  fetch('/assets/gear/catalog.json?v=20261216d').then(r => r.json()).then(d => {
    all = d.products;
    const brands = [...new Set(all.map(p => p.b))].sort((a, b) => a.localeCompare(b));
    $('gs-brand').append(...brands.map(b => new Option(b, b)));
    const q = params.get('q'); if (q) $('gs-q').value = q.slice(0, 80);
    const pc = params.get('cat'); if (pc && all.some(p => p.c === pc)) cat = pc;
    tiles(); chips(); apply(); renderBag(); syncBar();
    document.querySelectorAll('.sb-storebar a[href^="/pro-audio.html"]').forEach(a => a.addEventListener('click', e => {
      const u = new URL(a.href, location.href); e.preventDefault();
      setCat(u.searchParams.get('cat') || '');
      document.getElementById('store').scrollIntoView({ behavior: 'smooth' });
    }));
  }).catch(() => { $('gs-count').textContent = 'The store could not load. Please refresh the page.'; });
})();
