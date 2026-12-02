// Partner feeds are open to anyone who lists an event, so spam and adult adverts get in
// (Skiddle carried "escort" adverts with phone numbers in the title). We cannot alter a
// partner's listing text under its feed terms, so anything that fails these checks is
// dropped from the site entirely: never shown, searched, linked or put in a sitemap.
// Swearing in an event name is allowed; sexual services and adult content are not. The same
// check runs on organisers' own events, partner deals and food deals, not just event feeds.
import {CITY_PAGES} from '../../city-places.js';
const ADULT = /\b(?:escorts?|call ?girls?|erotic\w*|erotique\w*|erotik\w*|sexo|fetish\w*|kink\w*|bdsm|striptease|strip ?clubs?|strippers?|lap ?danc\w*|onlyfans|brothel\w*|porn\w*|xxx|sex ?(?:work\w*|services?|party|parties|shows?)|hook ?ups?|nude|naked|massage girls?|happy ending)\b/i;
// Phone numbers or long digit runs in a title are a spam advert, not an event name.
const PHONE = /(?:\+?\d[ -]?){10,}/;

const plain = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i;
const COVERED = new Set(CITY_PAGES.flatMap(([slug, name, , query]) => [slug, name, query].map(v => plain(v).toLowerCase().trim())));
// Skiddle's feed is open to anyone and tags every listing GB or ES, wherever it really is
// (the escort spam was "in Lahore"). A Skiddle listing must have a UK postcode, be one of the
// Spanish resort listings, or be in a town the site covers.
export function inCoveredPlace(item = {}) {
  if (item.provider !== 'skiddle') return true;
  if (UK_POSTCODE.test(String(item.postcode || '').trim()) || item.countryCode === 'ES') return true;
  return COVERED.has(plain(item.city).toLowerCase().trim());
}

export function unsafeReason(item = {}) {
  // Accents are stripped first so other languages match too (Erótico, Érotique, Sexo).
  const title = plain(item.title), text = [title, item.venue, item.organiser, item.seller, item.advertiser, String(item.description || '').slice(0, 2000)].map(plain).join(' ');
  if (ADULT.test(text)) return 'adult';
  if (PHONE.test(title)) return 'phone-number';
  if (!inCoveredPlace(item)) return 'outside-area';
  return '';
}
export const safeListing = item => !unsafeReason(item);
