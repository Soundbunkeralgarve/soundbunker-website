const {readdirSync}=require('node:fs');const {execFileSync}=require('node:child_process');const path=require('node:path');
function check(root){for(const f of readdirSync(root,{withFileTypes:true})){const p=path.join(root,f.name);if(f.isDirectory()&&!['node_modules','dist','resources'].includes(f.name))check(p);else if(f.isFile()&&/\.(cjs|mjs|js)$/.test(f.name))execFileSync(process.execPath,['--check',p],{stdio:'inherit'});}}
check(path.resolve(__dirname,'..'));
