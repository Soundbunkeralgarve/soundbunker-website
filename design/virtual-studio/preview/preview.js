/* Standalone visual prototype. All session activity is local demo state. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const assetURL = name => window.STUDIO_ASSETS?.[name] || `../assets/${name}`;
  const people = [
    {id:'alex',name:'Alex',role:'Producer',initial:'A',image:'participant-01.webp'},
    {id:'maya',name:'Maya',role:'Singer',initial:'M',image:'participant-02.webp'},
    {id:'nia',name:'Nia',role:'Songwriter',initial:'N',image:'participant-03.webp'},
    {id:'jonah',name:'Jonah',role:'Guitarist',initial:'J',image:'participant-04.webp'}
  ];
  const rooms = {
    control:{crumb:'Control Room',heading:'A place to make it happen.',title:'Control Room',eyebrow:'YOUR SHARED PRODUCTION SPACE',description:'Good ideas deserve a great room.',image:'control-room.webp',material:'Walnut / graphite / warm light',action:'See the session desk',activity:'control'},
    writing:{crumb:'Writing Room',heading:'Find the next great line.',title:'Writing Room',eyebrow:'IDEAS LIVE HERE',description:'A little space. A fresh perspective.',image:'writing-room.webp',material:'Soft daylight / paper / oak',action:'Open the writing desk',activity:'writing'},
    live:{crumb:'Live Room',heading:'Be in the moment.',title:'Live Room',eyebrow:'MAKE THE PERFORMANCE YOURS',description:'Your voice. Your instrument. Your space.',image:'live-room.webp',material:'Acoustic timber / warm copper',action:'Explore the takes',activity:'live'},
    lounge:{crumb:'Lounge',heading:'Better things happen together.',title:'The Lounge',eyebrow:'THE SPACE BETWEEN TAKES',description:'Talk it through. Try something new.',image:'collaboration-lounge.webp',material:'Soft seating / warm light / good company',action:'Share an idea',activity:'lounge'}
  };
  const tracks = [
    {id:'vocal',name:'Maya / Vocal',source:'Performance · input 01',color:'#bca5e1',armed:true,muted:false,level:78,seed:3},
    {id:'guitar',name:'Jonah / Guitar',source:'Performance · input 02',color:'#d2b88e',armed:false,muted:false,level:70,seed:9},
    {id:'keys',name:'Alex / Keys',source:'Performance · input 03',color:'#8fc4bd',armed:false,muted:false,level:64,seed:15},
    {id:'return',name:'Studio return',source:'Guide feed · mix-minus',color:'#8eacc2',armed:false,muted:false,level:62,seed:23}
  ];
  const messages = [
    {person:'maya',time:'10:32',text:'I’ve got a chorus idea. Can we try it soft first?'},
    {person:'jonah',time:'10:33',text:'Yes. I’ll leave some space on the guitar.'},
    {person:'alex',time:'10:34',text:'Love that. Let’s find the feel before we record.'}
  ];
  let room='control',engineer='alex',camera=true,talkback=false,playing=false,recording=false,seconds=0,timer=null,toastTimer=null,setupStep=0;
  let mobileView='room',panel='chat',handoverTarget=null;
  const svg = name => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
  function notify(message){$('toast').textContent=message;$('toast').classList.add('is-visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('is-visible'),4200);}
  function renderCameras(){
    $('cameraWall').replaceChildren();
    for(const person of people){
      const card=document.createElement('article');card.className='camera-card'+(person.id==='alex'?' self-camera':'');
      const fallback=document.createElement('span');fallback.className='camera-fallback';fallback.textContent=person.initial;card.append(fallback);
      const image=document.createElement('img');image.src=assetURL(person.image);image.alt=`Fictional ${person.role.toLowerCase()} ${person.name} in a camera-view concept`;image.decoding='async';image.addEventListener('load',()=>card.classList.add('has-image'));card.append(image);
      const label=document.createElement('div');label.className='camera-label';
      const name=document.createElement('span');name.textContent=person.name+(person.id==='alex'?' · You':'');const role=document.createElement('small');role.textContent=person.role;name.append(role);label.append(name);
      const status=document.createElement('span');status.className='camera-role';status.dataset.person=person.id;status.textContent=person.id===engineer?'ENGINEER':'PREVIEW';label.append(status);card.append(label);
      const expand=document.createElement('button');expand.className='camera-expand';expand.type='button';expand.setAttribute('aria-label',`Expand ${person.name}’s fictional camera view`);expand.innerHTML=svg('expand');expand.addEventListener('click',()=>{$('expandedCamera').src=assetURL(person.image);$('expandedCamera').alt=`Expanded fictional camera view of ${person.name}`;$('expandedCameraName').textContent=person.name;$('cameraDialog').showModal();});card.append(expand);
      $('cameraWall').append(card);
    }
  }
  function renderCompactCameras(){
    $('compactCameraPeople').replaceChildren();
    for(const person of people){
      const button=document.createElement('button');button.type='button';button.className='compact-camera-person';button.dataset.compactPerson=person.id;
      const avatar=document.createElement('span');avatar.className='compact-camera-avatar';const image=document.createElement('img');image.src=assetURL(person.image);image.alt='';image.decoding='async';avatar.append(image);const initial=document.createElement('span');initial.className='compact-camera-initial';initial.textContent=person.initial;avatar.append(initial);
      const name=document.createElement('span');name.className='compact-camera-name';name.textContent=person.name;button.append(avatar,name);button.addEventListener('click',()=>{if(person.id==='alex'&&!camera)return;$('expandedCamera').src=assetURL(person.image);$('expandedCamera').alt=`Expanded fictional camera view of ${person.name}`;$('expandedCameraName').textContent=person.name;$('cameraDialog').showModal();});$('compactCameraPeople').append(button);
    }
    syncCompactCameras();
  }
  function syncCompactCameras(){
    for(const button of document.querySelectorAll('[data-compact-person]')){
      const person=people.find(p=>p.id===button.dataset.compactPerson),off=person.id==='alex'&&!camera;button.classList.toggle('is-off',off);button.classList.toggle('is-engineer',person.id===engineer);button.disabled=off;button.setAttribute('aria-label',off?`${person.name}: camera preview off`:`Expand ${person.name}’s fictional camera view${person.id===engineer?', engineer':''}`);
    }
  }
  function initializeCameraStrip(){
    const area=document.querySelector('.cameras-section'),strip=$('compactCameraStrip');let scheduled=false;
    function update(){scheduled=false;const collapsed=area.getBoundingClientRect().bottom<=0;strip.hidden=!collapsed;document.body.classList.toggle('camera-collapsed',collapsed);}
    function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(update);}}
    if('IntersectionObserver' in window)new IntersectionObserver(schedule,{threshold:[0,1]}).observe(area);
    addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);update();
    $('returnToCameras').addEventListener('click',()=>area.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'}));
    document.addEventListener('focusin',event=>{if(strip.hidden||!event.target.matches('textarea,input,button,select,a'))return;const rect=event.target.getBoundingClientRect(),bottom=strip.getBoundingClientRect().bottom;if(rect.top>=0&&rect.top<bottom+12)scrollBy({top:rect.top-bottom-16,behavior:'auto'});});
  }
  function wave(seed){
    let top=[],bottom=[];const width=350,mid=22;
    for(let i=0;i<116;i++){const x=i*width/115;const envelope=Math.max(.08,Math.sin(i*.05+seed*.1)*.5+.5);const v=2+Math.abs(Math.sin(i*1.7+seed)*Math.cos(i*.37+seed*.8))*17*envelope;top.push(`${x.toFixed(2)},${(mid-v).toFixed(2)}`);bottom.unshift(`${x.toFixed(2)},${(mid+v).toFixed(2)}`);}
    return `<svg viewBox="0 0 350 44" preserveAspectRatio="none" aria-hidden="true"><path d="M${top.join(' L')} L${bottom.join(' L')} Z" fill="currentColor" stroke="none" style="color:var(--track-color)"/></svg>`;
  }
  function renderTracks(){
    $('trackList').replaceChildren();
    for(const track of tracks){
      const row=document.createElement('article');row.className='track-row'+(track.armed?' is-armed':'')+(track.muted?' is-muted':'');row.style.setProperty('--track-color',track.color);row.dataset.track=track.id;
      row.innerHTML=`<div class="track-info"><span class="track-accent"></span><div><strong>${track.name}</strong><small>${track.source}</small></div></div><div class="track-wave" aria-label="Static example waveform">${wave(track.seed)}</div><div class="track-controls"><button class="arm-button" type="button" aria-pressed="${track.armed}" aria-label="${track.armed?'Disarm':'Arm'} ${track.name} in preview"></button><button class="mute-button" type="button" aria-pressed="${track.muted}" aria-label="${track.muted?'Unmute':'Mute'} ${track.name} in preview">M</button><input class="track-level" type="range" min="0" max="100" value="${track.level}" aria-label="Preview level for ${track.name}"></div>`;
      row.querySelector('.arm-button').addEventListener('click',()=>{track.armed=!track.armed;renderTracks();document.querySelector(`[data-track="${track.id}"] .arm-button`)?.focus();notify(`${track.name} ${track.armed?'armed':'disarmed'} in the design preview.`);});
      row.querySelector('.mute-button').addEventListener('click',()=>{track.muted=!track.muted;renderTracks();document.querySelector(`[data-track="${track.id}"] .mute-button`)?.focus();notify(`${track.name} ${track.muted?'muted':'unmuted'} in the design preview.`);});
      row.querySelector('.track-level').addEventListener('input',event=>{track.level=Number(event.target.value);event.target.setAttribute('aria-valuetext',`${track.level}% preview level`);});
      $('trackList').append(row);
    }
  }
  function renderMessages(){
    $('chatMessages').replaceChildren();
    for(const message of messages){
      const person=people.find(p=>p.id===message.person)||people[0];const item=document.createElement('article');item.className='chat-message'+(person.id==='alex'?' is-own':'');
      const avatar=document.createElement('span');avatar.className='message-avatar';avatar.textContent=person.initial;item.append(avatar);const content=document.createElement('div');const meta=document.createElement('div');meta.className='message-meta';const name=document.createElement('strong');name.textContent=person.name;const time=document.createElement('time');time.textContent=message.time;meta.append(name,time);const body=document.createElement('p');body.className='message-body';body.textContent=message.text;content.append(meta,body);item.append(content);$('chatMessages').append(item);
    }
    for(const count of document.querySelectorAll('.message-count,.mobile-workspace-tabs [data-view="chat"] span'))count.textContent=messages.length;
    $('chatMessages').scrollTop=$('chatMessages').scrollHeight;
  }
  function renderPeople(){
    $('peopleList').replaceChildren();
    for(const person of people){
      const row=document.createElement('article');row.className='person-row';row.innerHTML=`<span class="message-avatar">${person.initial}</span><div><strong>${person.name}</strong><small>${person.role}${person.id==='alex'?' · room owner':''}</small></div>`;
      if(person.id===engineer){const current=document.createElement('span');current.className='current-engineer';current.textContent='Engineer';row.append(current);}else{const button=document.createElement('button');button.type='button';button.textContent='Handover';button.setAttribute('aria-label',`Preview engineer handover to ${person.name}`);button.addEventListener('click',()=>requestHandover(person));row.append(button);}
      $('peopleList').append(row);
    }
    const active=people.find(p=>p.id===engineer);$('engineerName').textContent=active.name;document.querySelector('.engineer-mark').textContent=active.initial;
    for(const role of document.querySelectorAll('.camera-role'))role.textContent=role.dataset.person===engineer?'ENGINEER':'PREVIEW';syncCompactCameras();
  }
  function requestHandover(person){
    handoverTarget=person.id;$('infoTitle').textContent=`Let ${person.name} take the engineer seat?`;$('infoBody').textContent='This demonstrates an owner-approved handover. The room remains private, and only the active engineer role changes. No computer control or audio routing happens in this preview.';const action=$('infoDialog').querySelector('.primary-button');action.textContent='Approve preview handover';action.dataset.handover='true';$('infoDialog').showModal();
  }
  function showInfo(title,body){handoverTarget=null;$('infoTitle').textContent=title;$('infoBody').textContent=body;const action=$('infoDialog').querySelector('.primary-button');action.textContent='Back to the studio';delete action.dataset.handover;$('infoDialog').showModal();}
  function renderActivity(kind){
    const content={control:`<div class="scene-session-card"><span class="overline">THE NEXT TAKE</span><strong>Find the feel.</strong><p>Four parts, one shared idea.<br>Session layout concept.</p><div class="scene-mini-wave" aria-hidden="true">${[6,11,17,9,21,15,12,22,17,10,7,14,20,11,17,6,13,19,10,15,7,11,20,14,8,13].map(h=>`<span style="height:${h}px"></span>`).join('')}</div></div>`,writing:'<div class="scene-writing-card"><span>MIDNIGHT SESSIONS / LYRIC DRAFT</span><p>Out past the midnight light,<br>we find a little room to move.</p><small>A place for the next line.</small></div>',live:`<div class="scene-live-card"><span class="scene-mic">${svg('mic')}</span><div><strong>Ready for a new idea.</strong><p>Clean takes / separate sources</p></div></div>`,lounge:'<div class="scene-lounge-card">“What if we try it<br>a little differently?”<small>GOOD COMPANY. BETTER IDEAS.</small></div>'};
    $('roomActivity').innerHTML=content[kind];
  }
  function switchRoom(next,{announce=true}={}){
    room=next;const meta=rooms[room];$('roomCrumb').textContent=meta.crumb;$('roomTitle').textContent=meta.heading;$('sceneEyebrow').textContent=meta.eyebrow;$('sceneTitle').textContent=meta.title;$('sceneDescription').textContent=meta.description;$('sceneMaterial').textContent=meta.material;$('roomAction').querySelector('span').textContent=meta.action;$('roomCanvas').dataset.kind=room;
    const imageName=innerWidth<=600?meta.image.replace('.webp','-mobile.webp'):meta.image;$('roomImage').style.backgroundImage=`url("${assetURL(imageName)}")`;$('roomImage').setAttribute('aria-label',`Architectural concept of the ${meta.crumb.toLowerCase()}`);
    for(const button of document.querySelectorAll('[data-room]')){const active=button.dataset.room===room;button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));}
    $('recordingDesk').hidden=room==='writing'||room==='lounge';$('writingWorkspace').hidden=room!=='writing';$('takesWorkspace').hidden=room!=='live';$('loungeWorkspace').hidden=room!=='lounge';renderActivity(meta.activity);
    if(mobileView!=='room')setMobileView('room');if(announce)notify(`${meta.crumb} design preview.`);
  }
  function setPanel(next){panel=next;for(const button of document.querySelectorAll('[data-panel]'))button.setAttribute('aria-pressed',String(button.dataset.panel===panel));$('chatPanel').hidden=panel!=='chat';$('peoplePanel').hidden=panel!=='people';}
  function setMobileView(next){mobileView=next;document.body.classList.remove('mobile-view-room','mobile-view-tracks','mobile-view-chat');document.body.classList.add('mobile-view-'+next);for(const button of document.querySelectorAll('[data-view]'))button.setAttribute('aria-pressed',String(button.dataset.view===next));if(next==='chat')setPanel('chat');}
  function syncCommunication(){
    document.querySelector('.self-camera')?.classList.toggle('is-off',!camera);syncCompactCameras();const expand=document.querySelector('.self-camera .camera-expand');if(expand)expand.disabled=!camera;
    for(const button of document.querySelectorAll('[data-toggle]')){const on=button.dataset.toggle==='camera'?camera:talkback;button.setAttribute('aria-pressed',String(on));button.querySelector('span').textContent=button.dataset.toggle==='camera'?`Camera preview ${on?'on':'off'}`:`Talkback preview ${on?'on':'off'}`;}
  }
  function syncTransport(){
    $('playTransport').setAttribute('aria-pressed',String(playing&&!recording));$('playTransport').setAttribute('aria-label',playing&&!recording?'Pause preview playback':'Start preview playback');$('recordTransport').setAttribute('aria-pressed',String(recording));$('recordTransport').setAttribute('aria-label',recording?'Stop preview recording':'Start preview recording');document.body.classList.toggle('preview-playing',playing||recording);$('transportStatus').textContent='PREVIEW · '+(recording?'RECORDING':playing?'PLAYING':'STOPPED');
    clearInterval(timer);timer=null;if(playing||recording)timer=setInterval(()=>{seconds++;renderTime();},1000);renderTime();
  }
  function renderTime(){const mins=String(Math.floor(seconds/60)).padStart(2,'0'),secs=String(seconds%60).padStart(2,'0');$('transportTime').innerHTML=`${mins}:${secs}<span>.00</span>`;}
  function stopTransport({reset=true}={}){playing=false;recording=false;if(reset)seconds=0;syncTransport();}
  function openSetup(){setupStep=0;renderSetup();$('setupDialog').showModal();}
  function renderSetup(){
    const steps=[
      '<div class="setup-options"><label><input type="radio" name="previewRole" value="producer" checked> Producer</label><label><input type="radio" name="previewRole" value="singer"> Singer</label><label><input type="radio" name="previewRole" value="musician"> Musician</label><label><input type="radio" name="previewRole" value="writer"> Writer</label></div><p class="setup-hint">Everyone has a place in the studio. Your role helps present the controls you need.</p>',
      '<label class="setup-control">Camera source<select><option>Built-in camera — example</option><option>External camera — example</option><option>Join with camera off</option></select></label><p class="setup-hint">The finished app will show your actual camera before you enter. This design preview uses fictional camera portraits and does not request device access.</p>',
      '<label class="setup-control">Performance input<select><option>Audio interface / Input 1 — example</option><option>Audio interface / Input 2 — example</option><option>Built-in microphone — example</option></select></label><label class="setup-control">Listening output<select><option>Headphones — example</option><option>Interface headphone output — example</option></select></label><p class="setup-hint">Keep clean performance audio separate from talkback and the studio return. Actual input meters and a guided listening test are implementation requirements.</p>',
      '<label class="setup-confirm"><input id="headphonesConfirm" type="checkbox"> I understand that the setup will check headphone monitoring before enabling live audio.</label><label class="setup-confirm"><input id="routesConfirm" type="checkbox"> I understand that the studio return must exclude my own incoming audio.</label><p class="setup-hint">The finished app must test routes, prevent duplicate returns and make Stop audio easy to reach. Checking these preview boxes does not verify a real audio setup.</p><p id="setupValidation" class="small-note" role="status"></p>'
    ];
    $('setupBody').innerHTML=steps[setupStep];$('setupBack').disabled=setupStep===0;$('setupStepLabel').textContent=`STEP ${setupStep+1} OF 4`;$('setupNext').innerHTML=setupStep===3?'Enter preview '+svg('arrow'):'Continue '+svg('arrow');for(const [i,step] of [...document.querySelectorAll('.setup-progress li')].entries()){step.classList.toggle('is-current',i===setupStep);if(i===setupStep)step.setAttribute('aria-current','step');else step.removeAttribute('aria-current');}
  }
  $('chatForm').addEventListener('submit',event=>{event.preventDefault();const text=$('chatInput').value.trim();if(!text)return;messages.push({person:'alex',time:'Now',text:text.slice(0,600)});$('chatInput').value='';renderMessages();notify('Message added to this preview only.');});
  for(const button of document.querySelectorAll('[data-room]'))button.addEventListener('click',()=>switchRoom(button.dataset.room));
  for(const button of document.querySelectorAll('[data-panel]'))button.addEventListener('click',()=>setPanel(button.dataset.panel));
  for(const button of document.querySelectorAll('[data-view]'))button.addEventListener('click',()=>setMobileView(button.dataset.view));
  for(const button of document.querySelectorAll('[data-toggle]'))button.addEventListener('click',()=>{if(button.dataset.toggle==='camera')camera=!camera;else talkback=!talkback;syncCommunication();notify('Preview control changed. No camera or audio device is being used.');});
  for(const button of document.querySelectorAll('[data-open-setup]'))button.addEventListener('click',openSetup);
  for(const button of document.querySelectorAll('[data-close-dialog]'))button.addEventListener('click',()=>{const dialog=button.closest('dialog');if(button.dataset.handover&&handoverTarget){engineer=handoverTarget;renderPeople();notify(`Engineer seat changed to ${people.find(p=>p.id===engineer).name} in the preview.`);handoverTarget=null;delete button.dataset.handover;}dialog.close();});
  for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}});
  $('setupNext').addEventListener('click',()=>{if(setupStep<3){setupStep++;renderSetup();}else if(!$('headphonesConfirm').checked||!$('routesConfirm').checked){$('setupValidation').textContent='Please check both preview acknowledgements to continue.';}else{$('setupDialog').close();notify('Connection flow preview complete. No devices were accessed.');}});
  $('setupBack').addEventListener('click',()=>{if(setupStep>0){setupStep--;renderSetup();}});
  $('skinPicker').addEventListener('change',event=>{document.documentElement.dataset.skin=event.target.value;notify(`${event.target.selectedOptions[0].textContent} appearance applied.`);});
  $('playTransport').addEventListener('click',()=>{recording=false;playing=!playing;syncTransport();notify(playing?'Preview playback animation started. No audio is playing.':'Preview playback paused.');});
  $('recordTransport').addEventListener('click',()=>{if(recording){stopTransport({reset:false});notify('Preview recording stopped. No audio file was created.');return;}if(!tracks.some(t=>t.armed)){notify('Arm a preview track before trying recording.');return;}playing=false;recording=true;syncTransport();notify('Recording state preview only. No audio is captured or saved.');});
  $('stopTransport').addEventListener('click',()=>{stopTransport();notify('Preview transport stopped.');});
  $('panicButton').addEventListener('click',()=>{stopTransport({reset:false});talkback=false;for(const track of tracks)track.muted=true;syncCommunication();renderTracks();notify('Preview audio controls stopped and tracks muted. No real audio was running.');});
  $('handoverShortcut').addEventListener('click',()=>{setPanel('people');if(innerWidth<=767)setMobileView('chat');setPanel('people');$('sessionDock').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});});
  $('roomAction').addEventListener('click',()=>{let target=room==='writing'?$('writingWorkspace'):room==='live'?$('takesWorkspace'):room==='lounge'?$('loungeWorkspace'):$('recordingDesk');target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});if(room==='lounge')notify('Try sharing an idea with the room.');});
  $('saveDraft').addEventListener('click',()=>{$('draftStatus').textContent='Preview draft kept in this open page. It is not shared or uploaded.';notify('Preview draft kept for this open page.');});
  for(const button of document.querySelectorAll('[data-inspect-take]'))button.addEventListener('click',()=>showInfo(button.dataset.inspectTake,'This example take card shows the planned clean-recording workflow: named source, performer, sample format, take timing and transfer state. No recording file exists in this design preview.'));
  for(const button of document.querySelectorAll('[data-idea]'))button.addEventListener('click',()=>{setPanel('chat');if(innerWidth<=767)setMobileView('chat');$('chatInput').value=button.dataset.idea+': ';$('chatInput').focus();});
  $('resetPreview').addEventListener('click',()=>{engineer='alex';camera=true;talkback=false;tracks.forEach((track,i)=>{track.armed=i===0;track.muted=false;});messages.splice(3);$('chatInput').value='';$('skinPicker').value='afterhours';document.documentElement.dataset.skin='afterhours';stopTransport();switchRoom('control',{announce:false});setPanel('chat');setMobileView('room');renderTracks();renderMessages();renderPeople();syncCommunication();notify('Design preview reset.');});
  let resizeTimer;addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{const meta=rooms[room];const file=innerWidth<=600?meta.image.replace('.webp','-mobile.webp'):meta.image;$('roomImage').style.backgroundImage=`url("${assetURL(file)}")`;},120);});
  renderCameras();renderCompactCameras();renderTracks();renderMessages();renderPeople();initializeCameraStrip();switchRoom('control',{announce:false});setMobileView('room');syncCommunication();syncTransport();
})();
