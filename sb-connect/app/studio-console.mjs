// Tactile console: binds the studio controls to the session's real state.
// Everything shown here comes from actual streams, members, audio levels and recorder state.
// Monitor controls (fader, pan, mute, solo, master) only change what this person hears;
// they sit after the clean PCM tap, so they never alter a recorded take or the DAW bridge feed.
const FLOOR_DB = -60, OFF_DB = -61, STALE_MS = 350, PEAK_HOLD_MS = 1500, CLIP_HOLD_MS = 2500;
const VU_REF_DBFS = -18; // 0 VU
const dbToGain = db => db <= FLOOR_DB ? 0 : Math.pow(10, db / 20);
const toDb = v => v > 0 ? 20 * Math.log10(v) : -Infinity;
const fmtDb = db => !Number.isFinite(db) || db <= FLOOR_DB ? '−∞' : (db > 0 ? '+' : '') + db.toFixed(1).replace('-', '−');
const MUSIC = ['performance', 'studio'];

const RECIPES = {
  cubase: 'Insert the SB Connect Audio Bridge (VST3) on an audio track. Set the bridge to the performer’s channel, tick “Feed to DAW bridge” on their card under People, then record-enable that track. Check the printed file, not only the meter. Status: route present in source; a Cubase recording on real hardware has not been verified yet.',
  logic: 'Insert the SB Connect Audio Bridge Audio Unit and use the native SB Connect Remote MIDI input. Status: the current Mac beta build fails Audio Unit validation, so until that is fixed route the performer with “Standalone audio output” or import their clean WAV from Files › Takes.',
  other: 'The same VST3/AU bridge may load, but this host has no verified profile. Treat it as untested: record a short test and check the printed file before a real take.',
  protools: 'There is no AAX plug-in. Choose “Standalone audio output” on the performer’s card under People and route that output into Pro Tools through your interface or a virtual audio device, or import their clean WAV from Files › Takes.'
};

export function createConsole(ctx) {
  const {state, audio, $, esc, status, can, owner, engineer, stopStream, applyAudioPermissions} = ctx;
  const levels = new Map();       // key -> {rms, peak, at}
  const holds = new Map();        // strip id -> {peak, at, clipAt}
  const remoteRec = new Set();
  let mix = {}, pinned = null, netStats = {}, preflight = null, lastRoute = '', frame = 0, vu = {input: -40, monitor: -40};
  const isOnline = m => Boolean(m.client_id && m.last_seen_at && Date.now() - Date.parse(m.last_seen_at) < 15000);
  const mixFor = id => (mix[id] ||= {db: 0, pan: 0, mute: false, solo: false});
  const storeKey = () => state.room && state.user ? 'sb-mix-' + state.room.id + '-' + state.user.id : null;
  const saveMix = () => { const key = storeKey(); if (key) localStorage.setItem(key, JSON.stringify(mix)); };
  function loadMix() { mix = {}; try { const key = storeKey(); if (key) mix = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { mix = {}; } }

  // ---------- levels (fed from the real PCM worklet blocks) ----------
  function level(key, rms, samples) {
    let peak = 0;
    if (samples instanceof Float32Array) for (let i = 0; i < samples.length; i++) { const a = Math.abs(samples[i]); if (a > peak) peak = a; }
    else peak = rms;
    levels.set(key, {rms, peak, at: performance.now()});
    if (preflight && (key === 'local-preflight' || key === 'local-performance')) { preflight.maxPeak = Math.max(preflight.maxPeak, peak); if (peak >= 0.999) preflight.clipped = true; if (rms > 0.0005) preflight.heard = true; }
  }
  function read(keys) {
    const now = performance.now(); let rms = 0, peak = 0, live = false;
    for (const key of keys) { const l = levels.get(key); if (l && now - l.at < STALE_MS) { live = true; rms = Math.max(rms, l.rms); peak = Math.max(peak, l.peak); } }
    return {rms, peak, live};
  }
  const selfKeys = () => preflight && !state.streams.has('performance') ? ['local-preflight'] : ['local-performance'];
  const peerKeys = id => ['performance', 'studio', 'talkback'].map(k => id + '-' + k);

  // ---------- monitor mix ----------
  function gain(peerId, kind) {
    const m = mixFor(peerId);
    if (m.mute) return 0;
    if (kind === 'talkback') return 1;               // talk stays natural; only Mute silences it
    const soloed = Object.entries(mix).some(([id, x]) => x.solo && state.remote.has(id));
    if (soloed && !m.solo) return 0;
    return dbToGain(m.db);
  }
  function applyPan(peerId) { const p = mixFor(peerId).pan / 100; for (const kind of MUSIC) audio.pan(peerId + '-' + kind, p); }
  function applyAll() { for (const id of state.remote.keys()) { applyAudioPermissions(id); applyPan(id); } }

  // ---------- strips ----------
  function members() {
    const me = state.members.find(m => m.user_id === state.user?.id);
    return [me, ...state.members.filter(m => m.user_id !== state.user?.id)].filter(Boolean).slice(0, 6);
  }
  function stripHtml(member) {
    const self = member.user_id === state.user.id, id = esc(member.user_id), name = esc(member.name), m = mixFor(member.user_id);
    const host = member.user_id === state.room.host_user_id;
    const sub = [esc(member.role), host ? 'Engineer' : '', member.channel ? 'Ch ' + member.channel : ''].filter(Boolean).join(' · ');
    const meter = `<div class="meter" data-meter="${id}" aria-hidden="true"><span class="meter-fill"></span><span class="meter-peak"></span></div>`;
    const head = `<header><span class="lamp" data-lamp="online"></span><strong title="${name}">${self ? 'You' : name}</strong><small>${self ? esc(sourceName()) : sub}</small></header>`;
    const feeds = `<footer class="feeds">${['performance', 'talkback', 'studio'].map(k => `<span data-feed="${k}">${{performance: 'PERF', talkback: 'TALK', studio: 'DAW'}[k]}</span>`).join('')}</footer>`;
    if (self) return `<article class="strip strip-self${host ? ' strip-engineer' : ''}" data-strip="${id}">${head}<div class="strip-self-note">Hear yourself through your interface’s direct monitor.</div><div class="fader-bay">${scale()}<div class="fader-slot fader-slot-empty"></div>${meter}</div><output class="readout" data-readout="${id}">−∞</output><div class="keys"><span class="lamp-key" data-lamp="clip" title="Input clipped in the last few seconds">CLIP</span><span class="lamp-key" data-lamp="rec" title="Your clean take is recording">REC</span></div>${feeds}</article>`;
    return `<article class="strip${host ? ' strip-engineer' : ''}" data-strip="${id}">${head}
<div class="knob-wrap"><input class="knob-input" type="range" min="-100" max="100" step="1" value="${m.pan}" data-pan="${id}" aria-label="Pan ${name} in your monitor" aria-valuetext="${panText(m.pan)}"><span class="knob" aria-hidden="true"></span><span class="knob-scale" aria-hidden="true"><b>L</b>PAN<b>R</b></span></div>
<div class="fader-bay">${scale()}<div class="fader-slot"><input class="fader" type="range" min="${OFF_DB}" max="0" step="0.5" value="${m.db}" data-fader="${id}" aria-label="${name} level in your monitor" aria-valuetext="${fmtDb(m.db)} dB"></div>${meter}</div>
<output class="readout" data-readout="${id}">${fmtDb(m.db)} dB</output>
<div class="keys"><button class="mini-key key-mute" data-mute="${id}" aria-pressed="${m.mute}" title="Mute ${name} in your monitor">M</button><button class="mini-key key-solo" data-solo="${id}" aria-pressed="${m.solo}" title="Solo ${name}’s music in your monitor">S</button><span class="lamp-key" data-lamp="rec" title="${name} is recording a clean local take">REC</span></div>${feeds}</article>`;
  }
  const scale = () => '<div class="fader-scale" aria-hidden="true"><b>0</b><b>-6</b><b>-12</b><b>-24</b><b>-36</b><b>-∞</b></div>';
  const panText = v => v === 0 ? 'Centre' : Math.abs(v) + '% ' + (v < 0 ? 'left' : 'right');
  function paintKnob(input) {
    const knob = input.parentElement.querySelector('.knob'); if (!knob) return;
    const min = Number(input.min), max = Number(input.max), t = (Number(input.value) - min) / (max - min);
    knob.style.setProperty('--turn', (-135 + t * 270) + 'deg');
  }
  function render() {
    if (!state.room || !state.user) return;
    const root = $('strips'); const list = members();
    root.innerHTML = list.map(stripHtml).join('') || '<p class="small">Nobody is connected yet.</p>';
    root.querySelectorAll('.knob-input').forEach(paintKnob);
    paintKnob($('masterLevel'));
    syncKeys(true);
  }
  $('strips').addEventListener('input', event => {
    const t = event.target;
    if (t.dataset.fader) { const m = mixFor(t.dataset.fader); m.db = Number(t.value) <= FLOOR_DB ? OFF_DB : Number(t.value); t.setAttribute('aria-valuetext', fmtDb(m.db) + ' dB'); const out = $('strips').querySelector(`[data-readout="${CSS.escape(t.dataset.fader)}"]`); if (out) out.textContent = fmtDb(m.db) + ' dB'; applyAll(); saveMix(); }
    if (t.dataset.pan) { const m = mixFor(t.dataset.pan); m.pan = Math.abs(Number(t.value)) < 4 ? 0 : Number(t.value); t.setAttribute('aria-valuetext', panText(m.pan)); paintKnob(t); applyPan(t.dataset.pan); saveMix(); }
  });
  $('strips').addEventListener('dblclick', event => { const t = event.target.closest('.knob-wrap,.fader-slot'); const input = t?.querySelector('input'); if (!input) return; input.value = 0; input.dispatchEvent(new Event('input', {bubbles: true})); });
  $('strips').addEventListener('click', event => {
    const mute = event.target.closest('[data-mute]'), solo = event.target.closest('[data-solo]');
    const key = mute || solo; if (!key) return;
    const m = mixFor(key.dataset.mute || key.dataset.solo);
    if (mute) m.mute = !m.mute; else m.solo = !m.solo;
    key.setAttribute('aria-pressed', String(mute ? m.mute : m.solo)); applyAll(); saveMix();
  });
  $('masterLevel').addEventListener('input', event => { const db = Number(event.target.value); audio.setMaster(dbToGain(db)); $('masterValue').textContent = fmtDb(db) + ' dB'; event.target.setAttribute('aria-valuetext', fmtDb(db) + ' dB'); paintKnob(event.target); localStorage.setItem('sb-master-db', String(db)); });
  { const saved = Number(localStorage.getItem('sb-master-db')); if (Number.isFinite(saved) && saved <= 0 && saved >= -60) { $('masterLevel').value = saved; audio.setMaster(dbToGain(saved)); $('masterValue').textContent = fmtDb(saved) + ' dB'; } }

  // ---------- rooms ----------
  function room(name) {
    $('studioView').dataset.room = name;
    document.querySelectorAll('[data-room-key]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.roomKey === name)));
    if (name === 'write') document.querySelector('[data-tab="lyrics"]')?.click();
  }
  document.querySelectorAll('[data-room-key]').forEach(b => b.addEventListener('click', () => room(b.dataset.roomKey)));
  document.addEventListener('keydown', event => {
    if ($('studioView').hidden || !event.altKey || event.metaKey || event.ctrlKey) return;
    const name = {Digit1: 'control', Digit2: 'write', Digit3: 'live'}[event.code];
    if (name) { event.preventDefault(); room(name); }
  });

  // ---------- cameras ----------
  $('videoTiles').addEventListener('click', event => {
    const pin = event.target.closest('[data-pin]'); if (!pin) return;
    pinned = pinned === pin.dataset.pin ? null : pin.dataset.pin; decorateTiles();
  });
  function decorateTiles() {
    const any = [...$('videoTiles').children].some(t => t.dataset.user === pinned);
    if (!any) pinned = null;
    $('videoTiles').classList.toggle('has-pinned', Boolean(pinned));
    for (const tile of $('videoTiles').children) {
      const on = tile.dataset.user === pinned; tile.classList.toggle('pinned', on);
      const b = tile.querySelector('[data-pin]'); if (b) { b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Back to group' : 'Enlarge'; }
    }
  }

  // ---------- sound check (local only; nothing is sent) ----------
  function sourceName() { return ($('sourceName').value || '').trim() || 'Lead Vocal'; }
  $('sourceName').value = localStorage.getItem('sb-source-name') || '';
  $('sourceName').addEventListener('input', () => { localStorage.setItem('sb-source-name', $('sourceName').value.trim()); const own = $('strips').querySelector('.strip-self small'); if (own) own.textContent = sourceName(); });
  async function stopCheck(report = true) {
    if (!preflight) return; const p = preflight; preflight = null; clearTimeout(p.timer);
    p.stream?.getTracks().forEach(t => t.stop()); audio.remove('local-preflight');
    $('checkLevel').textContent = 'Check my level';
    if (!report) return;
    const peak = toDb(p.maxPeak);
    $('preflightReport').textContent = !p.heard ? 'No signal reached this input. Check the cable, the interface input, its gain and that the right input is selected.'
      : p.clipped ? 'Clipping detected (loudest peak ' + fmtDb(peak) + ' dBFS). Lower the gain on your interface; clipping cannot be fixed afterwards.'
      : peak < -30 ? 'Signal is very quiet (loudest peak ' + fmtDb(peak) + ' dBFS). Raise your interface gain a little and check again.'
      : 'Level looks healthy: loudest peak ' + fmtDb(peak) + ' dBFS with no clipping. ' + (p.settings || '');
  }
  $('checkLevel').addEventListener('click', async () => {
    if (preflight) return stopCheck();
    if (state.streams.has('performance')) { preflight = {maxPeak: 0, heard: false, clipped: false, live: true}; $('checkLevel').textContent = 'Finish check'; $('preflightReport').textContent = 'Your performance feed is live; play or sing at full performance level for a few seconds.'; preflight.timer = setTimeout(() => stopCheck(), 12000); return; }
    try {
      const device = $('performanceDevice').value;
      const stream = await navigator.mediaDevices.getUserMedia({audio: {...(device ? {deviceId: {exact: device}} : {}), channelCount: {ideal: 2}, echoCancellation: false, noiseSuppression: false, autoGainControl: false, sampleRate: {ideal: 48000}}, video: false});
      const track = stream.getAudioTracks()[0], s = track.getSettings();
      const channels = Math.min(2, Math.max(1, s.channelCount || 1));
      preflight = {stream, maxPeak: 0, heard: false, clipped: false, settings: 'The system reports ' + [s.sampleRate ? s.sampleRate + ' Hz' : '', s.channelCount ? s.channelCount + (s.channelCount === 1 ? ' channel' : ' channels') : ''].filter(Boolean).join(', ') + ' for “' + (track.label || 'this input') + '”.'};
      await audio.tap('local-preflight', stream, {monitor: false, channels, pcm: false});
      $('checkLevel').textContent = 'Finish check';
      $('preflightReport').textContent = 'Listening on this computer only. Sing or play at your loudest for a few seconds.';
      preflight.timer = setTimeout(() => stopCheck(), 12000);
    } catch (error) { preflight = null; $('preflightReport').textContent = (error.name === 'NotAllowedError' ? 'Microphone permission was refused. Allow CONNECT to use the microphone in your system privacy settings, then try again.' : error.name === 'NotFoundError' || error.name === 'OverconstrainedError' ? 'That input is no longer available. Refresh devices and choose it again.' : error.message); }
  });
  function deviceLabel() { const sel = $('performanceDevice'); return sel.value ? sel.selectedOptions[0]?.textContent || 'Selected input' : 'Default input'; }
  function renderRoute() {
    const me = state.members.find(m => m.user_id === state.user?.id), heard = read(selfKeys()).live || levels.has('local-performance') || levels.has('local-preflight');
    const steps = [
      ['Your input', deviceLabel(), heard ? 'ok' : 'wait', heard ? 'Signal seen' : 'Run the level check'],
      ['Named source', sourceName(), 'ok', ''],
      ['Sent to the room', state.streams.has('performance') ? 'Performance feed on' : 'Not sending', state.streams.has('performance') ? 'ok' : 'wait', state.streams.has('performance') ? '' : 'Press Send performance feed'],
      ['Engineer bridge channel', me?.channel ? 'Channel ' + me.channel : 'Not assigned', me?.channel ? 'ok' : 'wait', me?.channel ? '' : 'The room owner assigns this'],
      ['Recordable DAW track', 'Set up by the engineer', 'manual', 'Confirm with a short test take']
    ];
    const html = steps.map(([t, v, s, hint]) => `<li data-state="${s}"><span class="route-lamp" aria-hidden="true"></span><span><b>${esc(t)}</b>${esc(v)}${hint ? `<small>${esc(hint)}</small>` : ''}</span><span class="sr-only">${s === 'ok' ? 'done' : s === 'manual' ? 'checked by the engineer' : 'not done yet'}</span></li>`).join('');
    if (html !== lastRoute) { lastRoute = html; $('routeMap').innerHTML = html; }
  }
  $('dawHost').addEventListener('change', () => { $('dawRecipe').textContent = RECIPES[$('dawHost').value]; localStorage.setItem('sb-daw-host', $('dawHost').value); });
  $('dawHost').value = RECIPES[localStorage.getItem('sb-daw-host')] ? localStorage.getItem('sb-daw-host') : 'cubase'; $('dawRecipe').textContent = RECIPES[$('dawHost').value];

  // ---------- stop my audio ----------
  $('stopAudio').addEventListener('click', async () => {
    try { await stopCheck(false); for (const kind of ['performance', 'talkback', 'studio']) await stopStream(kind); await window.sb['midi-panic']().catch(() => {}); status('Everything you send is stopped: performance, talkback and DAW audio. Any take in progress was saved locally. Notes off was sent to MIDI.'); }
    catch (error) { status(error.message, true); }
  });

  // ---------- live state painting ----------
  function setKey(id, on) { const b = $(id); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); }
  function syncKeys(force) {
    setKey('togglePerformance', state.streams.has('performance'));
    setKey('toggleTalkback', state.streams.has('talkback'));
    setKey('toggleCamera', state.streams.has('camera'));
    $('recordTake').classList.toggle('is-on', state.recording);
    $('railRec').dataset.on = String(state.recording);
    $('railTimer').textContent = $('recordingTimer').textContent;
    const others = state.members.filter(m => remoteRec.has(m.user_id)).map(m => m.name);
    $('railRecText').textContent = state.recording ? 'Recording your clean take' : others.length ? others.join(', ') + ' recording' : 'Not recording';
    $('railRec').dataset.remote = String(!state.recording && others.length > 0);
    $('railTalk').dataset.on = String(state.streams.has('talkback'));
    $('railTalk').lastElementChild.textContent = state.streams.has('talkback') ? 'Talkback live' : 'Talkback off';
    const src = sourceName() + ' · ' + deviceLabel() + (state.streams.has('performance') ? ' · sending' : '');
    if ($('railSource').textContent !== src) $('railSource').textContent = src;
    const peers = Object.values(netStats), connected = state.rtc ? [...state.rtc.peers.values()].filter(p => p.pc.connectionState === 'connected').length : 0;
    const online = state.members.filter(m => m.user_id !== state.user?.id && isOnline(m)).length;
    $('railNet').textContent = !online ? 'Only you are here' : connected < online ? `Connecting ${connected}/${online}` : peers.length ? `${connected} connected · ${Math.max(...peers.map(p => p.rttMs))} ms worst RTT${peers.some(p => p.relay) ? ' · relay' : ''}` : `${connected} connected`;
    $('railNet').dataset.state = !online ? 'idle' : connected < online ? 'warn' : 'ok';
    $('studioView').classList.toggle('is-engineer', engineer());
    for (const strip of $('strips').children) {
      const id = strip.dataset.strip; if (!id) continue; const self = id === state.user?.id, member = state.members.find(m => m.user_id === id);
      strip.querySelector('[data-lamp="online"]').dataset.on = String(Boolean(member && (self || isOnline(member))));
      for (const feed of strip.querySelectorAll('[data-feed]')) feed.dataset.on = String(self ? state.streams.has(feed.dataset.feed) : Boolean(state.remote.get(id)?.has(feed.dataset.feed)));
      strip.querySelector('[data-lamp="rec"]').dataset.on = String(self ? state.recording : remoteRec.has(id));
      const m = mix[id]; strip.classList.toggle('is-muted', Boolean(!self && m && (m.mute || gain(id, 'performance') === 0 && Object.values(mix).some(x => x.solo))));
    }
  }
  function paintMeter(strip, id, keys) {
    const {rms, peak, live} = read(keys), now = performance.now(), db = toDb(rms), pdb = toDb(peak);
    let h = holds.get(id); if (!h) { h = {peak: -Infinity, at: 0, clipAt: 0}; holds.set(id, h); }
    if (pdb >= h.peak || now - h.at > PEAK_HOLD_MS) { h.peak = live ? pdb : -Infinity; h.at = now; }
    if (peak >= 0.999) h.clipAt = now;
    const pos = v => Number.isFinite(v) ? Math.max(0, Math.min(1, (v - FLOOR_DB) / -FLOOR_DB)) : 0;
    const meter = strip.querySelector('.meter');
    meter.style.setProperty('--level', pos(live ? db : -Infinity)); meter.style.setProperty('--peak', pos(h.peak));
    meter.dataset.live = String(live); meter.dataset.clip = String(now - h.clipAt < CLIP_HOLD_MS);
    const clip = strip.querySelector('[data-lamp="clip"]'); if (clip) clip.dataset.on = meter.dataset.clip;
    if (id === state.user?.id) strip.querySelector('.readout').textContent = live ? fmtDb(pdb) + ' pk' : 'No input';
  }
  function paintVu(which, value, live) {
    const target = live ? Math.max(-20, Math.min(3, value - VU_REF_DBFS)) : -22;
    vu[which] += (target - vu[which]) * 0.25;               // ~300 ms ballistics, display only
    const angle = -48 + (vu[which] + 22) / 25 * 96;
    const fig = $(which === 'input' ? 'vuInput' : 'vuMonitor');
    fig.style.setProperty('--needle', angle.toFixed(1) + 'deg'); fig.dataset.live = String(live); fig.dataset.hot = String(live && value - VU_REF_DBFS > 0);
    const out = $(which === 'input' ? 'vuInputValue' : 'vuMonitorValue'); const text = live ? fmtDb(value) + ' dBFS' : 'no signal';
    if (out.textContent !== text && frame % 6 === 0) out.textContent = text;
  }
  function tick() {
    requestAnimationFrame(tick);
    if ($('studioView').hidden || document.hidden) return;
    frame++; if (frame % 2) return;                            // ~30 fps is plenty for meters
    for (const strip of $('strips').children) { const id = strip.dataset.strip; if (id) paintMeter(strip, id, id === state.user?.id ? selfKeys() : peerKeys(id)); }
    const input = read(selfKeys()); paintVu('input', toDb(input.rms), input.live);
    if (preflight && !state.streams.has('performance')) $('inputMeter').style.width = Math.min(100, Math.sqrt(Math.max(0, input.live ? input.rms : 0)) * 130) + '%';
    const mon = audio.monitorLevel(); paintVu('monitor', mon ? toDb(mon.rms) : -Infinity, Boolean(mon && mon.rms > 0.00003));
    if (frame % 10 === 0) { syncKeys(); renderRoute(); }
  }
  requestAnimationFrame(tick);
  // Status messages fade after a while so they never sit over the cameras; errors stay until replaced.
  { const toast = $('studioStatus'); let timer = 0;
    new MutationObserver(() => { clearTimeout(timer); toast.classList.remove('is-faded'); if (toast.textContent && !toast.classList.contains('status-error')) timer = setTimeout(() => toast.classList.add('is-faded'), 9000); }).observe(toast, {childList: true, characterData: true, subtree: true}); }

  return {
    level, render, gain, applyPan, decorateTiles, sourceName,
    pinned: () => pinned,
    stats(value) { netStats = value || {}; },
    recordingPeer(id, active) { if (active) remoteRec.add(id); else remoteRec.delete(id); },
    peerGone(id) { remoteRec.delete(id); for (const k of peerKeys(id)) levels.delete(k); },
    enter() { loadMix(); remoteRec.clear(); levels.clear(); holds.clear(); pinned = null; lastRoute = ''; room('control'); render(); },
    async leave() { await stopCheck(false); remoteRec.clear(); levels.clear(); netStats = {}; }
  };
}
