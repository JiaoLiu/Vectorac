export const ITEM_IDS = ['wood','stone','fiber','crystal','sharkTooth','moonShard','turnip','wheat','egg'];
export const TOOL_IDS = ['axe','pick','harpoon'];
export const PLOT_IDS = ['plot-a','plot-b','plot-c','plot-d'];
export const FACILITY_IDS = ['workbench','farm','coop','lantern'];
export const FACILITY_STAGE = {workbench:1,farm:1,coop:2,lantern:2};
export const NODE_IDS = ['wood-a','wood-b','stone-a','stone-b','fiber-a','fiber-b','wood-c','wood-d','stone-c','stone-d','fiber-c','fiber-d'];
export const SOIL_IDS = ['soil-a','soil-b'];
export const CROP_IDS = ['turnip','wheat'];
export const ANIMAL_IDS = ['hen-a','hen-b'];
export const COMMISSION_IDS = ['first-meal','clear-channel'];
export const STAT_IDS = ['harvests','eggs','sharks','reefBeasts'];
export const EXPEDITION_KINDS = ['salvage','shark','reef'];

const integer = (value, fallback = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(value) && value >= 0 && value <= max ? value : fallback;
const time = value => integer(value, 0, 8_640_000_000_000_000);

export function expeditionKind(runId) {
  return runId === 1 ? 'shark' : EXPEDITION_KINDS[(runId - 2) % EXPEDITION_KINDS.length];
}

export function initialHomestead() {
  return {
    houseStage: 0,
    inventory: Object.fromEntries(ITEM_IDS.map(id => [id, 0])),
    tools: {axe:0,pick:0,harpoon:0},
    facilities: {}, nodes: {}, lastGatherAt: 0, shrineReadyAt: 0,
    crops: {}, animals: {},
    commissions: {offers:{},completed:{},rotation:0},
    expedition: {nextRunId:1,active:null,cooldownUntil:0},
    stats: {harvests:0,eggs:0,sharks:0,reefBeasts:0},
  };
}

export function sanitizeHomestead(value) {
  const clean = initialHomestead(), source = value && typeof value === 'object' ? value : {};
  clean.houseStage = integer(source.houseStage, 0, 3);
  for (const id of ITEM_IDS) clean.inventory[id] = integer(source.inventory?.[id]);
  for (const id of TOOL_IDS) clean.tools[id] = integer(source.tools?.[id], 0, 3);

  const usedFacilities = new Set();
  for (const plotId of PLOT_IDS) {
    const entry = source.facilities?.[plotId];
    if (!entry || !FACILITY_IDS.includes(entry.facilityId) || usedFacilities.has(entry.facilityId) ||
        clean.houseStage < FACILITY_STAGE[entry.facilityId]) continue;
    clean.facilities[plotId] = {facilityId:entry.facilityId,level:integer(entry.level,1,3) || 1};
    usedFacilities.add(entry.facilityId);
  }
  for (const id of NODE_IDS) {
    const respawnAt = time(source.nodes?.[id]?.respawnAt);
    if (respawnAt) clean.nodes[id] = {respawnAt};
  }
  clean.lastGatherAt = time(source.lastGatherAt);
  clean.shrineReadyAt = time(source.shrineReadyAt);

  if (usedFacilities.has('farm')) for (const id of SOIL_IDS) {
    const crop = source.crops?.[id];
    if (crop && CROP_IDS.includes(crop.cropId) && Number.isSafeInteger(crop.plantedAt) && crop.plantedAt >= 0)
      clean.crops[id] = {cropId:crop.cropId,plantedAt:time(crop.plantedAt)};
  }
  if (usedFacilities.has('coop')) for (const id of ANIMAL_IDS) {
    const animal = source.animals?.[id], fedAt = time(animal?.fedAt), readyAt = time(animal?.readyAt);
    if (animal && fedAt && readyAt >= fedAt) clean.animals[id] = {fedAt,readyAt};
  }

  for (const id of COMMISSION_IDS) if (source.commissions?.completed?.[id] === true)
    clean.commissions.completed[id] = true;
  clean.commissions.rotation = integer(source.commissions?.rotation);
  const unlocked = COMMISSION_IDS.every(id => clean.commissions.completed[id]);
  const order = source.commissions?.offers?.rotation;
  if (unlocked && order?.id === `rotation-${clean.commissions.rotation}` && time(order.expiresAt))
    clean.commissions.offers.rotation = {id:order.id,expiresAt:time(order.expiresAt)};

  const expedition = source.expedition;
  clean.expedition.nextRunId = integer(expedition?.nextRunId,1) || 1;
  clean.expedition.cooldownUntil = time(expedition?.cooldownUntil);
  const active = expedition?.active;
  if (active && active.runId === clean.expedition.nextRunId && active.kind === expeditionKind(active.runId))
    clean.expedition.active = {runId:active.runId,kind:active.kind};
  for (const id of STAT_IDS) clean.stats[id] = integer(source.stats?.[id]);
  return clean;
}
