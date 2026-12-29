// Shots: saved views that play back as one camera move, and a video made from them frame by frame.
import {byId} from './lights.js';
const lerp=(a,b,t)=>a+(b-a)*t,soft=t=>t*t*(3-2*t);
// ---- moving between two looks. A look is {a,b,how,x}: 'mix' shows b (x=1), 'cmp' puts a left of b, 'over' lays b over a.
const main=q=>q.how==='over'?q.a:q.b,one=l=>({a:null,b:l,how:'mix',x:1});
export function between(S,T,t){
  if(S.how==='mix'&&T.how==='mix')return S.b===T.b?T:t<=0?S:t>=1?T:{a:S.b,b:T.b,how:'mix',x:soft(t)};
  if(S.how===T.how&&S.a===T.a&&S.b===T.b)return{...T,x:lerp(S.x,T.x,soft(t))};
  if(S.how==='mix'&&T.how==='cmp'&&(S.b===T.a||S.b===T.b))return{...T,x:lerp(S.b===T.b?0:1,T.x,soft(t))};
  if(S.how==='mix'&&T.how==='over'&&S.b===T.a)return{...T,x:lerp(0,T.x,soft(t))};
  if(T.how==='mix'&&S.how!=='mix'&&(S.how==='cmp'?T.b===S.a||T.b===S.b:T.b===S.a))return between(T,S,1-t);
  const steps=[S];if(S.how!=='mix')steps.push(one(main(S)));if(T.how!=='mix')steps.push(one(main(T)));steps.push(T);
  const L=steps.filter((q,i)=>!i||JSON.stringify(q)!==JSON.stringify(steps[i-1])),n=L.length-1,k=Math.min(n-1,Math.floor(t*n));return between(L[k],L[k+1],t*n-k)}

export class Director{
  constructor(sky,api){this.sky=sky;this.api=api;this.shots=[];this.run=null;this.job=null}
  look(){const s=this.sky;return s.how==='mix'?(s.mix<1&&s.hand?{a:s.other,b:s.light,how:'mix',x:s.mix}:one(s.light)):{a:s.other,b:s.light,how:s.how,x:s.how==='cmp'?s.wipe:s.over_}}
  apply(q){this.sky.pose(q.a,q.b,q.how,q.x)}
  thumb(){const c=document.createElement('canvas'),g=this.sky.r.domElement;c.width=300;c.height=168;const k=Math.max(300/g.width,168/g.height);c.getContext('2d').drawImage(g,(300-g.width*k)/2,(168-g.height*k)/2,g.width*k,g.height*k);return c.toDataURL('image/jpeg',.82)}
  add(name){const s=this.sky;this.shots.push({id:Date.now()+Math.random(),name,dir:s.dir.slice(),fov:s.fov,look:this.look(),go:this.shots.length?6:0,stay:3,pic:this.thumb()})}
  length(){return this.shots.reduce((t,q,i)=>t+(i?q.go:0)+q.stay,0)}
  jump(q){this.sky.stopFly();this.sky.dir=q.dir.slice();this.sky.fov=q.fov;this.sky.natural=true;this.sky.nat=1;this.apply(q.look);this.ready(q)}
  ready(q){const s=this.sky,h=s.h*s.dpr;for(const id of[q.look.a,q.look.b])if(id)for(const S of[s.sets[id],byId[id].scope?s.sets[byId[id].under]:null])if(S)for(const l of S.layers){const o=l.order(q.fov,h);if(q.fov<l.fade[0])l.prefetch(q.dir,Math.max(l.min,o-2),o)}}
  play(i=0){if(!this.shots.length)return;this.jump(this.shots[i]);this.run={i,t:0,moving:false,play:true};this.shots.slice(i,i+2).forEach(q=>this.ready(q))}
  stop(){if(!this.run)return;this.run=null;this.sky.stopFly();this.api.changed()}
  tick(dt){const R=this.run;if(!R||!R.play||R.moving)return;const q=this.shots[R.i];if(!q)return this.stop();R.t+=dt;if(R.t<q.stay)return;const n=this.shots[R.i+1];if(!n)return this.stop();
    R.moving=true;R.i++;R.t=0;const from=this.look();if(this.shots[R.i+1])this.ready(this.shots[R.i+1]);
    this.sky.flyTo(n.dir,n.fov,Math.max(.05,n.go),{main:1,free:!!this.job,each:(e,s)=>this.apply(between(from,n.look,s)),done:()=>{this.apply(n.look);if(this.run===R)R.moving=false;this.api.changed()}});this.api.changed()}
  // ---- the video. Every frame waits until its pictures have arrived, so nothing pops in or stutters.
  async save(shape,step,say){const s=this.sky,VE=self.VideoEncoder;if(!VE)throw Error('This browser cannot make videos. Use Chrome.');
    const fps=this.fps||60,[W,H]=shape==='tall'?[1080,1920]:shape==='wide'?[1920,1080]:[Math.round(1080*s.w/s.h/2)*2,1080];let codec=null,mux='avc';
    for(const[c,m]of[['avc1.640033','avc'],['avc1.64002a','avc'],['avc1.4d002a','avc'],['vp09.00.41.08','vp9'],['av01.0.09M.08','av1']])if((await VE.isConfigSupported({codec:c,width:W,height:H,bitrate:32e6,framerate:fps}).catch(()=>({}))).supported){codec=c;mux=m;break}
    if(!codec)throw Error('This browser cannot make videos. Use Chrome.');
    const {Muxer,ArrayBufferTarget}=await import('/lib/mp4-muxer.js'),out=new ArrayBufferTarget(),M=new Muxer({target:out,video:{codec:mux,width:W,height:H,frameRate:fps},fastStart:'in-memory'});let bad=null;
    const enc=new VE({output:(c,m)=>M.addVideoChunk(c,m),error:e=>bad=e});enc.configure({codec,width:W,height:H,bitrate:32e6,framerate:fps,latencyMode:'quality'});
    const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d',{alpha:false}),was=[s.w,s.h,s.dpr];s.size(was[0],was[1],H/was[1]);
    const me=this.job={stop:false},total=Math.ceil(this.length()*fps);let ms=performance.now(),slow=0;this.play(0);
    try{for(let f=0;f<=total&&this.run&&!me.stop&&!bad;f++){s.vnow=ms;step(ms,1/fps);const t0=performance.now();while(!me.stop&&(s.pending>0||s.short())&&performance.now()-t0<(slow>4?1500:12000)){await new Promise(r=>setTimeout(r,40));step(ms,0)}if(performance.now()-t0>11000)slow++;
        x.drawImage(s.r.domElement,0,0,W,H);x.drawImage(s.over,0,0,W,H);const v=new VideoFrame(cv,{timestamp:Math.round(f*1e6/fps),duration:Math.round(1e6/fps)});enc.encode(v,{keyFrame:f%(fps*2)===0});v.close();ms+=1000/fps;
        if(enc.encodeQueueSize>8)await new Promise(r=>{const w=()=>enc.encodeQueueSize>4?setTimeout(w,8):r();w()});if(f%6===0){say(f/total,(total-f)/fps);await new Promise(r=>setTimeout(r,0))}}
      if(bad)throw bad;if(me.stop)return null;await enc.flush();M.finalize();return new Blob([out.buffer],{type:'video/mp4'})}
    finally{try{enc.close()}catch{}s.vnow=undefined;this.run=null;this.job=null;s.stopFly();s.size(...was)}}
}
