import { json,parseJson } from './lib/http.js';
import { requireUser } from './lib/supabase-auth.js';
import { getSession,isIsoDate } from './lib/catalog.js';
import { bookingInstant } from './lib/booking-time.js';
import { openSlots } from './lib/slot-availability.js';
import { createCalendarEvent,findCalendarEvent } from './lib/google-calendar.js';
import { sendTransactionalEmail } from './lib/notify.js';
import { uuid,linkTuitionBooking } from './lib/tuition.js';
export default async function handler(req,res){
 if(!['GET','POST'].includes(req.method))return json(res,{error:'Method not allowed'},405);
 const ctx=await requireUser(req);if(ctx.error)return json(res,{error:ctx.error},ctx.status);
 if(!ctx.user.email_confirmed_at)return json(res,{error:'Verify your email first.'},403);
 const url=new URL(req.url,'https://www.soundbunker.pt');
 const input=req.method==='POST'?await parseJson(req).catch(()=>null):Object.fromEntries(url.searchParams);
 if(!input||!uuid.test(String(input.package_id||'')))return json(res,{error:'Choose your paid track package.'},400);
 const rootResult=await ctx.admin.from('bookings').select('*').eq('id',input.package_id).eq('user_id',ctx.user.id).maybeSingle();
 const root=rootResult.data;
 if(rootResult.error)return json(res,{error:'Could not check your package.'},503);
 if(!root||root.service_id!=='tuition-track-package'||root.status!=='confirmed'||!root.stripe_session_id||!(Number(root.total_eur)>0)||Number(root.paid_eur)<Number(root.total_eur))
  return json(res,{error:'A fully paid, confirmed track package is required.'},403);
 const followup=await ctx.admin.from('tuition_package_followups').select('second_booking_id').eq('package_booking_id',root.id).maybeSingle();
 if(followup.error)return json(res,{error:'Could not check your included session.'},503);
 const existing=followup.data?await ctx.admin.from('bookings').select('*').eq('id',followup.data.second_booking_id).maybeSingle():{data:null};
 if(existing.error)return json(res,{error:'Could not check your included session.'},503);
 if(['confirmed','rescheduling'].includes(existing.data?.status))return json(res,{confirmed:true,booking:existing.data});
 if(!isIsoDate(input.date))return json(res,{error:'Choose a valid date.'},400);
 try{
  const session=getSession('tuition-package-second');
  const slots=(await openSlots(input.date,session,ctx.admin)).filter(time=>Date.parse(bookingInstant(input.date,time))>Date.parse(root.start_at));
  if(req.method==='GET')return json(res,{slots});
  if(!slots.includes(input.time)&&!(existing.data?.status==='pending'&&existing.data.local_date===input.date&&existing.data.local_time===input.time&&Date.parse(existing.data.expires_at)>Date.now()))
   return json(res,{error:'That time is no longer available. Choose another.'},409);
  const reserved=await ctx.admin.rpc('reserve_tuition_followup',{p_package:root.id,p_user:ctx.user.id,p_date:input.date,p_time:input.time});
  if(reserved.error)return json(res,{error:'Your included session could not be reserved. Refresh your sessions or contact the studio.'},409);
  const child=reserved.data;
  if(child.status==='confirmed')return json(res,{confirmed:true,booking:child});
  let calendar;
  try{
   calendar=await createCalendarEvent({date:child.local_date,start:child.local_time,hours:'2',service_name:child.service_name,
    customer_name:root.customer_name,customer_email:root.customer_email,phone:root.booking_details?.phone||'',
    notes:`Included in paid track package ${root.booking_ref}. No additional payment.`,total:'0',deposit:'0',paid_now:'0'},child.booking_ref);
  }catch{
   // Recover uncertain calendar creation using its deterministic event ID.
   try{calendar=await findCalendarEvent(child.booking_ref);}catch{}
  }
  if(!calendar?.id)return json(res,{error:'Your time is held while the studio calendar reconnects. Retry the same date and time; no extra payment will be taken.'},503);
  const result=await ctx.admin.rpc('confirm_tuition_followup',{p_package:root.id,p_user:ctx.user.id,p_booking:child.id,p_calendar:calendar.id});
  if(result.error){await ctx.admin.from('bookings').update({status:'needs_attention'}).eq('id',child.id).in('status',['pending','expired','fulfilling']);return json(res,{error:'Your calendar entry needs checking. Contact the studio before choosing another time. No additional payment is due.'},503);}
  await linkTuitionBooking(ctx.admin,result.data);
  let emailSent=false;
  try{
   const text=`Your second two-hour session with Lofty is confirmed for ${child.local_date} at ${child.local_time} (Portugal time).\n\nThis session is included in your €400 track package. No additional payment is due.\n\nSession links, notes and files: https://www.soundbunker.pt/client#my-tuition`;
   await sendTransactionalEmail({to:root.customer_email,subject:'Your included session with Lofty is confirmed',text,key:`tuition-followup-client-${child.id}`});
   await sendTransactionalEmail({to:process.env.BOOKING_NOTIFICATION_EMAIL||'bookings@soundbunker.pt',subject:`Second Lofty session · ${root.customer_name}`,text,key:`tuition-followup-studio-${child.id}`});
   emailSent=true;
  }catch{}
  return json(res,{confirmed:true,booking:result.data,emailSent});
 }catch(error){console.error('Tuition follow-up failed',error.message);return json(res,{error:'Session availability is temporarily unavailable. Please try again.'},503);}
}
