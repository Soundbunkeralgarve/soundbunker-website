import {readFile} from 'node:fs/promises';
import {getPartnerListing} from './partner-feed.js';
import {sharePanel, eventLink} from '../event-share.js';
import {GUIDE_LINKS} from '../travel-directory.js';
import {withClickRef} from '../trip-partners.js';
const SITE = 'https://theticketbunker.com';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function partnerPage(shell, item) {
  const e = {...item, listingId: item.id, external: true}, url = eventLink(e);
  const title = item.title + ' | TicketBunker', location = [item.venue, item.city].filter(Boolean).join(', ');
  const description = [item.title, location, item.description, `Check current tickets with ${item.seller}. Their prices, fees and booking terms apply.`].filter(Boolean).join('. ');
  const image = /^https:\/\//.test(item.image || '') ? item.image : SITE + '/assets/crowd.jpg';
  let when = 'Choose your date on the booking page';
  try { if (item.startsAt) when = new Intl.DateTimeFormat('en-GB', {dateStyle:'full', timeStyle:'short', timeZone:item.timezone || 'Europe/London'}).format(new Date(item.startsAt)); } catch {}
  const query = '?' + new URLSearchParams({city:item.city || '', country:item.countryCode || ''});
  // Hotels open around the venue itself when the listing gives its position.
  const nearVenue = Number.isFinite(item.lat) && Number.isFinite(item.lng) ? '?' + new URLSearchParams({lat:String(item.lat), lng:String(item.lng), near:item.venue || item.city || '', city:item.city || '', country:item.countryCode || ''}) : '';
  // The seller's own "from" price, with when we last read it. The seller sets the final price.
  const price = Number.isInteger(item.priceCents) ? (item.priceCents === 0 ? 'Free' : new Intl.NumberFormat('en-GB', {style:'currency', currency:String(item.currency || 'gbp').toUpperCase()}).format(item.priceCents / 100)) : '';
  let checked = '';
  try {
    if (/^\d{4}-\d{2}-\d{2}$/.test(item.checkedAt || '')) checked = new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'}).format(new Date(item.checkedAt + 'T00:00:00Z'));
    else if (item.checkedAt && Number.isFinite(Date.parse(item.checkedAt))) checked = new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit', timeZone:'Europe/London', timeZoneName:'short'}).format(new Date(item.checkedAt));
  } catch {}
  const priceBlock = price ? `<p class="partner-event-price">${item.priceCents === 0 ? '' : '<small>From</small> '}<strong>${esc(price)}</strong><span>Price in ${esc(item.seller)}’s listing${checked ? ', checked ' + esc(checked) : ''}. ${esc(item.seller)} confirms the final price and any fees before you pay.</span></p>` : `<p class="partner-event-price"><span>${esc(item.seller)} shows the current price and any fees before you pay.</span></p>`;
  const style = '<style>.partner-event-price{margin:18px 0 6px}.partner-event-price small{font-weight:700;text-transform:uppercase;letter-spacing:.08em;font-size:.8rem}.partner-event-price strong{font:800 2.4rem/1 "Barlow Condensed",Arial,sans-serif;margin-right:10px}.partner-event-price span{display:block;margin-top:6px;font-size:.92rem;opacity:.8}.partner-book{display:inline-block;font-size:1.05rem}.partner-coupon{display:block;margin-top:10px;font-weight:700;color:#ff4f9a}</style>';
  const ld = {'@context':'https://schema.org','@graph':[
    {'@type':'WebPage',url,name:item.title,description},
    {'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'TicketBunker',item:SITE+'/'},{'@type':'ListItem',position:2,name:item.title,item:url}]}
  ]};
  const header = shell.match(/<header\b[\s\S]*?<\/header>/)?.[0] || '';
  const footer = shell.match(/<footer\b[\s\S]*?<\/footer>/)?.[0] || '';
  const head = shell.match(/<head>([\s\S]*?)<\/head>/)?.[1] || '';
  const cleaned = head.replace(/<title>[\s\S]*?<\/title>/g,'').replace(/<meta (?:name="(?:description|twitter:[^"]+)"|property="og:[^"]+") content="[^"]*"\s*\/?>/g,'').replace(/<link rel="canonical"[^>]*>/g,'').replace(/<script\b[\s\S]*?<\/script>/g,'').replace(/<link rel="preload"[^>]*>/g,'');
  return `<!doctype html><html lang="en"><head>${cleaned}<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${esc(url)}"><meta property="og:type" content="website"><meta property="og:site_name" content="The TicketBunker"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(image)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${esc(image)}"><script type="module" src="/public-navigation.js?v=20261130-launch"></script><script type="module" src="/partner-page.js?v=20261208-details"></script>${style}<script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script></head><body class="shop-home guide-page"><a class="skip-link" href="#main">Skip to event details</a>${header}<main id="main" class="partner-event"><section class="guide-section"><div class="wrap partner-event-layout"><div><p><a href="/">Events &amp; activities</a> / ${esc(item.city || 'Partner listing')}</p><span class="label">Tickets via ${esc(item.seller)}</span><h1>${esc(item.title)}</h1><p class="partner-event-date">${esc(when)}</p>${item.description ? `<p>${esc(item.description)}</p>` : ''}${location ? `<p>${esc(location)}</p>` : ''}<img class="partner-event-poster" src="${esc(image)}" alt="${esc(item.title)} event artwork" width="800" height="600">${priceBlock}<p><a class="btn btn-black partner-book" data-seller="${esc(item.seller)}" data-country="${esc(item.countryCode || '')}" href="${esc(withClickRef(item.url,'event-share','book'))}" target="_blank" rel="sponsored noopener noreferrer">Book on ${esc(item.seller)} ↗</a></p><p class="guide-terms">You book and pay on ${esc(item.seller)}. They issue your tickets and handle booking support and refunds under their terms. Check the current date, venue, availability, price and all fees there before paying. TicketBunker may earn commission.</p></div><aside>${sharePanel(e)}</aside></div></section><section class="guide-section"><div class="wrap"><h2>Make a trip of it.</h2><nav class="guide-related" aria-label="Plan the rest of your trip">${GUIDE_LINKS.map(([href,label,blurb])=>`<a href="${esc(href+(href==='/hotels'&&nearVenue?nearVenue:query))}"><b>${esc(label)}</b><span>${esc(blurb)}</span></a>`).join('')}</nav></div></section></main>${footer}<script type="application/json" id="listing-data">${JSON.stringify(e).replace(/</g,'\\u003c')}</script></body></html>`;
}
// Partner listings end, sell out or drop out of the feed while search engines and older
// pages still link to them. Show the site's own page with ways to carry on, not a bare 404.
export function unavailablePage(shell) {
  const header = shell.match(/<header\b[\s\S]*?<\/header>/)?.[0] || '';
  const footer = shell.match(/<footer\b[\s\S]*?<\/footer>/)?.[0] || '';
  const head = (shell.match(/<head>([\s\S]*?)<\/head>/)?.[1] || '').replace(/<title>[\s\S]*?<\/title>/g,'').replace(/<meta (?:name="(?:description|twitter:[^"]+)"|property="og:[^"]+") content="[^"]*"\s*\/?>/g,'').replace(/<link rel="canonical"[^>]*>/g,'').replace(/<script\b[\s\S]*?<\/script>/g,'').replace(/<link rel="preload"[^>]*>/g,'');
  return `<!doctype html><html lang="en"><head>${head}<title>Event no longer available | TicketBunker</title><meta name="robots" content="noindex"><script type="module" src="/public-navigation.js?v=20261130-launch"></script></head><body class="shop-home guide-page">${header}<main id="main" class="partner-event"><section class="guide-section"><div class="wrap"><span class="label">Listing ended</span><h1>This event is no longer on sale.</h1><p>It may have finished, sold out or been taken down by the seller. There is plenty more on.</p><p><a class="btn btn-black" href="/">Find events &amp; days out</a> <a class="btn" href="/#all-places">Browse by city</a></p></div></section><section class="guide-section"><div class="wrap"><h2>Plan something else.</h2><nav class="guide-related" aria-label="Other ways to plan">${GUIDE_LINKS.map(([href,label,blurb])=>`<a href="${esc(href)}"><b>${esc(label)}</b><span>${esc(blurb)}</span></a>`).join('')}</nav></div></section></main>${footer}</body></html>`;
}
export default async function handler(req, res) {
  res.setHeader('Content-Type','text/html; charset=utf-8');
  if (!['GET','HEAD'].includes(req.method)) { res.setHeader('Allow','GET, HEAD'); return res.status(405).end(); }
  const item = await getPartnerListing(String(req.query?.id || ''),req.query);
  const shell = await readFile(new URL('../index.html',import.meta.url),'utf8');
  if (!item) {
    res.setHeader('X-Robots-Tag','noindex');
    res.setHeader('Cache-Control','public, s-maxage=300');
    return res.status(404).send(req.method === 'HEAD' ? '' : unavailablePage(shell));
  }
  res.setHeader('Cache-Control','public, s-maxage=300, stale-while-revalidate=600');
  return res.status(200).send(req.method === 'HEAD' ? '' : partnerPage(shell,item));
}
