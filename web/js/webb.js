// Colour pictures from Webb's archive, cut out around the spot you picked, and the objects found in them.
import * as T from 'three';
import {vec,norm} from './sky.js';
const D=Math.PI/180,worker=new Worker('/js/worker.js');let job=0;const wait=new Map();
worker.onmessage=e=>{const m=e.data,w=wait.get(m.job);wait.delete(m.job);m.ok?w[0](m.r):w[1](Error(m.error))};
const run=(o,tr=[])=>new Promise((a,b)=>{o.job=++job;wait.set(o.job,[a,b]);worker.postMessage(o,tr)});
const wl=f=>{const m=/f(\d{3,4})/.exec(f);return m?+m[1]/100:0};
export const unTan=(W,x,y)=>{const u=x+1-W.x,v=y+1-W.y,X=(W.a*u+W.b*v)*D,Y=(W.c*u+W.d*v)*D,d0=W.dec*D,q=Math.cos(d0)-Y*Math.sin(d0);return vec(W.ra+Math.atan2(X,q)/D,Math.atan2(Math.sin(d0)+Y*Math.cos(d0),Math.hypot(X,q))/D)};
const vert=`varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const frag=`uniform sampler2D raw,cln;uniform float k,a;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec4 r=texture2D(raw,u),c=texture2D(cln,u);vec2 id=floor(u*vec2(textureSize(raw,0)));float n=h(id)*.75;float t=smoothstep(n,n+.25,k);
 vec3 fade=r.rgb*(1.-t)+c.rgb*t;float al=r.a*a;gl_FragColor=vec4(fade*al,al);}`;
const rad=n=>Math.round(n*100)/100;

export class Webb{
  constructor(sky){this.sky=sky;this.tiles=[];this.objs=[];this.run=0;this.state='empty';this.k={value:0};this.goal=0}
  clear(){this.run++;this.done=false;for(const t of this.tiles){this.sky.extra.remove(t.mesh);t.mesh.geometry.dispose();t.tex.forEach(x=>x.dispose());t.mesh.material.dispose()}this.tiles=[];this.objs=[];this.state='empty';this.k.value=this.goal=0;this.sky.clean=0;this.sky.extra.visible=false;worker.postMessage({do:'forget'})}
  static pick(list){const f=list.filter(x=>/^f\d{3}[wm]/.test(x)&&wl(x)>=.6&&wl(x)<=5&&!/n-|n$/.test(x)).filter(x=>/-clear|clear-|^f\d{3}[wm]$/.test(x)).sort((a,b)=>wl(a)-wl(b));const w=f.filter(x=>/^f\d{3}w/.test(x)),u=w.length>=2?w:f;if(!u.length)return null;
    const near=v=>u.reduce((a,b)=>Math.abs(Math.log(wl(b)/v))<Math.abs(Math.log(wl(a)/v))?b:a);let p=[near(1.15),near(2),near(4.44)];p=[...new Set(p)];if(p.length<3)for(const x of u)if(p.length<3&&!p.includes(x))p.push(x);return p.sort((a,b)=>wl(a)-wl(b))}
  async coverage(ra,dec){const r=await fetch(`/api/coverage?ra=${ra.toFixed(5)}&dec=${dec.toFixed(5)}`);if(!r.ok)throw Error('Webb\'s archive did not answer');const j=await r.json();return{filters:Webb.pick(j.filters||[]),all:j.filters||[],raw:j}}
  add(r,name){const mk=d=>{const t=new T.DataTexture(d,r.w,r.h,T.RGBAFormat);t.colorSpace=T.NoColorSpace;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t},tex=[mk(r.raw),mk(r.clean)];
    const n=8,N=n+1,c=unTan(r.wcs,r.w/2-.5,r.h/2-.5),pos=[],uv=[],ix=[];for(let j=0;j<N;j++)for(let i=0;i<N;i++){const v=unTan(r.wcs,i/n*r.w-.5,j/n*r.h-.5);pos.push(v[0]-c[0],v[1]-c[1],v[2]-c[2]);uv.push(i/n,j/n);const k=j*N+i;if(i<n&&j<n)ix.push(k,k+1,k+N,k+1,k+N+1,k+N)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
    const m=new T.Mesh(g,new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:{raw:{value:tex[0]},cln:{value:tex[1]},k:this.k,a:{value:0}},transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}));
    m.position.set(...c);m.frustumCulled=false;m.renderOrder=200;this.sky.extra.add(m);const t={id:name,mesh:m,tex,wcs:r.wcs,w:r.w,h:r.h,scale:Math.sqrt(Math.abs(r.wcs.a*r.wcs.d-r.wcs.b*r.wcs.c))*3600,born:performance.now(),c,clean:r.clean,raw:r.raw,objs:r.objs};this.tiles.push(t);
    for(const o of r.objs){if(o.edge&&this.tiles.length>1)continue;const v=vec(o.ra,o.dec);if(this.objs.some(q=>q.tile!==name&&Math.hypot(q.v[0]-v[0],q.v[1]-v[1],q.v[2]-v[2])<.5/3600*D*Math.max(1,o.a*t.scale)))continue;this.objs.push({...o,v,tile:name,scale:t.scale,facts:{}})}
    this.sky.extra.visible=true;return t}
  async load(ra,dec,on){ // on(message) reports progress
    this.clear();this.sky.hold('webb');const me=this.run;this.center={ra,dec};this.state='loading';on('Asking Webb\'s archive what it has here');let cov;
    try{cov=await this.coverage(ra,dec)}catch(e){if(me===this.run){this.state='failed';on(null)}return false}
    if(me!==this.run)return false;this.filters=cov.filters;this.cov=cov.raw;if(!cov.filters){this.state='none';on(null);return false}
    const half=15,step=(2*half-.6)/3600,cd=Math.cos(dec*D),spots=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];let opt={},got=0;
    for(const[i,j]of spots){if(me!==this.run)return false;on(got?`Getting Webb\'s colour picture, piece ${got+1} of 9`:'Getting Webb\'s colour picture');const r=ra+i*step/cd,d=dec+j*step;
      try{const u=`ra=${r.toFixed(6)}&dec=${d.toFixed(6)}&size=${half}&filters=${cov.filters.join(',')}`;let res;
        try{const f=await fetch('/api/cutout?'+u);if(!f.ok)throw Error((await f.json()).error);const buf=await f.arrayBuffer();if(me!==this.run)return false;res=await run({do:'fits',tile:`${i},${j}`,buf,opt},[buf])}
        catch(e){const f=await fetch('/api/cutoutpng?'+u);if(!f.ok)throw e;const im=await createImageBitmap(await f.blob()),c=new OffscreenCanvas(im.width,im.height),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);const q=x.getImageData(0,0,im.width,im.height).data,s=2*half/im.width/3600;
          res=await run({do:'rgba',tile:`${i},${j}`,rgba:q,w:im.width,h:im.height,wcs:{ra:r,dec:d,x:im.width/2+.5,y:im.height/2+.5,a:-s,b:0,c:0,d:s},opt},[q.buffer])}
        if(me!==this.run)return false;if(res){if(!got)opt={bal:res.bal,soft:res.soft};this.add(res,`${i},${j}`);got++;this.state='ready';this.onadd&&this.onadd()}}
      catch(e){console.warn('piece',i,j,e);if(i===0&&j===0&&!got)this.err=String(e.message||e)}}
    if(!got){this.state='failed';on(null);return false}this.state='ready';this.done=true;on(null);return true}
  async fromView(){ // no archive cutout: work from the picture on screen
    this.clear();this.sky.hold(this.sky.light);const me=this.run,s=this.sky,px=1100,b=s.grab(px),[ra,dec]=(await import('./sky.js')).radec(s.dir),k=2*Math.tan(s.fov*D/2)/px/D,ce=Math.cos(dec*D),e=[-Math.sin(ra*D),Math.cos(ra*D),0],n=[-Math.sin(dec*D)*Math.cos(ra*D),-Math.sin(dec*D)*Math.sin(ra*D),ce],dt=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
    const f=new Uint8ClampedArray(b.length);for(let y=0;y<px;y++)f.set(b.subarray(y*px*4,(y+1)*px*4),(px-1-y)*px*4);for(let i=3;i<f.length;i+=4)f[i]=255;
    const wcs={ra,dec,x:px/2+.5,y:px/2+.5,a:k*dt(s.X,e),b:k*dt(s.Y,e),c:k*dt(s.X,n),d:k*dt(s.Y,n)};this.center={ra,dec};
    const r=await run({do:'rgba',tile:'view',rgba:f,w:px,h:px,wcs,opt:{reject:false,high:5}},[f.buffer]);if(!r||me!==this.run)return false;this.add(r,'view');this.state='ready';this.onadd&&this.onadd();return true}
  setClean(on){this.goal=on?1:0}
  frame(dt,now){const g=this.goal,v=this.k.value;this.k.value=v<g?Math.min(g,v+dt/2.6):Math.max(g,v-dt/1.2);this.sky.clean=this.k.value;for(const t of this.tiles)t.mesh.material.uniforms.a.value=Math.min(1,(now-t.born)/900)*(this.over?this.k.value:1)}
  nearest(v,max){let b=null,bd=max;for(const o of this.objs){const d=Math.hypot(o.v[0]-v[0],o.v[1]-v[1],o.v[2]-v[2])/D*3600,r=d-o.a*o.scale*1.6;if(r<bd){bd=r;b=o}}return b}
  sheet(t){const w=this.goal?'clean':'raw';if(t.pic?.w===w)return t.pic.c;const q=document.createElement('canvas');q.width=t.w;q.height=t.h;const im=new ImageData(t.w,t.h),a=t[w];for(let y=0;y<t.h;y++)im.data.set(a.subarray(y*t.w*4,(y+1)*t.w*4),(t.h-1-y)*t.w*4);q.getContext('2d').putImageData(im,0,0);t.pic={w,c:q};return q}
  crop(o,W=600,H=480){const me=this.tiles.find(t=>t.id===o.tile);if(!me)return null;const R=Math.max(26,Math.min(me.h*.45,o.a*6.5)),k=H/2/R,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.fillStyle='#07090d';x.fillRect(0,0,W,H);x.imageSmoothingQuality='high';
    for(const t of[...this.tiles.filter(t=>t!==me),me]){const q=t.wcs,D0=q.dec*D,d=o.dec*D,a=(o.ra-q.ra)*D,z=Math.sin(D0)*Math.sin(d)+Math.cos(D0)*Math.cos(d)*Math.cos(a),X=Math.cos(d)*Math.sin(a)/z/D,Y=(Math.cos(D0)*Math.sin(d)-Math.sin(D0)*Math.cos(d)*Math.cos(a))/z/D,det=q.a*q.d-q.b*q.c,px=(q.d*X-q.b*Y)/det+q.x-1,py=(-q.c*X+q.a*Y)/det+q.y-1;if(px<-R*2||py<-R*2||px>t.w+R*2||py>t.h+R*2)continue;x.drawImage(this.sheet(t),W/2-px*k,H/2-(t.h-1-py)*k,t.w*k,t.h*k)}return c}
  particles(budget=420000){const n=this.objs.length||1,by=this.tiles.map(t=>this.objs.filter(o=>o.tile===t.id).length);return Promise.all(this.tiles.map((t,i)=>run({do:'particles',tile:t.id,budget:Math.round(budget*Math.max(.05,by[i]/n))}).then(r=>({t,r}))))}
  one(o,n){return run({do:'one',tile:o.tile,x:o.x,y:o.y,n})}
}
