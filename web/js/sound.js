// Voice and music: recording, playing along with the shots, and the finished mix for the video.
const RATE=48000,FADE=3;let ctx=null;const audio=()=>{ctx??=new AudioContext({sampleRate:RATE});if(ctx.state==='suspended')ctx.resume();return ctx};
const cache=new Map();
export const load=url=>{let p=cache.get(url);if(!p){p=fetch(url).then(r=>{if(!r.ok)throw Error('A sound file is missing');return r.arrayBuffer()}).then(b=>new OfflineAudioContext(1,1,RATE).decodeAudioData(b));p.catch(()=>cache.delete(url));cache.set(url,p)}return p};
export const decode=b=>new OfflineAudioContext(1,1,RATE).decodeAudioData(b);
export function mono(buf){const n=buf.length,o=new Float32Array(n);for(let c=0;c<buf.numberOfChannels;c++){const d=buf.getChannelData(c);for(let i=0;i<n;i++)o[i]+=d[i]/buf.numberOfChannels}return o}
export function wav(f){const n=f.length,b=new ArrayBuffer(44+n*2),v=new DataView(b),t=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));t(0,'RIFF');v.setUint32(4,36+n*2,true);t(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,RATE,true);v.setUint32(28,RATE*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);t(36,'data');v.setUint32(40,n*2,true);for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.max(-1,Math.min(1,f[i]))*32767,true);return b}
// how loud the talking is, ignoring the pauses, so every shot ends up at the same level
export function level(f){const L=[],k=2400;for(let i=0;i+k<=f.length;i+=k){let s=0;for(let j=i;j<i+k;j++)s+=f[j]*f[j];L.push(s/k)}if(!L.length)return 1;const top=Math.max(...L),on=L.filter(x=>x>top*.02),r=Math.sqrt(on.reduce((a,b)=>a+b,0)/on.length);return r>1e-5?Math.max(.2,Math.min(10,.11/r)):1}
export function peaks(f,n=120){const o=[];for(let i=0;i<n;i++){let m=0;for(let j=Math.floor(i*f.length/n),e=Math.floor((i+1)*f.length/n);j<e;j+=4)m=Math.max(m,Math.abs(f[j]));o.push(+m.toFixed(3))}return o}

export const mic={stream:null,chunks:[],loud:0,on:false,
  async open(){const a=audio();try{this.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:true,autoGainControl:false,channelCount:1}})}catch(e){throw Error(e.name==='NotAllowedError'?'The browser blocked the microphone. Allow it next to the address bar.':'No microphone found')}
    if(!this.ready){await a.audioWorklet.addModule('/js/mic.js');this.ready=true}this.src=a.createMediaStreamSource(this.stream);this.node=new AudioWorkletNode(a,'mic');this.mute=a.createGain();this.mute.gain.value=0;this.src.connect(this.node).connect(this.mute).connect(a.destination);
    this.node.port.onmessage=e=>{let m=0;for(const x of e.data)m=Math.max(m,Math.abs(x));this.loud=Math.max(m,this.loud*.82);if(this.on)this.chunks.push(e.data)}},
  begin(){this.chunks=[];this.on=true},
  cut(){const n=this.chunks.reduce((a,c)=>a+c.length,0),f=new Float32Array(n);let o=0;for(const c of this.chunks){f.set(c,o);o+=c.length}this.chunks=[];return f},
  close(){this.on=false;this.stream?.getTracks().forEach(t=>t.stop());this.src?.disconnect();this.node?.disconnect();this.mute?.disconnect();this.stream=null}};

const bus=(a,out)=>{const c=a.createDynamicsCompressor();c.threshold.value=-9;c.knee.value=6;c.ratio.value=8;c.attack.value=.004;c.release.value=.16;c.connect(out);return c};
export const url=(p,f)=>`/sound/${p.id}/${f}`;
const DUCK=.36,base=m=>.9*m.level*m.level;
// One music clip: where it sits (at, len), where in the tune it begins (off). Longer than the tune, it repeats with a crossfade.
function clip(a,out,buf,m,t0,T0,T1){const from=Math.max(T0,m.at),to=Math.min(T1,m.at+m.len);if(to-from<.05)return[];const g=a.createGain(),p=g.gain,B=base(m),X=t=>t0+t-T0,fi=Math.max(.02,m.fadeIn),end=Math.min(m.at+m.len,T1),fo=Math.max(.02,Math.min(m.fadeOut,m.len/2));
  const amp=t=>B*Math.max(0,Math.min(1,(t-m.at)/fi,(m.at+m.len-t)/fo));p.setValueAtTime(amp(from),X(from));if(from<m.at+fi)p.linearRampToValueAtTime(amp(Math.min(to,m.at+fi)),X(Math.min(to,m.at+fi)));const f0=Math.max(from,m.at+m.len-fo);if(f0<to){p.setValueAtTime(amp(f0),X(f0));p.linearRampToValueAtTime(amp(to),X(to))}g.connect(out);
  const L=[],step=Math.max(2,buf.duration-(buf.duration>FADE*3?FADE:0)),x=step<buf.duration;for(let k=0;;k++){const s0=m.at-m.off+k*step,s1=s0+buf.duration;if(s0>=to)break;if(s1<=from)continue;const s=a.createBufferSource(),h=a.createGain(),b=Math.max(from,s0);s.buffer=buf;h.gain.setValueAtTime(k&&x&&b<s0+FADE?(b-s0)/FADE:1,X(b));if(k&&x&&b<s0+FADE)h.gain.linearRampToValueAtTime(1,X(s0+FADE));if(x&&s1-FADE<to){const q=Math.max(b,s1-FADE);h.gain.setValueAtTime((s1-q)/FADE,X(q));h.gain.linearRampToValueAtTime(0,X(s1))}
    s.connect(h).connect(g);s.start(X(b),b-s0);s.stop(X(to)+.02);L.push(s)}return L}
// Everything you hear between T0 and T1. Used for playing along and for the saved video, so both sound the same.
async function sounds(project,starts){const V=[],M=[];await Promise.all([...starts.map(async({i,t})=>{const v=project.shots[i]?.voice;if(v)V.push({b:await load(url(project,v.file)),g:v.gain||1,t})}),...(project.music||[]).map(async m=>M.push({b:await load(url(project,m.file)),m}))]);V.sort((x,y)=>x.t-y.t);return{V,M}}
function plan(a,dest,{V,M},t0,T0,T1){const S=[],X=t=>t0+t-T0,talk=bus(a,dest),duck=a.createGain(),p=duck.gain;duck.connect(dest);
  for(const v of V){const e=v.t+v.b.duration;if(e<=T0||v.t>=T1)continue;const s=a.createBufferSource(),g=a.createGain(),b=Math.max(T0,v.t);s.buffer=v.b;g.gain.setValueAtTime(0,X(b));g.gain.linearRampToValueAtTime(v.g,X(b)+.02);g.gain.setValueAtTime(v.g,Math.max(X(b)+.03,X(e)-.05));g.gain.linearRampToValueAtTime(0,Math.max(X(b)+.04,X(e)));s.connect(g).connect(talk);s.start(X(b),b-v.t);S.push(s)}
  const inside=V.some(v=>v.t<=T0&&v.t+v.b.duration>T0);p.setValueAtTime(inside?DUCK:1,t0);
  V.forEach((v,k)=>{const e=v.t+v.b.duration,n=V[k+1];if(v.t>T0&&v.t<T1)p.setTargetAtTime(DUCK,Math.max(t0,X(v.t-.15)),.12);if(e>T0&&e<T1&&!(n&&n.t-e<1.2))p.setTargetAtTime(1,X(e),.45)});
  for(const{b,m}of M)S.push(...clip(a,m.duck===false?dest:duck,b,m,t0,T0,T1));return S}
export const live={src:[],out:null,n:0,from:0,t0:0,
  at(){return this.out?this.from+Math.max(0,audio().currentTime-this.t0):null},
  async start(project,starts,T0,T1){this.stop();const n=this.n,a=audio();this.busy=true;let q;try{q=await sounds(project,starts)}catch(e){console.warn(e);this.busy=false;return}if(this.n!==n)return;this.busy=false;this.out=a.createGain();this.out.connect(a.destination);this.from=T0;this.t0=a.currentTime+.03;this.src=plan(a,this.out,q,this.t0,T0,T1)},
  wait(on){if(!ctx||!this.out)return;if(on&&ctx.state==='running')ctx.suspend();else if(!on&&ctx.state==='suspended')ctx.resume()},
  stop(){this.n++;this.busy=false;const o=this.out,S=this.src;this.out=null;this.src=[];if(ctx?.state==='suspended')ctx.resume();if(o){o.gain.setTargetAtTime(0,audio().currentTime,.03);setTimeout(()=>{for(const s of S)try{s.stop()}catch{}o.disconnect()},200)}}};
export async function mix(project,starts,T){const q=await sounds(project,starts);if(!q.V.length&&!q.M.length)return null;const a=new OfflineAudioContext(2,Math.ceil(T*RATE),RATE),end=a.createGain();end.connect(a.destination);
  if(q.M.some(({m})=>m.at+m.len>T-.05)&&T>3){end.gain.setValueAtTime(1,T-1.8);end.gain.linearRampToValueAtTime(0,T)}plan(a,end,q,0,0,T);return a.startRendering()}
export async function encode(buf){const AE=self.AudioEncoder;if(!AE)return null;let cfg=null,name='';for(const[c,n]of[['mp4a.40.2','aac'],['opus','opus']]){const k={codec:c,sampleRate:RATE,numberOfChannels:2,bitrate:192000};if((await AE.isConfigSupported(k).catch(()=>({}))).supported){cfg=k;name=n;break}}if(!cfg)return null;
  const out=[];let bad=null;const e=new AE({output:(c,m)=>out.push([c,m]),error:x=>bad=x});e.configure(cfg);const N=4800,L=buf.getChannelData(0),R=buf.getChannelData(1);
  for(let i=0;i<buf.length&&!bad;i+=N){const n=Math.min(N,buf.length-i),d=new Float32Array(n*2);d.set(L.subarray(i,i+n),0);d.set(R.subarray(i,i+n),n);const a=new AudioData({format:'f32-planar',sampleRate:RATE,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(i/RATE*1e6),data:d});e.encode(a);a.close();if(e.encodeQueueSize>40)await new Promise(r=>setTimeout(r,5))}
  await e.flush();e.close();if(bad)throw bad;return{codec:name,chunks:out}}
