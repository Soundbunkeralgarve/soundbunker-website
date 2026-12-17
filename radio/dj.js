import {setupAlerts,resetAlerts,keepAwake} from './broadcast/device.js';
import {Source} from './dj-source.js';
import {Monitor} from './dj-monitor.js';

const $=id=>document.getElementById(id);
const show=(id,yes)=>{$(id).hidden=!yes};
const txt=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value};
function say(id,value='',error=false){
  $(id).classList.toggle('error',error);
  txt(id,value);
}

const zone='Europe/Lisbon';
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const day=new Intl.DateTimeFormat('en-GB',{timeZone:zone,weekday:'short',day:'numeric',month:'short',year:'numeric'});
const shortTime=t=>clock.format(t).slice(0,5);
const dateTime=t=>day.format(t)+' · '+shortTime(t);
const period=s=>dateTime(s.start)+' – '+(day.format(s.end)===day.format(s.start)?shortTime(s.end):dateTime(s.end));
const dateFmt=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
function lisbon(date,time){
  const guess=Date.parse(date+'T'+time+':00Z');
  const matches=[-2,-1,0,1,2].map(n=>guess+n*3600000).filter(t=>Number.isFinite(t)&&dateFmt.format(t)===date&&shortTime(t)===time);
  if(matches.length!==1)throw Error('Choose a different time. This minute is skipped or repeated when Lisbon clocks change.');
  return matches[0];
}
function countdown(ms){
  const n=Math.max(0,Math.ceil(ms/1000)),d=Math.floor(n/86400);
  return (d?d+'d ':'')+[Math.floor(n/3600)%24,Math.floor(n/60)%60,n%60].map(n=>String(n).padStart(2,'0')).join(':');
}

let cutting=false,offline=false;
let client,userId='',generation=0,offset=0,lastSync=0;
let owner=false,slots=[],email='',selected='',serial=0,committing=false,timer,roster='';
let mic=null,sending='',checking='',opening='',stopping=false,preview=null,previewId='';
const now=()=>Date.now()+offset;
const active=s=>!!s&&s.state!=='cancelled'&&s.end>now();
const ordered=()=>slots.filter(active);
const current=()=>slots.find(s=>active(s)&&s.id===selected)||ordered()[0];
const mine=s=>!!s&&(!owner||(!!email&&s.email?.trim().toLowerCase()===email));
const ready=s=>active(s)&&s.start-now()<=900000;
const fresh=s=>s.last>0&&s.seq>0&&now()-s.last<8000;
const inSync=()=>userId&&navigator.onLine!==false&&!offline&&Date.now()-lastSync<10000;
const running=()=>slots.find(s=>active(s)&&s.state==='live');
const path='/api/radio-dj';

async function api({query='',body,bytes=false,signal}={}){
  const gen=generation;
  const {data:{session}}=await client.auth.getSession();
  if(!session||session.user.id!==userId||gen!==generation)throw Object.assign(Error('Sign in again to continue.'),{status:401});
  const headers={authorization:'Bearer '+session.access_token};
  const binary=body instanceof Uint8Array;
  if(body)headers['content-type']=binary?'application/octet-stream':'application/json';
  const res=await fetch(path+query,{cache:'no-store',method:body?'POST':'GET',headers,body:binary?body:JSON.stringify(body),signal:signal||AbortSignal.timeout(bytes||binary?7000:12000)});
  if(generation!==gen)throw Error('Your account changed.');
  if(bytes&&res.ok)return new Uint8Array(await res.arrayBuffer());
  const data=await res.json().catch(()=>null);
  if(!res.ok||!data||data.error||(body&&data.ok!==true))throw Object.assign(Error(data?.error||'No confirmation from the studio. Refresh and check your connection.'),{status:res.status});
  return data;
}

function renderList(list){
  const key=(current()?.id||'')+JSON.stringify(list.map(s=>[s.id,s.email,s.title,s.name,s.start,s.end,s.state]));
  if(key===roster)return;
  roster=key;
  $('slots').replaceChildren();
  for(const s of list){
    const row=document.createElement('li'), info=document.createElement('div');
    row.className='row';
    for(const [text,cls] of [[period(s),'tag violet'],[s.title+' · '+s.name,''],[owner?s.email:'','small']]){
      if(!text)continue;
      const line=document.createElement('div');
      line.className=cls;
      line.textContent=text;
      info.append(line);
    }
    row.append(info);
    if(owner&&list.length>1){
      const select=document.createElement('button');
      select.type='button';
      select.className='inspect';
      select.textContent=s.id===current()?.id?'Selected':'View slot';
      select.disabled=s.id===current()?.id;
      select.onclick=()=>{
        if(!active(s)||!owner)return;
        if(opening||checking||stopping){
          say('notice','Close your own input before selecting a different slot.',true);
          return;
        }
        stopMonitor();selected=s.id;say('notice');tick();
        $('onDeck').scrollIntoView({block:'start'});
      };
      row.append(select);
    }
    if(owner){
      const cancel=document.createElement('button');
      cancel.type='button';cancel.textContent='Cancel slot';
      cancel.onclick=()=>{
        if(!owner||!active(s)||committing)return;
        const dlg=$('confirm');
        txt('cancelText',s.title+' with '+s.name+' · '+period(s)+'. The DJ loses access to this slot immediately. Any live set will end.');
        dlg.returnValue='keep';
        dlg.onclose=()=>{if(dlg.returnValue==='cancel'&&owner&&active(s))void change({action:'cancel',id:s.id},'Slot cancelled. DJ access revoked.')};
        dlg.showModal();
      };
      row.append(cancel);
    }
    $('slots').append(row);
  }
}

function tick(){
  if(!userId||!lastSync)return;
  const time=now();
  txt('clock',clock.format(time));
  const list=ordered(),s=current(),live=running();
  const allowed=ready(s)&&inSync();
  if((checking||opening)&&(!allowed||!mine(s)||(checking||opening)!==s?.id)){
    void shut('Audio input closed. Check the studio connection and slot time.');
  }
  if(preview&&(!owner||!allowed||previewId!==s?.id||!fresh(s)))stopMonitor('Monitor stopped. Waiting for fresh DJ audio.');
  show('banner',owner);
  const stale=navigator.onLine===false||offline||Date.now()-lastSync>(ready(list[0])?9000:23500);
  if(owner){
    const unknown=stale||(live&&!fresh(live));
    $('banner').classList.toggle('uncertain',!!unknown);
    $('banner').classList.toggle('hot',!!live);
    txt('sourceTitle',unknown?'Check studio connection':live?'Private live · DJ':'Private stream');
    txt('activeTitle',unknown?(live?'Last feed · '+live.name:'Current source unknown'):live?live.name:'Station mix selected');
    const age=Math.max(0,Math.floor((Date.now()-lastSync)/1000));
    txt('syncAge','Studio checked '+(age<1?'just now':age+'s ago')+(live&&live.last?' · DJ signal '+Math.max(0,Math.floor((time-live.last)/1000))+'s ago':''));
    show('cut',!!live);
    $('cut').disabled=cutting;
    txt('cut',cutting?'Switching…':'Cut to station mix');
  }
  void keepAwake(!document.hidden&&!!(sending||preview||live&&owner&&!stale));
  show('onDeck',s);show('guest',mine(s));
  show('empty',!s);
  show('agenda',s);
  renderList(list);
  if(!s)return;
  const pre=time<s.start,hot=s.state==='live'&&fresh(s);
  txt('show',s.title);txt('artist',s.name);txt('times',period(s)+' · Lisbon');
  txt('count',countdown((pre?s.start:s.end)-time));
  txt('phase',pre?'Until slot starts':'Until slot ends');
  txt('state',stale?'Updating…':hot?'Live · private':!ready(s)?'Up next':pre?'Soundcheck':'Standby');
  txt('signal',stale?'Status unknown':fresh(s)?'Signal received':ready(s)?'No signal':'');
  if(owner){
    $('monitor').disabled=!preview&&(!allowed||!fresh(s));
    $('take').disabled=committing||cutting||pre||!allowed||!fresh(s)||hot;
    txt('take',hot?'Live privately':'Go live privately');
    if(!mine(s))return;
  }
  const input=checking===s.id,streaming=sending===s.id;
  txt('guide',!ready(s)?'Soundcheck opens '+dateTime(s.start-900000)+' Lisbon time. Sign in here 15 minutes early.':
    !inSync()?'Waiting for the studio clock…':
    streaming?(hot?'Your set is on the private stream. Keep this page open until you finish.':'Sending audio to the studio for preview. Only the producer can put it on the private stream.'):
    'Check your input locally first. Start sending shares audio with the studio. Only the producer can switch it to the private stream.');
  show('hardware',input);show('stop',input||opening);show('open',!input&&!opening&&ready(s));show('send',!streaming&&ready(s));
  $('open').disabled=!allowed||stopping||document.hidden;
  $('device').disabled=!!sending||!!opening||stopping;
  $('send').disabled=!input||stopping||!!opening||!allowed||document.hidden;
  txt('stop',streaming?'Stop sending':'Close input');
}

async function refresh(){
  if(!userId)return;
  clearTimeout(timer);
  const gen=generation,id=++serial,before=Date.now();
  try{
    const data=await api();
    if(gen!==generation||id!==serial)return;
    if(!Number.isFinite(data.now)||!Array.isArray(data.slots)||typeof data.owner!=='boolean')throw Error('Invalid studio response. Please refresh.');
    const first=!lastSync;
    offline=false;lastSync=Date.now();
    offset=data.now-(before+lastSync)/2;
    const priorOwner=owner;
    if(owner!==data.owner)roster='';
    owner=data.owner;
    if(!priorOwner&&owner)void setupAlerts(api,()=>owner&&gen===generation);
    if(priorOwner&&!owner){resetAlerts();stopMonitor();say('cutNote');say('notice');$('booking').reset();$('confirm').close()}
    slots=data.slots.filter(s=>Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.id).sort((a,b)=>a.start-b.start);
    show('room',true);show('front',false);show('adminLinks',owner);
    show('planner',owner);show('producer',owner);
    txt('heading',owner?'DJ control':'Remote DJ booth');
    txt('emptyText',owner?'Assign a slot below, then share the login link with your DJ.':'Check that the studio has the email shown below. New slots appear here automatically.');
    if(owner&&running()&&!cutting&&!$('cutNote').classList.contains('error'))say('cutNote');
    if(first&&owner&&!current())$('planner').open=true;
    if(owner)$('booking').elements.date.min=dateFmt.format(now());
    say('connection');say('access');
    tick();
    if(preview&&previewId===current()?.id)preview.update(current());
  }catch(e){
    if(gen!==generation||id!==serial)return;
    if(e.status===401||e.status===403){
      clearRoom();say('access',e.status===403?'Verify your SoundBunker email to open the booth.':'Your session ended. Sign in again.',true);
      return;
    }
    if(!lastSync){
      say('access',e.message||'Unable to open the booth.',true);
      show('retry',true);
    }else{if(Date.now()-lastSync>9000)offline=true;say('connection','Connection interrupted. Checking the studio again…',true);tick()}
  }finally{
    if(gen===generation&&serial===id){
      const delay=!lastSync||ready(ordered()[0])||Date.now()-lastSync>9000?2000:Math.min(15000,Math.max(1200,(ordered()[0]?.start??Infinity)-now()-900000));
      timer=setTimeout(refresh,delay);
    }
  }
}

async function change(body,success){
  if(!owner||committing)return false;
  const gen=generation,target=body.action==='book'?'bookStatus':'notice';
  committing=true;
  const submit=$('booking').querySelector('button');
  submit.disabled=true;
  say(target,'Contacting the studio…');tick();
  try{
    await api({body});
    if(gen!==generation)return false;
    say(target);say('notice',success);
    if(body.action==='live')say('cutNote');
    if(body.action==='live'||body.action==='standby'){
      const changed=slots.find(s=>s.id===body.id);
      if(changed)changed.state=body.action;
    }
    return true;
  }catch(e){
    if(gen===generation)say(target,e.message||'No confirmation. Check the slot before trying again.',true);
    return false;
  }finally{
    if(gen===generation){
      committing=false;submit.disabled=false;tick();
      void refresh();
    }
  }
}
$('booking').onsubmit=async e=>{
  e.preventDefault();
  if(!owner||committing)return;
  const form=e.currentTarget;
  try{
    const f=Object.fromEntries(new FormData(form));
    const start=lisbon(f.date,f.time),end=start+Number(f.duration)*60000;
    if(start<now()-60000||start>now()+365*86400000)throw Error('Choose a start within the next year.');
    if(!f.name.trim()||!f.title.trim())throw Error('Enter both a DJ name and a show title.');
    if(await change({action:'book',email:f.email.trim().toLowerCase(),name:f.name.trim(),title:f.title.trim(),start,end},'Slot assigned. Share the DJ login link with the booked DJ.')){
      form.reset();$('planner').open=false;
    }
  }catch(err){say('bookStatus',err.message,true)}
};
$('take').onclick=()=>{
  const s=current();
  if(owner&&!cutting&&active(s)&&inSync()&&s.start<=now()&&fresh(s)&&s.state!=='live'&&!document.hidden)void change({action:'live',id:s.id},'The DJ is live on the private stream.');
};
// An unrelated booking request must never block the producer's emergency cut.
$('cut').onclick=async()=>{
  const s=running(),gen=generation;
  if(!owner||!s||cutting)return;
  cutting=true;stopMonitor();say('cutNote','Asking the studio to switch…');tick();
  try{
    await api({body:{action:'standby',id:s.id}});
    if(gen!==generation||!owner)return;
    const slot=slots.find(v=>v.id===s.id);
    if(slot)slot.state='standby';
    say('cutNote');say('notice','Station mix selected. The DJ is on standby.');
  }catch{
    if(gen===generation&&owner)say('cutNote','Cut unconfirmed. Check the source before retrying.',true);
  }finally{
    if(gen===generation){cutting=false;tick();void refresh()}
  }
};
$('copy').onclick=async()=>{
  const link='https://www.soundbunker.pt/radio/dj.html';
  try{await navigator.clipboard.writeText(link);say('notice','DJ login link copied.')}
  catch{say('notice',link)}
};
$('refresh').onclick=()=>void refresh();

function stopMonitor(note=''){
  const prior=preview;
  preview=null;previewId='';
  prior?.stop();
  txt('monitor','Monitor DJ');say('monitorStatus',note);
}
$('monitor').onclick=async()=>{
  if(preview){stopMonitor();return}
  const s=current();
  if(!owner||!inSync()||!ready(s)||!fresh(s)||document.hidden)return;
  const instance=new Monitor(
    (id,seq)=>api({query:'?action=monitor&id='+encodeURIComponent(id)+'&seq='+seq,bytes:true}),
    value=>{if(preview===instance)say('monitorStatus',value)}
  );
  preview=instance;previewId=s.id;txt('monitor','Stop monitor');
  try{await instance.start(s)}
  catch(e){if(preview===instance)stopMonitor(e.message||'Unable to monitor. Try again.')}
};

async function shut(note='Audio input closed.',error=false){
  const id=sending,gen=generation;
  sending='';checking='';opening='';
  const prior=mic;
  mic=null;
  prior?.close();
  if(id)stopping=true;
  say('sourceStatus',note,error);
  tick();
  if(id){
    try{await api({body:{action:'stop',id}})}
    catch{
      if(gen===generation)say('sourceStatus','Input closed locally. Studio stop unconfirmed. The feed expires if the signal drops.',true);
    }
    finally{
      if(gen===generation){stopping=false;tick();void refresh()}
    }
  }
}

async function startInput(deviceId){
  const s=current();
  if(!mine(s)||!ready(s)||!inSync()||sending||opening||stopping||document.hidden)return;
  mic?.close();checking='';opening=s.id;
  const source=mic=new Source();
  say('sourceStatus','Opening input…');tick();
  try{
    await source.open(deviceId);
    if(source!==mic)return;
    const devices=await source.devices().catch(()=>[]);
    if(source!==mic)return;
    if(document.hidden||!mine(s)||!inSync()||!ready(current())||current()?.id!==s.id){
      void shut('Audio input closed. Check the studio connection and slot time.');
      return;
    }
    $('device').replaceChildren(new Option('Default input',''));
    for(const device of devices)if(device.deviceId)$('device').add(new Option(device.label,device.deviceId));
    if(deviceId)$('device').value=deviceId;
    checking=s.id;opening='';
    say('sourceStatus','Local soundcheck only. No audio is being sent.');
    tick();
  }catch(e){
    if(source===mic)void shut(e.name==='NotAllowedError'?'Allow audio input in your browser, then try again.':e.message||'Unable to open the input.',true);
  }
}
$('open').onclick=()=>void startInput('');
$('device').onchange=e=>void startInput(e.target.value);
$('stop').onclick=()=>void shut();
$('send').onclick=()=>{
  const s=current(),source=mic;
  if(!mine(s)||!source?.opened||!ready(s)||!inSync()||checking!==s.id||sending||stopping||document.hidden)return;
  sending=s.id;
  try{
    source.start(async(bytes,signal)=>{
      if(source!==mic||sending!==s.id||!inSync()||!mine(current())||!ready(current())||s.id!==current()?.id)throw Error('The studio is no longer available.');
      await api({query:'?action=audio&id='+encodeURIComponent(s.id),body:bytes,signal});
    },e=>{
      if(source===mic)void shut(e.message||'Sending interrupted. Check your connection.',true);
    });
    say('sourceStatus','Sending to the studio. Keep Broadcast open and the screen unlocked.');
    tick();
  }catch(e){void shut(e.message,true)}
};

function meter(){
  if(!mic||!checking)return;
  if(!mic.opened){
    void shut('Input disconnected. Reconnect your mixer and check the input again.',true);
    return;
  }
  const value=mic.level(),db=Math.max(-60,Math.min(0,20*Math.log10(value||.00001)));
  $('meter').firstElementChild.style.transform='scaleX('+(-db/60)+')';
  $('meter').setAttribute('aria-valuenow',String(Math.round(db)));
  txt('db',db<=-60?'−∞ dB':Math.round(db)+' dB');
}

function clearRoom(){
  resetAlerts();void keepAwake(false);cutting=offline=false;say('cutNote');say('syncAge');
  generation++;serial++;userId='';email='';selected='';slots=[];owner=false;lastSync=0;
  clearTimeout(timer);
  stopMonitor();mic?.close();mic=null;checking=opening=sending='';stopping=false;
  committing=false;roster='';$('slots').replaceChildren();
  $('confirm').onclose=null;
  if($('confirm').open)$('confirm').close();
  $('booking').reset();$('booking').querySelector('button').disabled=false;
  $('planner').open=false;
  for(const id of ['notice','connection','bookStatus','access','sourceStatus','account','artist','show','cancelText','activeTitle','times'])say(id);
  for(const id of ['room','logout','retry','adminLinks','planner','banner','producer','guest','onDeck','agenda','empty'])show(id,false);
  show('front',true);
  $('enter').disabled=!client;
}

function account(session){
  const uid=session?.user?.id||'';
  if(uid&&uid===userId&&email===(session.user.email?.trim().toLowerCase()||''))return;
  clearRoom();
  if(!uid)return;
  userId=uid;email=session.user.email?.trim().toLowerCase()||'';txt('account',session.user.email||'Signed in');
  show('logout',true);$('enter').disabled=true;
  say('access','Checking your slots…');void refresh();
}
$('logout').onclick=async()=>{
  $('logout').disabled=true;
  if(mic)await shut();
  stopMonitor();
  try{
    const {error}=await client.auth.signOut({scope:'local'});
    if(error)throw error;
    account(null);
  }catch{say(lastSync?'connection':'access','Could not sign out. Check your connection and try again.',true)}
  finally{$('logout').disabled=false}
};
$('login').onsubmit=async e=>{
  e.preventDefault();
  if(!client||$('enter').disabled)return;
  $('enter').disabled=true;say('access','Signing in…');
  const form=e.currentTarget;
  try{
    const {data,error}=await client.auth.signInWithPassword({email:form.elements.email.value.trim(),password:form.elements.password.value});
    if(error||!data.session)throw Error();
    form.reset();account(data.session);
  }catch{
    $('enter').disabled=false;
    say('access','Could not sign in. Verify your SoundBunker email and password, or reset your password.',true);
  }
};
$('retry').onclick=()=>location.reload();
async function connect(){
  try{
    const config=await fetch('/api/supabase-config',{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!config.ok||!window.supabase)throw Error();
    const {url,key}=await config.json();
    client=window.supabase.createClient(url,key,{auth:{detectSessionInUrl:false}});
    client.auth.onAuthStateChange((event,session)=>{
      if(event==='SIGNED_OUT')account(null);
      else if(event==='SIGNED_IN'||event==='USER_UPDATED')setTimeout(()=>void client.auth.getSession().then(({data})=>account(data.session)),0);
    });
    const {data,error}=await client.auth.getSession();
    if(error)throw error;
    account(data.session);
  }catch{
    say('access','Unable to connect. Check your internet connection and reload the booth.',true);
    show('retry',true);
  }
}

$('syncNow').onclick=()=>void refresh();
window.addEventListener('offline',()=>{offline=true;if(userId)say('connection','Offline. Reconnect to verify the studio source.',true);tick()});
window.addEventListener('online',()=>void refresh());
navigator.serviceWorker?.addEventListener('message',e=>{if(e.data==='refresh-booth')void refresh()});
window.addEventListener('pagehide',()=>{
  void keepAwake(false);
  stopMonitor();
  if(mic)void shut('Audio input closed when the booth was left.');
});
window.addEventListener('pageshow',e=>{if(e.persisted&&userId)void refresh()});
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&userId)void refresh();
  tick();
});
setInterval(tick,250);
setInterval(meter,100);
void connect();
