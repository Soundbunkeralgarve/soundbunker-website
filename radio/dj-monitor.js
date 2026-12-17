import {decode, RATE, FRAMES} from './dj-codec.js';

// Soundcheck and private playback share the same bounded two-second transport.
// No block survives a change of slot, a new live boundary, loss or a stop.
export class Monitor {
  constructor(fetchAudio,onStatus=()=>{},onAudible=()=>{},context=null) {
    this.fetchAudio=fetchAudio;
    this.onStatus=onStatus;
    this.onAudible=onAudible;
    this.shared=context;
    this.gen=0; this.nodes=new Set();
    this.audible=false;
  }
  async start(slot){
    this.stop();
    const gen=this.gen;
    try {
      this.ctx=this.shared||new (window.AudioContext||window.webkitAudioContext)();
      if(this.ctx.state!=='running')await this.ctx.resume();
      if(gen!==this.gen)return;
      if(this.ctx.state!=='running')throw Error('Allow audio playback to monitor the DJ.');
      this.id=slot.id;this.floor=1;
      this.timer=setInterval(()=>this.check(),40);
      this.update(slot);
    } catch(e) {
      if(gen===this.gen)this.stop();
      throw e;
    }
  }
  now(){return Date.now()+(this.offset||0)}
  say(msg){
    if(this.status===msg)return;
    this.status=msg;
    this.onStatus(msg);
  }
  report(active){
    if(this.audible===active)return;
    this.audible=active;
    this.onAudible(active);
  }
  flush(){
    this.gen++;
    this.busy=false;
    this.next=null;
    this.first=null;
    this.startAt=this.until=0;
    for(const node of this.nodes){
      node.onended=null;
      try{node.stop()}catch{}
      node.disconnect();
    }
    this.nodes.clear();
    this.report(false);
  }
  stop(){
    clearInterval(this.timer);
    this.timer=null;this.slot=null;this.id=null;this.offset=0;this.status='';
    this.flush();
    const ctx=this.ctx;
    this.ctx=null;
    if(ctx&&!this.shared&&ctx.state!=='closed')ctx.close().catch(()=>{});
  }
  valid(){
    const s=this.slot,now=this.now();
    return this.ctx?.state==='running'&&s&&s.id===this.id&&s.state!=='cancelled'&&
      Number.isSafeInteger(s.seq)&&s.seq>0&&Number.isSafeInteger(s.first??1)&&(s.first??1)>0&&
      s.last>0&&now-s.last<8000&&s.end>now&&Date.now()-this.seen<5600;
  }
  update(s){
    if(!this.ctx||!this.id)return;
    if(!s||s.id!==this.id||s.state==='cancelled'){this.stop();return}
    if(Number.isFinite(s.now))this.offset=s.now-Date.now();
    this.slot={...s};this.seen=Date.now();
    if(!this.valid()){
      this.flush();this.say('Waiting for fresh DJ audio.');return;
    }
    const first=s.first??1;
    if(this.first!==first||this.next==null||this.next<s.seq-2||this.next>s.seq+2){
      this.flush();this.first=first;
      this.next=Math.max(first,s.seq-1,this.floor);
      this.say('Buffering DJ audio…');
    }
    this.check();
    void this.fill();
  }
  check(){
    if(!this.ctx)return;
    if(!this.valid()){
      if(this.first!==null)this.flush();
      this.say('Waiting for fresh DJ audio.');
      return;
    }
    if(!this.until)return;
    const time=this.ctx.currentTime;
    for(const node of this.nodes){
      if(time>=node.begins)this.floor=Math.max(this.floor,node.number+1);
    }
    if(time>=this.until){
      this.flush();
      this.say('Waiting for the next DJ block.');
      return;
    }
    if(time>=this.startAt&&!this.audible){
      this.report(true);
      this.say('Playing DJ audio.');
    }
  }
  async fill(){
    if(this.busy||!this.valid()||this.next==null)return;
    this.busy=true;
    const gen=this.gen;
    try{
      while(gen===this.gen&&this.valid()&&this.next<=this.slot.seq){
        const seq=this.next;
        const data=await this.fetchAudio(this.id,seq);
        if(this.gen!==gen)return;
        if(!this.valid()||seq<(this.slot.first??1))throw Error('Signal lost.');
        const channels=decode(data),ctx=this.ctx;
        const clip=ctx.createBuffer(2,FRAMES,RATE);
        clip.copyToChannel(channels[0],0);clip.copyToChannel(channels[1],1);
        const t=ctx.currentTime;
        if(this.until&&this.until<=t)throw Error('Buffer exhausted.');
        // At the first authorised block wait for its neighbour. When joining
        // a running feed, the previous and current blocks are already present.
        if(!this.until){
          this.startAt=t+(seq===this.slot.seq?2.15:.16);
          this.until=this.startAt;
        }
        const duration=Math.min(FRAMES/RATE,(this.slot.end-this.now())/1000-(this.until-t));
        if(duration<=0)break;
        const node=ctx.createBufferSource();
        node.buffer=clip;node.connect(ctx.destination);
        node.begins=this.until;node.number=seq;
        this.nodes.add(node);
        node.onended=()=>{
          node.disconnect();this.nodes.delete(node);
          if(this.gen===gen){this.floor=Math.max(this.floor,seq+1);this.check()}
        };
        node.start(this.until,0,duration);
        this.until+=duration;
        this.next=seq+1;
      }
    }catch{
      if(gen===this.gen){
        this.flush();
        this.say('DJ audio interrupted. Waiting for a fresh signal.');
      }
    }finally{
      if(gen===this.gen)this.busy=false;
    }
  }
}
