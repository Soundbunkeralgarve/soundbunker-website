import {tagCommit} from './hub-mac-release.js';
const REPO='Soundbunkeralgarve/soundbunker-website';
// Unsigned Windows test installers, published from main by the "Publish TicketBunker Windows Hub test build"
// workflow. They stay labelled as unsigned testing until a Windows code-signing certificate exists.
const VERSIONS=['1.0.5'];
const headers={accept:'application/json','user-agent':'TicketBunker-Hub-Downloads'};
async function lookupVersion(version,fetcher){
 const TAG='ticketbunker-win-v'+version,BASE='https://github.com/'+REPO+'/releases/download/'+TAG+'/';
 const name=`TicketBunker-Hub-${version}-win-x64.exe`,url=BASE+name;
 const proofResponse=await fetcher(BASE+'WINDOWS-TEST-BUILD.json',{headers,signal:AbortSignal.timeout(8000)});
 if(!proofResponse.ok)return null;
 const proof=await proofResponse.json();
 if(proof.version!==version||proof.name!==name||proof.packagedStartup!==true||!/^[a-f0-9]{64}$/.test(proof.sha256||'')||!/^[a-f0-9]{40}$/.test(proof.commit||''))return null;
 if(proof.commit!==await tagCommit(TAG,fetcher))return null;
 const response=await fetcher('https://api.github.com/repos/'+REPO+'/releases/tags/'+TAG,{headers,redirect:'error',signal:AbortSignal.timeout(5000)});
 if(!response.ok)return null;
 const release=await response.json();
 if(release.draft||release.prerelease!==true||release.tag_name!==TAG||/^WITHDRAWN\b/i.test(release.name||''))return null;
 const asset=release.assets?.find(x=>x.name===name&&x.state==='uploaded'&&x.size>0);
 if(!asset||asset.browser_download_url!==url||asset.digest!=='sha256:'+proof.sha256)return null;
 return {available:true,testing:true,signed:proof.signed===true,version,downloads:[{arch:'x64',url,label:'Windows · 64-bit'}],releaseUrl:'https://github.com/'+REPO+'/releases/tag/'+TAG};
}
export async function lookupWinTestingRelease(fetcher=fetch,versions=VERSIONS){
 for(const version of versions){
  try{const found=await lookupVersion(version,fetcher);if(found)return found;}catch{ /* Try the previous release. */ }
 }
 return {available:false};
}
