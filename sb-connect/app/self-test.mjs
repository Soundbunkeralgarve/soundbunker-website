import {RtcRoom} from './rtc.mjs';
const ids=['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'];
const members=ids.map(user_id=>({user_id,client_id:crypto.randomUUID(),last_seen_at:new Date().toISOString()}));
const rooms=[],context=new AudioContext({sampleRate:48000});await context.resume();const osc=context.createOscillator(),dest=context.createMediaStreamDestination();osc.frequency.value=440;osc.connect(dest);osc.start();
let tone=false,message=false,finished=false;const errors=[],trace=[];const timeout=setTimeout(()=>finish(false,'Timed out waiting for actual WebRTC media and data'),25000);
function finish(ok,reason){if(finished)return;finished=true;clearTimeout(timeout);const peers=rooms.map(r=>[...r.peers.values()].map(p=>({signaling:p.pc.signalingState,ice:p.pc.iceConnectionState,gathering:p.pc.iceGatheringState,connection:p.pc.connectionState,local:!!p.pc.localDescription,remote:!!p.pc.remoteDescription})));for(const r of rooms)r.close();osc.stop();context.close();window.smoke.done({ok,reason,tone,message,errors,trace,peers});}
for(let n=0;n<2;n++)rooms.push(new RtcRoom({userId:ids[n],clientId:members[n].client_id,iceServers:[],signal:async(member,body)=>{const target=rooms[ids.indexOf(member.user_id)];trace.push('signal:'+n+':'+body.type);await target.incoming({sender_id:ids[n],sender_client:members[n].client_id,body});},event:async event=>{
 if(event.type==='peer-ready'&&n===0)rooms[0].send(ids[1],{kind:'test-ping'});
 if(event.type==='message'&&n===1&&event.body.kind==='test-ping'){message=true;if(tone)finish(true,'WebRTC audio and data delivered between independent peer connections');}
 if(event.type==='track'&&n===1&&event.kind==='performance'){const source=context.createMediaStreamSource(event.stream),analyser=context.createAnalyser(),mute=context.createGain();mute.gain.value=0;source.connect(analyser).connect(mute).connect(context.destination);const values=new Float32Array(analyser.fftSize);const inspect=()=>{if(finished)return;analyser.getFloatTimeDomainData(values);const energy=values.reduce((sum,v)=>sum+v*v,0)/values.length;if(energy>.001){tone=true;if(message)finish(true,'WebRTC audio and data delivered between independent peer connections');}else setTimeout(inspect,50);};inspect();}
 if(event.type==='error')errors.push(event.message);
}}));
await rooms[0].setStream('performance',dest.stream);for(const room of rooms)room.updateMembers(members);
