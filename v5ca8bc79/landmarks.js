// Famous places. ra, dec, width of view in degrees, picture, how far, one line, the lights that suit it (first one shows on arrival).
// Distances checked against NASA, ESA or press pages (Dec 2026): pillars, orion, cliffs, ring, southern, horsehead, rho, tarantula, sombrero,
// phantom, quintet, cartwheel, pandora, smacs. The rest have their source below (checked 29 Dec 2026).
const L=(id,name,ra,dec,fov,far,line,lights,group,o={})=>({id,name,ra,dec,fov,far,line,lights,group,...o});
export const GROUPS=['In our galaxy','Other galaxies','Deep space'];
export const LANDMARKS=[
 L('pillars','Pillars of Creation',274.72,-13.845,.055,'6,500 light years','Towers of gas and dust where stars are forming',['hubble','webb','visible','mid'],0),
 L('orion','Orion Nebula',83.822,-5.391,.45,'1,350 light years','The nearest big star nursery to us',['hubble','near','visible','halpha'],0),
 L('cliffs','Cosmic Cliffs',159.22,-58.62,.07,'7,600 light years','The edge of a giant hollow carved by young stars',['webb','hubble','visible','mid'],0),
 L('crab','Crab Nebula',83.633,22.0145,.12,'6,500 light years','A star people saw explode in the year 1054',['webb','xray','hubble','visible'],0),
 L('casa','Cassiopeia A',350.866,58.812,.13,'11,000 light years','What is left of a star that blew apart',['webb','xray','mid','visible'],0),
 L('ring','Ring Nebula',283.396,33.029,.045,'2,500 light years','A dying star puffing off its outer layers',['webb','hubble','visible','mid'],0),
 L('southern','Southern Ring',151.757,-40.436,.03,'2,500 light years','Shells of gas thrown off by a dying star',['webb','visible','near'],0),
 L('horsehead','Horsehead Nebula',85.25,-2.44,.3,'1,300 light years','A cloud of dark dust in front of glowing gas',['visible','hubble','mid','near'],0),
 L('rho','Rho Ophiuchi',246.6,-24.39,.1,'390 light years','The closest place to us where stars are being born',['webb','mid','visible','far'],0),
 L('pleiades','The Pleiades',56.75,24.12,2.2,'445 light years','A family of young stars you can see by eye',['visible','near','mid','uv'],0),
 L('omega','Omega Centauri',201.697,-47.48,.7,'17,000 light years','About 10 million stars packed into a ball',['visible','near','mid','hubble'],0),
 L('centre','Milky Way centre',266.417,-29.008,1.2,'27,000 light years','A black hole as heavy as 4 million Suns sits here',['near','xray','mid','visible'],0),
 L('andromeda','Andromeda Galaxy',10.685,41.269,2.6,'2.5 million light years','The nearest big galaxy, and it is heading our way',['visible','uv','mid','near'],1),
 L('tarantula','Tarantula Nebula',84.676,-69.1,.12,'161,000 light years','A huge star nursery in a small galaxy next door',['webb','hubble','visible','near'],1),
 L('cena','Centaurus A',201.365,-43.019,.4,'12 million light years','A galaxy with a black hole firing out jets',['visible','xray','hubble','mid'],1),
 L('whirlpool','Whirlpool Galaxy',202.47,47.21,.2,'31 million light years','A spiral pulling on its smaller neighbour',['visible','hubble','webb','uv'],1),
 L('sombrero','Sombrero Galaxy',189.998,-11.623,.13,'30 million light years','A bright core with a flat ring of dust',['hubble','webb','visible','near'],1),
 L('phantom','Phantom Galaxy',24.174,15.784,.09,'32 million light years','An almost perfect spiral, seen face on',['webb','hubble','visible','uv'],1),
 L('quintet','Stephan\'s Quintet',339.012,33.966,.085,'290 million light years','Galaxies crashing into each other',['webb','hubble','visible','near'],1),
 L('cartwheel','Cartwheel Galaxy',9.42,-33.713,.036,'500 million light years','Another galaxy punched straight through the middle',['webb','hubble','visible','uv'],1),
 L('pandora','Pandora\'s Cluster',3.586,-30.4,.05,'3.5 billion light years','Several galaxy clusters smashing together',['webb','hubble','visible'],2,{deep:true}),
 L('smacs','JWST\'s first deep field',110.83,-73.454,.034,'4.6 billion light years','This cluster bends the light of galaxies far behind it',['webb','visible','near'],2,{deep:true}),
 L('hudf','Hubble Ultra Deep Field',53.162,-27.791,.04,'Up to 13 billion light years','Nearly 10,000 galaxies in a tiny patch of sky',['hubble','webb','visible'],2,{deep:true}),
 L('first','Our first pinprick',16.0289,-55.1652,.035,'Up to 11 billion light years','The random spot where this project began',['webb','visible','near'],2,{deep:true}),
];
export const lmById=Object.fromEntries(LANDMARKS.map(l=>[l.id,l]));
// where each distance comes from: page, and what to know about the number
export const SOURCE={
 crab:['https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-1/'],pleiades:['https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-45/'],andromeda:['https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-31/'],whirlpool:['https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-51/'],
 orion:['https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-42/','NASA rounds this to 1,500'],ring:['https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-57/','NASA gives 2,000. Estimates differ'],
 omega:['https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-caldwell-catalog/caldwell-80'],
 casa:['https://science.nasa.gov/missions/webb/webb-reveals-never-before-seen-details-in-cassiopeia-a/'],
 cena:['https://chandra.cfa.harvard.edu/photo/2023/cena/','NASA pages give 11 to 13 million'],
 centre:['https://blackholes.stardate.org/objects/gallery-milky-way-sagittarius-a.html'],
 cliffs:['https://science.nasa.gov/missions/webb/nasas-webb-reveals-cosmic-cliffs-glittering-landscape-of-star-birth/'],
 southern:['https://science.nasa.gov/?p=891421','NASA gives 2,000. Estimates differ'],
};
