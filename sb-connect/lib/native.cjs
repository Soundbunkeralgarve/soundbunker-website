const {validMidi}=require('./policy.cjs');
// Deliberately contains no mouse, keyboard, clipboard or desktop-input APIs.
function nativeController({platform=process.platform,sendEvent,bridge,now=Date.now}){
 let midi,errorMidi='',midiIn,midiOut,context=null,acceptMidi=false;
 try{midi=require('@julusian/midi');}catch(e){errorMidi=e.message;}
 function panic(){if(midiOut)for(let c=0;c<16;c++){try{midiOut.sendMessage([0xb0+c,123,0]);midiOut.sendMessage([0xb0+c,120,0]);}catch{}}for(let c=0;c<16;c++)bridge.midi([0xb0+c,123,0]);}
 function reset(){panic();acceptMidi=false;}
 function update(snapshot,userId){if(context&&(snapshot.room.id!==context.room.id||snapshot.room.host_epoch!==context.room.host_epoch||snapshot.room.host_user_id!==userId))reset();context={...snapshot,userId,checked:now()};}
 function hostReady(){return context&&context.room.host_user_id===context.userId&&now()-context.checked<7000;}
 function ports(){if(!midi)return {inputs:[],outputs:[],error:errorMidi};const i=new midi.Input(),o=new midi.Output();try{return {inputs:Array.from({length:i.getPortCount()},(_,index)=>({index,name:i.getPortName(index)})),outputs:[...(platform==='darwin'||platform==='linux'?[{index:-1,name:'SB Connect Remote MIDI (virtual input for your DAW)'}]:[]),{index:-2,name:'SB Connect MIDI Bridge plug-in'},...Array.from({length:o.getPortCount()},(_,index)=>({index,name:o.getPortName(index)}))]};}finally{i.destroy();o.destroy();}}
 function chooseMidi({input,output,receive}){
  if(!midi)throw Error('MIDI devices are unavailable: '+errorMidi);
  if(midiIn){midiIn.closePort();midiIn.destroy();midiIn=null;}
  if(midiOut){panic();midiOut.closePort();midiOut.destroy();midiOut=null;}
  acceptMidi=Boolean(receive)&&hostReady();
  if(Number.isInteger(input)&&input>=0){midiIn=new midi.Input();if(input>=midiIn.getPortCount())throw Error('MIDI input changed. Refresh the device list.');midiIn.ignoreTypes(true,true,true);midiIn.on('message',(_delta,bytes)=>{if(validMidi(bytes))sendEvent({type:'midi',bytes});});midiIn.openPort(input);}
  if(Number.isInteger(output)&&output!==-2){midiOut=new midi.Output();if(output===-1&&(platform==='darwin'||platform==='linux'))midiOut.openVirtualPort('SB Connect Remote MIDI');else if(output>=0&&output<midiOut.getPortCount())midiOut.openPort(output);else throw Error('Choose a MIDI output that exists on this computer.');}
  return {receiving:acceptMidi};
 }
 function incomingMidi({peerId,bytes}){if(!hostReady()||!acceptMidi||!validMidi(bytes)||!context.members.some(m=>m.user_id===peerId&&(m.can_send_midi||m.user_id===context.room.owner_user_id)&&(m.voice_channel||'studio')==='studio'&&m.client_id&&m.last_seen_at&&now()-Date.parse(m.last_seen_at)<15000))return false;if(midiOut)midiOut.sendMessage(bytes);else bridge.midi(bytes);return true;}
 const timer=setInterval(()=>{if(acceptMidi&&!hostReady())reset();},1000);timer.unref();
 function dispose(){clearInterval(timer);reset();try{midiIn?.destroy();midiOut?.destroy();}catch{}}
 return {update,reset,ports,chooseMidi,incomingMidi,panic,dispose,status:()=>({controlAvailable:false,midiAvailable:Boolean(midi),midiReceiving:acceptMidi,hostReady:hostReady()})};
}
module.exports={nativeController};
