'use strict';
// This scope owns only the radio offline page and its public visual assets.
// Never intercept the broadcast, programme data, messages, rehearsal or account pages.
const version='soundbunker-fm-offline-v2';
const fallback='/radio/offline.html';
const assets=[fallback,'/radio/icon-192.png','/radio/barlow.woff','/radio/duo.webp'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(version);
  await cache.addAll(assets.map(url=>new Request(url,{credentials:'same-origin',cache:'reload',redirect:'error'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const stale=(await caches.keys()).filter(k=>k.startsWith('soundbunker-fm-offline-') && k!==version);
  await Promise.all(stale.map(name=>caches.delete(name)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request, url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin||url.search||req.headers.has('authorization')) return;
  if(req.mode==='navigate' && ['/radio/','/radio/index.html'].includes(url.pathname)){
    event.respondWith((async()=>{
      try{
        const res=await fetch(req,{cache:'no-store',signal:AbortSignal.timeout(9000)});
        if (res.status<500) return res;
      }catch{}
      return (await caches.open(version)).match(fallback);
    })());
  } else if(assets.includes(url.pathname)){
    event.respondWith((async()=> (await (await caches.open(version)).match(url.pathname)) || fetch(req))());
  }
});
