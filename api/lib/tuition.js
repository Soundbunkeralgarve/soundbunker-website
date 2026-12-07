import { safeText } from './http.js';
export const tuitionServices = ['tuition-track-package', 'tuition-package-second'];
export const stages = ['requested','idea','production','arrangement','mixing','mastering','finished'];
export const choices = ['two_sessions'];
export const workflows = ['client_daw','lofty_daw','unsure'];
export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function projectInput(input) {
 const result = {title:safeText(input.title,120),daw:safeText(input.daw,80),
  experience:safeText(input.experience,20),session_choice:safeText(input.session_choice,20),
  workflow:safeText(input.workflow,20),goals:safeText(input.goals,2000),
  reference_notes:safeText(input.references,1000),availability:safeText(input.availability,250),midi_keyboard:safeText(input.midi_keyboard,120)};
 if(!result.title||!result.daw||!result.goals||!['beginner','intermediate','advanced'].includes(result.experience)||
  !choices.includes(result.session_choice)||!workflows.includes(result.workflow)||input.terms!==true)
  throw Error('Complete your project details and accept the booking terms.');
 return result;
}
export function sessionUrl(value,kind) {
 const text=safeText(value,1500);
 if(!text)return '';
 let url;try{url=new URL(text);}catch{throw Error('Use a full HTTPS link.');}
 if(url.protocol!=='https:'||url.username||url.password||url.port)throw Error('Use a full HTTPS link without embedded credentials.');
 const host=url.hostname.toLowerCase();
 const under=domain=>host===domain||host.endsWith('.'+domain);
 if(kind==='meeting'&&!['zoom.us','zoom.com','meet.google.com','teams.microsoft.com','teams.live.com'].some(under))
  throw Error('Use a Zoom, Google Meet or Microsoft Teams meeting link.');
 if(kind==='audio'&&!['audiomovers.com','audiomovers.business'].some(under))
  throw Error('Use your Audiomovers LISTENTO listening link.');
 if(kind==='recording'&&!['dropbox.com','dropboxusercontent.com','drive.google.com','zoom.us','zoom.com'].some(under))
  throw Error('Use a private Dropbox, Google Drive or Zoom recording link.');
 return url.href;
}
export function sessionInput(input) {
 const value={topic:safeText(input.topic,160),meeting_url:sessionUrl(input.meeting_url,'meeting'),
  audio_url:sessionUrl(input.audio_url,'audio'),recording_url:sessionUrl(input.recording_url,'recording'),
  recording_consent:input.recording_consent===true,session_notes:safeText(input.session_notes,4000),
  next_steps:safeText(input.next_steps,2000),completed:input.completed===true};
 if(value.recording_url&&!value.recording_consent)throw Error('Confirm that everyone agreed to recording before sharing it.');
 return value;
}
export function belongsToClient(booking,project,email) {
 return booking?.user_id===project.user_id || (!booking?.user_id && booking?.customer_email?.toLowerCase()===email?.toLowerCase());
}
export function sessionPublic(session,booking) {
 const active=booking?.status==='confirmed';
 return {...session,meeting_url:active?session.meeting_url:'',audio_url:active?session.audio_url:'',
  booking:booking?{id:booking.id,service_name:booking.service_name,start_at:booking.start_at,end_at:booking.end_at,status:booking.status}:null};
}

// A confirmed package can attach its session to the client's saved brief.
export async function linkTuitionBooking(db,booking) {
 const projectId=booking.booking_details?.tuition_project_id;
 if(!tuitionServices.includes(booking.service_id)||booking.status!=='confirmed'||!uuid.test(String(projectId||'')))return;
 const project=await db.from('tuition_projects').select('id,user_id').eq('id',projectId).eq('user_id',booking.user_id).maybeSingle();
 if(project.error)throw Error('Could not check the tuition brief.');
 if(!project.data)throw Error('The tuition booking brief does not belong to this client.');
 const saved=await db.from('tuition_sessions').upsert({project_id:projectId,booking_id:booking.id,topic:booking.service_name},{onConflict:'booking_id',ignoreDuplicates:true});
 if(saved.error)throw Error('Could not attach the tuition session.');
}
