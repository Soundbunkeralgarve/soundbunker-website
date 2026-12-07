import {createHash,randomUUID} from 'node:crypto';
import {safeText} from './http.js';
import {callDropbox,uploadClientFile,secureClientDropboxDelivery} from './dropbox.js';
export const categories=['Samples','Stems','Projects','Notes','Mixes','Masters','Takes'];
export const roles=['engineer','producer','singer','musician','songwriter'];
export const uuid=/^[a-f\d]{8}-[a-f\d]{4}-[1-5][a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
export const hash=value=>createHash('sha256').update(value).digest('hex');
export function fileName(value){const name=safeText(value,160);if(!name||name==='.'||name==='..'||/[\\/:*?"<>|\u0000-\u001f]/.test(name)||/[. ]$/.test(name)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name))throw Error('Choose a portable filename without slashes or special characters.');return name;}
export function roomPath(room,category,name=''){if(!uuid.test(room.id)||room.dropbox_path!=='/SoundBunker Connect/'+room.id||!categories.includes(category))throw Error('Invalid project folder.');return room.dropbox_path+'/'+category+(name?'/'+fileName(name):'');}
export async function checked(query){const r=await query;if(r.error)throw Error(r.error.message||'Session data unavailable');return r.data;}
export async function roomAccess(ctx,id,{clientId,requireClient=false}={}){
 if(!uuid.test(String(id||'')))throw Object.assign(Error('Choose a session room.'),{status:400});
 const member=await checked(ctx.admin.from('sb_connect_members').select('*').eq('room_id',id).eq('user_id',ctx.user.id).maybeSingle());
 if(!member)throw Object.assign(Error('You are not a member of this session.'),{status:403});
 if((requireClient||clientId!==undefined)&&(!uuid.test(String(clientId||''))||member.client_id!==clientId))throw Object.assign(Error('This session is open on another device. Rejoin here to continue.'),{status:409});
 const room=await checked(ctx.admin.from('sb_connect_rooms').select('*').eq('id',id).maybeSingle());
 if(!room||room.closed)throw Object.assign(Error('This session room is closed.'),{status:409});
 return {room,member};
}
export async function ensureConnectFolder(id){
 if(!uuid.test(id))throw Error('Invalid room');
 const root='/SoundBunker Connect';
 for(const path of [root,root+'/'+id,...categories.map(c=>root+'/'+id+'/'+c)]){
  try{await callDropbox('/files/create_folder_v2',{path,autorename:false});}catch(error){if(!error.message.includes('path/conflict/folder'))throw error;}
 }
 await secureClientDropboxDelivery({dropbox_music_path:root+'/'+id});
 return root+'/'+id;
}
export function splitProposal(input,members){
 const title=safeText(input.title,120);if(!title)throw Error('Enter the song title.');
 if(!Array.isArray(input.contributors)||!input.contributors.length||input.contributors.length>6)throw Error('Choose one to six contributors.');
 const seen=new Set();let composition=0,master=0;
 const contributors=input.contributors.map(c=>{
  if(!members.some(m=>m.user_id===c.user_id)||seen.has(c.user_id))throw Error('Choose unique members of this session.');seen.add(c.user_id);
  const composition_bps=Number(c.composition_bps),master_bps=Number(c.master_bps);
  if(![composition_bps,master_bps].every(n=>Number.isInteger(n)&&n>=0&&n<=10000))throw Error('Use percentages between 0 and 100, with at most two decimal places.');
  composition+=composition_bps;master+=master_bps;
  return {user_id:c.user_id,name:safeText(c.name,150),role:safeText(c.role,80),composition_bps,master_bps};
 });
 if(composition!==10000||master!==10000)throw Error('Composition and master percentages must each total 100%.');
 contributors.sort((a,b)=>a.user_id.localeCompare(b.user_id));
 return {title,contributors,content_hash:hash(JSON.stringify({title,contributors}))};
}
export function signalBody(input){
 if(!input||!['offer','answer','ice','renegotiate','tracks'].includes(input.type)||JSON.stringify(input).length>65000)throw Error('Invalid connection message.');
 return input;
}
export function iceConfiguration(){
 const servers=[{urls:'stun:stun.l.google.com:19302'}];
 let relay=false;
 if(process.env.SB_CONNECT_TURN_URLS&&process.env.SB_CONNECT_TURN_USERNAME&&process.env.SB_CONNECT_TURN_CREDENTIAL){
  const urls=process.env.SB_CONNECT_TURN_URLS.split(',').map(x=>x.trim()).filter(x=>/^turns?:[a-zA-Z0-9.:[\]-]+(?:\?transport=(udp|tcp))?$/.test(x));
  if(urls.length){servers.push({urls,username:process.env.SB_CONNECT_TURN_USERNAME,credential:process.env.SB_CONNECT_TURN_CREDENTIAL});relay=true;}
 }
 return {iceServers:servers,relayConfigured:relay};
}
export async function saveDropboxDocument(room,category,name,bytes){
 const path=roomPath(room,category,fileName(name));
 const start=await uploadClientFile({path,chunk:bytes,offset:0});
 const result=await uploadClientFile({path,chunk:Buffer.alloc(0),sessionId:start.session_id,offset:bytes.length,finish:true});
 return {name:result.name,path:result.path_display||path};
}
export {randomUUID};
