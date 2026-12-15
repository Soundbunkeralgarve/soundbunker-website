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
  let step = 0, timer = 0, visible = false;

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
      setTimeout(() => {
        msg.textContent = 'Sector confirmed: Golden Triangle';
        verdict.textContent = 'Exact location: undisclosed';
        verdict.classList.add('is-final');
        screen.classList.add('is-locked');
      }, 1600);
    }
  }
  function run() {
    if (timer || reduce.matches || !visible) return;
    svg.unpauseAnimations?.();
    screen.classList.add('is-live');
    tick();
    timer = setInterval(tick, 3300);
  }
  function stop() {
    clearInterval(timer); timer = 0;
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
  reduce.addEventListener?.('change', () => (reduce.matches ? still() : run()));
  new IntersectionObserver(entries => {
    visible = entries.some(e => e.isIntersecting);
    visible && !document.hidden ? run() : stop();
  }, { rootMargin: '60px 0px' }).observe(screen);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : visible && run()));
})();
