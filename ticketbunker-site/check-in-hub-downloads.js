(()=>{
 'use strict';
 // /check-in-hub: the Mac and Windows buttons open the Organiser Portal by default. When /api/hub-release
 // reports a verified release, they download the installer directly instead.
 const REPO='https://github.com/Soundbunkeralgarve/soundbunker-website/releases/download/';
 const ok=(r,tag,file)=>r&&r.available===true&&/^\d+\.\d+\.\d+$/.test(r.version||'')&&Array.isArray(r.downloads)&&r.downloads.length>0&&r.downloads.every(x=>x.url===REPO+tag+r.version+'/'+file(r.version,x.arch));
 const get=channel=>fetch('/api/hub-release?channel='+channel,{credentials:'omit',signal:AbortSignal.timeout(15000)}).then(r=>r.ok?r.json():null).catch(()=>null);
 function setButton(kind,url,version){
  const a=document.querySelector('[data-hub-dl="'+kind+'"]');if(!a)return;
  a.href=url;a.rel='noopener';a.querySelector('small').textContent='Download '+version+' for';
 }
 function note(parts){
  const p=document.querySelector('[data-hub-dl-note]');if(!p||!parts.length)return;
  const extra=document.createElement('p');extra.className='platforms';
  for(const part of parts){
   if(typeof part==='string')extra.append(part);
   else{const a=document.createElement('a');a.href=part.href;a.rel='noopener';a.textContent=part.text;extra.append(a);}
  }
  p.before(extra);
 }
 async function run(){
  const [mac,win]=await Promise.all([get('mac-testing'),get('win-testing')]);
  const parts=[];
  if(ok(mac,'ticketbunker-mac-v',(v,arch)=>`TicketBunker-Hub-${v}-mac-${arch}.dmg`)){
   const arm=mac.downloads.find(x=>x.arch==='arm64'),intel=mac.downloads.find(x=>x.arch==='x64');
   if(arm)setButton('mac',arm.url,mac.version);
   if(intel)setButton('mac-intel',intel.url,mac.version);
   parts.push('Not sure which Mac you have? Apple menu → About This Mac: "Apple M1" or newer is Apple chip, "Intel" is Intel. ');
  }
  if(ok(win,'ticketbunker-win-v',v=>`TicketBunker-Hub-${v}-win-x64.exe`)){
   setButton('win',win.downloads[0].url,win.version);
   parts.push(win.signed?'Windows 10 (2004) or later, 64-bit.':'Windows 10 (2004) or later, 64-bit. The Windows test build is not code-signed yet: if Windows says it protected your PC, choose More info → Run anyway.');
  }
  note(parts);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>void run(),{once:true});else void run();
})();
