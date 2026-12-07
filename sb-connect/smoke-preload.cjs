const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('sb',{restore:async()=>null,onEvent:()=>()=>{}});
contextBridge.exposeInMainWorld('smoke',{done:result=>ipcRenderer.send('smoke-result',result)});
