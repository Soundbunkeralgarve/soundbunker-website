import {json} from './lib/http.js';
import {requireUser} from './lib/supabase-auth.js';
import {uploadClientFile,callDropbox} from './lib/dropbox.js';
import {UUID,verified,validateFile,MAX_CHUNK,categories,projectPath,cleanUpload} from './lib/digital-onboarding.js';
import {randomUUID} from 'node:crypto';
export const config={api:{bodyParser:false}};
async function readChunk(req){let length=0;const parts=[];for await(const part of req){const b=Buffer.isBuffer(part)?part:Buffer.from(part);length+=b.length;if(length>MAX_CHUNK)throw Error('Chunk exceeds upload limit');parts.push(b);}return Buffer.concat(parts);}
async function secure(path){const meta=await callDropbox('/files/get_metadata',{path});if(meta.sharing_info?.shared_folder_id||meta.sharing_info?.parent_shared_folder_id)throw Error('Private folder cannot be verified');const shared=await callDropbox('/sharing/list_shared_links',{path,direct_only:false});if(shared.links?.length||shared.has_more)throw Error('Private folder cannot be verified');}
export default async function handler(req,res){
 if(req.method!=='POST')return json(res,{error:'Method not allowed'},405);
 const ctx=await requireUser(req,{loadProfile:false});if(ctx.error)return json(res,{error:ctx.error},ctx.status);if(!verified(ctx.user))return json(res,{error:'Verify your email first.'},403);
 const db=ctx.admin,uid=ctx.user.id, projectId=String(req.headers['x-project-id']||''),action=String(req.headers['x-upload-action']||'');
 if(!UUID.test(projectId)||!['start','append','finish'].includes(action))return json(res,{error:'Invalid upload request'},400);
 let activeId=null;
 try{
  const {data:p,error:pe}=await db.from('sb_digital_projects').select('id,owner_user_id,status,uploads_enabled,dropbox_path').eq('id',projectId).eq('owner_user_id',uid).maybeSingle();
  if(pe)throw pe;if(!p)return json(res,{error:'Project not found.'},404);
  if(!p.uploads_enabled||!['draft','submitted','review'].includes(p.status)||p.dropbox_path!==projectPath(p.id))return json(res,{error:'Private uploads have not been enabled for this project.'},409);
  let chunk;try{chunk=await readChunk(req);}catch(e){return json(res,{error:e.message},413);}
  if(action==='start'){
   let filename,cat=String(req.headers['x-file-category']||''),size=Number(req.headers['x-file-size']);try{filename=validateFile(decodeURIComponent(String(req.headers['x-file-name']||'')),cat,size);}catch(e){return json(res,{error:e.message},400);}
   if(chunk.length===0||chunk.length>size)return json(res,{error:'Invalid first chunk'},400);
   await secure(p.dropbox_path+'/'+categories[cat]);const id=randomUUID(),stored=id+'-'+filename;
   const {data:record,error}=await db.from('sb_digital_uploads').insert({id,project_id:p.id,user_id:uid,category:cat,original_name:filename,stored_name:stored,expected_size:size}).select('*').single();
   if(error)return json(res,{error:'Project upload limit reached or uploads unavailable.'},409); activeId=id;
   const result=await uploadClientFile({path:p.dropbox_path+'/'+categories[cat]+'/'+stored,chunk,sessionId:'',offset:0,finish:false});
   if(!result.session_id)throw Error('Dropbox did not return a session');
   const {error:err}=await db.from('sb_digital_uploads').update({state:'open',dropbox_session_id:result.session_id,received_size:chunk.length}).eq('id',id).eq('state','starting');if(err)throw err;activeId=null;
   return json(res,{uploadId:id,received:chunk.length});
  }
  const id=String(req.headers['x-upload-id']||''),offset=Number(req.headers['x-upload-offset']);
  if(!UUID.test(id)||!Number.isSafeInteger(offset)||offset<0)return json(res,{error:'Invalid upload session'},400);
  const {data:row,error}=await db.from('sb_digital_uploads').select('*').eq('id',id).eq('project_id',p.id).eq('user_id',uid).maybeSingle();
  if(error)throw error;if(!row)return json(res,{error:'Upload session not found.'},404);
  if(row.state!=='open'||Date.parse(row.expires_at)<Date.now()||Number(row.received_size)!==offset)return json(res,{error:'Upload session expired, busy or out of sequence. Start the file again.'},409);
  if(action==='finish'?(chunk.length!==0||offset!==Number(row.expected_size)):(chunk.length===0||offset+chunk.length>Number(row.expected_size)))return json(res,{error:'Invalid chunk size'},400);
  const {data:locked,error:le}=await db.from('sb_digital_uploads').update({state:'busy'}).eq('id',id).eq('user_id',uid).eq('state','open').eq('received_size',offset).select('id').maybeSingle();if(le)throw le;if(!locked)return json(res,{error:'Upload is already in progress.'},409);activeId=id;
  const path=p.dropbox_path+'/'+categories[row.category]+'/'+row.stored_name;
  const result=await uploadClientFile({path,chunk,sessionId:row.dropbox_session_id,offset,finish:action==='finish'});
  const next=offset+chunk.length;const patch=action==='finish'?{state:'complete',received_size:next,completed_at:new Date().toISOString(),dropbox_file_id:result.id||null,stored_name:result.name||row.stored_name,dropbox_session_id:null}:{state:'open',received_size:next};
  const {data:updated,error:ue}=await db.from('sb_digital_uploads').update(patch).eq('id',id).eq('user_id',uid).eq('state','busy').select('*').single();if(ue)throw ue;activeId=null;
  return json(res,{received:next,...(action==='finish'?{uploaded:true,file:cleanUpload(updated)}:{})});
 }catch(e){if(activeId)await db.from('sb_digital_uploads').update({state:'failed',dropbox_session_id:null}).eq('id',activeId).eq('user_id',uid);console.error('Digital upload failure',e.message||'error');return json(res,{error:'Upload failed or private Dropbox folder needs review. Please retry the file or contact SoundBunker.'},502);}
}
