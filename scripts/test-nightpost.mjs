import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { cards, cardById, harborRoutes, jobs, parallelPrints, routes } from '../site/.vuepress/components/nightpost/catalog.mjs';
import { FINALE_ODDS, collectPack, deliver, finaleBand, initialState, isCollected, loadState, markRevealed, openPack, readFishCounts, recordCatch } from '../site/.vuepress/components/nightpost/rules.mjs';
import { FISH_TENSION_WARNING, SHOAL_BONUS, castLine, fisheries, fishSpecies, hookFish, stepFishing } from '../site/.vuepress/components/nightpost/harbor-activities.mjs';
import { advanceClock,courtAction,courtStations,createFleet,dolphinTrack,dolphinWaters,fortGround,hallPoint,localHour,mainGround,mountainGrounds,navigable,northRoad,onGround,orchardRoad,skyAt,stepFleet } from '../site/.vuepress/components/nightpost/harbor-world.mjs';
import { climates,collectRelic,observeFish,reefFish,relics,setHour,swimStep,weatherAt } from '../site/.vuepress/components/nightpost/harbor-world.mjs';
import { bedDepth,depthStep,diveLimit,diveSites,gates,passGate,swimPoint } from '../site/.vuepress/components/nightpost/harbor-world.mjs';
import { makeWater,waveField } from '../site/.vuepress/components/nightpost/harbor-water.mjs';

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

test('mountain ranges are solid and stop a ship sailing at full throttle',()=>{
  const mountain=mountainGrounds[0];
  assert.equal(navigable(mountain.x,mountain.z,mountainGrounds),false);
  assert.equal(navigable(0,20,mountainGrounds),true);
  const boat={x:mountain.x,z:mountain.z+mountain.sz+6,h:Math.PI,player:true};
  for(let i=0;i<50;i++)stepFleet([boat],.1,(x,z)=>navigable(x,z,mountainGrounds),{active:true,thrust:1});
  assert.ok(boat.blocked);
  assert.ok(boat.z>mountain.z+mountain.sz+1);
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
  for(const g of [mainGround,fortGround])add(g.x,g.z,g.sx,g.sz,g.variant);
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
