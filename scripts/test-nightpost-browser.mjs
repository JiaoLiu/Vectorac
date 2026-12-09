import assert from 'node:assert/strict';
import { readFile, rm } from 'node:fs/promises';
import { openBrowser } from './browser-cdp.mjs';
import { STORAGE_KEY } from '../site/.vuepress/components/nightpost/rules.mjs';

const browser = await openBrowser({ name: 'nightpost', route: '/games/nightpost/', extraArgs: ['--enable-unsafe-swiftshader'] });
const { evaluate, navigate, tap, waitFor, viewport, send } = browser;
const tapAction = name => tap(`[data-action="${name}"]`);
const balance = () => evaluate('document.querySelector("#stamps").textContent');
const stored = () => evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}))`);
const within = () => evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1');
async function startDelivery(route) {
  if(await evaluate('document.querySelector(".harbor").dataset.map === "live"')) {
    if(await evaluate('document.querySelector(".letter").hidden')) await tap('[data-harbor-mode="post"]');
    await tap(`[data-harbor-site="${route}"]`);
    await waitFor('!document.querySelector(".harbor-person").hidden');
    assert.equal(await evaluate('document.querySelector(".harbor").hasAttribute("aria-busy")'), false);
    await tap('[data-handover]');
  } else await tap(`[data-harbor-site="${route}"]`);
}
async function deliverAt(route) {
  await startDelivery(route);
  await waitFor('!document.querySelector(".harbor").hasAttribute("aria-busy")');
}
try {
  await viewport(390, 844);
  await navigate();
  await waitFor('!!document.querySelector(".hero")');
  assert.equal(await balance(), '50');
  assert.ok(await within());
  await tap('.pack-odds summary');
  assert.ok(await evaluate('document.querySelector(".pack-odds").open'));
  assert.deepEqual(await evaluate('[...document.querySelectorAll(".pack-odds dd")].map(x => x.textContent)'), ['75%', '12%', '1%', '2%', '7%', '2.5%', '0.45%', '0.05%']);
  assert.ok(await evaluate('document.querySelector(".hero").getBoundingClientRect().height > 300'));
  assert.equal(await evaluate('performance.getEntriesByType("resource").some(entry => /harbor-[^/]+\.js$/.test(entry.name) && entry.decodedBodySize > 100000)'), false);
  await waitFor('performance.getEntriesByType("resource").filter(e => e.name.includes("/art/")).length >= 2');
  const coldArt = await evaluate('performance.getEntriesByType("resource").filter(e => e.name.includes("/art/")).map(e => [new URL(e.name).pathname.split("/").pop(), e.decodedBodySize])');
  assert.deepEqual(coldArt.map(([name]) => name).sort(), ['cover-mobile.webp', 'nightpost-back-compact.webp']);
  assert.ok(coldArt.reduce((bytes, [, size]) => bytes + size, 0) < 70 * 1024);
  console.log('Cold mobile artwork: ' + coldArt.reduce((bytes, [, size]) => bytes + size, 0) + ' bytes; no card fronts.');
  await tap('.hero button');
  await waitFor('document.querySelector(".harbor").dataset.map === "live" && !!document.querySelector(".harbor canvas")');
  assert.equal(await evaluate('document.querySelectorAll(".harbor-pin").length'), 3);
  assert.equal(await evaluate('document.querySelectorAll(".destinations").length'), 0);
  const fullIsland = () => evaluate(`(() => {const box=document.querySelector('.harbor canvas').getBoundingClientRect();
    return box.width>=innerWidth-2 && box.height>=innerHeight-2 && box.top===0 &&
      getComputedStyle(document.querySelector('footer')).display==='none';})()`);
  assert.ok(await fullIsland());
  assert.ok(await evaluate('document.querySelector(".letter").hidden'));
  assert.equal(await evaluate('document.querySelector(".brand").getAttribute("href")'), '/blogs/other/games.html');
  const mapMarkup = await evaluate('document.querySelector(".harbor canvas").outerHTML');
  assert.match(mapMarkup, /<canvas/);
  const checkPinTargets = () => evaluate(`[...document.querySelectorAll('.harbor-pin')].every(el => {
    const r = el.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return r.left >= 0 && r.right <= innerWidth && r.height >= 44 && el.contains(top);
  })`);
  await evaluate('document.querySelector(".harbor").scrollIntoView({block:"center"})');
  assert.ok(await checkPinTargets());
  if (process.env.NIGHTPOST_REVIEW === '1') console.log(await browser.screenshot('harbor-mobile'));
  await viewport(320, 740);
  await evaluate('document.querySelector(".harbor").scrollIntoView({block:"center"})');
  await waitFor('document.querySelector(".harbor canvas").width < 360');
  assert.ok(await checkPinTargets());
  assert.ok(await within());
  await viewport(440, 956);
  await evaluate('document.querySelector(".harbor").scrollIntoView({block:"center"})');
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".jobs")).touchAction'), 'manipulation');
  const sea = await evaluate(`(() => {
    const r = document.querySelector('.harbor canvas').getBoundingClientRect();
    return { x: Math.round(r.x + r.width * .24), y: Math.round(r.y + r.height * .8) };
  })()`);
  for (let i = 0; i < 2; i++) {
    await send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[sea]});
    await send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
  }
  await new Promise(r => setTimeout(r, 450));
  assert.equal(await evaluate('visualViewport.scale'), 1, 'double tap on open water does not zoom the page');
  await send('Input.synthesizePinchGesture', { ...sea, scaleFactor:1.4, gestureSourceType:'touch' });
  assert.equal(await evaluate('visualViewport.scale'), 1, 'pinch zooms the camera, not the browser page');
  await tap('[data-camera="home"]');
  await new Promise(r => setTimeout(r, 800));
  const originalCloudPin = await evaluate('document.querySelector(".harbor-pin-1").style.left');
  await send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[sea]});
  for (const dx of [18, 45, 72]) await send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:sea.x+dx,y:sea.y}]});
  await send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
  await waitFor('document.querySelector(".harbor").dataset.camera === "free"');
  await waitFor(`Math.abs(parseFloat(document.querySelector(".harbor-pin-1").style.left)-${parseFloat(originalCloudPin)}) > 3`);
  await tap('[data-camera="home"]');
  await waitFor(`Math.abs(parseFloat(document.querySelector(".harbor-pin-1").style.left)-${parseFloat(originalCloudPin)}) < 2`);
  await tap('[data-camera="sun"]');
  assert.equal(await evaluate('document.querySelector("[data-camera=sun]").getAttribute("aria-pressed")'), 'true');
  await viewport(844, 390);
  await waitFor('document.querySelector(".harbor canvas").width > 820');
  assert.ok(await fullIsland());
  await viewport(440, 956);
  await waitFor('!!document.querySelector("[data-sight]:not([hidden])")');
  await tap('[data-sight]:not([hidden])');
  assert.match(await evaluate('document.querySelector(".harbor-discovery").textContent'), /1\/3/);
  assert.equal(await evaluate('JSON.parse(localStorage.getItem("nightpost-sights-v1")).length'), 1);
  assert.equal(await balance(), '50');
  await tap('[data-camera="pier"]');
  await waitFor('document.querySelector(".harbor").dataset.camera === "pier"');
  await tap('[data-camera="home"]');
  await viewport(390, 844);
  await tap('[data-harbor-mode="fish"]');
  const rng = await evaluate('window.savedRandom = Math.random; Math.random = () => .08; true');
  assert.equal(rng,true);
  await tap('[data-fish-action]');
  await waitFor('document.querySelector(".fish-panel").dataset.phase === "bite"');
  if (process.env.NIGHTPOST_REVIEW === '1') console.log(await browser.screenshot('harbor-fishing'));
  await tap('[data-fish-action]');
  await waitFor('document.querySelector(".fish-panel").dataset.phase === "reel"');
  const reel = await evaluate(`(() => { const r=document.querySelector('[data-fish-action]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[reel]});
  await waitFor(`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}))?.fish?.silver === 1`);
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal(await balance(),'110');
  assert.equal((await stored()).stamps, 110);
  assert.equal((await stored()).fish.silver, 1);
  assert.match(await evaluate('document.querySelector(".fish-panel p").textContent'), /\+60 邮票/);
  await tap('[data-fish-book]');
  assert.match(await evaluate('document.querySelector(".fish-panel ul").textContent'), /银鳞鲹 ×1/);
  await evaluate('Math.random = window.savedRandom');
  await tap('.fish-close');
  await deliverAt('灯市');
  assert.equal(await balance(), '110');
  assert.equal(await evaluate('document.querySelector(".harbor").dataset.arrival'), 'missed');
  assert.match(await evaluate('document.querySelector(".harbor-receipt:not([hidden])").textContent'), /送错地点.*不扣邮票/);
  assert.equal(await evaluate('!!document.querySelector(".stamp-flight")'), false);
  await startDelivery('云驿');
  await waitFor('document.querySelector(".harbor").dataset.arrival === "traveling"');
  assert.match(await evaluate('document.querySelector(".harbor-receipt:not([hidden])").textContent'), /投递中.*前往云驿/);
  const samePin = await evaluate(`(() => {
    const r = document.querySelector('[data-destination="云驿"]').getBoundingClientRect();
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  })()`);
  await send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[samePin]});
  await send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
  assert.equal(await balance(), '110');
  assert.equal(await evaluate('document.querySelectorAll(".harbor-pin:disabled").length'), 3);
  await waitFor('document.querySelector(".harbor").dataset.arrival === "delivered"');
  assert.equal(await balance(), '160');
  assert.equal(await evaluate('visualViewport.scale'), 1, 'tapping the disabled pin twice leaves zoom alone');
  assert.equal((await stored()).deliveries, 1);
  assert.match(await evaluate('document.querySelector(".harbor-receipt:not([hidden])").textContent'), /投递成功.*\+50 邮票/);
  assert.ok(await evaluate(`(() => {
    const token = document.querySelector('.stamp-flight');
    return token?.getAnimations().some(a => a.playState === 'running');
  })()`), 'correct delivery animates a stamp to the visible wallet');
  await waitFor('document.querySelector(".wallet").getAnimations().length > 0');
  await waitFor('!document.querySelector(".stamp-flight")');
  await viewport(1280, 820);
  if (process.env.NIGHTPOST_REVIEW === '1') console.log(await browser.screenshot('harbor-desktop'));
  await viewport(390, 844);
  await tap('.jobs [data-scroll-pack]');
  await tapAction('order');
  await new Promise(r => setTimeout(r, 600));
  assert.equal(await balance(), '60');
  const before = await stored();
  assert.equal(before.pending.items.length, 5);
  await navigate();
  await waitFor('!!document.querySelector(".tear-grip")');
  assert.deepEqual(await stored(), before);
  for (const [w, h] of [[956, 440], [667, 375]]) {
    await viewport(w, h);
    await evaluate('window.scrollTo(0,0)');
    assert.ok(await evaluate(`(() => {
      const rect = s => document.querySelector(s).getBoundingClientRect();
      const stage = rect('.stage-paper'), paper = rect('.paper'), grip = document.querySelector('.tear-grip');
      const r = grip.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return paper.width <= 180 && paper.top >= stage.top + 8 && paper.bottom <= stage.bottom - 8 &&
        grip.offsetHeight >= 44 && grip.contains(hit) && rect('[data-action=tear].button').bottom <= innerHeight &&
        Math.abs(document.querySelector('.paper').offsetWidth / document.querySelector('.paper').offsetHeight - 1.32) < .03;
    })()`), `unopened envelope and tear control fit in ${w}×${h}`);
  }
  await viewport(956, 440);
  if (process.env.NIGHTPOST_REVIEW === '1') console.log(await browser.screenshot('unopened-landscape'));
  const point = await evaluate(`(() => {
    const r = document.querySelector(".tear-grip").getBoundingClientRect();
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  })()`);
  const drag = async distance => {
    await send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[point]});
    for (let x = 15; x < distance + 15; x += 15)
      await send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:point.x+x,y:point.y}]});
    await send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
  };
  await drag(45);
  assert.equal((await stored()).pending.torn, false);
  await drag(120);
  await waitFor('document.querySelectorAll(".slot").length === 5');
  assert.equal(await evaluate('document.querySelector("[data-action=next]").disabled'), true);
  assert.ok(await evaluate('[...document.querySelectorAll(".deal .card-button")].some(card => card.getAnimations().length > 0)'));
  assert.equal(await evaluate('document.querySelectorAll(".deal .face img").length'), 0);
  await viewport(390, 844);
  await waitFor('!document.querySelector("[data-action=next]").disabled');
  await tapAction('next');
  await waitFor('!!document.querySelector(".is-front")');
  await new Promise(r => setTimeout(r, 410));
  await tapAction('flip-all');
  await waitFor('document.querySelector("#showcase").open');
  assert.equal(await evaluate('document.querySelector(".show-rank").textContent'), 'HR');
  assert.equal((await stored()).pending.flipped.length, 4);
  assert.ok(await evaluate('document.querySelector(".show-flight").getAnimations().length > 0'));
  await waitFor('document.querySelector("#showcase").classList.contains("show-ready")');
  const modelPoint = await evaluate(`(() => {
    const r = document.querySelector('.show-card').getBoundingClientRect();
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  })()`);
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [modelPoint] });
  for (const dx of [15, 35, 55, 75])
    await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: modelPoint.x + dx, y: modelPoint.y - 12 }] });
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const yaw = await evaluate('parseFloat(document.querySelector(".show-model").style.getPropertyValue("--yaw"))');
  assert.ok(yaw > 70 && yaw < 120, `card rotates to its physical edge: ${yaw}`);
  assert.ok(await evaluate('document.querySelectorAll(".model-edge").length === 4'));
  assert.notEqual(await evaluate('document.querySelector(".show-model").style.getPropertyValue("--mx")'), '50%');
  if (process.env.NIGHTPOST_REVIEW === '1') console.log(await browser.screenshot('hr-edge-portrait'));
  await tap('[data-show="turn"]');
  assert.equal(await evaluate('document.querySelector(".show-model").style.getPropertyValue("--yaw")'), '180deg');
  await tap('[data-show="reset"]');
  await viewport(844, 390);
  assert.ok(await evaluate('document.querySelector(".show-continue").getBoundingClientRect().bottom <= innerHeight'));
  if (process.env.NIGHTPOST_REVIEW === '1') console.log(await browser.screenshot('hr-stage-landscape'));
  await viewport(390, 844);
  await tap('[data-show="continue"]');
  await waitFor('document.querySelectorAll(".is-front").length === 5');
  assert.ok(await within());
  assert.equal(await evaluate('document.querySelectorAll(".tier-HR").length'), 1);
  assert.equal(await evaluate('document.querySelectorAll(".finish-silver").length'), 1);
  assert.ok(await evaluate('[...document.querySelectorAll(".slot img")].every(img => img.complete && img.naturalWidth > 0)'));
  if (process.env.NIGHTPOST_REVIEW === '1') console.log(await browser.screenshot('revealed-portrait'));
  await viewport(844, 390);
  await evaluate('window.scrollTo(0,0)');
  assert.ok(await within());
  assert.ok(await evaluate('document.querySelector("[data-action=finish]").getBoundingClientRect().bottom <= innerHeight'));
  if (process.env.NIGHTPOST_REVIEW === '1') console.log(await browser.screenshot('revealed-landscape'));
  await tapAction('again');
  assert.ok(await evaluate('document.querySelector(".desk-notice").textContent.includes("邮票不足")'));
  assert.equal((await stored()).pending.flipped.length, 5);
  assert.equal(await balance(), '60');
  await tapAction('finish');
  assert.ok(await evaluate('!!document.querySelector(".ready-desk") && !document.querySelector(".hero, .album")'));
  assert.equal((await stored()).pending, null);
  for (const [w, h] of [[956, 440], [667, 375]]) {
    await viewport(w, h);
    await evaluate('window.scrollTo(0,0)');
    assert.ok(await evaluate(`(() => {
      const rect = s => document.querySelector(s).getBoundingClientRect();
      const paper = rect('.ready-paper .paper'), stage = rect('.ready-paper'), controls = rect('.ready-controls');
      const odds = rect('.ready-controls summary'), order = rect('[data-action=order]');
      return paper.top >= stage.top + 6 && paper.bottom <= stage.bottom - 6 &&
        controls.left >= stage.right && order.bottom <= innerHeight &&
        odds.bottom <= innerHeight;
    })()`), `ready desk fits in ${w}×${h}`);
    assert.ok(await within());
  }
  await viewport(956, 440);
  if (process.env.NIGHTPOST_REVIEW === '1') console.log(await browser.screenshot('ready-landscape'));
  await tap('.ready-controls summary');
  assert.ok(await evaluate('document.querySelector(".ready-controls .pack-odds").open'));
  await tap('.ready-controls summary');
  await viewport(390, 844);
  assert.ok(await evaluate('document.querySelector(".ready-controls").getBoundingClientRect().top > document.querySelector(".ready-paper").getBoundingClientRect().top'));
  await tapAction('order');
  assert.ok(await evaluate('document.querySelector(".desk-notice").textContent.includes("还差 40")'));
  await tap('[data-view="album"]');
  await tap('[data-filter="owned"]');
  assert.equal(await evaluate('document.querySelectorAll(".archive-item .face").length'), 5);
  await tap('[data-inspect="LM-01"]');
  await tap('.inspect-flip');
  assert.ok(await evaluate('document.querySelector("#inspection.flipped .story-letter").textContent.includes("邮筒")'));
  await waitFor('new DOMMatrix(getComputedStyle(document.querySelector(".inspect-card .card-turn")).transform).m11 < -.99');
  if (process.env.NIGHTPOST_REVIEW === '1') console.log(await browser.screenshot('letter-back'));
  await tap('.inspect-close');
  await tap('nav [data-view="jobs"]');
  await waitFor('document.querySelector(".harbor").dataset.map === "live"');
  await startDelivery('归潮');
  await waitFor('document.querySelector(".harbor").dataset.arrival === "traveling"');
  await tap('nav [data-view="album"]');
  assert.equal(await evaluate('!!document.querySelector(".harbor canvas")'), false);
  assert.equal(await balance(), '60');
  await tap('nav [data-view="jobs"]');
  await waitFor('document.querySelector(".harbor").dataset.map === "live"');
  await new Promise(r => setTimeout(r, 1600));
  assert.equal(await balance(), '60');
  assert.equal((await stored()).deliveries, 1);
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await waitFor('document.querySelector(".harbor").dataset.map === "live"');
  for (const route of ['归潮', '灯市', '云驿', '归潮']) await deliverAt(route);
  assert.equal(await balance(), '260');
  assert.equal(await evaluate('!!document.querySelector(".stamp-flight")'), false, 'reduced motion keeps the text reward without the flight');
  await tap('.jobs [data-scroll-pack]');
  await evaluate('Math.random = () => .12');
  await tapAction('order');
  assert.equal(await balance(), '160');
  assert.equal((await stored()).opened, 2);
  const blind = await stored();
  const unseen = blind.pending.items.find(i => i.fresh).id;
  await tap('nav [data-view="album"]');
  await tap('[data-filter="all"]');
  assert.equal(await evaluate(`!!document.querySelector('[data-inspect="${unseen}"]')`), false);
  assert.ok(await evaluate('!!document.querySelector(".archive-locked .card-back")'));
  assert.ok(await evaluate('![...document.querySelectorAll(".archive-locked")].some(n => n.querySelector("img, button, .card-top, .card-caption"))'));
  assert.equal(await evaluate('document.querySelectorAll(".archive-item").length'), 24);
  await tap('[data-album-page="1"]');
  assert.equal(await evaluate('document.querySelector("[data-page-status]").textContent.trim()'), '第 2 / 16 页 · 372 个版本');
  assert.equal(await evaluate('document.querySelectorAll(".archive-item img").length'), 0);
  await tap('[data-album-route="极夜"]');
  assert.equal(await evaluate('document.querySelector("[data-page-status]").textContent.trim()'), '第 1 / 3 页 · 62 个版本');
  if (process.env.NIGHTPOST_REVIEW === '1') {
    await evaluate('document.querySelector(".archive-locked").scrollIntoView({block:"center"})');
    console.log(await browser.screenshot('mystery-album'));
  }
  await tap('nav [data-view="desk"]');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await tapAction('tear');
  await waitFor('!!document.querySelector("[data-action=flip-all]")');
  await tapAction('flip-all');
  await waitFor('!!document.querySelector("[data-action=again]")');
  await tapAction('again');
  await waitFor('!!document.querySelector(".tear-grip")');
  assert.equal(await balance(), '60');
  const third = await stored();
  assert.equal(third.opened, 3);
  assert.equal(third.pending.torn, false);
  await navigate();
  await waitFor('!!document.querySelector(".tear-grip")');
  assert.deepEqual(await stored(), third);
  // Use an isolated fixture to verify a legitimately collected rare card.
  const fixture = { ...third, pending: null, owned: { ...third.owned, 'HR-03': 1, 'HR-04': 1, 'SP-05': 1,
    'S1-XG-29': 1, 'S1-SH-29': 1, 'S1-JY-29': 1, 'LM-08-G': 1 } };
  await evaluate(`localStorage.setItem(${JSON.stringify(STORAGE_KEY)}, ${JSON.stringify(JSON.stringify(fixture))})`);
  await viewport(1366, 768);
  await navigate('/games/nightpost/?entry=test#people');
  await waitFor('document.querySelector(".album h1")?.textContent === "夜邮人物志"');
  assert.equal(await evaluate('document.querySelectorAll(".archive-item").length'), 24);
  await tap('[data-inspect="HR-03"]');
  await waitFor('document.querySelector(".show-surge.show-ready .face img")?.naturalWidth > 0');
  await tap('[data-show="continue"]');
  await tap('[data-inspect="HR-04"]');
  await waitFor('!!document.querySelector(".show-blossom.show-ready")');
  await tap('[data-show="continue"]');
  await tap('[data-inspect="SP-05"]');
  await waitFor('!!document.querySelector(".show-opera.show-ready")');
  if (process.env.NIGHTPOST_REVIEW === '1') console.log(await browser.screenshot('new-portrait'));
  await tap('[data-show="continue"]');
  for (const [id, scene] of [['S1-XG-29', 'snow'], ['S1-SH-29', 'sand'], ['S1-JY-29', 'aurora']]) {
    await tap(`[data-inspect="${id}"]`);
    await waitFor(`document.querySelector(".show-${scene}.show-ready .face img")?.naturalWidth > 0`);
    await tap('[data-show="continue"]');
  }
  await tap('[data-filter="parallel"]');
  await tap('[data-inspect="LM-08-G"]');
  await waitFor('document.querySelector("#inspection[open] .finish-gold img")?.naturalWidth > 0');
  await tap('.inspect-close');
  assert.deepEqual(await stored(), fixture);
  const { identifier: noWebGL } = await send('Page.addScriptToEvaluateOnNewDocument', { source: `{
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return /webgl/i.test(type) ? null : get.call(this, type, ...args);
    };
  }` });
  await navigate('/games/nightpost/?fallback');
  await waitFor('!!document.querySelector(".ready-desk")');
  await tap('nav [data-view="jobs"]');
  assert.equal(await evaluate('document.querySelector(".harbor").dataset.map'), 'chart');
  await deliverAt('灯市');
  assert.equal(await balance(), '110');
  // Simulate a failing 3D download independently of the WebGL capability fallback.
  const html = await readFile('build/site/games/nightpost/index.html', 'utf8');
  const entry = html.match(/src="\.\/(app-[^"]+\.js)"/)[1];
  const bundledApp = await readFile('build/site/games/nightpost/' + entry, 'utf8');
  const chunk = bundledApp.match(/import\("\.\/(harbor-[^"]+\.js)"\)/)[1];
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: noWebGL });
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Network.setBlockedURLs', { urls: [`*/games/nightpost/${chunk}`] });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await navigate('/games/nightpost/?missing-3d');
  await waitFor('!!document.querySelector(".ready-desk")');
  await tap('nav [data-view="jobs"]');
  assert.equal(await evaluate('document.querySelector(".harbor").dataset.map'), 'chart');
  const startPosition = await evaluate('document.querySelector(".harbor-traveler").style.left');
  await startDelivery('灯市');
  await waitFor('document.querySelector(".harbor").dataset.arrival === "traveling"');
  assert.equal(await balance(), '110');
  await waitFor(`document.querySelector(".harbor-traveler").style.left !== ${JSON.stringify(startPosition)}`);
  await waitFor('document.querySelector(".harbor").dataset.arrival === "missed"');
  assert.equal(await balance(), '110');
  await startDelivery('云驿');
  assert.equal(await balance(), '110');
  await waitFor('document.querySelector(".harbor").dataset.arrival === "delivered"');
  assert.equal(await balance(), '160');
  assert.equal((await stored()).deliveries, fixture.deliveries + 2);
  assert.equal(await evaluate('!!document.querySelector(".harbor canvas")'), false);
  await send('Network.setBlockedURLs', { urls: [] });
  await navigate('/blogs/other/games.html');
  await waitFor('!!document.querySelector("a[href=\'/games/nightpost/#island\']")');
  assert.equal(await evaluate('document.querySelector("a[href=\'/games/nightpost/#island\']").closest(".game-grid").previousElementSibling.textContent.trim().includes("解压放松")'), true);
  assert.deepEqual(browser.errors, []);
  console.log('Night Post: mobile harbor, one-time arrival reward, canceled delivery, chart fallback, pack, and collection passed');
} finally {
  await browser.close();
  if (process.env.NIGHTPOST_REVIEW !== '1') await rm(browser.output, { recursive: true, force: true });
}
