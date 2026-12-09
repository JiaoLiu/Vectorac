import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { cards, cardById, harborRoutes, jobs, parallelPrints, routes } from '../site/.vuepress/components/nightpost/catalog.mjs';
import { FINALE_ODDS, collectPack, deliver, finaleBand, initialState, isCollected, loadState, markRevealed, openPack, readFishCounts, recordCatch } from '../site/.vuepress/components/nightpost/rules.mjs';
import { castLine, hookFish, stepFishing } from '../site/.vuepress/components/nightpost/harbor-activities.mjs';

test('landed fish give the matching stamps and retain previous fish without retroactive rewards', () => {
  const start={ ...initialState(), fish:readFishCounts('{"silver":2,"bad":99,"jade":-1}') };
  assert.deepEqual(start.fish,{silver:2});
  assert.equal(start.stamps,50);
  assert.equal(recordCatch(start,'unknown'),null);
  const deliveryReward=deliver(start,'云驿').stamps-start.stamps;
  let state=start;
  for(const [id,reward] of [['silver',60],['amber',80],['jade',110],['moon',150]]) {
    const next=recordCatch(state,id);
    assert.equal(next.stamps-state.stamps,reward);
    assert.ok(reward>deliveryReward);
    state=next;
  }
  assert.deepEqual(loadState(JSON.stringify(state)),state);
  assert.deepEqual(state.fish,{silver:3,amber:1,jade:1,moon:1});
});

test('fishing waits for a bite, handles missing the window and rewards controlled reeling', () => {
  const early=castLine(0,()=>0);
  assert.equal(hookFish(early,200),'early');
  assert.equal(stepFishing(early,early.biteAt,.016,false),'bite');
  assert.equal(stepFishing(early,early.endAt,.016,false),'missed');
  const line=castLine(0,()=>0);
  assert.equal(stepFishing(line,line.biteAt,.016,false),'bite');
  assert.equal(hookFish(line,line.biteAt+100),'hooked');
  let result='reel';
  for(let i=1;i<250 && result==='reel';i++) result=stepFishing(line,line.started+i*20,.02,true);
  assert.equal(result,'landed');
  const ray=castLine(0,()=>.997);
  assert.equal(ray.fish.id,'moon');
  stepFishing(ray,ray.biteAt,.016,false);
  assert.equal(hookFish(ray,ray.biteAt+120),'hooked');
  result='reel';
  for(let i=1;i<300 && result==='reel';i++) result=stepFishing(ray,ray.started+i*20,.02,true);
  assert.equal(result,'snapped');
});

test('reading the right postal clue earns the missing 50 stamps', () => {
  const start = initialState();
  assert.equal(openPack(start, '云驿'), null);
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

test('first pack fixes the sample sequence, saves receipt, prevents a second charge', () => {
  const s = openPack(deliver(initialState(), '云驿'), '云驿');
  assert.equal(s.stamps, 0);
  assert.deepEqual(s.pending.items.map(item => item.id), ['LM-01', 'CY-02', 'LM-03', 'CY-05-S', 'HR-01']);
  assert.equal(openPack({ ...s, stamps: 200 }, '云驿'), null);
  assert.deepEqual(loadState(JSON.stringify(s)), s);
  assert.equal(markRevealed(s, 0), s);
  const showing = markRevealed({ ...s, pending: { ...s.pending, torn: true } }, 0);
  assert.deepEqual(showing.pending.flipped, [0]);
  assert.equal(markRevealed(showing, 0), showing);
  assert.equal(markRevealed(showing, 5), showing);
});

test('random packs honor the route slot and keep rarity separate from finish', () => {
  for (const route of routes) {
    for (const roll of [0, .5, .76, .875, .89, .94, .99, .998, .9999]) {
      const s = openPack({ ...initialState(), stamps: 100, opened: 1 }, route, () => roll);
      const pack = s.pending.items.map(item => cardById[item.id]);
      assert.equal(new Set(pack.map(card => card.id)).size, 5);
      assert.ok(pack.slice(0, 4).every(card => card.print === '原版'));
      assert.equal(pack[3].route, route);
      assert.equal(pack[4].print === '原版', roll < .75);
      if (roll === .9999) assert.equal(pack[4].tier, 'UR');
    }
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
    const s = openPack(state, routes[i % routes.length], () => values.shift());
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
  const legacy = openPack(deliver(initialState(), '云驿'), '云驿');
  assert.deepEqual(loadState(JSON.stringify(legacy)), legacy);
});

test('every unique artwork is a WebP within the shared download size budget', async () => {
  const names = [...new Set(cards.map(card => card.art))];
  const images = await Promise.all(names.map(name => readFile(new URL(`../site/.vuepress/components/nightpost/art/${name}.webp`, import.meta.url))));
  assert.ok(images.every(image => image.subarray(8, 12).toString() === 'WEBP' && image.length < 256 * 1024));
  assert.equal(new Set(images.map(image => createHash('sha256').update(image).digest('hex'))).size, 180);
  assert.ok(images.reduce((size, image) => size + image.length, 0) < 13 * 1024 * 1024);
});

test('each route can draw all its portraits without altering the rare band odds', () => {
  const portraits = cards.filter(card => card.collection === '夜邮人物志');
  assert.equal(new Set(portraits.map(card => card.art)).size, 83);
  const state = { ...initialState(), stamps: 100, opened: 1 };
  for (const route of routes) {
    const originals = cards.filter(card => card.route === route && card.print === '原版');
    const seen = new Set();
    for (let i = 0; i < originals.length; i++) {
      const roll = (i + .5) / originals.length;
      const pack = openPack(state, route, () => roll);
      const guaranteed = cardById[pack.pending.items[3].id];
      if (guaranteed.collection) seen.add(guaranteed.id);
    }
    assert.equal(seen.size, originals.filter(card => card.collection).length);
    assert.ok(seen.size >= 5);
  }
});

test('a fresh card stays hidden until flipped; an older copy never becomes locked again', () => {
  const start = { ...initialState(), stamps: 200, owned: { 'LM-01': 1 } };
  const ordered = openPack(start, '云驿');
  assert.equal(isCollected(ordered, 'LM-01'), true);
  assert.equal(isCollected(ordered, 'HR-01'), false);
  const torn = { ...ordered, pending: { ...ordered.pending, torn: true } };
  const one = markRevealed(torn, 4);
  assert.equal(isCollected(one, 'HR-01'), true);
  assert.equal(isCollected(one, 'CY-02'), false);
  assert.equal(collectPack(one), null);
  let shown = one;
  for (const index of [0, 1, 2, 3]) shown = markRevealed(shown, index);
  const collected = collectPack(shown);
  assert.equal(collected.pending, null);
  assert.deepEqual(collected.owned, ordered.owned);
  assert.equal(collected.stamps, 100);
  const again = openPack(collected, '灯市', () => .5);
  assert.equal(again.stamps, 0);
  assert.equal(again.opened, 2);
  assert.deepEqual(loadState(JSON.stringify(again)), again);
});

test('known duplicates accumulate counts and wax exactly once', () => {
  const known = Object.fromEntries(cards.map(({ id }) => [id, 1]));
  const s = openPack({ ...initialState(), stamps: 100, opened: 1, owned: known }, '归潮', () => 0);
  assert.equal(s.pending.items.length, 5);
  assert.ok(s.pending.items.every(item => !item.fresh && s.owned[item.id] === 2));
  assert.equal(s.wax, 5);
  assert.deepEqual(loadState('not json'), initialState());
});
