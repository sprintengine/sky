// Where JWST has pictures: dots from far away, the true outline of every patch close up.
import * as H from './healpix.js';
const D=Math.PI/180,COL='#ff7d3c',ss=(x,a,b)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
export const cover={ready:false,on:false,share:0,spots:[],order:13,
  async load(j){if(!j){const r=await fetch('/api/cover');if(!r.ok)throw 0;j=await r.json()}const o=this.order=j.order,n=2**o,sh=o-7,big=4**(14-o),S=this.cells=new Set(),key=(f,x,y)=>(f*n+x)*n+y,G=new Map();
    this.key=key;const L=j.cells.map(p=>H.split(o,p));for(const c of L)S.add(key(c.f,c.x,c.y));this.share=L.length/(12*4**o);
    const cor=(f,x,y)=>H.vec(f,x/n,y/n),has=(f,x,y)=>x>=0&&y>=0&&x<n&&y<n&&S.has(key(f,x,y));
    for(const{f,x,y}of L){const k=f+':'+(x>>sh)+':'+(y>>sh);let g=G.get(k);if(!g)G.set(k,g={v:[0,0,0],n:0,e:[],c:[]});g.c.push([f,x,y]);const m=H.vec(f,(x+.5)/n,(y+.5)/n);for(let i=0;i<3;i++)g.v[i]+=m[i];g.n+=big;
      if(!has(f,x-1,y))g.e.push([cor(f,x,y),cor(f,x,y+1)]);if(!has(f,x+1,y))g.e.push([cor(f,x+1,y),cor(f,x+1,y+1)]);if(!has(f,x,y-1))g.e.push([cor(f,x,y),cor(f,x+1,y)]);if(!has(f,x,y+1))g.e.push([cor(f,x,y+1),cor(f,x+1,y+1)])}
    this.spots=[...G.values()];for(const g of this.spots){const l=Math.hypot(...g.v);g.v=g.v.map(c=>c/l)}this.ready=true},
  has(v){if(!this.ready)return false;const q=H.fromVec(v),n=2**this.order,c=a=>Math.min(n-1,Math.max(0,Math.floor(a*n)));return this.cells.has(this.key(q.f,c(q.x),c(q.y)))},
  // the photographed cell closest to the middle of a patch, so an arrival always lands on a picture
  heart(g){const n=2**this.order;let b=null,bd=9;for(const[f,x,y]of g.c){const v=H.vec(f,(x+.5)/n,(y+.5)/n),d=Math.hypot(v[0]-g.v[0],v[1]-g.v[1],v[2]-g.v[2]);if(d<bd){bd=d;b=v}}return b},
  pick(sky,x,y,r=12){let b=null;for(const g of this.spots){const s=sky.project(g.v);if(!s||sky.blocked(g.v))continue;const d=Math.hypot(s[0]-x,s[1]-y);if(d<r){r=d;b=g}}return b},
  draw(sky,c){if(!this.on||!this.ready)return;const f=sky.fov,dots=ss(f,2.5,7),lines=1-ss(f,7,14),W=sky.w,V=sky.h;c.save();
    if(lines>.01){const lim=Math.cos((f*Math.max(1,W/V)*.75+.8)*D);c.strokeStyle=COL;c.lineWidth=1.4;c.globalAlpha=lines*(1-.65*(1-ss(f,.04,.3)));c.beginPath();for(const g of this.spots){if(g.v[0]*sky.dir[0]+g.v[1]*sky.dir[1]+g.v[2]*sky.dir[2]<lim)continue;for(const[a,b]of g.e){const p=sky.project(a),q=sky.project(b);if(p&&q){c.moveTo(p[0],p[1]);c.lineTo(q[0],q[1])}}}c.stroke()}
    if(dots>.01){c.fillStyle=COL;c.globalAlpha=dots;c.beginPath();for(const g of this.spots){const s=sky.project(g.v);if(!s||s[0]<-4||s[1]<-4||s[0]>W+4||s[1]>V+4||sky.blocked(g.v))continue;const r=1.9+Math.min(2.2,Math.sqrt(g.n)*.022);c.moveTo(s[0]+r,s[1]);c.arc(s[0],s[1],r,0,7)}c.fill()}
    c.restore()}};
