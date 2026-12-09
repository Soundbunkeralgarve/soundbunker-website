// TicketBunker's own adverts for organisers, shown between listings. The wording and
// pictures are the website's own (ticketbunker-site/house-ads.js), so app and site match.
import {HOUSE_ADS} from './site.js';
import {siteUrl} from './config.js';

export const houseAd = n => HOUSE_ADS[((n % HOUSE_ADS.length) + HOUSE_ADS.length) % HOUSE_ADS.length];
export const houseAdLink = ad => siteUrl(ad.href);
export const houseAdImage = ad => siteUrl(ad.img);

// One advert after the first few listings, then one per `every`: never two together,
// never last, and none on very short lists.
export function withHouseAds(items, {first = 5, every = 9, offset = 0} = {}) {
  if (items.length < 4) return items;
  const out = [];
  let used = 0;
  items.forEach((item, i) => {
    out.push(item);
    const at = i + 1;
    if (at < items.length && (at === first || (at > first && (at - first) % every === 0))) {
      const ad = houseAd(offset + used);
      out.push({key: `house-ad-${used++}-${ad.key}`, houseAd: ad});
    }
  });
  return out;
}
