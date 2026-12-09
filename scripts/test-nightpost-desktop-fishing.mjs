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
