(()=>{
 'use strict';
 // Fills the organiser portal's Mac and Windows hub cards from /api/hub-release, which only reports
 // releases that passed their checks (Mac: Developer ID + notarised; Windows: packaged startup test).
 const REPO='https://github.com/Soundbunkeralgarve/soundbunker-website/releases/download/';
 const done={mac:false,win:false};let busy=false,timer;
 const valid=(release,tag,file)=>release&&release.available===true&&release.testing===true&&/^\d+\.\d+\.\d+$/.test(release.version||'')&&Array.isArray(release.downloads)&&release.downloads.every(x=>x.url===REPO+tag+release.version+'/'+file(release.version,x.arch));
 async function get(channel){
  const response=await fetch('/api/hub-release?channel='+channel,{credentials:'omit',signal:AbortSignal.timeout(18000)});
  return response.ok?response.json():null;
 }
 function link(card,url,text){
  const a=document.createElement('a');a.className='hub-test-link';a.href=url;a.rel='noopener';a.textContent=text;
  card.querySelector('.hub-test-link').replaceWith(a);
 }
 async function mac(){
  const release=await get('mac-testing');
  if(!valid(release,'ticketbunker-mac-v',(v,arch)=>`TicketBunker-Hub-${v}-mac-${arch}.dmg`)||release.downloads.length!==2)return;
  const cards=[...document.querySelectorAll('[data-hub-mac-arch]')];
  if(cards.length!==2||!cards.every(card=>release.downloads.some(x=>x.arch===card.dataset.hubMacArch)))return;
  for(const card of cards){link(card,release.downloads.find(x=>x.arch===card.dataset.hubMacArch).url,'Download for Mac ↓');card.querySelector('p').textContent=release.version+' · signed & notarised by Apple';}
  const status=document.querySelector('[data-hub-mac-status]');if(status)status.textContent='Hub '+release.version+' early access. Rehearse with your event and scanner phones before your first night.';
  const help=document.querySelector('[data-hub-mac-help]');
  if(help){help.querySelector('strong').textContent='Installing on Mac';help.querySelector('p').textContent='Pick Apple silicon (M1 or later) or Intel. Open the DMG, drag the Hub into Applications and open it from there.';}
  done.mac=true;
 }
 async function win(){
  const release=await get('win-testing');
  if(!valid(release,'ticketbunker-win-v',v=>`TicketBunker-Hub-${v}-win-x64.exe`)||release.downloads.length!==1)return;
  const card=document.querySelector('[data-hub-win]');if(!card)return;
  link(card,release.downloads[0].url,'Download for Windows ↓');
  card.querySelector('p').textContent=release.version+(release.signed?' · signed installer':' · test build, not yet code-signed');
  const help=document.querySelector('[data-hub-win-help]');
  if(help&&!release.signed){help.hidden=false;}
  done.win=true;
 }
 async function refresh(){
  if((done.mac&&done.win)||busy||document.hidden||navigator.onLine===false)return;
  busy=true;clearTimeout(timer);
  try{await Promise.allSettled([done.mac?null:mac(),done.win?null:win()]);}
  finally{
   busy=false;
   if(!done.mac){const s=document.querySelector('[data-hub-mac-status]');if(s&&/Checking/.test(s.textContent))s.textContent='Mac downloads appear here once verified.';}
   if(!(done.mac&&done.win))timer=setTimeout(refresh,60000);
  }
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
 window.addEventListener('online',()=>void refresh());
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>void refresh(),{once:true});else void refresh();
})();
