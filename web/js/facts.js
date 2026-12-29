// Looks objects up in the public catalogues and turns the numbers into plain sentences.
const D=Math.PI/180,H0=67.66,OM=.3111,OL=1-OM,GY=977.8/H0,C=299792.458;
const E=z=>Math.sqrt(OM*(1+z)**3+OL);
export function cosmo(z){let t=0,d=0;const n=400;for(let i=0;i<n;i++){const x=z*(i+.5)/n,e=E(x);t+=1/((1+x)*e);d+=1/e}t*=z/n*GY;d*=z/n*C/H0*3.2616e-3;const age=13.79;return{ago:t,then:age-t,far:d,kly:d*1e6/(1+z)*D/3600}} // Gyr, Gyr, billion ly now, thousand ly per arcsecond
const f1=x=>x>=10?x.toFixed(1):x.toFixed(x<1?2:1);
export const bil=x=>x<.95?`${Math.round(x*1000/10)*10} million`:`${(Math.round(x*10)/10)} billion`;
const thou=n=>n.toLocaleString('en-US',{maximumSignificantDigits:n>1000?2:3});
const sep=(a,b)=>Math.hypot(((b.ra-a.ra+540)%360-180)*Math.cos(a.dec*D),b.dec-a.dec)*3600;
const get=(kind,ra,dec,r)=>fetch(`/api/look?in=${kind}&ra=${ra.toFixed(5)}&dec=${dec.toFixed(5)}&r=${r}`).then(async x=>{if(!x.ok)throw Error((await x.json()).error);return x.json()});
export const SOURCES={star:'Gaia DR3 star catalogue',photoz:'Legacy Survey, Duncan 2022',nearby:'GLADE+ galaxy catalogue',spectra:'JWST spectra, DAWN archive',simbad:'SIMBAD'};
const REACH={star:.6,photoz:.9,nearby:2.5,spectra:.6,simbad:1.5};
// every catalogue, for everything in view, matched by position
export async function lookAll(objs,ra,dec,r,on){const res={};let left=Object.keys(SOURCES).length;
  await Promise.all(Object.keys(SOURCES).map(async k=>{try{const l=await get(k,ra,dec,r);res[k]=l;
    for(const c of l){let b=null,bd=1e9;for(const o of objs){const d=sep(o,c),lim=REACH[k]+Math.min(1.2,o.a*o.scale*.8);if(d<lim&&d<bd){bd=d;b=o}}if(b&&(!b.facts[k]||bd<b.facts[k].d))b.facts[k]={...c,d:bd}}}catch(e){res[k]=null}on(--left,res)}));return res}
const soon=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error('slow')),ms))]);
export async function lookOne(ra,dec,r){const facts={},down=[];await Promise.all(Object.keys(SOURCES).map(async k=>{try{const l=(await soon(get(k,ra,dec,Math.max(r,REACH[k])),7000)).sort((a,b)=>k==='simbad'?(b.papers||0)-(a.papers||0):a.sep-b.sep);if(l.length)facts[k]=l[0]}catch(e){down.push(k)}}));return{facts,down}}
export function best(f){ // what is known about it, most reliable first
  const s=f.star,isStar=s&&((s.plx>0&&s.eplx&&s.plx/s.eplx>4)||(s.pm&&s.epm&&s.pm/s.epm>6&&s.pm>1.5));
  if(isStar||/^(\*|.*\*|WD|Star)/.test(f.simbad?.type||'')&&!f.spectra){const o={kind:'star',src:s?'star':'simbad'};const p=s?.plx/s?.eplx>3?s.plx:f.simbad?.plx;if(p>0)o.ly=3261.6/p;if(s?.plx&&s.plx/s.eplx>3)o.range=[3261.6/(s.plx+s.eplx),3261.6/(s.plx-s.eplx)];return o}
  if(f.spectra?.z>0)return{kind:'galaxy',z:f.spectra.z,sure:'measured from its spectrum',src:'spectra'};
  if(f.simbad?.z>.0005)return{kind:'galaxy',z:f.simbad.z,sure:'published',src:'simbad'};
  if(f.photoz&&f.photoz.z>0)return{kind:'galaxy',z:f.photoz.z,ez:f.photoz.ez,sure:'estimated from its colours',src:'photoz'};
  if(f.nearby?.z>0)return{kind:'galaxy',z:f.nearby.z,sure:'from the GLADE+ list',src:'nearby'};
  return{kind:null}}
const nice=n=>{if(!n)return'';n=n.replace(/^NAME /,'').replace(/^M +(\d)/,'Messier $1').replace(/^\* /,'');return/^(Messier|NGC|IC|Crab|[A-Z][a-z]{3,})/.test(n)&&!/^(Gaia|LEDA|SDSS|WISE|TYC|UCAC)/.test(n)?n:''};
const KIND={QSO:'Quasar',ClG:'Galaxy cluster',Neb:'Nebula',HII:'Glowing gas cloud',SNR:'Exploded star',PN:'Dying star',GlC:'Star cluster',OpC:'Star cluster','Cl*':'Star cluster',PaG:'Two galaxies',IG:'Galaxies colliding',Psr:'Pulsar',BH:'Black hole'};
// title, one big fact, up to three plain lines, and the raw numbers for anyone who wants them
export function describe(o){if(o.lm){const f=o.facts.simbad,m=[];if(f?.papers)m.push(['Papers',thou(f.papers)]);if(f?.name)m.push(['Listed as',nice(f.name)||f.name]);m.push(['Position',`${o.ra.toFixed(4)}, ${o.dec.toFixed(4)}`]);return{title:o.lm.name,big:o.lm.far,sub:'',lines:[o.lm.line,o.con?`In ${o.con}`:''].filter(Boolean),more:m,src:f?[SOURCES.simbad]:[],b:{kind:null},short:''}}
  const f=o.facts,b=best(f),more=[],lines=[];let big='',sub='';const known=nice(f.simbad?.name);let title=known||KIND[f.simbad?.type]||'';const px=o.a?Math.sqrt(o.n/(Math.PI*Math.max(.15,o.b/o.a)))*2*o.scale:0;
  if(b.kind==='star'){title=title||'Star';if(b.ly){big=`${thou(b.ly)} light years`;sub='away, in our own galaxy'}else{big='In our own galaxy'}const c=f.star?.color;if(c!=null)lines.push(c<.6?'Hotter than the Sun':c<1?'Like the Sun':'Cooler than the Sun');if(b.range)more.push(['Range',`${thou(b.range[0])} to ${thou(b.range[1])} ly`]);if(f.star?.teff)more.push(['Surface',`${thou(f.star.teff-273)} °C`])}
  else if(b.kind==='galaxy'){const c=cosmo(b.z);title=title||'Galaxy';big=`${bil(c.ago)} years ago`;sub='We see it as it was then';if(c.ago>4.6)lines.push('Before Earth existed');else if(c.ago<.23&&c.ago>.067)lines.push('When dinosaurs were alive');lines.push(`Now ${bil(c.far)} light years away`);if(px)lines.push(`About ${thou(Math.round(px*c.kly)*1000)} light years wide`);
    if(b.ez){const l=cosmo(Math.max(.001,b.z-b.ez)),h=cosmo(b.z+b.ez);more.push(['Range',`${bil(l.ago)} to ${bil(h.ago)} years`])}more.push(['Universe then',`${bil(c.then)} years old`],['Redshift',b.z.toFixed(b.src==='photoz'?2:4)],['Distance',b.sure])}
  else if(o.loading){title='Looking it up'}else if(o.a){title=title||'Probably a galaxy';big='Distance not measured yet'}else if(!title){const all=o.down?.length>=Object.keys(SOURCES).length;title=o.in?`Part of the ${o.in.name.replace(/^The /,'')}`:o.con?`Patch of sky in ${o.con}`:'Patch of sky';if(o.in)big=o.in.far+' away';lines.push(all?'The star and galaxy lists are not answering right now':'No star or galaxy is listed at this exact point')}
  if(f.simbad?.papers)more.push(['Papers',thou(f.simbad.papers)]);for(const n of[f.simbad?.name,f.nearby?.name,f.star?.id])if(n&&n!==title)more.push(['Listed as',n]);const m=f.star?.mag??f.photoz?.mag??f.nearby?.mag;if(m)more.push(['Magnitude',m.toFixed(1)]);more.push(['Position',`${o.ra.toFixed(4)}, ${o.dec.toFixed(4)}`]);
  return{title,big,sub,lines,more,src:Object.keys(f).map(k=>SOURCES[k]),b,short:b.kind==='galaxy'?`${bil(cosmo(b.z).ago)} years`:b.kind==='star'&&b.ly?`${thou(b.ly)} light years`:b.kind==='star'?'Star':''}}
