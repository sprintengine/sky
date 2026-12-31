// Where files and telescope pictures come from. On the computer everything goes through sky.py, which keeps copies.
// On a phone the page has no server behind it, so it asks the archives itself.
export const WEB=!!window.SKY_WEB;
const ROOT=new URL('../',import.meta.url).href;export const at=p=>ROOT+p;
const A='https://alasky.cds.unistra.fr/',E='https://cdn.skies.esac.esa.int/';
export const HIPS={dss:[A+'DSS/DSSColor','jpg'],legacy:[A+'DESI-legacy-surveys/DR10/CDS_P_DESI-Legacy-Surveys_DR10_color','png'],ps:[A+'Pan-STARRS/DR1/color-z-zg-g','jpg'],smap:[A+'Skymapper/DR4/CDS_P_Skymapper_DR4_color','png'],near:[A+'2MASS/Color','jpg'],mid:[A+'AllWISE/RGB-W4-W2-W1','jpg'],far:[A+'AKARI-FIS/ColorLSN60','png'],uv:[A+'GALEX/GALEXGR6_7_color','png'],
 xray:[A+'erosita/erosita_P_dr1_rate_rgb','png'],chandra:['https://cdaftp.cfa.harvard.edu/cxc-hips','png'],hubble:[A+'HST-outreach/CDS_P_HST_EPO','png'],webbpr:[A+'JWST-outreach/CDS_P_JWST_EPO','png'],nircam:[E+'JWST/NIRCam_Imaging','png'],miri:[E+'JWST/MIRI_Imaging','png'],
 nvss:[A+'NVSS/intensity','jpg'],racs:['https://casda.csiro.au/hips/RACS/mid/I','png'],spire:[E+'Herschel/normalized/SPIRE_pnorm_RGB','png'],pacs:[E+'Herschel/normalized/PACS_hipsRGB','png']};
const BASE=location.hostname==='localhost'?`http://127.0.0.1:${location.port}`:location.hostname==='127.0.0.1'?`http://localhost:${location.port}`:'';
export const direct=(k,o,p)=>`${HIPS[k][0]}/Norder${o}/Dir${Math.floor(p/1e4)*1e4}/Npix${p}.${HIPS[k][1]}`;
export const tileURL=(k,o,p)=>WEB?direct(k,o,p):`${BASE}/tile/${k}/${o}/${p}`,picURL=(k,o,p)=>WEB?direct(k,o,p):`/tile/${k}/${o}/${p}`;
// ESA's list of every JWST exposure: who, where, when
const TAP='https://sky.esa.int/esasky-tap/tap/sync?REQUEST=doQuery&LANG=ADQL&FORMAT=json&QUERY=';
export const NIRCAM='observations.mv_v_v_esasky_jwst_images_fdw_fdw',MIRI='observations.mv_v_v_esasky_jwst_images_miri_fdw_fdw';
export async function ask(q,ms=20000){const r=await fetch(TAP+encodeURIComponent(q),{signal:AbortSignal.timeout?.(ms)});if(!r.ok)throw Error('archive '+r.status);return(await r.json()).data}
// The patches of sky a telescope has a finished picture of, as HEALPix cells of one size
export async function patches(id,order){const r=await fetch(`${A}MocServer/query?ID=${id}&get=moc&fmt=json&order=${order}`);if(!r.ok)throw Error('coverage '+r.status);const j=await r.json(),S=new Set();
  for(const part of Array.isArray(j)?j:[j])for(const[o,px]of Object.entries(part.s||part)){if(!/^\d+$/.test(o)||+o>order)continue;const k=4**(order-o);if(k>65536)continue;for(const n of px)for(let i=0;i<k;i++)S.add(n*k+i)}return S}
