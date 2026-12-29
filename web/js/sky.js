// The sky: camera, light sets, garden, stars, planets, labels.
import * as T from 'three';
import {Tiles} from './tiles.js';
import {LIGHTS,byId} from './lights.js';
const A=window.Astronomy,D=Math.PI/180;
export const vec=(ra,de)=>[Math.cos(de*D)*Math.cos(ra*D),Math.cos(de*D)*Math.sin(ra*D),Math.sin(de*D)];
export const radec=v=>[((Math.atan2(v[1],v[0])/D)+360)%360,Math.asin(Math.max(-1,Math.min(1,v[2]/Math.hypot(...v))))/D];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const l=Math.hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
const ss=(x,a,b)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)},ease=t=>t*t*t*(t*(t*6-15)+10);
const FS=`varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const RAY=`uniform mat3 cam;uniform vec2 tanf;varying vec2 u;const float PI=3.14159265359;vec3 ray(){return normalize(cam*vec3((u*2.-1.)*tanf,-1.));}`;
const tex=(url,cb)=>new T.TextureLoader().load(url,t=>{t.colorSpace=T.NoColorSpace;t.wrapS=T.RepeatWrapping;t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;cb&&cb(t)});

export class Sky{
  constructor(gl,over){
    this.over=over;this.ctx=over.getContext('2d');
    const r=this.r=new T.WebGLRenderer({canvas:gl,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:true});T.ColorManagement.enabled=false;r.outputColorSpace=T.LinearSRGBColorSpace;r.autoClear=false;r.setClearColor(0,0);
    this.cam=new T.PerspectiveCamera(75,1,.01,10);this.place={name:'Dublin, Ireland',lat:53.35,lon:-6.26};this.offset=0;this.rate=1;this.clock=Date.now();
    this.dir=[1,0,0];this.fov=72;this.light='visible';this.other=null;this.mix=1;this.wipe=.5;this.compare=false;this.bright=1;this.show={labels:false,lines:false,webb:true,garden:true,day:false,milky:true};
    this.stars=[];this.bodies=[];this.webbSpots=[];this.fly=null;this.extra=new T.Group();this.extra.visible=false;this.clean=0;this.t0=performance.now();
    this.view={};this.build();this.setTime();this.look(200,24);
  }
  build(){
    const quad=new T.PlaneGeometry(2,2),mk=(f,u)=>{const s=new T.Scene(),m=new T.Mesh(quad,new T.ShaderMaterial({vertexShader:FS,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false,transparent:true,blending:T.NoBlending}));m.frustumCulled=false;s.add(m);s.u=u;s.mat=m.material;return s};
    this.uCam={value:new T.Matrix3()};this.uTan={value:new T.Vector2()};
    this.sets={};
    for(const L of LIGHTS){const s={id:L.id,layers:(L.layers||[]).map(o=>new Tiles(o.key,o)),scene:new T.Scene()};
      if(L.base)s.base=L.base;for(const l of s.layers)s.scene.add(l.group);this.sets[L.id]=s}
    this.sets.webb.scene.add(this.extra);this.extraLight='webb';
    this.base=mk(`uniform sampler2D map;uniform float dim;${RAY}void main(){vec3 d=ray();d.y=d.y<0.?min(d.y,-2e-5):max(d.y,2e-5);float ra=atan(d.y,d.x);vec2 q=vec2(1.-ra/(2.*PI),.5+asin(clamp(d.z,-1.,1.))/PI);gl_FragColor=vec4(textureLod(map,q,0.).rgb*dim,1.);}`,{map:{value:null},dim:{value:1},cam:this.uCam,tanf:this.uTan});
    this.maps={};
    this.comp=mk(`uniform sampler2D A,B;uniform float mixv,wipe,cmp,bright,day,seed;uniform vec3 sun,zen;${RAY}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
      void main(){vec3 a=texture2D(A,u).rgb,b=texture2D(B,u).rgb;float m=cmp>.5?step(wipe,u.x):mixv;vec3 c=mix(a,b,m);
      c=1.-pow(1.-clamp(c,0.,1.),vec3(bright));
      if(day>0.){vec3 d=ray();float al=dot(d,zen),s=max(dot(d,sun),0.);vec3 sky=mix(vec3(.62,.76,.92),vec3(.13,.32,.68),pow(clamp(al,0.,1.),.45));sky+=vec3(1.,.9,.7)*(pow(s,40.)*.35+pow(s,900.)*1.);float e=clamp(sun.z,0.,1.);c=mix(c,sky,day);}
      c+=(h(u)-.5)/255.;gl_FragColor=vec4(c,1.);}`,{A:{value:null},B:{value:null},mixv:{value:1},wipe:{value:.5},cmp:{value:0},bright:{value:1},day:{value:0},seed:{value:0},sun:{value:new T.Vector3()},zen:{value:new T.Vector3()},cam:this.uCam,tanf:this.uTan});
    this.garden=mk(`uniform sampler2D map;uniform mat3 hor;uniform float on,day,t,lod;${RAY}
      void main(){vec3 d=hor*ray();float al=asin(clamp(d.z,-1.,1.))*180./PI,az=atan(d.y,d.x)*180./PI;float leaf=smoothstep(3.,24.,al)*.12;az+=leaf*(sin(az*.35+t*.9)+.6*sin(al*.9-t*1.4));
      float x=fract((az-60.)/360.),y=(al+45.)/107.;vec4 c=vec4(0.);if(y<1.){c=textureLod(map,vec2(x,max(y,.004)),lod);if(y<.004)c=vec4(c.rgb*exp((y-.004)*3.),1.);}
      c.rgb=mix(c.rgb,1.-exp(-c.rgb*vec3(4.2,4.4,3.4)),day);float a=c.a*on;gl_FragColor=vec4(c.rgb*a,a);}`,{map:{value:null},hor:{value:new T.Matrix3()},on:{value:1},day:{value:0},t:{value:0},lod:{value:0},cam:this.uCam,tanf:this.uTan});
    Object.assign(this.garden.mat,{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor});
    tex('/img/garden.webp',t=>{t.anisotropy=8;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;this.garden.u.map.value=t;const c=document.createElement('canvas');c.width=720;c.height=214;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(t.image,0,0,720,214);this.cover=x.getImageData(0,0,720,214).data});
    this.useMap('visible');
    this.rt=[0,1].map(()=>new T.WebGLRenderTarget(4,4,{depthBuffer:false}));
  }
  useMap(id){if(this.maps[id])return this.maps[id];const L=byId[id],m=this.maps[id]={t:null};tex(`/img/sky_${L.base}.jpg`,t=>{m.t=m.t||t;if(L.hires&&!this.offline)tex(`/allsky/${L.base}`,b=>{m.t=b;t.dispose()})});return m}
  async load(){
    const[bin,js]=await Promise.all([fetch('/data/stars.bin').then(r=>r.arrayBuffer()),fetch('/data/sky.json').then(r=>r.json())]);this.info=js;
    const a=new Float32Array(bin),n=a.length/4,p=new Float32Array(n*3),c=new Float32Array(n*3),m=new Float32Array(n);
    const col=bv=>{const k=[[-.3,.62,.76,1],[.3,.95,.97,1],[.8,1,.9,.78],[1.8,1,.70,.42]];bv=Math.max(-.3,Math.min(1.79,bv));let i=0;while(bv>k[i+1][0])i++;const f=(bv-k[i][0])/(k[i+1][0]-k[i][0]);return[1,2,3].map(j=>k[i][j]*(1-f)+k[i+1][j]*f)};
    for(let i=0;i<n;i++){p.set(vec(a[i*4],a[i*4+1]),i*3);m[i]=a[i*4+2];c.set(col(a[i*4+3]),i*3)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('col',new T.BufferAttribute(c,3));g.setAttribute('mag',new T.BufferAttribute(m,1));
    this.starU={px:{value:1},lim:{value:6.6},t:{value:0},on:{value:1},zen:this.comp.u.zen};
    const pts=new T.Points(g,new T.ShaderMaterial({uniforms:this.starU,vertexShader:`attribute float mag;attribute vec3 col;uniform float px,lim,t;uniform vec3 zen;varying vec3 c;varying float s;
      void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);float al=dot(position,zen);float b=pow(10.,-.4*(mag-lim));float tw=1.+(.10+.22*(1.-clamp(al*2.,0.,1.)))*sin(t*(5.+fract(mag*91.7)*7.)+mag*777.)*step(0.,al);
      s=clamp(1.7+1.55*pow(b,.27),1.5,26.);gl_PointSize=s*px*2.;c=col*min(1.,.16*pow(b,.62))*tw;if(b<.35)gl_Position=vec4(9.,9.,9.,1.);}`,
      fragmentShader:`uniform float on;varying vec3 c;varying float s;void main(){vec2 q=(gl_PointCoord*2.-1.);float r=length(q)*s;float k=exp(-r*r*.9)*1.15+exp(-r*.75)*.16*smoothstep(4.,12.,s);k*=1.-smoothstep(.75,1.,length(q));gl_FragColor=vec4(c*k*on,0.);}`,
      transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor}));
    pts.frustumCulled=false;this.points=new T.Scene();this.points.add(pts);
    this.gal=[];const R=A.Rotation_GAL_EQJ();for(let l=0;l<360;l+=1){const v=A.RotateVector(R,new A.Vector(Math.cos(l*D),Math.sin(l*D),0,A.MakeTime(new Date())));this.gal.push([v.x,v.y,v.z])}
    this.ready=true}
  // ------------------------------------------------ time and place
  now(){return this.clock+this.offset}
  setTime(){const t=A.MakeTime(new Date(this.now())),o=this.obs=new A.Observer(this.place.lat,this.place.lon,20),R=A.Rotation_EQJ_HOR(t,o).rot;
    // rows: north, east, up (the library gives north, west, up); rot is [source][target]
    const c=i=>[R[0][i],R[1][i],R[2][i]];this.N=c(0);this.E=c(1).map(x=>-x);this.U=c(2);this.garden.u.hor.value.set(...this.N,...this.E,...this.U);
    if(!this.bodyAt||Math.abs(this.now()-this.bodyAt)>20000){this.bodyAt=this.now();this.bodies=['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune'].map(b=>{const q=A.Equator(b,t,o,false,true),il=b==='Sun'?null:A.Illumination(b,t);
      return{name:b,v:vec(q.ra*15,q.dec),mag:b==='Sun'?-26.7:il.mag,dist:q.dist,phase:b==='Moon'?A.MoonPhase(t):0,lit:il?il.phase_fraction:1,size:b==='Moon'?Math.atan(1737.4/(q.dist*149597870.7))/D*2:b==='Sun'?.53:0}})}
    this.sunAlt=Math.asin(dot(this.bodies[0].v,this.U))/D}
  altaz(v){return[Math.asin(Math.max(-1,Math.min(1,dot(v,this.U))))/D,((Math.atan2(dot(v,this.E),dot(v,this.N))/D)+360)%360]}
  fromAltaz(al,az){const c=Math.cos(al*D),n=c*Math.cos(az*D),e=c*Math.sin(az*D),u=Math.sin(al*D);return[0,1,2].map(i=>this.N[i]*n+this.E[i]*e+this.U[i]*u)}
  look(az,al){this.dir=this.fromAltaz(al,az)}
  // ------------------------------------------------ moving
  flyTo(v,fov,secs=16,o={}){v=norm(v);this.fly={a:this.dir.slice(),b:v,f0:Math.log(this.fov),f1:Math.log(fov),s:0,T:secs,play:true,...o}}
  stopFly(){this.fly=null}
  flyAt(s){const F=this.fly;F.s=s;const ang=Math.acos(Math.max(-1,Math.min(1,dot(F.a,F.b)))),turn=F.turn??Math.min(.45,.12+ang*.2),k=ease(Math.min(1,s/turn));
    if(ang>1e-9){const w=Math.sin(ang);this.dir=w<1e-6?norm(F.a.map((x,i)=>x*(1-k)+F.b[i]*k)):norm(F.a.map((x,i)=>(x*Math.sin((1-k)*ang)+F.b[i]*Math.sin(k*ang))/w))}else this.dir=F.b.slice();
    const z=F.f1<F.f0?Math.max(0,(s-turn*.55)/(1-turn*.55)):s,e=z<.5?2*z*z*(1-.0):1-2*(1-z)*(1-z);this.fov=Math.exp(F.f0+(F.f1-F.f0)*(e*.75+ease(z)*.25))}
  drag(dx,dy){const k=this.fov/this.h,[al,az]=this.altaz(this.dir),a=Math.max(-89.5,Math.min(89.5,al+dy*k)),z=az-dx*k/Math.max(.05,Math.cos(al*D));this.dir=this.fromAltaz(a,z)}
  zoom(f,x,y){const n=Math.max(.0012,Math.min(115,this.fov*f));if(x!==undefined&&f<1&&this.fov<60){const p=this.unproject(x,y);this.fov=n;this.sync();const q=this.unproject(x,y);this.dir=norm(this.dir.map((d,i)=>d+p[i]-q[i]))}else this.fov=n}
  size(w,h,dpr){this.w=w;this.h=h;this.dpr=dpr;this.r.setPixelRatio(dpr);this.r.setSize(w,h,false);for(const t of this.rt)t.setSize(Math.round(w*dpr),Math.round(h*dpr));this.over.width=w*dpr;this.over.height=h*dpr;this.cam.aspect=w/h}
  sync(){const c=this.cam;c.fov=this.fov;c.near=.05;c.far=5;let up=this.U;if(Math.abs(dot(up,this.dir))>.99995)up=this.N;c.up.set(...up);c.position.set(0,0,0);c.lookAt(...this.dir);c.updateProjectionMatrix();c.updateMatrixWorld(true);
    const e=c.matrixWorld.elements;this.uCam.value.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]);const t=Math.tan(this.fov*D/2);this.uTan.value.set(t*this.w/this.h,t);this.X=[e[0],e[1],e[2]];this.Y=[e[4],e[5],e[6]];this.tan=t}
  project(v){const z=dot(v,this.dir);if(z<=.02)return null;const k=this.h/2/this.tan/z;return[this.w/2+dot(v,this.X)*k,this.h/2-dot(v,this.Y)*k]}
  unproject(x,y){const k=this.tan*2/this.h,a=(x-this.w/2)*k,b=-(y-this.h/2)*k;return norm([0,1,2].map(i=>this.dir[i]+this.X[i]*a+this.Y[i]*b))}
  hold(id){this.extraLight=id;this.sets[id].scene.add(this.extra)}
  setLight(id){if(id===this.light)return;if(this.compare){this.light=id;return}this.other=this.light;this.light=id;this.mix=0;this.useMap(byId[id].base?id:byId[id].under)}
  // ------------------------------------------------ drawing
  drawSet(id,rt,now,time){const r=this.r,L=byId[id],s=this.sets[id];r.setRenderTarget(rt);r.clear();const asp=this.w/this.h,bid=L.base?id:L.under,m=this.useMap(bid),dim=L.scope?.42:1;
    if(m.t){this.base.u.map.value=m.t;this.base.u.dim.value=dim*(bid==='visible'?Math.max(.0,1-ss(-this.fov,-9,-2.5)):bid==='mid'||bid==='uv'||bid==='xray'?1-.8*ss(-this.fov,-24,-12):1);r.render(this.base,this.cam)}
    if((L.stars||L.scope)&&this.points){this.starU.on.value=(L.scope?.55:1)*ss(this.fov,4,16);if(this.starU.on.value>.01)r.render(this.points,this.cam)}
    if(L.scope){const u=this.sets[L.under];for(const l of u.layers)l.update(this.dir,this.fov,asp,this.h*this.dpr,now,.34);r.render(u.scene,this.cam)}
    for(const l of s.layers)l.update(this.dir,this.fov,asp,this.h*this.dpr,now,id===this.extraLight&&this.extra.visible&&this.extra.children.length?1-this.clean*.97:1);
    this.pending+=s.layers.reduce((a,l)=>a+(l.group.visible?l.pending:0),0);r.render(s.scene,this.cam);r.setRenderTarget(null)}
  frame(ms){const dt=Math.min(.1,(ms-(this.last||ms))/1000);this.last=ms;const now=performance.now(),time=(now-this.t0)/1000;
    const was=[this.N,this.E,this.U];this.clock+=dt*1000*this.rate;this.setTime();
    if(this.fov>15&&!this.fly){const d=this.dir;this.dir=norm([0,1,2].map(i=>this.N[i]*dot(d,was[0])+this.E[i]*dot(d,was[1])+this.U[i]*dot(d,was[2])))}
    if(this.fly&&this.fly.play){const F=this.fly;this.flyAt(Math.min(1,F.s+dt/F.T));if(F.s>=1){this.fly=null;F.done&&F.done()}}
    this.sync();this.pending=0;
    this.starU&&(this.starU.t.value=time,this.starU.px.value=this.dpr*Math.max(.8,Math.min(1.5,this.h/900)),this.starU.lim.value=6.4+2.2*ss(-this.fov,-70,-12));
    if(this.mix<1)this.mix=Math.min(1,this.mix+dt/1.1);
    const two=this.compare||this.mix<1;this.comp.u.zen.value.set(...this.U);this.comp.u.sun.value.set(...this.bodies[0].v);
    if(two&&this.other)this.drawSet(this.other,this.rt[0],now,time);this.drawSet(this.light,this.rt[1],now,time);
    const u=this.comp.u;u.A.value=this.rt[0].texture;u.B.value=this.rt[1].texture;u.mixv.value=two?ease(this.mix):1;u.cmp.value=this.compare?1:0;u.wipe.value=this.wipe;u.bright.value=this.bright;u.seed.value=time%10;
    const day=this.show.day?ss(this.sunAlt,-9,4)*ss(this.fov,8,30):0;u.day.value=day;this.r.render(this.comp,this.cam);
    this.letters();
    const low=this.altaz(this.dir)[0];this.gardenOn=this.show.garden?ss(this.fov,7,20)*(this.fly?ss(low,-9,-1)*.86+.14:1):0;
    if(this.gardenOn>.004&&this.garden.u.map.value){this.garden.u.on.value=this.gardenOn;this.garden.u.day.value=day;this.garden.u.t.value=time;this.garden.u.lod.value=Math.max(0,Math.log2(18*this.fov/(this.h*this.dpr))-.1);this.r.render(this.garden,this.cam)}
    this.labels(time)}
  leaf(al,az){if(al>=62)return 0;if(al<-1)return 1;if(!this.cover)return 0;const x=Math.floor((((az-60)%360+360)%360)*2),y=Math.min(213,Math.floor((62-al)*2));return this.cover[(y*720+x)*4+3]/255}
  blocked(v){if(!(this.gardenOn>.3))return false;const[al,az]=this.altaz(v);return this.leaf(al,az)>.55}
  labels(time){const c=this.ctx,k=this.dpr,W=this.w,H=this.h;c.setTransform(k,0,0,k,0,0);c.clearRect(0,0,W,H);if(!this.ready)return;const S=this.show,wide=ss(this.fov,6,14);
    const text=(s,x,y,a,f='600 14px Inter',al='left')=>{c.font=f;c.textAlign=al;c.globalAlpha=a;c.shadowColor='rgba(0,0,0,.9)';c.shadowBlur=6;c.fillText(s,x,y);c.shadowBlur=0;c.globalAlpha=1};
    c.fillStyle='#e8edf8';
    if(S.lines&&wide>0){c.lineWidth=1;c.strokeStyle='#8fb0e8';for(const q of this.info.con){c.globalAlpha=.42*wide;c.beginPath();for(const l of q[5]){let on=false;for(const p of l){const v=vec(p[0],p[1]),s=this.blocked(v)?null:this.project(v);if(!s){on=false;continue}on?c.lineTo(s[0],s[1]):c.moveTo(s[0],s[1]);on=true}}c.stroke();const v=vec(q[3],q[4]),s=this.blocked(v)?null:this.project(v);if(s&&this.fov<100)text(q[1],s[0],s[1],.75*wide,'500 14px Inter','center')}c.globalAlpha=1}
    // Sun, Moon, planets
    for(const b of this.bodies){if(this.blocked(b.v))continue;const s=this.project(b.v);if(!s||s[0]<-80||s[1]<-80||s[0]>W+80||s[1]>H+80)continue;const L=byId[this.light],vis=L.id==='visible'||L.id==='near';
      const rad=b.size?Math.max(b.name==='Moon'?7:9,b.size/2*H/this.fov):Math.max(1.4,3.4-b.mag*.42);
      if(vis){c.save();if(b.name==='Moon'){const g=c.createRadialGradient(s[0],s[1],rad,s[0],s[1],rad*4.5);g.addColorStop(0,`rgba(210,220,240,${.05+.3*b.lit})`);g.addColorStop(1,'rgba(200,215,240,0)');c.fillStyle=g;c.beginPath();c.arc(s[0],s[1],rad*4.5,0,7);c.fill();
          const sun=this.project(this.bodies[0].v),t=norm([0,1,2].map(i=>this.bodies[0].v[i]-b.v[i]*dot(this.bodies[0].v,b.v))),an=Math.atan2(-dot(t,this.Y),dot(t,this.X));c.translate(s[0],s[1]);c.rotate(an);c.fillStyle='#1a1e29';c.beginPath();c.arc(0,0,rad,0,7);c.fill();const f=1-2*b.lit;c.fillStyle='#ece8dc';c.beginPath();c.arc(0,0,rad,-Math.PI/2,Math.PI/2);c.ellipse(0,0,Math.abs(f)*rad,rad,0,Math.PI/2,-Math.PI/2,f>0);c.fill()}
        else{const R=rad*(b.name==='Sun'?5:3.2),g=c.createRadialGradient(s[0],s[1],0,s[0],s[1],R),col={Sun:'255,236,190',Mars:'255,170,120',Jupiter:'255,240,215',Saturn:'250,226,175',Venus:'255,252,240',Mercury:'230,220,210',Uranus:'190,235,240',Neptune:'160,190,255'}[b.name],p=Math.min(1,Math.max(.3,1.1-b.mag*.12));g.addColorStop(0,`rgba(${col},${p})`);g.addColorStop(.24,`rgba(${col},${p*.9})`);g.addColorStop(.42,`rgba(${col},${p*.18})`);g.addColorStop(1,`rgba(${col},0)`);c.globalCompositeOperation='lighter';c.fillStyle=g;c.beginPath();c.arc(s[0],s[1],R,0,7);c.fill()}c.restore();c.fillStyle='#e8edf8'}
      if(b.mag<6||this.fov<20)text(b.name,s[0]+rad+7,s[1]+5,.9)}
    if(S.labels&&wide>0&&this.info){const lim=this.fov>60?1.35:this.fov>30?2.4:4;for(const n of this.info.names){if(n[3]>lim)continue;const v=vec(n[1],n[2]);if(this.blocked(v))continue;const s=this.project(v);if(s)text(n[0],s[0]+9,s[1]+4,.62*wide,'500 13px Inter')}}
    if(S.labels&&this.gardenOn>.4&&this.fov>25)for(const[n,z]of[['North',0],['East',90],['South',180],['West',270]]){const s=this.project(this.fromAltaz(-2.2,z));if(s)text(n,s[0],s[1],.75,'600 14px Inter','center')}
    // where Webb has looked: small gold points
    if(S.webb&&this.webbSpots.length){const a=ss(-this.fov,-125,-95)*(this.fov>.6?1:0);if(a>.01)for(const q of this.webbSpots){if(this.blocked(q.v))continue;const s=this.project(q.v);if(!s||s[0]<-20||s[1]<-20||s[0]>W+20||s[1]>H+20)continue;const hot=this.hot===q,r=hot?8:3.6;c.globalAlpha=a*(hot?1:.85);c.fillStyle='#ffc94d';c.shadowColor='#ffb52e';c.shadowBlur=hot?18:8;c.beginPath();for(let i=0;i<6;i++){const t=i*Math.PI/3+Math.PI/6;c.lineTo(s[0]+Math.cos(t)*r,s[1]+Math.sin(t)*r)}c.closePath();c.fill();c.shadowBlur=0;c.fillStyle='#e8edf8';if(hot&&q.name)text(q.name,s[0]+15,s[1]+5,1)}c.globalAlpha=1}
    if(this.mark){const s=this.project(this.mark.v);if(s&&!(this.mark.hideBelow&&this.fov<this.mark.hideBelow)){const r=17+2*Math.sin(time*2.4);c.strokeStyle='#fff';c.lineWidth=1.8;c.globalAlpha=.95;for(let i=0;i<4;i++){c.beginPath();c.arc(s[0],s[1],r,i*Math.PI/2+.32,(i+1)*Math.PI/2-.32);c.stroke()}c.globalAlpha=1}}
    this.onLabels&&this.onLabels(c,text,time)}
  letters(){if(!(this.show.milky&&this.gal&&this.light==='visible'&&!this.compare&&this.fov>38))return;if(!this.sign){const c=document.createElement('canvas');this.sign=c;this.signT=new T.CanvasTexture(c);this.signT.colorSpace=T.NoColorSpace;this.signT.generateMipmaps=false;this.signT.minFilter=T.LinearFilter;this.signT.premultiplyAlpha=true;
      const m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:FS,fragmentShader:'uniform sampler2D t;varying vec2 u;void main(){gl_FragColor=texture2D(t,u);}',uniforms:{t:{value:this.signT}},depthTest:false,depthWrite:false,transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}));m.frustumCulled=false;this.signS=new T.Scene();this.signS.add(m)}
    const c=this.sign,k=Math.min(1.5,this.dpr);if(c.width!==Math.round(this.w*k)||c.height!==Math.round(this.h*k)){c.width=Math.round(this.w*k);c.height=Math.round(this.h*k);this.signT.dispose()}const x=c.getContext('2d');x.setTransform(k,0,0,k,0,0);x.clearRect(0,0,this.w,this.h);this.milky(x);this.signT.needsUpdate=true;this.r.render(this.signS,this.cam)}
  milky(c){ // the words follow the band of the Milky Way
    let best=-1,bv=1e9;const g=this.gal,n=g.length;for(let i=0;i<n;i++){const s=this.project(g[i]);if(!s||this.altaz(g[i])[0]<16)continue;const d=Math.hypot((s[0]-this.w/2),(s[1]-this.h*.42)*1.3);if(d<bv){bv=d;best=i}}
    if(best<0||bv>this.w*.42)return;const S='Milky Way',px=Math.max(26,this.h*.062);c.font=`400 ${px}px "Alegreya SC"`;const a=this.project(g[(best+3)%n]),b=this.project(g[(best-3+n)%n]);if(!a||!b)return;const fwd=a[0]>b[0]?1:-1;
    const pts=[];for(let i=-60;i<=60;i++){const s=this.project(g[(best+i*fwd+n*2)%n]);if(s&&this.altaz(g[(best+i*fwd+n*2)%n])[0]>4)pts.push(s)}if(pts.length<8)return;
    const L=[0];for(let i=1;i<pts.length;i++)L.push(L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));const gap=px*.36,ws=[...S].map(q=>c.measureText(q).width+gap),W=ws.reduce((p,q)=>p+q,0)-gap;if(W>L[L.length-1])return;
    let ci=0;for(let i=0;i<pts.length;i++)if(Math.hypot(pts[i][0]-this.w/2,(pts[i][1]-this.h*.42)*1.3)<=bv+1){ci=i;break}let t=Math.max(0,Math.min(L[L.length-1]-W,L[ci]-W/2));
    const at=q=>{let i=1;while(i<L.length-1&&L[i]<q)i++;const f=(q-L[i-1])/(L[i]-L[i-1]||1);return[pts[i-1][0]+(pts[i][0]-pts[i-1][0])*f,pts[i-1][1]+(pts[i][1]-pts[i-1][1])*f]};
    c.textAlign='center';c.globalAlpha=.78*ss(this.fov,38,50);[...S].forEach((q,i)=>{const m=t+(ws[i]-gap)/2,p=at(m),e=at(m+4),d=at(Math.max(0,m-4));c.save();c.translate(p[0],p[1]);c.rotate(Math.atan2(e[1]-d[1],e[0]-d[0]));c.shadowColor='rgba(0,0,0,.75)';c.shadowBlur=14;c.fillStyle='#f4f1ea';c.fillText(q,0,px*.3);c.restore();t+=ws[i]});c.globalAlpha=1;c.fillStyle='#e8edf8'}
  grab(px){ // current light without labels, for finding objects in any picture
    const rt=new T.WebGLRenderTarget(px,px,{depthBuffer:false}),b=new Uint8Array(px*px*4),L=this.rt,w=this.w,h=this.h;this.w=this.h=px/this.dpr;this.cam.aspect=1;this.sync();this.drawSet(this.light,rt,performance.now(),0);this.r.readRenderTargetPixels(rt,0,0,px,px,b);rt.dispose();this.w=w;this.h=h;this.cam.aspect=w/h;this.sync();return b}
}
