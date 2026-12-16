(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const grid = $('gs-grid'); if (!grid) return;
  const euro = c => new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(c / 100);
  const DELIVERY = { PT: 3213, ES: 2142 };
  const ORDER = ['Studio microphones', 'Microphones', 'Headphones', 'Audio interfaces', 'Studio monitors', 'Mixers', 'DJ', 'Wireless', 'PA speakers'];
  const FEATURED = ['Neumann', 'Shure', 'Sennheiser', 'Allen & Heath', 'AKG', 'Audio-Technica', 'Beyerdynamic', 'RØDE', 'Rode', 'Yamaha'];
  const PAGE = 48;
  let all = [], view = [], shown = PAGE, cat = '';
  const bag = new Map(JSON.parse(localStorage.getItem('sb-gear-bag') || '[]'));
  const save = () => localStorage.setItem('sb-gear-bag', JSON.stringify([...bag]));
  const byId = id => all.find(p => p.id === id);

  function card(p) {
    const el = document.createElement('article'); el.className = 'gs-card';
    const b = document.createElement('span'); b.className = 'gs-brand'; b.textContent = p.b;
    const h = document.createElement('h3'); h.textContent = p.n.replace(new RegExp('^' + p.b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*', 'i'), '');
    const c = document.createElement('span'); c.className = 'gs-cat'; c.textContent = p.c;
    const f = document.createElement('div'); f.className = 'gs-foot';
    const pr = document.createElement('strong'); pr.textContent = euro(p.p);
    const add = document.createElement('button'); add.type = 'button'; add.className = 'gs-add'; add.textContent = bag.has(p.id) ? 'In basket ✓' : 'Add to basket';
    add.setAttribute('aria-label', `Add ${p.n} to basket`);
    add.onclick = () => { bag.set(p.id, Math.min(5, (bag.get(p.id) || 0) + 1)); save(); add.textContent = 'In basket ✓'; renderBag(); pulse(); };
    f.append(pr, add); el.append(b, h, c, f); return el;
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
  function chips() {
    const box = $('gs-cats'); const cats = ['', ...ORDER.filter(c => all.some(p => p.c === c))];
    box.replaceChildren(...cats.map(c => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c || 'All'; b.setAttribute('aria-pressed', String(c === cat)); b.onclick = () => { cat = c; [...box.children].forEach(x => x.setAttribute('aria-pressed', String(x === b))); apply(); }; return b; }));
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
    const del = count ? DELIVERY[$('gs-country').value] : 0;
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
  const params = new URLSearchParams(location.search);
  if (params.get('order') === 'thanks') { $('gs-thanks').hidden = false; bag.clear(); save(); }
  fetch('/assets/gear/catalog.json?v=20261216').then(r => r.json()).then(d => {
    all = d.products;
    const brands = [...new Set(all.map(p => p.b))].sort((a, b) => a.localeCompare(b));
    $('gs-brand').append(...brands.map(b => new Option(b, b)));
    const q = params.get('q'); if (q) $('gs-q').value = q.slice(0, 80);
    chips(); apply(); renderBag();
  }).catch(() => { $('gs-count').textContent = 'The store could not load. Please refresh the page.'; });
})();
