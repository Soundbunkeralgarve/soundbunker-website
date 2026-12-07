const fs=require('node:fs');const path=require('node:path');const {randomUUID}=require('node:crypto');
const {ORIGIN,uuid,filename,below,dropboxUrl}=require('./policy.cjs');const {MultitrackRecorder}=require('./multitrack.cjs');const {WavRecorder}=require('./wav.cjs');
function projectFiles({dialog,window,documents,account,sendEvent}){
 let root=path.join(documents,'SB Connect'),recording=null;const chosen=new Map();
 function roomDir(roomId,category){if(!uuid.test(String(roomId))||!['Samples','Stems','Projects','Notes','Mixes','Masters','Takes'].includes(category))throw Error('Choose a valid project folder');const folder=path.join(root,roomId,category);fs.mkdirSync(folder,{recursive:true,mode:0o700});const realRoot=fs.realpathSync(root),realFolder=fs.realpathSync(folder);if(!below(realRoot,realFolder))throw Error('Project folder must remain inside your selected root.');return realFolder;}
 function register(file){const real=fs.realpathSync(file),s=fs.statSync(real);if(!s.isFile()||s.size<1||s.size>2147483648)throw Error('Choose a file between 1 byte and 2 GB.');const id=randomUUID();chosen.set(id,{path:real,size:s.size,mtime:s.mtimeMs,name:filename(path.basename(real))});return {file_id:id,name:path.basename(real),size:s.size};}
 async function pick(){const result=await dialog.showOpenDialog(window(),{title:'Share samples, projects or mixes',properties:['openFile','multiSelections']});return result.canceled?[]:result.filePaths.map(register);}
 async function folder(){const result=await dialog.showOpenDialog(window(),{title:'Choose the local SB Connect project folder',properties:['openDirectory','createDirectory']});if(!result.canceled&&result.filePaths[0])root=fs.realpathSync(result.filePaths[0]);return {root};}
 async function upload({file_id,room_id,category}){
  const file=chosen.get(file_id);if(!file)throw Error('Choose the file again.');const before=fs.statSync(file.path);if(before.size!==file.size||before.mtimeMs!==file.mtime)throw Error('The file changed. Finish saving it and choose it again.');
  const init=await account.api({action:'upload_start',room_id,category,name:file.name,size:file.size});let offset=init.offset;const fd=fs.openSync(file.path,'r');
  try{
   while(offset<file.size){const block=Buffer.alloc(Math.min(init.chunk_size,file.size-offset));const count=fs.readSync(fd,block,0,block.length,offset);if(!count)throw Error('The file changed while uploading.');let complete=false;
    for(let attempt=0;attempt<3&&!complete;attempt++){
     const r=await fetch(ORIGIN+'/api/sb-connect-upload?upload_id='+init.upload_id,{method:'POST',headers:{authorization:'Bearer '+await account.token(),'content-type':'application/octet-stream','x-upload-offset':String(offset)},body:block.subarray(0,count),signal:AbortSignal.timeout(45000)});
     const result=await r.json();if(r.ok){offset=result.offset;complete=true;}else if(r.status===409&&Number.isSafeInteger(result.offset)&&result.offset>=offset&&result.offset<=file.size){if(result.offset===offset+count){offset=result.offset;complete=true;}else if(result.offset!==offset)throw Error('Upload offset changed unexpectedly.');}else if(attempt===2)throw Error(result.error||'Upload paused.');
    }
    if(!complete)throw Error('Upload paused. Please try again.');sendEvent({type:'upload-progress',file_id,name:file.name,uploaded:offset,total:file.size});
   }
   const result=await fetch(ORIGIN+'/api/sb-connect-upload?upload_id='+init.upload_id+'&finish=1',{method:'POST',headers:{authorization:'Bearer '+await account.token(),'content-type':'application/octet-stream','x-upload-offset':String(offset)},body:Buffer.alloc(0),signal:AbortSignal.timeout(45000)});const data=await result.json();if(!result.ok)throw Error(data.error||'Could not finish the upload.');return data;
  }finally{fs.closeSync(fd);}
 }
 async function download({room_id,category,file}){
  filename(file);const response=await account.api({action:'download',room_id,category,file});if(!dropboxUrl(response.url))throw Error('Unexpected download service.');
  const folder=roomDir(room_id,category),local=path.join(folder,Date.now()+'_'+filename(file)),temp=local+'.part';let fd;
  try{const r=await fetch(response.url,{redirect:'follow',signal:AbortSignal.timeout(300000)});if(!r.ok||!dropboxUrl(r.url))throw Error('Dropbox download failed.');fd=fs.openSync(temp,'wx',0o600);let received=0;for await(const block of r.body){received+=block.length;if(received>2147483648)throw Error('Download exceeds 2 GB.');fs.writeSync(fd,block);sendEvent({type:'download-progress',name:file,received});}fs.closeSync(fd);fd=null;fs.renameSync(temp,local);return {name:path.basename(local),path:local};}catch(error){if(fd!==undefined&&fd!==null)fs.closeSync(fd);try{fs.unlinkSync(temp);}catch{}throw error;}
 }
 function recordStart({room_id,sampleRate,channels,label}){if(recording)throw Error('Stop the current take first.');const folder=roomDir(room_id,'Takes');const file=path.join(folder,new Date().toISOString().replace(/[:.]/g,'-')+'_'+filename((String(label||'Take').slice(0,80)))+'.wav');recording={room_id,file,start:Date.now(),wav:new WavRecorder(file,{sampleRate,channels})};return {started_at:recording.start,name:path.basename(file)};}
 function recordBlock(data){if(!recording)return;try{recording.wav.append(new Float32Array(data));}catch(error){const saved=recordStop();sendEvent({type:'recording-error',message:error.message,saved});}}
 function recordStop(){if(!recording)return null;const take=recording;recording=null;const format=take.wav.stop();return {...register(take.file),...format,started_at:take.start,room_id:take.room_id};}
 const multi=new MultitrackRecorder({folder:roomDir,register});
 return {multi,pick,folder,upload,download,recordStart,recordBlock,recordStop,roomDir,root:()=>root,dispose:()=>{multi.stop();if(recording)recordStop();}};
}
module.exports={projectFiles};
