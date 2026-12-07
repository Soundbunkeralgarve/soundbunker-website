import { randomUUID } from 'node:crypto';
import { json,parseJson,safeText } from './lib/http.js';
import { requireUser } from './lib/supabase-auth.js';
import { sendTransactionalEmail } from './lib/notify.js';
import { projectInput,sessionInput,sessionPublic,belongsToClient,tuitionServices,stages,uuid } from './lib/tuition.js';
const base='https://www.soundbunker.pt';
const projectFields='id,user_id,title,daw,experience,session_choice,workflow,goals,reference_notes,availability,midi_keyboard,stage,tutor_notes,created_at,updated_at,studio_notified';
async function alertStudio(ctx,project){
 const profile=ctx.profile||{};
 try{
  await sendTransactionalEmail({to:process.env.BOOKING_NOTIFICATION_EMAIL||'bookings@soundbunker.pt',
   subject:`One-to-one request · ${project.title}`,key:`tuition-request-${project.id}`,
   text:`New one-to-one track brief\n\nClient: ${profile.full_name||ctx.user.email}\nProject: ${project.title}\nDAW: ${project.daw}\nExperience: ${project.experience}\nSession: ${project.session_choice}\nWorkflow: ${project.workflow}\n\nGoals:\n${project.goals}\n\nReferences:\n${project.reference_notes}\n\nAvailability: ${project.availability}\n\nReview privately: ${base}/admin#tuition`});
  const saved=await ctx.admin.from('tuition_projects').update({studio_notified:true}).eq('id',project.id);
  return !saved.error;
 }catch{return false;}
}
export default async function handler(req,res){
 if(!['GET','POST'].includes(req.method))return json(res,{error:'Method not allowed'},405);
 const ctx=await requireUser(req);
 if(ctx.error)return json(res,{error:ctx.error},ctx.status);
 if(!ctx.user.email_confirmed_at||!ctx.user.email)return json(res,{error:'Verify your account email first.'},403);
 const adminMode=ctx.profile?.role==='admin';
 const url=new URL(req.url,base);
 const scope=url.searchParams.get('scope');
 if(scope==='admin'&&!adminMode)return json(res,{error:'Admin access required'},403);
 try{
  if(req.method==='GET'){
   const all=scope==='admin';
   let query=ctx.admin.from('tuition_projects').select(projectFields).order('created_at',{ascending:false}).limit(100);
   if(!all)query=query.eq('user_id',ctx.user.id);
   const projects=await query;if(projects.error)throw Error('Your one-to-one projects are temporarily unavailable.');
   const ids=projects.data.map(p=>p.id);
   const sessions=ids.length?await ctx.admin.from('tuition_sessions').select('*').in('project_id',ids).order('created_at',{ascending:false}).limit(500):{data:[]};
   if(sessions.error)throw Error('Your session details are temporarily unavailable.');
   let bookingQuery=ctx.admin.from('bookings').select('id,user_id,customer_email,customer_name,service_name,service_id,status,start_at,end_at,created_at,total_eur,paid_eur').in('service_id',tuitionServices).in('status',['confirmed','needs_attention','rescheduling']).order('created_at',{ascending:false}).limit(500);
   if(!all)bookingQuery=bookingQuery.eq('user_id',ctx.user.id);
   const bookings=await bookingQuery;if(bookings.error)throw Error('Your bookings are temporarily unavailable.');
   const byId=new Map(bookings.data.map(b=>[b.id,b]));
   const roots=bookings.data.filter(b=>b.service_id==='tuition-track-package').map(b=>b.id);
   const followups=roots.length?await ctx.admin.from('tuition_package_followups').select('package_booking_id,second_booking_id').in('package_booking_id',roots):{data:[]};
   if(followups.error)throw Error('Could not check included sessions.');
   let profiles={data:[]};
   if(all&&projects.data.length){profiles=await ctx.admin.from('profiles').select('id,full_name,email').in('id',[...new Set(projects.data.map(p=>p.user_id))]);if(profiles.error)throw Error('Could not load client names.');}
   const names=new Map(profiles.data.map(p=>[p.id,p.full_name||p.email]));
   return json(res,{projects:projects.data.map(p=>({...p,...(all?{client_name:names.get(p.user_id)||''}:{})})),sessions:sessions.data.map(s=>sessionPublic(s,byId.get(s.booking_id))),bookings:bookings.data,followups:followups.data,admin:all});
  }
  const input=await parseJson(req).catch(()=>null);if(!input)return json(res,{error:'Invalid request'},400);
  if(input.action==='request'){
   let fields;try{fields=projectInput(input);}catch(error){return json(res,{error:error.message},400);}
   const id=uuid.test(String(input.id||''))?input.id:randomUUID();
   const existing=await ctx.admin.from('tuition_projects').select(projectFields).eq('id',id).eq('user_id',ctx.user.id).maybeSingle();
   if(existing.error)throw Error('Could not check your project.');
   if(existing.data)return json(res,{project:existing.data,studioNotified:existing.data.studio_notified,saved:true});
   const recent=await ctx.admin.from('tuition_projects').select('id',{count:'exact',head:true}).eq('user_id',ctx.user.id).gte('created_at',new Date(Date.now()-86400000).toISOString());
   if(recent.error)throw Error('Could not check your requests.');
   if(recent.count>=5)return json(res,{error:'You have sent several briefs today. Manage your existing projects in your client area.'},429);
   const saved=await ctx.admin.from('tuition_projects').insert({id,user_id:ctx.user.id,...fields}).select(projectFields).single();
   if(saved.error)throw Error('Your brief could not be saved. Try again.');
   const studioNotified=await alertStudio(ctx,saved.data);
   return json(res,{project:saved.data,studioNotified,saved:true},201);
  }
  if(!adminMode)return json(res,{error:'Admin access required'},403);
  if(!uuid.test(String(input.project_id||'')))return json(res,{error:'Choose a project'},400);
  const found=await ctx.admin.from('tuition_projects').select(projectFields).eq('id',input.project_id).maybeSingle();
  if(found.error||!found.data)return json(res,{error:'Project not found'},404);
  const project=found.data;
  if(input.action==='retry_alert')return json(res,{studioNotified:await alertStudio(ctx,project)});
  if(input.action==='update_project'){
   if(!stages.includes(input.stage))return json(res,{error:'Choose a valid production stage'},400);
   const saved=await ctx.admin.from('tuition_projects').update({stage:input.stage,tutor_notes:safeText(input.tutor_notes,4000),updated_at:new Date().toISOString()}).eq('id',project.id).select(projectFields).single();
   if(saved.error)throw Error('Could not save the project update.');
   return json(res,{project:saved.data});
  }
  if(input.action!=='save_session'||!uuid.test(String(input.booking_id||'')))return json(res,{error:'Choose a confirmed tuition booking'},400);
  const bookingResult=await ctx.admin.from('bookings').select('id,user_id,customer_email,status,service_id').eq('id',input.booking_id).maybeSingle();
  const profileResult=await ctx.admin.from('profiles').select('email').eq('id',project.user_id).maybeSingle();
  const booking=bookingResult.data;
  if(bookingResult.error||profileResult.error)throw Error('Could not verify the booking.');
  if(!booking||!tuitionServices.includes(booking.service_id)||booking.status!=='confirmed'||!belongsToClient(booking,project,profileResult.data?.email))
   return json(res,{error:'Use a confirmed one-to-one booking belonging to this client.'},409);
  let fields;try{fields=sessionInput(input);}catch(error){return json(res,{error:error.message},400);}
  const previous=await ctx.admin.from('tuition_sessions').select('id,project_id').eq('booking_id',booking.id).maybeSingle();
  if(previous.error)throw Error('Could not check the session.');
  if(previous.data&&previous.data.project_id!==project.id)return json(res,{error:'This booking is already assigned to another project.'},409);
  const saved=await ctx.admin.from('tuition_sessions').upsert({...(previous.data?{id:previous.data.id}:{}),project_id:project.id,booking_id:booking.id,...fields,updated_at:new Date().toISOString()},{onConflict:'booking_id'}).select('*').single();
  if(saved.error)throw Error('Could not save this session.');
  return json(res,{session:saved.data});
 }catch(error){console.error('Tuition request failed',error.message);return json(res,{error:'Your one-to-one area is temporarily unavailable. Please try again.'},503);}
}
