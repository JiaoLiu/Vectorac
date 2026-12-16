import { CROPS, RESOURCE_NODES, SPELLS } from './homestead-rules.mjs';
import { PLOT_IDS, SOIL_IDS } from './homestead-state.mjs';
import { homesteadHouse, homesteadPlots as PLOTS, shrine } from './harbor-world.mjs';

const GROUND=.66;

// Dynamic homestead meshes are created after the harbor's static batching pass.
export function createHomesteadScene({T,scene,group,box,geom,cyl,mat,glow,pavilion,roof,lantern,courier,stand}) {
  const root=group(scene,0,0,0),timber=mat(0x704936),wood=mat(0xb38a58);
  const stone=mat(0x849294),plaster=mat(0xd0b58a),leaf=mat(0x5e9b65);
  const roofMat=mat(0x315f6b),dark=mat(0x193b45),gold=mat(0xe2b968);

  const house=group(root,homesteadHouse.x,GROUND,homesteadHouse.z),stages=[];
  for(const side of [-1,1]){
    box(house,gold,side,.04,0,.045,.04,1.5);
    box(house,gold,0,.04,side*.75,2,.04,.045);
  }
  const plan=group(house,0,.67,0);
  box(plan,mat(0xffbb51,.9),0,0,0,.4,.34,.05);
  box(plan,dark,0,-.05,.034,.11,.24,.04);
  for(const side of [-1,1])box(plan,gold,side*.14,.2,0,.43,.085,.09).rotation.z=-side*.67;
  glow(plan,0,0,.05,1.75,0xffce89,.55);
  for(let i=0;i<4;i++){stages.push(group(house,0,0,0));}
  for(const x of [-1,1])for(const z of [-.75,.75]){
    box(stages[0],stone,x,.035,z,.17,.07,.17);
    box(stages[0],wood,x,.15,z,.035,.28,.035);
  }
  box(stages[1],wood,0,.09,0,2.15,.18,1.65);
  for(const x of [-.92,.92])for(const z of [-.67,.67])box(stages[1],timber,x,.67,z,.10,1.25,.10);
  for(const z of [-.67,.67])box(stages[1],timber,0,1.25,z,2.03,.11,.11);
  for(const x of [-.92,.92])box(stages[1],timber,x,1.25,0,.11,.11,1.45);
  box(stages[2],plaster,0,.58,0,1.88,1.05,1.43);
  for(const x of [-.88,.88])for(const z of [-.68,.68])box(stages[2],timber,x,.62,z,.09,1.18,.09);
  box(stages[2],dark,.43,.47,.73,.37,.73,.04);
  for(const x of [-.48,.08])box(stages[2],dark,x,.65,.73,.32,.38,.04);
  roof(stages[2],1.08,2.3,1.86,.53,roofMat);
  pavilion(stages[3],0,0,0,1.16,roofMat,true);
  for(const x of [-1.15,1.15])lantern(stages[3],x,.58,.72,.75);

  for(const id of PLOT_IDS){
    const p=PLOTS[id],pad=cyl(root,stone,p.x,GROUND+.035,p.z,.82,.9,.07,8);
    pad.rotation.y=Math.PI/8;
    for(const x of [-.5,.5])box(root,wood,p.x+x,GROUND+.08,p.z,.05,.06,.7);
  }
  const path=box(root,mat(0xc1aa7e),26,GROUND+.015,27.1,.42,.03,3.1);
  path.rotation.y=.02;

  const facilities={};
  const workbench=facilities.workbench=group(root,0,GROUND+.08,0);
  box(workbench,timber,0,.47,0,1.35,.15,.68);
  box(workbench,wood,0,.18,0,1.1,.08,.52);
  for(const x of [-.52,.52])for(const z of [-.23,.23])box(workbench,timber,x,.25,z,.08,.48,.08);
  box(workbench,mat(0x8ab0ac),-.25,.57,0,.43,.025,.34);
  const hammer=box(workbench,wood,.3,.63,0,.055,.42,.055);hammer.rotation.z=-.72;
  box(workbench,stone,.43,.76,0,.26,.12,.12).rotation.z=-.72;

  const farm=facilities.farm=group(root,0,GROUND+.08,0),cropModels={};
  for(const [index,id] of SOIL_IDS.entries()){
    const x=index? .43:-.43;
    box(farm,timber,x,.07,0,.73,.14,1.12);
    box(farm,mat(0x584738),x,.15,0,.63,.06,1.0);
    cropModels[id]={};
    for(const cropId of Object.keys(CROPS)){
      cropModels[id][cropId]=[];
      for(let stage=0;stage<3;stage++){
        const plant=group(farm,x,.18,0);cropModels[id][cropId].push(plant);
        for(let j=0;j<(cropId==='wheat'?5:3);j++){
          const px=(j%3-1)*.13,pz=(Math.floor(j/3)-.3)*.26,h=.13+stage*.15;
          if(cropId==='wheat'){
            cyl(plant,leaf,px,h/2,pz,.014,.022,h,5);
            if(stage)cyl(plant,mat(stage===2?0xe5c976:0x83a66b),px,h+.04,pz,.018,.055,.14,6);
          }else{
            if(stage===2)geom(plant,new T.SphereGeometry(.09,8,6),mat(0xbc7181),px,.015,pz);
            const blade=geom(plant,new T.SphereGeometry(1,7,5),leaf,px,h*.55,pz);
            blade.scale.set(.045,h,.035);blade.rotation.z=(j-1)*.32;
          }
        }
      }
    }
  }

  const coop=facilities.coop=group(root,0,GROUND+.08,0),hens=[],eggs=[];
  box(coop,timber,0,.55,-.19,1.15,.82,.75);
  box(coop,dark,0,.43,.195,.31,.43,.025);
  roof(coop,.96,1.4,1.0,.34,mat(0x93574e));
  const ramp=box(coop,wood,0,.15,.47,.42,.07,.67);ramp.rotation.x=.25;
  for(const [i,x] of [-.43,.43].entries()){
    const hen=group(coop,x,.1,.48),body=geom(hen,new T.SphereGeometry(1,10,7),mat(0xeee0bd),0,.17,0);
    body.scale.set(.18,.16,.23);
    const head=group(hen,0,.33,.15);
    geom(head,new T.SphereGeometry(.105,9,6),mat(0xeee0bd),0,0,0);
    cyl(head,mat(0xe0a64f),0,-.01,.12,0,.045,.12,5).rotation.x=Math.PI/2;
    box(head,mat(0xb85146),0,.11,0,.05,.08,.04);
    for(const lx of [-.07,.07])box(hen,mat(0xc59455),lx,.035,.03,.025,.12,.025);
    const egg=geom(coop,new T.SphereGeometry(.075,9,6),mat(0xfff1d2),x,.12,.77);egg.scale.y=1.25;egg.visible=false;
    hens.push({group:hen,head,baseY:.1,index:i});eggs.push(egg);
  }

  const beacon=facilities.lantern=group(root,0,GROUND+.08,0);
  cyl(beacon,stone,0,.11,0,.42,.52,.22,10);
  cyl(beacon,plaster,0,.65,0,.20,.31,1.05,10);
  cyl(beacon,mat(0x9ce7d5,.8),0,1.18,0,.27,.27,.32,10);
  roof(beacon,1.35,.83,.83,.25,roofMat);
  const beaconRotor=group(beacon,0,1.18,0);
  for(const side of [-1,1])glow(beaconRotor,side*.25,0,0,1.3,0x8fffea,.48);

  const nodes={};
  for(const [id,n] of Object.entries(RESOURCE_NODES)){
    const model=group(root,n.x,GROUND,n.z);nodes[id]=model;
    if(n.kind==='wood'){
      for(const z of [-.13,.15]){
        const log=cyl(model,timber,0,.16,z,.14,.17,.85,9);log.rotation.z=Math.PI/2;
        cyl(model,wood,.43,.16,z,.1,.1,.025,9).rotation.z=Math.PI/2;
      }
    }else if(n.kind==='stone'){
      for(let i=0;i<4;i++){
        const rock=geom(model,new T.DodecahedronGeometry(.24+i*.025,0),i%2?stone:mat(0x687e83),(i-1.5)*.18,.16+(i%2)*.11,(i%3-1)*.16);
        rock.scale.set(1,.8+i*.08,1.15);rock.rotation.y=i;
      }
    }else{
      for(let i=0;i<7;i++){
        const blade=cyl(model,leaf,(i-3)*.065,.22,0,0,.045,.44+(i%3)*.08,5);
        blade.rotation.z=(i-3)*.12;
      }
    }
  }

  const residents=[courier(0x5fa59b,1.02),courier(0xb78758,1.03)];
  residents[0].person.position.set(0,0,0);residents[1].person.position.set(0,0,0);
  box(residents[1].body,stone,.18,.34,.12,.18,.24,.10).rotation.z=-.3;

  const expedition=group(scene,0,0,0),salvage=group(expedition,40,0,28);
  box(salvage,timber,0,.34,0,.92,.58,.78);
  for(const x of [-.34,.34])box(salvage,wood,x,.36,0,.09,.66,.85);
  box(salvage,gold,0,.65,0,.72,.05,.09);
  for(const x of [-.58,.58])cyl(salvage,wood,x,.16,.1,.18,.18,.7,10).rotation.x=Math.PI/2;
  const salvageGlow=glow(salvage,0,.75,0,2.8,0x9fffe6,.48);

  const finMaterial=new T.MeshStandardMaterial({color:new T.Color(0x315d70).convertSRGBToLinear(),side:T.DoubleSide,roughness:.8});
  const shark=group(expedition,0,0,0),sharkSkin=mat(0x315d70);
  geom(shark,new T.SphereGeometry(1,16,10),sharkSkin,0,.22,0).scale.set(.48,.31,1.02);
  geom(shark,new T.SphereGeometry(1,12,8),mat(0x8da6a2),0,.10,.25).scale.set(.39,.15,.7);
  for(const side of [-1,1])geom(shark,new T.SphereGeometry(.045,7,5),mat(0xffce77,.7),side*.3,.35,.61);
  const triangle=(parent,points)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));g.computeVertexNormals();return geom(parent,g,finMaterial,0,0,0);};
  triangle(shark,[[0,.39,.28],[0,1.0,-.15],[0,.38,-.5]]);
  const sharkTail=group(shark,0,.2,-.88);
  triangle(sharkTail,[[0,0,0],[0,.55,-.48],[0,0,-.28],[0,0,0],[0,-.36,-.45],[0,0,-.28]]);
  const flippers=[-1,1].map(side=>{const flipper=group(shark,side*.34,.18,.1);triangle(flipper,[[0,0,0],[side*.66,-.12,-.38],[side*.18,0,.36]]);return flipper;});

  const reef=group(expedition,0,0,0),reefSkin=mat(0x655b82),reefRock=mat(0x75838d);
  geom(reef,new T.DodecahedronGeometry(.72,1),reefRock,0,.75,0).scale.set(1,.95,.9);
  geom(reef,new T.IcosahedronGeometry(.42,1),reefSkin,0,.45,.2);
  const reefCore=glow(reef,0,.79,.61,1.65,0xc7a0ff,.65);
  for(const side of [-1,1])geom(reef,new T.SphereGeometry(.065,8,6),mat(0xe0b4ff,.9),side*.23,.88,.57);
  const tentacles=[];
  for(let i=0;i<6;i++){
    const tentacle=group(reef,0,.28,0);tentacle.rotation.y=i*Math.PI/3;tentacles.push(tentacle);
    for(let j=0;j<4;j++){
      const segment=cyl(tentacle,reefSkin,0,-j*.035,.28+j*.28,.07+(3-j)*.025,.09+(3-j)*.027,.36,7);
      segment.rotation.x=Math.PI/2;
    }
  }
  const warningMaterial=new T.MeshBasicMaterial({color:0xff8a5c,transparent:true,opacity:.55,side:T.DoubleSide,depthWrite:false});
  const warningRing=geom(expedition,new T.RingGeometry(.75,.9,48),warningMaterial,0,.055,0);warningRing.rotation.x=-Math.PI/2;
  const warningGlow=glow(expedition,0,.5,0,3,0xff916d,.6),hitGlow=glow(expedition,0,.55,0,2.5,0xffffff,0);

  const guardian=group(root,shrine.x,1.6,shrine.z),jade=mat(0x277d80),light=mat(0x7bffec,.94);
  geom(guardian,new T.IcosahedronGeometry(.68,0),jade,0,0,0);
  box(guardian,gold,0,0,.53,.44,.44,.08).rotation.z=.785;
  box(guardian,light,0,0,.59,.31,.31,.08).rotation.z=.785;
  glow(guardian,0,0,.69,1.6,0x73ffda,.8);
  const arms=[];
  for(const side of [-1,1]){
    const arm=group(guardian,side*.79,.12,0);arms.push(arm);
    geom(arm,new T.DodecahedronGeometry(.38),stone,0,0,0);
    cyl(arm,gold,0,-.23,0,.34,.28,.09,8);
    box(arm,jade,0,-.55,.13,.42,.46,.45);
    box(guardian,light,side*.18,.64,.39,.2,.065,.05).rotation.z=side*.27;
    cyl(guardian,gold,side*.4,.94,0,0,.14,.54,5).rotation.z=-side*.45;
  }
  box(guardian,dark,0,.62,0,.83,.5,.7);
  roof(guardian,.82,1.24,.97,.36,roofMat);
  const spellFX=group(scene,0,0,0);
  function aura(color,alpha=1){
    return new T.MeshBasicMaterial({color,transparent:true,opacity:alpha,side:T.DoubleSide,depthWrite:false});
  }
  function ring(parent,r,color,width=.05){
    const mesh=geom(parent,new T.RingGeometry(r-width,r,48),aura(color),0,0,0);
    mesh.rotation.x=-Math.PI/2;return mesh;
  }
  const reticle=ring(spellFX,SPELLS.star.radius,0xebc1ff);
  const lines=[0x61fff2,0xff593f].map(color=>{
    const bar=box(spellFX,aura(color,.48),0,0,0,1,.025,1);
    for(const side of [-1,1])box(bar,aura(color),side*.49,0,0,.02,1.3,1);
    return bar;
  });
  function aimLine(bar,from,to,y,width){
    const dx=to.x-from.x,dz=to.z-from.z;
    bar.position.set(from.x+dx*.5,y,from.z+dz*.5);
    bar.rotation.y=Math.atan2(dx,dz);
    bar.scale.set(width,.025,Math.hypot(dx,dz));
  }
  const meteor=group(spellFX,0,0,0);
  const orbit=ring(meteor,SPELLS.star.radius,0xdd8bff,.085);
  const pulse=ring(meteor,1,0xffe6ff,.08);
  const star=geom(meteor,new T.OctahedronGeometry(.29),aura(0xffebff),0,0,0);
  glow(star,0,0,0,2.4,0xd282ff,.94);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    geom(orbit,new T.OctahedronGeometry(.1),aura(0xf4ceff),1.5*Math.sin(a),1.5*Math.cos(a),0);
  }
  const bolts=[];
  function bolt(){
    const body=group(spellFX,0,0,0);
    const gem=geom(body,new T.OctahedronGeometry(.18),aura(0xfffbca),0,0,0);
    gem.scale.z=1.65;
    const crescent=geom(body,new T.TorusGeometry(.64,.078,6,20,2.65),aura(0x74ffff),0,0,-.5);
    crescent.rotation.set(Math.PI/2,0,.25);
    const trail=Array.from({length:6},(_,i)=>glow(body,0,0,-i*.14,1.4-i*.17,0xffffff,.96));
    return {body,gem,crescent,trail};
  }
  function spells(c,ctx,time){
    spellFX.visible=!!c&&!c.result;
    if(!spellFX.visible)return;
    const land=c.kind==='guardian',y=land?.88:.19;
    const enemy={x:c.enemyX,z:c.enemyZ};
    reticle.visible=c.aim?.skill==='star';
    if(reticle.visible)reticle.position.set(c.aim.x,y,c.aim.z);
    lines[0].visible=c.aim?.skill==='wave';
    if(lines[0].visible)aimLine(lines[0],ctx.captain,c.aim,y,2*SPELLS.wave.radius);
    lines[1].visible=!!c.lock;
    if(c.lock){
      const dx=c.lock.x-enemy.x,dz=c.lock.z-enemy.z,scale=6/(Math.hypot(dx,dz)||1);
      aimLine(lines[1],enemy,{x:enemy.x+dx*scale,z:enemy.z+dz*scale},y+.03,.94);
    }
    meteor.visible=!!c.zone;
    if(c.zone){
      const z=c.zone,t=Math.max(0,(z.next-c.time)/(z.pulses ? .46 : SPELLS.star.delay));
      meteor.position.set(z.x,y,z.z);
      star.position.y=.24+3.45*t*t;
      star.scale.y=1.45+t;
      pulse.scale.setScalar(.15+(1-t)*1.42);
      if(!ctx.immediate)orbit.rotation.z=time;
    }
    while(bolts.length<c.shots.length)bolts.push(bolt());
    bolts.forEach(({body,gem,crescent,trail},i)=>{
      const s=c.shots[i];
      body.visible=!!s;
      if(!s)return;
      const wave=s.type==='wave',hostile=s.type==='hostile';
      body.position.set(s.x,(land?1.42:.85)+(wave ? .08 : 0),s.z);
      body.rotation.y=Math.atan2(s.vx,s.vz);
      crescent.visible=wave;
      gem.material.color.set(hostile?0xff3b20:wave?0xadffff:0xffdf73);
      for(const part of trail)part.material.color.set(hostile?0xff4422:wave?0x39eaff:0xffb437);
    });
  }
  const burst=Array.from({length:10},()=>geom(scene,new T.OctahedronGeometry(.095),light,0,0,0));
  const shield=geom(scene,new T.TorusGeometry(.72,.045,5,32),light,0,0,0);
  let activity='roam',houseStage=0,lastContext={},lastCombat=null,lastEnemyHp=0,flashUntil=-1;
  let sleeping=false,impact=null;
  function applyVisibility(){
    const combat=lastContext.combat,active=activity==='expedition'&&combat&&!combat.result;
    shark.visible=!!active&&combat.kind==='shark';reef.visible=!!active&&combat.kind==='reef';
    salvage.visible=activity==='expedition'&&lastContext.kind==='salvage'&&!lastContext.salvageDone;
    if(!active){warningRing.visible=warningGlow.visible=hitGlow.visible=false;}
    residents[0].person.visible=activity==='homestead'&&houseStage>=1;
    residents[1].person.visible=activity==='homestead'&&houseStage>=2;
  }
  function sync(home,now=Date.now()){
    houseStage=home.houseStage;
    sleeping=home.shrineReadyAt>now;
    plan.visible=!houseStage;
    for(let i=0;i<4;i++)stages[i].visible=i===houseStage;
    for(const model of Object.values(facilities))model.visible=false;
    let hasFarm=false,hasCoop=false;
    for(const plotId of PLOT_IDS){
      const entry=home.facilities[plotId],model=facilities[entry?.facilityId];if(!model)continue;
      const p=PLOTS[plotId];model.position.set(p.x,GROUND+.08,p.z);model.visible=true;
      hasFarm ||= entry.facilityId==='farm';hasCoop ||= entry.facilityId==='coop';
    }
    for(const id of SOIL_IDS)for(const cropId of Object.keys(CROPS))for(const model of cropModels[id][cropId])model.visible=false;
    if(hasFarm)for(const id of SOIL_IDS){
      const crop=home.crops[id],definition=CROPS[crop?.cropId];if(!definition)continue;
      const progress=(now-crop.plantedAt)/definition.duration,stage=progress<.45?0:progress<1?1:2;
      cropModels[id][crop.cropId][stage].visible=true;
    }
    for(const [i,id] of ['hen-a','hen-b'].entries())eggs[i].visible=hasCoop&&!!home.animals[id]&&now>=home.animals[id].readyAt;
    for(const [id,model] of Object.entries(nodes))model.visible=(home.nodes[id]?.respawnAt||0)<=now;
    applyVisibility();
  }
  function update(time,dt,context={}){
    lastContext=context;if(context.activity)activity=context.activity;applyVisibility();
    // Reset position even when leaving the island during an attack.
    guardian.position.set(shrine.x,sleeping?1.03:1.69+.1*Math.sin(time*2),shrine.z);
    guardian.scale.setScalar(sleeping?.57:1);
    if(activity==='homestead'){
      plan.position.y=.75+Math.sin(time*2)*.09;
      guardian.rotation.y=Math.atan2(context.captain.x-shrine.x,context.captain.z-shrine.z);
      arms.forEach((arm,i)=>arm.rotation.x=context.combat?.phase==='windup'?2.2:.2*Math.sin(time*3+i));
      const u=(Math.sin(time*.42)+1)/2,direction=Math.cos(time*.42)>0?Math.PI/2:-Math.PI/2;
      stand(residents[0],24.7+u*.65,GROUND,23.1,direction,Math.sin(time*7)*.4);
      stand(residents[1],27.5,GROUND,23.0,-.35,Math.sin(time*2)*.04);
      for(const hen of hens){hen.group.position.y=hen.baseY+Math.max(0,Math.sin(time*3+hen.index))*.035;hen.head.rotation.x=Math.sin(time*4+hen.index)*.22;}
      beaconRotor.rotation.y=time*.65;
      let i=0;for(const soil of Object.values(cropModels))for(const variants of Object.values(soil))for(const plant of variants)if(plant.visible)plant.rotation.z=Math.sin(time*1.7+i++)*.025;
    }
    if(salvage.visible){
      const {x,z}=context.loot;
      salvage.position.set(x,.06+context.tide(x,z),z);
      salvage.rotation.y+=dt*.16;salvageGlow.material.opacity=.4+.15*Math.sin(time*2);
    }
    const combat=context.combat;
    spells(combat,context,time);
    if(combat!==lastCombat){
      lastCombat=combat;lastEnemyHp=combat?.maxEnemyHp;flashUntil=-1;
      if(impact?.activity!==activity||combat)impact=null;
    }
    if(combat&&combat.enemyHp<lastEnemyHp){
      flashUntil=time+.24;
      const land=combat.kind==='guardian';
      impact={activity,time,
        tx:combat.enemyX,tz:combat.enemyZ,ty:land?1.7:.62};
    }
    const age=impact?time-impact.time:1;
    if(age>=.39||context.immediate||activity!==impact?.activity)impact=null;
    for(const [i,part] of burst.entries()){
      const t=age/.39,a=i*2.4;
      part.visible=!!impact&&t>=0&&t<1;
      if(!part.visible)continue;
      part.scale.setScalar(1-t);
      part.position.set(impact.tx+Math.cos(a)*t*1.3,impact.ty+Math.sin(t*Math.PI)*.82,impact.tz+Math.sin(a)*t*1.3);
    }
    shield.visible=!!combat&&combat.time<combat.invulnerableUntil;
    if(shield.visible){
      shield.position.set(context.captain.x,combat.kind==='guardian'?1.2:.62,context.captain.z);
      shield.rotation.x=Math.PI*.5;shield.scale.setScalar(1.2+combat.invulnerableUntil-combat.time);
    }
    if(!combat)return;
    lastEnemyHp=combat.enemyHp;
    const land=combat.kind==='guardian';
    const active=(land?activity==='homestead':activity==='expedition')&&!combat.result,model=land?guardian:combat.kind==='reef'?reef:shark;
    if(!active)return;
    const captain=context.captain||{x:combat.enemyX,z:combat.enemyZ+1};
    const water=land?.77:context.tide(combat.enemyX,combat.enemyZ);
    if(!land)model.position.set(combat.enemyX,water+.06+Math.sin(time*2.3)*.04,combat.enemyZ);
    model.rotation.y=Math.atan2(captain.x-combat.enemyX,captain.z-combat.enemyZ);
    sharkTail.rotation.y=Math.sin(time*7)*.43;
    flippers.forEach((f,i)=>{f.rotation.z=Math.sin(time*3+i)*.12;});
    const winding=combat.phase==='windup',duration=combat.kind==='reef'?1.25:.85;
    const progress=winding?Math.max(0,Math.min(1,1-combat.phaseTime/duration)):0;
    if(!context.immediate){
      const surge=combat.phase==='recover'?Math.sin(combat.phaseTime/.6*Math.PI):0;
      model.translateZ((surge*.68-progress*.23)*(land?.5:1));
    }
    tentacles.forEach((t,i)=>{const slam=combat.phase==='recover'?Math.sin((1-combat.phaseTime/.6)*Math.PI):0;t.rotation.x=Math.sin(time*3+i)*.1-progress*.65+slam*.9;});
    reefCore.material.opacity=.5+.2*Math.sin(time*3);
    warningRing.visible=winding&&!combat.lock;
    warningGlow.visible=winding;
    if(winding){
      warningRing.position.set(combat.enemyX,water+.10,combat.enemyZ);warningRing.scale.setScalar(.8+progress*(land?2.76:2.25));
      warningMaterial.color.set(combat.kind==='reef'?0xb48cff:0xff8a5c);warningMaterial.opacity=.3+.45*progress;
      warningGlow.position.set(combat.enemyX,water+.55,combat.enemyZ);warningGlow.material.color.set(combat.kind==='reef'?0xc5a1ff:0xff916d);
      warningGlow.scale.set(2.2+progress*1.4,2.2+progress*1.4,1);
    }
    hitGlow.visible=time<flashUntil;hitGlow.position.set(combat.enemyX,water+.6,combat.enemyZ);
    hitGlow.material.opacity=Math.min(.85,Math.max(0,(flashUntil-time)/.22));
  }
  function setActivity(next){activity=next;applyVisibility();}
  return {sync,update,setActivity};
}
