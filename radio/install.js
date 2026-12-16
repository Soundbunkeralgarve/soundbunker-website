'use strict';
(() => {
  if (!isSecureContext || !('serviceWorker' in navigator) || window.top!==window.self) return;
  const install=document.getElementById('install'), mode=matchMedia('(display-mode: standalone)');
  const ua=navigator.userAgent;
  const ios=/iPad|iPhone|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
  const mac=/Macintosh/.test(ua)&&!/Chrome|Chromium|Firefox|Edg/.test(ua)&&/Version\/(1[7-9]|[2-9]\d).*Safari/.test(ua);
  let promptEvent, installed=false, ready=false;
  function refresh() {
    install.hidden=installed||mode.matches||navigator.standalone===true||!ready||!(promptEvent||ios||mac);
    if (!install.hidden) install.querySelector('span').textContent=promptEvent?'Install SoundBunker FM':ios?'Add to Home Screen':'Add to Dock';
  }
  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();promptEvent=event;refresh();
  });
  window.addEventListener('appinstalled',()=>{installed=true;promptEvent=null;refresh();});
  mode.addEventListener?.('change',refresh);
  install.onclick=async()=>{
    if (promptEvent) {
      const offer=promptEvent;promptEvent=null;refresh();
      try { await offer.prompt();await offer.userChoice; }
      catch {document.getElementById('notice').textContent='Open the browser menu to check installation options.';}
      return;
    }
    const here=location.origin+'/radio/';
    document.getElementById('steps').textContent=ios?
      'Open '+here+' in Safari. Tap Share, choose Add to Home Screen, turn on Open as Web App if shown, then tap Add.':
      'In Safari on macOS Sonoma or newer, open '+here+' and choose Share → Add to Dock. Select Add to finish.';
    document.getElementById('how').showModal();
  };
  navigator.serviceWorker.register('/radio/sw.js',{scope:'/radio/',updateViaCache:'none'}).then(reg=>{
    function active() {ready=reg.active?.state==='activated';refresh();}
    const worker=reg.installing||reg.waiting||reg.active;
    worker?.addEventListener('statechange',active);
    active();
  }).catch(()=>{install.hidden=true;});
})();
