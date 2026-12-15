import assert from 'node:assert/strict';
import { readFile, rm } from 'node:fs/promises';
import { openBrowser } from './browser-cdp.mjs';
import { cardById } from '../site/.vuepress/components/nightpost/catalog.mjs';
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
  await tapAction('order');
  assert.match(await evaluate('document.querySelector(".desk-notice").textContent'), /还差 50 张/);
  await tap('[data-earn-stamps]');
  await waitFor('document.querySelector(".letter") && !document.querySelector(".letter").hidden');
  await tap('[data-harbor-mode="post"]');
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
  await tap('[data-camera=offshore]');
  await waitFor('document.querySelector(".harbor").dataset.drag==="pan"');
  await new Promise(r=>setTimeout(r,900));
  const pierPosition=()=>evaluate('parseFloat(document.querySelector(".harbor-start").style.left)');
  const seaBefore=await pierPosition();
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:150,y:585}]});
  await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:240,y:585}]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await waitFor(`Math.abs(parseFloat(document.querySelector(".harbor-start").style.left)-${seaBefore})>8`);
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:210,y:610}]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await waitFor('document.querySelector(".harbor").dataset.camera==="focus"');
  await tap('[data-camera=home]');
  assert.equal(await evaluate('document.querySelector(".harbor").dataset.drag'),'orbit');
  for(const sel of ['.harbor-camera button','.harbor-tide','.top .wallet','.harbor-tools button']){
    assert.ok(await evaluate(`(()=>{const e=document.querySelector('${sel}'),style=getComputedStyle(e);
      const callout=!CSS.supports('-webkit-touch-callout','none') || style.webkitTouchCallout==='none';
      return style.userSelect==='none' && style.webkitUserSelect==='none' && callout &&
        ['selectstart','contextmenu','dragstart'].every(type=>!e.dispatchEvent(new Event(type,{bubbles:true,cancelable:true})));
    })()`));
  }
  assert.ok(await evaluate('!document.querySelector("[data-atlas-toggle]").dispatchEvent(new Event("contextmenu",{bubbles:true,cancelable:true}))'));
  assert.ok(await evaluate(`(()=>{const b=document.querySelector('[data-atlas-toggle]'),text=b.querySelector('span').getBoundingClientRect(),icon=b.querySelector('svg').getBoundingClientRect();
    return ['flex','inline-flex'].includes(getComputedStyle(b).display) && icon.width===16 && icon.height===16 &&
      Math.abs(text.y+text.height/2-icon.y-icon.height/2)<=1;})()`),'atlas label and chevron are vertically centered');
  await evaluate('document.querySelector(".harbor").scrollIntoView({block:"center"})');
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".jobs")).touchAction'), 'manipulation');
  const sea = await evaluate(`(() => {
    const r = document.querySelector('.harbor canvas').getBoundingClientRect();
    return { x: Math.round(r.x + r.width * .24), y: Math.round(r.y + r.height * .8) };
  })()`);
  await send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[sea]});
  await new Promise(r => setTimeout(r, 750));
  assert.equal(await evaluate('String(window.getSelection())'), '', 'long pressing the sea does not create a selection');
  await send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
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
  const dayMode=await evaluate('document.querySelector("[data-camera=sun]").getAttribute("aria-pressed")');
  const localNight=await evaluate(`(()=>{const d=new Date(),hour=d.getHours()+d.getMinutes()/60+d.getSeconds()/3600;
    const elevation=Math.sin((hour-6)*Math.PI*2/24),blend=Math.max(0,Math.min(1,(.16-elevation)/.40));
    return blend*blend*(3-2*blend)>.5;})()`);
  assert.equal(dayMode,String(localNight),'initial sky follows the device clock');
  const targetNight=dayMode!=='true',targetIcon=targetNight?'☾':'☀';
  await tap('[data-camera="sun"]');
  assert.notEqual(await evaluate('document.querySelector("[data-camera=sun]").getAttribute("aria-pressed")'),dayMode);
  await waitFor(`document.querySelector('[data-camera=sun]').textContent.startsWith('${targetIcon}')`);
  await new Promise(r=>setTimeout(r,2200));
  assert.equal(await evaluate('document.querySelector("[data-camera=sun]").getAttribute("aria-pressed")'),String(targetNight));
  assert.ok(await evaluate(`document.querySelector('[data-camera=sun]').textContent.startsWith('${targetIcon}')`),'sky stays on the selected phase after transitioning');
  await viewport(844, 390);
  await waitFor('document.querySelector(".harbor canvas").width > 820');
  assert.ok(await fullIsland());
  await waitFor('getComputedStyle(document.querySelector(".top")).display==="none"');
  await tap('#island-menu');
  assert.ok(await evaluate('document.querySelector("#island-menu").getAttribute("aria-expanded")==="true" && document.querySelector(".brand").offsetWidth>0'));
  await tap('#island-menu');
  const goTo=async id=>{await tap('[data-atlas-toggle]');await tap('[data-route="'+id+'"]');};
  await goTo('sail');
  await waitFor('!!document.querySelector(".voyage-panel").dataset.position');
  if (await evaluate('document.fullscreenEnabled')) {
    await waitFor('document.fullscreenElement === document.documentElement');
    await tap('#island-menu');
    await tap('#island-fullscreen');
    await waitFor('!document.fullscreenElement');
    await tap('[data-atlas-toggle]');
    await tap('[data-atlas-toggle]');
    assert.equal(await evaluate('!!document.fullscreenElement'), false, 'manual exit lasts until next landscape session');
    await viewport(390,844);
    await waitFor('!document.body.hasAttribute("data-island-compact")');
    await viewport(844,390);
    await waitFor('document.body.hasAttribute("data-island-compact")');
    await tap('[data-atlas-toggle]');
    await waitFor('!!document.fullscreenElement');
    await tap('[data-atlas-toggle]');
    await viewport(390,844);
    await waitFor('!document.fullscreenElement');
    await viewport(844,390);
  }
  for(const [width,height] of [[844,390],[667,375],[568,320]]) {
    await viewport(width,height);
    const layout=await evaluate(`(()=>{const panel=document.querySelector('.voyage-panel'),pr=panel.getBoundingClientRect();
      const floating=getComputedStyle(panel).overflow==='visible';
      const buttons=[...panel.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>{
        const r=b.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        const inside=floating ? r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth
          : r.top>=pr.top-1 && r.bottom<=pr.bottom+1 && r.left>=pr.left-1 && r.right<=pr.right+1;
        return {text:b.textContent,visible:inside && (hit===b || b.contains(hit))};
      });
      return {buttons,scrollable:panel.scrollHeight>panel.clientHeight+1};})()`);
    assert.ok(layout.buttons.every(b=>b.visible),`sailing controls are clipped at ${width}x${height}: ${JSON.stringify(layout)}`);
    assert.equal(layout.scrollable,false,`sailing panel should not need scrolling at ${width}x${height}`);
  }
  await viewport(844,390);
  const startBoat=await evaluate('document.querySelector(".voyage-panel").dataset.position');
  const throttle=await evaluate('(()=>{const r=document.querySelector("[data-helm=go]").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[throttle]});
  await waitFor(`document.querySelector(".voyage-panel").dataset.position!==${JSON.stringify(startBoat)}`);
  await new Promise(r=>setTimeout(r,700));
  assert.equal(await evaluate('String(window.getSelection())'),'');
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await goTo('court');
  await tap('[data-station="1"]');
  await waitFor('document.querySelector("[data-interact]").disabled===false');
  await tap('[data-interact]');
  assert.match(await evaluate('document.querySelector("[data-world-hint]").textContent'),/第一枚航印/);
  await tap('.voyage-panel [data-harbor-mode=roam]');
  for(const [id,name] of [['pearls','珍珠湾'],['wind','风帆屿'],['stars','星灯岬'],['harbor','归潮港']]) {
    await goTo(id);
    assert.ok((await evaluate('document.querySelector(".fish-panel p").textContent')).includes(name));
    assert.ok(await evaluate('(()=>{const b=document.querySelector("[data-fish-action]"),r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()'));
  }
  await tap('[data-fish-action]');
  assert.equal(await evaluate('document.querySelector("[data-atlas-toggle]").disabled'),true);
  await tap('[data-camera="pier"]');
  assert.equal(await evaluate('document.querySelector(".fish-panel").hidden'),true);
  assert.equal(await evaluate('document.querySelector("[data-atlas-toggle]").disabled'),false);
  assert.equal(await evaluate('document.querySelector(".harbor").dataset.camera'),'pier');
  await tap('[data-camera="home"]');
  await viewport(440, 956);
  await waitFor('document.querySelector(".brand").offsetWidth>0 && !document.querySelector("#island-menu").offsetWidth');
  await waitFor('!!document.querySelector("[data-sight]:not([hidden])")');
  await tap('[data-sight]:not([hidden])');
  assert.match(await evaluate('document.querySelector(".harbor-discovery").textContent'), /1\/3/);
  assert.equal(await evaluate('JSON.parse(localStorage.getItem("nightpost-sights-v1")).length'), 1);
  assert.equal(await balance(), '50');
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
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".fish-panel")).userSelect'), 'none');
  assert.equal(await evaluate('document.querySelector("[data-fish-action]").dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true}))'), false);
  const press = () => send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[reel]});
  const release = () => send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await press();
  await waitFor('Number(document.querySelector(".fish-gauge[role=progressbar]").getAttribute("aria-valuenow"))>5');
  await waitFor('document.querySelector(".fish-meters").dataset.danger === "true"');
  await waitFor('document.querySelector(".fish-panel p").textContent.includes("线绷断了")');
  await release();
  assert.equal(await balance(),'50');
  assert.equal((await stored())?.fish?.silver,undefined);
  await tap('[data-fish-action]');
  await waitFor('document.querySelector(".fish-panel").dataset.phase === "bite"');
  await tap('[data-fish-action]');
  for (let i=0;i<6;i++) {
    await press();
    await waitFor('document.querySelector(".fish-meters").dataset.danger === "true" || document.querySelector(".fish-panel").dataset.phase === "ready"');
    await release();
    if(await evaluate('document.querySelector(".fish-panel").dataset.phase === "ready"')) break;
    await waitFor('document.querySelector(".fish-meters").dataset.danger === "false"');
  }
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
  await waitFor('document.querySelector(".harbor-receipt").hidden',3500);
  assert.equal(await evaluate('!!document.querySelector(".stamp-flight")'), false);
  await startDelivery('云驿');
  await waitFor('document.querySelector(".harbor").dataset.arrival === "traveling"');
  await tap('[data-camera="home"]');
  assert.equal(await evaluate('document.querySelector(".harbor").dataset.camera'),'follow');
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
  await tap('[data-harbor-mode=swim]');
  assert.ok(await evaluate('document.querySelector(".harbor-receipt").hidden && !document.querySelector(".job-arrived")'));
  await tap('[data-harbor-mode=post]');
  await viewport(1280, 820);
  if (process.env.NIGHTPOST_REVIEW === '1') console.log(await browser.screenshot('harbor-desktop'));
  await viewport(390, 844);
  await tap('.jobs [data-scroll-pack]');
  assert.equal(await evaluate('document.querySelectorAll("[data-route]").length'),0);
  await evaluate('window.packRolls=[0,.58,.8,.44,.996,0]; Math.random=()=>window.packRolls.shift() ?? .5');
  await tapAction('order');
  await new Promise(r => setTimeout(r, 600));
  assert.equal(await balance(), '60');
  const before = await stored();
  assert.equal(before.pending.items.length, 5);
  assert.ok(new Set(before.pending.items.map(item=>cardById[item.id].route)).size>=3);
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
  await tap('[data-earn-stamps]');
  if (await evaluate('document.fullscreenEnabled')) await waitFor('document.fullscreenElement === document.documentElement');
  await waitFor('document.querySelector(".harbor")?.dataset.activity==="post"',3500);
  assert.ok(await evaluate('!document.querySelector(".letter").hidden'));
  assert.equal((await stored()).pending.flipped.length,5);
  await tap('#island-menu');
  await tap('nav [data-view="desk"]');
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
  const chunks = [...bundledApp.matchAll(/import\("\.\/(harbor-[^"]+\.js)"\)/g)].map(match => match[1]);
  let chunk;
  for (const candidate of chunks) {
    const source = await readFile('build/site/games/nightpost/' + candidate, 'utf8');
    if (source.includes('makeScene')) { chunk = candidate; break; }
  }
  assert.ok(chunk, 'the 3D scene chunk is independently lazy-loaded');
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
  const { identifier: iosViewport } = await send('Page.addScriptToEvaluateOnNewDocument', { source: `{
    Object.defineProperty(Document.prototype, 'fullscreenEnabled', { configurable:true, get:() => false });
    Object.defineProperty(Element.prototype, 'requestFullscreen', { configurable:true, value:undefined });
    Object.defineProperty(Element.prototype, 'webkitRequestFullscreen', { configurable:true, value:undefined });
    window.__islandScrolls = [];
    const scrollTo = window.scrollTo;
    window.scrollTo = function(...args) { window.__islandScrolls.push(args); return scrollTo.apply(this, args); };
  }` });
  await send('Network.setUserAgentOverride', { userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  await viewport(844, 390);
  await navigate('/games/nightpost/?ios-viewport');
  await waitFor('document.body.dataset.nightpostView === "desk"');
  await tap('nav [data-view="jobs"]');
  await waitFor('document.documentElement.hasAttribute("data-island-scroll")');
  await waitFor('window.__islandScrolls.some(args => args[0] === 0 && args[1] === 1)');
  assert.equal(await evaluate('scrollY'), 1, 'island entry keeps the Safari toolbar recovery scroll');
  assert.equal(await evaluate('!!document.fullscreenElement'), false);
  await waitFor('parseFloat(document.documentElement.style.getPropertyValue("--island-height")) > 0');
  async function swipeSea(dx,dy) {
    const start = await evaluate(`(() => {
      const y = Math.round(innerHeight * .69);
      for (const fraction of [.46,.55,.36,.6,.3]) {
        const x = Math.round(innerWidth * fraction);
        if (document.elementFromPoint(x,y)?.matches('.harbor-scene canvas')) return {x,y};
      }
      return null;
    })()`);
    assert.ok(start, 'swipe starts on the 3D canvas');
    await send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[start]});
    for (const t of [.06,.17,.35,.6,.85,1]) {
      await send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:start.x+t*dx,y:start.y+t*dy}]});
    }
    await new Promise(r=>setTimeout(r,120));
    await send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
  }
  await waitFor('document.querySelector(".harbor").dataset.map==="live"');
  const cam = 'document.querySelector(".harbor").dataset.camera';
  const startCamera = await evaluate(cam);
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".harbor-scene canvas")).touchAction'), 'pan-y');
  await swipeSea(0,-110);
  await waitFor('scrollY > 40 && !document.documentElement.hasAttribute("data-island-pan")');
  assert.equal(await evaluate(cam), startCamera, 'native swipe does not rotate the island');
  await viewport(844,420);
  await waitFor('document.querySelector(".jobs").offsetHeight === 420');
  await swipeSea(0,-95);
  assert.equal(await evaluate(cam), 'free', 'vertical drag returns to the 3D camera');
  await viewport(844,340);
  await waitFor('document.documentElement.hasAttribute("data-island-pan")');
  await tap('[data-camera=home]');
  await swipeSea(110,0);
  assert.equal(await evaluate(cam), 'free', 'horizontal drag still orbits with toolbar visible');
  await swipeSea(0,-100);
  await waitFor('!document.documentElement.hasAttribute("data-island-pan")');
  await viewport(390,844);
  await waitFor('scrollY === 0 && !document.documentElement.hasAttribute("data-island-scroll")');
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: iosViewport });
  await navigate('/blogs/other/games.html');
  await waitFor('!!document.querySelector("a[href=\'/games/nightpost/#island\']")');
  assert.equal(await evaluate('document.querySelector("a[href=\'/games/nightpost/#island\']").closest(".game-grid").previousElementSibling.textContent.trim().includes("解压放松")'), true);
  assert.deepEqual(browser.errors, []);
  console.log('Night Post: mobile harbor, one-time arrival reward, canceled delivery, chart fallback, pack, and collection passed');
} finally {
  await browser.close();
  if (process.env.NIGHTPOST_REVIEW !== '1') await rm(browser.output, { recursive: true, force: true });
}
