(() => {
 const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const labels={requested:'Brief received',idea:'Finding the idea',production:'Building the track',arrangement:'Shaping the arrangement',mixing:'Mixing',mastering:'Mastering',finished:'Finished track'};
 const when=value=>value?new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):'Time to be confirmed';
 const join=(url,label)=>url?`<a class="button button-outline" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`:'';
 let request,adminMode=false,lastData;
 const target=()=>document.querySelector(adminMode?'#tuitionAdmin':'#tuitionProjects');
 async function load(api,isAdmin=false){
  request=api;adminMode=isAdmin;const root=target();if(!root)return;
  root.textContent='Loading Learn & Produce projects…';
  try{lastData=await request('/api/tuition'+(adminMode?'?scope=admin':''));render(lastData);}catch(error){root.textContent=error.message;}
 }
 function sessionCard(session){
  const active=session.booking?.status==='confirmed';
  return `<article class="tuition-session-card"><h4>${escape(session.topic||session.booking?.service_name||'Session with Lofty')}</h4><p>${escape(when(session.booking?.start_at))} · ${escape(session.completed?'Completed':active?'Confirmed':session.booking?.status||'Check booking')}</p><div class="tuition-actions">${join(session.meeting_url,'Join video session')}${join(session.audio_url,'Listen to studio audio')}${session.recording_consent?join(session.recording_url,'Watch session recording'):''}</div>${active&&!session.meeting_url?'<p>Your session links will appear here once Lofty has prepared the connection.</p>':''}${session.session_notes?`<h4>Session notes</h4><p>${escape(session.session_notes)}</p>`:''}${session.next_steps?`<h4>Before next time</h4><p>${escape(session.next_steps)}</p>`:''}</article>`;
 }
 function followupCard(booking,data){
  const linked=data.followups?.find(f=>f.package_booking_id===booking.id);
  const second=linked&&data.bookings.find(b=>b.id===linked.second_booking_id);
  const eligible=booking.status==='confirmed'&&Number(booking.paid_eur)>=Number(booking.total_eur);
  return `<article class="tuition-session-card"><h3>Your Learn & Produce package</h3><p>${escape(booking.customer_name||'')} · First session: ${escape(when(booking.start_at))}<br>${escape(booking.status)} · Finished mix and master included</p>${second&&['confirmed','rescheduling','needs_attention'].includes(second.status)?`<p><strong>Second session:</strong> ${escape(when(second.start_at))} · ${escape(second.status)} · Included in your package</p>`:eligible?`<form class="tuition-followup-form" data-package="${escape(booking.id)}"><p><strong>Book your included second two-hour session.</strong> No additional payment. Choose a time after your first session.</p><label>Date<input type="date" name="date" min="${escape(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Lisbon'}).format(new Date()))}" required></label><label>Time (Portugal)<select name="time" required disabled><option value="">Choose a date first</option></select></label><button class="button" type="submit" disabled>Confirm included second session</button><p role="status" aria-live="polite"></p></form>`:'<p>Your booking needs checking before the included second session can be reserved.</p>'}</article>`;
 }
 function render(data){
  const root=target();if(!root)return;
  let html='';
  if(!adminMode){
   html=data.bookings.filter(b=>b.service_id==='tuition-track-package').map(b=>followupCard(b,data)).join('');
   html+='<p>Session dates below use your device’s local time. Booking time selectors use Portugal time.</p>';
  }
  html+=data.projects.map(project=>{
   const sessions=data.sessions.filter(s=>s.project_id===project.id);
   const bookings=data.bookings.filter(b=>b.user_id===project.user_id&&b.status==='confirmed'&&(!data.sessions.some(s=>s.booking_id===b.id)||sessions.some(s=>s.booking_id===b.id)));
   return `<article class="tuition-session-card"><p class="tuition-stage">${escape(labels[project.stage]||project.stage)}</p><h3>${escape(project.title)}</h3><p>${escape(project.daw)} · ${escape(project.experience)} · ${escape(project.workflow==='lofty_daw'?'Online in Lofty’s Cubase project':project.workflow==='client_daw'?'Work in my own DAW':'Setup to agree')}</p>${adminMode?`<p>Client: ${escape(data.bookings.find(b=>b.user_id===project.user_id)?.customer_name||project.client_name||project.user_id)}</p>`:''}<details><summary>Your track brief</summary><p>${escape(project.goals)}</p>${project.midi_keyboard?`<p>MIDI keyboard: ${escape(project.midi_keyboard)}</p>`:''}<p>${escape(project.reference_notes)}</p><p>Availability: ${escape(project.availability||'To agree')}</p></details>${project.tutor_notes?`<h4>From Lofty</h4><p>${escape(project.tutor_notes)}</p>`:''}${sessions.map(sessionCard).join('')}${adminMode?adminForms(project,bookings,sessions):'<p><a href="/client#session-upload">Upload demos and project files</a> · <a href="/client#my-files">Open finished music</a></p>'}</article>`;
  }).join('');
  if(!data.projects.length)html+='<p>No track briefs yet. <a href="/one-to-one#start">Start a track with Lofty</a>.</p>';
  if(adminMode)html='<p>Two two-hour sessions + one finished mix and master · €400 including VAT. Clients book their first session through the site, then their included second session from their account.</p>'+html;
  root.innerHTML=html;
  root.onchange=change;root.onsubmit=submit;root.onclick=click;
 }
 function adminForms(project,bookings,sessions){
  return `<details class="tuition-admin-section"><summary>Manage project and session links</summary><form class="tuition-admin-form" data-tuition-action="update_project" data-project="${escape(project.id)}"><label>Track stage<select name="stage">${Object.entries(labels).map(([key,label])=>`<option value="${key}" ${project.stage===key?'selected':''}>${label}</option>`).join('')}</select></label><label>Notes for the client<textarea name="tutor_notes" maxlength="4000">${escape(project.tutor_notes)}</textarea></label><button class="solid-btn" type="submit">Save project notes</button><p role="status"></p></form>${!project.studio_notified?`<button class="small-btn" data-tuition-retry="${escape(project.id)}">Retry studio email alert</button>`:''}${bookings.map(booking=>{
   const session=sessions.find(s=>s.booking_id===booking.id)||{};
   return `<form class="tuition-admin-form tuition-session-card" data-tuition-action="save_session" data-project="${escape(project.id)}" data-booking="${escape(booking.id)}"><h4>${escape(booking.service_name)} · ${escape(when(booking.start_at))}</h4><label>Session focus<input name="topic" maxlength="160" value="${escape(session.topic)}"></label><label>Zoom / video meeting link<input name="meeting_url" type="url" maxlength="1500" value="${escape(session.meeting_url)}" placeholder="https://…"></label><label>LISTENTO audio listening link<input name="audio_url" type="url" maxlength="1500" value="${escape(session.audio_url)}" placeholder="https://…"></label><label>Session notes<textarea name="session_notes" maxlength="4000">${escape(session.session_notes)}</textarea></label><label>Next steps<textarea name="next_steps" maxlength="2000">${escape(session.next_steps)}</textarea></label><label>Private session recording (optional)<input name="recording_url" type="url" maxlength="1500" value="${escape(session.recording_url)}"></label><label><span><input type="checkbox" name="recording_consent" ${session.recording_consent?'checked':''}> Everyone agreed to recording and sharing it privately</span></label><label><span><input type="checkbox" name="completed" ${session.completed?'checked':''}> Session completed</span></label><button class="solid-btn" type="submit">Save private session details</button><p role="status"></p></form>`;
  }).join('')}${!bookings.length?'<p>No confirmed Learn & Produce booking for this client yet. Links can be added once payment and booking are confirmed.</p>':''}</details>`;
 }
 async function change(event){
  const form=event.target.closest('.tuition-followup-form');if(!form)return;
  const button=form.querySelector('button');const status=form.querySelector('[role=status]');
  if(event.target.name==='time'){button.disabled=!form.elements.time.value;return;}
  if(event.target.name!=='date')return;
  const select=form.elements.time;select.replaceChildren(new Option('Checking available times…',''));select.disabled=true;button.disabled=true;
  const date=form.elements.date.value;if(!date)return;
  const version=crypto.randomUUID();form.dataset.query=version;
  try{
   const result=await request('/api/tuition-followup?'+new URLSearchParams({package_id:form.dataset.package,date}));
   if(form.dataset.query!==version)return;
   if(result.confirmed){await load(request,adminMode);return;}
   select.replaceChildren(new Option(result.slots.length?'Choose a time':'No times available',''),...result.slots.map(time=>new Option(time,time)));select.disabled=!result.slots.length;status.textContent='';
  }catch(error){if(form.dataset.query===version){select.replaceChildren(new Option('Could not check availability',''));status.textContent=error.message;}}
 }
 async function submit(event){
  const form=event.target.closest('.tuition-followup-form,.tuition-admin-form');if(!form)return;
  event.preventDefault();event.stopPropagation();if(!form.reportValidity())return;
  const button=form.querySelector('button[type=submit]'),status=form.querySelector('[role=status]');button.disabled=true;status.textContent='Saving…';
  try{
   const input=Object.fromEntries(new FormData(form));
   let result;
   if(form.matches('.tuition-followup-form'))result=await request('/api/tuition-followup',{...input,package_id:form.dataset.package});
   else result=await request('/api/tuition',{...input,action:form.dataset.tuitionAction,project_id:form.dataset.project,booking_id:form.dataset.booking,
    recording_consent:form.elements.recording_consent?.checked===true,completed:form.elements.completed?.checked===true});
   await load(request,adminMode);
   const notice=document.createElement('p');notice.setAttribute('role','status');notice.textContent=result.confirmed?'Your included second session is confirmed. No additional payment.':'Saved. The client can see the update in their Learn & Produce area.';target().prepend(notice);
  }catch(error){status.textContent=error.message;button.disabled=false;}
 }
 async function click(event){
  const button=event.target.closest('[data-tuition-retry]');if(!button)return;
  button.disabled=true;
  try{const result=await request('/api/tuition',{action:'retry_alert',project_id:button.dataset.tuitionRetry});button.textContent=result.studioNotified?'Studio notified':'Email still pending — request remains saved';}catch(error){button.textContent=error.message;}finally{button.disabled=false;}
 }
 window.SBTuition={load};
})();
