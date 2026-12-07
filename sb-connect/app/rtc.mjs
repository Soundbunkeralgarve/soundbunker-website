export function stereoDescription(description){if(!description?.sdp)return description;const lines=description.sdp.split('\r\n'),opus=new Set();for(const line of lines){const match=line.match(/^a=rtpmap:(\d+) opus\/48000/);if(match)opus.add(match[1]);}return {...description,sdp:lines.map(line=>{const m=line.match(/^a=fmtp:(\d+) (.*)$/);if(!m||!opus.has(m[1]))return line;const values=m[2].split(';').map(x=>x.trim()).filter(x=>!/^stereo=|^sprop-stereo=|^maxaveragebitrate=/.test(x));return `a=fmtp:${m[1]} ${values.join(';')};stereo=1;sprop-stereo=1;maxaveragebitrate=256000`;}).join('\r\n')};}
export class RtcRoom{
 constructor({userId,clientId,iceServers,signal,event,peerFactory=config=>new RTCPeerConnection(config)}){Object.assign(this,{userId,clientId,iceServers,signal,event,peerFactory});this.peers=new Map();this.streams=new Map();this.audiences=new Map();this.closed=false;}
 tracks(){return [...this.streams].map(([kind,stream])=>({kind,streamId:stream.id,tracks:stream.getTracks().map(t=>t.id)}));}
 async sendSignal(peer,body){if(this.closed)return;await this.signal(peer.member,body);}
 peer(member){
  let peer=this.peers.get(member.user_id);if(peer&&peer.member.client_id===member.client_id){peer.member=member;return peer;}if(peer)this.remove(member.user_id);
  const pc=this.peerFactory({iceServers:this.iceServers,bundlePolicy:'max-bundle'});
  peer={pc,member,makingOffer:false,ignoreOffer:false,settingAnswer:false,polite:this.userId.localeCompare(member.user_id)>0,pendingIce:[],remoteKinds:new Map(),remoteTracks:[],senders:new Map(),channel:null,audioChannel:null};this.peers.set(member.user_id,peer);
  pc.onicecandidate=({candidate})=>{if(candidate)this.sendSignal(peer,{type:'ice',candidate:candidate.toJSON()}).catch(e=>this.event({type:'error',message:e.message}));};
  pc.onnegotiationneeded=async()=>{try{peer.makingOffer=true;await this.sendSignal(peer,{type:'tracks',tracks:this.tracks()});await pc.setLocalDescription();const description=stereoDescription(pc.localDescription.toJSON());await this.sendSignal(peer,{type:description.type,description});}catch(error){this.event({type:'error',message:error.message});}finally{peer.makingOffer=false;}};
  pc.ontrack=event=>{const stream=event.streams[0]||new MediaStream([event.track]);peer.remoteTracks.push({track:event.track,stream});this.publishTrack(peer,event.track,stream);event.track.onended=()=>this.event({type:'track-ended',peerId:member.user_id,trackId:event.track.id});};
  pc.onconnectionstatechange=()=>{this.event({type:'peer-state',peerId:member.user_id,state:pc.connectionState});if(pc.connectionState==='failed'){try{pc.restartIce();}catch{}}};
  const bind=channel=>{peer.channel=channel;channel.onopen=()=>this.event({type:'peer-ready',peerId:member.user_id});channel.onclose=()=>this.event({type:'peer-closed',peerId:member.user_id});channel.onmessage=event=>{try{if(typeof event.data!=='string'||event.data.length>65000)return;const body=JSON.parse(event.data);if(body&&typeof body.kind==='string')this.event({type:'message',peerId:member.user_id,clientId:peer.member.client_id,body});}catch{}};};
  const bindPCM=channel=>{peer.audioChannel=channel;channel.binaryType='arraybuffer';channel.onmessage=event=>{if(event.data instanceof ArrayBuffer&&event.data.byteLength<=6200)this.event({type:'pcm',peerId:member.user_id,clientId:peer.member.client_id,buffer:event.data});};};if(this.userId.localeCompare(member.user_id)<0){bind(pc.createDataChannel('sb-session',{ordered:true}));bindPCM(pc.createDataChannel('sb-pcm',{ordered:false,maxPacketLifeTime:80}));}pc.ondatachannel=event=>{if(event.channel.label==='sb-session'&&!peer.channel)bind(event.channel);else if(event.channel.label==='sb-pcm'&&!peer.audioChannel)bindPCM(event.channel);else event.channel.close();};
  for(const [kind,stream]of this.streams){const senders=stream.getTracks().map(track=>pc.addTrack(track,stream));peer.senders.set(kind,senders);if(this.audiences.has(kind)&&!this.audiences.get(kind).has(member.user_id))for(const sender of senders)sender.replaceTrack(null).catch(()=>{});}
  return peer;
 }
 publishTrack(peer,track,stream){const kind=peer.remoteKinds.get(stream.id);if(kind)this.event({type:'track',peerId:peer.member.user_id,kind,stream,track});}
 updateMembers(members){const alive=members.filter(m=>m.user_id!==this.userId&&m.client_id&&m.last_seen_at&&Date.now()-Date.parse(m.last_seen_at)<15000);const ids=new Set(alive.map(m=>m.user_id));for(const id of this.peers.keys())if(!ids.has(id))this.remove(id);for(const member of alive)this.peer(member);}
 async incoming(message){const peer=this.peers.get(message.sender_id);if(!peer||peer.member.client_id!==message.sender_client)return;const body=message.body,pc=peer.pc;
  try{
   if(body.type==='tracks'){const active=new Set((body.tracks||[]).map(t=>t.streamId));for(const [streamId,kind]of peer.remoteKinds)if(!active.has(streamId)){peer.remoteKinds.delete(streamId);this.event({type:'stream-removed',peerId:peer.member.user_id,kind});}for(const item of body.tracks||[])if((['camera','talkback','performance','studio','screen'].includes(item.kind)||/^source:[a-f0-9-]{36}$/.test(item.kind))&&typeof item.streamId==='string')peer.remoteKinds.set(item.streamId,item.kind);for(const t of peer.remoteTracks)this.publishTrack(peer,t.track,t.stream);return;}
   if(body.type==='ice'){if(peer.ignoreOffer)return;if(pc.remoteDescription)await pc.addIceCandidate(body.candidate);else peer.pendingIce.push(body.candidate);return;}
   if(!['offer','answer'].includes(body.type)||body.description?.type!==body.type)return;
   const ready=!peer.makingOffer&&(pc.signalingState==='stable'||peer.settingAnswer),collision=body.type==='offer'&&!ready;
   peer.ignoreOffer=!peer.polite&&collision;if(peer.ignoreOffer)return;
   peer.settingAnswer=body.type==='answer';await pc.setRemoteDescription(stereoDescription(body.description));peer.settingAnswer=false;
   for(const candidate of peer.pendingIce.splice(0))await pc.addIceCandidate(candidate);
   if(body.type==='offer'){await this.sendSignal(peer,{type:'tracks',tracks:this.tracks()});await pc.setLocalDescription();const description=stereoDescription(pc.localDescription.toJSON());await this.sendSignal(peer,{type:'answer',description});}
  }catch(error){peer.settingAnswer=false;if(!peer.ignoreOffer)this.event({type:'error',message:'Connection: '+error.message});}
 }
 async setStream(kind,stream){const old=this.streams.get(kind);if(old===stream)return;if(stream)this.streams.set(kind,stream);else this.streams.delete(kind);
  for(const peer of this.peers.values()){for(const sender of peer.senders.get(kind)||[])peer.pc.removeTrack(sender);peer.senders.delete(kind);if(stream){const senders=stream.getTracks().map(track=>peer.pc.addTrack(track,stream));peer.senders.set(kind,senders);if(this.audiences.has(kind)&&!this.audiences.get(kind).has(peer.member.user_id))for(const sender of senders)await sender.replaceTrack(null);}this.sendSignal(peer,{type:'tracks',tracks:this.tracks()}).catch(()=>{});}
 }
 async setAudience(kind,userIds){const allowed=new Set(userIds);this.audiences.set(kind,allowed);const stream=this.streams.get(kind);for(const [id,peer] of this.peers){const tracks=stream?.getTracks()||[];for(const [index,sender] of (peer.senders.get(kind)||[]).entries())await sender.replaceTrack(allowed.has(id)?tracks[index]||null:null);}}
 send(peerId,body){const peer=this.peers.get(peerId);if(peer?.channel?.readyState!=='open'||peer.channel.bufferedAmount>1024*1024)return false;peer.channel.send(JSON.stringify(body));return true;}
 sendPCM(peerId,buffer){const channel=this.peers.get(peerId)?.audioChannel;if(channel?.readyState!=='open'||channel.bufferedAmount>128*1024)return false;channel.send(buffer);return true;}
 broadcast(body){for(const id of this.peers.keys())this.send(id,body);}
 async stats(){const result={};for(const [id,p]of this.peers){try{const stats=await p.pc.getStats();stats.forEach(s=>{if(s.type==='candidate-pair'&&s.state==='succeeded'&&s.nominated)result[id]={rttMs:Math.round((s.currentRoundTripTime||0)*1000),relay:s.localCandidateId&&stats.get(s.localCandidateId)?.candidateType==='relay'};});}catch{}}return result;}
 remove(id){const p=this.peers.get(id);if(!p)return;p.channel?.close();p.pc.close();this.peers.delete(id);this.event({type:'peer-removed',peerId:id});}
 close(){this.closed=true;for(const id of [...this.peers.keys()])this.remove(id);this.streams.clear();}
}
