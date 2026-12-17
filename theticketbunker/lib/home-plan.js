// The app's home, matched to the website: the visitor's own place first (events, hotels, flights,
// food and transfers for it, one tap each), then other cities to plan a trip to, then our own
// event-merch advert. The travel pages open the website's own on-site searches for that place in
// the in-app browser, so the visitor compares there and only leaves for the provider to pay.
import {SITE} from './config.js';
import {CITY_PAGES} from './site.js';

export const PLACE_KEY = 'tb-my-place';
export const HERO_CLIPS = Object.freeze([['festival', 0.5], ['club', 0.5], ['live', 1], ['boat', 1], ['family', 1], ['travel', 1]]
  .map(([name, rate]) => ({uri: `${SITE}/assets/hero/${name}-m.mp4`, rate})));
export const SCENE_SECONDS = 6;
export const ELSEWHERE = Object.freeze(['london', 'dublin', 'barcelona', 'amsterdam', 'manchester', 'lisbon', 'paris', 'edinburgh', 'berlin', 'ibiza', 'rome', 'prague', 'algarve']);
export const MERCH_ADVERT = Object.freeze({tag: 'Event merch · coming soon', title: 'Your crowd. Your logo.',
  text: 'Your own event T-shirts and hoodies, printed to order. No stock to buy, no packing.', cta: 'See event merch',
  url: SITE + '/for-organisers#event-merch', image: SITE + '/assets/merch/event-fans.webp'});

const cityParams = row => new URLSearchParams({city: row.query || row.name, country: row.country || ''});

// One tap each for the visitor's place. `row` is a cityRow ({slug, name, country, ...}).
export function placeLinks(row) {
  if (!row?.slug) return [];
  const q = cityParams(row);
  return [
    {key: 'events', label: 'Events', note: `What's on in ${row.name}`, city: row},
    {key: 'hotels', label: 'Hotels', note: `Places to stay in ${row.name}`, url: `${SITE}/hotels?${q}`},
    {key: 'flights', label: 'Flights', note: `From ${row.name}`, url: `${SITE}/flights?${new URLSearchParams({from: row.query || row.name})}#flights`},
    {key: 'food', label: 'Food', note: `Eat in ${row.name}`, url: `${SITE}/restaurants?${q}`},
    {key: 'transfers', label: 'Taxis & transfers', note: 'Airport runs, limos and more', url: `${SITE}/vip-transfers?${q}`}
  ];
}

// Other cities to plan a trip to, without the one the visitor is in. Photos come from the site.
export function elsewhere(here = '', shown = 10) {
  return ELSEWHERE.filter(s => s !== here).map(s => CITY_PAGES.find(([slug]) => slug === s)).filter(Boolean).slice(0, shown)
    .map(([slug, name, country, query, pitch]) => ({slug, name, country, query, pitch, image: `${SITE}/assets/city-photos/pdf/${slug}.jpg`}));
}

// TicketBunker's own tickets first, everything else after, each group keeping its order.
export const ownFirst = list => [...list.filter(i => i?.source === 'ticketbunker'), ...list.filter(i => i?.source !== 'ticketbunker')];
