import { roomSlots } from './homestead-state.mjs';

// A cutaway cottage: the center aisle and the front door stay clear in every layout.
export function createCabin({T,scene,group,box,cyl,geom,mat,glow},origin){
  const room=group(scene,origin,0,0);
  const walnut=mat(0x60392b),oak=mat(0xc58b52),pine=mat(0x27716b),linen=mat(0xffe4b4,.12);
  const brass=mat(0xf4bc57,.25),ink=mat(0x153646),coral=mat(0xd45c48),sea=mat(0x43a8aa,.12);
  const boards=[0xc79465,0xd29e6d,0xcf9160,0xb88055].map(c=>mat(c));
  box(room,walnut,0,-.21,0,10.72,.46,8.46);
  for(let j=0;j<20;j++){
    const edge=j%2?1.74:0;
    for(let i=-1;i<3;i++){
      const a=Math.max(-5.23,-5.23+edge+i*3.49),b=Math.min(5.23,-5.23+edge+(i+1)*3.49);
      if(b>a+.03)box(room,boards[(i+2+j*3)%4],(a+b)/2,.045,(j-9.5)*.405,b-a-.018,.06,.393);
    }
  }
  box(room,pine,0,1.42,-4.06,10.6,2.8,.17);
  for(const y of [.15,.96,2.8])box(room,walnut,0,y,-3.93,10.6,.15,.22);
  for(const side of [-1,1]){
    box(room,walnut,side*5.25,.31,0,.18,.54,8.3);
    box(room,oak,side*5.25,.6,0,.23,.09,8.3);
    box(room,walnut,side*3,.22,4.12,4.48,.34,.18);
    for(const x of [1.12,5.15])box(room,oak,side*x,1.43,-3.93,.15,2.9,.2);
    for(let j=0;j<6;j++)box(room,oak,side*5.23,.58,j*1.44-3.9,.24,1.1,.22);
    const window=group(room,side*3.15,1.86,-3.92);
    box(window,mat(0x82d7fc,.64),0,0,0,2.85,1.32,.05);
    box(window,sea,0,-.37,.04,2.85,.58,.02);
    for(const x of [-1.4,0,1.4])box(window,linen,x,0,.08,.08,1.39,.12);
    for(const y of [-.68,0,.68])box(window,linen,0,y,.08,2.86,.08,.12);
    for(const x of [-1,1])box(window,coral,x*1.38,.04,.18,.34,1.63,.14).rotation.z=x*.13;
  }
  const dial=geom(room,new T.TorusGeometry(.56,.08,8,30),brass,0,1.88,-3.86);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    box(room,oak,Math.sin(a)*.41,dial.position.y+Math.cos(a)*.41,-3.86,.066,.78,.08).rotation.z=-a;
  }
  box(room,brass,0,1.88,-3.75,.26,.26,.12).rotation.z=.785;
  box(room,ink,0,.079,.32,2.78,.01,6.96);
  box(room,pine,0,.086,.32,2.61,.01,6.77);
  for(const s of [-1,1])box(room,brass,s*1.19,.093,.32,.037,.008,6.6);
  for(let i=-2;i<=2;i++)box(room,linen,0,.094,i*1.34+.32,.45,.008,.45).rotation.y=.785;
  const prototypes=group(room,0,0,0);
  prototypes.visible=false;
  const models={};
  const item=id=>models[id]=group(prototypes,0,0,0);
  const bed=item('bed');
  box(bed,walnut,0,.25,0,1.57,.43,2.03);
  box(bed,oak,0,.62,-.98,1.62,1.05,.14);
  box(bed,linen,0,.53,0,1.5,.24,1.87);
  box(bed,sea,0,.65,.32,1.53,.18,1.29);
  box(bed,pine,0,.74,.72,1.54,.025,.15);
  for(const s of [-1,1])box(bed,linen,s*.35,.73,-.65,.63,.19,.4);
  const sofa=item('sofa');
  box(sofa,walnut,0,.21,0,1.82,.25,.9);
  box(sofa,coral,0,.72,-.4,1.95,.91,.28);
  for(const s of [-1,1]){
    box(sofa,coral,s*.87,.55,.05,.25,.67,1);
    box(sofa,mat(0xf08461),s*.379,.48,.1,.741,.31,.84);
    box(sofa,s>0?pine:linen,s*.52,.83,-.1,.42,.42,.22).rotation.z=.25*s;
  }
  const books=item('books');
  for(const s of [-1,1])box(books,walnut,s*.78,.91,0,.12,1.82,.58);
  for(let j=0;j<=4;j++){
    box(books,oak,0,.07+j*.439,0,1.74,.085,.61);
    if(j<4)for(let i=0;i<8;i++)
      box(books,[ink,coral,linen,sea,brass][(j*3+i)%5],(i-3.5)*.175,.25+j*.439,0,.15,.26+.03*(i%3),.43);
  }
  const plant=item('palm');
  cyl(plant,coral,0,.26,0,.39,.28,.52);
  cyl(plant,linen,0,.5,0,.42,.42,.09);
  for(let i=0;i<9;i++){
    const stem=group(plant,0,.47,0);stem.rotation.y=i*2.4;
    const frond=geom(stem,new T.IcosahedronGeometry(1,0),i%2?pine:mat(0x87b765),.25,.43+i*.028,0);
    frond.scale.set(.21,.65,.14);frond.rotation.z=-.38-(i%3)*.22;
  }
  const lamp=item('lamp');
  cyl(lamp,ink,0,.08,0,.26,.36,.16);
  cyl(lamp,brass,0,.78,0,.041,.041,1.45);
  cyl(lamp,mat(0xffbb63,.92),0,1.53,0,.25,.51,.53,12);
  glow(lamp,0,1.37,0,2.6,0xffb65b,.57);
  const chest=item('chest');
  box(chest,walnut,0,.42,0,1.36,.81,.79);
  box(chest,oak,0,.74,0,1.41,.17,.82);
  for(const s of [-1,1])box(chest,brass,s*.5,.42,0,.08,.84,.86);
  box(chest,brass,0,.57,.43,.2,.26,.045);
  const desk=item('desk');
  for(const x of [-.7,.7])for(const z of [-.35,.35])box(desk,walnut,x,.4,z,.12,.8,.12);
  box(desk,oak,0,.84,0,1.71,.13,.94);
  box(desk,linen,-.17,.92,0,.65,.02,.46).rotation.y=.22;
  cyl(desk,ink,.57,1.02,-.15,.09,.13,.22);
  box(desk,brass,.6,1.21,-.14,.035,.41,.035).rotation.z=-.29;
  const tea=item('tea');
  cyl(tea,walnut,0,.24,0,.16,.37,.48);
  cyl(tea,oak,0,.54,0,.76,.76,.12,18);
  cyl(tea,pine,0,.76,0,.15,.23,.32);
  for(const s of [-1,1])cyl(tea,linen,s*.4,.68,.18,.095,.067,.16);
  const cells=roomSlots.map(({x,z})=>{
    const tile=box(room,mat(0x99ffdf,.5,.25),x,.114,z,2.21,.015,2.16);
    return {tile,base:group(room,x,.115,z)};
  });
  const selected=mat(0xffbf48,.6,.61);
  const neutral=cells[0].tile.material;
  function sync(layout,index){
    cells.forEach(({tile,base},i)=>{
      tile.visible=index>=0;tile.material=i===index?selected:neutral;
      const entry=layout[i];
      if(base.name!==(entry?.id||'')){
        base.clear();base.name=entry?.id||'';
        if(entry)base.add(models[entry.id].clone());
      }
      base.rotation.y=(entry?.turn||0)*Math.PI/2;
    });
  }
  return {room,sync};
}
