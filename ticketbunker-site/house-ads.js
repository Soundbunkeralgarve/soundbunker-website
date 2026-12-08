// TicketBunker's own adverts for organisers, shown in the flow of listings and offers.
// They are our own cards: never placed inside a partner's card and never in place of a listing.
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

export const HOUSE_ADS = [
  {key: 'tickets', img: '/assets/crowd.jpg', tag: 'Host your event', title: 'Sell your own tickets.', text: 'One fee per event, from €29. No commission, and no booking fee added for your crowd.', cta: 'Host your event', href: '/for-organisers'},
  {key: 'merch', img: '/assets/merch/event-fans.webp', tag: 'Event merch · coming soon', title: 'Your crowd. Your logo.', text: 'Your own event T-shirts and hoodies, printed to order. No stock to buy, no packing.', cta: 'See event merch', href: '/for-organisers#event-merch'},
  {key: 'door', img: '/assets/adverts/scanner-pov-v2.webp', tag: 'Run the door', title: 'Phone out. Scan. Welcome in.', text: 'QR ticket scanning from a phone, guest lists and clear entry checks for your crew.', cta: 'See the door tools', href: '/for-organisers#scanner-and-hub'},
  {key: 'featured', img: '/assets/festival.webp', tag: 'Your event here', title: 'Get featured.', text: 'Put your event in the spotlight and at the front of our listings.', cta: 'Featured placement', href: '/featured'}
];

const pick = n => HOUSE_ADS[((n % HOUSE_ADS.length) + HOUSE_ADS.length) % HOUSE_ADS.length];

// A card the same size as a listing, for grids.
export function houseCard(n = 0) {
  const a = pick(n);
  return `<article class="listing-card house-ad" data-house-ad="${a.key}"><a class="house-card" href="${a.href}"><span class="house-media"><img src="${a.img}" alt="" loading="lazy"><span class="house-by">TicketBunker · for organisers</span></span><span class="house-body"><span class="house-tag">${esc(a.tag)}</span><strong>${esc(a.title)}</strong><span class="house-text">${esc(a.text)}</span><span class="house-cta">${esc(a.cta)} →</span></span></a></article>`;
}

// A wide strip, for the gaps between rails or groups of offers.
export function houseBanner(n = 0) {
  const a = pick(n);
  return `<aside class="house-banner" data-house-ad="${a.key}" aria-label="TicketBunker for organisers"><img src="${a.img}" alt="" loading="lazy"><span class="house-banner-shade"></span><div class="house-banner-copy"><span class="house-by">TicketBunker · for organisers</span><span class="house-tag">${esc(a.tag)}</span><h2>${esc(a.title)}</h2><p>${esc(a.text)}</p><a class="house-banner-cta" href="${a.href}">${esc(a.cta)} →</a></div></aside>`;
}

// One of our cards after the first few listings, then one per `every` listings: never two together.
export function withHouseCards(cards, {first = 5, every = 9, offset = 0} = {}) {
  if (cards.length < 4) return cards;
  const out = [];
  let used = 0;
  cards.forEach((c, i) => {
    out.push(c);
    const at = i + 1;
    if (at < cards.length && (at === first || (at > first && (at - first) % every === 0))) out.push(houseCard(offset + used++));
  });
  return out;
}
