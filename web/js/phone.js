// The phone version: hold it up, tap the sky, zoom in.
import * as T from 'three';
import {Sky,vec,radec,dot,cross,norm} from './sky.js';import {byId,ORDER,CLOSE} from './lights.js';import {cover} from './cover.js';import {LANDMARKS} from './landmarks.js';import {SHOTS} from './shots.js';
import {make,title,preview} from './jwst.js';import {at,ask,patches,NIRCAM,MIRI} from './net.js';import {pix} from './healpix.js';import {Sense,Eye} from './sense.js';import {declination} from '../lib/north.js';
const $=id=>document.getElementById(id),D=Math.PI/180,A=window.Astronomy,ss=(x,a,b)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)},esc=q=>String(q).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt()+';');
const store={get(k,d){try{return JSON.parse(localStorage.getItem('phone.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('phone.'+k,JSON.stringify(v))}catch{}}};
const sky=window.sky=(()=>{try{return new Sky($('gl'),$('over'))}catch(e){$('start').querySelector('h1').textContent='This browser cannot draw the sky';$('start').querySelector('p').textContent='It has 3D graphics turned off. Try Chrome or Safari on your phone.';$('bGo').hidden=$('bDrag').hidden=true;throw e}})(),sense=new Sense(),eye=new Eye($('cam'),store.get('long',66));sense.pitch=store.get('pitch',0);
// start: the opening screen. ar: the sky around you. away: zoomed in, or on the way.
let mode='start',cur=null,live=false,look={az:180,al:42,fov:64},blend=1,from=null,fitting=false,guide=null,solid=1,ground=1,firstTap=!store.get('flown',false),here=store.get('place',null);
if(here)sky.place=here;Object.assign(sky.show,{lines:store.get('lines',true),labels:true,garden:false});

// ================================================= small things
const note=(t,ms)=>{clearTimeout(note.t);$('note').hidden=!t;$('note').textContent=t||'';if(t&&ms)note.t=setTimeout(()=>$('note').hidden=true,ms)};
const setMode=m=>{mode=m;document.body.dataset.m=m};
const day=s=>new Date(s.slice(0,10)+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}),short=s=>new Date(s.slice(0,10)+'T12:00Z').toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'});
const where=(ra,dec)=>{try{return A.Constellation(ra/15,dec).name}catch{return''}},WAY=['north','north east','east','south east','south','south west','west','north west'],way=az=>WAY[Math.round(az/45)%8];
const km=d=>d<1e6?`${(Math.round(d/1e3)*1e3).toLocaleString('en-GB')} km away`:d<1e9?`${Math.round(d/1e6)} million km away`:`${(d/1e9).toFixed(1)} billion km away`;
function size(){const W=innerWidth,H=innerHeight;sky.size(W,H,Math.min(2,devicePixelRatio||1));for(const q of pins)q.w=0;packed='';if(cur)knob()}

// ================================================= the Moon and planets, at their true size
const BODY={Moon:3474.8,Venus:12104,Mars:6792,Jupiter:142984,Saturn:120536*2.27,Uranus:51118,Neptune:49528},WIDE={Moon:2.1,Saturn:4},AU=149597870.7,faces={};
const face=n=>faces[n]??=Object.assign(new Image(),{src:at(`img/kit/${n.toLowerCase()}.webp`)}),apparent=b=>2*Math.atan(BODY[b.name]/2/(b.dist*AU))/D;
sky.globe=(c,b,s,px)=>{if(!BODY[b.name])return false;const r=apparent(b)*px/2;if(r<4)return false;const im=face(b.name);if(!im.complete||!im.naturalWidth)return false;const t=sky.obsTime(),n=A.RotationAxis(A.Body[b.name],t).north,a=Math.atan2(dot([n.x,n.y,n.z],sky.X),dot([n.x,n.y,n.z],sky.Y));
  c.save();c.globalAlpha=Math.min(1,(r-4)/6);c.translate(s[0],s[1]);
  const ring=b.name==='Saturn',lit=ring||b.lit>.985;if(!ring){c.fillStyle='#000';c.beginPath();c.arc(0,0,r,0,7);c.fill()}
  if(!lit){const S=sky.bodies[0].v,g=norm([0,1,2].map(i=>S[i]-b.v[i]*dot(S,b.v))),q=Math.atan2(-dot(g,sky.Y),dot(g,sky.X)),f=1-2*b.lit;c.save();c.rotate(a);c.globalAlpha*=.045;c.drawImage(im,-r,-r,2*r,2*r);c.restore();c.rotate(q);c.beginPath();c.arc(0,0,r,-Math.PI/2,Math.PI/2);c.ellipse(0,0,Math.abs(f)*r,r,0,Math.PI/2,-Math.PI/2,f>0);c.clip();c.rotate(-q)}
  c.rotate(a);c.drawImage(im,-r,-r,2*r,2*r);c.restore();c.fillStyle='#e8edf8';return r>10};
sky.obsTime=()=>A.MakeTime(new Date(sky.now()));
const bodyPlace=b=>{const[ra,dec]=radec(b.v);return{name:b.name,body:b.name,far:km(b.dist*AU),ra,dec,v:b.v,fov:apparent(b)*(WIDE[b.name]||3),lights:['visible']}};

// ================================================= places
const tall=()=>innerHeight>innerWidth?1.35:1;
const DARK=['omega','centre','cena'],WARM=['pillars','cliffs','casa','ring','southern','sombrero','phantom']; // where the finished JWST pictures miss the spot, and where the warm infrared ones are good
const PLACES=LANDMARKS.map(l=>{const t=DARK.includes(l.id)?['','']:SHOTS[l.id]||['',''],L=new Set(l.lights.filter(q=>q!=='halpha'&&q!=='webb'));l.id!=='tarantula'?L.add('visible'):L.delete('visible');if(t[0])L.add('webb');if(WARM.includes(l.id))L.add('miri');return{id:l.id,name:l.name,far:/^Up to/.test(l.far)?l.far:l.far+' away',ra:l.ra,dec:l.dec,v:vec(l.ra,l.dec),fov:l.fov,shots:t,lights:[...L],first:l.lights.find(q=>byId[q].scope&&L.has(q))&&!DARK.includes(l.id)?l.lights.find(q=>byId[q].scope&&L.has(q)):'visible',pic:at(`img/lm/${l.id}.jpg`)}});
const O=12,has={};async function coverage(){const cells=new Set(),ok=await Promise.allSettled([['nircam','ESAVO/P/JWST/NIRCam_Imaging'],['miri','ESAVO/P/JWST/P/MIRI_Imaging'],['webbpr','CDS/P/JWST/EPO']].map(async([k,id])=>{has[k]=await patches(id,O);if(k!=='miri')for(const c of has[k])cells.add(c)}));if(cells.size)await cover.load({order:O,cells:[...cells]});if(ok.some(r=>r.status==='rejected'))console.warn('coverage',ok)}
const lightsAt=v=>{const p=pix(O,v),L=['visible','near','mid'];if(has.nircam?.has(p)||has.webbpr?.has(p))L.push('webb');else if(has.miri?.has(p))L.push('miri');return L};
const spotPlace=(v,name)=>{const[ra,dec]=radec(v),lights=lightsAt(v),jwst=lights.includes('webb')||lights.includes('miri'),c=where(ra,dec);return{name:name||(c?`Patch of sky in ${c}`:'Patch of sky'),named:!!name,far:c&&name?`In ${c}`:'',ra,dec,v,fov:jwst?.05:.35,lights,first:lights.includes('webb')?'webb':lights.includes('miri')?'miri':'visible',bare:!jwst,shots:['','']}};
async function dates(p){ // when JWST took this, and what it was aiming at
  if(p.asked||p.bare||p.body||p.id)return;p.asked=true;const one=t=>ask(`SELECT TOP 1 start_time,target_name FROM ${t} WHERE 1=CONTAINS(POINT('ICRS',${p.ra.toFixed(5)},${p.dec.toFixed(5)}),fov) ORDER BY start_time`).then(r=>r[0]).catch(()=>null),[a,b]=await Promise.all([one(NIRCAM),one(MIRI)]);p.shots=[a?.[0]||p.shots[0],b?.[0]||p.shots[1]];const n=title((a||b)?.[1]||'');if(n&&!p.named){p.name=n;const c=where(p.ra,p.dec);p.far=c?`In ${c}`:'';p.named=true}if(p===cur)words()}

// ================================================= cards on the sky. Each keeps its own spot; only what fits is shown.
let pins=[],packed='',targets=[];function addPin(p,pic){const el=document.createElement('button');el.className='pin';const s=document.createElement('span'),d=p.shots[0]||p.shots[1];s.innerHTML=`${esc(p.name)}<small>${d?'JWST, '+short(d):esc(p.far)}</small>`;el.append(pic,s);el.style.visibility='hidden';el.onclick=e=>{if(e.detail===0)go(p)};$('pins').append(el);el.pin={p,el,on:false,f:0,w:0};pins.push(el.pin)}
for(const p of PLACES){const i=new Image();i.alt='';i.src=p.pic;addPin(p,i)}
document.fonts?.ready.then(()=>{for(const q of pins)q.w=0;packed=''});
function pack(){const k=[pins.length,Math.round(Math.log(sky.fov)*25),sky.h,Math.round(sky.now()/9e5),sky.place.lat].join();if(k===packed)return;packed=k;const px=sky.h/2/Math.tan(sky.fov*D/2),up=[];for(const q of pins){q.w=q.w||q.el.offsetWidth;q.h=sky.altaz(q.p.v);q.on=q.h[0]>1&&up.every(o=>Math.abs(o.h[0]-q.h[0])*D*px>60||Math.abs((o.h[1]-q.h[1]+540)%360-180)*D*px*Math.cos((o.h[0]+q.h[0])/2*D)>Math.max(o.w,q.w)+12);if(q.on)up.push(q)}}
let shown=0;function drawPins(c,dt){const on=mode==='ar'&&!fitting;shown=Math.max(0,Math.min(1,shown+(on?dt:-dt)/.3));if(shown)pack();c.strokeStyle='#fff';
  for(const q of pins){const e=q.el.style,s=shown&&sky.project(q.p.v);q.f=Math.max(0,Math.min(1,q.f+(q.on?dt:-dt)/.3));const f=q.f*shown;if(!s||!f||s[0]<-q.w-40||s[0]>sky.w+40||s[1]<-40||s[1]>sky.h+90){if(e.visibility!=='hidden')e.visibility='hidden';continue}
    const x=s[0]+14,y=s[1]-64;e.visibility='visible';e.opacity=f;e.transform=`translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;q.el.classList.toggle('hot',guide===q.p);c.globalAlpha=.6*f;c.lineWidth=1.3;c.beginPath();c.moveTo(s[0]+3,s[1]-3);c.lineTo(x,y+40);c.stroke();c.globalAlpha=.9*f;c.beginPath();c.arc(s[0],s[1],4,0,7);c.stroke()}c.globalAlpha=1}
// more cards, from everything JWST has been pointed at
async function loadTargets(){const rows=await ask(`SELECT target_name,AVG(ra_deg) AS r,AVG(dec_deg) AS d,MIN(start_time) AS s,COUNT(*) AS n,MAX(ra_deg)-MIN(ra_deg) AS w,MAX(dec_deg)-MIN(dec_deg) AS h FROM ${NIRCAM} WHERE target_moving='false' GROUP BY target_name`);
  targets=rows.filter(r=>r[1]!=null&&r[5]<.6&&r[6]<.6).map(([n,ra,dec,s,k])=>Object.assign(make([n,'',ra,dec,0,0,k,1]),{s})).filter(t=>/^((NGC|IC|Messier|Abell|Arp|HH) \d+$|Extended Groth|GOODS|COSMOS)/.test(t.title)).sort((a,b)=>b.n-a.n)}
const tried=new Set();let adding=false;async function moreCards(){if(mode!=='ar'||adding||!cover.ready||pins.length>=60)return;let c=null;for(const t of targets){if(tried.has(t))continue;if(sky.altaz(t.v)[0]<12||pins.some(q=>dot(q.p.v,t.v)>Math.cos(9*D)))continue;c=t;break}if(!c)return;tried.add(c);adding=true;
  try{let v=c.v;if(!lightsAt(v).includes('webb')){const g=cover.spots.reduce((a,b)=>dot(b.v,v)>dot(a.v,v)?b:a);if(dot(g.v,v)<Math.cos(.25*D))return;v=cover.heart(g)}const cv=document.createElement('canvas');cv.width=cv.height=96;const[ra,dec]=radec(v);if(await preview(cv,ra,dec,.035,['nircam','webbpr'])){const p=spotPlace(v,c.title);p.shots[0]=c.s;p.pic=cv.toDataURL('image/jpeg',.8);addPin(p,cv)}}catch{}finally{adding=false}}
setInterval(moreCards,1500);

// ================================================= which way we are looking
const world=e=>[0,1,2].map(i=>sky.E[i]*e[0]+sky.N[i]*e[1]+sky.U[i]*e[2]),arFov=()=>live?eye.fov(sky.w,sky.h):look.fov;
function facing(dt){if(live){const p=sense.pose(dt);return{dir:norm(world(p.dir)),up:norm(world(p.up))}}const v=sky.fromAltaz(look.al,look.az);return{dir:v,up:norm(sky.U.map((x,i)=>x-v[i]*dot(sky.U,v)))}}
const quat=p=>{const z=p.dir.map(x=>-x),y=norm(p.up.map((x,i)=>x-p.dir[i]*dot(p.up,p.dir))),x=cross(y,z);return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(...x),new T.Vector3(...y),new T.Vector3(...z)))};
const between=(a,b,t)=>{const q=quat(a).slerp(quat(b),t),d=new T.Vector3(0,0,-1).applyQuaternion(q),u=new T.Vector3(0,1,0).applyQuaternion(q);return{dir:[d.x,d.y,d.z],up:[u.x,u.y,u.z]}};

// ================================================= going there and back
function go(p){if(p.body)p=bodyPlace(sky.bodies.find(b=>b.name===p.body));cur=p;point(null);note('');store.set('flown',true);firstTap=false;setMode('away');document.body.dataset.fly=1;sky.up??=norm(sky.U.map((x,i)=>x-sky.dir[i]*dot(sky.U,sky.dir)));
  const want=p.first||'visible',fov=p.fov*tall();sky.natural=true;sky.setLight(want);sky.mark={v:p.v,hideBelow:14};const h=sky.h*sky.dpr;if(!p.body)for(const S of new Set([sky.sets.visible,sky.sets[want]]))for(const l of S.layers)l.prefetch(p.v,l.min,Math.min(l.max,l.order(fov,h)),S===sky.sets.visible?0:1);
  lights();words();dates(p);sky.flyTo(p.v,fov,p.body?8:13,{main:1,free:!!p.body,done:()=>{if(p!==cur)return;sky.mark=null;if(p.body)p.last=p.v;delete document.body.dataset.fly;survey(p)}})}
function back(){if(mode!=='away')return;cur=null;sky.mark=null;delete document.body.dataset.fly;sky.setLight('visible');const L=facing(0);setMode('return');$('land').style.opacity=0;sky.flyTo(L.dir,arFov(),sky.fov<10?3.6:1.6,{done:arrive})}
function arrive(){from={dir:sky.dir.slice(),up:sky.up.slice()};blend=0;$('land').style.opacity='';setMode('ar')}
$('bBack').onclick=back;
function survey(p){ // have the other kinds of light ready before the slider is touched
  const h=sky.h*sky.dpr;for(const id of p.lights)if(id!==sky.light)for(const l of sky.sets[id].layers)if(p.fov<l.fade[0]){const o=l.order(sky.fov,h);l.prefetch(sky.dir,Math.max(l.min,o-1),o,0)}}

// ================================================= names, dates and the light slider
let L=[];function lights(){L=cur.body?[]:ORDER.filter(id=>cur.lights.includes(id));$('lights').hidden=L.length<2;$('lights').replaceChildren(...L.map(id=>Object.assign(new Image(),{alt:'',src:at(`img/key_${id}.jpg`)})),document.createElement('b'));$('lights').setAttribute('aria-valuemax',L.length-1);knob()}
const nowLight=()=>sky.mix>=.5||!sky.other?sky.light:sky.other;
function knob(){const b=$('lights').querySelector('b');if(!L.length||!b)return;const w=100/L.length,i=L.indexOf(sky.light),j=L.indexOf(sky.other),x=sky.mix<1&&j>=0?j+(i-j)*sky.mix:i;b.style.width=w+'%';b.style.left=Math.max(0,x)*w+'%'}
let said='';function words(){const p=cur;if(!p)return;const id=nowLight(),l=byId[id],q=CLOSE[id]&&sky.fov<CLOSE[id].fov?CLOSE[id]:null,d=id==='webb'?p.shots[0]:id==='miri'?p.shots[1]:'';
  const cap=p.body?'Drawn at its true size, from spacecraft maps':id==='webb'?`JWST${d?', photographed '+day(d):', infrared'}`:id==='miri'?`JWST, warm infrared${d?', '+day(d):''}`:id==='hubble'?'Hubble, visible light':id==='visible'?'Visible light, telescope on Earth':`${l.name}, ${(q?q.from:l.from).replace(/^(Far i|I)nfrared, /,'')}`,far=p.bare?'JWST has not photographed this spot yet':p.far;
  const k=[p.name,far,cap].join('|');if(k===said)return;said=k;$('lName').textContent=p.name;$('lFar').textContent=far;$('lFar').hidden=!far;$('lCap').textContent=cap;$('lights').setAttribute('aria-valuetext',cap);$('lights').setAttribute('aria-valuenow',L.indexOf(id));
  const n=p.bare&&nearest(p.v);$('bNear').hidden=!n;if(n){$('bNear').textContent=`Nearest JWST photo, ${n.deg<1?'under 1':Math.round(n.deg)}° away`;$('bNear').onclick=()=>go(spotPlace(cover.heart(n.g)))}}
const nearest=v=>{if(!cover.ready)return null;const g=cover.spots.reduce((a,b)=>dot(b.v,v)>dot(a.v,v)?b:a);return{g,deg:Math.acos(Math.min(1,dot(g.v,v)))/D}};
function slide(x){const w=$('lights').clientWidth/L.length,t=Math.max(0,Math.min(L.length-1,x/w-.5)),i=Math.min(L.length-2,Math.floor(t)),f=t-i;if(f<.06)sky.pose(null,L[i],'mix',1);else if(f>.94)sky.pose(null,L[i+1],'mix',1);else sky.pose(L[i],L[i+1],'mix',f)}
{const S=$('lights');let on=false;const X=e=>e.clientX-S.getBoundingClientRect().left;S.onpointerdown=e=>{if(!L.length||sky.fly)return;on=true;S.setPointerCapture(e.pointerId);on={x:X(e),moved:false}};S.onpointermove=e=>{if(!on)return;if(Math.abs(X(e)-on.x)>5)on.moved=true;if(on.moved)slide(X(e))};
  S.onpointerup=S.onpointercancel=e=>{if(!on)return;const i=Math.max(0,Math.min(L.length-1,Math.floor(X(e)/(S.clientWidth/L.length))));if(!on.moved){sky.hand=false;sky.setLight(L[i])}on=false};S.onkeydown=e=>{const i=L.indexOf(nowLight())+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0);if(L[i]&&i!==L.indexOf(nowLight())){sky.hand=false;sky.setLight(L[i])}}}

// ================================================= fingers
const P=new Map();let press=null,pinch=null;const stage=$('stage');
stage.onpointerdown=e=>{if(mode==='start')return;P.set(e.pointerId,[e.clientX,e.clientY]);try{$('over').setPointerCapture(e.pointerId)}catch{}if(P.size===1)press={x:e.clientX,y:e.clientY,t:performance.now(),pin:e.target.closest?.('.pin')?.pin,moved:false};else{press=null;const[a,b]=[...P.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1])}};
stage.onpointermove=e=>{const o=P.get(e.pointerId);if(!o)return;const n=[e.clientX,e.clientY];P.set(e.pointerId,n);if(P.size===2){const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),f=pinch/Math.max(20,d);pinch=d;if(fitting){eye.long=Math.max(45,Math.min(88,eye.long*f))}else if(mode==='away'&&!sky.fly){sky.zoom(f,(a[0]+b[0])/2,(a[1]+b[1])/2);sky.fov=Math.max(.004,sky.fov)}else if(mode==='ar'&&!live)look.fov=Math.max(25,Math.min(95,look.fov*f));return}
  if(!press)return;const dx=n[0]-o[0],dy=n[1]-o[1];if(!press.moved&&Math.hypot(n[0]-press.x,n[1]-press.y)<9)return;press.moved=true;const k=sky.fov/sky.h;
  if(fitting){const al=sky.altaz(sky.dir)[0];sense.yaw-=dx*k/Math.max(.25,Math.cos(al*D));sense.pitch=Math.max(-20,Math.min(20,sense.pitch+dy*k));sense.fresh=true}else if(mode==='away'&&!sky.fly)sky.drag(dx,dy);else if(mode==='ar'&&!live){look.al=Math.max(-35,Math.min(88,look.al+dy*k));look.az-=dx*k/Math.max(.3,Math.cos(look.al*D))}};
stage.onpointerup=stage.onpointercancel=e=>{const had=P.delete(e.pointerId);if(had&&press&&!press.moved&&!P.size&&e.type==='pointerup'&&performance.now()-press.t<700)tap(press);if(!P.size){press=null;if(mode==='away'&&!sky.fly&&sky.fov>32)back()}else press=null};
stage.addEventListener('wheel',e=>{e.preventDefault();const f=Math.exp(e.deltaY*.0016);if(mode==='away'&&!sky.fly){sky.zoom(f,e.clientX,e.clientY);if(sky.fov>32)back()}else if(mode==='ar'&&!live)look.fov=Math.max(25,Math.min(95,look.fov*f))},{passive:false});
addEventListener('gesturestart',e=>e.preventDefault());addEventListener('contextmenu',e=>e.preventDefault());
function tap({x,y,pin}){if(mode!=='ar'||fitting)return;if(pin)return go(pin.p);const close=(v,r)=>{const s=sky.project(v);return s&&!sky.blocked(v)?Math.hypot(s[0]-x,s[1]-y)/r:9};
  let b=null,bd=1;for(const q of sky.bodies)if(BODY[q.name]){const d=close(q.v,30);if(d<bd){bd=d;b=q}}if(b)return go(bodyPlace(b));
  for(const q of pins)if(q.on){const d=close(q.p.v,30);if(d<bd){bd=d;b=q}}if(b)return go(b.p);
  const v=sky.unproject(x,y);if(sky.blocked(v))return note('That is below the horizon',2500);
  let s=null;for(const n of sky.info?.names||[]){if(n[3]>2.6)continue;const d=close(vec(n[1],n[2]),22);if(d<bd){bd=d;s=n}}if(s){const p=spotPlace(vec(s[1],s[2]),s[0]);p.far=`Star in ${where(s[1],s[2])}`;p.fov=.8;p.bare=false;p.first='visible';p.shots=['',''];return go(p)}
  const g=cover.ready&&cover.pick(sky,x,y,28);go(spotPlace(g?cover.heart(g):v))}

// ================================================= finding something
function point(p){guide=p;$('guide').hidden=!p;if(p)$('gName').textContent=p.name}
$('gX').onclick=()=>point(null);$('gGo').onclick=()=>go(guide);
function drawGuide(c){if(!guide||mode!=='ar')return;const v=guide.body?sky.bodies.find(b=>b.name===guide.body).v:guide.v,s=sky.project(v),room=$('guide').offsetHeight,cy=(sky.h-room)/2,inn=s&&s[0]>24&&s[0]<sky.w-24&&s[1]>70&&s[1]<sky.h-room-20;let say;c.strokeStyle='#fff';c.lineCap='round';c.lineJoin='round';c.shadowColor='rgba(0,0,0,.8)';c.shadowBlur=6;
  if(inn){say='There it is. Tap it.';c.lineWidth=2;c.beginPath();c.arc(s[0],s[1],24,0,7);c.stroke()}else{const a=Math.atan2(-dot(v,sky.Y),dot(v,sky.X)),far=Math.acos(Math.max(-1,Math.min(1,dot(v,sky.dir))))/D,R=74,n=(q)=>Math.abs(q)>.38;c.lineWidth=4;c.save();c.translate(sky.w/2+Math.cos(a)*R,cy+Math.sin(a)*R);c.rotate(a);c.beginPath();c.moveTo(-11,-17);c.lineTo(8,0);c.lineTo(-11,17);c.stroke();c.restore();const h=Math.cos(a),w=Math.sin(a);say=[n(h)&&(h>0?'Turn right':'Turn left'),n(w)&&(w<0?'look up':'look down')].filter(Boolean).join(' and ');say=say[0].toUpperCase()+say.slice(1)+`, ${Math.round(far)}° to go`}
  c.shadowBlur=0;if($('gSay').textContent!==say)$('gSay').textContent=say}

// ================================================= the list
const sheet=id=>{for(const s of document.querySelectorAll('.sheet'))s.hidden=s.id!==id};for(const x of document.querySelectorAll('.x'))x.onclick=()=>sheet(null);
$('bList').onclick=()=>{const all=[...sky.bodies.filter(b=>BODY[b.name]&&(b.mag<2||b.name==='Moon')).map(b=>({...bodyPlace(b),pic:at(`img/kit/${b.name.toLowerCase()}.webp`)})),...pins.map(q=>q.p)].map(p=>({p,h:sky.altaz(p.v)})),up=all.filter(q=>q.h[0]>3).sort((a,b)=>!!b.p.body-!!a.p.body||!!b.p.id-!!a.p.id||b.h[0]-a.h[0]),down=all.filter(q=>q.h[0]<=3&&(q.p.id||q.p.body)),box=$('rows');box.replaceChildren();
  for(const[t,l,isUp]of[['Up now',up,1],['Below the horizon now',down,0]]){if(!l.length)continue;const h=document.createElement('h3');h.textContent=t;box.append(h);for(const{p,h}of l){const b=document.createElement('button');b.className='row';const d=p.shots?.[0]||p.shots?.[1];b.innerHTML=`<img alt="" src="${p.pic}"><span><b>${esc(p.name)}</b><small>${isUp?`${h[0]>70?'Nearly overhead':`${h[0]<25?'Low':h[0]<50?'Halfway up':'High'} in the ${way(h[1])}`}`:d?'JWST, '+short(d):esc(p.far)}</small></span>`;b.onclick=()=>{sheet(null);isUp&&live?point(p):go(p)};box.append(b)}}
  sheet('places');$('places').scrollTop=0};

// ================================================= settings
$('bSet').onclick=()=>{$('oCam').checked=eye.on;$('oCam').parentElement.hidden=$('oFit').hidden=!live;$('oLines').checked=sky.show.lines;$('oCover').checked=cover.on;$('where').textContent=sky.place.name;$('city').value='';$('cities').replaceChildren();sheet('settings')};
$('oCam').onchange=async e=>{if(e.target.checked){if(!await eye.start()){e.target.checked=false;note('The camera is not allowed. You can change that in your browser settings.',5000)}}else eye.stop();store.set('cam',eye.on);$('cam').classList.toggle('on',eye.on)};
$('oLines').onchange=e=>{sky.show.lines=e.target.checked;store.set('lines',e.target.checked)};$('oCover').onchange=e=>{cover.on=e.target.checked;if(cover.on&&!cover.ready)note('Still getting the list of photos',4000)};
$('oFit').onclick=()=>{sheet(null);point(null);fit(true)};function fit(on){fitting=on;$('fit').hidden=!on;document.body.classList.toggle('fit',on);note('');if(!on){store.set('long',eye.long);store.set('pitch',sense.pitch)}}
$('fDone').onclick=()=>fit(false);$('fReset').onclick=()=>{sense.yaw=sense.pitch=0;eye.long=66;sense.fresh=true};
let towns=null;const townList=async()=>towns??=await fetch(at('data/cities.json')).then(r=>r.json()),plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function setPlace(p){sky.place=here=p;sky.bodyAt=0;sky.setTime();sense.decl=declination(p.lat,p.lon);packed='';store.set('place',p);$('where').textContent=p.name}
async function gps(){try{const c=(await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(ok,no,{timeout:15000,maximumAge:6e5}))).coords,lat=+c.latitude.toFixed(2),lon=+c.longitude.toFixed(2);let name='Your location';try{const t=(await townList()).map(q=>[Math.hypot(q[2]-lat,(q[3]-lon)*Math.cos(lat*D)),q]).sort((a,b)=>a[0]-b[0])[0];if(t[0]<.6)name=`Near ${t[1][0]}`}catch{}setPlace({name,lat,lon});return true}catch{return false}}
$('oGps').onclick=async()=>{$('where').textContent='Finding you';if(!await gps()){$('where').textContent=sky.place.name;note('Location is not allowed. Type a town instead.',4000)}};
$('city').oninput=async e=>{const q=plain(e.target.value.trim()),box=$('cities');if(q.length<2)return box.replaceChildren();const l=(await townList()).filter(t=>plain(t[0]).startsWith(q)).slice(0,6);box.replaceChildren(...l.map(t=>{const b=document.createElement('button');b.innerHTML=`<span>${esc(t[0])}</span><small>${esc(t[1])}</small>`;b.onclick=()=>{setPlace({name:t[0],lat:t[2],lon:t[3]});sheet(null)};return b}))};

// ================================================= starting
async function begin(cam){const b=$('bGo'),B=$('bDrag');b.disabled=B.disabled=true;let motion=false;if(cam){b.textContent='Starting';await Sense.allow();motion=await sense.start();if(motion&&store.get('cam',true))await eye.start()}live=motion;
  const v=sky.dir,[al,az]=sky.altaz(v);look={al:Math.max(20,al),az,fov:sky.fov};from=null;$('cam').classList.toggle('on',eye.on);setMode('ar');blend=1;const placed=(cam||!here)&&await gps();
  if(cam&&!motion)note('This device cannot tell which way it points. Drag to look around.',6000);
  if(!placed&&!here)note('No location, so this is the sky over Dublin. Change it in settings.',6000);else if(!(cam&&!motion))hint();
  sense.decl=declination(sky.place.lat,sky.place.lon);try{await navigator.wakeLock?.request('screen')}catch{}}
function hint(){if(live&&!sense.compass)note('Hold the phone flat for a second to find north',9000);else if(live&&!eye.on)note('No camera, so this is the sky on its own',4000);else if(firstTap)note('Tap anywhere to zoom in',7000)}
$('bGo').onclick=()=>begin(true);$('bDrag').onclick=()=>begin(false);
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;eye.wake();sense.fresh=true;if(mode!=='start')navigator.wakeLock?.request('screen').catch(()=>{})});

// ================================================= every frame
let last=0,found=false;sky.onLabels=(c,text,time)=>{const dt=sky.step;if(ground>.05){const g=Math.min(1,ground);c.strokeStyle='#fff';c.lineWidth=1;c.globalAlpha=.38*g;c.beginPath();let on=false;for(let a=0;a<=360;a+=3){const s=sky.project(sky.fromAltaz(0,a));if(!s||Math.abs(s[0])>4000||Math.abs(s[1])>4000){on=false;continue}on?c.lineTo(s[0],s[1]):c.moveTo(s[0],s[1]);on=true}c.stroke();c.fillStyle='#fff';for(const[n,a]of[['North',0],['East',90],['South',180],['West',270]]){const s=sky.project(sky.fromAltaz(-2.6,a));if(s)text(n,s[0],s[1],.85*g,'500 15px Geist','center')}c.globalAlpha=1;c.fillStyle='#e8edf8'}
  if(mode==='ar'&&!fitting)cover.draw(sky,c);drawPins(c,dt);drawGuide(c)};
function frame(ms){requestAnimationFrame(frame);const dt=sky.step=Math.min(.1,(ms-last)/1000);last=ms;sky.clock=Date.now();
  if(mode==='start'){look.az+=dt*1.1;const p=facing(0);sky.dir=p.dir;sky.up=p.up;sky.fov=look.fov}
  if(mode==='ar'){const q=facing(dt);let p=q;if(blend<1&&from){blend=Math.min(1,blend+dt/.8);p=between(from,q,ss(blend,0,1))}sky.dir=p.dir;sky.up=p.up;const f=arFov();sky.fov=blend<1?sky.fov+(f-sky.fov)*Math.min(1,dt*5):f;
    if(live&&sense.compass&&!found){found=true;if(sense.off>25)note('The compass is unsure. Move the phone in a figure of 8.',6000);else if(/north$/.test($('note').textContent)){note('');hint()}}}
  if(mode==='return'&&sky.fly){const q=facing(dt);sky.fly.b=q.dir} // the phone may have moved while we were away
  if(cur?.body&&!sky.fly&&cur.last){const v=sky.bodies.find(b=>b.name===cur.body).v;sky.dir=norm(sky.dir.map((d,i)=>d+v[i]-cur.last[i]));cur.last=v}
  const ar=mode==='ar'||mode==='start';ground+=((ar?1:0)-ground)*Math.min(1,dt*(ar?3:4));solid+=((mode==='ar'&&eye.on?0:1)-solid)*Math.min(1,dt*(mode==='ar'?3:2.2));sky.haze=1-ground*(.3+.35*(1-solid));const u=sky.comp.u;u.ground.value=ground<.01?0:ground;u.solid.value=solid>.995?1:solid;
  sky.frame(ms);if(mode==='away'){knob();words()}}
window.phone={sense,eye,go,back,cover,get mode(){return mode},get cur(){return cur},get pins(){return pins},look};
addEventListener('resize',size);size();sky.setTime();sky.sync();sense.decl=declination(sky.place.lat,sky.place.lon);sky.setTime();sky.load().then(()=>requestAnimationFrame(ms=>{last=ms;frame(ms)}));coverage().catch(e=>console.warn(e));loadTargets().catch(e=>console.warn(e));
