/* The service catalogue remains a set of ordinary links without JavaScript. */
(() => {
  'use strict';
  const root = document.querySelector('.service-paths');
  const nav = root?.querySelector('.sp-jumps');
  if (!root || !nav) return;

  const entries = [...nav.querySelectorAll('a[href^="#"]')].map(tab => {
    let id;
    try { id = decodeURIComponent(tab.getAttribute('href').slice(1)); } catch { return null; }
    const panel = document.getElementById(id);
    return panel && root.contains(panel) && panel.classList.contains('sp-group') ? { tab, panel } : null;
  });
  // Incomplete or changed markup keeps the original fully visible catalogue.
  if (entries.length < 2 || entries.some(entry => !entry)) return;

  let selected = -1;
  function select(index, { focus = false, updateHash = false } = {}) {
    selected = index;
    entries.forEach(({ tab, panel }, position) => {
      const active = position === index;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panel.hidden = !active;
    });
    const { tab, panel } = entries[index];
    if (focus) tab.focus();
    if (updateHash) {
      // Do not jump the page or add a Back-button entry for each tab choice.
      try { window.history.replaceState(window.history.state, '', '#' + encodeURIComponent(panel.id)); } catch { /* Tab use still works when history is unavailable. */ }
    }
  }
  function fromHash(scroll = false) {
    let id;
    try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    const index = id === 'pricing' ? 0 : entries.findIndex(({ panel }) => panel === target || panel.contains(target));
    if (index < 0) return;
    const changed = selected !== index;
    select(index);
    // Native fragment navigation cannot scroll to a panel that was hidden.
    if (scroll && changed) target?.scrollIntoView?.({ block: 'start' });
  }

  nav.setAttribute('role', 'tablist');
  nav.setAttribute('aria-orientation', 'horizontal');
  entries.forEach(({ tab, panel }, index) => {
    if (!tab.id) tab.id = 'service-tab-' + panel.id;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    tab.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      select(index, { updateHash: true });
    });
    tab.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const next = event.key === 'ArrowRight' ? (index + 1) % entries.length
        : event.key === 'ArrowLeft' ? (index + entries.length - 1) % entries.length
        : event.key === 'Home' ? 0 : event.key === 'End' ? entries.length - 1
        : event.key === ' ' || event.key === 'Spacebar' ? index : -1;
      if (next < 0) return;
      event.preventDefault();
      select(next, { focus: true, updateHash: true });
    });
  });
  select(0);
  fromHash();
  root.classList.add('service-tabs-ready');
  window.addEventListener('hashchange', () => fromHash(true));
})();
