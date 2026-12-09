// Phones: the hero becomes an app-style cover — a full-bleed photo of the top pick with the
// headline over it, a floating search card, and one swipe row of quick choices.
const PHOTOS = ['/assets/hero/festival.jpg', '/assets/hero/live.jpg', '/assets/hero/club.jpg', '/assets/hero/boat.jpg'];
// Hero film clips and their speed, matching the desktop hero (rave scenes run in slow motion).
export const CLIPS = Object.freeze([['festival', 0.5], ['club', 0.5], ['live', 1], ['boat', 1], ['family', 1], ['travel', 1]]);
const SCENE_SECONDS = 6;
export const QUICK = Object.freeze([
  ['Near me', '#', 'near'], ['Gigs', '/?cat=music'], ['Festivals', '/?cat=festival'], ['Raves', '/?cat=club'], ['Theatre', '/?cat=shows'],
  ['Comedy', '/?cat=comedy'], ['Family', '/?cat=family'], ['Days out', '/?cat=daysout'], ['Flights', '/flights'], ['Hotels', '/hotels'], ['Deals', '/deals']
]);

if (typeof document !== 'undefined' && matchMedia('(max-width:760px)').matches) {
  const start = () => {
    const copy = document.querySelector('.hero-sales .hero-copy');
    if (!copy || copy.querySelector('.mh-cover')) return;
    const cover = document.createElement('div');
    cover.className = 'mh-cover';
    // Curated photos, slowly cross-fading: consistent, high-quality and never a cropped poster.
    cover.innerHTML = PHOTOS.map((src, i) => `<img alt="" src="${src}"${i ? ' loading="lazy"' : ' fetchpriority="high"'} class="${i ? '' : 'on'}">`).join('');
    copy.prepend(cover);
    const intro = copy.querySelector('.hero-intro-mobile');
    if (intro) cover.append(intro);
    const chips = document.createElement('nav');
    chips.className = 'mh-chips'; chips.setAttribute('aria-label', 'Quick choices');
    chips.innerHTML = QUICK.map(([label, href, act]) => `<a href="${href}"${act ? ` data-mh="${act}"` : ''}>${label}</a>`).join('');
    (copy.querySelector('.hero-place-note') || copy.querySelector('#destination-search'))?.after(chips);
    chips.querySelector('[data-mh="near"]')?.addEventListener('click', e => { e.preventDefault(); document.getElementById('ds-near')?.click(); });
    const imgs = [...cover.querySelectorAll('img')];
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData === true;
    if (!calm) {
      // The same hero film as the desktop site, one clip after another (the lighter phone files).
      // The photos stay underneath, so there is always a picture while a clip loads or if it fails.
      const film = document.createElement('video');
      film.className = 'mh-film'; film.muted = true; film.playsInline = true; film.autoplay = true; film.preload = 'auto';
      film.setAttribute('muted', ''); film.setAttribute('playsinline', ''); film.setAttribute('webkit-playsinline', ''); film.setAttribute('autoplay', ''); film.setAttribute('aria-hidden', 'true');
      let at = 0, photoTimer = 0;
      const photos = () => { if (!photoTimer) { let p = 0; photoTimer = setInterval(() => { imgs[p].classList.remove('on'); p = (p + 1) % imgs.length; imgs[p].classList.add('on'); }, 5200); } };
      // iPhones in Low Power Mode (and some in-app browsers) refuse to start a film on their own.
      // Then the photos move underneath and the film starts at the visitor's first touch or scroll.
      let waiting = false;
      const kick = () => { waiting = false; ['touchstart', 'scroll', 'click'].forEach(e => removeEventListener(e, kick)); film.play().catch(() => {}); };
      const wait = () => { if (waiting) return; waiting = true; photos(); ['touchstart', 'scroll', 'click'].forEach(e => addEventListener(e, kick, {passive: true, once: true})); };
      const play = i => {
        at = i % CLIPS.length; const [name, rate] = CLIPS[at];
        film.classList.remove('on'); film.src = '/assets/hero/' + name + '-m.mp4'; film.defaultPlaybackRate = film.playbackRate = rate;
        film.play().catch(err => { if (err?.name === 'NotAllowedError') wait(); });
      };
      film.addEventListener('playing', () => { film.playbackRate = CLIPS[at][1]; film.classList.add('on'); });
      film.addEventListener('timeupdate', () => { if (film.currentTime >= SCENE_SECONDS * CLIPS[at][1]) play(at + 1); });
      film.addEventListener('ended', () => play(at + 1));
      film.addEventListener('error', () => { photos(); setTimeout(() => film.isConnected && play(at + 1), 1500); });
      document.addEventListener('visibilitychange', () => { if (!film.isConnected) return; document.hidden ? film.pause() : film.play().catch(() => {}); });
      cover.prepend(film); play(0);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true}); else start();
}
