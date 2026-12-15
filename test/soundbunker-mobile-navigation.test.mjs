import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const source=readFileSync(new URL('../soundbunker-app.js',import.meta.url),'utf8');
function render(path,hash='',language='en') {
 const handlers={}; const classes=new Set(); const appended=[];
 const node=()=>({children:[],attrs:{},span:{textContent:''},append(n){this.children.push(n)},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},querySelector(){return this.span}});
 const document={body:{append(n){appended.push(n)},classList:{add(v){classes.add(v)},toggle(){}}},documentElement:{lang:language},querySelector(){return null},createElement:node,addEventListener(){}};
 const location={pathname:path,hash,search:'',protocol:'https:',hostname:'www.soundbunker.pt'};
 vm.runInNewContext(source,{document,location,window:{addEventListener(k,f){handlers[k]=f}},navigator:{standalone:true,userAgent:''},matchMedia:()=>({matches:true}),MutationObserver:class{observe(){}},setTimeout});
 return {nav:appended[0], location, handlers};
}
const routes=[['/','/#book'],['/index.html','/#book'],['/creative-services','#enquire'],['/mixing-mastering.html','#book'],['/production.html','#booking'],['/one-to-one','#book-session'],['/connect','/creative-services?service=connect#enquire'],['/retreats','#join'],['/digital-services.html','/creative-services?service=digital#enquire'],['/digital-demos.html','/creative-services?service=digital#enquire'],['/plugins','/#book'],['/shop.html','/#book'],['/client','/#book'],['/community','/#book'],['/record-label.html','/#book'],['/blog.html','/#book'],['/privacy.html','/#book'],['/terms.html','/#book'],['/recon-privacy.html','/#book'],['/redeem','/#book']];
test('every public and client page has the same four navigation options and context-aware booking',()=>{
 for(const [path,book] of routes){
  const {nav}=render(path);
  assert.deepEqual(nav.children.map(link=>link.href),['/','/creative-services',book,'/client'],path);
  assert.deepEqual(nav.children.map(link=>link.span.textContent),['Home','Services','Book','Account'],path);
 }
});
test('booking and account active states track the current page and hash',()=>{
 const view=render('/mixing-mastering.html');
 assert.equal(view.nav.children[1].attrs['aria-current'],'page');
 view.location.hash='#book';view.handlers.hashchange();
 assert.equal(view.nav.children[2].attrs['aria-current'],'page');
 assert.equal(view.nav.children[1].attrs['aria-current'],undefined);
 assert.equal(render('/client').nav.children[3].attrs['aria-current'],'page');
 assert.equal(render('/','').nav.children[0].attrs['aria-current'],'page');
});
test('checkout, admin and confirmation pages do not receive the public app overlay',()=>{
 for(const path of ['/admin','/shop-order.html','/plugin-success.html','/voucher-success.html','/event-scanner','/api/checkout']) assert.equal(render(path).nav,undefined,path);
});
test('account shortcuts are inside the authenticated dashboard, with no older bottom bar',()=>{
 const html=readFileSync(new URL('../client.html',import.meta.url),'utf8');
 assert.equal(html.includes('class="sb-mobile-nav"'),false);
 assert.ok(html.indexOf('class="client-shortcuts"')>html.indexOf('id="portalPanel"'));
 assert.ok(html.indexOf('class="client-shortcuts"')>html.indexOf('id="authPanel"'));
});
