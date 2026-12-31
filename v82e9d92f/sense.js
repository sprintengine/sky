// Which way the phone is pointing, and what its camera sees.
import * as T from 'three';
const D=Math.PI/180,Z=new T.Vector3(0,0,1),X=new T.Vector3(1,0,0),wrap=a=>((a+540)%360+360)%360-180;
export class Sense{
  constructor(){this.on=false;this.compass=false;this.fix=null;this.off=null;this.decl=0;this.yaw=0;this.pitch=0;this.raw=new T.Quaternion();this.q=new T.Quaternion();this.fresh=true;this.seen=0}
  // iPhones ask for permission, and only from inside a tap
  static async allow(){const E=window.DeviceOrientationEvent;if(typeof E?.requestPermission==='function')try{await E.requestPermission()}catch{}}
  start(){const abs='ondeviceorientationabsolute'in window;if(abs)addEventListener('deviceorientationabsolute',e=>{if(e.alpha!=null){this.abs=true;this.read(e,true)}});addEventListener('deviceorientation',e=>{if(!this.abs)this.read(e,e.absolute===true&&e.webkitCompassHeading==null)});
    return new Promise(ok=>{const t=performance.now(),i=setInterval(()=>{if(this.on||performance.now()-t>1800){clearInterval(i);ok(this.on)}},60)})}
  read(e,north){if(e.alpha==null||e.beta==null||e.gamma==null)return;this.on=true;this.seen=performance.now();const q=this.raw.setFromEuler(new T.Euler(e.beta*D,e.gamma*D,e.alpha*D,'ZXY'));
    if(north){this.compass=true;this.fix=0;return}
    // iPhone: the gyroscope is steady but does not know north. The compass does, and reads true while the phone is held flat enough
    // for its top edge to point somewhere, so that is when north is learnt. The gyroscope keeps it while the phone is raised.
    if(e.webkitCompassHeading!=null&&e.webkitCompassHeading>=0){const y=new T.Vector3(0,1,0).applyQuaternion(q),up=new T.Vector3(0,0,1).applyQuaternion(q).z;this.off=e.webkitCompassAccuracy;if(Math.hypot(y.x,y.y)>.5&&up>.1&&this.off>=0){const d=e.webkitCompassHeading-Math.atan2(y.x,y.y)/D;this.n=(this.n||0)+1;this.fix=this.fix==null?wrap(d):wrap(this.fix+wrap(d-this.fix)*Math.max(.02,1/this.n));this.compass=true}}}
  // the camera's direction and its upright, as [east, north, up]
  pose(dt){const turn=(screen.orientation?.angle??window.orientation??0)*D,t=new T.Quaternion().setFromAxisAngle(Z,-((this.fix||0)+(this.compass?this.decl:0)+this.yaw)*D).multiply(this.raw).multiply(new T.Quaternion().setFromAxisAngle(Z,-turn)).multiply(new T.Quaternion().setFromAxisAngle(X,this.pitch*D));
    if(this.fresh){this.q.copy(t);this.fresh=false}else{const a=this.q.angleTo(t)/D;this.q.slerp(t,1-Math.exp(-dt*(5+45*Math.min(1,a/3))))} // still when held still, quick when turned
    const d=new T.Vector3(0,0,-1).applyQuaternion(this.q),u=new T.Vector3(0,1,0).applyQuaternion(this.q);return{dir:[d.x,d.y,d.z],up:[u.x,u.y,u.z]}}
}
export class Eye{
  constructor(video,long){this.v=video;this.long=long;this.on=false}
  async start(){if(!navigator.mediaDevices?.getUserMedia)return false;try{const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}}});this.s=s;this.v.srcObject=s;await this.v.play();this.on=true;s.getVideoTracks()[0].onended=()=>{this.on=false}}catch{this.stop()}return this.on}
  stop(){this.s?.getTracks().forEach(t=>t.stop());this.s=null;this.v.srcObject=null;this.on=false}
  wake(){if(this.on&&this.v.paused)this.v.play().catch(()=>{})}
  // how many degrees of sky the screen covers from top to bottom, with the picture filling the screen
  fov(W,H){let w=this.on&&this.v.videoWidth||0,h=this.on&&this.v.videoHeight||0;if(!w)[w,h]=H>W?[3,4]:[4,3];const f=Math.max(w,h)/2/Math.tan(this.long*D/2)*Math.max(W/w,H/h);return 2*Math.atan(H/2/f)/D}
}
