const REPO='Soundbunkeralgarve/soundbunker-website';
// Newest first. A release built from main by the Mac release workflow must have a proof whose commit
// matches the commit its tag points at; 1.0.4 predates that check and keeps its original pin.
const CANDIDATES=[{version:'1.0.5',commit:null},{version:'1.0.4',commit:'24eeaa9057cd3ee7ec5af280aaca130e7e17fa3d'}];
const headers={accept:'application/json','user-agent':'TicketBunker-Hub-Downloads'};
export async function tagCommit(tag,fetcher){
 const response=await fetcher('https://api.github.com/repos/'+REPO+'/git/ref/tags/'+encodeURIComponent(tag),{headers,redirect:'error',signal:AbortSignal.timeout(5000)});
 if(!response.ok)return null;
 const ref=await response.json();
 return ref?.object?.type==='commit'&&/^[a-f0-9]{40}$/.test(ref.object.sha||'')?ref.object.sha:null;
}
async function lookupVersion({version,commit},fetcher){
 const TAG='ticketbunker-mac-v'+version,BASE='https://github.com/'+REPO+'/releases/download/'+TAG+'/';
 // Check the public proof first. Pending releases do not consume GitHub API quota.
 const proofResponse=await fetcher(BASE+'MAC-GATEKEEPER-VERIFIED.json',{headers,signal:AbortSignal.timeout(8000)});
 if(!proofResponse.ok)return null;
 const proof=await proofResponse.json();
 if(proof.version!==version||!/^[a-f0-9]{40}$/.test(proof.commit||'')||proof.teamId!=='488DLN54MP'||!Array.isArray(proof.files)||proof.files.length!==2)return null;
 if(commit?proof.commit!==commit:proof.commit!==await tagCommit(TAG,fetcher))return null;
 const response=await fetcher('https://api.github.com/repos/'+REPO+'/releases/tags/'+TAG,{headers,redirect:'error',signal:AbortSignal.timeout(5000)});
 if(!response.ok)return null;
 const release=await response.json();
 if(release.draft||release.prerelease!==true||release.tag_name!==TAG||/^WITHDRAWN\b/i.test(release.name||''))return null;
 if(!release.assets?.some(x=>x.name==='MAC-GATEKEEPER-VERIFIED.json'&&x.state==='uploaded'&&x.size>0&&x.browser_download_url===BASE+x.name))return null;
 const downloads=[];
 for(const arch of ['arm64','x64']){
  const name=`TicketBunker-Hub-${version}-mac-${arch}.dmg`,url=BASE+name;
  const record=proof.files.find(x=>x.arch===arch&&x.name===name);
  if(!record||!['developerId','notarizationStapled','distributionCheck','gatekeeper'].every(key=>record[key]===true)||record.appleNotarization!=='Accepted'||!/^[a-f0-9]{64}$/.test(record.sha256||'')||!/^[a-f0-9-]{36}$/i.test(record.appleSubmissionId||'')||(arch==='arm64'&&record.nativeStartup!==true))return null;
  const asset=release.assets?.find(x=>x.name===name&&x.state==='uploaded'&&x.size>0);
  if(!asset||asset.browser_download_url!==url||asset.digest!=='sha256:'+record.sha256)return null;
  downloads.push({arch,url,label:arch==='arm64'?'Mac · Apple silicon':'Mac · Intel'});
 }
 return {available:true,testing:true,version,downloads,releaseUrl:'https://github.com/'+REPO+'/releases/tag/'+TAG};
}
export async function lookupMacTestingRelease(fetcher=fetch,candidates=CANDIDATES){
 for(const candidate of candidates){
  try{const found=await lookupVersion(candidate,fetcher);if(found)return found;}catch{ /* Try the previous verified release. */ }
 }
 return {available:false};
}
