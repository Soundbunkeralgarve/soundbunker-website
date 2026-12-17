import {RATE,FRAMES,encode} from './dj-codec.js';

// Only this in-memory processor runs on the audio thread. It sends a peak
// before contribution starts, and never writes input samples to an output.
const processor = `
class DJInput extends AudioWorkletProcessor {
  constructor() {
    super();
    this.live=false; this.n=0; this.peak=0;
    this.a=new Float32Array(2048); this.b=new Float32Array(2048);
    this.port.onmessage=e=>{this.live=e.data===true;this.n=0;this.peak=0};
  }
  process(inputs) {
    const l=inputs[0]?.[0],r=inputs[0]?.[1]||l;
    if(!l)return true;
    for(let i=0;i<l.length;i++){
      this.peak=Math.max(this.peak,Math.abs(l[i]),Math.abs(r[i]));
      if(this.live){this.a[this.n]=l[i];this.b[this.n]=r[i]}
      if(++this.n===2048){
        if(this.live){
          this.port.postMessage({peak:this.peak,t:currentTime,l:this.a,r:this.b},[this.a.buffer,this.b.buffer]);
          this.a=new Float32Array(2048);this.b=new Float32Array(2048);
        }else this.port.postMessage({peak:this.peak});
        this.n=0;this.peak=0;
      }
    }
    return true;
  }
}
registerProcessor('sb-dj-input',DJInput);`;

// Usually the browser converts to 48 kHz at capture. Maintain a single sample
// clock across calls when a device forces a different context sample rate.
export class Blocks {
  constructor(rate,deliver){
    this.rate=rate; this.deliver=deliver;
    this.left=new Float32Array(FRAMES); this.right=new Float32Array(FRAMES);
    this.i=0;this.phase=0;this.haveLast=false;
  }
  sample(a,b){
    this.left[this.i]=a;
    this.right[this.i++]=b;
    if(this.i===FRAMES){
      this.i=0;
      this.deliver(encode(this.left,this.right));
    }
  }
  push(l,r=l){
    if(this.rate===RATE){
      for(let i=0;i<l.length;i++)this.sample(l[i],r[i]);
      return;
    }
    for(let i=0;i<l.length;i++){
      if(this.haveLast){
        while(this.phase<=RATE){
          const alpha=this.phase/RATE;
          this.sample(this.a+alpha*(l[i]-this.a),this.b+alpha*(r[i]-this.b));
          this.phase+=this.rate;
        }
        this.phase-=RATE;
      }else{
        this.sample(l[i],r[i]); this.haveLast=true; this.phase=this.rate;
      }
      this.a=l[i];this.b=r[i];
    }
  }
}

export class Source {
  constructor(){
    this.running=false; this.opened=false; this.epoch=0;
    this._hide=()=>this.close();
  }
  async devices(){
    if(!navigator.mediaDevices?.enumerateDevices)return [];
    const all=await navigator.mediaDevices.enumerateDevices();
    return all.filter(d=>d.kind==='audioinput').map((d,i)=>({
      deviceId:d.deviceId,label:d.label||('Input '+(i+1))
    }));
  }
  level(){
    if(!this.opened||!this.peakAt)return 0;
    return Math.max(0,Math.min(1,this.peak*Math.exp(-Math.max(0,performance.now()-this.peakAt-80)/130)));
  }
  async open(deviceId=''){
    this.close();
    const id=this.epoch, media=navigator.mediaDevices;
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!media?.getUserMedia||!Audio)throw Error('Use HTTPS and a browser with audio input support.');
    const current=()=>id===this.epoch;
    const fail=()=>{if(current())this.failure(Error('Audio input lost. Check your mixer and reconnect.'))};
    try{
      let ctx;
      try{ctx=new Audio({sampleRate:RATE,latencyHint:'interactive'})}
      catch{ctx=new Audio()}
      this.context=ctx;
      window.addEventListener('pagehide',this._hide);
      // Resume during the user gesture, before showing the permission prompt.
      const resuming=ctx.resume().catch(()=>{});
      const stream=await media.getUserMedia({video:false,audio:{
        ...(deviceId?{deviceId:{exact:deviceId}}:{}),channelCount:{ideal:2},
        sampleRate:{ideal:RATE},echoCancellation:false,autoGainControl:false,noiseSuppression:false
      }});
      if(!current()){
        stream.getTracks().forEach(t=>t.stop());
        throw Error('Input closed.');
      }
      this.stream=stream;
      const track=stream.getAudioTracks()[0];
      if(!track||track.readyState==='ended')throw Error('No audio input available.');
      track.onended=fail;
      await resuming;
      if(!current())throw Error('Input closed.');
      if(ctx.state!=='running')throw Error('Allow audio and open the mixer again.');
      const input=this.input=ctx.createMediaStreamSource(stream);
      const sink=this.sink=ctx.createGain();
      sink.gain.value=0;
      sink.connect(ctx.destination);
      const read=({peak,t,l,r})=>{
        if(!current())return;
        this.peak=Math.max(this.level()*.84,peak);this.peakAt=performance.now();
        if(!this.running||!l)return;
        if(ctx.currentTime-t>1)return this.failure(Error('Audio fell behind. Keep the booth in the foreground and reconnect.'));
        this.last=performance.now();
        this.blocks.push(l,r);
      };
      if(ctx.audioWorklet && window.AudioWorkletNode){
        let url;
        try{
          url=URL.createObjectURL(new Blob([processor],{type:'text/javascript'}));
          await ctx.audioWorklet.addModule(url);
          if(!current())throw Error('Input closed.');
          const node=new AudioWorkletNode(ctx,'sb-dj-input',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});
          node.port.onmessage=e=>read(e.data);
          node.onprocessorerror=fail;
          this.node=node;
        }catch{
          if(!current())throw Error('Input closed.');
        }finally{if(url)URL.revokeObjectURL(url)}
      }
      if(!this.node){
        const node=this.node=ctx.createScriptProcessor(2048,2,1);
        node.onaudioprocess=e=>{
          e.outputBuffer.getChannelData(0).fill(0);
          const l=e.inputBuffer.getChannelData(0),r=e.inputBuffer.numberOfChannels>1?e.inputBuffer.getChannelData(1):l;
          let peak=0;
          for(let i=0;i<l.length;i++)peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
          if(this.running && e.playbackTime-2048/ctx.sampleRate<this.startTime){read({peak});return}
          read({l,r,t:e.playbackTime,peak});
        };
      }
      input.connect(this.node);
      this.node.connect(sink);
      this.opened=true;
      return this;
    }catch(error){
      if(current())this.close();
      throw error;
    }
  }
  failure(error){
    const cb=this.onError;
    this.close();
    if(cb)cb(error instanceof Error?error:Error('Contribution interrupted.'));
  }
  start(upload,onError){
    if(!this.opened||this.context.state!=='running')throw Error('Open the audio input first.');
    if(this.running)throw Error('The audio input is already sending.');
    if(typeof upload!=='function')throw Error('Missing audio destination.');
    const id=this.epoch;
    this.onError=onError;
    this.last=performance.now();
    this.startTime=this.context.currentTime;
    this.blocks=new Blocks(this.context.sampleRate,bytes=>{
      if(id!==this.epoch||!this.running)return;
      if(this.pending)return this.failure(Error('Upload too slow. Check the connection and reconnect.'));
      const pending=this.pending=new AbortController();
      Promise.resolve().then(()=>{
        if(id===this.epoch && this.running)return upload(bytes,pending.signal);
      }).then(()=>{
        if(this.pending===pending)this.pending=null;
      }).catch(e=>{if(id===this.epoch)this.failure(e)});
    });
    this.running=true;
    this.node.port?.postMessage(true);
    this.watch=setInterval(()=>{
      if(id===this.epoch && performance.now()-this.last>3000)this.failure(Error('Input stopped. Reopen the mixer.'));
    },1000);
  }
  stop(){this.close()}
  close(){
    this.epoch++;
    this.running=false;this.opened=false;
    this.peakAt=0;this.peak=0;
    this.onError=null;this.blocks=null;
    clearInterval(this.watch);this.watch=undefined;
    this.pending?.abort();this.pending=null;
    window.removeEventListener('pagehide',this._hide);
    for(const track of this.stream?.getTracks()||[]){track.onended=null;track.stop()}
    if(this.node?.port){this.node.port.onmessage=null;this.node.port.close()}
    if(this.node){this.node.onprocessorerror=null;this.node.onaudioprocess=null}
    for(const node of [this.input,this.node,this.sink])node?.disconnect();
    this.input=this.stream=this.node=this.sink=null;
    if(this.context && this.context.state!=='closed')this.context.close().catch(()=>{});
    this.context=null;
  }
}
