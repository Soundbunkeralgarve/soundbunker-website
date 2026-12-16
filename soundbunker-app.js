(() => {
  'use strict';
  // Enhance only these known site screens. Checkout, invoices, admin and callback
  // pages keep their existing UI and navigation without an app overlay.
  const path = location.pathname.replace(/\/$/, '').replace(/\.html$/, '') || '/';
  const pages = new Set(['/', '/index', '/creative-services', '/one-to-one', '/mixing-mastering', '/production', '/plugins', '/retreats', '/record-label', '/blog', '/shop', '/client', '/community', '/redeem', '/terms', '/privacy', '/recon-privacy', '/connect', '/digital-services', '/digital-demos', '/hub', '/pro-audio', '/partners', '/weddings-events']);
  if (!pages.has(path) || document.querySelector('.sb-app-nav')) return;

  const labels = {
    en: ['Home', 'Services', 'Shop', 'Book', 'Account'],
    pt: ['Início', 'Serviços', 'Loja', 'Reservar', 'Conta'],
    fr: ['Accueil', 'Services', 'Boutique', 'Réserver', 'Compte'],
    de: ['Start', 'Services', 'Shop', 'Buchen', 'Konto']
  };
  const symbols = [
    '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    '<path d="M5 8h14l1.5 13h-17L5 8z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>',
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18m-11 5 2 2 4-4"/>',
    '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>'
  ];
  // Keep the five destinations and labels consistent; booking stays relevant to the current service.
  const booking = {
    '/mixing-mastering': '#book',
    '/production': '#booking',
    '/one-to-one': '#book-session',
    '/creative-services': '#enquire',
    '/connect': '/creative-services?service=connect#enquire',
    '/digital-services': '/creative-services?service=digital#enquire',
    '/digital-demos': '/creative-services?service=digital#enquire',
    '/hub': '/creative-services#enquire',
    '/pro-audio': '/creative-services?service=pro-audio#enquire',
    '/weddings-events': '#event-enquiry',
    '/retreats': '#join'
  };
  const services = new Set(['/creative-services','/mixing-mastering','/production','/one-to-one','/connect','/digital-services','/digital-demos','/plugins','/retreats','/record-label','/shop','/hub','/pro-audio','/partners','/weddings-events']);
  const links = ['/', '/creative-services', '/pro-audio.html', booking[path] || '/#book', '/client'];
  const nav = document.createElement('nav');
  nav.className = 'sb-app-nav sb-app-nav-five';
  nav.style.gridTemplateColumns='repeat(5,minmax(0,1fr))';
  nav.setAttribute('aria-label', 'SoundBunker quick navigation');
  links.forEach((href, index) => {
    const link = document.createElement('a');
    link.href = href;
    link.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${symbols[index]}</svg><span></span>`;
    nav.append(link);
  });
  document.body.append(nav);
  document.body.classList.add('sb-app-enabled');
  function refresh() {
    const language = document.documentElement.lang.slice(0, 2);
    const text = labels[language] || labels.en;
    let active = path === '/client' || path === '/community' || path === '/redeem' ? 4 : ['/pro-audio','/shop'].includes(path) ? 2 : services.has(path) ? 1 : (path === '/' || path === '/index') ? 0 : -1;
    if ((path === '/' || path === '/index') && location.hash === '#book') active = 3;
    if (booking[path]?.startsWith('#') && location.hash === booking[path]) active = 3;
    [...nav.children].forEach((link, index) => {
      link.querySelector('span').textContent = text[index];
      if (index === active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }
  refresh();
  window.addEventListener('hashchange', refresh);
  new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  function editing() {
    const field = document.activeElement;
    const isTextInput = field?.matches('textarea, select, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=hidden])');
    document.body.classList.toggle('sb-app-editing', Boolean(isTextInput));
  }
  document.addEventListener('focusin', editing);
  document.addEventListener('focusout', () => setTimeout(editing, 0));

  // No custom prompt is shown unless the browser offers installation, or the
  // visitor explicitly opens the supported iPhone/iPad Home Screen instructions.
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const authQuery = /(?:^|[?&#])(?:access_token|refresh_token|code|token|token_hash)=/.test(location.search + location.hash);
  let installEvent;
  let installCard;
  function offerInstall() {
    if (standalone || authQuery || installCard || !['/', '/index'].includes(path)) return;
    installCard = document.createElement('section');
    installCard.className = 'sb-app-install wrap';
    installCard.setAttribute('aria-label', 'SoundBunker on your Home Screen');
    const title = document.createElement('h2');
    title.textContent = 'Keep SoundBunker close.';
    const copy = document.createElement('p');
    copy.textContent = 'Add SoundBunker to your Home Screen for quick access to services, bookings and your client area.';
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'button button-outline';
    action.textContent = installEvent ? 'Add to Home Screen' : 'How to add to Home Screen';
    const help = document.createElement('div');
    help.id = 'sb-app-install-help';
    help.hidden = true;
    const instructions = document.createElement('p');
    instructions.textContent = 'In Safari, open the Share menu, choose Add to Home Screen, turn on Open as Web App if shown, then tap Add.';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Close instructions';
    close.className = 'sb-app-help-close';
    help.append(instructions, close);
    action.setAttribute('aria-controls', help.id);
    action.setAttribute('aria-expanded', 'false');
    action.addEventListener('click', async () => {
      if (installEvent) {
        const prompt = installEvent;
        installEvent = undefined;
        action.disabled = true;
        try {
          await prompt.prompt();
          await prompt.userChoice;
        } catch { /* The browser can withdraw installation eligibility. */ }
        installCard.remove();
        installCard = undefined;
      } else if (ios) {
        help.hidden = false;
        action.setAttribute('aria-expanded', 'true');
        close.focus();
      }
    });
    close.addEventListener('click', () => {
      help.hidden = true;
      action.setAttribute('aria-expanded', 'false');
      action.focus();
    });
    installCard.append(title, copy, action, help);
    const footer = document.querySelector('body > footer');
    if (footer) footer.before(installCard);
    else document.body.insertBefore(installCard, nav);
  }
  if (ios && !standalone) offerInstall();
  window.addEventListener('beforeinstallprompt', event => {
    if (standalone || authQuery) return;
    event.preventDefault();
    installEvent = event;
    offerInstall();
  });
  window.addEventListener('appinstalled', () => {
    installEvent = undefined;
    installCard?.remove();
    installCard = undefined;
  });
  // The worker never caches real pages, account content, requests or payments.
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    const register = () => navigator.serviceWorker.register('/soundbunker-sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {});
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }
})();
