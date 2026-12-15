/* Drone map readout: cycles through decoy targets, never reveals a real location.
   Animations pause off-screen and stay still for reduced-motion users. */
(() => {
  'use strict';
  const screen = document.querySelector('.sb-intel-screen');
  const svg = screen?.querySelector('svg');
  const msg = screen?.querySelector('.sb-intel-msg');
  const verdict = screen?.querySelector('.sb-intel-verdict');
  if (!screen || !svg || !msg || !verdict) return;
  const targets = [...svg.querySelectorAll('.sb-tgt')];
  const names = targets.map(t => t.querySelector('.sb-tgt-name')?.textContent || '');
  const order = [0, 2, 4, 3, 1, 5, 6, 7, 9, 8, 10, 11];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const button = document.querySelector('[data-x-map-toggle]');
  let step = 0, timer = 0, visible = false, manual = null, finish = 0;
  if (button) button.hidden = false;

  function tick() {
    const i = order[step % order.length];
    targets.forEach(t => t.classList.remove('is-scanning'));
    targets[i]?.classList.add('is-scanning');
    msg.textContent = `Scanning TGT-${String(i + 1).padStart(2, '0')} · ${names[i]}`;
    verdict.textContent = 'Signal: negative';
    verdict.classList.remove('is-final');
    screen.classList.remove('is-locked');
    step++;
    if (step % order.length === 0) {
      finish = setTimeout(() => {
        msg.textContent = 'Sector confirmed: Golden Triangle';
        verdict.textContent = 'Exact location: undisclosed';
        verdict.classList.add('is-final');
        screen.classList.add('is-locked');
      }, 1600);
    }
  }
  function run() {
    if (timer || manual === false || (reduce.matches && manual !== true) || !visible || document.hidden) return;
    svg.unpauseAnimations?.();
    screen.classList.add('is-live');
    tick();
    timer = setInterval(tick, 3300);
    if (button) button.textContent = 'Pause location scan';
  }
  function stop() {
    clearInterval(timer); timer = 0; clearTimeout(finish);
    if (button) button.textContent = 'Play location scan';
    svg.pauseAnimations?.();
    screen.classList.remove('is-live');
  }
  function still() {
    stop();
    msg.textContent = 'Sector confirmed: Golden Triangle';
    verdict.textContent = 'Exact location: undisclosed';
    verdict.classList.add('is-final');
    screen.classList.add('is-locked');
  }
  svg.pauseAnimations?.();
  if (reduce.matches) still();
  if (button) {
    button.textContent = 'Play location scan';
    button.addEventListener('click', () => { if (timer) { manual = false; stop(); } else { manual = true; visible = true; run(); } });
  }
  reduce.addEventListener?.('change', () => (reduce.matches ? still() : run()));
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries.some(e => e.isIntersecting);
      visible && !document.hidden ? run() : stop();
    }, { rootMargin: '60px 0px' }).observe(screen);
  } else { visible = true; run(); }
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : visible && run()));
})();

/* Broadcast desk: the hovered, focused or auto-selected channel goes on air. */
(() => {
  'use strict';
  const desk = document.querySelector('.sb-desk');
  if (!desk) return;
  const rows = [...desk.querySelectorAll('.sb-desk-row')];
  const screens = [...desk.querySelectorAll('.sb-desk-screens img')];
  const ch = desk.querySelector('.sb-desk-ch');
  const title = desk.querySelector('.sb-desk-title');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 901px)');
  let active = 0, timer = 0, visible = false, held = false;

  function select(i) {
    active = (i + rows.length) % rows.length;
    rows.forEach((r, n) => r.classList.toggle('is-on', n === active));
    screens.forEach((s, n) => s.classList.toggle('is-on', n === active));
    const row = rows[active];
    if (ch) ch.textContent = `CH ${String(active + 1).padStart(2, '0')} · ${row.querySelector('.sb-ops-code')?.textContent || ''}`;
    if (title) title.textContent = row.querySelector('.sb-ops-name')?.textContent || '';
  }
  function stop() { clearInterval(timer); timer = 0; desk.classList.remove('is-live'); }
  function start() {
    if (timer || !visible || document.hidden || !wide.matches) return;
    desk.classList.add('is-live');
    if (reduce.matches || held) return;
    timer = setInterval(() => select(active + 1), 3800);
  }
  rows.forEach((row, i) => {
    const on = () => { held = true; stop(); select(i); start(); };
    row.addEventListener('pointerenter', on);
    row.addEventListener('focusin', on);
  });
  desk.addEventListener('pointerleave', () => { held = false; stop(); start(); });
  desk.addEventListener('focusout', e => { if (!desk.contains(e.relatedTarget)) { held = false; stop(); start(); } });
  new IntersectionObserver(entries => {
    visible = entries.some(e => e.isIntersecting);
    visible ? start() : stop();
  }, { rootMargin: '40px 0px' }).observe(desk);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  wide.addEventListener?.('change', () => { stop(); start(); });
  // Language changes rewrite the row names; keep the monitor caption in step.
  new MutationObserver(() => select(active)).observe(rows[0], { subtree: true, characterData: true, childList: true });
})();
