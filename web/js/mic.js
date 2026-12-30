// Collects the microphone's samples, a small block at a time.
class Mic extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(2048);this.n=0}
  process(i){const c=i[0]?.[0];if(c)for(let k=0;k<c.length;k++){this.b[this.n++]=c[k];if(this.n===2048){this.port.postMessage(this.b);this.b=new Float32Array(2048);this.n=0}}return true}}
registerProcessor('mic',Mic);
