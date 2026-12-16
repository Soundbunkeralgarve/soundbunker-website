(() => {
  'use strict';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const videos = [];

  function prepareVideo(video, withControl = false) {
    if (!video) return;
    let userPaused = false;
    let visible = true;
    let userRequested = false;
    const frame = video.parentElement;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.loop = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.removeAttribute('autoplay');
    let button;
    if (withControl) {
      button = document.createElement('button');
      button.type = 'button';
      button.className = 'hero-video-control';
      button.textContent = 'Play video';
      button.setAttribute('aria-label', 'Play background video');
      button.setAttribute('aria-pressed', 'false');
      const host = video.closest('.hero')?.querySelector('.hero-content');
      if (host) host.append(button);
    }
    function updateControl() {
      if (!button) return;
      const playing = !video.paused && !video.ended;
      button.textContent = playing ? 'Pause video' : 'Play video';
      button.setAttribute('aria-label', playing ? 'Pause background video' : 'Play background video');
      button.setAttribute('aria-pressed', String(playing));
    }
    function attachSource() {
      if (video.getAttribute('src') || video.querySelector('source')) return true;
      if (!video.dataset.videoSrc) return false;
      const source = document.createElement('source');
      source.src = (video.dataset.videoSrcMobile && window.matchMedia('(max-width: 760px)').matches) ? video.dataset.videoSrcMobile : video.dataset.videoSrc;
      source.type = 'video/mp4';
      video.append(source);
      video.load();
      return true;
    }
    function play(automatic = false) {
      if (automatic && (userPaused || document.hidden || !visible || reducedMotion.matches || connection?.saveData === true)) return;
      if (!attachSource()) return;
      Promise.resolve(video.play()).catch(() => {
        // Low-power mode or browser policy may block autoplay. Keep the poster
        // and the real Play control available; never force playback.
        updateControl();
      });
    }
    function pauseForPreference() {
      if (reducedMotion.matches || connection?.saveData === true) {
        userRequested = false;
        video.pause();
      } else play(true);
    }
    video.addEventListener('playing', () => {
      frame.classList.add('media-video-ready');
      updateControl();
    });
    video.addEventListener('pause', updateControl);
    video.addEventListener('ended', updateControl);
    video.addEventListener('error', () => {
      frame.classList.remove('media-video-ready');
      updateControl();
    });
    button?.addEventListener('click', () => {
      if (video.paused) {
        userPaused = false;
        userRequested = true;
        play();
      } else {
        userPaused = true;
        userRequested = false;
        video.pause();
      }
    });
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        visible = entries.some(entry => entry.isIntersecting);
        if (!visible) video.pause();
        else if (userRequested && !userPaused && !document.hidden) play();
        else play(true);
      }, { rootMargin: '80px 0px' });
      observer.observe(video);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) video.pause();
      else if (userRequested && visible && !userPaused) play();
      else play(true);
    });
    if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', pauseForPreference);
    else reducedMotion.addListener?.(pauseForPreference);
    connection?.addEventListener?.('change', pauseForPreference);
    videos.push(() => play(true));
  }

  // Phones and desktops share video behavior. The still image is painted first
  // and stays underneath until a genuine playing event arrives.
  prepareVideo(document.querySelector('.hero-media video'), true);
  prepareVideo(document.querySelector('.party-video-frame video'));
  function startAfterPaint() {
    if ('requestAnimationFrame' in window) requestAnimationFrame(() => videos.forEach(start => start()));
    else videos.forEach(start => start());
  }
  if (document.readyState === 'complete') startAfterPaint();
  else window.addEventListener('load', startAfterPaint, { once: true });
})();
