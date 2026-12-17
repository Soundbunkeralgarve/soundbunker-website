const $=id=>document.getElementById(id);
const screenMode=matchMedia('(display-mode: standalone)');
const standalone=()=>screenMode.matches||navigator.standalone===true;
const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
const registration=(async()=>{
  if(!('serviceWorker' in navigator)||!window.isSecureContext)return null;
  try{
    const r=await navigator.serviceWorker.register('/radio/broadcast-worker.js',{scope:'/radio/dj.html',updateViaCache:'none'});
    if(r.active)return r;
    const worker=r.installing||r.waiting;
    if(worker&&worker.state!=='activated')await new Promise(resolve=>{
      const end=()=>{if(['activated','redundant'].includes(worker.state))resolve()};
      worker.addEventListener('statechange',end);
      end();setTimeout(resolve,6000);
    });
    return r.active?r:null;
  }catch{return null}
})();
let prompt=null;
function setupInstall(){
  $('install').hidden=standalone();
  $('iOS').hidden=!ios;
  $('other').hidden=ios;
}
setupInstall();
screenMode.addEventListener('change',setupInstall);
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e});
window.addEventListener('appinstalled',()=>{$('install').hidden=true;prompt=null});
$('install').onclick=async()=>{
  if(prompt){const saved=prompt;prompt=null;try{await saved.prompt();return}catch{}}
  $('installer').showModal();
};
let ticket=0;
export function resetAlerts(){
  ticket++;
  $('testAlert').onclick=null;$('testAlert').hidden=true;
  $('alerts').hidden=true;$('alertsStatus').textContent='';
  $('switchAlerts').onclick=null;$('switchAlerts').disabled=true;
}
export async function setupAlerts(api,isOwner){
  resetAlerts();
  const id=ticket,btn=$('switchAlerts'),label=$('alertsStatus');
  const current=()=>ticket===id&&isOwner();
  const note=text=>{if(current())label.textContent=text};
  const r=await registration;
  if(!current())return;
  $('alerts').hidden=false;
  if(ios&&!standalone())return note('Install Broadcast on your Home Screen, then open it there to turn on alerts.');
  if(!r?.pushManager||!('Notification' in window))return note('Push alerts are unavailable in this browser. Check the studio here while connected.');
  let subscription=null;
  try{subscription=await r.pushManager.getSubscription()}catch{return note('Notifications are unavailable on this device.')}
  if(!current())return;
  const draw=()=>{
    if(!current())return;
    btn.disabled=false;
    btn.textContent=subscription?'Turn off alerts':'Enable DJ alerts';
    btn.setAttribute('aria-pressed',String(!!subscription));
  };
  draw();
  const test=$('testAlert');
  test.hidden=!subscription;
  const press=async verify=>{
    if(!current()||btn.disabled)return;
    btn.disabled=true;test.disabled=true;
    const old=subscription;
    try{
      if(old&&!verify){
        await api({body:{action:'unsubscribe',subscription:old.toJSON()}});
        await old.unsubscribe();subscription=null;
        note('Alerts turned off on this device.');
      }else{
        const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
        if(!current())return;
        if(permission!=='granted')return note('Allow notifications for Broadcast in your device settings to enable alerts.');
        note('Connecting this device…');
        const {publicKey}=await api({query:'?action=alerts'});
        if(!current())return;
        const key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(publicKey.length/4)*4,'=')),ch=>ch.charCodeAt(0));
        subscription=old||await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
        if(!current()){if(!old)await subscription.unsubscribe();return}
        await api({body:{action:'subscribe',subscription:subscription.toJSON()}});
        note('Test notification sent. Check this device for delivery.');
      }
    }catch{
      if(!old&&subscription){await subscription.unsubscribe().catch(()=>{});subscription=null}
      note('Could not confirm the change. Check your connection and notification settings, then retry.');
    }finally{
      if(current()){draw();test.hidden=!subscription;test.disabled=false}
    }
  };
  btn.onclick=()=>void press(false);
  test.onclick=()=>void press(true);
  test.disabled=false;
  note(subscription?'This device has a subscription. Send a test to confirm delivery.':'Only this device will receive alerts when you enable them.');
}
let lock=null,want=false;
export async function keepAwake(needed){
  if(want===needed)return;
  want=needed;
  if(!needed){const previous=lock;lock=null;await previous?.release().catch(()=>{});return}
  if(!navigator.wakeLock)return;
  try{
    const token=await navigator.wakeLock.request('screen');
    if(!want||lock)await token.release();
    else{lock=token;token.addEventListener('release',()=>{if(lock===token)lock=null})}
  }catch{}
}
