import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import { openBrowser } from './browser-cdp.mjs';
import { STORAGE_KEY } from '../site/.vuepress/components/nightpost/rules.mjs';

const b=await openBrowser({name:'nightpost-reef',route:'/games/nightpost/#island',extraArgs:['--enable-unsafe-swiftshader']});
const {viewport,navigate,waitFor,tap,evaluate}=b;
const state=()=>evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}))`);
const ready='document.querySelector(".harbor")?.dataset.map==="live"';
try {
  await viewport(390,844);await navigate();await waitFor(ready);
  await tap('[data-sky-toggle]');
  assert.ok(await evaluate('document.querySelector(".harbor-tools").hidden'));
  await evaluate(`{const el=document.querySelector('[data-hour]');el.value=1350;el.dispatchEvent(new Event('input'));}`);
  await tap('[data-weather="4"]');
  await waitFor('document.querySelector("[data-sky-toggle]").textContent.includes("预览 22:30 · 风暴")');
  await tap('[data-sea="0"]');
  await waitFor('document.querySelector(".harbor-tide span").textContent==="静海"');
  await tap('[data-wind="180"]');
  await tap('[data-sea="-1"]');
  await waitFor('document.querySelector(".harbor-tide span").textContent==="风浪"');
  assert.equal(await evaluate('document.querySelector("[data-wind][aria-pressed=true]").dataset.wind'),'180');
  await tap('[data-now]');
  await waitFor('document.querySelector("[data-sky-toggle]").textContent.startsWith("当地")');
  await tap('[data-sky-toggle]');
  assert.ok(await evaluate('!document.querySelector(".harbor-tools").hidden'));
  await tap('[data-harbor-mode=swim]');
  await waitFor('document.querySelector(".voyage-panel").dataset.depth==="surface"');
  const depth=()=>evaluate('parseFloat(document.querySelector(".depth-pad output").textContent)');
  const cruising='document.querySelector("[data-dive]").textContent==="停止升降"';
  await hold('sink',500);
  const paused=await depth();
  assert.ok(paused>0 && paused<3.6);
  await new Promise(resolve=>setTimeout(resolve,400));
  assert.equal(await depth(),paused);
  await tap('[data-dive]');
  await waitFor('document.querySelector(".voyage-panel").dataset.depth==="surface"');
  await tap('[data-dive]');
  await waitFor('document.querySelector(".voyage-panel").dataset.depth==="reef"');
  await waitFor('!('+cruising+')');
  for(const [w,h] of [[320,740],[390,844],[568,320],[844,390]]){
    await viewport(w,h);
    const tools=await evaluate(`[...document.querySelectorAll('.harbor-tools button')].map(button=>{
      const box=button.getBoundingClientRect(),icon=button.querySelector('svg').getBoundingClientRect();
      return [box.width,box.height,icon.width,icon.height,
        document.elementFromPoint(icon.x+icon.width/2,icon.y+icon.height/2)===button];
    })`);
    assert.deepEqual(tools,Array(3).fill([w<=620?64:72,44,18,18,true]),'activity buttons at '+w+'x'+h);
    assert.ok(await evaluate(`[...document.querySelectorAll('.voyage-panel button,.harbor-camera button,.depth-pad button')].every(b=>{
      const r=b.getBoundingClientRect();
      return !r.width || (r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
        document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b);
    })`),'controls at '+w+'x'+h);
  }
  // The second finger should orbit, not turn the stick gesture into a pinch.
  const stick=await evaluate('(()=>{const r=document.querySelector(".voyage-stick").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,id:1}})()');
  const moved={...stick,y:stick.y-34},look={x:400,y:160,id:2};
  const touch=(type,...touchPoints)=>b.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints});
  const position='document.querySelector(".voyage-panel").dataset.position';
  const start=await evaluate(position);
  await touch('Start',stick);await touch('Move',moved);
  await touch('Start',moved,look);await touch('Move',moved,{...look,x:460});
  await waitFor(position+'!=='+JSON.stringify(start)+' && document.querySelector(".harbor").dataset.camera==="free"');
  await touch('End');
  await waitFor('!document.querySelector(".voyage-stick").hasAttribute("data-active")');
  const stopped=await evaluate(position);
  await new Promise(resolve=>setTimeout(resolve,350));
  assert.equal(await evaluate(position),stopped);
  await tap('[data-dive]');
  await waitFor('document.querySelector("[data-relic]").hidden');
  await tap('[data-dive]');
  await waitFor('!document.querySelector("[data-relic]").hidden');
  for(let i=0;i<3;i++){
    await tap('[data-relic]');
    await waitFor('document.querySelector("[data-relic]").textContent.startsWith("拾取")',25000);
    await tap('[data-relic]');
    await waitFor(`document.querySelector('[data-world-hint]').textContent.includes('${i+1}/3')`);
  }
  assert.equal((await state()).reefMarks,7);
  assert.equal((await state()).stamps,50);
  await tap('[data-relic]');
  await waitFor('document.querySelector(".harbor").dataset.activity==="court" && !document.querySelector("[data-interact]").disabled');
  await tap('[data-interact]');await tap('[data-interact]');
  assert.equal((await state()).stamps,150);
  for(const n of [1,2,3]){
    await tap('button[data-floor="'+n+'"]');
    await waitFor(`document.querySelector('.voyage-panel').dataset.floor==='${n}'`);
    await tap('[data-station="'+(n+3)+'"]');
    assert.ok(await evaluate('!document.querySelector("[data-interact]").hidden'),'selected station at '+(n+1)+'F');
    await waitFor(`document.querySelector('.voyage-panel').dataset.floor==='${n}' && !document.querySelector("[data-interact]").disabled`);
    await tap('[data-interact]');
    assert.equal((await state()).towerStep,n);
  }
  assert.equal((await state()).stamps,250);
  async function hold(key,ms){
    const p=await evaluate(`(()=>{const r=document.querySelector('[data-helm="${key}"]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await b.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
    await new Promise(r=>setTimeout(r,ms));
    await b.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.equal(await evaluate('String(getSelection())'),'');
  }
  for(const site of ['wreck','ruins']){
    await tap('[data-atlas-toggle]');await tap('[data-route="'+site+'"]');
    await waitFor('document.querySelector(".voyage-panel").dataset.depth==="reef"');
    await waitFor('!('+cruising+')',25000);
    const start=await depth();assert.ok(start>(site==='wreck'?7:17));
    await hold('rise',680);assert.ok(await depth()<start);
    await hold('sink',900);assert.ok(await depth()>start-.4);
  }
  await navigate('/games/nightpost/?reef-reload#island');await waitFor(ready);
  assert.equal((await state()).reefLit,true);
  assert.equal((await state()).towerStep,3);
  assert.deepEqual(b.errors,[]);
  console.log('Night Post: local clock, storm, touch controls, diving, relic pickup, castle hand-in and reload passed');
} finally {
  await b.close();
  await rm(b.output,{recursive:true,force:true});
}
