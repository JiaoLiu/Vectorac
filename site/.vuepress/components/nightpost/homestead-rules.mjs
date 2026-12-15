import {
  ANIMAL_IDS, COMMISSION_IDS, CROP_IDS, FACILITY_IDS, FACILITY_STAGE, ITEM_IDS,
  NODE_IDS, PLOT_IDS, SOIL_IDS, TOOL_IDS, expeditionKind,
} from './homestead-state.mjs';
import { shrine } from './harbor-world.mjs';

export { ANIMAL_IDS, FACILITY_STAGE, PLOT_IDS, SOIL_IDS };

export const ITEM_NAMES = {
  wood:'木材',stone:'石料',fiber:'纤维',crystal:'晶石',sharkTooth:'鲨鱼牙',
  moonShard:'月渊碎片',turnip:'星萝卜',wheat:'灯麦',egg:'鸡蛋',
};
export const TOOL_NAMES = {axe:'斧头',pick:'镐子',harpoon:'鱼叉'};
export const HOUSE_COSTS = [
  null,
  {wood:8,stone:4,fiber:4},
  {wood:16,stone:10,fiber:6},
  {wood:22,stone:16,crystal:2},
];
export const FACILITIES = {
  workbench:{name:'工作台',cost:{wood:6,stone:4,fiber:2}},
  farm:{name:'农田',cost:{wood:6,stone:3,fiber:4}},
  coop:{name:'鸡舍',cost:{wood:10,stone:5,fiber:6}},
  lantern:{name:'引航灯',cost:{wood:4,stone:4,crystal:1}},
};
export const TOOL_RECIPES = {
  axe:[null,{wood:6,stone:3,fiber:2},{wood:12,stone:8,fiber:4},{wood:18,stone:12,moonShard:2}],
  pick:[null,{wood:5,stone:5,fiber:2},{wood:10,stone:12,fiber:4},{wood:16,stone:18,moonShard:2}],
  harpoon:[null,{wood:8,stone:4,fiber:4},{wood:12,stone:8,sharkTooth:2},{wood:18,stone:12,moonShard:2}],
};
export const RESOURCE_NODES = {
  'wood-a':{kind:'wood',name:'倒伏原木',x:22.7,z:25.8},
  'wood-b':{kind:'wood',name:'海岸枯木',x:25.0,z:28.3},
  'stone-a':{kind:'stone',name:'露头岩层',x:30.1,z:24.6},
  'stone-b':{kind:'stone',name:'滩边碎石',x:29.8,z:26.6},
  'fiber-a':{kind:'fiber',name:'坚韧海草',x:23.0,z:22.7},
  'fiber-b':{kind:'fiber',name:'岛上亚麻',x:27.9,z:21.8},
  'wood-c':{kind:'wood',name:'松林旧木',x:19.4,z:22.1},
  'wood-d':{kind:'wood',name:'山谷杉木',x:22.2,z:18.1},
  'stone-c':{kind:'stone',name:'东岭矿脉',x:32.8,z:20.5},
  'stone-d':{kind:'stone',name:'古道石堆',x:29.5,z:17.4},
  'fiber-c':{kind:'fiber',name:'风铃草',x:20.8,z:19.9},
  'fiber-d':{kind:'fiber',name:'山脚芦苇',x:31.6,z:22.7},
};
export const CROPS = {
  turnip:{name:'星萝卜',duration:45_000,yield:3},
  wheat:{name:'灯麦',duration:60_000,yield:3},
};
export const HEN_DURATION = 45_000;
export const COMMISSIONS = {
  'first-meal':{name:'新家第一餐',npc:'阿禾',stage:1,cost:{turnip:2,egg:2},reward:{crystal:1},stamps:40},
  'clear-channel':{name:'清理航道',npc:'岩叔',stage:2,cost:{sharkTooth:2},reward:{crystal:1,moonShard:1},stamps:60},
};
export const ROTATION_ORDERS = [
  {name:'灯塔补给',cost:{wood:8,fiber:5},reward:{stone:5},stamps:25},
  {name:'厨房订货',cost:{turnip:3,wheat:3},reward:{wood:7,fiber:4},stamps:30},
  {name:'工坊订货',cost:{stone:8,egg:2},reward:{wood:8,fiber:5},stamps:35},
];
export const EXPEDITIONS = {
  salvage:{name:'漂浮物资',reward:{wood:6,stone:4,fiber:4},stamps:10},
  shark:{name:'裂鳍鲨',reward:{sharkTooth:4},stamps:25},
  reef:{name:'雾礁兽',reward:{moonShard:2,crystal:1},stamps:45},
};
export const GATHER_INTERVAL = 450;
export const NODE_RESPAWN = 20_000;
export const ORDER_DURATION = 5 * 60_000;
export const EXPEDITION_COOLDOWN = 6_000;

const hasFacility = (home,id) => Object.values(home.facilities).some(f => f.facilityId === id);
const validTime = now => Number.isSafeInteger(now) && now >= 0;
const distance = (a,x,z) => Math.hypot(a.x-x,a.z-z);

function spend(home,cost) {
  const inventory = {...home.inventory};
  for (const [id,amount] of Object.entries(cost)) {
    if (!ITEM_IDS.includes(id) || !Number.isSafeInteger(amount) || amount < 0 || inventory[id] < amount) return null;
    inventory[id] -= amount;
  }
  return inventory;
}
function grant(home,reward) {
  const inventory = {...home.inventory};
  for (const [id,amount] of Object.entries(reward || {})) {
    const value = inventory[id] + amount;
    if (!ITEM_IDS.includes(id) || !Number.isSafeInteger(value) || value < 0) return null;
    inventory[id] = value;
  }
  return inventory;
}
function nextWith(state,home,stamps = state.stamps) {
  if (!Number.isSafeInteger(stamps) || stamps < 0) return null;
  return {...state,homestead:home,stamps};
}
function replaceInventory(state,home,inventory) {
  return nextWith(state,{...home,inventory});
}

export function gatherNode(state,nodeId,now,position) {
  const home = state.homestead, node = RESOURCE_NODES[nodeId];
  if (!node || !validTime(now) || !position || !Number.isFinite(position.x) || !Number.isFinite(position.z) ||
      distance(node,position.x,position.z) > 1.8 || now < home.lastGatherAt + GATHER_INTERVAL ||
      (home.nodes[nodeId]?.respawnAt || 0) > now) return null;
  const tool = node.kind === 'wood' ? 'axe' : node.kind === 'stone' ? 'pick' : null;
  const base = node.kind === 'stone' ? 3 : 4;
  const amount = base + (tool ? home.tools[tool] : 0);
  const inventory = grant(home,{[node.kind]:amount});
  if (!inventory) return null;
  return nextWith(state,{...home,inventory,lastGatherAt:now,
    nodes:{...home.nodes,[nodeId]:{respawnAt:now+NODE_RESPAWN}}});
}

export function buildHouse(state) {
  const home = state.homestead;
  if (home.houseStage >= 3) return null;
  const inventory = spend(home,HOUSE_COSTS[home.houseStage+1]);
  return inventory && replaceInventory(state,{...home,houseStage:home.houseStage+1},inventory);
}

export function placeFacility(state,plotId,facilityId) {
  const home = state.homestead;
  if (!PLOT_IDS.includes(plotId) || !FACILITY_IDS.includes(facilityId) || home.facilities[plotId] ||
      hasFacility(home,facilityId) || home.houseStage < FACILITY_STAGE[facilityId]) return null;
  const inventory = spend(home,FACILITIES[facilityId].cost);
  return inventory && replaceInventory(state,{...home,
    facilities:{...home.facilities,[plotId]:{facilityId,level:1}}},inventory);
}

export function craftTool(state,toolId) {
  const home = state.homestead;
  if (!TOOL_IDS.includes(toolId) || !hasFacility(home,'workbench') || home.tools[toolId] >= 3) return null;
  const inventory = spend(home,TOOL_RECIPES[toolId][home.tools[toolId]+1]);
  return inventory && replaceInventory(state,{...home,
    tools:{...home.tools,[toolId]:home.tools[toolId]+1}},inventory);
}

export function plantCrop(state,soilId,cropId,now) {
  const home = state.homestead;
  if (!SOIL_IDS.includes(soilId) || !CROP_IDS.includes(cropId) || !validTime(now) ||
      !hasFacility(home,'farm') || home.crops[soilId]) return null;
  return nextWith(state,{...home,crops:{...home.crops,[soilId]:{cropId,plantedAt:now}}});
}

export function harvestCrop(state,soilId,now) {
  const home = state.homestead, crop = home.crops[soilId];
  if (!crop || !validTime(now) || now < crop.plantedAt + CROPS[crop.cropId].duration) return null;
  const inventory = grant(home,{[crop.cropId]:CROPS[crop.cropId].yield});
  if (!inventory) return null;
  const crops = {...home.crops}; delete crops[soilId];
  return nextWith(state,{...home,inventory,crops,stats:{...home.stats,harvests:home.stats.harvests+1}});
}

export function feedHen(state,animalId,now) {
  const home = state.homestead;
  if (!ANIMAL_IDS.includes(animalId) || !validTime(now) || !hasFacility(home,'coop') || home.animals[animalId]) return null;
  const inventory = spend(home,{wheat:1});
  return inventory && nextWith(state,{...home,inventory,
    animals:{...home.animals,[animalId]:{fedAt:now,readyAt:now+HEN_DURATION}}});
}

export function collectEgg(state,animalId,now) {
  const home = state.homestead, animal = home.animals[animalId];
  if (!animal || !validTime(now) || now < animal.readyAt) return null;
  const inventory = grant(home,{egg:1});
  if (!inventory) return null;
  const animals = {...home.animals}; delete animals[animalId];
  return nextWith(state,{...home,inventory,animals,stats:{...home.stats,eggs:home.stats.eggs+1}});
}

export function commissionBoard(state) {
  const home = state.homestead;
  return COMMISSION_IDS.map(id => ({id,...COMMISSIONS[id],completed:!!home.commissions.completed[id],
    available:home.houseStage >= COMMISSIONS[id].stage}));
}

export function acceptRotation(state,now) {
  const home = state.homestead, commissions = home.commissions;
  if (!validTime(now) || !COMMISSION_IDS.every(id => commissions.completed[id]) || commissions.offers.rotation) return null;
  const offer = {id:`rotation-${commissions.rotation}`,expiresAt:now+ORDER_DURATION};
  return nextWith(state,{...home,commissions:{...commissions,offers:{rotation:offer}}});
}

export function rotationOrder(state) {
  const offer = state.homestead.commissions.offers.rotation;
  if (!offer) return null;
  return {...ROTATION_ORDERS[state.homestead.commissions.rotation%ROTATION_ORDERS.length],...offer};
}

export function completeCommission(state,id,now) {
  const home = state.homestead, commissions = home.commissions;
  if (!validTime(now)) return null;
  let definition, rotation = false;
  if (COMMISSION_IDS.includes(id)) {
    definition = COMMISSIONS[id];
    if (commissions.completed[id] || home.houseStage < definition.stage) return null;
  } else {
    const offer = commissions.offers.rotation;
    if (!offer || offer.id !== id || now > offer.expiresAt) return null;
    definition = {...ROTATION_ORDERS[commissions.rotation%ROTATION_ORDERS.length],...offer};
    rotation = true;
  }
  let inventory = spend(home,definition.cost);
  if (!inventory) return null;
  inventory = grant({...home,inventory},definition.reward);
  if (!inventory) return null;
  const nextCommissions = rotation
    ? {offers:{},completed:commissions.completed,rotation:commissions.rotation+1}
    : {...commissions,completed:{...commissions.completed,[id]:true}};
  return nextWith(state,{...home,inventory,commissions:nextCommissions},state.stamps+definition.stamps);
}

// A wild encounter is a preview until the captain elects to engage it.
export function nextEncounter(home) {
  return home.expedition.active?.kind || expeditionKind(home.expedition.nextRunId);
}

export function encounterPoint(ship, water, distance=5) {
  for(const radius of [distance,3.4,2.6]){
    for(const angle of [.36,-.36,0,.9,-.9,1.6,-1.6,2.4,-2.4,Math.PI]){
      const dx=Math.sin(ship.h+angle)*radius,dz=Math.cos(ship.h+angle)*radius;
      if([.25,.5,.75,1].every(t=>water(ship.x+dx*t,ship.z+dz*t)))
        return {x:ship.x+dx,z:ship.z+dz};
    }
  }
  return null;
}

export function beginExpedition(state,now) {
  const home = state.homestead, expedition = home.expedition;
  if (!validTime(now) || expedition.active || now < expedition.cooldownUntil) return null;
  const runId = expedition.nextRunId;
  return nextWith(state,{...home,expedition:{...expedition,active:{runId,kind:expeditionKind(runId)}}});
}

export function settleExpedition(state,runId,now) {
  const home = state.homestead, active = home.expedition.active;
  if (!active || active.runId !== runId || runId !== home.expedition.nextRunId || !validTime(now)) return null;
  const definition = EXPEDITIONS[active.kind], inventory = grant(home,definition.reward);
  if (!inventory) return null;
  const stats = {...home.stats};
  if (active.kind === 'shark') stats.sharks++;
  if (active.kind === 'reef') stats.reefBeasts++;
  return nextWith(state,{...home,inventory,stats,expedition:{
    nextRunId:runId+1,active:null,cooldownUntil:now+EXPEDITION_COOLDOWN,
  }},state.stamps+definition.stamps);
}

export function settleShrine(state,combat,now){
  const home=state.homestead;
  if(!validTime(now)||now<home.shrineReadyAt||combat?.kind!=='guardian'||
     combat.result!=='victory'||combat.enemyHp!==0||combat.startedAt<home.shrineReadyAt)return null;
  const inventory=grant(home,{crystal:1});
  if(!inventory)return null;
  return nextWith(state,{...home,inventory,shrineReadyAt:now+60000},state.stamps+30);
}

export function createCombat(kind,toolLevel = 1,player = {x:0,z:0},now=Date.now()) {
  if (!['shark','reef','guardian'].includes(kind)) return null;
  const land=kind==='guardian',maxEnemyHp = land?10:kind==='reef'?12:6;
  return {
    kind,toolLevel:Math.max(0,Math.min(3,toolLevel)),time:0,playerHp:4,maxPlayerHp:4,
    enemyHp:maxEnemyHp,maxEnemyHp,enemyX:land?shrine.x:player.x,enemyZ:land?shrine.z:player.z-8,
    startedAt:now,charged:false,lastDamage:0,
    phase:'chase',phaseTime:0,attackCooldown:0,dodgeCooldown:0,enemyCooldown:1,
    invulnerableUntil:0,result:null,
  };
}

// Runtime positions deliberately stay outside the save. The scene owns the real
// boat or walker and passes its coordinates here; only settlement reaches the main state.
export function stepCombat(combat,dt,input = {}) {
  if (!combat || combat.result) return [];
  const events = [], step = Math.max(0,Math.min(.05,dt));
  combat.time += step;
  combat.attackCooldown = Math.max(0,combat.attackCooldown-step);
  combat.dodgeCooldown = Math.max(0,combat.dodgeCooldown-step);
  combat.enemyCooldown = Math.max(0,combat.enemyCooldown-step);
  const px = Number.isFinite(input.playerX) ? input.playerX : combat.enemyX;
  const pz = Number.isFinite(input.playerZ) ? input.playerZ : combat.enemyZ+1;
  const dx = px-combat.enemyX, dz = pz-combat.enemyZ, range = Math.hypot(dx,dz);
  const land=combat.kind==='guardian';
  const reach=land?3.2:combat.kind==='reef'?3.1:2.5;

  if (input.dodge && combat.dodgeCooldown <= 0) {
    combat.dodgeCooldown = 2.4;
    combat.invulnerableUntil = combat.time + .65;
    events.push('dodge');
  }
  if (input.attack && combat.attackCooldown <= 0) {
    combat.attackCooldown = land?.65:combat.toolLevel ? .75 : 1;
    if (range <= (land?3.7:6)) {
      combat.lastDamage=Math.max(1,combat.toolLevel)+(combat.charged?2:0);
      combat.hitAt=combat.time;
      combat.charged=false;
      combat.enemyHp = Math.max(0,combat.enemyHp-combat.lastDamage);
      events.push('hit');
      if (!combat.enemyHp) { combat.result = 'victory'; events.push('victory'); return events; }
    } else events.push('miss');
  }

  const reef = combat.kind === 'reef';
  if (combat.phase === 'chase') {
    if (!land && range > 2.1) {
      const speed = reef ? 1.15 : 1.75, move = Math.min(range-2.1,speed*step);
      combat.enemyX += dx/range*move; combat.enemyZ += dz/range*move;
    }
    if (range < (land?3.7:reef ? 3 : 2.4) && combat.enemyCooldown <= 0) {
      combat.phase = 'windup'; combat.phaseTime = reef ? 1.25 : .85;
      events.push('warning');
    }
  } else {
    combat.phaseTime -= step;
    if (combat.phaseTime <= 0) {
      if (combat.phase === 'windup') {
        if (range < reach && combat.time >= combat.invulnerableUntil) {
          combat.playerHp = Math.max(0,combat.playerHp-1); events.push('hurt');
          if (!combat.playerHp) { combat.result = 'defeat'; events.push('defeat'); return events; }
        } else {
          combat.charged=true;
          combat.attackCooldown=0;
          events.push('evaded');
        }
        combat.phase = 'recover'; combat.phaseTime = .6; combat.enemyCooldown = reef ? 1.8 : 1.35;
      } else { combat.phase = 'chase'; combat.phaseTime = 0; }
    }
  }
  return events;
}

export function materialText(cost) {
  return Object.entries(cost || {}).map(([id,n]) => `${ITEM_NAMES[id]} ${n}`).join(' · ');
}
