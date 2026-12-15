export const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const fields=['business_name','legal_name','vat_number','contact_name','contact_email','phone','whatsapp','address','hours','business_type','service_area','website','google_listing','social','short_bio','full_bio','unique_value','target_customers','languages','brand_colours','brand_fonts','brand_style','references','logo_notes','pages','services','menu_text','pricing','dietary','gallery_notes','testimonials','team_bios','reservation_type','capacity','booking_rules','availability','cancellation','enquiry_form','shop_products','delivery','payments','integrations','seo_keywords','locations','launch_date','domain','hosting','legal_text','accessibility','other_requirements','content_rights'];
export const required=['business_name','contact_name','contact_email','phone','business_type','short_bio','services','languages','content_rights'];
export const categories={brand:'01 Branding',photos:'02 Photographs',videos:'03 Video',menus:'04 Menus and prices',documents:'05 Documents',other:'06 Other files'};
export const allowedExt=new Set(['png','jpg','jpeg','webp','gif','svg','heic','tif','tiff','pdf','ai','eps','psd','mp4','mov','webm','m4v','doc','docx','xls','xlsx','csv','txt','rtf','ppt','pptx','indd','zip']);
export const MAX_FILE=500*1024*1024, MAX_CHUNK=2*1024*1024;
export const verified=user=>Boolean(user?.id&&user?.email&&user?.email_confirmed_at);
export const normalEmail=value=>String(value||'').trim().toLowerCase();
export const validEmail=value=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)&&value.length<=254;
export function cleanBrief(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid project details');
 const result={};for(const key of fields){const val=input[key];if(val===undefined)continue;if(key==='content_rights'){if(typeof val!=='boolean')throw Error('Invalid content rights confirmation');result[key]=val;continue;}if(typeof val!=='string'||val.length>5000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(val))throw Error('Invalid field: '+key);result[key]=val.trim();}
 if(Buffer.byteLength(JSON.stringify(result),'utf8')>90000)throw Error('Project details are too long');return result;
}
export function missingFields(brief){return required.filter(k=>k==='content_rights'?brief[k]!==true:!String(brief[k]||'').trim()||(k==='contact_email'&&!validEmail(String(brief[k]).trim())));}
export function validateFile(name,category,size){
 if(!Object.hasOwn(categories,category)||typeof name!=='string'||!name.trim()||name.length>180||name==='.'||name==='..'||/[\\/\u0000-\u001f\u007f]/.test(name)||!Number.isSafeInteger(size)||size<1||size>MAX_FILE)throw Error('Invalid file details or size');
 const normalized=name.normalize('NFC').trim();const ext=normalized.split('.').pop()?.toLowerCase();if(!allowedExt.has(ext)||!normalized.includes('.'))throw Error('This file type is not accepted. Use standard images, videos or business documents.');return normalized;
}
export function digitalRoot(){const root=String(process.env.DROPBOX_CLIENT_ROOT||'/SoundBunker Clients').replace(/\/+$/,'');return root+'/Digital Onboarding';}
export function projectPath(id){if(!UUID.test(id))throw Error('Invalid project');return digitalRoot()+'/'+id;}
export function cleanProject(project,admin=false){const {id,business_name,language,status,brief,revision,uploads_enabled,created_at,updated_at,submitted_at}=project;return {id,business_name,language,status,brief,revision,uploads_enabled,created_at,updated_at,submitted_at,...(admin?{invite_email:project.invite_email,owner_user_id:project.owner_user_id,dropbox_path:project.dropbox_path,claimed_at:project.claimed_at}:{})};}
export function cleanUpload(row){return {id:row.id,category:row.category,name:row.original_name,stored_name:row.stored_name,size:row.expected_size,completed_at:row.completed_at};}
export function projectOwner(user,project){return verified(user)&&project?.owner_user_id===user.id;}
