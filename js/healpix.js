// HEALPix nested geometry, used to place the survey tiles on the sky.
const JR=[2,2,2,2,3,3,3,3,4,4,4,4],JP=[1,3,5,7,0,2,4,6,1,3,5,7],H=Math.PI/2;
export function compact(n){let r=0,b=1;while(n>0){if(n%2)r+=b;n=Math.floor(n/4);b*=2}return r}
export function spread(n){let r=0,b=1;while(n>0){if(n%2)r+=b;n=Math.floor(n/2);b*=4}return r}
export const split=(o,p)=>{const n=2**o,N=n*n,f=Math.floor(p/N),q=p-f*N;return{f,x:compact(q),y:compact(Math.floor(q/2)),n}};
export const join=(o,f,x,y)=>f*4**o+spread(x)+2*spread(y);
// face + fractional position (0..1) to a unit vector
export function vec(f,x,y,out=[0,0,0]){
  const jr=JR[f]-x-y;let nr,z;
  if(jr<1){nr=jr;z=1-nr*nr/3}else if(jr>3){nr=4-jr;z=nr*nr/3-1}else{nr=1;z=(2-jr)*2/3}
  const phi=nr>1e-12?(Math.PI/4)*(JP[f]*nr+x-y)/nr:0;
  const s=nr<1?nr*Math.sqrt((2-nr*nr/3)/3):Math.sqrt(1-z*z);
  out[0]=s*Math.cos(phi);out[1]=s*Math.sin(phi);out[2]=z;return out}
export function fromVec(v){ // -> {f,x,y} fractional
  const z=v[2]/Math.hypot(v[0],v[1],v[2]),za=Math.abs(z);let t=Math.atan2(v[1],v[0])/H;t=((t%4)+4)%4;
  if(za<=2/3){const a=.5+t,b=z*.75,jp=a-b,jm=a+b,p=Math.floor(jp),m=Math.floor(jm);
    const f=p===m?(p%4)+4:(p<m?p%4:(m%4)+8);return{f,x:jm-m,y:1-(jp-p)}}
  const nt=Math.min(3,Math.floor(t)),tp=t-nt,w=Math.sqrt(3*(1-za));let jp=Math.min(1-1e-12,tp*w),jm=Math.min(1-1e-12,(1-tp)*w);
  return z>=0?{f:nt,x:1-jm,y:1-jp}:{f:nt+8,x:jp,y:jm}}
export const pix=(o,v)=>{const q=fromVec(v),n=2**o,c=a=>Math.min(n-1,Math.max(0,Math.floor(a*n)));return join(o,q.f,c(q.x),c(q.y))};
