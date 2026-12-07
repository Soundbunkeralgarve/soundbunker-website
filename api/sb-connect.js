import {randomBytes} from 'node:crypto';
import {requireUser} from './lib/supabase-auth.js';
import {json,parseJson,safeText} from './lib/http.js';
import {callDropbox,listDropboxFolder,dropboxEntryLink,uploadClientFile} from './lib/dropbox.js';
import {checked,roomAccess,ensureConnectFolder,splitProposal,signalBody,iceConfiguration,roomPath,categories,roles,uuid,hash,fileName,randomUUID,saveDropboxDocument} from './lib/sb-connect.js';
import {initializeLyrics,updateLyrics} from './lib/sb-connect-lyrics.js';
import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';
async function sourcesFor(ctx,id){return checked(ctx.admin.from('sb_connect_sources').select('*').eq('room_id',id).order('channel'));}
const recordOf=value=>Array.isArray(value)?value[0]:value;
const publicRoom=room=>{const {lyrics_state,...rest}=room;return rest;};
async function membersFor(ctx,id){
 const members=await checked(ctx.admin.from('sb_connect_members').select('*').eq('room_id',id).order('joined_at'));
 const profiles=members.length?await checked(ctx.admin.from('profiles').select('id,full_name').in('id',members.map(m=>m.user_id))):[];
 const names=new Map(profiles.map(p=>[p.id,p.full_name]));
 return members.map(m=>({...m,name:names.get(m.user_id)||'Collaborator'}));
}
async function splitData(ctx,room){
 if(!room.split_version)return {sheet:null,approvals:[]};
 const [sheet,approvals]=await Promise.all([
  checked(ctx.admin.from('sb_connect_splits').select('*').eq('room_id',room.id).eq('version',room.split_version).single()),
  checked(ctx.admin.from('sb_connect_split_approvals').select('user_id,legal_name,approved_at,version,content_hash').eq('room_id',room.id).eq('version',room.split_version))
 ]);return {sheet,approvals};
}
export default async function handler(req,res){
 if(!['GET','POST'].includes(req.method))return json(res,{error:'Method not allowed'},405);
 const ctx=await requireUser(req);if(ctx.error)return json(res,{error:ctx.error},ctx.status);
 if(!ctx.user.email_confirmed_at||!ctx.user.email)return json(res,{error:'Verify your SoundBunker account email first.'},403);
 const url=new URL(req.url,'https://www.soundbunker.pt');
 const input=req.method==='GET'?Object.fromEntries(url.searchParams):await parseJson(req).catch(()=>null);
 if(!input)return json(res,{error:'Invalid request'},400);
 const action=input.action||'rooms';
 try{
  if(action==='rooms'){
   const memberships=await checked(ctx.admin.from('sb_connect_members').select('room_id,role').eq('user_id',ctx.user.id));
   const ids=memberships.map(m=>m.room_id);
   const rooms=ids.length?await checked(ctx.admin.from('sb_connect_rooms').select('id,title,host_user_id,host_epoch,owner_user_id,created_at,closed').in('id',ids).eq('closed',false).order('created_at',{ascending:false}).limit(100)):[];
   return json(res,{rooms,user:{id:ctx.user.id,name:ctx.profile?.full_name||ctx.user.email,admin:ctx.profile?.role==='admin'},version:'0.2.0-beta.1'});
  }
  if(action==='create'){
   if(ctx.profile?.role!=='admin')return json(res,{error:'SoundBunker creates the session room. Ask Lofty for an invitation.'},403);
   const title=safeText(input.title,120);if(!title)return json(res,{error:'Name your project.'},400);
   const id=randomUUID(),path=await ensureConnectFolder(id);
   const room=recordOf(await checked(ctx.admin.rpc('sb_connect_create_room',{p_room:id,p_owner:ctx.user.id,p_title:title,p_path:path})));
   return json(res,{room},201);
  }
  if(action==='join'){
   const code=String(input.code||'').trim().toUpperCase();if(!/^[A-F0-9]{32}$/.test(code))return json(res,{error:'Paste the 32-character session invitation.'},400);
   const result=await ctx.admin.rpc('sb_connect_join_invite',{p_hash:hash(code),p_user:ctx.user.id});
   if(result.error)return json(res,{error:'This invitation is expired, used or the room is full.'},409);
   return json(res,{room_id:result.data});
  }
  const requireClient=['poll','signal','host','source_create','take'].includes(action);
  const {room,member}=await roomAccess(ctx,input.room_id,{clientId:requireClient?input.client_id:undefined,requireClient});
  const canManage=room.owner_user_id===ctx.user.id;
  if(action==='enter'){
   if(!uuid.test(String(input.client_id||'')))return json(res,{error:'Restart SB Connect to join this room.'},400);
   await checked(ctx.admin.from('sb_connect_members').update({client_id:input.client_id,last_seen_at:new Date().toISOString()}).eq('room_id',room.id).eq('user_id',ctx.user.id));
   await checked(ctx.admin.from('sb_connect_signals').delete().eq('room_id',room.id).lt('created_at',new Date(Date.now()-120000).toISOString()));
   const hydrated=await initializeLyrics(ctx,room);await checked(ctx.admin.from('sb_connect_sources').update({client_id:input.client_id}).eq('room_id',room.id).eq('user_id',ctx.user.id));
   return json(res,{room:hydrated,sources:await sourcesFor(ctx,room.id),members:await membersFor(ctx,room.id),...iceConfiguration(),...(await splitData(ctx,room))});
  }
  if(action==='poll'){
   const cursor=Number(input.after||0);if(!Number.isSafeInteger(cursor)||cursor<0)return json(res,{error:'Invalid connection cursor'},400);
   await checked(ctx.admin.from('sb_connect_members').update({last_seen_at:new Date().toISOString()}).eq('room_id',room.id).eq('user_id',ctx.user.id).eq('client_id',input.client_id));
   const signals=await checked(ctx.admin.from('sb_connect_signals').select('id,sender_id,sender_client,body').eq('room_id',room.id).eq('recipient_id',ctx.user.id).eq('recipient_client',input.client_id).gt('id',cursor).gte('created_at',new Date(Date.now()-120000).toISOString()).order('id').limit(200));
   return json(res,{room:publicRoom(room),sources:await sourcesFor(ctx,room.id),members:await membersFor(ctx,room.id),signals,cursor:signals.at(-1)?.id||cursor,...(await splitData(ctx,room))});
  }
  if(action==='signal'){
   if(!uuid.test(String(input.recipient_id||''))||!uuid.test(String(input.recipient_client||'')))return json(res,{error:'Choose a connected participant.'},400);
   const target=await checked(ctx.admin.from('sb_connect_members').select('user_id,client_id').eq('room_id',room.id).eq('user_id',input.recipient_id).maybeSingle());
   if(!target||target.client_id!==input.recipient_client)return json(res,{error:'Participant reconnected. Refresh the connection.'},409);
   const body=signalBody(input.body);
   const recent=await ctx.admin.from('sb_connect_signals').select('id',{count:'exact',head:true}).eq('sender_id',ctx.user.id).gte('created_at',new Date(Date.now()-10000).toISOString());
   if(recent.error)throw Error('Could not check connection limits');if(recent.count>500)return json(res,{error:'Too many connection messages. Reconnect shortly.'},429);
   await checked(ctx.admin.from('sb_connect_signals').insert({room_id:room.id,sender_id:ctx.user.id,sender_client:input.client_id,recipient_id:target.user_id,recipient_client:target.client_id,body}));
   return json(res,{ok:true});
  }
  if(action==='leave'){
   if(!uuid.test(String(input.client_id||'')))return json(res,{error:'Invalid device'},400);
   await checked(ctx.admin.from('sb_connect_members').update({last_seen_at:null,client_id:null}).eq('room_id',room.id).eq('user_id',ctx.user.id).eq('client_id',input.client_id));if(room.host_user_id===ctx.user.id&&member.client_id===input.client_id)await checked(ctx.admin.from('sb_connect_rooms').update({recording:false,recording_started_at:null}).eq('id',room.id).eq('host_epoch',room.host_epoch));return json(res,{ok:true});
  }
  if(action==='voice_channel'){
   if(!['studio','writers','ideas'].includes(input.channel))return json(res,{error:'Choose Studio, Writing room or Ideas room.'},400);
   await checked(ctx.admin.from('sb_connect_members').update({voice_channel:input.channel}).eq('room_id',room.id).eq('user_id',ctx.user.id));return json(res,{ok:true});
  }
  if(action==='source_create'){
   const name=safeText(input.name,80);if(!name)return json(res,{error:'Give this source a name.'},400);
   const result=await ctx.admin.rpc('sb_connect_create_source',{p_room:room.id,p_user:ctx.user.id,p_client:input.client_id,p_name:name,p_kind:input.kind||'performance'});
   if(result.error)return json(res,{error:result.error.message},409);const channels=input.channels===1?1:2;const source=await checked(ctx.admin.from('sb_connect_sources').update({channels}).eq('id',recordOf(result.data).id).select('*').single());return json(res,{source},201);
  }
  if(action==='source_update'||action==='source_delete'){
   const source=await checked(ctx.admin.from('sb_connect_sources').select('*').eq('room_id',room.id).eq('id',input.source_id).maybeSingle());
   if(!source||(!canManage&&source.user_id!==ctx.user.id&&room.host_user_id!==ctx.user.id))return json(res,{error:'Only the source owner or engineer can change this channel.'},403);
   if(action==='source_delete'){await checked(ctx.admin.from('sb_connect_sources').delete().eq('id',source.id));return json(res,{ok:true});}
   const name=safeText(input.name,80);if(!name)return json(res,{error:'Name your channel.'},400);
   await checked(ctx.admin.from('sb_connect_sources').update({name}).eq('id',source.id));return json(res,{ok:true});
  }
  if(action==='take'){
   if(room.host_user_id!==ctx.user.id)return json(res,{error:'Only the current engineer can start the session take.'},403);
   await checked(ctx.admin.from('sb_connect_rooms').update({recording:input.active===true,recording_started_at:input.active===true?new Date().toISOString():null}).eq('id',room.id).eq('host_epoch',room.host_epoch));return json(res,{ok:true});
  }
  if(action==='lyrics_state'){const hydrated=await initializeLyrics(ctx,room);return json(res,{lyrics_state:hydrated.lyrics_state,lyrics_version:hydrated.lyrics_version});}
  if(action==='lyrics_update'){
   if(!canManage&&!member.can_edit_lyrics)return json(res,{error:'The room owner has disabled lyric editing.'},403);
   return json(res,await updateLyrics(ctx,room.id,input.update));
  }
  if(action==='invite'){
   if(!canManage)return json(res,{error:'Ask the engineer to invite another collaborator.'},403);
   const role=roles.includes(input.role)?input.role:'producer',code=randomBytes(16).toString('hex').toUpperCase();
   await checked(ctx.admin.from('sb_connect_invites').insert({room_id:room.id,code_hash:hash(code),role,created_by:ctx.user.id}));
   return json(res,{code,role,url:'https://www.soundbunker.pt/connect/join#invite='+code,expires_in_days:7});
  }
  if(action==='permissions'){
   if(!canManage)return json(res,{error:'Only the room owner can change permissions.'},403);
   if(!uuid.test(String(input.user_id||''))||input.user_id===room.owner_user_id)return json(res,{error:'Choose a collaborator.'},400);
   const patch={};for(const key of ['can_send_audio','can_send_midi','can_edit_lyrics','can_edit_notes','can_upload','can_download'])if(typeof input[key]==='boolean')patch[key]=input[key];
   if(!Object.keys(patch).length)return json(res,{error:'Choose a permission.'},400);
   await checked(ctx.admin.from('sb_connect_members').update(patch).eq('room_id',room.id).eq('user_id',input.user_id));return json(res,{ok:true});
  }
  if(action==='remove'){
   if(!canManage||input.user_id===room.owner_user_id)return json(res,{error:'Only the room owner can remove a collaborator.'},403);
   if(room.host_user_id===input.user_id){const changed=await ctx.admin.rpc('sb_connect_switch_host',{p_room:room.id,p_actor:ctx.user.id,p_target:ctx.user.id,p_epoch:room.host_epoch});if(changed.error)throw Error('Could not restore the engineer seat.');}
   await checked(ctx.admin.from('sb_connect_members').delete().eq('room_id',room.id).eq('user_id',input.user_id));return json(res,{ok:true});
  }
  if(action==='close'){
   if(!canManage)return json(res,{error:'Only the room owner can end the room.'},403);
   await checked(ctx.admin.from('sb_connect_rooms').update({closed:true}).eq('id',room.id));return json(res,{ok:true});
  }
  if(action==='host'){
   const result=await ctx.admin.rpc('sb_connect_switch_host',{p_room:room.id,p_actor:ctx.user.id,p_target:input.target_user_id,p_epoch:Number(input.epoch)});
   if(result.error)return json(res,{error:'The host could not be changed. Refresh the room and try again.'},409);return json(res,{room:recordOf(result.data)});
  }
  if(action==='channel'){
   if(!canManage)return json(res,{error:'Only the engineer can assign incoming channels.'},403);
   const channel=input.channel===null?null:Number(input.channel);
   if((channel!==null&&(!Number.isInteger(channel)||channel<1||channel>8))||!uuid.test(String(input.user_id||'')))return json(res,{error:'Choose channel 1 to 8 or no channel.'},400);
   const saved=await ctx.admin.from('sb_connect_members').update({channel}).eq('room_id',room.id).eq('user_id',input.user_id).select('user_id').maybeSingle();
   if(saved.error)return json(res,{error:'That channel is already assigned to someone else.'},409);if(!saved.data)return json(res,{error:'Participant not found'},404);return json(res,{ok:true});
  }
  if(action==='lyrics'&&room.lyrics_state)return json(res,{error:'Use the updated app for live lyric editing.'},409);
  if(action==='lyrics'||action==='notes'){
   if(!canManage&&!member['can_edit_'+action])return json(res,{error:'The room owner has limited editing for your account.'},403);
   const field=action,version=Number(input.version),text=safeText(input.text,30000);
   if(!Number.isInteger(version)||version<0)return json(res,{error:'Refresh this document.'},400);
   const saved=await ctx.admin.from('sb_connect_rooms').update({[field]:text,[field+'_version']:version+1,updated_at:new Date().toISOString()}).eq('id',room.id).eq(field+'_version',version).select('id').maybeSingle();
   if(saved.error)throw Error('Could not save the document');if(!saved.data)return json(res,{error:'Someone saved a newer version. Your draft is kept locally; reload the document before merging.',conflict:true},409);
   return json(res,{version:version+1});
  }
  if(action==='files'){
   const category=input.category||'Samples';const path=roomPath(room,category);
   const files=await listDropboxFolder(path);
   const uploads=await checked(ctx.admin.from('sb_connect_uploads').select('name,dropbox_path,user_id,finished_at').eq('room_id',room.id).eq('category',category).eq('status','ready').order('finished_at',{ascending:false}).limit(1000));
   const meta=new Map(uploads.map(f=>[f.dropbox_path.toLowerCase(),f]));
   return json(res,{category,files:files.filter(f=>f.type==='file').map(f=>({name:meta.get(f.path.toLowerCase())?.name||f.name,file:f.name,size:f.size,modified:f.modified,uploaded_by:meta.get(f.path.toLowerCase())?.user_id||null})).sort((a,b)=>String(b.modified).localeCompare(String(a.modified)))});
  }
  if(action==='download'){
   if(!canManage&&!member.can_download)return json(res,{error:'The room owner has disabled downloads for your account.'},403);
   const path=roomPath(room,input.category,fileName(input.file));return json(res,{url:await dropboxEntryLink(path,false)});
  }
  if(action==='upload_start'){
   if(!canManage&&!member.can_upload)return json(res,{error:'The room owner has disabled uploads for your account.'},403);
   const category=input.category;if(!categories.includes(category))return json(res,{error:'Choose a project folder.'},400);
   const name=fileName(input.name),size=Number(input.size);
   if(!Number.isSafeInteger(size)||size<1||size>2147483648)return json(res,{error:'Choose a file up to 2 GB.'},400);
   const id=randomUUID(),stored=new Date().toISOString().replace(/[:.]/g,'-')+'_'+id.slice(0,8)+'_'+name;
   const path=roomPath(room,category,stored.length>160?stored.slice(0,60)+name.slice(-95):stored);
   const start=await uploadClientFile({path,chunk:Buffer.alloc(0),offset:0});
   await checked(ctx.admin.from('sb_connect_uploads').insert({id,room_id:room.id,user_id:ctx.user.id,name,category,dropbox_path:path,dropbox_session:start.session_id,expected_size:size}));
   return json(res,{upload_id:id,offset:0,chunk_size:3*1024*1024});
  }
  if(action==='splits')return json(res,await splitData(ctx,room));
  if(action==='splits_save'){
   const proposal=splitProposal(input,await membersFor(ctx,room.id));
   const result=await ctx.admin.rpc('sb_connect_save_splits',{p_room:room.id,p_actor:ctx.user.id,p_version:Number(input.version),p_title:proposal.title,p_contributors:proposal.contributors,p_hash:proposal.content_hash});
   if(result.error)return json(res,{error:'The proposal changed or its totals are invalid. Reload and check both totals.'},409);return json(res,{sheet:recordOf(result.data)});
  }
  if(action==='splits_approve'){
   const result=await ctx.admin.rpc('sb_connect_approve_split',{p_room:room.id,p_actor:ctx.user.id,p_version:Number(input.version),p_hash:safeText(input.content_hash,64),p_name:safeText(input.legal_name,150)});
   if(result.error)return json(res,{error:'The proposal changed or you are not a named contributor. Read the latest sheet before approving.'},409);return json(res,{approval:recordOf(result.data)});
  }
  if(action==='splits_pdf'){
   if(!canManage&&!member.can_upload)return json(res,{error:'Ask the room owner to save the PDF to Dropbox.'},403);
   const {sheet,approvals}=await splitData(ctx,room);if(!sheet)return json(res,{error:'Save a split proposal first.'},409);
   const doc=await PDFDocument.create(),font=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
   let page=doc.addPage([595,842]),y=785;
   const clean=s=>String(s).replace(/[^\u0020-\u007e\u00a0-\u00ff]/g,'?');
   const line=(text,size=11,strong=false)=>{if(y<65){page=doc.addPage([595,842]);y=785;}page.drawText(clean(text),{x:44,y,size,font:strong?bold:font,color:rgb(.12,.08,.16)});y-=size+11;};
   line('SOUNDBUNKER / SB CONNECT',16,true);line('Song split record - version '+sheet.version,20,true);line(sheet.title,16,true);line('Room: '+room.title);line('Created: '+sheet.created_at);y-=12;
   const all=sheet.contributors.every(c=>approvals.some(a=>a.user_id===c.user_id&&a.content_hash===sheet.content_hash));
   line(all?'STATUS: APPROVED BY ALL NAMED CONTRIBUTORS':'STATUS: PROPOSAL - APPROVALS INCOMPLETE',11,true);
   for(const c of sheet.contributors){y-=8;line(c.name||c.user_id,12,true);line('Role: '+c.role);line('Composition: '+(c.composition_bps/100).toFixed(2)+'%  |  Master: '+(c.master_bps/100).toFixed(2)+'%');const a=approvals.find(a=>a.user_id===c.user_id&&a.content_hash===sheet.content_hash);line(a?'Approved as '+a.legal_name+' on '+a.approved_at:'Not yet approved');}
   y-=12;line('Composition total: 100%  |  Master total: 100%',11,true);line('Proposal hash: '+sheet.content_hash,7);line('Recorded account approvals for this proposal; no royalty payments are initiated.',9);
   const bytes=Buffer.from(await doc.save());const stored=await saveDropboxDocument(room,'Notes','Split-sheet-v'+sheet.version+'-'+randomUUID().slice(0,8)+'.pdf',bytes);
   return json(res,{name:stored.name,category:'Notes'});
  }
  if(action==='snapshot_notes'){
   if(!canManage&&!member.can_upload)return json(res,{error:'Ask the room owner to save notes to Dropbox.'},403);
   const data=`${room.title}\n\nSESSION NOTES\n${room.notes}\n\nLYRICS\n${room.lyrics}\n\nSaved ${new Date().toISOString()}\n`;
   return json(res,await saveDropboxDocument(room,'Notes','Session-notes-'+Date.now()+'.txt',Buffer.from(data)));
  }
  return json(res,{error:'Unknown session action'},400);
 }catch(error){console.error('SB Connect action failed',action,error.message);return json(res,{error:error.status?error.message:'This session action could not be completed. Please retry.'},error.status||503);}
}
