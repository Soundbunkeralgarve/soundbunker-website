// The broadcast desk must never recover a cached state or replay an action.
const desk='/radio/dj.html';
self.addEventListener('fetch',event=>{
  const r=event.request,u=new URL(r.url);
  if(r.method!=='GET'||r.mode!=='navigate'||u.origin!==location.origin||u.pathname!==desk||u.search)return;
  event.respondWith(fetch(r,{cache:'no-store'}).catch(()=>new Response(
    '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Broadcast offline</title><body style="color:white;background:#101014;font:1rem/1.6 system-ui;margin:14vh 7vw"><h1>Broadcast offline</h1><p>Studio controls need an internet connection. No commands are queued.</p><a style="color:#c3afff" href="/radio/dj.html">Reconnect to the studio</a></body></html>',
    {status:503,headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}}
  )));
});
self.addEventListener('push',event=>{
  let test=false;
  try{test=event.data.json().kind==='test'}catch{}
  event.waitUntil(self.registration.showNotification('SoundBunker FM · Broadcast',{
    body:test?'Test received. DJ alerts are ready on this device.':'Check your DJ feed. Open Broadcast to review the handover.',
    tag:test?'dj-test':'dj-interruption',icon:'/radio/broadcast/broadcast-192.png'
  }));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const tabs=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const booth=tabs.find(t=>new URL(t.url).origin===location.origin&&new URL(t.url).pathname===desk);
    if(booth){await booth.focus();booth.postMessage('refresh-booth')}
    else await self.clients.openWindow(desk);
  })());
});
