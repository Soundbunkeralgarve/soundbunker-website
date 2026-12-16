'use strict';
(() => {
  const box = document.getElementById('archive');
  if (!box || box.querySelector('audio')) return;
  const main = document.getElementById('audio');
  const mainButton = document.getElementById('play');
  const origin = 'https://radio.soundbunker.pt/replays/';
  const local = location.protocol === 'file:';
  const date = new Intl.DateTimeFormat('en-GB', { day:'numeric', month:'short', year:'numeric', timeZone:'Europe/Lisbon' });
  const stamp = seconds => {
    const n = Math.floor(seconds);
    return (n>=3600 ? Math.floor(n/3600)+':' : '') +
      String(Math.floor(n/60)%60).padStart(n>=3600?2:1,'0') + ':' + String(n%60).padStart(2,'0');
  };
  function el(type, className='', text='') {
    const node = document.createElement(type);
    node.className = className;
    node.textContent = text;
    return node;
  }
  const header = el('div','section-head');
  const title = el('h2','','Listen Back');
  title.id = 'archive-heading';
  box.setAttribute('aria-labelledby',title.id);
  const back = el('a','archive-return','Back to player');
  back.href = '#listen';
  const status = el('p','archive-state');
  status.setAttribute('role','status');
  const retry = el('button','archive-retry','Try again');
  retry.type='button';
  retry.hidden=true;
  const list = el('ol','archive-list');
  const audio = el('audio');
  audio.preload = 'none';
  audio.crossOrigin = 'anonymous';
  header.append(title,back);
  box.append(header,status,retry,list,audio);

  const entries = new Map();
  let selected = null, attempt = 0, expiry, loading = false, live = false;
  const empty = 'No shows are available for replay yet.';
  const playable = e => Date.parse(e.published)<=Date.now() && Date.now()<Date.parse(e.expires);
  function valid(e) {
    return e && typeof e.id==='string' && /^[a-z0-9][a-z0-9_-]{0,62}$/.test(e.id) &&
      e.url===origin+e.id+'.mp3' && [e.artist,e.title].every(x=>typeof x==='string' && x.trim() && x.length<=160) &&
      [e.published,e.expires].every(t=>typeof t==='string' && /Z$/.test(t)) &&
      Number.isSafeInteger(e.duration) && e.duration>0 && playable(e);
  }
  function paint(row) {
    const current = row===selected;
    const playing = current && !audio.paused;
    row.node.classList.toggle('is-playing',playing);
    row.controls.hidden = !current;
    row.button.setAttribute('aria-label',(playing?'Pause ':'Play ')+row.item.title+' by '+row.item.artist);
  }
  function media(action,callback) {
    try { navigator.mediaSession?.setActionHandler(action,callback); } catch {}
  }
  function session() {
    if (!selected || !navigator.mediaSession || !window.MediaMetadata) return;
    const {item} = selected, playing = navigator.mediaSession.metadata;
    if (playing?.title===item.title && playing.album==='SoundBunker FM · Listen Back') return;
    navigator.mediaSession.metadata = new MediaMetadata({title:item.title,artist:item.artist,album:'SoundBunker FM · Listen Back'});
  }
  function release() {
    if (!selected) return;
    ++attempt;
    const previous = selected;
    selected = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    paint(previous);
    status.textContent='';
    if (navigator.mediaSession?.metadata?.album==='SoundBunker FM · Listen Back') navigator.mediaSession.metadata=null;
    media('play',()=>{ if (main?.paused) mainButton?.click(); });
    for (const action of ['pause','stop']) media(action,()=>{ if (main && !main.paused) mainButton?.click(); });
    media('seekto',null);
  }
  function refreshPosition() {
    if (!selected) return;
    const {range,elapsed,item} = selected;
    const duration = Number.isFinite(audio.duration) && audio.duration>0 ? audio.duration : item.duration;
    range.disabled = audio.readyState<1;
    range.max = String(duration);
    range.value = String(audio.currentTime);
    elapsed.textContent = stamp(audio.currentTime);
    range.setAttribute('aria-valuetext',elapsed.textContent+' of '+stamp(duration));
    if (!audio.paused) session();
  }
  function seek(seconds) {
    if (selected && audio.readyState && Number.isFinite(seconds)) {
      audio.currentTime = Math.max(0,Math.min(seconds,Number(selected.range.max)));
      refreshPosition();
    }
  }
  function pauseMain() {
    if (!main) return;
    if (mainButton?.classList.contains('active')) mainButton.click();
    if (!main.paused) main.pause();
  }
  async function toggle(row) {
    if (!playable(row.item)) { prune(); return; }
    if (row===selected && !audio.paused) {
      ++attempt;
      audio.pause();
      status.textContent='';
      paint(row);
      return;
    }
    pauseMain();
    if (selected!==row) {
      release();
      selected = row;
      audio.src = row.item.url;
      media('play',()=>{ if (audio.paused) void toggle(row); });
      media('pause',()=>{ if (!audio.paused) void toggle(row); });
      media('stop',release);
      media('seekto',e=>seek(e.seekTime));
    }
    const token = ++attempt;
    status.textContent='Loading replay…';
    try {
      const start = audio.play();
      paint(row);
      refreshPosition();
      await start;
      if (token===attempt) status.textContent='';
    } catch {
      if (token===attempt) {
        release();
        status.textContent='Replay unavailable. Check your connection or choose another show.';
      }
    }
  }
  function makeRow(item) {
    const node = el('li','archive-item');
    const button = el('button','archive-play');
    button.type='button';
    const copy = el('div','archive-copy');
    copy.append(el('strong','',item.title), el('p','',item.artist+' · '+date.format(new Date(item.published))));
    const length = el('span','archive-time',stamp(item.duration));
    const controls = el('div','archive-controls');
    const elapsed = el('span','archive-time','0:00');
    const range = el('input','archive-range');
    range.type='range';
    range.min='0';
    range.max=String(item.duration);
    range.step='0.1';
    range.value='0';
    range.disabled=true;
    range.setAttribute('aria-label','Seek in '+item.title);
    controls.append(elapsed,range);
    node.append(button,copy,length,controls);
    const row = {node,button,controls,range,elapsed,item};
    button.onclick=()=>void toggle(row);
    range.oninput=()=>{ if (row===selected) seek(Number(range.value)); };
    paint(row);
    return row;
  }
  function prune() {
    clearTimeout(expiry);
    let next=Infinity;
    for (const [id,row] of entries) {
      if (!playable(row.item)) {
        if (row===selected) release();
        row.node.remove();
        entries.delete(id);
      } else next=Math.min(next,Date.parse(row.item.expires));
    }
    if (!entries.size && !retry.hidden) return;
    if (!entries.size) status.textContent=empty;
    if (Number.isFinite(next)) expiry=setTimeout(prune,Math.min(2147483000,Math.max(1,next-Date.now())));
  }
  function draw(rows) {
    const latest = new Map(rows.filter(valid).sort((a,b)=>Date.parse(b.published)-Date.parse(a.published)).map(e=>[e.id,e]));
    for (const [id,row] of entries) {
      if (JSON.stringify(row.item)!==JSON.stringify(latest.get(id))) {
        if (selected===row) release();
        row.node.remove();
        entries.delete(id);
      }
    }
    let i=0;
    for (const [id,item] of latest) {
      if (!entries.has(id)) entries.set(id,makeRow(item));
      const node=entries.get(id).node;
      if (list.children[i]!==node) list.insertBefore(node,list.children[i]||null);
      i++;
    }
    retry.hidden=true;
    status.textContent='';
    prune();
  }
  async function get(url) {
    const res=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10000)});
    if (!res.ok) throw new Error();
    return res.json();
  }
  async function refresh() {
    if (local) { draw([]); return; }
    if (loading) return;
    loading=true;
    try {
      const station=await get('/radio/station.json');
      live=station.enabled===true;
      const data=await get(live?origin+'index.json':'/radio/replays.json');
      if (!Array.isArray(data?.episodes)) throw new Error();
      draw(data.episodes);
    } catch {
      prune();
      retry.hidden=false;
      status.textContent='Couldn’t refresh Listen Back.';
    } finally { loading=false; }
  }
  retry.onclick=refresh;
  back.onclick=()=>{
    const wasPlaying=selected && !audio.paused;
    release();
    if (wasPlaying && live && main?.paused && !mainButton?.disabled) mainButton?.click();
  };
  main?.addEventListener('play',()=>{ if (!main.paused) release(); });
  audio.addEventListener('playing',()=>{ if(selected && !audio.paused){ pauseMain(); paint(selected); session(); } });
  audio.addEventListener('pause',()=>{ if (selected) paint(selected); });
  audio.addEventListener('ended',release);
  audio.addEventListener('error',()=>{
    if (selected && audio.error) {
      release();
      status.textContent='Replay unavailable. Check your connection or choose another show.';
    }
  });
  audio.addEventListener('timeupdate',()=>{ if (selected && !playable(selected.item)) prune(); else refreshPosition(); });
  audio.addEventListener('loadedmetadata',refreshPosition);
  if (!local) {
    setInterval(()=>{ if (!document.hidden) void refresh(); },120000);
    document.addEventListener('visibilitychange',()=>{ if (!document.hidden) { prune(); void refresh(); } });
  }
  void refresh();
})();
