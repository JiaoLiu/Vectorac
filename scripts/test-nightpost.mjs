import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { cards, cardById, harborRoutes, jobs, parallelPrints, routes } from '../site/.vuepress/components/nightpost/catalog.mjs';
import { FINALE_ODDS, collectPack, deliver, finaleBand, initialState, isCollected, loadState, markRevealed, openPack, readFishCounts, recordCatch } from '../site/.vuepress/components/nightpost/rules.mjs';
import { FISH_TENSION_WARNING, SHOAL_BONUS, castLine, fisheries, fishSpecies, hookFish, stepFishing } from '../site/.vuepress/components/nightpost/harbor-activities.mjs';
import { advanceClock,courtAction,courtStations,createFleet,dolphinTrack,dolphinWaters,expeditionPoint,fortGround,hallPoint,homesteadDock,homesteadGround,homesteadHouse,homesteadNpc,homesteadPlots,homesteadPoint,homesteadStep,localHour,mainGround,mountainPeaks,navigable,nearDock,northRoad,onGround,orchardRoad,skyAt,stepFleet,waterlineCoast } from '../site/.vuepress/components/nightpost/harbor-world.mjs';
import { climates,collectRelic,observeFish,reefFish,relics,setHour,swimStep,weatherAt } from '../site/.vuepress/components/nightpost/harbor-world.mjs';
import { bedDepth,depthStep,diveLimit,diveSites,gates,passGate,swimPoint } from '../site/.vuepress/components/nightpost/harbor-world.mjs';
import { makeWater,waveField } from '../site/.vuepress/components/nightpost/harbor-water.mjs';
import * as home from '../site/.vuepress/components/nightpost/homestead-rules.mjs';
import { createHomesteadScene } from '../site/.vuepress/components/nightpost/homestead-scene.mjs';
import { houseDoor,nearbySite,shrine } from '../site/.vuepress/components/nightpost/harbor-world.mjs';
import { initialHomestead,sanitizeHomestead } from '../site/.vuepress/components/nightpost/homestead-state.mjs';

const mountainCoasts=mountainPeaks.map(m=>{
  const geometry=new T.IcosahedronGeometry(1,1),mesh=new T.Mesh(geometry);
  mesh.position.set(m.x,m.y,m.z);mesh.scale.set(m.sx,m.sy,m.sz);mesh.rotation.set(...m.rotation);mesh.updateMatrix();
  const coast=waterlineCoast(geometry,mesh.matrix.elements);geometry.dispose();return coast;
});

test('sea calms completely on foggy and windless days, even after a storm',()=>{
  const sea=waveField(),fog=weatherAt(7,20800,2);
  assert.ok(Array.from({length:24},(_,h)=>weatherAt(h,20800,0).swell).includes(0));
  assert.equal(sea.update(0,0,fog),0);
  sea.update(1,0,weatherAt(7,20800,4),-1,-1,true);
  assert.ok(sea.update(1,.1,fog)>0);
  for(let i=1;i<35;i++)sea.update(i*.1,.1,fog);
  assert.equal(sea.height(20,-23),0);
  assert.equal(sea.height(-45,2),0);
});

test('wind steers the dominant train without losing cross seas or jumping phase',()=>{
  const sea=waveField(),front=weatherAt(9,20800);
  const energy=axis=>sea.waves.reduce((sum,w)=>sum+Math.sign(w[axis])*w.w**2,0);
  sea.update(13,0,front,1,0);
  assert.ok(energy('x')>0 && sea.waves.some(w=>w.y<-.5 && w.w>.01));
  const before=sea.height(24,16);
  sea.update(13,0,front,1,180);
  assert.equal(sea.height(24,16),before);
  sea.update(13,0,front,1,180,true);
  assert.ok(energy('x')<0);
  assert.notEqual(sea.height(24,16),before);
  sea.update(13,0,front,0,90,true);
  assert.equal(sea.height(24,16),0);
});

test('same wind, quieter lee shore and sheltered pier than open water',()=>{
  const sea=makeWater([{x:0,z:0,sx:3,sz:3,outline:()=>1}]);
  const power=[0,0,0,0];
  for(let i=0;i<200;i++){
    sea.update(i*.25,.1,{},1,0);
    [[6,0],[-6,0],[0,5],[20,14]].forEach(([x,z],j)=>power[j]+=sea.height(x,z)**2);
  }
  assert.ok(power[0]<power[1]*.3 && power[2]<power[3]*.05 && power[1]<power[3]);
  sea.mesh.material.dispose();sea.mesh.geometry.dispose();sea.dispose();
});

test('analog swimming follows camera at partial speed; releasing cancels manual motion',()=>{
  const s={x:0,z:8,target:[0,23]};
  swimStep(s,.1,Math.PI,{steer:0,thrust:0,stickX:0,stickY:.5});
  assert.ok(Math.abs(s.z-8-.1425)<.00001);
  assert.equal(s.target,null);
  const z=s.z;
  swimStep(s,.1,0,{steer:0,thrust:0,stickX:0,stickY:0});
  assert.equal(s.z,z);
  swimStep(s,.1,Math.PI/2,{steer:0,thrust:0,stickX:0,stickY:1});
  assert.ok(s.x<-.28);
});

test('analog helm turns to face screen direction before advancing, still checks collisions',()=>{
  const boat=createFleet().at(-1),helm={active:true,stickX:0,stickY:1};
  stepFleet([boat],.1,()=>true,helm,0);
  assert.equal(boat.z,6.3);
  for(let i=0;i<20;i++)stepFleet([boat],.05,()=>true,helm,0);
  assert.ok(boat.z<6);
  const z=boat.z;
  stepFleet([boat],.1,()=>false,helm,0);
  assert.equal(boat.z,z);
  assert.ok(boat.blocked);
  stepFleet([boat],.1,()=>true,{active:true},0);
  assert.equal(boat.z,z);
});

test('real mountain waterlines stop hulls on every side without filling open water',()=>{
  for(const [i,mountain] of mountainPeaks.entries()) {
    assert.equal(navigable(mountain.x,mountain.z,mountainCoasts),false);
    for(let n=0;n<32;n++)assert.ok(Number.isFinite(mountainCoasts[i].outline(n*Math.PI/16)));
  }
  assert.equal(navigable(0,20,mountainCoasts),true);
  const mountain=mountainPeaks[0],boat={x:mountain.x,z:mountain.z+mountain.sz+6,h:Math.PI,player:true};
  for(let i=0;i<50;i++)stepFleet([boat],.1,(x,z)=>navigable(x,z,mountainCoasts),{active:true,thrust:1});
  assert.ok(boat.blocked);
  assert.ok(boat.z>mountain.z+1);
});

test('a ship can follow the real winding channel between mountain ranges',()=>{
  const coasts=mountainCoasts.slice(5),route=[[15.5,-38],[15.5,-37],[14.9,-36.5],[14.3,-35.8],[13,-34.5],[12,-32]];
  assert.ok(route.every(([x,z])=>navigable(x,z,coasts)));
  const boat={x:16.5,z:-40,h:-.4,player:true},helm={active:true,target:route[0]};
  let leg=0;
  for(let i=0;i<1200&&leg<route.length;i++) {
    if(Math.hypot(boat.x-route[leg][0],boat.z-route[leg][1])<.4){leg++;if(leg<route.length)helm.target=route[leg];}
    else stepFleet([boat],.05,(x,z)=>navigable(x,z,coasts),helm);
  }
  assert.equal(leg,route.length);
  assert.ok(boat.z>-32.5);
});

test('shallows wrap around the back of distant mountains too',()=>{
  const mountain=mountainCoasts[7],sea=makeWater([mountain]);
  const front=mountain.z+mountain.outline(Math.PI/2)+.5,back=mountain.z-mountain.outline(-Math.PI/2)-.5;
  assert.ok(back<-38,'regression covers the mountain side beyond the old water field');
  assert.ok(sea.distanceAt(mountain.x,front)<1);
  assert.ok(sea.distanceAt(mountain.x,back)<1);
  assert.equal(sea.distanceAt(mountain.x,back-20),13);
  sea.mesh.material.dispose();sea.mesh.geometry.dispose();sea.dispose();
});

test('deep water gates require proximity and depth, each rewards once',()=>{
  let state=initialState();
  assert.ok(bedDepth(diveSites.ruins.z)>18);
  assert.deepEqual(swimPoint(100,100),[13,39]);
  for(const g of gates){
    const swimmer={...g,diving:true,depth:bedDepth(g.z)-2};
    assert.equal(passGate(state,{...swimmer,depth:1}),null);
    assert.equal(passGate(state,{...swimmer,diving:false}),null);
    state=passGate(state,swimmer);
    assert.equal(passGate(state,swimmer),null);
  }
  assert.equal(state.stamps,110);
});

test('tower requires gears and repaired clock before lighting the star chart',()=>{
  let s=initialState();
  assert.ok(!courtAction(s,6).state && !courtAction(s,5).state);
  for(const i of [4,5,6]){
    s=loadState(JSON.stringify(courtAction(s,i).state));
    assert.equal(courtAction(s,i).state,undefined);
  }
  assert.equal(s.stamps,150);
});

test('reef sightings do not count as catches and the album pays only once',()=>{
  let s=initialState();
  assert.equal(observeFish(s,'unknown'),null);
  for(const id of reefFish){
    assert.equal(s.stamps,50);
    s=loadState(JSON.stringify(observeFish(s,id)));
    assert.equal(observeFish(s,id),null);
  }
  assert.equal(s.stamps,150);assert.equal(s.fish,undefined);
});

test('weather changes over 24 local hours, manual time resets even during fast forward',()=>{
  const day=20812,clock={skipHours:5};
  assert.equal(new Set(Array.from({length:24},(_,h)=>weatherAt(h,day).name)).size,climates.length);
  assert.ok(weatherAt(4,day,4).swell>weatherAt(4,day,0).swell);
  assert.equal(weatherAt(0,day).rain,weatherAt(23.99,day-1).rain);
  setHour(clock,23.9,12);advanceClock(clock,.1,0);
  assert.ok(Math.abs(clock.worldHour-12.2)<.001);
  setHour(clock,.1);advanceClock(clock,.5,0);
  assert.equal(clock.worldHour,.5);assert.equal(clock.skipHours,0);
});

test('hold to dive from the surface, hover over a drop-off and swim back to daylight',()=>{
  const s={z:9,depth:0};
  for(let i=0;i<10;i++)depthStep(s,.05,-1);
  assert.ok(s.diving && s.depth>0 && s.depth<1.6);
  const suspended=s.depth;
  for(s.z=9;s.z<=37;s.z++)depthStep(s,.05);
  assert.equal(s.depth,suspended);
  assert.equal(collectRelic(initialState(),0,{...s,x:-2,z:9}),null);
  for(let i=0;i<240;i++)depthStep(s,.05,1);
  assert.equal(s.depth,0);assert.equal(s.diving,false);
});

test('deep descent is gradual, can reverse manually and stops at the bed',()=>{
  const s={z:36,depth:0,cruise:-1};
  for(let i=0;i<60;i++)depthStep(s,.05);
  const midway=s.depth;
  assert.ok(midway>5 && midway<10);
  depthStep(s,.05,1);
  assert.ok(s.depth<midway);assert.equal(s.cruise,0);
  s.cruise=-1;
  for(let i=0;i<150;i++)depthStep(s,.05);
  assert.equal(s.depth,diveLimit(s.z));assert.equal(s.cruise,0);
  s.z=9;depthStep(s,.05);assert.equal(s.depth,diveLimit(9));
});

test('swim relative to camera, dive to collect nearby relics, restore and light altar once',()=>{
  const s={x:-2,z:6,diving:false,depth:0};
  let state=initialState();
  swimStep(s,.1,Math.PI,{thrust:1,steer:0});assert.ok(s.z>6);
  assert.equal(collectRelic(state,0,{...s,z:9}),null);
  s.diving=true;assert.equal(collectRelic(state,0,s),null);
  for(const [i,{x,z}] of relics.entries()){
    assert.equal(courtAction(state,3).state,undefined);
    s.target=[x,z];s.cruise=-1;
    for(let j=0;j<140;j++){
      swimStep(s,.05,0,{steer:0,thrust:0});
      depthStep(s,.05);
    }
    state=loadState(JSON.stringify(collectRelic(state,i,s)));
    assert.equal(collectRelic(state,i,s),null);
  }
  assert.equal(state.reefMarks,7);
  const result=courtAction(state,3).state;
  assert.equal(result.stamps,state.stamps+100);
  assert.equal(courtAction(loadState(JSON.stringify(result)),3).state,undefined);
});

test('four vessels keep hull clearance running toward each other, including a manually driven ship',()=>{
  const fleet=createFleet(),start={...fleet.at(-1)},coasts=[{x:3.8,z:9.4,sx:1.12,sz:.92,outline:()=>1.11}];
  const water=(x,z)=>navigable(x,z,coasts);
  for(let i=0;i<12000;i++){
    stepFleet(fleet,.04,water,{active:true,target:[fleet[1].x,fleet[1].z]});
    for(let a=0;a<4;a++){
      assert.ok(water(fleet[a].x,fleet[a].z));
      for(const b of fleet.slice(a+1))assert.ok(Math.hypot(fleet[a].x-b.x,fleet[a].z-b.z)>=2.72);
    }
  }
  assert.ok(Math.hypot(fleet[3].x-start.x,fleet[3].z-start.z)>1);
});
function gameCoasts(){
  const coasts=[],add=(x,z,sx,sz,variant)=>coasts.push({x,z,sx,sz,
    outline:angle=>1.11*(1+.075*Math.sin(angle*3+variant)+.049*Math.cos(angle*7+variant))});
  for(const g of [mainGround,fortGround,homesteadGround])add(g.x,g.z,g.sx,g.sz,g.variant);
  add(-15.5,-3,1.35,1.09,4);
  add(14.6,-9.2,1.6,1.43,5);add(3.8,9.4,1.12,.92,6);add(-5.1,-.7,2.35,1.87,0);
  add(0,-4.3,2.26,1.74,1);add(5.15,-.05,2.16,1.83,2);
  fisheries.slice(1).forEach(({x,z},i)=>add(x,z-2.45,3.2+i*.26,2.42,8+i));
  return coasts;
}
test('player auto-pilot reaches open water beyond the old bay boundary and steers around an island',()=>{
  const captain=createFleet().at(-1),fleet=[captain];
  for(let i=0;i<4000 && Math.hypot(captain.x-42,captain.z-38)>.3;i++)
    stepFleet(fleet,.04,(x,z)=>navigable(x,z,[]),{active:true,target:[42,38]});
  assert.ok(Math.hypot(captain.x,captain.z)>25);
  assert.ok(Math.hypot(captain.x-42,captain.z-38)<.4);

  const avoiding={...createFleet().at(-1),x:0,z:0,h:0},coasts=[{x:0,z:6,sx:2,sz:2,outline:()=>1.11}];
  const ships=[avoiding];
  for(let i=0;i<3000 && Math.hypot(avoiding.x,avoiding.z-14)>.3;i++)
    stepFleet(ships,.04,(x,z)=>navigable(x,z,coasts),{active:true,target:[0,14]});
  assert.ok(Math.hypot(avoiding.x,avoiding.z-14)<.4,'auto-pilot remains stuck at the shoreline');
  assert.ok(navigable(avoiding.x,avoiding.z,coasts));
});
test('merchant routes clear every real island without getting stuck',()=>{
  const coasts=gameCoasts();
  const fleet=createFleet(),starts=fleet.map(b=>[b.x,b.z]),blocked=[0,0,0,0];
  const water=(x,z)=>navigable(x,z,coasts);
  for(let i=0;i<30000;i++) {
    stepFleet(fleet,.04,water,{});
    fleet.forEach((b,j)=>{assert.ok(water(b.x,b.z));blocked[j]+=b.blocked?1:0;});
  }
  fleet.forEach((b,i)=>{
    assert.equal(blocked[i],0,`vessel ${i} remained blocked`);
    if(!b.player) assert.ok(Math.hypot(b.x-starts[i][0],b.z-starts[i][1])>1);
  });
});
test('two inner-bay dolphins and seven offshore animals never jump on shore or in the harbor entrance',()=>{
  const coasts=gameCoasts();
  assert.equal(dolphinWaters.filter(w=>!w.offshore).reduce((s,w)=>s+w.count,0),2);
  for(const w of dolphinWaters){
    let seed=8453,random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const move=dolphinTrack(w,random);let leaps=0;
    for(let i=0;i<5000;i++){
      const p=move(.05);
      assert.ok(navigable(p.x,p.z,coasts));
      assert.ok(Math.hypot(p.x,p.z-3.6)>(w.offshore?15:8));
      if(p.splash)leaps++;
    }
    assert.ok(leaps>=4);
  }
});
test('new land streets and castle stations fall within their playable areas',()=>{
  for(const road of [northRoad,orchardRoad])for(const p of road)
    assert.ok(onGround(p,mainGround)||onGround(p,fortGround));
  for(const {x,z} of courtStations)assert.deepEqual(hallPoint(x,z),[x,z]);
  assert.ok(Math.hypot(courtStations[2].x-courtStations[0].x,courtStations[2].z-courtStations[0].z)>8);
});
test('homestead resources, plots and residents stand on the walkable island',()=>{
  const points=[...Object.values(home.RESOURCE_NODES),...Object.values(homesteadPlots),...Object.values(homesteadNpc)];
  for(const {x,z} of points)assert.deepEqual(homesteadPoint(x,z,3),[x,z]);
  const walker={x:26,z:28.55,target:[60,60]};
  for(let i=0;i<100;i++)homesteadStep(walker,.05,0,{});
  const radius=Math.hypot((walker.x-homesteadGround.x)/homesteadGround.sx,(walker.z-homesteadGround.z)/homesteadGround.sz);
  assert.ok(radius<=.790001);
  Object.assign(walker,{x:26,z:27,target:[homesteadHouse.x,homesteadHouse.z]});
  for(let i=0;i<100;i++)homesteadStep(walker,.05,0,{});
  assert.ok(Math.hypot(walker.x-homesteadHouse.x,walker.z-homesteadHouse.z)>=1.17999);
  Object.assign(walker,{x:homesteadHouse.x,z:homesteadHouse.z,target:null});
  homesteadStep(walker,.05,0,{});
  assert.ok(Math.hypot(walker.x-homesteadHouse.x,walker.z-homesteadHouse.z)>=1.17999);
});
test('walk from the house to the northern court and back without crossing the completed house',()=>{
  const walker={...houseDoor};
  assert.equal(nearbySite(walker),'house');
  for(const [site,target] of [['shrine',[shrine.x,shrine.z+2]],['house',[houseDoor.x,houseDoor.z]],['plot-a',[23.9,25.85]]]){
    walker.target=target;
    for(let i=0;i<140&&walker.target;i++){
      homesteadStep(walker,.05,0,{},3);
      assert.ok(Math.hypot(walker.x-homesteadHouse.x,walker.z-homesteadHouse.z)>=1.17999);
    }
    assert.equal(walker.target,null);
    assert.equal(nearbySite(walker),site);
  }
  assert.equal(nearbySite({x:26,z:21}),null);
});
test('a guardian counter consumes one charge and cannot grant a second reward or settle a voyage',()=>{
  const state=home.beginExpedition(initialState(),1000);
  const g=home.createCombat('guardian',1,shrine,2000);
  assert.equal(home.settleShrine(state,g,2000),null);
  const position={playerX:shrine.x,playerZ:shrine.z+2};
  g.phase='windup';g.phaseTime=.01;
  assert.ok(home.stepCombat(g,.05,{...position,dodge:true}).includes('evaded'));
  home.stepCombat(g,.05,{...position,attack:true});
  assert.equal(g.enemyHp,10);
  assert.equal(g.shots[0].damage,3);
  for(let i=0;i<5;i++)home.stepCombat(g,.05,position);
  assert.equal(g.lastDamage,3);
  for(let i=0;i<200&&!g.result;i++)home.stepCombat(g,.05,{...position,attack:true});
  assert.equal(g.lastDamage,1);
  assert.equal(g.result,'victory');
  const win=home.settleShrine(state,g,9000);
  assert.equal(win.homestead.inventory.crystal,1);
  assert.equal(win.stamps,state.stamps+30);
  assert.equal(home.settleShrine(win,g,9100),null);
  assert.equal(home.settleShrine(win,g,90000),null);
  assert.deepEqual(win.homestead.expedition,state.homestead.expedition);
  assert.equal(loadState(JSON.stringify(win)).homestead.shrineReadyAt,69000);
});
test('the homestead dock and expedition water remain reachable by the postal boat',()=>{
  const coasts=gameCoasts();
  const walker={x:26,z:28.55};
  assert.ok(!nearDock(walker));
  for(let i=0;i<60;i++)homesteadStep(walker,.05,.04,{thrust:-1});
  assert.ok(nearDock(walker));
  assert.equal(walker.z,homesteadDock.z-.25);
  for(let i=0;i<10;i++)homesteadStep(walker,.05,0,{steer:1});
  assert.ok(Math.abs(walker.x-homesteadDock.x)<.48);
  for(let i=0;i<48;i++)homesteadStep(walker,.05,0,{thrust:1});
  assert.ok(walker.z<28);
  assert.ok(!navigable(homesteadDock.x,homesteadDock.z,coasts));
  assert.ok(navigable(expeditionPoint.x,expeditionPoint.z,coasts));
  const boat={x:homesteadDock.x,z:homesteadDock.z+1.4,h:0,player:true};
  assert.ok(nearDock(boat,true)&&navigable(boat.x,boat.z,coasts));
  for(let i=0;i<1000&&Math.hypot(boat.x-expeditionPoint.x,boat.z-expeditionPoint.z)>.3;i++)
    stepFleet([boat],.05,(x,z)=>navigable(x,z,coasts),{active:true,target:[expeditionPoint.x,expeditionPoint.z]});
  assert.ok(Math.hypot(boat.x-expeditionPoint.x,boat.z-expeditionPoint.z)<.4);
});
test('daylight travels continuously through twilight, and castle rewards survive reload without doubling',()=>{
  assert.equal(skyAt(12).night,0); assert.equal(skyAt(0).night,1);
  assert.ok(skyAt(18).twilight>.99 && skyAt(18.5).night>skyAt(18).night);
  let state={...initialState(),wax:1};
  state=courtAction(state,0).state;assert.equal(state.stamps,62);assert.equal(state.wax,0);
  assert.equal(courtAction(state,0).state,undefined);
  state=courtAction(state,2).state;state=loadState(JSON.stringify(state));
  state=courtAction(state,1).state;assert.equal(state.stamps,112);
  assert.equal(courtAction(state,1).state,undefined);
});

test('world clock follows local time continuously and manual day/night transitions never jump back',()=>{
  const date=new Date(2026,0,1,12,30,45,500);
  assert.ok(Math.abs(localHour(date)-(12+30/60+45/3600+500/3600000))<1e-10);
  const clock={wallHour:12,worldHour:12,hourOffset:0,skipHours:11};
  let wall=12;
  for(let i=0;i<20 && clock.skipHours>0;i++) {
    wall+=.1;
    advanceClock(clock,wall,.1);
  }
  assert.equal(clock.skipHours,0);
  assert.ok(skyAt(clock.worldHour).night>.5);
  const arrived=clock.worldHour;
  advanceClock(clock,wall+.25,.1);
  assert.ok(Math.abs(clock.worldHour-((arrived+.25)%24))<1e-10,'clock jumps back after the transition');

  clock.skipHours=((11-clock.worldHour+24)%24);
  advanceClock(clock,wall+.25,.016,true);
  assert.equal(clock.skipHours,0);
  assert.equal(skyAt(clock.worldHour).night,0);
  const reducedMotionArrival=clock.worldHour;
  advanceClock(clock,wall+.5,.1);
  assert.ok(Math.abs(clock.worldHour-((reducedMotionArrival+.25)%24))<1e-10);
});

test('landed fish give the matching stamps and retain previous fish without retroactive rewards', () => {
  const start={ ...initialState(), fish:readFishCounts('{"silver":2,"bad":99,"jade":-1}') };
  assert.deepEqual(start.fish,{silver:2});
  assert.equal(start.stamps,50);
  assert.equal(recordCatch(start,'unknown'),null);
  const deliveryReward=deliver(start,'云驿').stamps-start.stamps;
  let state=start;
  for(const [id,reward] of [['silver',60],['amber',80],['jade',110],['moon',150]]) {
    const next=recordCatch(state,id);
    assert.equal(next.stamps-state.stamps,reward+(id==='moon'?SHOAL_BONUS:0));
    assert.ok(reward>deliveryReward);
    state=next;
  }
  assert.deepEqual(loadState(JSON.stringify(state)),state);
  assert.deepEqual(state.fish,{silver:3,amber:1,jade:1,moon:1});
});

test('each chart destination has four distinct catches and a one-time completion prize',()=>{
  assert.equal(new Set(fishSpecies.map(f=>f.id)).size,16);
  for(const {id:zone} of fisheries) {
    let state=initialState();
    for(const [i,roll] of [.0,.5,.8,.99].entries()) {
      const {fish}=castLine(0,()=>roll,zone);
      assert.equal(fish.zone,zone);
      const next=recordCatch(state,fish.id);
      assert.equal(next.stamps-state.stamps,fish.stamps+(i===3?SHOAL_BONUS:0));
      state=loadState(JSON.stringify(next));
      assert.equal(recordCatch(state,fish.id).stamps-state.stamps,fish.stamps);
    }
    assert.equal(Object.keys(state.fish).length,4);
  }
});

test('fishing waits for a bite, handles missing the window and rewards controlled reeling', () => {
  const early=castLine(0,()=>0);
  assert.equal(hookFish(early,200),'early');
  assert.equal(stepFishing(early,early.biteAt,.016,false),'bite');
  assert.equal(stepFishing(early,early.endAt,.016,false),'missed');
  for (const roll of [.1,.65,.86,.97]) {
    const reel=(alwaysHolding,input) => {
      const line=castLine(0,()=>roll);
      line.reelInput=input;
      assert.equal(stepFishing(line,line.biteAt,.016,false),'bite');
      assert.equal(hookFish(line,line.biteAt+100),'hooked');
      let result='reel', min=1, max=0;
      for(let i=1;i<1100 && result==='reel';i++) {
        const holding=alwaysHolding || (!line.pulling && line.tension<=FISH_TENSION_WARNING);
        result=stepFishing(line,line.started+i*20,.02,holding);
        min=Math.min(min,line.tension);
        max=Math.max(max,line.tension);
      }
      assert.ok(max-min>.25);
      return result;
    };
    assert.equal(reel(true,'touch'),'snapped','touch holding without release fails for every species');
    assert.equal(reel(true,'desktop'),roll<.8?'landed':'snapped','mouse holds land common fish, but stronger fish require release');
    assert.equal(reel(false),'landed','releasing on each surge lands every species');
  }
});

test('reading the right postal clue earns the missing 50 stamps', () => {
  const start = initialState();
  assert.equal(openPack(start), null);
  assert.equal(deliver(start, '灯市'), null);
  const sent = deliver(start, '云驿');
  assert.equal(sent.stamps, 100);
  assert.equal(sent.deliveries, 1);
  assert.equal(deliver(sent, '云驿'), null);
});

test('all 15 letters have unique clues and resolve at the three physical docks', () => {
  assert.equal(jobs.length, 15);
  assert.equal(new Set(jobs.map(job => job.clue)).size, 15);
  let state = initialState();
  for (const job of jobs) {
    assert.ok(harborRoutes.includes(job.destination));
    assert.equal(deliver(state, harborRoutes.find(route => route !== job.destination)), null);
    state = deliver(state, job.destination);
  }
  assert.equal(state.stamps, 50 * 16);
  assert.equal(state.deliveries, 15);
  assert.ok(deliver(state, jobs[0].destination));
});

test('first pack draws from the same mixed pool, saves receipt and prevents a second charge', () => {
  const values=[0,.58,.8,.44,.996,0];
  const s = openPack(deliver(initialState(), '云驿'), () => values.shift());
  assert.equal(s.stamps, 0);
  assert.equal(s.pending.items.length, 5);
  assert.ok(new Set(s.pending.items.map(item=>cardById[item.id].route)).size>=3);
  assert.equal(cardById[s.pending.items.at(-1).id].tier,'HR');
  assert.equal(openPack({ ...s, stamps: 200 }), null);
  assert.deepEqual(loadState(JSON.stringify(s)), s);
  assert.equal(markRevealed(s, 0), s);
  const showing = markRevealed({ ...s, pending: { ...s.pending, torn: true } }, 0);
  assert.deepEqual(showing.pending.flipped, [0]);
  assert.equal(markRevealed(showing, 0), showing);
  assert.equal(markRevealed(showing, 5), showing);
});

test('mixed packs keep unique cards and separate rarity from finish', () => {
    for (const roll of [0, .5, .76, .875, .89, .94, .99, .998, .9999]) {
      const s = openPack({ ...initialState(), stamps: 100, opened: 1 }, () => roll);
      const pack = s.pending.items.map(item => cardById[item.id]);
      assert.equal(new Set(pack.map(card => card.id)).size, 5);
      assert.ok(pack.slice(0, 4).every(card => card.print === '原版'));
      assert.equal(pack[4].print === '原版', roll < .75);
      if (roll === .9999) assert.equal(pack[4].tier, 'UR');
    }
  assert.equal(cardById['CY-05-S'].tier, cardById['CY-05-B'].tier);
  assert.equal(cardById['CY-05'].art, cardById['CY-05-B'].art);
  assert.notEqual(cardById['HR-01'].art, cardById['CY-05'].art);
});

test('all 10,000 tickets match the published per-pack odds, with no extra rare slot', () => {
  const state = { ...initialState(), stamps: 100, opened: 1 };
  const counts = Object.fromEntries(FINALE_ODDS.map(({ key }) => [key, 0]));
  const seen = new Set();
  for (let i = 0; i < 10000; i++) {
    const ticket = (i + .5) / 10000;
    const band = finaleBand(ticket);
    const values = [.18, .65, .32, .93, ticket, (i % 7) / 7];
    const s = openPack(state, () => values.shift());
    const card = cardById[s.pending.items[4].id];
    const actual = card.print === '原版' ? 'base' : parallelPrints.has(card.print) ? card.print : card.tier;
    assert.equal(actual, band);
    counts[actual]++;
    assert.ok(s.pending.items.slice(0, 4).every(item => ['N', 'R'].includes(cardById[item.id].tier)));
    seen.add(card.id);
  }
  assert.deepEqual(counts, { base:7500, 银折:1200, 烫金:100, 黑曜:200, SR:700, SSR:250, HR:45, UR:5 });
  assert.ok(['HR-01', 'HR-02', 'UR-01', 'UR-02'].every(id => seen.has(id)));
});

test('the expanded catalog retains old IDs and has original artwork for every non-parallel card', () => {
  assert.equal(cards.length, 372);
  assert.equal(cards.filter(card => card.tier === 'SSR').length, 12);
  assert.equal(cards.filter(card => card.tier === 'HR').length, 11);
  assert.equal(cards.filter(card => card.tier === 'UR').length, 4);
  assert.equal(new Set(cards.map(card => card.id)).size, cards.length);
  const originalArt = cards.filter(card => !parallelPrints.has(card.print));
  assert.equal(originalArt.length, 180);
  assert.equal(originalArt.length, new Set(originalArt.map(card => card.art)).size);
  for (const route of routes) {
    const set = cards.filter(card => card.route === route);
    assert.deepEqual(['原版', '银折', '烫金', '黑曜'].map(print => set.filter(card => card.print === print).length), [24, 24, 6, 2]);
    assert.equal(set.filter(card => !parallelPrints.has(card.print) && card.print !== '原版').length, 6);
  }
  for (const card of cards.filter(c => parallelPrints.has(c.print))) {
    assert.equal(cardById[card.subject].art, card.art);
    assert.equal(cardById[card.subject].tier, card.tier);
  }
  const legacy = { ...initialState(), opened:1, pending:{ demo:true,torn:false,flipped:[],
    items:['LM-01','CY-02','LM-03','CY-05-S','HR-01'].map(id=>({id,fresh:true,wax:0})) } };
  assert.deepEqual(loadState(JSON.stringify(legacy)), legacy);
});

test('every unique artwork is a WebP within the shared download size budget', async () => {
  const names = [...new Set(cards.map(card => card.art))];
  const images = await Promise.all(names.map(name => readFile(new URL(`../site/.vuepress/components/nightpost/art/${name}.webp`, import.meta.url))));
  assert.ok(images.every(image => image.subarray(8, 12).toString() === 'WEBP' && image.length < 256 * 1024));
  assert.equal(new Set(images.map(image => createHash('sha256').update(image).digest('hex'))).size, 180);
  assert.ok(images.reduce((size, image) => size + image.length, 0) < 13 * 1024 * 1024);
});

test('the shared pool can draw every base card and every route without a selector', () => {
  const portraits = cards.filter(card => card.collection === '夜邮人物志');
  assert.equal(new Set(portraits.map(card => card.art)).size, 83);
  const state = { ...initialState(), stamps:100 };
  const bases = cards.filter(card => card.print === '原版');
  const seen = new Set();
  for (let i=0;i<bases.length;i++) {
    seen.add(openPack(state, () => (i+.5)/bases.length).pending.items[0].id);
  }
  assert.equal(seen.size,bases.length);
  assert.deepEqual(new Set([...seen].map(id=>cardById[id].route)),new Set(routes));
});

test('a fresh card stays hidden until flipped; an older copy never becomes locked again', () => {
  const start = { ...initialState(), stamps: 200, owned: { 'LM-01': 1 } };
  const rolls=[0,.58,.8,.44,.996,0];
  const ordered = openPack(start, () => rolls.shift());
  assert.equal(isCollected(ordered, 'LM-01'), true);
  assert.equal(isCollected(ordered, 'HR-01'), false);
  const torn = { ...ordered, pending: { ...ordered.pending, torn: true } };
  const one = markRevealed(torn, 4);
  assert.equal(isCollected(one, 'HR-01'), true);
  assert.equal(isCollected(one, ordered.pending.items[1].id), false);
  assert.equal(collectPack(one), null);
  let shown = one;
  for (const index of [0, 1, 2, 3]) shown = markRevealed(shown, index);
  const collected = collectPack(shown);
  assert.equal(collected.pending, null);
  assert.deepEqual(collected.owned, ordered.owned);
  assert.equal(collected.stamps, 100);
  const again = openPack(collected, () => .5);
  assert.equal(again.stamps, 0);
  assert.equal(again.opened, 2);
  assert.deepEqual(loadState(JSON.stringify(again)), again);
});

test('known duplicates accumulate counts and wax exactly once', () => {
  const known = Object.fromEntries(cards.map(({ id }) => [id, 1]));
  const s = openPack({ ...initialState(), stamps: 100, opened: 1, owned: known }, () => 0);
  assert.equal(s.pending.items.length, 5);
  assert.ok(s.pending.items.every(item => !item.fresh && s.owned[item.id] === 2));
  assert.equal(s.wax, 5);
  assert.deepEqual(loadState('not json'), initialState());
});

const stockedHomestead = (stage = 1) => {
  const base = initialHomestead();
  return {...initialState(),homestead:{...base,houseStage:stage,
    inventory:Object.fromEntries(Object.keys(base.inventory).map(id=>[id,100]))}};
};

test('completed houses keep furniture and rotations; bad inputs and unfinished houses cannot place items',()=>{
  const before=stockedHomestead(3);
  delete before.homestead.room;
  const migrated=loadState(JSON.stringify(before));
  assert.equal(migrated.homestead.room[0].id,'bed');
  assert.equal(home.furnish(stockedHomestead(2),5,'desk'),null);
  for(const args of [[12,'bed'],[-1,'bed'],[2,'__proto__'],[2,'tea',4],[1.5,'desk']])
    assert.equal(home.furnish(migrated,...args),null);
  const next=home.furnish(migrated,6,'desk',3);
  assert.equal(migrated.homestead.room[6],undefined);
  assert.deepEqual(loadState(JSON.stringify(next)),next);
  const cleared=home.furnish(next,6,null);
  assert.deepEqual(cleared,migrated);
  next.homestead.room[2]={id:'unknown',turn:0};
  assert.equal(loadState(JSON.stringify(next)).homestead.room[2],undefined);
});

test('guardian rendered lunge never accumulates and leaving the fight resets its mesh',()=>{
  const scene=new T.Scene();
  let guardian;
  function group(parent,x,y,z){
    const node=new T.Group();node.position.set(x,y,z);parent.add(node);
    if(x===shrine.x&&z===shrine.z)guardian=node;
    return node;
  }
  const mat=()=>new T.MeshBasicMaterial();
  const primitive=(parent)=>{const o=group(parent,0,0,0);o.material=mat();return o;};
  const noop=()=>{};
  const view=createHomesteadScene({T,scene,group,mat,box:primitive,cyl:primitive,geom:primitive,
    glow:primitive,stand:noop,lantern:noop,pavilion:noop,roof:noop,courier:()=>({person:new T.Group(),body:new T.Group()})});
  const c=home.createCombat('guardian');
  const captain={x:shrine.x,z:shrine.z+2};
  view.sync(initialHomestead());
  let furthest=0;
  for(let i=0;i<360;i++){
    c.phase=i%90<45?'windup':'recover';c.phaseTime=(1-i%45/45)*(c.phase==='windup'?.85:.6);
    view.update(i/60,1/60,{activity:'homestead',combat:c,captain});
    furthest=Math.max(furthest,Math.hypot(guardian.position.x-shrine.x,guardian.position.z-shrine.z));
  }
  assert.ok(furthest>.3&&furthest<.35);
  view.update(6,1/60,{activity:'homestead',captain});
  assert.equal(guardian.position.z,shrine.z);
  assert.equal(guardian.position.x,shrine.x);
});

test('mouse-directed shots follow aim instead of snapping to the enemy',()=>{
  for(const dir of [1,-1]){
    const c=home.createCombat('guardian');
    const p={playerX:shrine.x,playerZ:shrine.z+2};
    home.stepCombat(c,.05,{...p,attack:true,shotAim:{x:0,z:dir}});
    for(let i=0;i<12;i++)home.stepCombat(c,.05,p);
    assert.equal(c.enemyHp,dir===1?10:9);
  }
});

test('v1 saves migrate once without touching cards, fish, reef, castle or pending packs',()=>{
  const pending={items:['LM-01','CY-02','LM-03','CY-05-S','HR-01'].map(id=>({id,fresh:true,wax:0})),torn:false,flipped:[0]};
  const legacy={version:1,stamps:80,wax:3,deliveries:2,opened:1,owned:{'LM-01':2},pending,
    fish:{silver:2},reefMarks:5,reefSeen:{coral:true},gates:1,reefLit:true,towerStep:3};
  const migrated=loadState(JSON.stringify(legacy));
  assert.equal(migrated.version,2);
  assert.deepEqual(migrated.homestead,initialHomestead());
  for(const key of ['stamps','wax','deliveries','opened','owned','pending','fish','reefMarks','reefSeen','gates','reefLit','towerStep'])
    assert.deepEqual(migrated[key],legacy[key]);
  assert.deepEqual(loadState(JSON.stringify(migrated)),migrated);
});

test('homestead cleaning removes unknown IDs, negative amounts and conflicting plots only',()=>{
  const raw=initialHomestead();
  raw.houseStage=3;raw.inventory.wood=-4;raw.inventory.stone=12.5;raw.inventory.crystal=7;raw.inventory.unknown=99;
  raw.tools.axe=9;raw.tools.pick=2;
  raw.facilities={'plot-a':{facilityId:'farm',level:1},'plot-b':{facilityId:'farm',level:1},
    'plot-c':{facilityId:'unknown',level:1},'plot-d':{facilityId:'coop',level:1}};
  raw.nodes={'wood-a':{respawnAt:5000},bad:{respawnAt:1},'stone-a':{respawnAt:-2}};
  raw.crops={'soil-a':{cropId:'turnip',plantedAt:100},'soil-b':{cropId:'bad',plantedAt:100}};
  raw.animals={'hen-a':{fedAt:100,readyAt:50},'hen-b':{fedAt:100,readyAt:200}};
  raw.commissions.completed={'first-meal':true,bad:true};
  const clean=sanitizeHomestead(raw);
  assert.equal(clean.inventory.wood,0);assert.equal(clean.inventory.stone,0);assert.equal(clean.inventory.crystal,7);
  assert.equal(clean.inventory.unknown,undefined);assert.equal(clean.tools.axe,0);assert.equal(clean.tools.pick,2);
  assert.deepEqual(Object.keys(clean.facilities),['plot-a','plot-d']);
  assert.deepEqual(clean.nodes,{'wood-a':{respawnAt:5000}});
  assert.deepEqual(clean.crops,{'soil-a':{cropId:'turnip',plantedAt:100}});
  assert.deepEqual(clean.animals,{'hen-b':{fedAt:100,readyAt:200}});
  assert.deepEqual(clean.commissions.completed,{'first-meal':true});
});

test('gathering checks range, cooldown and regeneration while tools increase real yield',()=>{
  let state=initialState(),node=home.RESOURCE_NODES['wood-a'];
  assert.equal(home.gatherNode(state,'bad',1000,node),null);
  assert.equal(home.gatherNode(state,'wood-a',1000,{x:0,z:0}),null);
  state=home.gatherNode(state,'wood-a',1000,node);
  assert.equal(state.homestead.inventory.wood,4);
  assert.equal(home.gatherNode(state,'wood-a',1000,node),null);
  assert.equal(home.gatherNode(state,'wood-a',20000,node),null);
  state={...state,homestead:{...state.homestead,tools:{...state.homestead.tools,axe:2}}};
  state=home.gatherNode(state,'wood-a',21000,node);
  assert.equal(state.homestead.inventory.wood,10);
  assert.equal(home.gatherNode(state,'wood-b',21000,home.RESOURCE_NODES['wood-b']),null,'global action interval blocks double taps');
});

test('building and crafting are atomic, staged and cannot duplicate occupied facilities',()=>{
  assert.equal(home.buildHouse(initialState()),null);
  let state=stockedHomestead(0),before=state.homestead.inventory.wood;
  state=home.buildHouse(state);assert.equal(state.homestead.houseStage,1);
  assert.equal(state.homestead.inventory.wood,before-home.HOUSE_COSTS[1].wood);
  assert.equal(home.craftTool(state,'harpoon'),null,'a workbench is required');
  state=home.placeFacility(state,'plot-a','workbench');
  assert.equal(home.placeFacility(state,'plot-a','farm'),null);
  assert.equal(home.placeFacility(state,'plot-b','workbench'),null);
  state=home.craftTool(state,'harpoon');assert.equal(state.homestead.tools.harpoon,1);
  const inventory=state.homestead.inventory;
  assert.equal(home.placeFacility(state,'plot-b','unknown'),null);
  assert.deepEqual(state.homestead.inventory,inventory);
  state=home.buildHouse(state);state=home.placeFacility(state,'plot-b','farm');state=home.placeFacility(state,'plot-c','coop');
  assert.equal(state.homestead.houseStage,2);assert.equal(Object.keys(state.homestead.facilities).length,3);
  assert.equal(home.buildHouse({...state,homestead:{...state.homestead,inventory:{...state.homestead.inventory,crystal:0}}}),null);
  state=home.buildHouse(state);
  assert.equal(state.homestead.houseStage,3);assert.equal(home.buildHouse(state),null);
});

test('crops grow offline and hens cannot be fed or harvested twice',()=>{
  let state=stockedHomestead(2);
  state=home.placeFacility(state,'plot-a','farm');state=home.placeFacility(state,'plot-b','coop');
  state=home.plantCrop(state,'soil-a','turnip',1000);
  assert.equal(home.plantCrop(state,'soil-a','wheat',1000),null);
  assert.equal(home.harvestCrop(state,'soil-a',45_999),null);
  const before=state.homestead.inventory.turnip;
  state=home.harvestCrop(state,'soil-a',46_000);assert.equal(state.homestead.inventory.turnip,before+3);
  assert.equal(home.harvestCrop(state,'soil-a',46_000),null);
  state=home.feedHen(state,'hen-a',50_000);assert.equal(home.feedHen(state,'hen-a',50_001),null);
  assert.equal(home.collectEgg(state,'hen-a',94_999),null);
  const eggs=state.homestead.inventory.egg;state=home.collectEgg(state,'hen-a',95_000);
  assert.equal(state.homestead.inventory.egg,eggs+1);assert.equal(home.collectEgg(state,'hen-a',95_000),null);
});

test('commissions feed their rewards back into the final house and rotate expiring orders once',()=>{
  let state=stockedHomestead(2);
  state={...state,homestead:{...state.homestead,inventory:{...state.homestead.inventory,sharkTooth:0}}};
  assert.equal(home.completeCommission(state,'clear-channel',1000),null,'shark proof is required');
  state=home.completeCommission(state,'first-meal',1000);
  assert.equal(state.homestead.inventory.crystal,101);assert.equal(state.stamps,90);
  assert.equal(home.completeCommission(state,'first-meal',1000),null);
  state={...state,homestead:{...state.homestead,inventory:{...state.homestead.inventory,sharkTooth:2}}};
  state=home.completeCommission(state,'clear-channel',1001);
  assert.equal(state.homestead.inventory.moonShard,101);assert.equal(state.stamps,150);
  state=home.acceptRotation(state,2000);const offer=home.rotationOrder(state);
  assert.ok(offer && offer.id==='rotation-0');assert.equal(home.acceptRotation(state,2000),null);
  assert.equal(home.completeCommission(state,offer.id,offer.expiresAt+1),null);
  state=home.completeCommission(state,offer.id,offer.expiresAt);
  assert.equal(state.homestead.commissions.rotation,1);assert.equal(home.rotationOrder(state),null);
  assert.equal(home.completeCommission(state,offer.id,offer.expiresAt),null);
});

test('expedition identity survives reload, rejects stale settlement and enforces cooldown',()=>{
  let state=home.beginExpedition(initialState(),1000);
  assert.deepEqual(state.homestead.expedition.active,{runId:1,kind:'shark'});
  assert.deepEqual(loadState(JSON.stringify(state)).homestead.expedition.active,state.homestead.expedition.active);
  assert.equal(home.settleExpedition(state,0,2000),null);
  state=home.settleExpedition(state,1,2000);
  assert.equal(state.homestead.inventory.sharkTooth,4);assert.equal(state.homestead.stats.sharks,1);
  assert.equal(home.settleExpedition(state,1,2000),null);assert.equal(home.beginExpedition(state,2001),null);
  state=home.beginExpedition(state,14_000);assert.equal(state.homestead.expedition.active.kind,'salvage');
  state=home.settleExpedition(state,2,15_000);state=home.beginExpedition(state,28_000);
  assert.equal(state.homestead.expedition.active.kind,'shark');
});

test('fresh save can engage a visible target without crafting or duplicating rewards',()=>{
  const state=initialState(),ship={x:0,z:6,h:0};
  assert.equal(home.nextEncounter(state.homestead),'shark');
  assert.equal(state.homestead.expedition.active,null);
  const water=(x,z)=>x<0 && z>6;
  const point=home.encounterPoint(ship,water);
  assert.ok(water(point.x,point.z));
  assert.equal(home.encounterPoint(ship,()=>false),null);
  const fight=home.createCombat('shark',state.homestead.tools.harpoon,ship);
  fight.enemyX=point.x;fight.enemyZ=point.z;
  for(let i=0;i<180&&!fight.result;i++)home.stepCombat(fight,.05,{playerX:0,playerZ:6,attack:true});
  assert.equal(fight.result,'victory');
  const next=home.settleExpedition(home.beginExpedition(state,1000),1,7500);
  assert.equal(next.stamps,state.stamps+25);
  assert.equal(home.nextEncounter(next.homestead),'salvage');
  assert.equal(home.settleExpedition(next,1,8000),null);
});

test('approaching shark reaches striking distance before its first warning',()=>{
  const combat=home.createCombat('shark',0);
  const events=[];
  for(let i=0;i<100;i++)events.push(...home.stepCombat(combat,.05,{playerX:0,playerZ:0}));
  assert.ok(events.includes('warning')&&events.indexOf('hurt')>events.indexOf('warning'));
});

test('harpoon range, cooldown, telegraphs and dodge drive both real combat outcomes',()=>{
  const combat=home.createCombat('shark',1,{x:0,z:0});
  combat.enemyCooldown=99;
  assert.deepEqual(home.stepCombat(combat,.05,{playerX:0,playerZ:0,attack:true}),['miss']);
  combat.enemyZ=-5;combat.attackCooldown=0;
  assert.ok(home.stepCombat(combat,.05,{playerX:0,playerZ:0,attack:true}).includes('launch'));
  assert.equal(combat.enemyHp,6);
  assert.equal(combat.shots.length,1);
  for(let i=0;i<11;i++)home.stepCombat(combat,.05,{playerX:0,playerZ:0});
  assert.equal(combat.enemyHp,5);
  assert.equal(combat.shots.length,0);
  assert.ok(!home.stepCombat(combat,.05,{playerX:0,playerZ:0,attack:true}).includes('hit'),'attack cooldown prevents held-button hits');
  combat.enemyCooldown=99;
  while(!combat.result){combat.attackCooldown=0;home.stepCombat(combat,.05,{playerX:0,playerZ:0,attack:true});}
  assert.equal(combat.result,'victory');

  const dodged=home.createCombat('reef',2,{x:0,z:0});
  dodged.enemyZ=-1;dodged.phase='windup';dodged.phaseTime=.01;
  const events=home.stepCombat(dodged,.05,{playerX:0,playerZ:0,dodge:true});
  assert.ok(events.includes('evaded'));assert.equal(dodged.playerHp,4);assert.ok(dodged.dodgeCooldown>2);
  const hurt=home.createCombat('shark',1,{x:0,z:0});
  hurt.enemyZ=-1;hurt.phase='windup';hurt.phaseTime=.01;
  assert.ok(home.stepCombat(hurt,.05,{playerX:0,playerZ:0}).includes('hurt'));assert.equal(hurt.playerHp,3);
  const beast=home.createCombat('reef',3,{x:0,z:0});beast.enemyZ=-4;beast.enemyCooldown=99;
  while(!beast.result){beast.attackCooldown=0;home.stepCombat(beast,.05,{playerX:0,playerZ:0,attack:true});}
  assert.equal(beast.result,'victory');assert.equal(beast.kind,'reef');
});

test('directional wave can miss, slows on impact and cannot bypass cooldown',()=>{
  const player={playerX:0,playerZ:0};
  for(const miss of [true,false]){
    const c=home.createCombat('shark',0);
    c.enemyZ=-5;
    const cast={...player,skill:'wave',aim:miss?{x:1,z:0}:null};
    assert.ok(home.stepCombat(c,.05,cast).includes('wave'));
    assert.equal(c.enemyHp,6);
    assert.ok(!home.stepCombat(c,.05,cast).includes('wave'));
    for(let i=0;i<18;i++)home.stepCombat(c,.05,player);
    assert.equal(c.enemyHp,miss?6:4);
    assert.equal(c.slowUntil>c.time,!miss);
    assert.equal(c.shots.length,0);
  }
});
test('star fixes its field on cast and checks position separately on each pulse',()=>{
  const g=home.createCombat('guardian'),pos={playerX:shrine.x,playerZ:shrine.z+2};
  home.stepCombat(g,.05,{...pos,skill:'star'});
  assert.equal(g.enemyHp,10);
  for(let i=0;i<14;i++)home.stepCombat(g,.05,pos);
  assert.equal(g.enemyHp,9);
  g.enemyX+=2;
  for(let i=0;i<9;i++)home.stepCombat(g,.05,pos);
  assert.equal(g.enemyHp,9);
  g.enemyX-=2;
  for(let i=0;i<10;i++)home.stepCombat(g,.05,pos);
  assert.equal(g.enemyHp,8);
  assert.equal(g.zone,null);
});
test('guardian targets the old location; sidestepping avoids its bolt',()=>{
  for(const moved of [true,false]){
    const g=home.createCombat('guardian'),pos={playerX:shrine.x,playerZ:shrine.z+2};
    for(let i=0;i<21;i++)home.stepCombat(g,.05,pos);
    assert.deepEqual(g.lock,{x:pos.playerX,z:pos.playerZ});
    if(moved)pos.playerX+=1.4;
    for(let i=0;i<43;i++)home.stepCombat(g,.05,pos);
    assert.equal(g.playerHp,moved?4:3);
    assert.equal(g.charged,moved);
  }
});
