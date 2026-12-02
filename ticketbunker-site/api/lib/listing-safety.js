// Partner feeds are open to anyone who lists an event, so spam and adult adverts get in
// (Skiddle carried "escort" adverts with phone numbers in the title). We cannot alter a
// partner's listing text under its feed terms, so anything that fails these checks is
// dropped from the site entirely: never shown, searched, linked or put in a sitemap.
// Swearing in an event name is allowed; sexual services and adult content are not.
const ADULT = /\b(?:escorts?|call ?girls?|erotic\w*|fetish\w*|kink\w*|bdsm|striptease|strip ?clubs?|strippers?|lap ?danc\w*|onlyfans|brothel\w*|porn\w*|xxx|sex ?(?:work\w*|services?|party|parties|shows?)|hook ?ups?|nude|naked|massage girls?|happy ending)\b/i;
// Phone numbers or long digit runs in a title are a spam advert, not an event name.
const PHONE = /(?:\+?\d[ -]?){10,}/;

export function unsafeReason(item = {}) {
  const title = String(item.title || ''), text = [title, item.venue, item.organiser, item.seller].map(v => String(v || '')).join(' ');
  if (ADULT.test(text)) return 'adult';
  if (PHONE.test(title)) return 'phone-number';
  return '';
}
export const safeListing = item => !unsafeReason(item);
