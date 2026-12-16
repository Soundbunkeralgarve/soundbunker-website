(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const tabs = [...document.querySelectorAll('[data-filter]')];
  const modal = document.querySelector('dialog');
  const desk = byId('desk');
  const feed = byId('feed');
  const alertButton = byId('alert');
  const access = byId('access');
  const feedback = byId('feedback');
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone:'Europe/Lisbon', hour:'2-digit', minute:'2-digit' });
  const date = new Intl.DateTimeFormat('en-GB', { timeZone:'Europe/Lisbon', day:'numeric', month:'short' });
  const hints = {
    studio: 'Shoutouts need listener consent and producer approval before an AI host can read them. Keep other messages and all contact details private.',
    review: 'Only approved messages appear in chat. Reported posts need a fresh review.',
    published: 'The latest 60 approved messages from the past 24 hours appear in chat.'
  };
  const prompts = {
    alert: ['Send a live alert?', 'Tell everyone who opted in that SoundBunker FM is live. Check your studio feed before sending.', 'Send alert'],
    remove: ['Remove this message?', 'This removes the message from the studio desk and any public chat.', 'Remove'],
    block: ['Block this sender?', 'This stops messages from the sender’s current app or browser and deletes all their messages, including private ones.', 'Block sender']
  };
  let client, account, filter = 'studio', messages = [], generation = 0, loading = false, writing = false;

  const hub=byId('operations'),panel=byId('panel'),state=byId('state');
  function panelReady(ready) {
    if (ready) panel.href='https://radio.soundbunker.pt/';
    else panel.removeAttribute('href');
    panel.setAttribute('aria-disabled',String(!ready));
    panel.textContent=ready?'Open AzuraCast panel':'Awaiting radio server';
  }
  async function broadcastStatus(stamp) {
    const current=()=>stamp===generation && account && !hub.hidden;
    async function read(url){
      const response=await fetch(url,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(6000)});
      if (!response.ok) throw new Error();
      return response.json();
    }
    const now=new Date();
    byId('broadcast-clock').textContent=clock.format(now)+' Lisbon';
    const [config,week]=await Promise.all([read('/radio/station.json').catch(()=>null),read('/radio/week.json').catch(()=>null)]);
    if (!current()) return;
    const day=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Lisbon',weekday:'long'}).format(now);
    const shows=week?.days?.find(d=>d.day===day)?.shows||config?.shows||[];
    const programme=shows.filter(s=>s.hour<=Number(clock.format(now).slice(0,2))%24).at(-1);
    byId('programme').textContent=programme?'Scheduled · '+programme.title+(programme.host?' with '+programme.host:''):'Open the weekly guide for programme times.';
    panelReady(config?.enabled===true || config?.panelReady===true);
    state.classList.remove('online');
    state.textContent=!config?'Status unavailable':config.enabled===true?'Checking feed…':'Preview mode';
    if (config?.enabled!==true) return;
    const info=await read('https://radio.soundbunker.pt/api/nowplaying/soundbunker_radio').catch(()=>null);
    if (!current()) return;
    const online=info?.station?.shortcode==='soundbunker_radio' && info.is_online===true;
    state.classList.toggle('online',online);
    state.textContent=online ? (info.live?.is_live===true?'Live DJ':'On air') : info?.is_online===false?'Off air':'Feed unverified';
    const title=info?.now_playing?.song?.text;
    if (online && title) byId('programme').textContent=title;
  }
  function closeDesk(message, forget=false) {
    hidePlan(forget);
    hub.hidden=true;panelReady(false);
    byId('programme').textContent='';
    state.textContent='Checking station…';state.classList.remove('online');
    generation++;
    account = null;
    messages = [];
    feed.replaceChildren();
    tabs.forEach(tab => tab.querySelector('span').textContent = '0');
    feedback.textContent = '';
    if (modal.open) modal.close('cancel');
    clearAir();
    byId('tools').hidden = desk.hidden = true;
    byId('actions').hidden = access.hidden = !message;
    access.textContent = message || '';
  }
  function status(message, error = false) {
    feedback.textContent = message;
    feedback.classList.toggle('error', error);
  }
  async function api(body, stamp, readAction='desk') {
    const { data: { session } } = await client.auth.getSession();
    if (generation !== stamp) return;
    if (!session || (account && session.user.id !== account)) {
      closeDesk('Please sign in with your studio account.',true);
      return;
    }
    const result = await fetch(body ? '/api/radio' : '/api/radio?action='+readAction, {
      method: body ? 'POST' : 'GET',
      cache: 'no-store',
      headers: { authorization: 'Bearer ' + session.access_token, ...(body ? {'content-type':'application/json'} : {}) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(14000)
    });
    if (generation !== stamp) return;
    if ([401,403].includes(result.status)) {
      closeDesk('This desk is for studio administrators. Sign in with an authorised account.',true);
      return;
    }
    const data = await result.json().catch(() => null);
    if (generation !== stamp) return;
    if (result.status===409 && body?.action==='plan') {
      throw Object.assign(new Error('The saved plan has changed. Export your edits before reloading.'),{conflict:true});
    }
    const planCall=body?.action==='plan'||readAction==='plan';
    if (!result.ok || !data || (planCall ? !data.ok || !Number.isSafeInteger(data.revision) ||
        !data.slots || typeof data.slots!=='object' || Array.isArray(data.slots) :
        body ? !data.ok : !Array.isArray(data.messages))) {
      throw new Error(typeof data?.error === 'string' ? data.error : 'Studio service unavailable. Please try again.');
    }
    if (generation !== stamp) return;
    account = session.user.id;
    return data;
  }

  function element(tag, text, cls = '') {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = text;
    return node;
  }
  const planner=byId('planner'), slotBox=byId('plan-slots'), dayBox=byId('plan-tabs');
  const savePlan=byId('plan-save'), csvPlan=byId('plan-csv'), reloadPlan=byId('plan-reload');
  const infoPlan=byId('plan-status');
  const guestPlan=byId('plan-guest');
  const csvTracks=byId('plan-tracks');
  const blankPlan=()=>({owner:null,revision:null,slots:{},picks:{},days:[],day:0,dirty:false,busy:false,conflict:false});
  let plan=blankPlan();
  function hidePlan(forget){
    planner.hidden=true;
    guestPlan.disabled=true;
    csvTracks.disabled=true;
    slotBox.replaceChildren();dayBox.replaceChildren();
    byId('plan-count').textContent=infoPlan.textContent='';
    if(forget){plan=blankPlan();planner.open=false;}
  }
  function showPlan(){
    if(plan.owner && account!==plan.owner)hidePlan(true);
    if(!planner.hidden)return;
    planner.hidden=false;
    if(plan.revision!==null)paintPlan();
    else if(planner.open)loadPlan();
  }
  function valuesAt(d,i) {
    const row=plan.slots[d+'-'+i]||{};
    return {focus:row.focus||plan.days[d].shows[i].genre,folder:row.folder||'',notes:row.notes||''};
  }
  function planStats(){
    const usages={focus:new Map(),folder:new Map()};
    const normalize=s=>s.trim().replace(/\\/g,'/').replace(/\/+$/,'').replace(/\s+/g,' ').toLowerCase();
    let filled=0;
    plan.days.forEach((day,d)=>day.shows.forEach((s,i)=>{
      const row=valuesAt(d,i);
      if(row.folder.trim())filled++;
      for(const field of ['focus','folder']){
        const key=normalize(row[field]);
        if(!key)continue;
        if(!usages[field].has(key))usages[field].set(key,new Set());
        usages[field].get(key).add(d);
      }
    }));
    let repeats=0;
    for(const field of Object.values(usages))for(const set of field.values())if(set.size>1)repeats++;
    byId('plan-count').textContent=filled+'/35 folders'+(repeats?' · '+repeats+' reused':'')+(plan.dirty?' · Unsaved':'');
    for(const [i,row] of [...slotBox.children].entries()){
      const notes=[];
      for(const [key,map] of Object.entries(usages)){
        const matches=map.get(normalize(valuesAt(plan.day,i)[key]));
        if(matches?.size>1)notes.push((key==='focus'?'Focus':'Folder')+' also on '+[...matches].filter(d=>d!==plan.day).map(d=>plan.days[d].day.slice(0,3)).join(', '));
      }
      row.querySelector('small').textContent=notes.join(' · ');
    }
    savePlan.disabled=plan.busy||!plan.dirty||plan.conflict||plan.revision===null;
    csvPlan.disabled=plan.revision===null;
    csvTracks.disabled=!plan.days.some((day,d)=>day.shows.some((_,i)=>tracksAt(d,i).length));
    guestPlan.disabled=plan.busy||plan.revision===null;
    reloadPlan.hidden=!plan.conflict && (plan.revision!==null || plan.busy);
    reloadPlan.disabled=plan.busy;
  }
  function tracksAt(d,i){
    const list=plan.picks[d+'-'+i];
    return Array.isArray(list)?list:[];
  }
  function runningOrder(tracks){
    const detail=element('details','','running-order');
    const summary=element('summary','Provisional tracks · '+tracks.length);
    detail.append(summary);
    detail.ontoggle=()=>{
      if(!detail.open||detail.children.length>1)return;
      const list=element('ol',''),limit=50;
      detail.append(element('p','Private running order. Confirm credits, release year and rights before broadcast.'),list);
      tracks.slice(0,limit).forEach(track=>{
        const row=element('li','');
        row.append(element('strong',track.title||'Untitled'),element('span',[track.artist,track.style].filter(Boolean).join(' · ')));
        if(track.path)row.append(element('span',track.path,'track-path'));
        list.append(row);
      });
      if(tracks.length>limit)detail.append(element('p','Showing the first '+limit+'. Export tracks for the full list.'));
    };
    return detail;
  }
  function paintPlan(){
    dayBox.replaceChildren();slotBox.replaceChildren();
    plan.days.forEach(({day},d)=>{
      const b=element('button',day.slice(0,3));b.setAttribute('aria-label',day);
      b.setAttribute('aria-pressed',String(plan.day===d));
      b.onclick=()=>{plan.day=d;paintPlan();dayBox.children[d].focus({preventScroll:true});};
      dayBox.append(b);
    });
    plan.days[plan.day].shows.forEach((show,i)=>{
      const key=plan.day+'-'+i;
      const row=element('fieldset',''),legend=element('legend','');
      legend.append(element('time',String(show.hour).padStart(2,'0')+':00'),element('strong',show.title),element('span',show.host));
      const fields=element('div','', 'plan-fields');
      const values=valuesAt(plan.day,i);
      for(const [field,title,max,example] of [['focus','Genre / focus',80,show.genre],['folder','Folder name or path',150,'Music / Monday / Deep'],['notes','Notes',240,'Guest or playlist file']]){
        const label=element('label',title);
        const input=element('input','');
        input.type='text';input.name=field;input.autocomplete='off';input.maxLength=max;
        input.value=values[field];input.placeholder=example;input.disabled=plan.busy;
        input.oninput=()=>{
          plan.slots[key]={...valuesAt(plan.day,i),[field]:input.value.replace(/[\r\n]/g,' ')};
          plan.dirty=true;
          if(!plan.conflict)infoPlan.textContent='Unsaved changes';
          planStats();
        };
        label.append(input);fields.append(label);
      }
      row.append(legend,fields,element('small',''));
      const tracks=tracksAt(plan.day,i);
      if(tracks.length)row.append(runningOrder(tracks));
      slotBox.append(row);
    });
    planStats();
    if(plan.conflict)infoPlan.textContent='The saved plan has changed. Export your edits before reloading.';
    else if(!infoPlan.textContent)infoPlan.textContent=plan.dirty?'Unsaved changes':'Private plan · Revision '+plan.revision;
  }
  async function loadPlan(save=false){
    if(planner.hidden||plan.busy||!account)return;
    if(save){
      for(const [key,row] of Object.entries(plan.slots)){
        if(/(?:[a-z][a-z0-9+.-]*:\/\/|www\.|^\s*\/\/|^(?:data|mailto):)/i.test(row.folder)){
          const [d,i]=key.split('-').map(Number);
          plan.day=d;paintPlan();
          infoPlan.textContent='Use a folder name or path without a URL.';
          slotBox.children[i].querySelector('[name=folder]').focus();return;
        }
      }
    }
    const target=plan,stamp=generation;
    target.owner=account;target.busy=true;
    slotBox.querySelectorAll('input').forEach(input=>input.disabled=true);
    infoPlan.textContent=save?'Saving…':'Loading plan…';planStats();
    try{
      const data=await api(save?{action:'plan',revision:target.revision,slots:target.slots}:undefined,stamp,'plan');
      if(!data||target!==plan||generation!==stamp)return;
      if(!target.days.length){
        const response=await fetch('/radio/week.json',{cache:'no-store',signal:AbortSignal.timeout(8000)});
        if(!response.ok)throw new Error('Weekly guide unavailable.');
        const {days}=await response.json();
        if(!Array.isArray(days)||days.length!==7||days.some(d=>d.shows?.length!==5))throw new Error('Check the weekly guide.');
        if(target!==plan||generation!==stamp)return;
        target.days=days;
      }
      target.revision=data.revision;
      target.slots=data.slots;
      if(!save)target.picks=data.picks||{};
      target.conflict=target.dirty=false;
      infoPlan.textContent=(save?'Saved':'Private plan')+' · Revision '+data.revision;
    } catch(e) {
      if(target===plan&&generation===stamp){
        target.conflict=target.conflict||Boolean(e.conflict);
        infoPlan.textContent=e.message||'Plan unavailable. Try again.';
      }
    } finally {
      target.busy=false;
      if(target===plan&&!planner.hidden){
        if(stamp!==generation)infoPlan.textContent=target.dirty?'Save unconfirmed. Your edits are still here.':'Reload the plan to continue.';
        if(target.revision!==null)paintPlan();else planStats();
      }
    }
  }
  planner.ontoggle=()=>{if(planner.open&&plan.revision===null)loadPlan();};
  guestPlan.onclick=()=>{
    if(planner.hidden||plan.busy||!account||account!==plan.owner)return;
    const d=plan.days.findIndex(day=>day.day==='Saturday');
    const i=plan.days[d]?.shows.findIndex(show=>show.hour===16&&show.title==='Bunker Sessions')??-1;
    if(i<0){infoPlan.textContent='Bunker Sessions has moved. Check the weekly guide.';return;}
    plan.day=d;
    paintPlan();
    const slot=slotBox.children[i],folder=slot.querySelector('[name=folder]'),notes=slot.querySelector('[name=notes]');
    if(!folder.value.trim()){
      folder.value='Guest Mixes';
      folder.dispatchEvent(new Event('input'));
    }
    notes.placeholder='DJ name · Mix filename';
    if(!plan.conflict)infoPlan.textContent='Bunker Sessions · Add the DJ name and mix filename in Notes. Keep upload links private.';
    slot.scrollIntoView({block:'center'});
    notes.focus({preventScroll:true});
    notes.setSelectionRange(notes.value.length,notes.value.length);
  };
  savePlan.onclick=()=>loadPlan(true);
  reloadPlan.onclick=()=>{
    if(!plan.dirty||window.confirm('Replace your unsaved edits with the saved plan? Export a CSV first to keep a copy.'))loadPlan();
  };
  csvPlan.onclick=()=>exportPlan(false);
  csvTracks.onclick=()=>exportPlan(true);
  function exportPlan(withTracks){
    if(!account||account!==plan.owner||planner.hidden)return;
    const columns=withTracks?['Position','Title','Artist','Style','Path','Verification']:['Focus','Folder','Notes'];
    const rows=[['Day','Lisbon time','Show','Host',...columns]];
    plan.days.forEach((day,d)=>day.shows.forEach((show,i)=>{
      const base=[day.day,String(show.hour).padStart(2,'0')+':00',show.title,show.host];
      if(withTracks){
        tracksAt(d,i).forEach((t,index)=>rows.push([...base,index+1,t.title,t.artist,t.style,t.path,'unverified']));
        return;
      }
      const row=valuesAt(d,i);
      rows.push([...base,row.focus,row.folder,row.notes]);
    }));
    const quote=value=>{
      const s=String(value??'').replace(/[\r\n\t]/g,' ');
      return '"'+(/^\s*[=+@\-＝＋＠－]/.test(s)?"'":'')+s.replace(/"/g,'""')+'"';
    };
    const csv='\ufeff'+rows.map(row=>row.map(quote).join(',')).join('\r\n');
    const link=element('a','');link.download=withTracks?'SoundBunker-FM-Tracks.csv':'SoundBunker-FM-Week.csv';
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  addEventListener('beforeunload',event=>{
    if(plan.dirty){event.preventDefault();event.returnValue='';}
  });

  const airEditor=byId('air-editor'),airCopy=byId('air-copy'),airCheck=byId('air-check');
  function clearAir(){
    airEditor.hidden=airEditor.disabled=true;
    airCheck.checked=false;
    airCopy.value=byId('air-source').textContent='';
    byId('confirm').disabled=false;
  }
  function checkAir(){
    byId('air-count').textContent=airCopy.value.length+'/140';
    byId('confirm').disabled=!airCheck.checked||!airCopy.value.trim()||airCopy.value.length>140;
  }
  airCopy.oninput=()=>{airCheck.checked=false;checkAir();};
  airCheck.onchange=checkAir;
  const airState=m=>m.channel==='studio'&&m.kind==='shoutout'&&['pending','approved','claimed'].includes(m.airStatus)?m.airStatus:null;
  function card(message) {
    const item = element('article', '', message.status);
    const meta = element('div', '', 'meta');
    const when = new Date(message.createdAt);
    const kind = {message:'Message',request:'Track request',shoutout:'Shoutout'}[message.kind] || 'Message';
    const air=airState(message);
    const airLabels={pending:'Shoutout · Opted in',approved:'Shoutout · Approved for AI',claimed:'Shoutout · Claimed by AI host'};
    meta.append(element('strong', air ? airLabels[air] : message.channel === 'studio' ? 'Private · ' + kind : message.status),
      element('time', date.format(when) + ' · ' + clock.format(when)));
    const who = element('h2', message.name);
    who.dir = 'auto';
    item.append(meta, who, element('p', message.text));
    if (message.channel === 'studio' && message.contact) item.append(element('p', 'Contact · ' + message.contact, 'contact'));
    const controls = element('div', '', 'buttons');
    if(air==='pending'){
      const review=element('button','Review shoutout','air-review');
      review.disabled=writing;
      review.onclick=()=>change('air',message.id);
      controls.append(review);
    }
    for (const [decision, label] of [['block','Block sender'],['remove','Remove'],['approve','Publish']]) {
      if (decision === 'approve' && !(message.channel === 'chat' && ['pending','reported'].includes(message.status))) continue;
      const button = element('button', label, decision);
      button.disabled = writing;
      button.addEventListener('click', () => change(decision, message.id));
      controls.append(button);
    }
    item.append(controls);
    return item;
  }
  function render() {
    const lists = {
      studio: messages.filter(m => m.channel === 'studio'),
      review: messages.filter(m => m.channel === 'chat' && ['pending','reported'].includes(m.status))
        .sort((a,b) => Number(b.status === 'reported') - Number(a.status === 'reported')),
      published: messages.filter(m => m.channel === 'chat' && m.status === 'published')
    };
    tabs.forEach(tab => {
      tab.setAttribute('aria-pressed', String(tab.dataset.filter === filter));
      tab.querySelector('span').textContent = lists[tab.dataset.filter].length;
    });
    byId('hint').textContent = hints[filter];
    feed.replaceChildren(...lists[filter].map(card));
    if (!feed.children.length) {
      feed.append(element('p', {studio:'No private messages yet.',review:'All messages reviewed.',published:'No public messages yet.'}[filter], 'empty'));
    }
  }
  async function refresh() {
    if (!client || loading || writing || modal.open || document.hidden) return;
    const stamp = generation;
    loading = byId('refresh').disabled = true;
    try {
      const result = await api(undefined, stamp);
      if (!result || generation !== stamp) return;
      if (desk.hidden || JSON.stringify(result.messages) !== JSON.stringify(messages)) {
        messages = result.messages;
        render();
      }
      hub.hidden = desk.hidden = byId('tools').hidden = false;
      void broadcastStatus(stamp);
      showPlan();
      byId('actions').hidden = access.hidden = true;
      byId('updated').textContent = 'Updated ' + clock.format(new Date()) + ' · Lisbon time';
    } catch (error) {
      if (stamp === generation) closeDesk(error.message || 'Unable to open the studio. Please retry.');
    } finally {
      loading = byId('refresh').disabled = false;
      if (generation !== stamp && !writing && !document.hidden && desk.hidden && access.hidden) refresh();
    }
  }
  async function change(decision, id) {
    if (desk.hidden || writing || modal.open) return;
    const air=decision==='air', original=air&&messages.find(m=>m.id===id&&airState(m)==='pending');
    if(air&&!original)return;
    let text;
    if (decision !== 'approve') {
      const [question, explanation, yes] = air?
        ['Review shoutout','Only your script goes to the AI host. Leave out contacts, links and private details.','Approve for air']:prompts[decision];
      byId('question').textContent = question;
      byId('explanation').textContent = explanation;
      byId('confirm').textContent = yes;
      byId('confirm').classList.toggle('danger', !air && decision !== 'alert');
      if(air){
        airEditor.hidden=airEditor.disabled=false;
        byId('air-source').textContent='Listener’s message · '+original.text;
        checkAir();
      }
      modal.returnValue = 'cancel';
      modal.showModal();
      if(air)airCopy.focus();
      await new Promise(resolve => modal.addEventListener('close', resolve, {once:true}));
      if(air){
        text=airCopy.value.trim().replace(/\s+/g,' ');
        const checked=airCheck.checked;
        clearAir();
        if(!checked||!text||text.length>140||!messages.some(m=>m.id===id&&m.text===original.text&&airState(m)==='pending'))return;
      }
      if (modal.returnValue !== 'yes' || desk.hidden) return;
    }
    const stamp = ++generation;
    writing = alertButton.disabled = true;
    feed.querySelectorAll('button').forEach(button => button.disabled = true);
    status('Saving…');
    try {
      const result = await api(air ? {action:'air',id,text} : decision === 'alert' ? {action:'alert'} : {action:'review', id, decision}, stamp);
      if (!result || generation !== stamp) return;
      if (air) {
        status('Shoutout approved for the AI host.');
      } else if (decision === 'alert') {
        status('Live alert · ' + result.queued + ' queued, ' + result.failed + ' failed.', Boolean(result.failed));
      } else {
        status({approve:'Message published.',remove:'Message removed.',block:'Sender blocked.'}[decision]);
      }
    } catch (error) {
      if (stamp === generation) status(error.message || 'Could not confirm the action. Check before retrying.', true);
    } finally {
      writing = alertButton.disabled = false;
      feed.querySelectorAll('button').forEach(button => button.disabled = false);
      await refresh();
    }
  }

  tabs.forEach(tab => tab.addEventListener('click', () => { filter = tab.dataset.filter; render(); }));
  byId('retry').addEventListener('click', () => location.reload());
  byId('refresh').addEventListener('click', refresh);
  alertButton.addEventListener('click', () => change('alert'));
  addEventListener('pagehide', () => closeDesk(''));
  addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) closeDesk('');
    else refresh();
  });
  (async () => {
    try {
      const res = await fetch('/api/supabase-config', {cache:'no-store', signal:AbortSignal.timeout(12000)});
      const config = await res.json();
      if (!res.ok || !config.url || !config.key) throw new Error();
      client = window.supabase.createClient(config.url,config.key,{auth:{detectSessionInUrl:false}});
      client.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT' || (account && account !== session?.user?.id)) closeDesk('Please sign in with your studio account.',true);
      });
      await refresh();
      setInterval(refresh, 12000);
    } catch { closeDesk('Could not connect to studio sign-in. Please retry.'); }
  })();
})();
