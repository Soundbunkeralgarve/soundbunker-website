/* Enrich API-rendered product cards without changing licensing or checkout. */
(() => {
  'use strict';
  const grids = [...document.querySelectorAll('#freeGrid, #pluginGrid')];
  if (!grids.length) return;
  function enhance() {
    const copy = window.SB_PLUGIN_COPY || {};
    for (const grid of grids) {
      for (const card of grid.querySelectorAll('.plugin-card[id]')) {
        if (card.dataset.softwareEnhanced) continue;
        card.dataset.softwareEnhanced = 'true';
        const details = copy[card.id];
        if (!details) continue;
        if (details.features?.length) {
          const list = document.createElement('ul');
          list.className = 'software-feature-list';
          list.setAttribute('aria-label', 'Key features');
          for (const feature of details.features) {
            const item = document.createElement('li');
            item.textContent = feature;
            list.append(item);
          }
          card.insertBefore(list, card.querySelector('.plugin-best') || card.querySelector('.plugin-price'));
        }
        if (card.classList.contains('plugin-coming')) {
          const note = document.createElement('p');
          note.className = 'software-release-note';
          note.textContent = 'In development. Not available to purchase or download yet.';
          card.append(note);
          const link = document.createElement('a');
          link.className = 'plugin-download';
          link.href = '/#newsletter';
          link.textContent = 'Get launch updates';
          card.append(link);
        }
      }
    }
    for (const link of document.querySelectorAll('[data-jump-product]')) {
      const target = document.getElementById(link.dataset.jumpProduct);
      if (target?.classList.contains('plugin-card')) link.setAttribute('href', '#' + target.id);
    }
  }
  const observer = new MutationObserver(enhance);
  for (const grid of grids) observer.observe(grid, { childList: true });
  enhance();
})();
