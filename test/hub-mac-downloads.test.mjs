import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
// The TicketBunker organiser portal's Mac + Windows hub cards (ticketbunker-site/hub-desktop-downloads.js).
const source=readFileSync(new URL('../ticketbunker-site/hub-desktop-downloads.js',import.meta.url),'utf8');
const R='https://github.com/Soundbunkeralgarve/soundbunker-website/releases/download/';
const mac=v=>({available:true,testing:true,version:v,downloads:['arm64','x64'].map(arch=>({arch,url:R+'ticketbunker-mac-v'+v+'/TicketBunker-Hub-'+v+'-mac-'+arch+'.dmg'}))});
const win=v=>({available:true,testing:true,signed:false,version:v,downloads:[{arch:'x64',url:R+'ticketbunker-win-v'+v+'/TicketBunker-Hub-'+v+'-win-x64.exe'}]});
function card(extra={}){const c={dataset:extra,paragraph:{},link:{disabled:true}};c.link.replaceWith=value=>{c.link=value;};c.querySelector=selector=>selector==='p'?c.paragraph:c.link;return c;}
async function page(releases){
 const cards=['arm64','x64'].map(arch=>card({hubMacArch:arch})),winCard=card();
 const status={textContent:'Checking the latest Mac release…'},heading={},paragraph={},help={querySelector:selector=>selector==='strong'?heading:paragraph},winHelp={hidden:true};
 const lookup={'[data-hub-mac-status]':status,'[data-hub-mac-help]':help,'[data-hub-win]':winCard,'[data-hub-win-help]':winHelp};
 const document={readyState:'complete',hidden:false,addEventListener(){},querySelectorAll:()=>cards,querySelector:selector=>lookup[selector],createElement:tag=>({tagName:tag})};
 const fetch=async url=>({ok:true,json:async()=>releases[new URL(url,'https://x').searchParams.get('channel')]||{available:false}});
 vm.runInNewContext(source,{document,navigator:{onLine:true},window:{addEventListener(){}},AbortSignal,URL,Promise,clearTimeout(){},setTimeout(){},fetch});
 for(let i=0;i<5;i++)await new Promise(resolve=>setImmediate(resolve));
 return {cards,status,heading,winCard,winHelp};
}
test('pending or incomplete releases keep the portal download buttons disabled',async()=>{
 for(const release of [{available:false},{available:true,testing:true,version:'1.0.5',downloads:[]}]){
  const result=await page({'mac-testing':release,'win-testing':release});
  assert.ok(result.cards.every(c=>c.link.disabled));assert.equal(result.winCard.link.disabled,true);assert.equal(result.winHelp.hidden,true);
 }
});
test('verified Mac release activates the actual portal cards and installation guidance',async()=>{
 const good=await page({'mac-testing':mac('1.0.5')});
 assert.ok(good.cards.every(c=>c.link.tagName==='a'&&c.link.href.startsWith(R+'ticketbunker-mac-v1.0.5/')));
 assert.match(good.status.textContent,/early access/);assert.equal(good.heading.textContent,'Installing on Mac');
 const tampered=mac('1.0.5');tampered.downloads[1].url='https://evil.test/hub.dmg';
 const bad=await page({'mac-testing':tampered});assert.ok(bad.cards.every(c=>c.link.disabled));
});
test('Windows test build enables its card and shows the unsigned-installer guidance',async()=>{
 const good=await page({'win-testing':win('1.0.5')});
 assert.equal(good.winCard.link.href,R+'ticketbunker-win-v1.0.5/TicketBunker-Hub-1.0.5-win-x64.exe');
 assert.match(good.winCard.paragraph.textContent,/not yet code-signed/);assert.equal(good.winHelp.hidden,false);
 const tampered=win('1.0.5');tampered.downloads[0].url='https://evil.test/hub.exe';
 assert.equal((await page({'win-testing':tampered})).winCard.link.disabled,true);
});
