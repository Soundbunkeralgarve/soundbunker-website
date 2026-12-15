const sharp=require('sharp');
// Cinematic grade matched to console-cinematic.webp: low-key, crushed blacks,
// muted colour, purple shadows, warm highlights, soft vignette.
async function grade(src,out,w,h,pos='attention'){
  const base=await sharp(src).resize(w,h,{fit:'cover',position:pos}).modulate({saturation:.72,brightness:.86}).linear(1.18,-22).toBuffer();
  const svg=(s)=>Buffer.from(s);
  const purple=svg(`<svg width="${w}" height="${h}"><rect width="100%" height="100%" fill="#3a1a5c"/></svg>`);
  const warm=svg(`<svg width="${w}" height="${h}"><defs><radialGradient id="g" cx="62%" cy="40%" r="70%"><stop offset="0" stop-color="#ffb46a" stop-opacity=".22"/><stop offset="1" stop-color="#ffb46a" stop-opacity="0"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
  const vig=svg(`<svg width="${w}" height="${h}"><defs><radialGradient id="v" cx="50%" cy="48%" r="75%"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".72"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#v)"/></svg>`);
  return sharp(base)
    .composite([{input:purple,blend:'soft-light'},{input:warm,blend:'screen'},{input:vig,blend:'over'}])
    .webp({quality:72}).toFile(out);
}
module.exports=grade;
if(require.main===module){
  const [src,out,w,h,pos]=process.argv.slice(2);grade(src,out,+w,+h,pos).then(i=>console.log(out,i.size));
}
