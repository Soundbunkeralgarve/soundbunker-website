import {savedPlace} from './saved-place.js?v=20261208';
// Flight search: pick cities, dates and passengers here, then Aviasales opens on live
// fares with the search filled in. The marker is our Travelpayouts account ID (public,
// not a secret); it is how Aviasales credits bookings to TicketBunker.
export const AVIASALES_MARKER = '811245';

// [city, IATA city/airport code, country]. City codes cover every airport in that city.
export const FLIGHT_CITIES = Object.freeze([
  ['London', 'LON', 'GB'], ['Manchester', 'MAN', 'GB'], ['Liverpool', 'LPL', 'GB'], ['Birmingham', 'BHX', 'GB'],
  ['Bristol', 'BRS', 'GB'], ['Leeds Bradford', 'LBA', 'GB'], ['Newcastle', 'NCL', 'GB'], ['East Midlands', 'EMA', 'GB'],
  ['Edinburgh', 'EDI', 'GB'], ['Glasgow', 'GLA', 'GB'], ['Belfast', 'BFS', 'GB'], ['Dublin', 'DUB', 'IE'], ['Cork', 'ORK', 'IE'],
  ['Faro (Algarve)', 'FAO', 'PT'], ['Lisbon', 'LIS', 'PT'], ['Porto', 'OPO', 'PT'], ['Madeira (Funchal)', 'FNC', 'PT'],
  ['Barcelona', 'BCN', 'ES'], ['Madrid', 'MAD', 'ES'], ['Malaga', 'AGP', 'ES'], ['Alicante', 'ALC', 'ES'], ['Seville', 'SVQ', 'ES'],
  ['Valencia', 'VLC', 'ES'], ['Ibiza', 'IBZ', 'ES'], ['Palma (Mallorca)', 'PMI', 'ES'], ['Tenerife', 'TCI', 'ES'],
  ['Gran Canaria', 'LPA', 'ES'], ['Lanzarote', 'ACE', 'ES'], ['Paris', 'PAR', 'FR'], ['Nice', 'NCE', 'FR'],
  ['Amsterdam', 'AMS', 'NL'], ['Brussels', 'BRU', 'BE'], ['Berlin', 'BER', 'DE'], ['Munich', 'MUC', 'DE'], ['Hamburg', 'HAM', 'DE'],
  ['Frankfurt', 'FRA', 'DE'], ['Prague', 'PRG', 'CZ'], ['Budapest', 'BUD', 'HU'], ['Vienna', 'VIE', 'AT'], ['Krakow', 'KRK', 'PL'],
  ['Warsaw', 'WAW', 'PL'], ['Rome', 'ROM', 'IT'], ['Milan', 'MIL', 'IT'], ['Venice', 'VCE', 'IT'], ['Naples', 'NAP', 'IT'],
  ['Athens', 'ATH', 'GR'], ['Copenhagen', 'CPH', 'DK'], ['Stockholm', 'STO', 'SE'], ['Oslo', 'OSL', 'NO'], ['Reykjavik', 'REK', 'IS'],
  ['Zurich', 'ZRH', 'CH'], ['Geneva', 'GVA', 'CH'], ['Istanbul', 'IST', 'TR'], ['Dubai', 'DXB', 'AE'], ['Abu Dhabi', 'AUH', 'AE'], ['Doha', 'DOH', 'QA'],
  ['New York', 'NYC', 'US'], ['Boston', 'BOS', 'US'], ['Washington Dulles', 'IAD', 'US'], ['Chicago', 'CHI', 'US'], ['Miami', 'MIA', 'US'],
  ['Orlando', 'ORL', 'US'], ['Atlanta', 'ATL', 'US'], ['Dallas Fort Worth', 'DFW', 'US'], ['Houston', 'HOU', 'US'], ['Denver', 'DEN', 'US'],
  ['Los Angeles', 'LAX', 'US'], ['San Francisco', 'SFO', 'US'], ['Las Vegas', 'LAS', 'US'], ['Seattle', 'SEA', 'US'], ['Honolulu', 'HNL', 'US'],
  ['Toronto', 'YTO', 'CA'], ['Vancouver', 'YVR', 'CA'], ['Montreal', 'YMQ', 'CA'], ['Calgary', 'YYC', 'CA'],
  ['Mexico City', 'MEX', 'MX'], ['Cancun', 'CUN', 'MX'], ['San Jose (Costa Rica)', 'SJO', 'CR'], ['Panama City', 'PTY', 'PA'],
  ['Bogota', 'BOG', 'CO'], ['Lima', 'LIM', 'PE'], ['Sao Paulo', 'SAO', 'BR'], ['Rio de Janeiro', 'RIO', 'BR'], ['Buenos Aires', 'BUE', 'AR'], ['Santiago', 'SCL', 'CL'],
  ['Marrakech', 'RAK', 'MA'], ['Casablanca', 'CMN', 'MA'], ['Cairo', 'CAI', 'EG'], ['Cape Town', 'CPT', 'ZA'], ['Johannesburg', 'JNB', 'ZA'],
  ['Nairobi', 'NBO', 'KE'], ['Lagos', 'LOS', 'NG'], ['Accra', 'ACC', 'GH'], ['Mauritius', 'MRU', 'MU'],
  ['Delhi', 'DEL', 'IN'], ['Mumbai', 'BOM', 'IN'], ['Bengaluru', 'BLR', 'IN'], ['Colombo', 'CMB', 'LK'], ['Male (Maldives)', 'MLE', 'MV'],
  ['Bangkok', 'BKK', 'TH'], ['Phuket', 'HKT', 'TH'], ['Singapore', 'SIN', 'SG'], ['Kuala Lumpur', 'KUL', 'MY'], ['Bali (Denpasar)', 'DPS', 'ID'],
  ['Jakarta', 'JKT', 'ID'], ['Hanoi', 'HAN', 'VN'], ['Ho Chi Minh City', 'SGN', 'VN'], ['Manila', 'MNL', 'PH'],
  ['Hong Kong', 'HKG', 'HK'], ['Taipei', 'TPE', 'TW'], ['Beijing', 'BJS', 'CN'], ['Shanghai', 'SHA', 'CN'], ['Seoul', 'SEL', 'KR'],
  ['Tokyo', 'TYO', 'JP'], ['Osaka', 'OSA', 'JP'], ['Sydney', 'SYD', 'AU'], ['Melbourne', 'MEL', 'AU'], ['Brisbane', 'BNE', 'AU'],
  ['Perth', 'PER', 'AU'], ['Auckland', 'AKL', 'NZ'], ['Christchurch', 'CHC', 'NZ']
]);

const plain = v => String(v || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\(.*?\)/g, '').trim();
// "Faro (Algarve)", "faro", "FAO" or "Algarve" all find Faro; an unknown 3-letter code is used as typed.
export function flightPlace(value) {
  const text = String(value || '').trim();
  const code = /\(([A-Z]{3})\)$/i.exec(text)?.[1]?.toUpperCase() || (/^[A-Za-z]{3}$/.test(text) ? text.toUpperCase() : '');
  const found = FLIGHT_CITIES.find(([name, iata]) => iata === code || plain(name) === plain(text) ||
    String(name).toLowerCase().includes('(' + plain(text) + ')'));
  if (found) return {name: found[0], code: found[1]};
  return code ? {name: code, code} : null;
}

const ddmm = iso => iso.slice(8, 10) + iso.slice(5, 7);
const isoDay = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
const laterDay = (iso, days = 1) => new Date(Date.parse(iso + 'T00:00:00Z') + days * 864e5).toISOString().slice(0, 10);
const adultCount = n => Math.min(9, Math.max(1, Number.parseInt(n, 10) || 1));
const flightCurrency = v => ['gbp', 'eur'].includes(String(v || '').toLowerCase()) ? String(v).toLowerCase() : '';
export function initialFlightDates({depart = '', back = ''} = {}, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const friday = laterDay(today, ((5 - now.getUTCDay() + 7) % 7) || 7);
  const out = isoDay(depart) && depart >= today ? depart : friday;
  return {depart: out, back: isoDay(back) && back > out ? back : laterDay(out, 2)};
}
// Short search URLs omit the year, so keep submitted dates within the next 12 months.
export function flightSearchError({from, to, depart, back = '', oneway = false} = {}, now = new Date()) {
  const a = flightPlace(from), b = flightPlace(to), today = now.toISOString().slice(0, 10), latest = laterDay(today, 365);
  if (!a) return {field: 'from', message: 'Choose a suggested departure or enter its three-letter airport code, such as LHR.'};
  if (!b) return {field: 'to', message: 'Choose a suggested destination or enter its three-letter airport code, such as SYD.'};
  if (a.code === b.code) return {field: 'to', message: 'Choose a different destination from your departure.'};
  if (!isoDay(depart) || depart < today || depart > latest) return {field: 'depart', message: 'Choose a departure date within the next 12 months.'};
  if (!oneway && (!isoDay(back) || back <= depart || back > latest)) return {field: 'back', message: 'Choose a return after your departure, within the next 12 months, or select One way.'};
  return null;
}

// Aviasales search path: LIS1112LON13121 = Lisbon 11 Dec → London, back 13 Dec, 1 adult.
export function aviasalesUrl({from, to, depart, back = '', adults = 1, currency = ''} = {}) {
  const a = flightPlace(from), b = flightPlace(to);
  if (!a || !b || a.code === b.code || !isoDay(depart) || (back && (!isoDay(back) || back <= depart))) return '';
  const ret = back ? ddmm(back) : '', cur = flightCurrency(currency);
  return 'https://www.aviasales.com/search/' + a.code + ddmm(depart) + b.code + ret + adultCount(adults) + '?marker=' + AVIASALES_MARKER + (cur ? '&currency=' + cur : '');
}

// Fares on our own page (when the fares API is switched on), each booked on Aviasales.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const when = iso => { try { return new Intl.DateTimeFormat('en-GB', {weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}).format(new Date(iso)); } catch { return ''; } };
const hm = m => m ? Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm' : '';
export function quoteCards(quotes, {adults = 1, currency = ''} = {}) {
  const passengers = adultCount(adults);
  return quotes.map((q, n) => `<article class="fare${n === 0 ? ' best' : ''}">
    <img class="fare-logo" src="https://pics.avs.io/120/40/${esc(q.airline)}.png" alt="" width="120" height="40" loading="lazy" onerror="this.remove()">
    <div class="fare-info"><b>${esc(q.airlineName)}</b><span>${esc(q.from)} → ${esc(q.to)} · ${esc(when(q.departAt))}</span>
      <small>${q.stops === 0 ? 'Direct' : q.stops + ' stop' + (q.stops > 1 ? 's' : '')}${q.minutes ? ' · ' + hm(q.minutes) : ''}${q.returnAt ? ' · back ' + esc(when(q.returnAt)) + (q.returnStops === 0 ? ' direct' : '') : ' · one way'}</small></div>
    <div class="fare-price">${n === 0 ? '<i>Cheapest shown</i>' : ''}<b>${esc(new Intl.NumberFormat('en-GB', {style: 'currency', currency: q.currency.toUpperCase(), maximumFractionDigits: 0}).format(q.price))}</b><small>Recently found for 1 adult</small>
      <a href="${esc(passengers === 1 ? q.url : aviasalesUrl({from: q.from, to: q.to, depart: q.departAt.slice(0, 10), back: q.returnAt?.slice(0, 10) || '', adults: passengers, currency: currency || q.currency}))}" target="_blank" rel="sponsored noopener">${passengers === 1 ? 'Book on Aviasales' : 'Check fares for ' + passengers + ' adults'} ↗</a></div></article>`).join('');
}
// A clear "nothing found" card: says so plainly and gives the next steps.
export function noFares(from, to, url) {
  return `<div class="fares-empty" role="status"><b>No saved fares from ${esc(from)} to ${esc(to)}</b>
    <p>We have no recent prices for this route, so we can't show fares here. Flights may still be on sale, or there may be no direct route.</p>
    <ul><li>Check live fares for your exact dates on Aviasales</li><li>Try a nearby airport (London has six, for example)</li><li>Try one way, or different dates</li></ul>
    <a class="fares-all" href="${esc(url)}" target="_blank" rel="sponsored noopener">Check live fares on Aviasales ↗</a></div>`;
}
let quoteRequest = 0, quoteAbort;
async function showQuotes(form, status, {from, to, depart, back, adults, currency, url}) {
  const request = ++quoteRequest;
  quoteAbort?.abort(); quoteAbort = new AbortController();
  let box = document.querySelector('[data-flight-quotes]');
  if (!box) { box = document.createElement('div'); box.className = 'fares'; box.dataset.flightQuotes = ''; form.after(box); }
  status.textContent = 'Checking recent fares…'; box.innerHTML = ''; box.setAttribute('aria-busy', 'true');
  const all = `<a class="fares-all" href="${esc(url)}" target="_blank" rel="sponsored noopener">Check current fares on Aviasales ↗</a>`;
  box.innerHTML = all;
  try {
    const r = await fetch('/api/flight-quotes?' + new URLSearchParams({from, to, depart, back, currency}), {signal: quoteAbort.signal});
    const j = await r.json();
    if (request !== quoteRequest) return;
    if (!r.ok) throw Error(j.error || 'Fares are not answering right now.');
    if (!j.enabled || !j.quotes?.length) { status.textContent = ''; box.innerHTML = noFares(from, to, url); return; }
    status.textContent = '';
    const heading = {exact: 'Recently found fares for your dates', month: 'No fares saved for your exact dates. Cheapest days this month', 'next-month': 'Nothing saved this month. Cheapest days next month',
      'one-way': 'No return fares saved. Cheapest one-way fares'}[j.kind] || (j.exact ? 'Recently found fares for your dates' : 'Cheapest fares on nearby dates');
    box.innerHTML = `${j.exact ? '' : `<p class="fares-alert">Not your exact dates: these are the closest fares we have. Your dates may still be on sale on Aviasales.</p>`}<h3>${heading}</h3>${quoteCards(j.quotes, {adults, currency})}
      <p class="fares-note">Recently found fares for 1 adult. Prices and availability are confirmed by the provider.${adultCount(adults) > 1 ? ' Check the current total for your ' + adultCount(adults) + ' adults on Aviasales.' : ''}</p>${all}`;
  } catch (e) { if (request !== quoteRequest || e.name === 'AbortError') return; status.textContent = 'Prices could not be loaded. You can still check current fares on Aviasales.'; box.innerHTML = all; }
  finally { if (request === quoteRequest) box.setAttribute('aria-busy', 'false'); }
}

if (typeof document !== 'undefined') {
  const form = document.querySelector('[data-flight-search]');
  if (form && !form.dataset.flightSearchMounted) {
    form.dataset.flightSearchMounted = '1';
    const f = form.elements, status = document.querySelector('[data-flight-status]');
    form.noValidate = true;
    if (!status.id) status.id = 'flight-search-status';
    for (const field of ['from', 'to', 'depart', 'back']) {
      const described = new Set((f[field].getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
      described.add(status.id); f[field].setAttribute('aria-describedby', [...described].join(' '));
    }
    document.querySelector('#flight-cities').replaceChildren(...FLIGHT_CITIES.map(([n, c]) => new Option(n + ' (' + c + ')', n + ' (' + c + ')')));
    const today = new Date().toISOString().slice(0, 10);
    const q = new URLSearchParams(location.search);
    const dates = initialFlightDates({depart: q.get('depart'), back: q.get('back')});
    f.depart.min = today; f.depart.max = laterDay(today, 365); f.depart.value = dates.depart;
    f.back.min = laterDay(dates.depart); f.back.max = f.depart.max; f.back.value = dates.back;
    if (!f.currency) {
      const label = document.createElement('label'), select = document.createElement('select');
      label.textContent = 'Currency'; select.name = 'currency';
      select.append(new Option('GBP (£)', 'gbp'), new Option('EUR (€)', 'eur')); label.append(select);
      form.querySelector('button[type="submit"]').before(label);
    }
    f.currency.value = flightCurrency(q.get('currency')) || 'gbp';
    if (q.has('adults')) f.adults.value = String(adultCount(q.get('adults')));
    const children = Math.max(0, Number.parseInt(q.get('children'), 10) || 0);
    if (children) {
      const note = document.createElement('p'); note.className = 'fares-note';
      note.textContent = `Your plan includes ${children} ${children === 1 ? 'child' : 'children'}. Fares shown here are for 1 adult. Add children and their ages on Aviasales to check the full party price.`;
      status.after(note);
    }
    const pre = flightPlace(q.get('to') || q.get('city') || '');
    // Flying from: the address if it says, otherwise the visitor's own place (never the same as where they are going).
    const mine = q.get('from') ? null : flightPlace(savedPlace()?.name || '');
    const preFrom = flightPlace(q.get('from') || '') || (mine && mine.code !== pre?.code ? mine : null);
    if (preFrom) f.from.value = preFrom.name + ' (' + preFrom.code + ')';
    if (pre) f.to.value = pre.name + ' (' + pre.code + ')';
    const syncReturn = () => {
      f.back.disabled = f.oneway.checked; f.back.required = !f.oneway.checked;
      if (!isoDay(f.depart.value)) return;
      f.back.min = laterDay(f.depart.value);
      if (!isoDay(f.back.value) || f.back.value <= f.depart.value) f.back.value = laterDay(f.depart.value, 2);
    };
    if (q.get('oneway') === '1') f.oneway.checked = true;
    syncReturn(); f.depart.addEventListener('change', syncReturn);
    form.addEventListener('submit', e => {
      e.preventDefault();
      ++quoteRequest; quoteAbort?.abort();
      const oldQuotes = document.querySelector('[data-flight-quotes]');
      if (oldQuotes) { oldQuotes.replaceChildren(); oldQuotes.setAttribute('aria-busy', 'false'); }
      const problem = flightSearchError({from: f.from.value, to: f.to.value, depart: f.depart.value, back: f.back.value, oneway: f.oneway.checked});
      for (const field of ['from', 'to', 'depart', 'back']) f[field].removeAttribute('aria-invalid');
      form.querySelector('.dr-btn')?.removeAttribute('aria-invalid');
      if (problem) {
        status.textContent = problem.message;
        const target = ['depart', 'back'].includes(problem.field) && form.querySelector('.dr-btn') || f[problem.field];
        target.setAttribute('aria-invalid', 'true'); target.setAttribute('aria-describedby', status.id); target.focus(); return;
      }
      const currency = flightCurrency(f.currency.value) || 'gbp';
      const url = aviasalesUrl({from: f.from.value, to: f.to.value, depart: f.depart.value, back: f.oneway.checked ? '' : f.back.value, adults: f.adults.value, currency});
      if (!url) { status.textContent = 'Check your cities and dates: the two cities must differ and the return must be after the outbound date.'; return; }
      showQuotes(form, status, {from: flightPlace(f.from.value).code, to: flightPlace(f.to.value).code, depart: f.depart.value, back: f.oneway.checked ? '' : f.back.value, adults: f.adults.value, currency, url});
    });
    f.oneway.addEventListener('change', syncReturn);
    // A link with go=1 and both cities (from a weekend card) shows the fares straight away.
    if (q.get('go') === '1' && preFrom && pre) form.requestSubmit();
  }
}
