import { ticketBunkerFrom, ticketBunkerReplyTo, ticketBunkerEmailContent } from './ticketbunker-email-template.js';
import { studioEmailContent } from './email-template.js';

export async function sendStudioEmail(to, subject, body, { brand } = {}) {
  const from = brand === 'ticketbunker' ? ticketBunkerFrom : (process.env.NOTIFICATION_FROM_EMAIL || process.env.RESEND_FROM_EMAIL);
  if (!process.env.RESEND_API_KEY || !from || !to) return { status: 'not configured' };
  try {
    const response = await fetch('https://api.resend.com/emails', { method: 'POST', headers: {
      authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json'
    }, body: JSON.stringify({ from, to: [to], subject, ...(brand === 'ticketbunker' ? ticketBunkerEmailContent(body) : studioEmailContent(body)), ...(brand === 'ticketbunker' ? {reply_to: ticketBunkerReplyTo} : {}) }) });
    return { status: response.ok ? 'sent' : 'failed' };
  } catch { return { status: 'failed' }; }
}

// Stripe can deliver the same event repeatedly. A stable key for each recipient
// lets Resend acknowledge retries without sending a second confirmation.
export async function sendTransactionalEmail({ to, subject, text, key, brand, attachments, artwork }) {
  const from = brand === 'ticketbunker' ? ticketBunkerFrom : (process.env.NOTIFICATION_FROM_EMAIL || process.env.RESEND_FROM_EMAIL);
  if (!process.env.RESEND_API_KEY || !from) throw new Error('Resend email is not configured');
  if (!to) throw new Error('Confirmation recipient is missing');
  const result = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: {
      authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'content-type': 'application/json',
      'Idempotency-Key': key
    },
    body: JSON.stringify({ from, to: [to], subject, ...(attachments?.length?{attachments}:{}), ...(brand === 'ticketbunker' ? ticketBunkerEmailContent(text,artwork) : studioEmailContent(text)), reply_to: brand === 'ticketbunker' ? ticketBunkerReplyTo : 'bookings@soundbunker.pt' })
  });
  if (!result.ok) {const error=new Error(`Resend rejected confirmation (${result.status})`);error.status=result.status;error.retryable=result.status===429||result.status>=500;throw error;}
  return typeof result.json === 'function' ? result.json() : {};
}

const base = () => (process.env.SITE_URL || 'https://www.soundbunker.pt').replace(/\/$/, '');
const studio = () => process.env.BOOKING_NOTIFICATION_EMAIL || 'bookings@soundbunker.pt';
const money = amount => `€${Number(amount || 0).toFixed(2)}`;

export async function sendBookingConfirmations(booking, key = booking.booking_ref) {
  const details = booking.booking_details || {};
  const remoteProduction = !booking.local_date && ['production', 'production-upfront'].includes(booking.service_id);
  const when = booking.local_date ? `${booking.local_date} at ${booking.local_time} (Portugal time)` :
    remoteProduction ? 'Remote project, timing to be agreed by email' : 'No studio appointment required';
  const balance = Math.max(0, Number(booking.total_eur || 0) - Number(booking.paid_eur || 0));
  const summary = `Service: ${booking.service_name}\nWhen: ${when}\nReference: ${booking.booking_ref}\nPaid: ${money(booking.paid_eur)}` +
    (booking.local_date ? `\nBalance due on the day: ${money(balance)}` :
      remoteProduction && balance > 0 ? `\nRemaining balance: ${money(balance)}` : '');
  const tuitionPackage = booking.service_id === 'tuition-track-package';
  const nextStep = tuitionPackage
    ? `Your package includes two two-hour online sessions and one finished track, with the final mix and master.\nThis booking is your FIRST two-hour session. Book your included second session, view setup details and open your private session links here: ${base()}/client#my-tuition\nNo additional payment is due for the second session.\nPlease use headphones. Lofty will agree your connection setup and track brief before the session.`
    : booking.local_date
    ? `Manage your booking: ${base()}/client\nIf you need to move your slot, you can do so more than 24 hours before the session.`
    : `${remoteProduction ? 'We’ll email you to discuss your project and agree the schedule.\n' : ''}Upload your audio using the email address from checkout: ${base()}/client#session-upload`;
  await Promise.all([
    sendTransactionalEmail({ to: booking.customer_email, key: `booking-customer-${key}`, subject: `Your SoundBunker booking is confirmed · ${booking.local_date || booking.booking_ref}`, text: `Hi ${booking.customer_name},\n\nYour booking is confirmed.\n\n${summary}\n\n${nextStep}\n\nSoundBunker Algarve` }),
    sendTransactionalEmail({ to: studio(), key: `booking-studio-${key}`, subject: `New confirmed booking · ${booking.service_name}`, text: `${summary}\n\nCustomer: ${booking.customer_name}\nEmail: ${booking.customer_email}\nPhone: ${details.phone || ''}\nNotes: ${details.notes || ''}\n\nAdmin: ${base()}/admin` })
  ]);
}

export async function sendVoucherConfirmations(checkout, voucher) {
  const metadata = checkout.metadata || {};
  const buyer = checkout.customer_details?.email || checkout.customer_email || metadata.customer_email;
  const download = `${base()}/voucher-success.html?session_id=${encodeURIComponent(checkout.id)}`;
  const summary = `Gift: ${voucher.service_name}\nFor: ${voucher.recipient_name}\nCode: ${voucher.code}\nPaid: ${money(voucher.amount_eur)}\nExpires: ${voucher.expires_at.slice(0, 10)}`;
  await Promise.all([
    sendTransactionalEmail({ to: buyer, key: `voucher-buyer-${checkout.id}`, subject: 'Your SoundBunker gift certificate is ready', text: `Hi ${voucher.purchaser_name || 'there'},\n\nYour gift certificate is ready to download. Open the link below and choose “Print / Save as PDF”.\n\n${download}\n\n${summary}\n\nThe recipient can redeem it at ${base()}/redeem using the code above.\n\nSoundBunker Algarve` }),
    sendTransactionalEmail({ to: studio(), key: `voucher-studio-${checkout.id}`, subject: `Gift certificate purchased · ${voucher.code}`, text: `${summary}\n\nBuyer: ${voucher.purchaser_name} <${buyer}>\nRecipient email: ${voucher.recipient_email || 'Not provided'}\nDownload: ${download}` })
  ]);
}

export async function notifyClient(admin, userId, title, body, url = '/client') {
  const saved = await admin.from('portal_notifications').insert({ user_id: userId, title, body, target_url: url }).select('id').single();
  if (saved.error) throw new Error('Client notification could not be saved');
  let email = 'not configured';
  const profile = await admin.from('profiles').select('email').eq('id', userId).maybeSingle();
  if (profile.data?.email) email = (await sendStudioEmail(profile.data.email, `SoundBunker: ${title}`,
    `${body}\n\nSign in: ${process.env.SITE_URL || 'https://www.soundbunker.pt'}/client`)).status;
  return { inApp: true, email };
}

// This legacy confirmation is exclusively for the zero-value software test flow.
export async function sendTicketBunkerConfirmation({to,key,subject,show,date,venue,tier,attendee,quantity,links,organiserLogo=null,organiserName=null,poster=null}){
 const text='BOOKING CONFIRMED · TICKETBUNKER\n\n€0 SOFTWARE TEST ONLY — NOT VALID ADMISSION TO A REAL EVENT.\n\n'+
  'Hi '+attendee+',\n\nEvent: '+show+'\nWhen: '+date+'\nVenue: '+venue+'\nTicket type: '+tier+'\nAttendee: '+attendee+'\nTickets: '+quantity+'\nPaid: €0 / £0 · TEST\n\n'+
  'Open your test QR tickets:\n'+links.join('\n')+'\n\nChange attendee names or transfer a ticket in My tickets:\nhttps://theticketbunker.com/my-tickets\n\nEach QR can be scanned only once. This software test does not grant public-event admission.';
 return sendTransactionalEmail({brand:'ticketbunker',to,key,subject,text,artwork:{title:show,poster,organiserLogo,organiserName}});
}
