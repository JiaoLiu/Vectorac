import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import { openBrowser } from './browser-cdp.mjs';
import { STORAGE_KEY } from '../site/.vuepress/components/nightpost/rules.mjs';

const browser = await openBrowser({
  name: 'nightpost-mouse', baseUrl: process.env.NIGHTPOST_TEST_URL || null,
  route: '/games/nightpost/#island', extraArgs: ['--enable-unsafe-swiftshader'],
});
const { evaluate, navigate, send, waitFor } = browser;
const point = selector => evaluate(`(() => {
  const box = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
  return { x:box.x+box.width/2, y:box.y+box.height/2 };
})()`);
const mouse = (type, where) => send('Input.dispatchMouseEvent', {
  type, ...where, button:'left', buttons:type==='mousePressed' ? 1 : 0, clickCount:1,
});
const click = async selector => {
  const where = await point(selector);
  await mouse('mousePressed',where);
  await mouse('mouseReleased',where);
};
const phase = phase => `document.querySelector('.fish-panel').dataset.phase === ${JSON.stringify(phase)}`;
const ledger = () => evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}))`);
const control='[data-fish-action]';
const setupCatch = async roll => {
  await evaluate(`Math.random = () => ${roll}`);
  await click(control);
  await waitFor(phase('bite'));
  await click(control);
  await waitFor(phase('reel'));
  assert.equal(await evaluate('document.querySelector(".fish-gauge").getAttribute("role")'), 'progressbar');
  return point(control);
};
try {
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:820,deviceScaleFactor:1,mobile:false});
  await send('Emulation.setTouchEmulationEnabled',{enabled:false});
  await navigate();
  await waitFor('document.querySelector(".harbor")?.dataset.map === "live"');
  await evaluate('window.lockRequests=0;Element.prototype.requestPointerLock=()=>{window.lockRequests++}');
  const activity='document.querySelector(".harbor").dataset.activity';
  const camera='document.querySelector(".harbor").dataset.camera';
  const checkCursor=async()=>assert.ok(await evaluate('window.lockRequests===0&&!document.pointerLockElement'));
  const move=(x,y,buttons=0)=>send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,buttons});
  for(const name of ['homestead','court','swim','sail','expedition']){
    await click('[data-atlas-toggle]');
    await click('[data-route='+name+']');
    await waitFor(activity+'==="'+name+'"');
    await checkCursor();
    const before=await evaluate(camera);
    await move(565,383);await move(693,369);
    assert.equal(await evaluate(camera),before,'hover must not steer');
    if(name==='expedition')await waitFor('!document.querySelector(".battle-wheel").hidden');
    const button=name==='sail'||name==='expedition'?'right':'left';
    await send('Input.dispatchMouseEvent',{type:'mousePressed',button,buttons:button==='left'?1:2,x:693,y:369});
    await move(725,395,button==='left'?1:2);
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',button,buttons:0,x:725,y:395});
    await waitFor(camera+'==="free"');
    await mouse('mousePressed',{x:600,y:370});
    await mouse('mouseReleased',{x:600,y:370});
    await checkCursor();
  }
  await waitFor('document.querySelector("[data-combat=attack]").disabled');
  await click('[data-atlas-toggle]');
  await waitFor('!document.querySelector("#island-routes").hidden');
  await click('[data-route=atlas]');
  await waitFor(activity+'==="roam"');
  await checkCursor();
  console.log('Free mouse: hover, drag to orbit, left attack and direct menu access pass.');
  await click('[data-harbor-mode="fish"]');
  for (const [roll,id,reward,total] of [[.08,'silver',60,110],[.65,'amber',80,190]]) {
    const where = await setupCatch(roll);
    await mouse('mousePressed',where);
    await waitFor('Number(document.querySelector("[role=progressbar]").getAttribute("aria-valuenow")) >= 35');
    const [percent,label] = await evaluate('[document.querySelector("[role=progressbar]").getAttribute("aria-valuenow"),document.querySelector(".fish-percent").textContent]');
    assert.equal(label,percent+'%');
    await waitFor(phase('ready'));
    await mouse('mouseReleased',where);
    assert.match(await evaluate('document.querySelector(".fish-panel p").textContent'), new RegExp('\\+'+reward+' 邮票'));
    assert.equal((await ledger()).fish[id],1);
    assert.equal((await ledger()).stamps,total);
  }
  const rare = await setupCatch(.97);
  await mouse('mousePressed',rare);
  await waitFor('document.querySelector(".fish-meters").dataset.danger === "true"');
  await waitFor('document.querySelector(".fish-panel p").textContent.includes("线绷断了")');
  await mouse('mouseReleased',rare);
  assert.equal((await ledger()).stamps,190);
  assert.equal((await ledger()).fish.moon,undefined);
  assert.deepEqual(browser.errors,[]);
  console.log('Desktop mouse: both common fish land in one hold, progress renders, rare fish can still snap, stamps settle once.');
} finally {
  await browser.close();
  await rm(browser.output,{recursive:true,force:true});
}
