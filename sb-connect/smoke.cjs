const {app,BrowserWindow,protocol,net,ipcMain}=require('electron');const path=require('node:path');const fs=require('node:fs');const {pathToFileURL}=require('node:url');
app.disableHardwareAcceleration();app.commandLine.appendSwitch('mute-audio');app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');protocol.registerSchemesAsPrivileged([{scheme:'sbconnect',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
let timeout,window;
app.whenReady().then(async()=>{
 protocol.handle('sbconnect',request=>net.fetch(pathToFileURL(path.join(__dirname,'app',new URL(request.url).pathname)).href));
 const native=require('@julusian/midi');if(!native.Output)throw Error('Native MIDI dependency is missing');
 window=new BrowserWindow({width:1420,height:940,show:true,webPreferences:{preload:path.join(__dirname,'smoke-preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true}});
 window.webContents.on('console-message',(_event,level,message)=>{if(level>=2)process.stdout.write('Renderer: '+message+'\n');});
 await window.loadURL('sbconnect://app/index.html');
 const check=await window.webContents.executeJavaScript("({title:document.title,login:!!document.getElementById('loginForm'),files:!!document.getElementById('sharedFiles'),splits:!!document.getElementById('splitRows'),lyrics:!!document.getElementById('prompter'),roomView:!!document.getElementById('studioView'),width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth})");
 process.stdout.write(JSON.stringify(check)+'\n');
 if(!check.login||!check.files||!check.splits||!check.lyrics||!check.roomView||(check.width>0&&check.overflow))throw Error('Packaged renderer checks failed: '+JSON.stringify(check));
 fs.mkdirSync(path.join(__dirname,'dist'),{recursive:true});{const image=await window.capturePage().catch(()=>null);if(image)fs.writeFileSync(path.join(__dirname,'dist','login-smoke.png'),image.toPNG());}
 await window.webContents.executeJavaScript("document.querySelector('[name=email]').value='studio@example.invalid';document.querySelector('[name=password]').value='testing-only';document.getElementById('loginForm').requestSubmit()");
 for(let n=0;n<50;n++){const visible=await window.webContents.executeJavaScript("!document.getElementById('roomsView').hidden");if(visible)break;await new Promise(resolve=>setTimeout(resolve,100));}
 await window.webContents.executeJavaScript("document.querySelector('[data-open-room]').click()");
 for(let n=0;n<50;n++){const visible=await window.webContents.executeJavaScript("!document.getElementById('studioView').hidden");if(visible)break;await new Promise(resolve=>setTimeout(resolve,100));}
 const studioCheck=await window.webContents.executeJavaScript("({visible:!document.getElementById('studioView').hidden,channels:document.querySelectorAll('.channel-strip').length,spaces:document.getElementById('spaceSelect').options.length,lyrics:document.getElementById('lyricsEditor').value,errors:document.getElementById('studioStatus').textContent})");
 process.stdout.write(JSON.stringify(studioCheck)+'\n');if(!studioCheck.visible||studioCheck.channels!==3||studioCheck.spaces!==3)throw Error('Studio interface did not initialize');
 {const screenshot=await window.capturePage().catch(()=>null);if(screenshot)fs.writeFileSync(path.join(__dirname,'dist','studio-smoke.png'),screenshot.toPNG());}
 ipcMain.once('smoke-result',(_event,result)=>{clearTimeout(timeout);fs.writeFileSync(path.join(__dirname,'dist','SMOKE-RESULT.json'),JSON.stringify({renderer:check,transport:result,nativeMidi:true},null,2));process.stdout.write(JSON.stringify(result)+'\n');app.exit(result.ok?0:1);});
 timeout=setTimeout(()=>{process.stderr.write('Transport smoke test timed out\n');app.exit(1);},35000);
 await window.loadURL('sbconnect://app/self-test.html');
}).catch(error=>{process.stderr.write(error.stack+'\n');app.exit(1);});
