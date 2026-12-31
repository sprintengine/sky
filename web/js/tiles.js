// Draws survey pictures on the inside of the sky. Vertices are stored relative to each tile's centre,
// and the camera sits at the origin, so the picture stays steady down to hundredths of an arcsecond.
import * as T from 'three';
import * as H from './healpix.js';import {tileURL,WEB} from './net.js';
const cell=58.6323*Math.PI/180;
let busy=0;const queue=[];
const pump=()=>{while(busy<(WEB?12:6)&&queue.length){queue.sort((a,b)=>b.pri-a.pri);const q=queue.shift();if(q.t.want<q.set.frame-3&&!q.t.pin&&q.set.group.visible||q.t.want<q.set.frame-90&&!q.t.pin){q.t.state='new';continue}busy++;
  fetch(tileURL(q.set.key,q.t.o,q.t.p)).then(r=>{if(r.status===404)return null;if(!r.ok)throw 0;return r.blob()}).then(b=>b&&createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none',imageOrientation:'none'}))
   .then(im=>{if(!im){q.t.state='none';return}q.set.ready(q.t,im)}).catch(()=>{q.t.state='fail';q.t.again=performance.now()+4000+Math.random()*3000;Tiles.failed++}).finally(()=>{busy--;pump()})}};

const vert=`varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const frag=`uniform sampler2D map;uniform float a;uniform float alpha,gain,gam,mode,blk;uniform vec3 c1,c2,c3;varying vec2 u;
void main(){vec4 t=texture2D(map,u);vec3 c=max(t.rgb-blk,0.)/(1.-blk);
 if(mode>.5&&mode<1.5){float l=pow(clamp(max(c.r,max(c.g,c.b))*gain,0.,1.),gam);c=l<.5?mix(c1,c2,l*2.):mix(c2,c3,l*2.-1.);}
 else c=pow(clamp(c*gain,0.,1.),vec3(gam));
 float k=t.a*a*alpha;gl_FragColor=vec4(c*k,k);}`;

export class Tiles{
  static failed=0;
  constructor(key,o={}){Object.assign(this,{key,max:9,min:3,px:512,fade:[40,24],alpha:1,gain:1,gam:1,mode:0,blk:0,tint:[[0,0,0],[.5,.5,.5],[1,1,1]],rank:0},o);
    this.group=new T.Group();this.map=new Map();this.frame=0;this.live=0;
    this.shared={alpha:{value:0},gain:{value:this.gain},gam:{value:this.gam},blk:{value:this.blk},mode:{value:this.mode},c1:{value:new T.Vector3(...this.tint[0])},c2:{value:new T.Vector3(...this.tint[1])},c3:{value:new T.Vector3(...this.tint[2])}}}
  get(o,p){const k=o*1e10+p;let t=this.map.get(k);if(!t){const s=H.split(o,p),c=H.vec(s.f,(s.x+.5)/s.n,(s.y+.5)/s.n);let r=0;for(const[a,b]of[[0,0],[1,0],[0,1],[1,1]]){const v=H.vec(s.f,(s.x+a)/s.n,(s.y+b)/s.n);r=Math.max(r,Math.hypot(v[0]-c[0],v[1]-c[1],v[2]-c[2]))}
      t={o,p,s,c,r:2*Math.asin(Math.min(1,r/2))*1.02,state:this.skip&&o>4&&this.skip.some(([a,d,r])=>{const D=Math.PI/180;return Math.hypot(c[0]-Math.cos(d*D)*Math.cos(a*D),c[1]-Math.cos(d*D)*Math.sin(a*D),c[2]-Math.sin(d*D))<r*D})?'none':'new',want:0,k};this.map.set(k,t)}return t}
  ready(t,im){const tx=new T.Texture(im);tx.colorSpace=T.NoColorSpace;tx.flipY=false;tx.generateMipmaps=true;tx.minFilter=T.LinearMipmapLinearFilter;tx.magFilter=T.LinearFilter;tx.anisotropy=4;tx.needsUpdate=true;
    const n=t.o<5?12:t.o<8?6:3,N=n+1,pos=new Float32Array(N*N*3),uv=new Float32Array(N*N*2),ix=[];
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i/n,y=j/n,v=H.vec(t.s.f,(t.s.x+x)/t.s.n,(t.s.y+y)/t.s.n),k=j*N+i;pos.set([v[0]-t.c[0],v[1]-t.c[1],v[2]-t.c[2]],k*3);uv.set([y,x],k*2);if(i<n&&j<n)ix.push(k,k+1,k+N,k+1,k+N+1,k+N)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(ix);
    const m=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:{...this.shared,map:{value:tx},a:{value:0}},transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor});
    t.mesh=new T.Mesh(g,m);t.mesh.position.set(...t.c);t.mesh.frustumCulled=false;t.mesh.renderOrder=this.rank*20+t.o;t.mesh.visible=false;this.group.add(t.mesh);t.state='ok';t.born=performance.now()}
  drop(t){if(t.mesh){this.group.remove(t.mesh);t.mesh.geometry.dispose();const x=t.mesh.material.uniforms.map.value;x.image.close?.();x.dispose();t.mesh.material.dispose()}this.map.delete(t.k)}
  prefetch(v,lo,hi,ring=1){ // fetch the tiles along a zoom before it starts
    for(const t of this.map.values())t.pin=false;for(let o=lo;o<=Math.min(hi,this.max);o++){const n=2**o,s=1.1/n,e=[-v[1],v[0],0],l=Math.hypot(e[0],e[1])||1,E=e.map(x=>x/l),N=[v[1]*E[2]-v[2]*E[1],v[2]*E[0]-v[0]*E[2],v[0]*E[1]-v[1]*E[0]],R=o>5?ring:0,seen=new Set();for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){const p=H.pix(o,v.map((x,k)=>x+E[k]*i*s+N[k]*j*s));if(seen.has(p))continue;seen.add(p);const t=this.get(o,p);t.pin=true;if(t.state==='new'){t.state='wait';queue.push({set:this,t,pri:6-o*.3-Math.hypot(i,j)*1.2})}}}pump()}
  order(fov,h){return Math.max(this.min,Math.min(this.max,Math.ceil(Math.log2(cell/(fov*Math.PI/180/h*1.35*this.px)))))}
  lag(dir,fov,h){ // how many steps too coarse the picture in the middle still is; 0 = sharp, or nothing exists here
    const o=this.order(fov,h);let gone=false;for(let k=o;k>=this.min;k--){const t=this.map.get(k*1e10+H.pix(k,dir));if(!t)continue;if(t.state==='none'){gone=true;continue}if(t.state==='ok')return gone?0:o-k}return gone?0:o-this.min+1}
  update(dir,fov,asp,h,now,on=1){ // fov = vertical, degrees
    this.frame++;const f=this.fade,k=Math.max(0,Math.min(1,Math.log(f[0]/fov)/Math.log(f[0]/f[1]))),q=this.out?Math.max(0,Math.min(1,(fov-this.out[1])/(this.out[0]-this.out[1]))):1,al=k*k*(3-2*k)*q*q*(3-2*q)*this.alpha*on;this.shared.alpha.value=al;this.group.visible=al>.002;this.live=0;this.pending=0;
    const step=Math.max(0,Math.min(100,now-(this.at??now)));this.at=now;if(!this.group.visible)return;
    const px=fov*Math.PI/180/h,want=Math.max(this.min,Math.min(this.max,Math.ceil(Math.log2(cell/(px*1.35*this.px))))),half=Math.atan(Math.tan(fov*Math.PI/360)*Math.hypot(1,asp));
    const show=new Set(),see=t=>Math.acos(Math.max(-1,Math.min(1,t.c[0]*dir[0]+t.c[1]*dir[1]+t.c[2]*dir[2])))<half+t.r||t.r<1e-4&&Math.hypot(t.c[0]-dir[0],t.c[1]-dir[1],t.c[2]-dir[2])<half+t.r;
    const ask=t=>{t.want=this.frame;if(t.state==='new'||t.state==='fail'&&performance.now()>t.again){t.state='wait';const d=Math.hypot(t.c[0]-dir[0],t.c[1]-dir[1],t.c[2]-dir[2]);queue.push({set:this,t,pri:-t.o*.4-d/half})}if(t.state==='wait')this.pending++};
    const walk=(o,p)=>{const t=this.get(o,p);if(!see(t))return;if(t.state==='none')return;
      if(t.state==='ok')show.add(t);
      if(o>=(this.ask||0)&&(o===want||((want-o)%2===0)||o===this.min))ask(t);t.want=this.frame;
      if(o<want){for(let i=0;i<4;i++)walk(o+1,p*4+i)}};
    const n=12*4**this.min;for(let p=0;p<n;p++)walk(this.min,p);
    for(const t of this.map.values())if(t.mesh){const v=show.has(t);t.mesh.visible=v;if(v){this.live++;t.a=Math.min(1,(t.a||0)+step/350);t.mesh.material.uniforms.a.value=t.a}}
    pump();
    if(this.map.size>900){const old=[...this.map.values()].filter(t=>t.want<this.frame-60&&t.state!=='wait'&&!t.pin).sort((a,b)=>a.want-b.want);for(const t of old.slice(0,this.map.size-700))this.drop(t)}
    else{const g=[...this.map.values()].filter(t=>t.mesh);if(g.length>220)for(const t of g.filter(t=>t.want<this.frame-30&&!t.pin).sort((a,b)=>a.want-b.want).slice(0,g.length-180))this.drop(t)}}
}
