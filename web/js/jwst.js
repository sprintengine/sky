// Every place the James Webb Space Telescope has photographed: what it was pointed at, when, and with which camera.
import {vec} from './sky.js';import * as H from './healpix.js';import {picURL,WEB} from './net.js';
const D=Math.PI/180;
const FIELD=[[/COSMOS|C3D/,'COSMOS deep field'],[/GOODS-?_?N|HDFN|HDF-N/,'GOODS North deep field'],[/GOODS-?_?S|HUDF|JADES|CDFS/,'GOODS South deep field'],[/(^|[^A-Z])UDS/,'UDS deep field'],[/(^|[^A-Z])EGS|CEERS/,'Extended Groth Strip deep field']];
const small=new Set(['of','the','and','in']);
export function title(name,kind){let n=(name||'').replace(/[_]+/g,' ').trim(),m;const U=n.toUpperCase();
  if(!n||/^(INDEF|UNKNOWN|PARALLEL|PURE|BLANK|BACKGROUND|SKY|OFFSET|POINTING|FIELD|TILE|NONE)\b/.test(U))return'';
  for(const[r,t]of FIELD)if(r.test(U))return t;
  if(kind==='Calibration')return'Telescope test shot';
  if(m=U.match(/^(NGC|IC|HH|ARP|UGC|ABELL|HD|SN|VV)[- ]?0*(\d{1,6}[A-Z]{0,4})\b/))return`${m[1]==='ABELL'?'Abell':m[1]==='ARP'?'Arp':m[1]} ${m[1]==='SN'?m[2].slice(0,4)+(m[2].length>5?m[2].slice(4).toLowerCase():m[2].slice(4)):m[2]}`;
  if((m=U.match(/^M(?:ESSIER)?[- ]?0*(\d{1,3})\b/))&&+m[1]<=110)return`Messier ${m[1]}`;
  if(!/\d/.test(n)){const w=n.split(/[- ]+/).filter(Boolean);if(w.length>1||n.length>4)return w.map((x,i)=>i&&small.has(x.toLowerCase())?x.toLowerCase():x[0].toUpperCase()+x.slice(1).toLowerCase()).join(' ')}
  return n}
const KIND={Star:'Stars',ISM:'Gas and dust',Galaxy:'Galaxies'};
export const what=(p,con)=>{const one=p.kind==='Galaxy'&&/^(NGC|IC|Messier|Arp|UGC)/.test(p.title),k=one?'Galaxy':KIND[p.kind]||'';return k?(con?`${k} in ${con}`:k):con?`In ${con}`:''};
export const day=m=>new Date((m-40587)*864e5).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
export const camera=c=>[c&1&&'NIRCam, infrared',c&2&&'MIRI, warm infrared',c&4&&'NIRISS, infrared'].filter(Boolean)[0]||'';
export const visits=p=>p.n>1?`First of ${p.n} days`:'';
export const make=([name,kind,ra,dec,first,last,n,cam])=>({name,kind,ra,dec,first,last,n,cam,title:title(name,kind),v:vec(ra,dec)});
export const jwst={places:[],ready:false,total:0,
  async load(on){for(let i=0;i<200;i++){let j=null;try{const r=await fetch('/api/jwst');j=r.ok?await r.json():null}catch{}
    if(j?.places.length&&(j.ready||j.places.length>this.places.length+300||!this.places.length)){this.places=j.places.map(make);this.total=this.places.length;this.ready=j.ready;on()}if(j?.ready||j?.error)return;await new Promise(r=>setTimeout(r,3500))}},
  near(v,deg){let b=null,bd=2*Math.sin(deg*D/2);for(const p of this.places){const d=Math.hypot(p.v[0]-v[0],p.v[1]-v[1],p.v[2]-v[2]);if(d<bd){bd=d;b=p}}return b},
  async when(ra,dec){const r=await fetch(`/api/when?ra=${ra.toFixed(5)}&dec=${dec.toFixed(5)}`);return r.ok?make(await r.json()):null}};
// a small north-up picture of one spot, drawn from the telescope's own sky tiles
const pics=new Map();const pic=u=>{let p=pics.get(u);if(!p){p=new Promise(ok=>{const i=new Image();if(WEB)i.crossOrigin='anonymous';i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=u});pics.set(u,p);if(pics.size>200)pics.delete(pics.keys().next().value)}return p};
export async function preview(cv,ra,dec,fov,keys,min=.12){const w=cv.width,h=cv.height,c=cv.getContext('2d'),o=Math.max(8,Math.min(11,Math.ceil(Math.log2(58.6/fov*w/512/1.3)))),n=2**o,q=ra*D,e=dec*D,Z=vec(ra,dec),E=[-Math.sin(q),Math.cos(q),0],N=[-Math.sin(e)*Math.cos(q),-Math.sin(e)*Math.sin(q),Math.cos(e)],k=w/(fov*D),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const xy=v=>{const z=dot(v,Z);return[w/2-dot(v,E)/z*k,h/2-dot(v,N)/z*k]};c.setTransform(1,0,0,1,0,0);c.fillStyle='#05070c';c.fillRect(0,0,w,h);const S=new Set();for(let i=0;i<=6;i++)for(let j=0;j<=6;j++){const a=-(i/6-.5)*fov*D,b=-(j/6-.5)*fov*D*h/w;S.add(H.pix(o,[0,1,2].map(m=>Z[m]+E[m]*a+N[m]*b)))}
  let got=0;for(const key of keys){const im=await Promise.all([...S].map(p=>pic(picURL(key,o,p)).then(i=>[p,i])));for(const[p,i]of im){if(!i)continue;const s=H.split(o,p),A=xy(H.vec(s.f,s.x/n,s.y/n)),U=xy(H.vec(s.f,s.x/n,(s.y+1)/n)),V=xy(H.vec(s.f,(s.x+1)/n,s.y/n));c.setTransform((U[0]-A[0])/i.width,(U[1]-A[1])/i.width,(V[0]-A[0])/i.height,(V[1]-A[1])/i.height,A[0],A[1]);c.drawImage(i,-.3,-.3,i.width+.6,i.height+.6);got++}}
  c.setTransform(1,0,0,1,0,0);if(!got)return false;const d=c.getImageData(0,0,w,h).data;let lit=0;for(let i=0;i<d.length;i+=64)if(d[i]+d[i+1]+d[i+2]>40)lit++;return lit>d.length/64*min}
// is there a finished picture of this spot?
export function has(ra,dec){const c=document.createElement('canvas');c.width=c.height=96;return preview(c,ra,dec,.04,['nircam','webbpr'],.003).catch(()=>false)}
