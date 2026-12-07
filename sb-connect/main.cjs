const {app,BrowserWindow,ipcMain,protocol,net,dialog,safeStorage,session,desktopCapturer,systemPreferences,shell}=require('electron');
const path=require('node:path');const fs=require('node:fs');const {pathToFileURL}=require('node:url');
const {ORIGIN,uuid}=require('./lib/policy.cjs');const {accountStore}=require('./lib/account.cjs');const {projectFiles}=require('./lib/files.cjs');const {AudioBridge}=require('./lib/bridge.cjs');const {nativeController}=require('./lib/native.cjs');
protocol.registerSchemesAsPrivileged([{scheme:'sbconnect',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:false,stream:true}}]);
let window,account,files,native,bridge,source=null,currentSnapshot=null;
const notify=event=>{if(window&&!window.isDestroyed())window.webContents.send('sb-event',event);};
function trusted(event){if(!window||event.sender!==window.webContents||event.senderFrame!==window.webContents.mainFrame||!event.senderFrame.url.startsWith('sbconnect://app/'))throw Error('This action is only available inside SB Connect.');}
function expose(name,fn){ipcMain.handle('sb-'+name,async(event,input)=>{trusted(event);try{return {ok:true,data:await fn(input)};}catch(error){return {ok:false,error:error.message,status:error.status,data:error.data};}});}
async function start(){
 app.setName('SB Connect');await app.whenReady();
 protocol.handle('sbconnect',request=>{const u=new URL(request.url);if(u.host!=='app')return new Response('',{status:403});let target;try{const relative=decodeURIComponent(u.pathname);target=path.resolve(__dirname,'app','.'+relative);if(!target.startsWith(path.resolve(__dirname,'app')+path.sep))return new Response('',{status:403});}catch{return new Response('',{status:400});}return net.fetch(pathToFileURL(target).href);});
 const local=contents=>contents===window?.webContents;
 session.defaultSession.setPermissionCheckHandler((contents,permission)=>local(contents)&&['media','display-capture','speaker-selection'].includes(permission));
 session.defaultSession.setPermissionRequestHandler(async(contents,permission,callback,details)=>{
  if(!local(contents)||!['media','display-capture','speaker-selection'].includes(permission))return callback(false);
  if(process.platform==='darwin'&&permission==='media'){for(const kind of details.mediaTypes||[]){if(['camera','microphone'].includes(kind)&&!(await systemPreferences.askForMediaAccess(kind)))return callback(false);}}
  callback(true);
 });
 session.defaultSession.setDisplayMediaRequestHandler((_request,callback)=>{if(!source)return callback(null);callback({video:source,...(source.includeAudio?{audio:'loopback'}:{})});});
 window=new BrowserWindow({width:1420,height:940,minWidth:1000,minHeight:700,title:'SB Connect',backgroundColor:'#0b0b0f',show:false,webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,devTools:!app.isPackaged}});
 window.webContents.setWindowOpenHandler(()=>({action:'deny'}));window.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith('sbconnect://app/'))event.preventDefault();});window.webContents.on('will-redirect',event=>event.preventDefault());
 window.webContents.on('render-process-gone',()=>native?.reset());
 bridge=new AudioBridge();account=accountStore({safeStorage,directory:app.getPath('userData')});
 files=projectFiles({dialog,window:()=>window,documents:app.getPath('documents'),account,sendEvent:notify});
 native=nativeController({dialog,window:()=>window,systemPreferences,sendEvent:notify,bridge});
 expose('login',input=>account.login(input));expose('restore',()=>account.restore());expose('logout',async()=>{native.reset();source=null;currentSnapshot=null;return account.logout();});
 expose('api',async input=>{if(!input||typeof input!=='object'||JSON.stringify(input).length>100000)throw Error('Invalid session request');const result=await account.api(input);if(['enter','poll','host'].includes(input.action)&&result.room){if(result.members)currentSnapshot=result;else if(currentSnapshot)currentSnapshot={...currentSnapshot,room:result.room};if(currentSnapshot)native.update(currentSnapshot,account.user().id);}if(input.action==='leave'){native.reset();currentSnapshot=null;source=null;}return result;});
 expose('sources',async()=>{const sources=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:300,height:180},fetchWindowIcons:false});return sources.map(s=>({id:s.id,name:s.name,display_id:s.display_id,thumbnail:s.thumbnail.toDataURL()}));});
 expose('choose-source',async input=>{if(!currentSnapshot||currentSnapshot.room.host_user_id!==account.user()?.id)throw Error('Only the current engineer can share the DAW screen.');const sources=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:0,height:0}});source=sources.find(s=>s.id===input.id);if(!source)throw Error('Choose a screen that is still available.');source.includeAudio=input.includeAudio===true;return {name:source.name,controlAvailable:false};});
 expose('stop-source',()=>{source=null;});
 expose('reset-session',()=>{native.reset();currentSnapshot=null;source=null;});
 expose('native-status',()=>({...native.status(),platform:process.platform,version:app.getVersion(),projectRoot:files.root()}));
 expose('midi-ports',()=>native.ports());expose('midi-setup',input=>native.chooseMidi(input));expose('midi-input',input=>native.incomingMidi(input));expose('midi-panic',()=>native.panic());
 expose('bridge-audio',input=>{if(!currentSnapshot||currentSnapshot.room.host_user_id!==account.user()?.id)throw Error('Only the current engineer can route incoming audio.');const member=currentSnapshot.members.find(m=>m.user_id===input.peerId&&m.channel===input.channel&&m.can_send_audio);if(!member||Date.now()-Date.parse(member.last_seen_at||0)>15000)throw Error('Incoming audio must belong to a connected channel.');bridge.send(input.channel,new Float32Array(input.samples),input.sampleRate);});
 expose('file-pick',()=>files.pick());expose('file-folder',()=>files.folder());expose('file-upload',input=>files.upload(input));expose('file-download',input=>files.download(input));
 expose('file-open-folder',input=>shell.openPath(files.roomDir(input.room_id,input.category||'Samples')));
 expose('record-start',input=>{if(!currentSnapshot||currentSnapshot.room.id!==input.room_id)throw Error('Join the session before recording.');return files.recordStart(input);});expose('record-block',input=>files.recordBlock(input));expose('record-stop',()=>files.recordStop());
 expose('open-account',()=>shell.openExternal(ORIGIN+'/client'));expose('copy-invite',async code=>{if(!/^[A-F0-9]{32}$/.test(String(code)))throw Error('Invalid invitation');require('electron').clipboard.writeText(code);});
 window.on('closed',()=>{native.dispose();files.dispose();bridge.close();app.quit();});
 window.once('ready-to-show',()=>window.show());await window.loadURL('sbconnect://app/index.html');
}
if(!app.requestSingleInstanceLock())app.quit();else{app.on('second-instance',()=>{window?.show();window?.focus();});app.on('window-all-closed',()=>app.quit());start().catch(error=>{dialog.showErrorBox('SB Connect could not start',error.message);app.quit();});}
