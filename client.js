let supabaseClient;
let mode = 'login';
let folderTimer;
let folderChecks = 0;
let profileRequest;
let deliveryAccess = null;
let deliveryRequest = null;
let deliveryPollTimer = null;
let deliveryRefreshAt = 0;
let deliveryPaymentBusy = false;
let submittingAuth = false;
let returningToPlugins = false;
let activePeer = null;
let inboxAll = [];
let inboxMembers = [];
let inboxUserId = null;
const $ = selector => document.querySelector(selector);
const show = (selector, on = true) => { const element = $(selector); if (element) element.hidden = !on; };
const escapeHtml = value => String(value || '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));

function message(text, bad = false) {
  const element = $('#authMessage');
  if (!element) return;
  element.textContent = text || '';
  element.className = bad ? 'error' : 'muted';
}

function setMode(next) {
  mode = next;
  const signup = mode === 'signup';
  show('#nameField', signup);
  $('#fullName').required = signup;
  $('#password').autocomplete = signup ? 'new-password' : 'current-password';
  $('#authSubmit').textContent = signup ? 'Create account' : 'Sign in';
  $('#loginTab').classList.toggle('active', !signup);
  $('#signupTab').classList.toggle('active', signup);
  message('');
}

async function boot() {
  try {
    const response = await fetch('/api/supabase-config');
    const config = await response.json();
    if (!response.ok) throw new Error(config.error || 'Login unavailable');
    supabaseClient = window.supabase.createClient(config.url, config.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (session) await enterPortal(session);
    else { show('#portalPanel', false); show('#authPanel', true); }
    supabaseClient.auth.onAuthStateChange((event, newSession) => {
      // Supabase callbacks must return promptly; fetching inside one can stall auth.
      if (newSession && event === 'SIGNED_IN') setTimeout(() => { if (!submittingAuth) enterPortal(newSession); }, 0);
      if (event === 'SIGNED_OUT') {
        clearInterval(folderTimer);
        folderTimer = null;
        clearTimeout(deliveryPollTimer);
        deliveryAccess = null;
        document.dispatchEvent(new CustomEvent('sb-delivery-access', { detail: { canDownload: false } }));
        show('#portalPanel', false); show('#authPanel', true);
      }
    });
  } catch (error) {
    show('#authPanel', true);
    message(error.message, true);
  }
}

function pluginCheckoutReturn(value) {
  if (!String(value || '').startsWith('/plugins.html?') || value.length > 280) return '';
  const params = new URLSearchParams(value.slice('/plugins.html?'.length));
  const checkout = params.get('checkout'), code = params.get('code');
  const productId = /^[a-z0-9-]{2,40}$/;
  if (checkout ? !productId.test(checkout) || code !== null : !/^[A-Z0-9-]{4,40}$/.test(code || '')) return '';
  const safe = new URLSearchParams(checkout ? { checkout } : { code });
  const choices = params.get('choice')?.split(',') || [];
  if (choices.length && (!checkout || choices.length > 10 || choices.some(choice => !productId.test(choice)))) return '';
  if (choices.length) safe.set('choice', choices.join(','));
  const ref = params.get('ref');
  if (ref !== null && !/^[a-f0-9]{24}$/.test(ref)) return '';
  if (ref) safe.set('ref', ref);
  return '/plugins.html?' + safe;
}

const bookingReturns = ["/one-to-one#start","/one-to-one#book-session","/production.html#booking","/photography.html#book","/mixing-mastering.html#book"];

function safeAccountReturn(next){
 if (bookingReturns.includes(next) || next === '/website-onboarding.html') return next;
 if(['/redeem','/organiser','/client#my-tickets','/plugins#try-free','/client#plugin-affiliates'].includes(next))return next;
 if(/^\/event-scanner\?(?:invite=[a-f0-9]{64}|eventId=[a-f0-9-]{36})$/i.test(String(next||'')))return next;
 return pluginCheckoutReturn(next);
}
async function marketingConsentRequest(session,body){
 const response=await fetch('/api/client-marketing-consent',{
  method:body?'POST':'GET',cache:'no-store',
  headers:{authorization:'Bearer '+session.access_token,...(body?{'content-type':'application/json'}:{})},
  body:body?JSON.stringify(body):undefined
 });
 const data=await response.json();
 if(!response.ok)throw Error(data.error||'Could not update marketing email preferences');
 return data;
}
let signupMarketingSync=null;
async function applyPendingSignupMarketing(session){
 if(session?.user?.user_metadata?.ticketbunker_marketing_signup_pending!==true)return;
 if(signupMarketingSync)return signupMarketingSync;
 signupMarketingSync=marketingConsentRequest(session,{source:'signup'}).catch(error=>{
  console.warn('Signup email preference needs retry',error);
  const status=$('#marketingPreferencesStatus');
  if(status)status.textContent='Your signup preference could not be confirmed yet. Please save it below.';
 }).finally(()=>{signupMarketingSync=null;});
 return signupMarketingSync;
}
async function loadMarketingPreferences(session){
 const status=$('#marketingPreferencesStatus');
 try{
  const data=await marketingConsentRequest(session);
  $('#accountMarketingConsent').checked=data.optedIn===true;
  if(status)status.textContent=data.optedIn?'Subscribed to event news and promotions.':'Not subscribed to event news and promotions.';
 }catch(error){if(status)status.textContent=error.message;}
}
async function authenticate(event) {
  event.preventDefault();
  const email = $('#email').value.trim();
  const password = $('#password').value;
  const fullName = $('#fullName').value.trim();
  const marketingOptIn=$('#authMarketingConsent').checked===true;
  if (mode === 'signup' && (!fullName || fullName.length > 150 || /[\p{Cc}]/u.test(fullName))) return message('Enter your full name.', true);
  if (submittingAuth) return;
  submittingAuth = true;
  $('#authSubmit').disabled = true;
  try {
    message(mode === 'signup' ? 'Creating your account...' : 'Signing in...');
    const next = new URLSearchParams(location.search).get('next');
    const permittedNext = safeAccountReturn(next);
    const result = mode === 'signup'
      ? await supabaseClient.auth.signUp({ email, password, options: { emailRedirectTo: location.origin+'/client'+(permittedNext?'?next='+encodeURIComponent(permittedNext):''), data: { full_name: fullName, name: fullName, ticketbunker_marketing_signup_pending: marketingOptIn } } })
      : await supabaseClient.auth.signInWithPassword({ email, password });
    if (result.error) return message(result.error.message, true);
    if (mode === 'signup' && !result.data.session) return message('Account created. Check your email to confirm your address, then sign in.');
    if(result.data.session){
      if(mode==='login'&&marketingOptIn){
        try{await marketingConsentRequest(result.data.session,{source:'account',consent:true});}
        catch(error){console.warn('Sign-in email opt-in failed',error);}
      }
      await enterPortal(result.data.session);
    }
  } catch (error) { message(error.message, true); }
  finally {
    submittingAuth = false;
    $('#authSubmit').disabled = false;
  }
}

async function forgot() {
  const email = $('#email').value.trim();
  if (!email) return message('Enter your email first.', true);
  const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: 'https://www.soundbunker.pt/client.html' });
  message(error ? error.message : 'Password reset email sent.', Boolean(error));
}

async function enterPortal(session) {
  // New digital clients can enter their private project directly after email verification.
  if (new URLSearchParams(location.search).get('next') === '/website-onboarding.html' && session.user.email_confirmed_at) { location.replace('/website-onboarding.html'); return; }
  show('#authPanel', false);
  show('#portalPanel', true);
  const profile = await refreshProfile(session, true);
  if (!profile) return;
  await applyPendingSignupMarketing(session);
  const next = new URLSearchParams(location.search).get('next');
  if (next === '/redeem') { location.replace('/redeem'); return; }
  if (next === '/organiser') { location.replace('/organiser'); return; }
  if (bookingReturns.includes(next) && session.user.email_confirmed_at) {
    location.replace(next);
    return;
  }
  const checkout = pluginCheckoutReturn(next);
  if (checkout) {
    if (returningToPlugins) return;
    if (!session.user.email_confirmed_at) {
      show('#pluginAccountMessage');
      return;
    }
    if (!profile.full_name?.trim() || profile.full_name.trim().length > 150) {
      show('#pluginProfileForm');
      $('#pluginProfileForm').scrollIntoView({ block: 'center' });
      return;
    }
    returningToPlugins = true;
    location.replace(checkout);
    return;
  }
  if (next === '/plugins#try-free') { location.replace(next); return; }
  if (safeAccountReturn(next).startsWith('/event-scanner?')) { location.replace(next); return; }
  if (next === '/client#my-tickets') history.replaceState(null,'','/client#my-tickets');
  if (next === '/client#plugin-affiliates') history.replaceState(null, '', '/client#plugin-affiliates');
  if (profile.role === 'admin' && !['#inbox','#notifications','#my-tickets','#my-plugins','#plugin-affiliates','#my-tuition'].includes(location.hash)) { location.replace('/admin'); return; }
  await Promise.all([loadDeliveryAccess(session), loadInvoices(session), loadProjects(session), loadGalleries(session), loadVouchers(session), loadPluginLicences(session), loadAffiliate(), loadBookings(), loadNotifications(), loadInbox(), loadMyEventTickets(), loadMarketingPreferences(session),window.SBTuition?.load(portalApi)]);
  if (['#my-plugins', '#plugin-affiliates','#my-tuition'].includes(location.hash)) $(location.hash)?.scrollIntoView({ block: 'start' });
  if(location.hash==='#my-files') document.querySelector('#my-files')?.scrollIntoView({block:'start'});
  if(location.hash==='#my-tickets') document.querySelector('#my-tickets')?.scrollIntoView({block:'start'});
  if(location.hash==='#my-tuition') document.querySelector('#my-tuition')?.scrollIntoView({block:'start'});
  if(location.hash==='#session-upload') document.querySelector('#session-upload')?.scrollIntoView({block:'start'});
  if (new URLSearchParams(location.search).get('delivery_payment') === 'processing') startDeliveryPaymentRefresh();
}

async function refreshProfile(session, initial = false) {
  if (profileRequest) return profileRequest;
  profileRequest = (async () => {
    try {
      const response = await fetch('/api/client-profile', { headers: { authorization: `Bearer ${session.access_token}` }, cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 401 && initial) await supabaseClient.auth.signOut();
        throw new Error(data.error || 'Could not load your client area');
      }
      renderProfile(data.profile, data.dropboxWarning);
      if (data.deliveryAccess || data.profile.deliveryAccess) renderDeliveryAccess(data.deliveryAccess || data.profile.deliveryAccess);
      return data.profile;
    } catch (error) {
      if (initial) message(error.message, true);
      else $('#dropboxStatus').textContent = 'Files are not ready yet. Try Check my files again shortly.';
      return null;
    }
  })();
  try { return await profileRequest; }
  finally { profileRequest = null; }
}

function renderProfile(profile, warning) {
  $('#clientName').textContent = (profile.full_name || 'Client').trim();
  $('#clientEmail').textContent = profile.email;
  $('#goldCount').textContent = String(profile.qualifying_booking_count || 0);
  $('#goldState').textContent = profile.gold_status ? 'Gold Card active' : 'Qualifying bookings';
  // Finished music is opened through the authenticated portal, never a shared folder URL.
  const musicReady = Boolean(profile.dropbox_music_path || profile.dropbox_folder_path);
  const photosReady = Boolean(profile.dropbox_photos_path || profile.dropbox_folder_path);
  $('#musicFolderLink').disabled = !musicReady;
  if (profile.dropbox_photos_url) {
    $('#photosFolderLink').href = profile.dropbox_photos_url;
    show('#photosFolderLink', true);
  } else {
    $('#photosFolderLink').removeAttribute('href');
    show('#photosFolderLink', false);
  }
  $('#musicUpload').disabled = !musicReady;
  $('#photosUpload').disabled = !photosReady;
  $('#sessionUpload').disabled = !musicReady;
  $('#sessionDropzone')?.classList.toggle('disabled', !musicReady);
  show('#refreshDropbox', true);
  if (musicReady && photosReady) {
    show('#dropboxStatus', false);
    clearInterval(folderTimer);
    folderTimer = null;
  } else {
    $('#dropboxStatus').textContent = warning || 'Preparing your files…';
    show('#dropboxStatus', true);
    if (!folderTimer && folderChecks < 6) {
      folderTimer = setInterval(async () => {
        if (document.hidden) return;
        folderChecks++;
        await checkDropbox();
        if (folderChecks >= 6) { clearInterval(folderTimer); folderTimer = null; }
      }, 15000);
    }
  }
  if (profile.role === 'admin') {
    show('#adminCard', true);
    $('#roleBadge').textContent = 'Administrator';
  } else {
    show('#adminCard', false);
    $('#roleBadge').textContent = 'Client';
  }
}

async function checkDropbox() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session) await Promise.all([refreshProfile(session), loadDeliveryAccess(session), loadProjects(session), loadGalleries(session), loadNotifications()]);
}

async function uploadChunk(session, type, name, action, chunk, sessionId = '', offset = 0) {
  const response = await fetch('/api/client-upload', {
    method: 'POST',
    headers: { authorization: `Bearer ${session.access_token}`, 'content-type': 'application/octet-stream',
      'x-file-type': type, 'x-file-name': encodeURIComponent(name), 'x-upload-action': action,
      'x-upload-session': sessionId, 'x-upload-offset': String(offset) },
    body: chunk
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Upload failed');
  return data;
}

async function uploadFiles(input, type, statusSelector = '', suppliedFiles = null) {
  const status = $(statusSelector || `#${type}UploadStatus`);
  const files = Array.from(suppliedFiles || input.files || []);
  if (!files.length) return;
  input.disabled = true;
  try {
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (!session) throw new Error('Sign in again to upload files.');
    for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
      const file = files[fileIndex];
      const size = 2 * 1024 * 1024;
      const first = await uploadChunk(session, type, file.name, 'start', file.slice(0, size));
      let offset = Math.min(size, file.size);
      while (offset < file.size) {
        status.textContent = `Uploading ${file.name} (${fileIndex + 1}/${files.length}) · ${Math.round(offset / file.size * 100)}%`;
        await uploadChunk(session, type, file.name, 'append', file.slice(offset, offset + size), first.sessionId, offset);
        offset = Math.min(offset + size, file.size);
      }
      await uploadChunk(session, type, file.name, 'finish', new Blob([]), first.sessionId, offset);
      status.textContent = `${fileIndex + 1}/${files.length} uploaded. ${file.name} is in My ${type === 'music' ? 'Music' : 'Photos'}.`;
    }
    if(type === 'music') document.dispatchEvent(new Event('sb-music-uploaded'));
    if (statusSelector === '#sessionUploadStatus') status.textContent = '✓ Upload complete — your files have been received by SoundBunker.';
  } catch (error) { status.textContent = error.message; }
  finally { input.value = ''; input.disabled = false; }
}

function deliveryMoney(cents) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' }).format(cents / 100);
}

function renderDeliveryAccess(access) {
  const amount = Number(access?.balanceCents);
  if (!Number.isSafeInteger(amount) || amount < 0 || !Array.isArray(access?.bookings)) return;
  const previous = deliveryAccess;
  deliveryAccess = { ...access, balanceCents: amount, canDownload: access.canDownload === true && amount === 0 };
  const panel = $('#deliveryPayment'), actions = $('#deliveryPaymentActions');
  if (!panel || !actions) return;
  actions.replaceChildren();
  const returning = new URLSearchParams(location.search).get('delivery_payment') === 'processing';
  panel.hidden = deliveryAccess.canDownload && !returning;
  panel.classList.toggle('is-unlocked', deliveryAccess.canDownload);
  $('#deliveryPaymentTitle').textContent = deliveryAccess.canDownload ? 'Your downloads are unlocked' : 'Unlock your music';
  $('#deliveryPaymentSummary').textContent = deliveryAccess.canDownload
    ? 'Payment confirmed. You can now listen and download below.'
    : 'Pay ' + deliveryMoney(amount) + ' to unlock your music downloads.';
  $('#deliveryPaymentStatus').textContent = returning && !deliveryAccess.canDownload
    ? 'If you have just paid, we are waiting for payment confirmation. Your downloads unlock automatically.' : '';
  for (const booking of access.bookings.filter(item => Number(item.balanceCents) > 0)) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'client-action-solid';
    button.dataset.payBooking = booking.id;
    button.disabled = deliveryPaymentBusy || booking.canPay === false;
    button.textContent = 'Pay ' + deliveryMoney(booking.balanceCents) +
      (access.bookings.filter(item => Number(item.balanceCents) > 0).length > 1 ? ' · ' + (booking.serviceName || booking.title || 'Session balance') : ' & unlock downloads');
    actions.append(button);
    if (booking.canPay === false) {
      const pending = document.createElement('span'); pending.className = 'client-delivery-pending';
      pending.textContent = booking.message || 'Your payment is being prepared. Please check again shortly.'; actions.append(pending);
    }
  }
  if (access.requiresReview && !deliveryAccess.canDownload) {
    $('#deliveryPaymentSummary').textContent = access.message || 'The studio needs to check your balance before your downloads can be unlocked.';
    const contact = document.createElement('a'); contact.href = 'mailto:bookings@soundbunker.pt'; contact.textContent = 'Contact the studio'; actions.append(contact);
  }
  if (!deliveryAccess.canDownload && !actions.children.length && !access.requiresReview) {
    $('#deliveryPaymentSummary').textContent = 'Your download access is being checked. Please refresh shortly.';
    const retry = document.createElement('button'); retry.type = 'button'; retry.className = 'client-action-ghost';
    retry.dataset.deliveryRetry = 'true'; retry.textContent = 'Check payment'; actions.append(retry);
  }
  if (!previous || previous.canDownload !== deliveryAccess.canDownload || previous.balanceCents !== amount) {
    document.dispatchEvent(new CustomEvent('sb-delivery-access', { detail: deliveryAccess }));
  }
}

async function loadDeliveryAccess(session) {
  if (deliveryRequest) return deliveryRequest;
  const owner = session.user?.id || session.user?.email;
  deliveryRequest = (async () => {
    try {
      const response = await fetch('/api/client-delivery-payment', { headers: { authorization: 'Bearer ' + session.access_token }, cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not check your payment. Please try again.');
      const access = data.access || data;
      if (!Number.isSafeInteger(Number(access.balanceCents)) || !Array.isArray(access.bookings)) throw new Error('Could not check your payment. Please try again.');
      const active = await supabaseClient.auth.getSession();
      if ((active.data.session?.user?.id || active.data.session?.user?.email) !== owner) return null;
      renderDeliveryAccess(access);
      return deliveryAccess;
    } catch (error) {
      deliveryAccess = null;
      document.dispatchEvent(new CustomEvent('sb-delivery-access', { detail: { canDownload: false } }));
      show('#deliveryPayment', true);
      $('#deliveryPaymentTitle').textContent = 'Check your download access';
      $('#deliveryPaymentSummary').textContent = 'Your music stays protected while we check your payment.';
      $('#deliveryPaymentStatus').textContent = error.message;
      const retry = document.createElement('button'); retry.type = 'button'; retry.className = 'client-action-ghost';
      retry.dataset.deliveryRetry = 'true'; retry.textContent = 'Try again';
      $('#deliveryPaymentActions').replaceChildren(retry);
      return null;
    }
  })();
  try { return await deliveryRequest; } finally { deliveryRequest = null; }
}

async function payDeliveryBalance(bookingId) {
  if (deliveryPaymentBusy) return;
  deliveryPaymentBusy = true;
  $('#deliveryPaymentActions').querySelectorAll('button').forEach(button => { button.disabled = true; });
  $('#deliveryPaymentStatus').textContent = 'Opening secure payment…';
  try {
    const result = await portalApi('/api/client-delivery-payment', { bookingId });
    if (result.paid) {
      $('#deliveryPaymentStatus').textContent = 'Payment confirmed. Refreshing your downloads…';
      await refreshDeliveryState(true);
      return;
    }
    const target = new URL(result.url, location.origin);
    const permitted = target.protocol === 'https:' && (target.hostname === 'checkout.stripe.com' ||
      (target.origin === location.origin && target.pathname === '/api/invoice-payment'));
    if (!permitted) throw new Error('Payment could not be opened. Please try again.');
    location.assign(target.href);
  } catch (error) {
    $('#deliveryPaymentStatus').textContent = error.message;
  } finally {
    deliveryPaymentBusy = false;
    $('#deliveryPaymentActions').querySelectorAll('button').forEach(button => { button.disabled = deliveryAccess?.bookings?.find(item => item.id === button.dataset.payBooking)?.canPay === false; });
  }
}

async function refreshDeliveryState(force = false) {
  if (!supabaseClient || document.hidden || $('#portalPanel')?.hidden || (!force && Date.now() - deliveryRefreshAt < 2000)) return;
  deliveryRefreshAt = Date.now();
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) return;
  await Promise.all([loadDeliveryAccess(session), loadProjects(session)]);
}

function startDeliveryPaymentRefresh() {
  clearTimeout(deliveryPollTimer);
  const end = Date.now() + 60000;
  async function poll() {
    if ($('#portalPanel')?.hidden) return;
    await refreshDeliveryState(true);
    if (deliveryAccess?.canDownload) {
      const url = new URL(location.href); url.searchParams.delete('delivery_payment');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
      return;
    }
    if (Date.now() < end) deliveryPollTimer = setTimeout(poll, 2500);
    else $('#deliveryPaymentStatus').textContent = 'Your payment is still being confirmed. Refresh your files shortly; there is no need to pay again.';
  }
  deliveryPollTimer = setTimeout(poll, 1500);
}

async function loadProjects(session) {
  try {
    const response = await fetch('/api/client-projects', { headers: { authorization: `Bearer ${session.access_token}` }, cache: 'no-store' });
    if (!response.ok) throw new Error('Projects are temporarily unavailable.');
    const data = await response.json();
    if (data.access) renderDeliveryAccess(data.access);
    const projects = data.projects || [];
    $('#projectCount').textContent = String(projects.length);
    const list = $('#projectList');
    list.replaceChildren();
    projects.forEach(project => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'client-mini-project';
      button.textContent = project.title || 'SoundBunker project';
      button.addEventListener('click', () => {
        if (deliveryAccess?.canDownload !== true) {
          $('#deliveryPayment').scrollIntoView({ block: 'center', behavior: 'smooth' });
          return;
        }
        document.dispatchEvent(new CustomEvent('sb-browse-music', { detail: { folder: project.title } }));
      });
      list.append(button);
    });
    $('#projectSummary').textContent = projects.length
      ? deliveryAccess?.canDownload === true ? 'Open a project to listen and download.' : 'Your deliveries unlock after the remaining balance is paid.'
      : 'New projects appear here when the studio creates them.';
    if (!projects.length) list.innerHTML = '<span class="client-mini-project">No projects uploaded yet.</span>';
  } catch {
    $('#projectList').innerHTML = '<span class="client-mini-project">Projects are temporarily unavailable.</span>';
  }
}

async function loadGalleries(session) {
  try {
    const response = await fetch('/api/client-galleries', { headers: { authorization: `Bearer ${session.access_token}` } });
    if (!response.ok) throw new Error('Photo galleries are temporarily unavailable.');
    const data = await response.json();
    const galleries = data.galleries || [];
    $('#photoEmpty').innerHTML = galleries.length ? galleries.map(gallery => `<a class="client-mini-project" href="${escapeHtml(gallery.delivery_url)}" target="_blank" rel="noopener">${escapeHtml(gallery.title || 'Photo gallery')} ↗</a>`).join('') : '<a href="#my-files">Open My Photos above ↗</a>';
  } catch { $('#photoEmpty').textContent = 'Photo galleries are temporarily unavailable.'; }
}

function dateLabel(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value));
}

function renderVouchers(vouchers) {
  $('#voucherCount').textContent = String(vouchers.length);
  if (!vouchers.length) {
    $('#voucherList').innerHTML = '<article class="client-voucher-empty"><div><span>NO VOUCHERS YET</span><h3>Your existing vouchers will appear here.</h3><p>Sign in using the email address on your voucher.</p></div></article>';
    return;
  }
  $('#voucherList').innerHTML = vouchers.map(item => {
    const expired = item.expiresAt && new Date(item.expiresAt) < new Date();
    const status = expired ? 'Expired' : item.status === 'redeemed' ? 'Redeemed' : 'Ready to use';
    return `<article class="client-voucher-item ${escapeHtml(item.serviceId || '')}">
      <div class="client-voucher-art"><span>${item.relationship === 'received' ? 'Gift received' : 'Gift purchased'}</span><strong>€${Number(item.amount).toFixed(0)}</strong></div>
      <div class="client-voucher-details">
        <div class="client-voucher-status ${expired ? 'expired' : ''}">${escapeHtml(status)}</div>
        <p>${escapeHtml(item.service || 'SoundBunker Gift Experience')}</p>
        <h3>For ${escapeHtml(item.to || 'gift recipient')}</h3>
        <dl><div><dt>Code</dt><dd>${escapeHtml(item.code)}</dd></div><div><dt>Balance</dt><dd>€${Number(item.remaining ?? item.amount).toFixed(2)}</dd></div><div><dt>Valid until</dt><dd>${escapeHtml(dateLabel(item.expiresAt))}</dd></div></dl>
        <a href="voucher-success.html?voucher=${encodeURIComponent(item.code)}">View / print voucher →</a>
        ${item.status === 'active' ? `<a href="/redeem?code=${encodeURIComponent(item.code)}">Redeem online →</a>` : ''}
      </div>
    </article>`;
  }).join('');
}

async function loadVouchers(session) {
  const list = $('#voucherList');
  const status = $('#voucherMessage');
  try {
    const response = await fetch('/api/client-vouchers', { headers: { authorization: `Bearer ${session.access_token}` } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.setup ? 'Voucher account connection needs the one-time database upgrade.' : (data.error || 'Could not load vouchers'));
    status.textContent = '';
    renderVouchers(data.vouchers || []);
  } catch (error) {
    $('#voucherCount').textContent = '—';
    list.innerHTML = '<article class="client-voucher-empty"><div><span>VOUCHER AREA</span><h3>Your vouchers could not be loaded just now.</h3><p>Nothing has been lost. Please refresh after the portal setup is complete.</p></div></article>';
    status.textContent = error.message;
  }
}

function renderPluginLicences(licences) {
  const list = $('#pluginLicenceList');
  if (!licences.length) {
    list.innerHTML = '<article class="client-voucher-empty"><div><span>NO PLUG-INS YET</span><h3>Your plug-in licences will appear here.</h3><p>Buy with the same e-mail address as this account, and the licence shows up automatically.</p></div><a href="plugins.html">Browse the plug-ins</a></article>';
    return;
  }
  list.innerHTML = licences.map(l => {
    const downloads = l.plugins.map(p => [p.mac_download && `<a href="${escapeHtml(p.mac_download)}" rel="noopener">${escapeHtml(p.name)} for macOS ↓</a>`,
      p.windows_download && `<a href="${escapeHtml(p.windows_download)}" rel="noopener">${escapeHtml(p.name)} for Windows ↓</a>`].filter(Boolean).join(' · ')).filter(Boolean).join('<br>');
    const computers = l.computers.length
      ? `<ul class="client-plugin-computers">${l.computers.map(c => `<li><span>${escapeHtml(c.name || 'Computer')} · ${escapeHtml(c.os)} · last seen ${escapeHtml(String(c.last_seen_at).slice(0, 10))}</span><button type="button" data-release-licence="${escapeHtml(l.id)}" data-release-machine="${escapeHtml(c.machine)}">Remove</button></li>`).join('')}</ul>`
      : '<p class="client-plugin-status">Not activated on any computer yet.</p>';
    const all = l.install_all ? [l.install_all.mac_download && `<a href="${escapeHtml(l.install_all.mac_download)}" rel="noopener"><strong>Install all · macOS ↓</strong></a>`,
      l.install_all.windows_download && `<a href="${escapeHtml(l.install_all.windows_download)}" rel="noopener"><strong>Install all · Windows ↓</strong></a>`].filter(Boolean).join(' · ') : '';
    return `<article class="client-plugin-card"><h3>${escapeHtml(l.product)}</h3>
      <p class="client-plugin-key-label">Licence key</p>
      <div class="client-plugin-key"><code>${escapeHtml(l.key)}</code><button type="button" data-copy-key="${escapeHtml(l.key)}">Copy key</button></div>
      <p class="client-plugin-status">${l.status === 'active' ? `Active · ${l.computers.length} of ${l.seats} computers in use` : 'This licence is no longer active.'}</p>
      ${computers}${all ? `<p>${all}</p>` : ''}<p>${downloads || '<a href="plugins.html">Download links are on the plug-ins page ↗</a>'}</p></article>`;
  }).join('');
}

async function loadPluginLicences(session) {
  const list = $('#pluginLicenceList');
  if (!list) return;
  try {
    const response = await fetch('/api/licence?action=mine', { headers: { authorization: `Bearer ${session.access_token}` }, cache: 'no-store' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not load licences');
    $('#pluginLicenceMessage').textContent = '';
    renderPluginLicences(data.licences || []);
  } catch (error) {
    list.innerHTML = '<article class="client-voucher-empty"><div><span>PLUG-INS</span><h3>Your licences could not be loaded just now.</h3><p>Nothing has been lost. Please refresh in a moment.</p></div></article>';
    $('#pluginLicenceMessage').textContent = error.message;
  }
}

document.addEventListener('click', async event => {
  const copy = event.target.closest('[data-copy-key]');
  if (copy) {
    try { await navigator.clipboard.writeText(copy.dataset.copyKey); copy.textContent = 'Copied'; } catch { /* select the key by hand */ }
    return;
  }
  const button = event.target.closest('[data-release-licence]');
  if (!button) return;
  button.disabled = true;
  const { data: { session } } = await supabaseClient.auth.getSession();
  try {
    const response = await fetch('/api/licence?action=release', { method: 'POST', headers: { authorization: `Bearer ${session.access_token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ licence: button.dataset.releaseLicence, machine: button.dataset.releaseMachine }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not remove the computer');
    $('#pluginLicenceMessage').textContent = 'Computer removed. Its seat is free again (the plug-in on that computer stops at its next licence check).';
    await loadPluginLicences(session);
  } catch (error) {
    $('#pluginLicenceMessage').textContent = error.message;
    button.disabled = false;
  }
});

async function portalApi(path, payload) {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) throw new Error('Please sign in again.');
  const response = await fetch(path, { method: payload === undefined ? 'GET' : 'POST',
    headers: { authorization: `Bearer ${session.access_token}`, ...(payload === undefined ? {} : { 'content-type': 'application/json' }) },
    body: payload === undefined ? undefined : JSON.stringify(payload), cache: 'no-store' });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || 'Could not load this area');
    error.status = response.status; error.data = data;
    throw error;
  }
  return data;
}
const affiliateMoney = cents => new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(cents / 100);

function renderAffiliate(data) {
  show('#affiliateJoin', data.eligible && (!data.joined || data.joinNoticePending));
  show('#affiliateEligibility', !data.eligible);
  show('#affiliateReferral', Boolean(data.link));
  show('#affiliateMember', data.joined);
  if (!data.joined) return;
  $('#affiliateJoin').textContent = 'Finish joining';
  $('#affiliateLink').value = data.link || '';
  $('#affiliateSales').textContent = data.sales;
  $('#affiliateAvailable').textContent = affiliateMoney(data.available_cents);
  $('#affiliateRequested').textContent = affiliateMoney(data.requested_cents);
  $('#affiliatePaid').textContent = affiliateMoney(data.paid_cents);
  show('#affiliatePayoutForm', data.available_cents > 0 && !data.requested_cents);
  show('#affiliatePayoutRetry', data.payout_notice_pending && data.requested_cents > 0);
}

async function loadAffiliate() {
  try { renderAffiliate(await portalApi('/api/licence?action=affiliate')); }
  catch (error) { $('#affiliateMessage').textContent = error.message; }
}

async function affiliateAction(button, action, body, success) {
  const message = $('#affiliateMessage');
  button.disabled = true;
  message.textContent = 'Saving…';
  try {
    renderAffiliate(await portalApi('/api/licence?action=' + action, body));
    message.textContent = success;
    return true;
  } catch (error) { message.textContent = error.message; }
  finally { button.disabled = false; }
}

async function loadBookings() {
  try {
    const data = await portalApi('/api/bookings');
    const list = $('#myBookings');
    list.innerHTML = data.bookings.length ? data.bookings.map(booking => {
      const pending = data.moves.find(move => move.booking_id === booking.id && move.status === 'pending');
      const eligible = booking.start_at && Date.parse(booking.start_at) - Date.now() > 86400000 && booking.status === 'confirmed';
      return `<article class="client-booking-card"><div><strong>${escapeHtml(booking.service_name || 'Studio session')}</strong>
        <small>${escapeHtml(booking.local_date ? [booking.local_date, booking.local_time].filter(Boolean).join(' · ') : 'Online order')} · ${escapeHtml(booking.status)}</small>
        <small>Booking ref: ${escapeHtml(booking.booking_ref || booking.id)}</small></div>
        ${pending ? `<p>Move requested: ${escapeHtml(pending.proposed_date)} at ${escapeHtml(pending.proposed_time)} · Awaiting studio approval.</p>` :
          eligible ? `<form class="client-move-form" data-booking-id="${escapeHtml(booking.id)}" data-current-day="${escapeHtml(booking.local_date)}">
          <label>Propose a different date<input name="date" type="date" required min="${new Date().toISOString().slice(0,10)}"></label>
          <label>Available time<select name="time" required disabled><option value="">Choose a date first</option></select></label>
          <button type="submit">Request move</button></form>` :
          booking.start_at && booking.status === 'confirmed' ? '<p>The online change window has closed. Contact SoundBunker about your booking.</p>' : ''}
        </article>`;
    }).join('') : '<p>No website bookings are attached to this account yet. If an earlier booking is missing, contact the studio to have it linked.</p>';
  } catch (err) { $('#myBookings').textContent = err.message; }
}
async function refreshMoveSlots(form) {
  const select = form.querySelector('select[name=time]');
  const day = form.querySelector('input[name=date]').value;
  select.disabled = true;
  select.innerHTML = '<option>Checking…</option>';
  if (!day || day === form.dataset.currentDay) {
    select.innerHTML = '<option value="">Choose a different day</option>'; return;
  }
  try {
    const result = await portalApi('/api/bookings', { action: 'availability', bookingId: form.dataset.bookingId, date: day });
    select.innerHTML = result.slots?.length ? '<option value="">Choose a time</option>' +
      result.slots.map(slot => `<option value="${escapeHtml(slot)}">${escapeHtml(slot)}</option>`).join('') : '<option value="">No slots available</option>';
    select.disabled = !result.slots?.length;
  } catch { select.innerHTML = '<option value="">Could not load slots</option>'; }
}
async function loadNotifications() {
  try {
    const data = await portalApi('/api/notifications');
    const unread = data.notifications.filter(item => !item.read_at);
    $('#noticeBadge').textContent = unread.length ? `(${unread.length})` : '';
    $('#notificationList').innerHTML = data.notifications.length ? data.notifications.map(item =>
      `<article class="portal-notice ${item.read_at?'':'unread'}"><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.body)}</p>
      <small>${escapeHtml(dateLabel(item.created_at))}</small></article>`).join('') : '<p>No updates yet.</p>';
    $('#markRead').hidden = !unread.length;
    $('#markRead').dataset.ids = unread.map(item => item.id).join(',');
  } catch (err) { $('#notificationList').textContent = err.message; }
}
function renderInboxMembers() {
  const search = $('#memberSearch').value.trim().toLowerCase();
  const recent = [...inboxMembers].sort((a,b) => {
    const aTime = inboxAll.filter(msg => msg.sender_id === a.id || msg.recipient_id === a.id).at(-1)?.created_at || '';
    const bTime = inboxAll.filter(msg => msg.sender_id === b.id || msg.recipient_id === b.id).at(-1)?.created_at || '';
    return bTime.localeCompare(aTime);
  });
  $('#inboxMembers').innerHTML = recent.filter(item => `${item.full_name} ${(item.creative_roles || []).join(' ')}`.toLowerCase().includes(search))
    .slice(0,80).map(item => {
      const unread = inboxAll.filter(msg => msg.sender_id === item.id && msg.recipient_id === inboxUserId && !msg.read_at).length;
      return `<button type="button" class="inbox-member ${item.id === activePeer ? 'selected' : ''}" data-peer="${escapeHtml(item.id)}">
        <strong>${escapeHtml(item.full_name || 'SoundBunker member')} ${item.gold_status ? '★' : ''}</strong>
        <small>${escapeHtml((item.creative_roles || []).slice(0,2).join(', ') || 'SoundBunker member')}</small>
        ${unread ? `<b>${unread}</b>` : ''}</button>`;
    }).join('') || '<p>No members found.</p>';
  const unreadTotal = inboxAll.filter(msg => msg.recipient_id === inboxUserId && !msg.read_at).length;
  $('#inboxBadge').textContent = unreadTotal ? `(${unreadTotal})` : '';
}
async function loadInbox() {
  try {
    const result = await portalApi('/api/inbox');
    inboxMembers = result.members || [];
    inboxUserId = result.userId;
    inboxAll = result.messages || [];
    renderInboxMembers();
    if (activePeer) await openThread(activePeer);
  } catch (err) { $('#inboxMembers').textContent = err.message; }
}
async function openThread(peer) {
  activePeer = peer;
  try {
    const result = await portalApi(`/api/inbox?peer=${encodeURIComponent(peer)}`);
    const person = inboxMembers.find(item => item.id === peer);
    $('#threadTitle').textContent = person?.full_name || 'Conversation';
    const messages = result.messages || [];
    $('#threadMessages').innerHTML = messages.length ? messages.map(msg =>
      `<div class="thread-message ${msg.sender_id === result.userId ? 'outgoing' : 'incoming'}"><p>${escapeHtml(msg.body)}</p>
      <small>${escapeHtml(new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short'}).format(new Date(msg.created_at)))}</small></div>`).join('') : '<p>No messages yet. Say hello.</p>';
    $('#threadMessages').scrollTop = $('#threadMessages').scrollHeight;
    inboxAll.forEach(msg => { if (msg.sender_id === peer && msg.recipient_id === inboxUserId) msg.read_at ||= new Date().toISOString(); });
    renderInboxMembers();
  } catch (err) { $('#inboxStatus').textContent = err.message; }
}

async function loadMyEventTickets(){
 const root=$('#myEventTickets');if(!root)return;
 try{
  const result=await portalApi('/api/my-event-tickets');
  const tickets=result.tickets||[];
  root.innerHTML=tickets.length?tickets.map(t=>{
   const when=t.startsAt?new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:t.timezone||'Europe/Lisbon'}).format(new Date(t.startsAt)):'Date to be confirmed';
   const shareText='Your ticket for '+t.title+' — '+when+' — '+t.url+' (one entry only)';
   const whatsapp='https://wa.me/?text='+encodeURIComponent(shareText);
   const email='mailto:?subject='+encodeURIComponent('Your ticket for '+t.title)+'&body='+encodeURIComponent(shareText);
   return '<article class="client-ticket-card">'+
    (t.poster?'<img src="'+escapeHtml(t.poster)+'" loading="lazy" alt="Event poster">':'<img src="/assets/ticketbunker/posters/featured.svg" loading="lazy" alt="TicketBunker event poster">')+
    '<div><span class="client-ticket-status">'+(t.used?'Checked in':t.test?'Private test ticket':'Ready for entry')+'</span>'+
    '<h3>'+escapeHtml(t.title)+'</h3><p>'+escapeHtml(when)+' · '+escapeHtml(t.venue)+'</p>'+
    '<div class="client-ticket-person"><span>ADMISSION</span><strong>'+escapeHtml(t.ticketName)+'</strong></div>'+
    '<div class="client-ticket-person"><span>TICKET HOLDER</span><strong>'+escapeHtml(t.holderName)+'</strong></div>'+
    '<div class="client-ticket-links"><a href="'+escapeHtml(t.url)+'" target="_blank" rel="noopener noreferrer">Open QR ticket</a>'+
    '<a class="client-ticket-secondary" href="'+escapeHtml(t.url)+'&print=1" target="_blank" rel="noopener noreferrer">Save / print</a>'+
    '<a class="client-ticket-secondary" href="'+escapeHtml(whatsapp)+'" target="_blank" rel="noopener noreferrer">WhatsApp link</a>'+
    '<a class="client-ticket-secondary" href="'+escapeHtml(email)+'">Email link</a>'+
    '<button class="client-ticket-secondary" type="button" data-copy-ticket="'+escapeHtml(t.id)+'">Copy link</button>'+
    (t.canManage?'<button type="button" class="client-ticket-secondary" data-ticket-rename="'+escapeHtml(t.id)+'">Change name</button>'+
      '<button type="button" class="client-ticket-secondary client-ticket-transfer" data-ticket-transfer="'+escapeHtml(t.id)+'">Transfer ticket →</button>':'')+
    '</div></div></article>';
  }).join(''):'<p>No event tickets belong to this email yet. Confirmed bookings and transferred tickets appear here when you sign in with the matching email. <a href="/events">Browse events →</a></p>';
  window.soundBunkerTicketLinks=new Map(tickets.map(t=>[t.id,t.url]));
  window.soundBunkerTicketData=new Map(tickets.map(t=>[t.id,t]));
 }catch(err){root.textContent=err.message;}
}
function openTicketManage(id,action){
 const ticket=window.soundBunkerTicketData?.get(id);if(!ticket||!ticket.canManage)return;
 const transfer=action==='transfer',dialog=$('#ticketManageDialog');
 $('#ticketManageId').value=id;
 $('#ticketManageAction').value=action;
 $('#ticketHolderName').value=ticket.holderName==='Ticket holder'?'':ticket.holderName;
 $('#ticketRecipientWrap').hidden=!transfer;
 $('#ticketTransferWarning').hidden=!transfer;
 $('#ticketRecipientEmail').required=transfer;
 $('#ticketRecipientEmail').value='';
 $('#ticketManageTitle').textContent=transfer?'Transfer ticket to someone':'Change attendee name';
 $('#ticketManageDescription').textContent=transfer?
  'Give this ticket to another person using their SoundBunker login email.':
  'Update the attendee name printed on your digital ticket.';
 $('#submitTicketManage').textContent=transfer?'Transfer ticket securely':'Save attendee name';
 $('#ticketManageStatus').textContent='';
 dialog.showModal();
}
async function signOut() {
  await supabaseClient.auth.signOut();
  location.reload();
}

document.addEventListener('DOMContentLoaded', () => {
  const accountPurpose=new URLSearchParams(location.search).get('next');
  if(safeAccountReturn(accountPurpose).startsWith('/event-scanner?')){
   const title=$('#authPanel .client-auth-copy h1');if(title)title.textContent='Door crew access.';
   const welcome=$('#authPanel .client-login-card h2');if(welcome)welcome.textContent='Sign in to your assigned event scanner.';
  }else if(accountPurpose==='/organiser'){
   const title=$('#authPanel .client-auth-copy h1');if(title)title.textContent='Your event business starts here.';
   const welcome=$('#authPanel .client-login-card h2');if(welcome)welcome.textContent='Sign in or create an organiser account.';
  }else if(pluginCheckoutReturn(accountPurpose) || accountPurpose==='/client#plugin-affiliates'){
   const checkout=pluginCheckoutReturn(accountPurpose);
   const giveaway=checkout && new URLSearchParams(checkout.split('?')[1]).get('code')==='SBPRODUCER';
   const title=$('#authPanel .client-auth-copy h1');if(title)title.textContent=giveaway?'Claim your free SB COMPLETE bundle.':checkout?'Continue to your SoundBunker plug-ins.':'Join the SoundBunker affiliate programme.';
   const welcome=$('#authPanel .client-login-card h2');if(welcome)welcome.textContent='Create an account or sign in to continue.';
   setMode('signup');
  }else if(accountPurpose==='/client#my-tickets'){
   const title=$('#authPanel .client-auth-copy h1');if(title)title.textContent='All your tickets. One SoundBunker account.';
   const welcome=$('#authPanel .client-login-card h2');if(welcome)welcome.textContent='Sign in to view your event tickets.';
  }
  $('#marketingPreferencesForm').addEventListener('submit',async event=>{
    event.preventDefault();
    const button=$('#saveMarketingPreferences'),status=$('#marketingPreferencesStatus');
    const consent=$('#accountMarketingConsent').checked===true;
    button.disabled=true;status.textContent='Saving your email preference…';
    try{
      const {data:{session}}=await supabaseClient.auth.getSession();
      if(!session)throw Error('Sign in again to update your preferences.');
      const result=await marketingConsentRequest(session,{source:'account',consent});
      status.textContent=result.providerWarning||
       (result.optedIn?'Subscribed to event news and promotions.':'Marketing emails switched off.');
    }catch(error){status.textContent=error.message;}
    finally{button.disabled=false;}
  });
  $('#pluginProfileForm').addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('#pluginProfileSubmit'), status = $('#pluginProfileStatus');
    button.disabled = true;
    status.textContent = 'Saving your details…';
    try {
      await portalApi('/api/client-profile', { fullName: $('#pluginProfileName').value });
      const checkout = pluginCheckoutReturn(new URLSearchParams(location.search).get('next'));
      if (checkout) location.replace(checkout);
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  });
  $('#affiliateJoin').addEventListener('click', event =>
    affiliateAction(event.currentTarget, 'affiliate-join', {}, 'Your referral link is ready.'));
  $('#affiliateCopy').addEventListener('click', async () => {
    const input = $('#affiliateLink');
    try {
      await navigator.clipboard.writeText(input.value);
      $('#affiliateMessage').textContent = 'Referral link copied.';
    } catch {
      input.select();
      $('#affiliateMessage').textContent = 'Copy the selected referral link.';
    }
  });
  $('#affiliatePayoutForm').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const details = { holder: $('#affiliateBankHolder').value, iban: $('#affiliateIban').value };
    if (await affiliateAction($('#affiliatePayoutSubmit'), 'affiliate-payout', details, 'Payout requested. SoundBunker will review your bank transfer.')) form.reset();
  });
  $('#affiliatePayoutRetry').addEventListener('click', event =>
    affiliateAction(event.currentTarget, 'affiliate-payout', { retry: true }, 'Payout request sent.'));
  $('#loginForm').addEventListener('submit', authenticate);
  $('#loginTab').addEventListener('click', () => setMode('login'));
  $('#signupTab').addEventListener('click', () => setMode('signup'));
  $('#forgotPassword').addEventListener('click', forgot);
  $('#signOut').addEventListener('click', signOut);
  $('#myEventTickets')?.addEventListener('click',async event=>{
   const rename=event.target.closest('[data-ticket-rename]')?.dataset.ticketRename;
   const transfer=event.target.closest('[data-ticket-transfer]')?.dataset.ticketTransfer;
   if(rename||transfer){openTicketManage(rename||transfer,transfer?'transfer':'name');return;}
   const id=event.target.closest('[data-copy-ticket]')?.dataset.copyTicket;
   if(!id)return;
   const url=window.soundBunkerTicketLinks?.get(id);if(!url)return;
   try{await navigator.clipboard.writeText(url);$('#ticketMessage').textContent='Ticket link copied. Share it only with the intended attendee.';}
   catch{$('#ticketMessage').textContent='Copy unavailable on this browser. Use WhatsApp or Email to share this ticket.';}
  });
  $('#closeTicketManage').addEventListener('click',()=>$('#ticketManageDialog').close());
  $('#ticketManageForm').addEventListener('submit',async event=>{
   event.preventDefault();
   const form=event.currentTarget,button=$('#submitTicketManage'),action=$('#ticketManageAction').value;
   const ticketId=$('#ticketManageId').value,name=$('#ticketHolderName').value.trim();
   const recipientEmail=$('#ticketRecipientEmail').value.trim();
   if(action==='transfer'&&!confirm('Transfer this ticket to '+recipientEmail+'? The old QR will immediately stop working.'))return;
   button.disabled=true;
   $('#ticketManageStatus').textContent=action==='transfer'?'Moving ticket and invalidating previous QR…':'Saving attendee name…';
   try{
    const result=await portalApi('/api/my-event-ticket-transfer',{action,ticketId,name,recipientEmail});
    $('#ticketManageDialog').close();
    $('#ticketMessage').textContent=action==='transfer'?
      'Ticket transferred to '+recipientEmail+'. The previous QR is invalid.'+(result.emailSent?' Email confirmation sent.':' Email delivery was not confirmed; ask the recipient to check My Tickets.') :
      'Ticket attendee name updated.';
    await loadMyEventTickets();
   }catch(error){$('#ticketManageStatus').textContent=error.message;}
   finally{button.disabled=false;}
  });
  $('#refreshDropbox').addEventListener('click', checkDropbox);
  $('#musicUpload').addEventListener('change', event => uploadFiles(event.target, 'music'));
  $('#photosUpload').addEventListener('change', event => uploadFiles(event.target, 'photos'));
  $('#sessionUpload').addEventListener('change', event => uploadFiles(event.target, 'music', '#sessionUploadStatus'));
  const sessionDropzone = $('#sessionDropzone');
  ['dragenter','dragover'].forEach(name => sessionDropzone.addEventListener(name, event => { event.preventDefault(); if (!$('#sessionUpload').disabled) sessionDropzone.classList.add('dragging'); }));
  ['dragleave','drop'].forEach(name => sessionDropzone.addEventListener(name, event => { event.preventDefault(); sessionDropzone.classList.remove('dragging'); }));
  sessionDropzone.addEventListener('drop', event => { if (!$('#sessionUpload').disabled && event.dataTransfer?.files?.length) uploadFiles($('#sessionUpload'), 'music', '#sessionUploadStatus', event.dataTransfer.files); });
  $('#memberSearch').addEventListener('input', renderInboxMembers);
  $('#markRead').addEventListener('click', async () => {
    try {
      await portalApi('/api/notifications', { ids: $('#markRead').dataset.ids.split(',').filter(Boolean) });
      await loadNotifications();
    } catch (err) { $('#notificationList').textContent = err.message; }
  });
  $('#privateMessageForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (!activePeer) return $('#inboxStatus').textContent = 'Choose a member first.';
    const body = $('#privateMessage').value.trim();
    if (!body) return;
    try {
      await portalApi('/api/inbox', { recipientId: activePeer, body });
      $('#privateMessage').value = '';
      $('#inboxStatus').textContent = 'Message sent.';
      await openThread(activePeer);
    } catch (err) { $('#inboxStatus').textContent = err.message; }
  });
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-peer]');
    if (button) openThread(button.dataset.peer);
  });
  document.addEventListener('change', event => {
    const form = event.target.closest('.client-move-form');
    if (form && event.target.name === 'date') refreshMoveSlots(form);
  });
  document.addEventListener('submit', async event => {
    const form = event.target.closest('.client-move-form');
    if (!form) return;
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      const fields = new FormData(form);
      const result = await portalApi('/api/bookings', { action: 'propose', bookingId: form.dataset.bookingId,
        date: fields.get('date'), time: fields.get('time') });
      $('#bookingStatus').textContent = result.message;
      await loadBookings();
    } catch (err) { $('#bookingStatus').textContent = err.message; }
    finally { button.disabled = false; }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !$('#portalPanel').hidden) {
      supabaseClient.auth.getSession().then(({data:{session}})=>{if(session){loadDeliveryAccess(session);loadProjects(session);loadGalleries(session);}});
      loadNotifications(); loadInbox(); loadBookings(); loadMyEventTickets();
    }
  });
  window.addEventListener('focus', () => refreshDeliveryState());
  $('#deliveryPaymentActions').addEventListener('click', event => {
    const button = event.target.closest('[data-pay-booking]');
    if (button) payDeliveryBalance(button.dataset.payBooking);
    if (event.target.closest('[data-delivery-retry]')) refreshDeliveryState(true);
  });
  setInterval(() => {
    if (!document.hidden && !$('#portalPanel').hidden) { loadNotifications(); loadInbox(); }
  }, 30000);
  setMode('login');
  boot();
});


async function loadInvoices(session){
 const root=document.querySelector('#myInvoices');if(!root)return;
 try{
  const r=await fetch('/api/client-invoices',{headers:{authorization:'Bearer '+session.access_token},cache:'no-store'}),d=await r.json();
  if(!r.ok)throw Error(d.error||'Invoices are temporarily unavailable.');
  root.replaceChildren();
  if(!d.invoices.length)root.textContent='Your invoices will appear here after a payment is processed.';
  for(const invoice of d.invoices){
   const panel=document.createElement('p'),title=document.createElement('strong');title.textContent=(invoice.document_number||invoice.description)+' · '+new Intl.NumberFormat('en-GB',{style:'currency',currency:invoice.currency.toUpperCase()}).format(invoice.amount_cents/100);panel.append(title,document.createElement('br'));
   const balance=invoice.amount_cents-invoice.paid_cents;
   panel.append(document.createTextNode(!invoice.issued?'Invoice being prepared. ':balance>0?'Balance remaining: €'+(balance/100).toFixed(2)+'. ':'Paid in full. '));
   if(invoice.url){const u=new URL(invoice.url);if(u.protocol==='https:'&&u.hostname.endsWith('.invoicexpress.com')&&u.pathname.startsWith('/documents/')){const link=document.createElement('a');link.textContent='View / download invoice ↗';link.href=u.href;link.target='_blank';link.rel='noopener noreferrer';panel.append(link);}}
   if(balance>0&&invoice.pay_url){const u=new URL(invoice.pay_url);if(u.origin==='https://www.soundbunker.pt'&&u.pathname==='/api/invoice-payment'){const pay=document.createElement('a');pay.textContent='Pay remaining balance with Stripe ↗';pay.href=u.href;pay.target='_blank';pay.rel='noopener noreferrer';panel.append(document.createElement('br'),pay);}}
   if(invoice.receipt_url){const u=new URL(invoice.receipt_url);if(u.protocol==='https:'&&u.hostname.endsWith('.invoicexpress.com')&&u.pathname.startsWith('/documents/')){const receipt=document.createElement('a');receipt.textContent='View / download payment receipt ↗';receipt.href=u.href;receipt.target='_blank';receipt.rel='noopener noreferrer';panel.append(document.createElement('br'),receipt);}}
   root.append(panel);
  }
 }catch(error){root.textContent=error.message;}
}
