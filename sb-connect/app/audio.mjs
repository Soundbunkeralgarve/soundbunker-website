// Monitor graph: source -> PCM worklet (clean tap, feeds bridge/recorder) -> gain -> pan -> master -> speakers.
// Gain, pan and master only change what this person hears. The worklet output used for the
// DAW bridge and the clean recorder is taken before them, so monitor moves never touch a take.
const SMOOTH = 0.015; // seconds; avoids clicks on fader, mute and route changes
function setParam(param, value, context) {
  if (context && typeof param.setTargetAtTime === 'function') {
    try { param.cancelScheduledValues(context.currentTime); param.setTargetAtTime(value, context.currentTime, SMOOTH); return; } catch {}
  }
  param.value = value;
}
export class StudioAudio{
 constructor({event,sinkId}){this.event=event;this.sinkId=sinkId;this.context=null;this.nodes=new Map();this.master=null;this.analyser=null;this.masterLevel=1;this.meterBuffer=null;}
 async ready(){
  if(!this.context){
   this.context=new AudioContext({sampleRate:48000,latencyHint:'interactive',...(this.sinkId?{sinkId:this.sinkId}:{})});
   await this.context.audioWorklet.addModule('pcm-worklet.js');
   this.master=this.context.createGain();this.master.gain.value=this.masterLevel;
   this.analyser=this.context.createAnalyser();this.analyser.fftSize=2048;
   this.master.connect(this.context.destination);this.master.connect(this.analyser);
  }
  if(this.context.state==='suspended')await this.context.resume();return this.context;
 }
 async tap(key,stream,{monitor=true,channels=2,pcm=false,remote=false}={}){
  this.remove(key);const context=await this.ready(),source=context.createMediaStreamSource(stream),worklet=new AudioWorkletNode(context,'sb-pcm',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[channels],processorOptions:{channels}}),gain=context.createGain(),panner=context.createStereoPanner();
  gain.gain.value=monitor?1:0;source.connect(worklet).connect(gain).connect(panner).connect(this.master);
  worklet.port.onmessage=({data})=>this.event({type:'pcm',key,samples:data.samples,rms:data.rms,sampleRate:context.sampleRate,channels,pcm});
  const keepAlive=remote?new Audio():null;if(keepAlive){keepAlive.muted=true;keepAlive.srcObject=stream;keepAlive.play().catch(error=>this.event({type:'playback-error',key,message:error.message}));}
  this.nodes.set(key,{source,worklet,gain,panner,stream,channels,keepAlive,monitor});return {sampleRate:context.sampleRate,channels};
 }
 volume(key,value){const node=this.nodes.get(key);if(node){const level=Math.max(0,Math.min(1,value));node.level=level;setParam(node.gain.gain,node.routeAudio?0:level,this.context);if(node.routeAudio)node.routeAudio.volume=level;}}
 pan(key,value){const node=this.nodes.get(key);if(node?.panner)setParam(node.panner.pan,Math.max(-1,Math.min(1,Number(value)||0)),this.context);}
 setMaster(value){this.masterLevel=Math.max(0,Math.min(1,Number(value)||0));if(this.master)setParam(this.master.gain,this.masterLevel,this.context);}
 // Peak and RMS of what this person actually hears (post master), read by the UI; never drives the graph.
 monitorLevel(){if(!this.analyser)return null;const size=this.analyser.fftSize;if(!this.meterBuffer||this.meterBuffer.length!==size)this.meterBuffer=new Float32Array(size);this.analyser.getFloatTimeDomainData(this.meterBuffer);let sum=0,peak=0;for(const v of this.meterBuffer){sum+=v*v;const a=Math.abs(v);if(a>peak)peak=a;}return {rms:Math.sqrt(sum/size),peak};}
 async route(key,sinkId){const node=this.nodes.get(key);if(!node)throw Error('Enable this person’s performance feed before choosing its output.');if(node.routeAudio){node.routeAudio.pause();node.routeAudio.srcObject=null;node.worklet.disconnect(node.routeDestination);node.routeAudio=null;node.routeDestination=null;}const level=node.level??1;if(!sinkId){setParam(node.gain.gain,level,this.context);return;}if(typeof HTMLMediaElement.prototype.setSinkId!=='function')throw Error('Output selection is unavailable. Use the DAW bridge or import the clean WAV.');const destination=this.context.createMediaStreamDestination(),player=new Audio();try{await player.setSinkId(sinkId);player.srcObject=destination.stream;player.volume=level;node.worklet.connect(destination);await player.play();node.routeAudio=player;node.routeDestination=destination;setParam(node.gain.gain,0,this.context);}catch(error){player.pause();player.srcObject=null;try{node.worklet.disconnect(destination);}catch{}setParam(node.gain.gain,level,this.context);throw error;}}
 remove(key){const node=this.nodes.get(key);if(!node)return;if(node.routeAudio){node.routeAudio.pause();node.routeAudio.srcObject=null;}if(node.keepAlive){node.keepAlive.pause();node.keepAlive.srcObject=null;}node.worklet.port.onmessage=null;node.source.disconnect();node.worklet.disconnect();node.gain.disconnect();node.panner?.disconnect();this.nodes.delete(key);}
 close(){for(const key of [...this.nodes.keys()])this.remove(key);this.context?.close();this.context=null;this.master=null;this.analyser=null;}
}
