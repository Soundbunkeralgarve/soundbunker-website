'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const timeZone='Europe/Lisbon';
  const clock = new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const dates = new Intl.DateTimeFormat('en-GB',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
  const audio=$('audio'), play=$('play'), quality=$('stream');
  let station, guest='', feed=null, online=false, pending=false, mediaId=0;
  let client='', blocked=[], messages=[], chatBusy=false;
  try {
    client=localStorage.getItem('sbr.client')||'';
    const list=JSON.parse(localStorage.getItem('sbr.blocked')||'[]');
    if (Array.isArray(list)) blocked=list;
  } catch {}
  function listenerId() {
    if (!client) {
      client=crypto.randomUUID();
      try { localStorage.setItem('sbr.client',client); } catch {}
    }
    return client;
  }
  async function get(url,opts={}) {
    const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(10000),...opts});
    const obj=await res.json();
    if (!res.ok) throw new Error(obj?.error||'Please try again.');
    return obj;
  }
  function secure(url) {
    try {const u=new URL(url);return u.protocol==='https:' && !u.username && !u.password ? u.href : '';} catch {return '';}
  }
  function studioDay(start,now) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return 0;
    const date=new Date(start+'T00:00:00Z');
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==start) return 0;
    const [day,month,year]=dates.format(now).split('/').map(Number);
    return Math.max(0,1+(Date.UTC(year,month-1,day)-date.getTime())/86400000);
  }
  const weekdays='Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' ');
  const weekday=new Intl.DateTimeFormat('en-GB',{weekday:'long',timeZone});
  const today=()=>weekdays.indexOf(weekday.format(new Date()));
  const hm=n=>('0'+n).slice(-2)+':00';
  const pictures={kit:'/radio/kit.webp',nova:'/radio/nova.webp',duo:'/radio/duo.webp',studio:'/radio/fm.png'};
  let guests=[], looks={}, book, selection=-1, view='show', cue=null, was='', busyCue=false;
  const profiles={
    kit:['Kit','Algarve · AI presenter','Kit takes the night shift with jungle, breaks and techno, switching between English and European Portuguese.','Midnight to 06:00, 10:00 to 16:00 and 20:00 to midnight.'],
    nova:['Nova','London · AI presenter','Nova brings London’s deep house and downtempo selections to the morning show and returns for guest sets in the afternoon.','06:00 to 10:00 and 16:00 to 20:00.'],
    duo:['Kit & Nova','Algarve × London · AI presenters','Nova and Kit trade records across London and the Algarve. Send them a track ID request or a message for the next break.','Listen for the pair between records and at selected hourly breaks.']
  };
  const lookOf=s=>s&&Object.hasOwn(looks,s.title)?looks[s.title]:null;
  const guestsFor=(s,dayName)=>guests.filter(g=>g.day===dayName&&g.show===s.title);
  const showPicture=s=>{const l=lookOf(s);return l?'/radio/shows/'+l.id+'.webp?v=pose1':null;};
  function showCard(s,dayName) {
    const l=lookOf(s);if(!l)return profile(s.host.toLowerCase());
    $('who').textContent=s.title;$('origins').textContent=dayName+' · '+hm(s.hour)+' · with '+s.host;
    const mixes=guestsFor(s,dayName);
    $('story').textContent=s.genre;
    $('shifts').textContent=mixes.length?'Guest mixes\n'+mixes.map(g=>g.start+'  '+g.dj+' — '+g.title+(g.mins>15?' · '+g.mins+' min':'')).join('\n'):l.feature;
    $('portrait').src=showPicture(s);$('portrait').alt=s.host+' presenting '+s.title;
    $('profile').style.setProperty('--show-a',l.a);$('profile').style.setProperty('--show-b',l.b);
    $('profile').showModal();
  }
  function profile(key) {
    $('profile').style.removeProperty('--show-a');$('profile').style.removeProperty('--show-b');$('portrait').alt='';
    const [name,home,copy,shift]=profiles[key];
    $('who').textContent=name;$('origins').textContent=home;$('story').textContent=copy;$('shifts').textContent=shift;
    $('portrait').src=pictures[key];
    $('profile').showModal();
  }
  $('request').onclick=()=>{
    $('profile').close();tab(false);const form=$('private-form');
    form.elements.kind.value='request';resetAir();form.elements.text.focus();$('studio').scrollIntoView();
  };
  for (const button of $('angles').children) button.onclick=()=>{
    view=button.dataset.view;updateProgram();
  };
  function startWeek(){
    if(!book)book=weekdays.map(day=>({day,shows:station.shows}));
    for(const [i,day] of weekdays.entries()){
      const button=el('button',day.slice(0,3));button.setAttribute('aria-label',day);
      button.onclick=()=>{selection=i===today()?-1:i;updateProgram();};$('week').append(button);
    }
  }
  async function boothPoll(){
    if(document.hidden||busyCue)return;
    busyCue=true;
    try{
      const data=await get('/api/radio?action=booth');
      const c=data?.cue;
      cue=c && c.hosts?.length && c.hosts.every(x=>['Kit','Nova'].includes(x)) ? c : null;
    } catch {cue=null;}
    finally {busyCue=false;updateProgram();}
  }
  function updateProgram() {
    const now=new Date(), time=clock.format(now);
    $('clock').textContent=time;
    if (!station||!book) return;
    const d=today(),shown=selection<0?d:selection;
    const active=book[d].shows.filter(s=>s.hour<=Number(time.slice(0,2))).at(-1);
    const key=[d,shown,active.hour,online,guest].join('-');
    if(was!==key) {
      was=key;
      Array.from($('week').children).forEach((b,i)=>{b.setAttribute('aria-pressed',String(shown===i));b.classList.toggle('today',d===i);});
      $('date-label').textContent=weekdays[shown]+(shown===d?' · Today':'');
      const line=book[shown].shows.map((s,i)=>{
        const current=s===active && online && !guest;
        const row=el('li',null,'slot'+(current?' current':''));
        const copy=el('div'), label=el('button',s.host+' ↗','tag'), look=lookOf(s);
        if(look){
          row.style.setProperty('--show-a',look.a);row.style.setProperty('--show-b',look.b);row.classList.add('has-look');
          const thumb=el('button',null,'thumb');thumb.setAttribute('aria-label','About '+s.title);
          const img=el('img');img.src='/radio/shows/thumbs/'+look.id+'.webp?v=pose1';img.alt='';img.loading='lazy';img.width=96;img.height=64;
          thumb.append(img);thumb.onclick=()=>showCard(s,weekdays[shown]);row.append(thumb);
        }
        label.setAttribute('aria-label','Meet '+s.host);label.onclick=()=>profile(s.host.toLowerCase());
        const times=el('time',hm(s.hour));times.append(el('small',hm(book[shown].shows[i+1]?.hour||0)));
        const name=el('strong',s.title);
        if(look){name.tabIndex=0;name.setAttribute('role','button');name.onclick=()=>showCard(s,weekdays[shown]);name.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();showCard(s,weekdays[shown]);}};}
        copy.append(name,el('p',s.genre));
        const mixes=guestsFor(s,weekdays[shown]);
        if(mixes.length){const chip=el('span','Guest mix · '+[...new Set(mixes.map(g=>g.dj))].join(' & '),'guest-chip');copy.append(chip);}
        row.append(times,copy,label);
        if(current)row.setAttribute('aria-current','time');
        return row;
      });
      $('shows').replaceChildren(...line);
    }
    const day=station.enabled && studioDay(station.studioStart,now);
    const daysOff=Number.isSafeInteger(station.daysOff) && station.daysOff>=0 ? station.daysOff : 0;
    $('days').textContent=day ? 'Day '+day+' in the studio · '+daysOff+(daysOff===1?' day':' days')+' off' : 'First shift pending';
    const link=online&&!guest&&cue&&Date.parse(cue.starts)<=+now&&+now<Date.parse(cue.expires)?cue:null;
    const names=link?.hosts||[active.host];
    const look=lookOf(active), onShow=!!look && (station.enabled?!guest&&names.length===1:view==='show');
    const scene=onShow?'show':station.enabled?(guest?'studio':names.length===2?'duo':names[0].toLowerCase()):(view==='show'?active.host.toLowerCase():view);
    const root=document.documentElement;
    if(look&&!guest){root.style.setProperty('--show-a',look.a);root.style.setProperty('--show-b',look.b);}
    else{root.style.removeProperty('--show-a');root.style.removeProperty('--show-b');}
    const hosts=guest||(scene==='show'?(station.enabled?names[0]:active.host):profiles[scene][0]);
    $('cam').textContent=guest?'Live DJ':scene==='duo'?'AI presenters':'AI presenter';
    const picture=scene==='show'?showPicture(active):pictures[scene];
    if($('scene').getAttribute('src')!==picture)$('scene').src=picture;
    $('scene').alt=guest?'SoundBunker FM':scene==='show'?hosts+' presenting '+active.title+' in the SoundBunker FM studio':hosts+' in the virtual SoundBunker FM studio';
    $('studio-hosts').textContent=hosts;
    $('booth-mode').textContent=station.enabled?(guest?'Live DJ':online?(link?'On the mic':'Hosting this show'):'Scheduled host'):'Virtual studio · Preview';
    $('studio-show').textContent=station.enabled||scene==='show'?(link?.title|| (guest?'Live from the studio':active.title+' · '+active.genre)):scene==='duo'?'Underground electronic music from the Algarve.':profiles[scene][1];
    $('angles').hidden=station.enabled;
    for(const b of $('angles').children)b.setAttribute('aria-pressed',String(b.dataset.view===view));
    $('bio').hidden=!!guest;
    if(scene==='show'){$('bio').textContent='About '+active.title;$('bio').onclick=()=>showCard(active,weekdays[d]);}
    else{$('bio').textContent=scene==='duo'?'Meet the hosts':'Meet '+hosts;$('bio').onclick=()=>profile(scene);}
    if(!station.enabled)return;
    const song=feed?.now_playing?.song;
    $('badge').textContent=online ? guest?'Live DJ':link?link.kind==='advert'?'Advert':'On the mic':'Now playing' : feed?.is_online===false?'Off air':'Listen live';
    $('track').textContent=online ? link?.title||song?.title||song?.text||guest||active.title : 'SoundBunker FM';
    $('byline').textContent=online ? link?hosts:[song?.artist,guest||active.title].filter(Boolean).join(' · ') : 'Algarve, Portugal';
    const songs=(Array.isArray(feed?.song_history)?feed.song_history:[]).slice(0,8).map(x=>[x?.song?.artist,x?.song?.title||x?.song?.text].filter(Boolean).join(' — ')).filter(Boolean);
    $('history').hidden=!songs.length;
    $('songs').replaceChildren(...songs.map(str=>el('li',str)));
    setMedia();
  }
  async function metadata() {
    const url=secure(station.nowPlayingUrl);
    if (!url) return;
    try { feed=await get(url); } catch {feed=null;}
    online=feed?.is_online===true;
    guest=online && feed.live?.is_live===true ? feed.live.streamer_name||'Studio guest' : '';
    updateProgram();
  }
  // The preview waveform is derived from the bundled recording.
  const peaks=[97, 87, 83, 82, 87, 85, 87, 76, 92, 57, 24, 51, 97, 97, 81, 95, 97, 83, 70, 84, 56, 83, 68, 48, 41, 41, 40, 30, 45, 39, 46, 41, 34, 91, 97, 97, 46, 57, 44, 42, 47, 97, 94, 97, 61, 60, 88, 97, 61, 97, 91, 76, 56, 97, 97, 66, 97, 97, 97, 68, 59, 46, 41, 60, 49, 97, 97, 70, 97, 97, 61, 41, 26, 56, 39, 45, 44, 46, 79, 97, 97, 82, 97, 97, 97, 97, 96, 52, 44, 42, 28, 48, 97, 97, 96, 97, 83, 97, 76, 62, 59, 36, 54, 51, 54, 50, 87, 97, 74, 50, 85, 97, 77, 70, 53, 47, 94, 97, 97, 97, 51, 76, 97, 96, 88, 67, 46, 23, 97, 97, 97, 78, 97, 96, 79, 97, 64, 84, 43, 72, 86, 55, 45, 39, 40, 32, 47, 61, 52, 97, 97, 51, 97, 97, 97, 97, 50, 20, 62, 55, 55, 89, 94, 89, 75, 65, 97, 80, 71, 58, 43, 42, 51, 65, 42, 97, 97, 78, 73, 70, 97, 81, 50, 97, 97, 94, 93, 97, 93, 97, 91, 87, 97, 97, 97, 97, 97, 89, 85, 86, 61, 92, 80, 89, 83, 81, 88, 76, 69, 81, 87, 41, 54, 59, 34, 26, 15, 13, 7, 7];
  const format=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  function progress() {
    if (!station || station.enabled || !Number.isFinite(audio.duration)) return;
    const elapsed=audio.currentTime;
    $('elapsed').textContent=format(elapsed);
    $('length').textContent=format(audio.duration);
    const pos=$('position');
    pos.disabled=false;pos.max=audio.duration;pos.value=elapsed;
    pos.setAttribute('aria-valuetext',format(elapsed)+' of '+format(audio.duration));
    const bars=$('wave').children;
    for (let i=0;i<bars.length;i++) bars[i].classList.toggle('past',i<elapsed/audio.duration*bars.length);
  }
  function wave() {
    const count=Math.max(16,Math.min(peaks.length,Math.floor($('wave').clientWidth/5)));
    $('wave').replaceChildren(...Array.from({length:count},(_,i)=>{
      const bar=el('i');
      const peak=Math.max(...peaks.slice(Math.floor(i*peaks.length/count),Math.floor((i+1)*peaks.length/count)));
      bar.style.height=peak+'%';return bar;
    }));
    progress();
  }
  function setMedia() {
    if ('mediaSession' in navigator && window.MediaMetadata) {
      navigator.mediaSession.metadata=new MediaMetadata({title:$('track').textContent,artist:$('byline').textContent,album:'SoundBunker FM',artwork:[{src:'/radio/icon.png',type:'image/png',sizes:'1024x1024'}]});
    }
  }
  function playState() {
    const on=pending||!audio.paused;
    play.classList.toggle('active',on);
    const title=station?.enabled ? on?'Stop radio':'Listen live' : on?'Pause presenter preview':'Play presenter preview';
    play.setAttribute('aria-label',title);play.title=title;
  }
  function stop() {
    mediaId++;pending=false;audio.pause();
    if (station.enabled) {audio.removeAttribute('src');audio.load();}
    playState();$('notice').textContent='';
  }
  async function start() {
    const id=++mediaId;
    if (!station.enabled) {view='duo';updateProgram();}
    if (station.enabled) audio.src=station.streams[quality.value];
    else if (audio.error) audio.load();
    pending=true;playState();setMedia();
    $('notice').textContent='Connecting…';
    try {
      await audio.play();
      if (id===mediaId) $('notice').textContent='';
    } catch {
      if (id===mediaId) $('notice').textContent='Playback unavailable. Check your connection and try again.';
    } finally { if (id===mediaId) {pending=false;playState();} }
  }
  play.onclick=()=>audio.paused&&!pending ? start() : stop();
  quality.onchange=()=>{if (!audio.paused||pending) {stop();start();}};
  audio.ontimeupdate=audio.onloadedmetadata=audio.ondurationchange=progress;
  audio.onpause=audio.onplaying=playState;
  audio.onended=()=>{playState(); if (station.enabled) $('notice').textContent='The stream ended. Press play to reconnect.';};
  audio.onerror=()=>{if(audio.hasAttribute('src')) {pending=false;playState();$('notice').textContent='Audio unavailable. Please try again.';}};
  $('position').oninput=e=>{audio.currentTime=Number(e.target.value);progress();};
  $('share').onclick=async()=>{
    const url=location.origin+'/radio/';
    try {
      if (navigator.share) await navigator.share({title:'SoundBunker FM',url});
      else {await navigator.clipboard.writeText(url);$('notice').textContent='Station link copied.';}
    } catch (e) {if(e.name!=='AbortError') $('notice').textContent='Share this link • '+url;}
  };
  async function send(info) {
    if (!station?.messagingEnabled) throw new Error('Messages open at launch.');
    const data=await get('/api/radio',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...info,clientId:listenerId()})});
    if (data.ok!==true) throw new Error('No confirmation received. Please try again.');
  }
  function errorMessage(e) {
    return e.name==='Error' ? e.message : 'Connection interrupted. Please try again.';
  }
  const inbox=$('private-form'), air=$('air-consent');
  function resetAir(){
    air.checked=false;
    const delivery = {shoutout:['Who’s getting a shoutout?', 'Send shoutout'],request:['Which track should we play?', 'Request track'],message:['What’s on your mind?', 'Send privately']}[inbox.elements.kind.value];
    if(delivery && $('send-label')) {
      inbox.elements.text.placeholder=delivery[0];
      $('send-label').textContent=delivery[1];
    }
    $('air-option').hidden=inbox.elements.kind.value!=='shoutout';
    air.disabled=$('air-option').hidden || inbox.getAttribute('aria-busy')==='true';
  }
  inbox.elements.kind.onchange=resetAir;
  inbox.elements.name.oninput=inbox.elements.text.oninput=resetAir;
  window.addEventListener('pageshow',resetAir);
  resetAir();
  for(const [form,action] of [[$('private-form'),'studio'],[$('public-form'),'chat']]) {
    form.onsubmit=async e=>{
      e.preventDefault();
      const status=form.querySelector('[role=status]'), submit=form.querySelector('button');
      if (submit.disabled) return;
      const data=Object.fromEntries(new FormData(form));
      if (!data.name.trim()||!data.text.trim()) {status.textContent='Enter your name and message.';return;}
      if (action==='studio' && data.kind==='shoutout' && !air.disabled && air.checked) data.airConsent=true;
      form.setAttribute('aria-busy','true');
      if (action==='studio') resetAir();
      submit.disabled=true;
      status.textContent='Sending…';
      try {
        await send({action,...data});
        if(form.elements.text.value===data.text) form.elements.text.value='';
        if (action==='studio' && form.elements.contact.value===data.contact) form.elements.contact.value='';
        status.textContent=data.airConsent?'Shoutout sent for producer review.':action==='studio'?'Sent privately to the studio.':'Submitted for review.';
      } catch(e) {status.textContent=errorMessage(e);}
      finally {
        form.removeAttribute('aria-busy');
        if (action==='studio') resetAir();
        submit.disabled=!station?.messagingEnabled;
      }
    };
  }
  function drawMessages() {
    const box=$('feed');
    const next=messages.filter(m=>m?.id&&m.authorId&&!blocked.includes(m.authorId));
    const atEnd=box.scrollHeight-box.scrollTop-box.clientHeight<24;
    const rows=next.map(m=>{
      const row=el('article');
      const posted=new Date(m.createdAt);
      row.append(el('strong',m.name),el('time',Number.isFinite(posted.getTime())?clock.format(posted):''),el('p',m.text));
      const report=el('button','Report'),block=el('button','Block');
      report.onclick=async()=>{
        report.disabled=true;
        try {await send({action:'report',id:m.id});$('feed-status').textContent='Reported to the studio.';}
        catch(e){$('feed-status').textContent=errorMessage(e);report.disabled=false;}
      };
      block.onclick=()=>{
        blocked.push(m.authorId);
        try {localStorage.setItem('sbr.blocked',JSON.stringify(blocked));} catch {}
        drawMessages();$('feed-status').textContent='Listener blocked on this device.';
      };
      row.append(report,block);return row;
    });
    box.replaceChildren(...rows);
    if (!rows.length) box.append(el('p','No visible messages yet.'));
    if (atEnd) box.scrollTop=box.scrollHeight;
    $('unblock').hidden=!blocked.length;
  }
  $('unblock').onclick=()=>{
    blocked=[];try{localStorage.removeItem('sbr.blocked');}catch{}
    $('feed-status').textContent='Listeners unblocked.';drawMessages();
  };
  async function chat() {
    if (!station?.messagingEnabled || $('room').hidden || document.hidden || chatBusy) return;
    chatBusy=true;
    try {
      const result=await get('/api/radio?action=chat');
      if(!Array.isArray(result.messages)) throw new Error();
      const list=result.messages.slice(-80);
      if (!$('feed').children.length||JSON.stringify(list)!==JSON.stringify(messages)) {messages=list;drawMessages();}
      if ($('feed-status').textContent.startsWith('Chat unavailable')) $('feed-status').textContent='';
    } catch { $('feed-status').textContent='Chat unavailable. Retrying shortly.'; }
    finally {chatBusy=false;}
  }
  function tab(isPublic) {
    if(isPublic)resetAir();
    $('private-form').hidden=isPublic;$('room').hidden=!isPublic;
    $('private').setAttribute('aria-pressed',String(!isPublic));$('public').setAttribute('aria-pressed',String(isPublic));
    if (isPublic) chat();
  }
  $('letter').onclick=$('private').onclick=()=>{
    tab(false);
    if(!inbox.elements.text.value.trim())inbox.elements.kind.value='shoutout';
    resetAir();
  };
  $('chatlink').onclick=$('public').onclick=()=>tab(true);
  async function init() {
    updateProgram();
    try {
      const cfg=await get('/radio/station.json');
      try {
        const list=await get('/radio/guests.json');
        if(Array.isArray(list))guests=list.filter(g=>g&&weekdays.includes(g.day)&&typeof g.show==='string'&&/^\d\d:\d\d$/.test(g.start)&&typeof g.dj==='string'&&typeof g.title==='string'&&Number.isFinite(g.mins));
      } catch {}
      try {
        const data=await get('/radio/shows.json');
        if(data&&typeof data==='object'&&!Array.isArray(data))
          looks=Object.fromEntries(Object.entries(data).filter(([,l])=>/^[a-z]{3}-\d\d$/.test(l?.id)&&/^#[0-9a-f]{6}$/i.test(l.a)&&/^#[0-9a-f]{6}$/i.test(l.b)&&typeof l.feature==='string'));
      } catch {}
      try {
        const {days}=await get('/radio/week.json');
        if (days.length===7 && days.every((d,i)=>d.day===weekdays[i] && d.shows.length===5 && d.shows.every((s,k)=>s.hour===[0,6,10,16,20][k] && ['Nova','Kit'].includes(s.host)))) book=days;
      } catch {}
      const shows=cfg.shows.filter(s=>Number.isInteger(s.hour)&&s.hour>=0&&s.hour<24).sort((a,b)=>a.hour-b.hour);
      if (!shows.length) throw new Error();
      const streams={mobile:secure(cfg.streams?.mobile),hq:secure(cfg.streams?.hq)};
      station={...cfg,shows,streams,enabled:cfg.enabled===true && !!(streams.mobile||streams.hq),messagingEnabled:cfg.messagingEnabled===true};
    } catch {
      $('notice').textContent='Station details unavailable. Reload to try again.';return;
    }
    $('disabled').hidden=station.messagingEnabled;
    for (const button of document.querySelectorAll('form .send')) button.disabled=!station.messagingEnabled;
    play.disabled=false;$('seek').hidden=station.enabled;$('quality').hidden=!station.enabled;
    startWeek();updateProgram();playState();setInterval(updateProgram,5000);
    if (station.enabled) {
      $('zone').textContent='Lisbon time';
      for(const opt of quality.options) opt.disabled=!station.streams[opt.value];
      quality.value=station.streams.mobile?'mobile':'hq';
      metadata();setInterval(()=>{if (!document.hidden || !audio.paused)metadata()},10000);
      boothPoll();setInterval(boothPoll,3500);
      document.addEventListener('visibilitychange',()=>{if(!document.hidden){metadata();boothPoll();}});
    } else {
      audio.src='/radio/demo.mp3';
      new ResizeObserver(wave).observe($('wave'));wave();
    }
    if ('mediaSession' in navigator) {
      try {navigator.mediaSession.setActionHandler('play',start);navigator.mediaSession.setActionHandler('pause',stop);navigator.mediaSession.setActionHandler('stop',stop);} catch {}
    }
    if (station.messagingEnabled) {chat();setInterval(chat,10000);}
  }
  init();
})();
