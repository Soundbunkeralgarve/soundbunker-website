import {json,parseJson} from './lib/http.js';
import {requireUser,requireAdmin} from './lib/supabase-auth.js';
import {callDropbox,dropboxConfigured} from './lib/dropbox.js';
import {UUID,verified,normalEmail,validEmail,cleanBrief,missingFields,cleanProject,cleanUpload,projectPath,digitalRoot,categories} from './lib/digital-onboarding.js';

async function privateFolder(path){
 // New folders never get a sharing link. Fail closed if Dropbox reports a shared parent or any link.
 const meta=await callDropbox('/files/get_metadata',{path});
 if(meta.sharing_info?.shared_folder_id||meta.sharing_info?.parent_shared_folder_id)throw Error('Dropbox folder is in a shared location. Admin review required.');
 let data=await callDropbox('/sharing/list_shared_links',{path,direct_only:false});
 if(data.links?.length||data.has_more)throw Error('Dropbox has an existing sharing link. Admin review required.');
}
async function folder(path){try{await callDropbox('/files/create_folder_v2',{path,autorename:false});}catch(e){if(!String(e.message).includes('path/conflict/folder'))throw e;}}
async function ensurePath(path){let cursor='';for(const segment of path.split('/').filter(Boolean)){cursor+='/'+segment;await folder(cursor);}}
async function readFiles(admin,id){const {data,error}=await admin.from('sb_digital_uploads').select('id,category,original_name,stored_name,expected_size,completed_at').eq('project_id',id).eq('state','complete').order('completed_at',{ascending:false});if(error)throw error;return (data||[]).map(cleanUpload);}
async function claim(ctx){
 const {error}=await ctx.admin.from('sb_digital_projects').update({owner_user_id:ctx.user.id,claimed_at:new Date().toISOString()}).eq('invite_email',normalEmail(ctx.user.email)).is('owner_user_id',null).is('claimed_at',null);
 if(error)throw error;
}
async function findProject(ctx,id,admin=false){if(!UUID.test(id||''))return null;let q=ctx.admin.from('sb_digital_projects').select('*').eq('id',id);if(!admin)q=q.eq('owner_user_id',ctx.user.id);const {data,error}=await q.maybeSingle();if(error)throw error;return data;}
export default async function handler(req,res){
 if(!['GET','POST'].includes(req.method))return json(res,{error:'Method not allowed'},405);
 let body;try{body=req.method==='POST'?await parseJson(req):{};}catch{return json(res,{error:'Invalid request'},400);}
 const action=String(req.query?.action||body?.action||'list');const isAdmin=action.startsWith('admin-');
 const ctx=isAdmin?await requireAdmin(req):await requireUser(req,{loadProfile:false});if(ctx.error)return json(res,{error:ctx.error},ctx.status);
 if(!verified(ctx.user))return json(res,{error:'Verify your account email first.'},403);
 const db=ctx.admin;const id=String(req.query?.id||body?.id||'');
 try{
  if(action==='list'&&req.method==='GET'){await claim(ctx);const {data,error}=await db.from('sb_digital_projects').select('*').eq('owner_user_id',ctx.user.id).order('created_at',{ascending:false});if(error)throw error;return json(res,{projects:(data||[]).map(x=>cleanProject(x))});}
  if(action==='admin-list'&&req.method==='GET'){const {data,error}=await db.from('sb_digital_projects').select('*').order('updated_at',{ascending:false}).limit(250);if(error)throw error;return json(res,{projects:(data||[]).map(x=>cleanProject(x,true)),folderRoot:digitalRoot()});}
  if(action==='admin-create'&&req.method==='POST'){
   const email=normalEmail(body.email),name=String(body.business_name||'').trim(),language=body.language==='en'?'en':'pt';
   if(!validEmail(email)||!name||name.length>150||/[\u0000-\u001f]/.test(name))return json(res,{error:'Enter a valid business name and email address.'},400);
   const {data,error}=await db.from('sb_digital_projects').insert({invite_email:email,business_name:name,language,brief:{business_name:name,contact_email:email},created_by:ctx.user.id}).select('*').single();if(error)throw error;
   return json(res,{project:cleanProject(data,true),proposedFolder:projectPath(data.id)},201);
  }
  if(!['get','save','submit','admin-get','admin-enable-uploads','admin-status'].includes(action))return json(res,{error:'Unknown action'},400);
  const p=await findProject(ctx,id,isAdmin);
  if(!p)return json(res,{error:'Project not found or not assigned to this account.'},404);
  if((action==='get'||action==='admin-get')&&req.method==='GET')return json(res,{project:cleanProject(p,isAdmin),uploads:await readFiles(db,p.id),...(isAdmin?{proposedFolder:projectPath(p.id)}:{})});
  if(req.method!=='POST')return json(res,{error:'Method not allowed'},405);
  if(action==='admin-enable-uploads'){
   if(!dropboxConfigured())return json(res,{error:'Dropbox is not configured.'},503);
   if(p.status==='closed'||p.status==='approved')return json(res,{error:'Reopen the project first.'},409);
   const path=projectPath(p.id);if(body.confirmFolder!==path)return json(res,{error:'Confirm the exact private folder path first.'},400);
   try{
    await ensurePath(digitalRoot());await privateFolder(digitalRoot());await folder(path);await privateFolder(path);
    for(const dir of Object.values(categories))await folder(path+'/'+dir);
   }catch(e){console.error('Digital Dropbox activation:',e.message);return json(res,{error:'Private Dropbox folder could not be verified. No upload access enabled. Review the Dropbox root and sharing settings.'},502);}
   const {data,error}=await db.from('sb_digital_projects').update({dropbox_path:path,uploads_enabled:true,updated_at:new Date().toISOString()}).eq('id',p.id).select('*').single();
   if(error)throw error;return json(res,{project:cleanProject(data,true)});
  }
  if(action==='admin-status'){
   const status=String(body.status||'');if(!['draft','review','approved','closed'].includes(status))return json(res,{error:'Invalid status'},400);
   const {data,error}=await db.from('sb_digital_projects').update({status,updated_at:new Date().toISOString()}).eq('id',p.id).select('*').single();if(error)throw error;
   return json(res,{project:cleanProject(data,true)});
  }
  if(p.status!=='draft')return json(res,{error:'This project has been submitted. Ask SoundBunker to reopen it.'},409);
  let brief;try{brief=cleanBrief(body.brief);}catch(e){return json(res,{error:e.message},400);}
  if(body.revision!==p.revision)return json(res,{error:'A newer version exists. Reload before saving.'},409);
  const language=body.language==='en'?'en':'pt';
  if(action==='submit'){const missing=missingFields(brief);if(missing.length)return json(res,{error:'Complete required fields and confirm content rights.',missing},400);}
  const now=new Date().toISOString();const update={brief,language,business_name:brief.business_name?.slice(0,150)||p.business_name,revision:p.revision+1,updated_at:now,...(action==='submit'?{status:'submitted',submitted_at:now}:{})};
  const {data,error}=await db.from('sb_digital_projects').update(update).eq('id',id).eq('owner_user_id',ctx.user.id).eq('revision',p.revision).eq('status','draft').select('*').maybeSingle();if(error)throw error;if(!data)return json(res,{error:'Project changed. Reload and retry.'},409);
  return json(res,{project:cleanProject(data)});
 }catch(e){console.error('Digital onboarding failure',e.message||'error');return json(res,{error:'Your project could not be loaded or saved. Try again shortly.'},503);}
}
