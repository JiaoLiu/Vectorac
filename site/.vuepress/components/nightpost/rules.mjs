import { cards, cardById, jobs, routes } from './catalog.mjs';
import { fishSpecies } from './harbor-activities.mjs';

export const PRICE = 100;
export const STORAGE_KEY = 'vectorac.nightpost.preview.v1';
const base = cards.filter(card => card.print === '原版');
const routePools = Object.fromEntries(routes.map(route => [route, base.filter(card => card.route === route)]));
const showcase = ['LM-01', 'CY-02', 'LM-03', 'CY-05-S', 'HR-01'];
// One finale slot per random pack. Relative weights are integer basis points.
export const FINALE_ODDS = Object.freeze([
  Object.freeze({ key: 'base', label: '基础卡 N / R', weight: 7500 }),
  Object.freeze({ key: '银折', label: '银折平行版', weight: 1200 }),
  Object.freeze({ key: '烫金', label: '烫金平行版', weight: 100 }),
  Object.freeze({ key: '黑曜', label: '黑曜平行版', weight: 200 }),
  Object.freeze({ key: 'SR', label: 'SR 手札', weight: 700 }),
  Object.freeze({ key: 'SSR', label: 'SSR 异景', weight: 250 }),
  Object.freeze({ key: 'HR', label: 'HR 幻景', weight: 45 }),
  Object.freeze({ key: 'UR', label: 'UR 镇邮', weight: 5 }),
]);
const totalWeight = FINALE_ODDS.reduce((sum, { weight }) => sum + weight, 0);
const pools = Object.fromEntries(FINALE_ODDS.slice(1).map(({ key }) =>
  [key, cards.filter(card => card.tier === key || card.print === key)]));

export function finaleBand(roll) {
  let ticket = Math.floor(roll * totalWeight);
  return FINALE_ODDS.find(({ weight }) => (ticket -= weight) < 0).key;
}
const duplicates = card => card.tier === 'UR' ? 20 : card.tier === 'HR' ? 12
  : card.tier === 'SSR' ? 8 : card.tier === 'SR' || card.print !== '原版' ? 4 : 1;

export function initialState() {
  return { version: 1, stamps: 50, wax: 0, deliveries: 0, opened: 0, owned: {}, pending: null };
}

export function loadState(raw) {
  try {
    const s = JSON.parse(raw);
    if (s?.version !== 1 || !['stamps', 'wax', 'deliveries', 'opened'].every(k => Number.isSafeInteger(s[k]) && s[k] >= 0)) return initialState();
    if (!s.owned || Object.entries(s.owned).some(([id, n]) => !Object.hasOwn(cardById, id) || !Number.isSafeInteger(n) || n < 1)) return initialState();
    if (s.pending && (!Array.isArray(s.pending.items) || s.pending.items.length !== 5 || !s.pending.items.every(item => Object.hasOwn(cardById, item.id)) || !Array.isArray(s.pending.flipped) || !s.pending.flipped.every(n => Number.isInteger(n) && n >= 0 && n < 5))) return initialState();
    return s;
  } catch { return initialState(); }
}

export function readFishCounts(raw) {
  try {
    const fish=JSON.parse(raw);
    return Object.fromEntries(fishSpecies.filter(({id})=>Number.isSafeInteger(fish?.[id]) && fish[id]>0)
      .map(({id})=>[id,fish[id]]));
  } catch { return {}; }
}

export function recordCatch(state,id) {
  const species=fishSpecies.find(fish=>fish.id===id);
  if(!species || !Number.isSafeInteger(state.stamps+species.stamps)) return null;
  const counts=readFishCounts(JSON.stringify(state.fish));
  return { ...state, stamps:state.stamps+species.stamps, fish:{ ...counts,[id]:(counts[id] || 0)+1 } };
}

export function deliver(state, destination) {
  const job = jobs[state.deliveries % jobs.length];
  if (destination !== job.destination) return null;
  return { ...state, stamps: state.stamps + 50, deliveries: state.deliveries + 1 };
}

export function openPack(state, route, random = Math.random) {
  if (state.stamps < PRICE || state.pending || !routes.includes(route)) return null;
  let ids = showcase;
  if (state.opened > 0) {
    const pick = pool => pool[Math.floor(random() * pool.length)];
    const routeCard = pick(routePools[route]);
    const pool = base.filter(card => card !== routeCard);
    const ordinary = Array.from({ length: 3 }, () => pool.splice(Math.floor(random() * pool.length), 1)[0]);
    const band = finaleBand(random());
    const special = pick(band === 'base' ? pool : pools[band]);
    ids = [...ordinary.map(card => card.id), routeCard.id, special.id];
  }
  const owned = { ...state.owned };
  const items = ids.map(id => {
    const fresh = !Object.hasOwn(owned, id);
    owned[id] = (owned[id] || 0) + 1;
    return { id, fresh, wax: fresh ? 0 : duplicates(cardById[id]) };
  });
  return { ...state, stamps: state.stamps - PRICE, opened: state.opened + 1, owned,
    wax: state.wax + items.reduce((sum, item) => sum + item.wax, 0),
    pending: { items, torn: false, flipped: [], demo: state.opened === 0 } };
}

export function markRevealed(state, index) {
  if (!state.pending?.torn || state.pending.flipped.includes(index) || !Number.isInteger(index) || index < 0 || index > 4) return state;
  return { ...state, pending: { ...state.pending, flipped: [...state.pending.flipped, index] } };
}

export function isCollected(state, id) {
  if (!Object.hasOwn(state.owned, id)) return false;
  // Awarding the pack is atomic; a first copy stays hidden until its reveal.
  return !state.pending?.items.some((item, index) =>
    item.id === id && item.fresh && !state.pending.flipped.includes(index));
}

export function collectPack(state) {
  return state.pending?.torn && state.pending.flipped.length === state.pending.items.length
    ? { ...state, pending: null }
    : null;
}
