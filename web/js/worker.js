// Turns telescope pixels into: a colour picture, the same picture without noise, a list of objects, and 3D particles.
const D=Math.PI/180;
function fits(buf){ // every 2D image in the file
  const out=[],dv=new DataView(buf);let p=0;
  while(p+2880<=buf.byteLength){
    const h={};let end=false;
    while(!end&&p+2880<=buf.byteLength){const s=new TextDecoder('latin1').decode(new Uint8Array(buf,p,2880));p+=2880;
      for(let i=0;i<36;i++){const c=s.substr(i*80,80),k=c.slice(0,8).trim();if(k==='END'){end=true;break}
        if(c[8]!=='=')continue;let v=c.slice(10);v=v.trimStart().startsWith("'")?v.slice(v.indexOf("'")+1).split("'")[0].trim():v.split('/')[0].trim();h[k]=v}}
    if(!end)break;
    const n=k=>parseFloat(h[k]),bp=n('BITPIX'),na=n('NAXIS')||0;let len=na?Math.abs(bp)/8:0;for(let i=1;i<=na;i++)len*=n('NAXIS'+i);len=(len+(n('PCOUNT')||0))*(n('GCOUNT')||1)||0;
    if(na===2&&(bp===-32||bp===-64||bp===16)&&p+len<=buf.byteLength){
      const w=n('NAXIS1'),H=n('NAXIS2'),a=new Float32Array(w*H),z=n('BZERO')||0,sc=n('BSCALE')||1;
      for(let i=0;i<a.length;i++)a[i]=(bp===-32?dv.getFloat32(p+i*4):bp===-64?dv.getFloat64(p+i*8):dv.getInt16(p+i*2))*sc+z;
      const pc=(i,j)=>n(`CD${i}_${j}`)||(h['CD1_1']!==undefined?0:(h[`PC${i}_${j}`]!==undefined?n(`PC${i}_${j}`):(i===j?1:0))*n('CDELT'+i));
      out.push({w,h:H,a,filter:(h.FILTER||'').toLowerCase(),name:(h.EXTNAME||'').toUpperCase(),wcs:{ra:n('CRVAL1'),dec:n('CRVAL2'),x:n('CRPIX1'),y:n('CRPIX2'),a:pc(1,1),b:pc(1,2),c:pc(2,1),d:pc(2,2)}})}
    p+=Math.ceil(len/2880)*2880}
  return out}
function toSky(W,x,y){ // 0-based pixel, row 0 at the bottom
  const u=x+1-W.x,v=y+1-W.y,X=(W.a*u+W.b*v)*D,Y=(W.c*u+W.d*v)*D,d0=W.dec*D,q=Math.cos(d0)-Y*Math.sin(d0);
  return[W.ra+Math.atan2(X,q)/D,Math.atan2(Math.sin(d0)+Y*Math.cos(d0),Math.hypot(X,q))/D]}
function blur(a,w,h,s){const r=Math.max(1,Math.ceil(s*2.6)),k=[];let t=0;for(let i=-r;i<=r;i++){const g=Math.exp(-i*i/(2*s*s));k.push(g);t+=g}for(let i=0;i<k.length;i++)k[i]/=t;
  const b=new Float32Array(a.length),c=new Float32Array(a.length);
  for(let y=0;y<h;y++){const o=y*w;for(let x=0;x<w;x++){let v=0;for(let i=-r;i<=r;i++){const X=x+i;v+=k[i+r]*a[o+(X<0?0:X>=w?w-1:X)]}b[o+x]=v}}
  for(let y=0;y<h;y++){const o=y*w;for(let i=-r;i<=r;i++){const Y=y+i,q=(Y<0?0:Y>=h?h-1:Y)*w,g=k[i+r];for(let x=0;x<w;x++)c[o+x]+=g*b[q+x]}}
  return c}
function stats(a,ok,step=1){const s=[];for(let i=0;i<a.length;i+=step)if(!ok||ok[i])s.push(a[i]);if(s.length<20)return[0,1];const f=Float32Array.from(s).sort();let m=f[f.length>>1];
  let lo=f[0],q=f[Math.floor(f.length*.16)];let sg=(m-q)||1e-9;return[m,sg]} // lower half only: not fooled by objects
function background(a,ok,w,h){ // slow change across the picture, from a coarse grid of medians
  const G=64,gw=Math.max(2,Math.round(w/G)),gh=Math.max(2,Math.round(h/G)),g=new Float32Array(gw*gh);const all=stats(a,ok,7)[0];
  for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){const s=[];for(let y=Math.floor(j*h/gh);y<(j+1)*h/gh;y+=2)for(let x=Math.floor(i*w/gw);x<(i+1)*w/gw;x+=2)if(ok[y*w+x])s.push(a[y*w+x]);
    if(s.length<60)g[j*gw+i]=all;else{s.sort((p,q)=>p-q);g[j*gw+i]=s[Math.floor(s.length*.42)]}}
  const m=g.slice();for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){const s=[];for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){const X=i+u,Y=j+v;if(X>=0&&Y>=0&&X<gw&&Y<gh)s.push(g[Y*gw+X])}s.sort((p,q)=>p-q);m[j*gw+i]=s[s.length>>1]}
  const o=new Float32Array(a.length);for(let y=0;y<h;y++){let v=(y+.5)*gh/h-.5;v=Math.max(0,Math.min(gh-1.001,v));const j=v|0,f=v-j;for(let x=0;x<w;x++){let u=(x+.5)*gw/w-.5;u=Math.max(0,Math.min(gw-1.001,u));const i=u|0,e=u-i,k=j*gw+i;o[y*w+x]=(m[k]*(1-e)+m[k+1]*e)*(1-f)+(m[k+gw]*(1-e)+m[k+gw+1]*e)*f}}
  return o}
const wl=f=>{const m=/f(\d{3,4})/.exec(f);return m?+m[1]/100:0};

function picture(B,w,h,wcs,opt){ // B=[red,green,blue] Float32 planes
  const n=w*h,ok=new Uint8Array(n),part=new Uint8Array(n),two=B.map(b=>b!==null);
  for(let i=0;i<n;i++){let c=0;for(const b of B)if(Number.isFinite(b[i])&&b[i]!==0)c++;ok[i]=c>=1?1:0;part[i]=c&&c<3?1:0}
  let good=0;for(let i=0;i<n;i++)good+=ok[i];if(good<n*.02)return null;
  const P=B.map(b=>{const a=Float32Array.from(b,v=>Number.isFinite(v)?v:0),g=background(a,ok,w,h);for(let i=0;i<n;i++)a[i]=(ok[i]&&b[i]!==0)?a[i]-g[i]:0;return a});
  const full=ok.map((v,i)=>v&&!part[i]?1:0),sg=P.map(p=>stats(p,full,5)[1]);
  // gaps between the detector chips: one or two colours are missing, so carry the brightness over from the others
  for(let i=0;i<n;i++)if(part[i]){let v=0,c=0;for(let k=0;k<3;k++)if(P[k][i]!==0){v+=P[k][i]/sg[k];c++}v/=c||1;for(let k=0;k<3;k++)if(P[k][i]===0)P[k][i]=v*sg[k]}
  // detection picture: every colour weighted by how clean it is
  const det=new Float32Array(n);for(let k=0;k<3;k++){const q=1/sg[k];for(let i=0;i<n;i++)det[i]+=P[k][i]*q}
  const S=blur(det,w,h,1.4),[m0,s0]=stats(S,ok,3);const lab=new Int32Array(n),st=new Int32Array(n),low=m0+1.9*s0,high=m0+(opt.high||6)*s0;let N=0;const objs=[],rn=new Float32Array(n);
  const wb=opt.wb||[1,1,1];
  for(let i0=0;i0<n;i0++){if(lab[i0]||S[i0]<low||!ok[i0])continue;let sp=0,cnt=0,mx=0,mi=0;const id=++N;st[sp++]=i0;lab[i0]=id;const px=[];
    while(sp){const i=st[--sp];px.push(i);cnt++;if(S[i]>mx){mx=S[i];mi=i}const x=i%w;
      for(const j of[x?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<n&&!lab[j]&&S[j]>=low&&ok[j]){lab[j]=id;st[sp++]=j}}
    if(mx<high||cnt<14){for(const i of px)lab[i]=-1;continue}
    objs.push({id,px,mx})}
  // split blends: separate peaks with a clear dip between them
  const S3=blur(det,w,h,2.4),list=[];
  for(const o of objs){const pk=[];if(o.px.length>90)for(const i of o.px){const v=S3[i],x=i%w,y=i/w|0;if(x<3||y<3||x>w-4||y>h-4||v<high*.8)continue;let t=true;for(let dy=-3;dy<=3&&t;dy++)for(let dx=-3;dx<=3;dx++)if((dx||dy)&&S3[i+dy*w+dx]>v){t=false;break}if(t)pk.push([x,y,v])}
    pk.sort((a,b)=>b[2]-a[2]);const keep=[];
    for(const p of pk.slice(0,60)){let t=true;for(const q of keep){const L=Math.hypot(p[0]-q[0],p[1]-q[1]);if(L<5){t=false;break}let mn=1e9;for(let s=0;s<=1;s+=1/Math.min(60,L)){mn=Math.min(mn,S3[Math.round(q[1]+(p[1]-q[1])*s)*w+Math.round(q[0]+(p[0]-q[0])*s)])}if(mn>.62*p[2]){t=false;break}}if(t)keep.push(p)}
    if(keep.length<2){list.push(o.px);continue}
    const parts=keep.map(()=>[]);for(const i of o.px){const x=i%w,y=i/w|0;let b=0,bv=1e9;for(let k=0;k<keep.length;k++){const d=((x-keep[k][0])**2+(y-keep[k][1])**2)/Math.pow(keep[k][2],1.35);if(d<bv){bv=d;b=k}}parts[b].push(i)}const ok2=parts.filter(p=>p.length>=10).sort((a,b)=>b.length-a.length);ok2.slice(1).forEach(p=>{if(p.length<ok2[0].length*.35)(ok2[0].fill2=ok2[0].fill2||[]).push(...p)});for(const p of ok2)list.push(p)}
  const res=[];
  const mask=new Float32Array(n);
  for(const px of list){let f=0,X=0,Y=0,mx=0;const c=[0,0,0];for(const i of px){const v=Math.max(S[i]-m0,0);f+=v;X+=v*(i%w);Y+=v*(i/w|0);mx=Math.max(mx,S[i]);for(let k=0;k<3;k++)c[k]+=P[k][i]}
    X/=f;Y/=f;const cn=c.map((v,k)=>v/(sg[k]*Math.sqrt(px.length)));const sn=[...cn].sort((a,b)=>b-a);
    const fl=c.map((v,k)=>v*(opt.bal?opt.bal[k]:1)),fs=[...fl].sort((a,b)=>b-a);
    if(opt.reject&&fl[0]!==fs[0]&&fs[0]>2.6*Math.max(fs[1],0)&&!(px.length<40&&sn[1]>5))continue; // only in one of the shorter filters: a cosmic ray or stray light
    if(px.length>260&&(mx-m0)/s0<13)continue;if(opt.reject&&px.length>150){let A=0,B=0,Q=0;for(const i of px){const x=i%w-X,y=(i/w|0)-Y;A+=x*x;B+=y*y;Q+=x*y}A/=px.length;B/=px.length;Q/=px.length;const t=(A+B)/2,r=Math.hypot((A-B)/2,Q);if(t+r>196&&(t-r)/(t+r)<.04)continue} // big, faint and shapeless: stray light
    let xx=0,yy=0,xy=0;for(const i of px){const v=Math.max(S[i]-m0,0),dx=i%w-X,dy=(i/w|0)-Y;xx+=v*dx*dx;yy+=v*dy*dy;xy+=v*dx*dy}xx/=f;yy/=f;xy/=f;
    const t=(xx+yy)/2,r=Math.hypot((xx-yy)/2,xy),a=Math.sqrt(Math.max(t+r,.3)),b=Math.sqrt(Math.max(t-r,.2)),th=.5*Math.atan2(2*xy,xx-yy),[ra,dec]=toSky(wcs,X,Y);
    for(const i of px)mask[i]=1;
    res.push({x:X,y:Y,a,b,th,n:px.length,px,snr:mx/s0,flux:c,ra:((ra%360)+360)%360,dec,edge:X<4||Y<4||X>w-5||Y>h-5})}
  // colour balance so an average galaxy looks neutral, fixed by the first tile
  let bal=opt.bal;if(!bal){const R=[],Bk=[];for(const o of res)if(o.snr>12&&o.flux.every(v=>v>0)){R.push(o.flux[0]/o.flux[1]);Bk.push(o.flux[2]/o.flux[1])}const md=a=>{a.sort((p,q)=>p-q);return a.length>4?a[a.length>>1]:1};const cl=v=>Math.min(3.5,Math.max(.3,v));bal=opt.plain?[1,1,1]:[1/cl(md(R)),1,1/cl(md(Bk))*.94]}
  const soft=opt.soft||(()=>{const I=new Float32Array(n);for(let i=0;i<n;i++)I[i]=(P[0][i]*bal[0]+P[1][i]+P[2][i]*bal[2])/3;return stats(I,ok,5)[1]})();
  const top=opt.top||300,kn=1/Math.asinh(top/2.2),raw=new Uint8Array(n*4),cl=new Uint8Array(n*4);
  let M=blur(mask,w,h,2.2);for(let i=0;i<n;i++)M[i]=Math.min(1,M[i]*2.4);M=blur(M,w,h,1.3);
  const sm=P.map(p=>blur(p,w,h,.75)),sm2=P.map(p=>blur(p,w,h,1.6));
  const put=(o,i,r,g,b,lift,al,sat)=>{r=r*bal[0]/soft;g=g/soft;b=b*bal[2]/soft;if(part[i]){r=g=b=(r+g+b)/3}else if(!opt.plain||opt.reject){const lo=Math.min(r,b),hi=Math.max(r,b);if(g>hi)g=hi+(g-hi)*.18;else if(g<lo)g=lo-(lo-g)*.18}let I=(r+g+b)/3+lift;if(I<=0){o[i*4+3]=al;return}const f=Math.asinh(I/2.2)*kn/I;let R=(r+lift)*f,G=(g+lift)*f,Bb=(b+lift)*f;const l=(R+G+Bb)/3;R=l+(R-l)*sat;G=l+(G-l)*sat;Bb=l+(Bb-l)*sat;const q=Math.max(R,G,Bb);if(q>1){const k=Math.min(1,(q-1)*.9);R=(R/q)*(1-k)+k;G=(G/q)*(1-k)+k;Bb=(Bb/q)*(1-k)+k}o[i*4]=Math.max(0,R)*255;o[i*4+1]=Math.max(0,G)*255;o[i*4+2]=Math.max(0,Bb)*255;o[i*4+3]=al};
  for(let i=0;i<n;i++){if(!ok[i]){put(raw,i,0,0,0,.55,255,1);cl[i*4+3]=255;continue}put(raw,i,P[0][i],P[1][i],P[2][i],.55,255,1.0);
    const s=S[i]/s0,t=Math.min(1,Math.max(0,(s-3)/14)),mix=k=>sm2[k][i]*(1-t)+sm[k][i]*t;let e=M[i];if(opt.reject&&s<30){const r=sm2[0][i]*bal[0],g=sm2[1][i],b=sm2[2][i]*bal[2];if((g>r&&g>b&&g>2.8*Math.max(r,b))||(b>g&&b>r&&b>2.8*Math.max(r,g)))e=0}{const r=sm2[0][i]*bal[0],g=sm2[1][i],b=sm2[2][i]*bal[2],m=Math.max(r,g,b),lo=r+g+b-m-Math.min(r,g,b);if(opt.reject&&m!==r&&m>soft*1.2&&m>2.1*Math.max(lo,soft*.3)){const l=(raw[i*4]+raw[i*4+1]+raw[i*4+2])/3*.8;raw[i*4]=raw[i*4+1]=raw[i*4+2]=l}}const q=Math.max(0,(mix(0)*bal[0]+mix(1)+mix(2)*bal[2])/3/soft-.35);
    if(e>.004&&q>0)put(cl,i,mix(0)*e,mix(1)*e,mix(2)*e,0,255,1.12);else cl[i*4+3]=255}
  // little particle recipe per object is built later from the clean picture
  return{w,h,raw,clean:cl,wcs,bal,soft,objs:res}}

let store=new Map();
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647},gs=()=>Math.sqrt(-2*Math.log(rnd()+1e-12))*Math.cos(6.2831853*rnd());
function shape(T,o){ // tilt of the disc from the outline of the whole galaxy, not from its brightest arm
  if(o.sh)return o.sh;const w=T.w;let X=0,Y=0;for(const i of o.px){X+=i%w;Y+=i/w|0}X/=o.px.length;Y/=o.px.length;let xx=0,yy=0,xy=0;for(const i of o.px){const x=i%w-X,y=(i/w|0)-Y;xx+=x*x;yy+=y*y;xy+=x*y}const n=o.px.length;xx/=n;yy/=n;xy/=n;const t=(xx+yy)/2,r=Math.hypot((xx-yy)/2,xy);
  return o.sh={q:Math.max(.16,Math.min(.98,Math.sqrt(Math.max(.02,(t-r)/(t+r))))),th:.5*Math.atan2(2*xy,xx-yy),R:2*Math.sqrt(t+r)}}
// where a neighbour sits on top of a galaxy, borrow the matching patch from the opposite side
function whole(T,o){if(o.W)return o.W;const P=[...o.px],C=[...o.px];if(o.a>5&&o.px.length>300){const own=new Set(o.px),w=T.w,{q,th,R}=shape(T,o),c=Math.cos(th),s=Math.sin(th),m=Math.ceil(R);
  for(let dy=-m;dy<=m;dy++)for(let dx=-m;dx<=m;dx++){const X=Math.round(o.x)+dx,Y=Math.round(o.y)+dy,i=Y*w+X;if(X<0||Y<0||X>=w||Y>=T.h||own.has(i))continue;const u=dx*c+dy*s,v=(-dx*s+dy*c)/q;if(Math.hypot(u,v)>R*1.12)continue;
   for(let k=0;k<44;k++){const a=k===0?Math.PI:(k%2?1:-1)*Math.ceil(k/2)*.14,U=u*Math.cos(a)-v*Math.sin(a),V=(u*Math.sin(a)+v*Math.cos(a))*q,x=Math.round(o.x+U*c-V*s),y=Math.round(o.y+U*s+V*c),J=y*w+x;if(x>=0&&x<w&&own.has(J)){P.push(i);C.push(J);break}}}}if(o.a>5&&o.px.length>300){ // dark cuts through the galaxy (gaps between detector chips): borrow from the same distance out, further round
   const w=T.w,k0=T.clean,{q,th,R}=shape(T,o),c=Math.cos(th),s=Math.sin(th),own=new Set(o.px),L=i=>k0[i*4]+k0[i*4+1]+k0[i*4+2];for(let n=0;n<o.px.length;n++){const i=o.px[n],dx=i%w-o.x,dy=(i/w|0)-o.y,u=dx*c+dy*s,v=(-dx*s+dy*c)/q;if(Math.hypot(u,v)>R)continue;const got=[];for(let k=1;k<9;k++){const a=k*.698,U=u*Math.cos(a)-v*Math.sin(a),V=(u*Math.sin(a)+v*Math.cos(a))*q,J=Math.round(o.y+U*s+V*c)*w+Math.round(o.x+U*c-V*s);if(own.has(J))got.push(J)}if(got.length<4)continue;got.sort((a,b)=>L(a)-L(b));const m=got[got.length>>1];if(L(i)<L(m)*.42)C[n]=m}}return o.W={P,C}}
function emit(T,o,k,n,hero,pos,col,who){const{w,clean}=T,{P:PX,C:CX}=whole(T,o),cdf=new Float32Array(PX.length),lum=i=>Math.sinh((clean[i*4]+clean[i*4+1]+clean[i*4+2])/765*3.2)/12.2;let t=0,sharp=null;const{q,th,R}=shape(T,o),big=o.a>3.2;
  if(o.a>5){const r=Math.max(2,Math.round(R*.17)),m0=R*1.6,x0=Math.max(0,Math.floor(o.x-m0)),x1=Math.min(w,Math.ceil(o.x+m0)),y0=Math.max(0,Math.floor(o.y-m0)),y1=Math.min(T.h,Math.ceil(o.y+m0)),W=x1-x0,h=y1-y0,m=new Float32Array(W*h);for(let q=0;q<PX.length;q++){const i=PX[q],x=i%w-x0,y=(i/w|0)-y0;if(x>=0&&y>=0&&x<W&&y<h)m[y*W+x]=lum(CX[q])}const bl=blur(m,W,h,r),fi=blur(m,W,h,.7);sharp=i=>{const x=i%w-x0,y=(i/w|0)-y0;if(x<0||y<0||x>=W||y>=h)return 0;const k=y*W+x;return Math.max(0,fi[k]+3*(fi[k]-bl[k]))}}
  PX.forEach((i,j)=>{const l=lum(CX[j]);t+=sharp?Math.pow(sharp(i),.8)+l*.10:l+.003;cdf[j]=t});
  const inc=Math.acos(q),c=Math.cos(th),s=Math.sin(th),sgn=(Math.floor(o.x*7+o.y*13)%2)?1:-1,avg=[0,1,2].map(k=>o.px.reduce((a,i)=>a+clean[i*4+k]*clean[i*4+1],0)/Math.max(1,o.px.reduce((a,i)=>a+clean[i*4+1],0))),aL=(avg[0]+avg[1]+avg[2])/3+4,mean=o.px.reduce((a,i)=>a+clean[i*4]+clean[i*4+1]+clean[i*4+2]+3,0)/3,tone=hero?38:Math.min(330,mean/n);
  for(let m=0;m<n;m++){const v=rnd()*t;let lo=0,hi=cdf.length-1;while(lo<hi){const M=(lo+hi)>>1;if(cdf[M]<v)lo=M+1;else hi=M}const at=PX[lo],i=CX[lo],dx=at%w-o.x+gs()*.62,dy=(at/w|0)-o.y+gs()*.62,u=dx*c+dy*s,y=-dx*s+dy*c,rr=Math.hypot(u,y/q);if(big&&rnd()>Math.max(0,Math.min(1,(R*1.16-rr)/(R*.62))))continue;let z;
    if(!big)z=gs()*(o.a+o.b)*.5;else if(rnd()<Math.exp(-rr/(R*.16))*.8)z=gs()*Math.min(rr*.8+.6,R*.2);else if(q<.32){z=gs()*R*.42;const e=Math.hypot(u,z)/R;if(rnd()<(e-.45)*1.7)continue}else z=sgn*y/q*Math.sin(inc)+gs()*R*.035;
    pos.push(dx,dy,z);const l0=(clean[i*4]+clean[i*4+1]+clean[i*4+2])/3+4,mx=l0/(l0+38),r0=clean[i*4]*mx+avg[0]*l0/aL*(1-mx),g0=clean[i*4+1]*mx+avg[1]*l0/aL*(1-mx),b0=clean[i*4+2]*mx+avg[2]*l0/aL*(1-mx),L=l0,g=tone/L,S=hero?1.35:1.1;col.push(Math.max(0,L+(r0-L)*S)*g,Math.max(0,L+(g0-L)*S)*g,Math.max(0,L+(b0-L)*S)*g);who.push(k)}}
const pack=(p,c,w)=>({pos:Float32Array.from(p),col:Float32Array.from(c),who:Uint16Array.from(w)});
function particles(id,budget){const T=store.get(id);if(!T)return null;const wt=T.objs.map(o=>Math.pow(o.n,.72)),tot=wt.reduce((a,b)=>a+b,0),p=[],c=[],w=[];T.objs.forEach((o,k)=>emit(T,o,k,Math.max(40,Math.min(60000,Math.round(budget*wt[k]/tot))),false,p,c,w));return pack(p,c,w)}
function one(id,x,y,n){const T=store.get(id);if(!T)return null;const k=T.objs.findIndex(o=>Math.abs(o.x-x)<.02&&Math.abs(o.y-y)<.02);if(k<0)return null;const p=[],c=[],w=[];emit(T,T.objs[k],k,n,true,p,c,w);return pack(p,c,w)}

onmessage=e=>{const m=e.data;try{
  if(m.do==='particles'||m.do==='one'){const r=m.do==='one'?one(m.tile,m.x,m.y,m.n):particles(m.tile,m.budget);postMessage({job:m.job,ok:true,r},r?[r.pos.buffer,r.col.buffer,r.who.buffer]:[]);return}
  if(m.do==='forget'){store.clear();return}
  let B,w,h,wcs,opt=m.opt||{};
  if(m.do==='fits'){const im=fits(m.buf).filter(i=>i.name!=='WHT'&&i.w>8);if(!im.length)throw Error('No picture in the file');const by=[...im].sort((a,b)=>wl(b.filter)-wl(a.filter));({w,h,wcs}=im[0]);const s=by.filter(i=>i.w===w&&i.h===h);
    B=s.length>=3?[s[0].a,s[Math.floor(s.length/2)].a,s[s.length-1].a]:s.length===2?[s[0].a,s[0].a.map((v,i)=>(v+s[1].a[i])/2),s[1].a]:[s[0].a,s[0].a,s[0].a];opt={reject:s.length>=3,...opt}}
  else{ // 8-bit picture, rows top to bottom
    const d=m.rgba;w=m.w;h=m.h;wcs=m.wcs;B=[0,1,2].map(k=>{const a=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=((h-1-y)*w+x)*4;let v=d[i+k]/255;if(d[i+3]<128){a[y*w+x]=NaN;continue}a[y*w+x]=Math.sinh(v*2.6)/6.7+1e-6}return a});opt={plain:true,reject:true,...opt}}
  const r=picture(B,w,h,wcs,opt);if(!r){postMessage({job:m.job,ok:true,r:null});return}
  store.set(m.tile,{w:r.w,h:r.h,objs:r.objs,clean:r.clean});
  postMessage({job:m.job,ok:true,r:{...r,objs:r.objs.map(({px,...o})=>o)}})
 }catch(x){postMessage({job:m.job,ok:false,error:String(x.message||x)})}};
