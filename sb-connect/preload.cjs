const {contextBridge,ipcRenderer}=require('electron');
const names=['install-bridges','pending-invite','open-bridge-folder','multitrack-start','multitrack-block','multitrack-stop','login','restore','logout','api','sources','choose-source','stop-source','reset-session','native-status','midi-ports','midi-setup','midi-input','midi-panic','bridge-audio','file-pick','file-folder','file-upload','file-download','file-open-folder','record-start','record-block','record-stop','open-account','copy-invite'];
const api={};for(const name of names)api[name]=async input=>{const result=await ipcRenderer.invoke('sb-'+name,input);if(!result.ok){const error=Error(result.error);error.status=result.status;error.data=result.data;throw error;}return result.data;};
api.onEvent=fn=>{const listener=(_event,message)=>fn(message);ipcRenderer.on('sb-event',listener);return()=>ipcRenderer.removeListener('sb-event',listener);};
contextBridge.exposeInMainWorld('sb',Object.freeze(api));
