/* Homepage interactions: service index, work rail, hero screen, parallax, reveals.
   Everything works as plain links and scrollable content without JavaScript. */
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(hover: hover) and (min-width: 1101px)');

  // Service index: the row under the pointer or keyboard focus shows its image.
  const rows = [...document.querySelectorAll('[data-x-row]')];
  const open = row => rows.forEach(r => r.classList.toggle('is-open', r === row));
  rows.forEach(row => {
    row.addEventListener('pointerenter', () => wide.matches && open(row));
    row.addEventListener('focusin', () => open(row));
  });

  // Work rail: drag, buttons and a progress bar.
  const rail = document.querySelector('[data-x-rail]');
  if (rail) {
    const bar = document.querySelector('[data-x-rail-bar]');
    const step = dir => {
      const card = rail.querySelector('.x-case');
      const gap = parseFloat(getComputedStyle(rail).columnGap) || 20;
      rail.scrollBy({ left: dir * ((card?.offsetWidth || 400) + gap), behavior: reduce.matches ? 'auto' : 'smooth' });
    };
    document.querySelector('[data-x-rail-prev]')?.addEventListener('click', () => step(-1));
    document.querySelector('[data-x-rail-next]')?.addEventListener('click', () => step(1));
    const sync = () => {
      if (!bar) return;
      const max = rail.scrollWidth - rail.clientWidth;
      const ratio = rail.clientWidth / rail.scrollWidth;
      bar.style.width = (Math.max(ratio, .12) * 100) + '%';
      bar.style.transform = `translateX(${max > 0 ? (rail.scrollLeft / max) * ((1 / Math.max(ratio, .12)) - 1) * 100 : 0}%)`;
    };
    rail.addEventListener('scroll', sync, { passive: true });
    addEventListener('resize', sync);
    sync();
    rail.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    });
    let down = false, startX = 0, startLeft = 0, moved = false;
    rail.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse') return;
      down = true; moved = false; startX = e.clientX; startLeft = rail.scrollLeft;
    });
    addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) { moved = true; rail.classList.add('is-drag'); }
      rail.scrollLeft = startLeft - dx;
    });
    addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      rail.classList.remove('is-drag');
      if (moved) step(0);
    });
    rail.addEventListener('click', e => { if (moved) { e.preventDefault(); moved = false; } }, true);
  }

  // Hero screen opens up as you scroll; the studio photo drifts slowly.
  const screen = document.querySelector('.x-screen-frame');
  const doorImg = document.querySelector('.x-door-media img');
  let ticking = false;
  function frame() {
    ticking = false;
    if (reduce.matches) return;
    if (screen) {
      const r = screen.getBoundingClientRect();
      const p = Math.min(Math.max((innerHeight - r.top) / (innerHeight * 1.1), 0), 1);
      screen.style.transform = `scale(${(0.985 + p * 0.015).toFixed(4)})`;
    }
    if (doorImg) {
      const r = doorImg.parentElement.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) {
        const p = (innerHeight - r.top) / (innerHeight + r.height);
        doorImg.style.setProperty('--x-par', `${(-p * 14).toFixed(2)}%`);
      }
    }
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  frame();

  // Soft reveals for headings and blocks below the fold.
  if (!reduce.matches && 'IntersectionObserver' in window) {
    const targets = document.querySelectorAll('.x-head, .x-row, .x-case, .x-steps li, .x-award-row figure, .x-door-copy, .x-contact .wrap > *');
    const io = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-in'); io.unobserve(entry.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    targets.forEach((el, i) => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.setAttribute('data-x-reveal', '');
      el.style.transitionDelay = `${(i % 4) * 70}ms`;
      io.observe(el);
    });
  }
})();

/* Remote podcast panel: a running session clock and moving voice meters (decorative). */
(() => {
  'use strict';
  const panel = document.querySelector('.x-pod-session');
  if (!panel) return;
  const clock = panel.querySelector('[data-x-pod-time]');
  const meters = [...panel.querySelectorAll('.x-pod-meter')].map(m => [...m.children]);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let timer = 0, t = 0, talker = 0;
  const pad = n => String(n).padStart(2, '0');
  function draw() {
    t += 1;
    if (t % 18 === 0) talker = Math.floor(Math.random() * meters.length);
    meters.forEach((bars, i) => {
      const level = i === talker ? 6 + Math.random() * 8 : Math.random() * 3;
      bars.forEach((bar, b) => bar.classList.toggle('on', b < level));
    });
    if (t % 8 === 0) {
      const s = 1460 + Math.floor(t / 8);
      clock.textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
    }
  }
  function still() { meters.forEach((bars, i) => bars.forEach((bar, b) => bar.classList.toggle('on', b < [9, 3, 2][i]))); clock.textContent = '00:24:20'; }
  if (reduce.matches) { still(); return; }
  still();
  new IntersectionObserver(entries => {
    const on = entries.some(e => e.isIntersecting);
    if (on && !timer) timer = setInterval(draw, 125);
    if (!on) { clearInterval(timer); timer = 0; }
  }).observe(panel);
})();

/* Field-feed reel (plays only while on screen). */
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const video = document.querySelector('[data-x-reel]');
  if (!video) return;
  const cap = document.querySelector('[data-x-reel-cap]');
  const caps = ['CAM A · On location', 'MIC 01 · Vocal booth', 'CAM B · Studio floor', 'CH 04 · Live take', 'DECK 1 · Event set', 'Console · Mix bay', 'MIC 02 · Podcast'];
  const saveData = navigator.connection?.saveData === true;
  let loaded = false, capTimer = 0, i = 0;
  const load = () => {
    if (loaded) return; loaded = true;
    video.querySelectorAll('source[data-src]').forEach(s => { s.src = s.dataset.src; });
    video.load();
  };
  new IntersectionObserver(entries => {
    const on = entries.some(e => e.isIntersecting);
    if (on && !reduce.matches && !saveData) {
      load(); Promise.resolve(video.play()).catch(() => {});
      if (cap && !capTimer) capTimer = setInterval(() => { i = (i + 1) % caps.length; cap.textContent = caps[i]; }, 2900);
    } else {
      video.pause(); clearInterval(capTimer); capTimer = 0;
    }
  }, { rootMargin: '120px 0px' }).observe(video);
})();

/* Coastal drone loop: muted inline playback, with a manual fallback for iOS. */
(() => {
  'use strict';
  const v = document.querySelector('[data-x-coast]');
  const button = document.querySelector('[data-x-coast-toggle]');
  if (!v || !button) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let loaded = false, visible = false, preference = null;
  v.muted = true; v.defaultMuted = true; v.playsInline = true;
  button.hidden = false;
  function label() { button.textContent = v.paused ? 'Play drone footage' : 'Pause drone footage'; }
  function play() {
    if (!loaded) {
      loaded = true;
      v.querySelectorAll('source[data-src]').forEach(s => { s.src = s.dataset.src; });
      v.load();
    }
    Promise.resolve(v.play()).catch(label);
  }
  function sync() {
    if (visible && !document.hidden && (preference === true || (preference === null && !reduce.matches && navigator.connection?.saveData !== true))) play();
    else v.pause();
  }
  button.addEventListener('click', () => {
    if (v.paused) { preference = true; play(); }
    else { preference = false; v.pause(); }
  });
  v.addEventListener('playing', label);
  v.addEventListener('pause', label);
  v.addEventListener('error', label);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { visible = entries.some(e => e.isIntersecting); sync(); }, {threshold: .05}).observe(v);
  } else { visible = true; sync(); }
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener?.('change', sync);
  label();
})();
