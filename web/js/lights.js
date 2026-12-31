// The kinds of light, in order of wavelength. Text is what appears on screen.
// Around the Orion and Tarantula nebulas two deep surveys are full of damaged tiles: ra, dec, radius in degrees
const DAMAGED=[[83.82,-5.39,1.6],[85.25,-2.3,1],[84.7,-69.1,4]];
export const LIGHTS=[
 {id:'gamma',name:'Gamma rays',short:'Gamma rays',color:'#c77dff',from:'Fermi telescope',base:'gamma',hires:1,
  text:'Exploded stars and black holes'},
 {id:'xray',name:'X-ray',short:'X-ray',color:'#8f8bff',from:'eROSITA telescope',wide:'MAXI, on the Space Station',base:'xray',layers:[{key:'xray',max:6,fade:[45,28],out:[1.6,.5]},{key:'chandra',max:11,fade:[2.5,1.2],gain:1.3}],
  text:'Gas at millions of degrees'},
 {id:'uv',name:'Ultraviolet',short:'Ultraviolet',color:'#6f9bff',from:'GALEX telescope',base:'uv',layers:[{key:'uv',max:9,fade:[14,7],gain:1.25}],
  text:'Young, hot stars'},
 {id:'visible',name:'Visible light',short:'Visible',color:'#ffffff',from:'Telescope on Earth',base:'visible',stars:true,layers:[{key:'dss',max:9,fade:[40,6],gain:1.15},{key:'smap',max:10,ask:7,fade:[.7,.4],rank:1},{key:'ps',max:11,ask:7,fade:[.7,.4],rank:2,skip:DAMAGED},{key:'legacy',max:11,ask:7,fade:[1.1,.45],rank:3,skip:DAMAGED}],
  text:'What our eyes can see'},
 {id:'halpha',name:'Hydrogen',short:'Hydrogen',color:'#ff5c7a',from:'Telescopes on Earth',base:'halpha',
  text:'Glowing clouds of gas'},
 {id:'near',name:'Infrared',short:'Infrared',color:'#ffb35c',from:'2MASS telescopes',base:'near',hires:1,layers:[{key:'near',max:9,fade:[30,16]}],
  text:'Stars hidden behind dust'},
 {id:'mid',name:'Warm dust',short:'Warm dust',color:'#ff8a4c',from:'Infrared, WISE telescope',wide:'Infrared, IRAS satellite',base:'mid',layers:[{key:'mid',max:8,fade:[13,7],gain:1.25}],
  text:'Dust heated by nearby stars'},
 {id:'far',name:'Cold dust',short:'Cold dust',color:'#ffd27a',from:'Far infrared, AKARI telescope',base:'far',hires:1,layers:[{key:'far',max:5,fade:[45,28],out:[1.6,.5]},{key:'spire',max:7,fade:[9,4],rank:1},{key:'pacs',max:9,fade:[2.4,1.1],rank:2}],
  text:'Where new stars will form'},
 {id:'radio',name:'Radio',short:'Radio',color:'#7fe0d8',from:'Radio dishes on Earth',base:'radio',layers:[{key:'nvss',max:5,fade:[13,6],out:[.5,.15],mode:1,gain:1.5,tint:[[0,0,0],[.16,.50,.58],[.92,1,.96]]},{key:'racs',max:8,fade:[3.4,1.5],rank:1,mode:1,blk:.17,gain:1.1,tint:[[0,0,0],[.16,.50,.58],[.92,1,.96]]}],
  text:'Cold hydrogen gas'},
 {id:'hubble',name:'Hubble Space Telescope',short:'Hubble',color:'#9fd0ff',scope:true,from:'Visible light',under:'visible',layers:[{key:'hubble',max:14,fade:[60,30],rank:3}],
  text:'Pictures from above our air'},
 {id:'webb',name:'James Webb Space Telescope',short:'JWST',color:'#ffc94d',scope:true,from:'JWST, infrared',under:'visible',layers:[{key:'nircam',max:15,fade:[60,30],rank:3,mode:1,blk:.03,gain:2.2,gam:.8,tint:[[0,0,0],[.52,.46,.42],[1,.98,.94]]},{key:'webbpr',max:14,fade:[60,30],rank:4}],
  text:'Heat and light that shines through dust'},
 {id:'miri',name:'James Webb Space Telescope',short:'JWST dust',color:'#ff7a59',scope:true,from:'JWST, warm infrared',under:'visible',layers:[{key:'miri',max:13,fade:[60,30],rank:3,mode:1,tint:[[.02,0,.03],[.85,.30,.16],[1,.93,.72]]}],
  text:'Dust warmed by stars'},
];
// Along the spectrum, longest waves first. near = the closest view, in degrees, where this telescope still shows detail.
export const ORDER=['radio','far','mid','miri','webb','near','halpha','visible','hubble','uv','xray','gamma'];
export const TAB={radio:'Radio',far:'Cold dust',mid:'Warm dust',miri:'JWST dust',webb:'JWST',near:'Infrared',halpha:'Hydrogen',visible:'Visible',hubble:'Hubble',uv:'Ultraviolet',xray:'X-ray',gamma:'Gamma rays'};
export const NEAR={radio:.12,far:.12,mid:.12,near:.04,halpha:1.2,visible:.015,uv:.07,xray:.05,gamma:7};
export const WAVE={radio:'21 to 22 cm',far:'65 to 500 µm',mid:'3.4 to 22 µm',miri:'5 to 28 µm',webb:'0.6 to 5 µm',near:'1.2 to 2.2 µm',halpha:'0.656 µm',visible:'0.4 to 0.9 µm',hubble:'0.1 to 1.7 µm',uv:'0.13 to 0.28 µm',xray:'0.2 to 6 nm',gamma:'Below 0.00002 nm'};
// what the close-up view comes from, where it differs from the whole-sky map
export const CLOSE={radio:{fov:3,from:'RACS and NVSS radio surveys',text:'Fast electrons in magnetic fields'},far:{fov:4,from:'Herschel Space Observatory',text:'Cold dust'},xray:{fov:1.6,from:'Chandra X-ray Observatory',text:'Gas at millions of degrees'}};
export const byId=Object.fromEntries(LIGHTS.map(l=>[l.id,l]));
