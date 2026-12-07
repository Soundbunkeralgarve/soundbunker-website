import {requireUser} from './lib/supabase-auth.js';
import {json} from './lib/http.js';
import {uploadClientFile,callDropbox} from './lib/dropbox.js';
import {checked,roomAccess,uuid} from './lib/sb-connect.js';
export const config={api:{bodyParser:false}};
export default async function handler(req,res){
 if(!['POST','GET'].includes(req.method))return json(res,{error:'Method not allowed'},405);
 const ctx=await requireUser(req);if(ctx.error)return json(res,{error:ctx.error},ctx.status);
 if(!ctx.user.email_confirmed_at)return json(res,{error:'Verify your account email first.'},403);
 const params=new URL(req.url,'https://www.soundbunker.pt').searchParams,id=params.get('upload_id');
 if(!uuid.test(String(id||'')))return json(res,{error:'Choose an upload'},400);
 let upload;
 try{
  upload=await checked(ctx.admin.from('sb_connect_uploads').select('*').eq('id',id).eq('user_id',ctx.user.id).maybeSingle());
  if(!upload)return json(res,{error:'Upload not found'},404);
  const {room,member}=await roomAccess(ctx,upload.room_id);
  if(room.owner_user_id!==ctx.user.id&&!member.can_upload)return json(res,{error:'The room owner has disabled uploads for your account.'},403);
  if(req.method==='GET'||upload.status==='ready')return json(res,{offset:Number(upload.uploaded_size),ready:upload.status==='ready',name:upload.name});
  const offset=Number(req.headers['x-upload-offset']);if(!Number.isSafeInteger(offset)||offset!==Number(upload.uploaded_size))return json(res,{error:'Resume from the saved offset.',offset:Number(upload.uploaded_size)},409);
  const finish=params.get('finish')==='1';
  const chunks=[];let size=0;
  if(!finish)for await(const chunk of req){size+=chunk.length;if(size>3*1024*1024)return json(res,{error:'Use chunks of 3 MB or less.'},413);chunks.push(Buffer.from(chunk));}
  const bytes=Buffer.concat(chunks);
  if((!finish&&!bytes.length)||offset+bytes.length>Number(upload.expected_size)||(finish&&offset!==Number(upload.expected_size)))return json(res,{error:'The file size does not match this upload.'},400);
  const claim=await ctx.admin.from('sb_connect_uploads').update({busy_until:new Date(Date.now()+60000).toISOString()}).eq('id',id).eq('uploaded_size',offset).or('busy_until.is.null,busy_until.lt.'+new Date().toISOString()).select('id').maybeSingle();
  if(claim.error||!claim.data)return json(res,{error:'This file is still uploading. Retry shortly.'},409);
  let result;
  try{result=await uploadClientFile({path:upload.dropbox_path,chunk:bytes,sessionId:upload.dropbox_session,offset,finish});}
  catch(error){
   const findOffset=value=>{if(!value||typeof value!=='object')return null;if(Number.isSafeInteger(value.correct_offset))return value.correct_offset;for(const v of Object.values(value)){const n=findOffset(v);if(n!==null)return n;}return null;};
   const remoteOffset=findOffset(error.dropbox);
   if(!finish&&remoteOffset===offset+bytes.length)result={};
   else if(finish){try{const meta=await callDropbox('/files/get_metadata',{path:upload.dropbox_path});if(meta['.tag']==='file'&&meta.size===Number(upload.expected_size))result=meta;}catch{}}
   if(!result)throw error;
  }
  const saved=await ctx.admin.from('sb_connect_uploads').update({uploaded_size:offset+bytes.length,busy_until:null,...(finish?{status:'ready',finished_at:new Date().toISOString(),dropbox_path:result.path_display||upload.dropbox_path}:{})}).eq('id',id);
  if(saved.error)throw Error('Upload progress could not be saved');
  return json(res,{offset:offset+bytes.length,ready:finish,name:upload.name});
 }catch(error){if(upload)await ctx.admin.from('sb_connect_uploads').update({busy_until:null}).eq('id',upload.id).eq('user_id',ctx.user.id);console.error('SB Connect upload failed',error.message);return json(res,{error:error.status?error.message:'The upload paused. Retry to resume the file.'},error.status||503);}
}
