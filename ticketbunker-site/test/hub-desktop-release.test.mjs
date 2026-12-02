import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lookupMacTestingRelease} from '../lib/hub-mac-release.js';
import {lookupWinTestingRelease} from '../lib/hub-win-release.js';

const REPO='https://github.com/Soundbunkeralgarve/soundbunker-website/releases/download/';
const API='https://api.github.com/repos/Soundbunkeralgarve/soundbunker-website/';
const SHA=c=>c.repeat(64),COMMIT='a'.repeat(40),OLD='24eeaa9057cd3ee7ec5af280aaca130e7e17fa3d';
const json=body=>({ok:true,json:async()=>body}),missing={ok:false,json:async()=>({})};

function macFixture(version,commit,tagSha=commit){
 const tag='ticketbunker-mac-v'+version,base=REPO+tag+'/',files=[],assets=[{name:'MAC-GATEKEEPER-VERIFIED.json',state:'uploaded',size:900,browser_download_url:base+'MAC-GATEKEEPER-VERIFIED.json'}];
 for(const [arch,c] of [['arm64','1'],['x64','2']]){
  const name=`TicketBunker-Hub-${version}-mac-${arch}.dmg`;
  files.push({name,arch,sha256:SHA(c),appleSubmissionId:'0e0e0e0e-1111-2222-3333-444444444444',appleNotarization:'Accepted',developerId:true,notarizationStapled:true,distributionCheck:true,gatekeeper:true,nativeStartup:arch==='arm64'});
  assets.push({name,state:'uploaded',size:1e8,browser_download_url:base+name,digest:'sha256:'+SHA(c)});
 }
 return {
  [base+'MAC-GATEKEEPER-VERIFIED.json']:{version,commit,teamId:'488DLN54MP',files},
  [API+'git/ref/tags/'+tag]:{object:{type:'commit',sha:tagSha}},
  [API+'releases/tags/'+tag]:{tag_name:tag,prerelease:true,draft:false,name:'TicketBunker Mac hub '+version,assets},
 };
}
function winFixture(version,commit,{tagSha=commit,digest=SHA('3')}={}){
 const tag='ticketbunker-win-v'+version,base=REPO+tag+'/',name=`TicketBunker-Hub-${version}-win-x64.exe`;
 return {
  [base+'WINDOWS-TEST-BUILD.json']:{version,commit,name,sha256:SHA('3'),signed:false,packagedStartup:true},
  [API+'git/ref/tags/'+tag]:{object:{type:'commit',sha:tagSha}},
  [API+'releases/tags/'+tag]:{tag_name:tag,prerelease:true,draft:false,name:'TicketBunker Windows hub '+version,assets:[{name,state:'uploaded',size:1e8,browser_download_url:base+name,digest:'sha256:'+digest}]},
 };
}
const fetcherFor=routes=>async url=>url in routes?json(routes[url]):missing;

test('Mac downloads prefer 1.0.5 when its proof matches the tagged commit', async()=>{
 const r=await lookupMacTestingRelease(fetcherFor({...macFixture('1.0.5',COMMIT),...macFixture('1.0.4',OLD)}));
 assert.equal(r.available,true);assert.equal(r.version,'1.0.5');
 assert.deepEqual(r.downloads.map(x=>x.url),[REPO+'ticketbunker-mac-v1.0.5/TicketBunker-Hub-1.0.5-mac-arm64.dmg',REPO+'ticketbunker-mac-v1.0.5/TicketBunker-Hub-1.0.5-mac-x64.dmg']);
});

test('Mac downloads fall back to 1.0.4 until 1.0.5 is published or if its proof does not match the tag', async()=>{
 assert.equal((await lookupMacTestingRelease(fetcherFor(macFixture('1.0.4',OLD)))).version,'1.0.4');
 assert.equal((await lookupMacTestingRelease(fetcherFor({...macFixture('1.0.5',COMMIT,'b'.repeat(40)),...macFixture('1.0.4',OLD)}))).version,'1.0.4');
 assert.deepEqual(await lookupMacTestingRelease(fetcherFor({})),{available:false});
});

test('Windows test build is offered only when published, tagged at its commit and checksums match', async()=>{
 const r=await lookupWinTestingRelease(fetcherFor(winFixture('1.0.5',COMMIT)));
 assert.equal(r.available,true);assert.equal(r.signed,false);
 assert.equal(r.downloads[0].url,REPO+'ticketbunker-win-v1.0.5/TicketBunker-Hub-1.0.5-win-x64.exe');
 assert.equal((await lookupWinTestingRelease(fetcherFor(winFixture('1.0.5',COMMIT,{tagSha:'c'.repeat(40)})))).available,false);
 assert.equal((await lookupWinTestingRelease(fetcherFor(winFixture('1.0.5',COMMIT,{digest:SHA('9')})))).available,false);
 assert.deepEqual(await lookupWinTestingRelease(fetcherFor({})),{available:false});
});

test('pages point at the desktop download script and offer Mac and Windows', ()=>{
 const organiser=readFileSync(new URL('../organiser.html',import.meta.url),'utf8');
 assert.match(organiser,/src="\/hub-desktop-downloads\.js\?v=/);
 assert.match(organiser,/data-hub-win>/);
 const page=readFileSync(new URL('../check-in-hub.html',import.meta.url),'utf8');
 assert.match(page,/data-hub-dl="mac"/);assert.match(page,/data-hub-dl="win"/);
 assert.match(page,/src="\/check-in-hub-downloads\.js\?v=/);
 assert.doesNotMatch(page,/Coming soon for<\/small>Windows/);
});
