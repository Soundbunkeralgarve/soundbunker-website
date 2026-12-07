class SBPCM extends AudioWorkletProcessor{
 constructor(options){super();this.channels=options.processorOptions?.channels===1?1:2;this.frames=512;this.buffer=new Float32Array(this.frames*this.channels);this.at=0;}
 process(inputs,outputs){const input=inputs[0],output=outputs[0];if(!input?.length)return true;let sum=0;for(let i=0;i<input[0].length;i++){for(let c=0;c<this.channels;c++){const value=input[c]?.[i]??input[0][i];this.buffer[this.at*this.channels+c]=value;sum+=value*value;if(output[c])output[c][i]=value;}this.at++;if(this.at===this.frames){const samples=this.buffer;this.port.postMessage({samples,rms:Math.sqrt(sum/(input[0].length*this.channels))},[samples.buffer]);this.buffer=new Float32Array(this.frames*this.channels);this.at=0;}}return true;}
}
registerProcessor('sb-pcm',SBPCM);
