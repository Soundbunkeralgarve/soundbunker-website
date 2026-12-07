const path=require('node:path');
const ORIGIN='https://www.soundbunker.pt';
const uuid=/^[a-f\d]{8}-[a-f\d]{4}-[1-5][a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
function filename(value){const s=String(value||'').trim();if(!s||s.length>200||s==='.'||s==='..'||/[\\/:*?"<>|\x00-\x1f]/.test(s)||/[. ]$/.test(s)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s))throw Error('Invalid filename');return s;}
function below(root,file){const relative=path.relative(root,file);return relative!==''&&!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative);}
function dropboxUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&(u.hostname==='dropboxusercontent.com'||u.hostname.endsWith('.dropboxusercontent.com'));}catch{return false;}}
function validMidi(bytes){if(!Array.isArray(bytes)||bytes.length<2||bytes.length>3||bytes.some(n=>!Number.isInteger(n)||n<0||n>255))return false;const type=bytes[0]&0xf0;return type>=0x80&&type<=0xe0&&bytes.slice(1).every(n=>n<=127)&&bytes.length===([0xc0,0xd0].includes(type)?2:3);}
module.exports={ORIGIN,uuid,filename,below,dropboxUrl,validMidi};
