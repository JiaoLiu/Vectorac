import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import { openBrowser } from './browser-cdp.mjs';
import { STORAGE_KEY } from '../site/.vuepress/components/nightpost/rules.mjs';

const browser = await openBrowser({ name:'nightpost-homestead', baseUrl:process.env.NIGHTPOST_BASE_URL||null, route:'/games/nightpost/#island', extraArgs:['--enable-unsafe-swiftshader'] });
const { evaluate, navigate, tap, waitFor, viewport, send } = browser;
const delay = ms => new Promise(resolve => setTimeout(resolve,ms));
const stored = () => evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}))`);
const home = async () => (await stored()).homestead;
const reload = async () => { await send('Page.reload',{ignoreCache:true});await waitFor('document.readyState==="complete"'); };
const point = selector => evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw new Error('Missing '+${JSON.stringify(selector)});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
async function enterHome() {
  const ready='document.querySelector(".harbor")?.dataset.activity==="homestead" && !!document.querySelector("[data-home-content]").textContent';
  for(let attempt=0;attempt<2;attempt++) {
    if(await evaluate(ready))break;
    if(await evaluate('document.querySelector("#island-routes").hidden'))await tap('[data-atlas-toggle]');
    await tap('[data-route="homestead"]');
    try { await waitFor(ready,900);break; } catch {}
  }
  await waitFor(ready);
  assert.ok(await evaluate('document.querySelector(".homestead-panel").hidden'));
  await tap('[data-home-toggle]');
  await waitFor('!document.querySelector(".homestead-panel").hidden');
}
async function enterExpedition(kind) {
  const ready=`document.querySelector(".harbor").dataset.activity==="expedition" && document.querySelector("[data-world-title]").textContent.includes(${JSON.stringify(kind)})`;
  for(let attempt=0;attempt<2;attempt++) {
    if(await evaluate('document.querySelector("#island-routes").hidden'))await tap('[data-atlas-toggle]');
    await tap('[data-route="expedition"]');
    try { await waitFor(ready,900);return; } catch {}
  }
  await waitFor(ready);
}
async function act(selector, predicate, approach=2800) {
  await tap(selector);
  try { await waitFor(predicate,450);return; } catch {}
  await delay(approach);
  await tap(selector);
  await waitFor(predicate);
}
async function fight(kind,stat) {
  const before=(await home()).stats[stat];
  for(let i=0;i<18;i++) {
    if((await home()).stats[stat]>before)break;
    if(await evaluate('!document.querySelector("[data-expedition-retry]").hidden'))await tap('[data-expedition-retry]');
    if(await evaluate('!document.querySelector("[data-combat=attack]").disabled'))await tap('[data-combat="attack"]');
    if(i%2&&await evaluate('!document.querySelector("[data-combat=dodge]").disabled'))await tap('[data-combat="dodge"]');
    if(i===3 && process.env.NIGHTPOST_REVIEW==='1')console.log(await browser.screenshot(kind+'-combat'));
    await delay(780);
  }
  await waitFor(`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.stats.${stat}>${before}`);
  assert.match(await evaluate('document.querySelector("[data-world-title]").textContent'),/远征完成/);
}
try {
  await viewport(390,844);
  await navigate();
  await waitFor('!!document.querySelector(".harbor canvas")');
  await enterHome();
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);
  assert.equal(await evaluate('document.querySelector(".homestead-panel nav").scrollLeft'),0);
  assert.equal(await evaluate('[...document.querySelectorAll(".homestead-panel nav button")].every(b=>b.getBoundingClientRect().height>=44)'),true);
  await evaluate('document.querySelector(".home-pages").scrollTop=500');
  await tap('[data-home-close]');
  assert.ok(await evaluate('document.querySelector(".homestead-panel").hidden'));
  await tap('[data-home-quick]');
  await tap('[data-home-toggle]');
  await waitFor(`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.inventory.wood===4`);
  assert.equal(await evaluate('document.querySelector("[data-gather=wood-b]").disabled'),true);
  await evaluate('window.__homeOffset=21000;window.__realNow=Date.now;Date.now=()=>window.__realNow()+window.__homeOffset');
  await waitFor('!document.querySelector("[data-gather=wood-b]").disabled');
  console.log('Gathering uses the 3D island, persists materials and regenerates resource buttons.');

  await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}));const h=s.homestead;
    for(const id of Object.keys(h.inventory))h.inventory[id]=100;
    Object.assign(h.inventory,{crystal:0,moonShard:0,sharkTooth:0});h.houseStage=0;
    localStorage.setItem(${JSON.stringify(STORAGE_KEY)},JSON.stringify(s));})()`);
  await reload();
  await waitFor('!!document.querySelector(".harbor canvas")');
  await enterHome();
  await tap('[data-home-close]');
  await waitFor('!document.querySelector("[data-home-guide]").hidden');
  await tap('[data-home-guide]');
  await waitFor('document.querySelector(".site-action:not([hidden])")?.dataset.site==="house"');
  assert.equal((await home()).houseStage,0,'approach alone must not spend materials');
  await tap('[data-site-act]');
  await waitFor(`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.houseStage===1`);
  const left=await point('.voyage-stick');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[left]});
  await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:left.x-45,y:left.y}]});
  try { await waitFor('document.querySelector(".site-action:not([hidden])")?.dataset.site?.startsWith("plot-")',2500); }
  finally { await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); }
  await waitFor('document.querySelector("[data-site-act]").textContent.includes("工作台")');
  await tap('[data-site-shift="1"]');
  assert.match(await evaluate('document.querySelector("[data-site-act]").textContent'),/农田/);
  await tap('[data-site-shift="-1"]');
  const plot=await evaluate('document.querySelector(".site-action").dataset.site');
  await tap('[data-site-act]');
  assert.equal((await home()).facilities[plot].facilityId,'workbench');
  assert.ok(await evaluate('document.querySelector(".homestead-panel").hidden'));
  await tap('[data-home-toggle]');
  await tap('[data-home-tab="craft"]');
  await act('[data-tool="harpoon"]',`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.tools.harpoon===1`);
  await tap('[data-home-tab="build"]');
  await act('[data-build-house]',`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.houseStage===2`);
  await tap('[data-plot="plot-b"]');
  await act('[data-facility="farm"]',`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.facilities["plot-b"]?.facilityId==="farm"`);
  await tap(plot==='plot-c'?'[data-plot="plot-a"]':'[data-plot="plot-c"]');
  await act('[data-facility="coop"]',`Object.values(JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.facilities).some(f=>f.facilityId==="coop")`);
  await tap('[data-home-tab="farm"]');
  await act('[data-plant="soil-a:turnip"]',`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.crops["soil-a"]?.cropId==="turnip"`);
  await act('[data-plant="soil-b:wheat"]',`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.crops["soil-b"]?.cropId==="wheat"`);
  await act('[data-feed="hen-a"]',`!!JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.animals["hen-a"]`);
  await act('[data-feed="hen-b"]',`!!JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.animals["hen-b"]`);
  await evaluate('window.__homeOffset=120000;window.__realNow=Date.now;Date.now=()=>window.__realNow()+window.__homeOffset');
  await waitFor('!document.querySelector("[data-harvest=soil-a]").disabled');
  await act('[data-harvest="soil-a"]',`!JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.crops["soil-a"]`);
  await act('[data-harvest="soil-b"]',`!JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.crops["soil-b"]`);
  await act('[data-egg="hen-a"]',`!JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.animals["hen-a"]`);
  await act('[data-egg="hen-b"]',`!JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.animals["hen-b"]`);
  assert.ok((await home()).stats.harvests>=2);
  assert.ok((await home()).stats.eggs>=2);
  await tap('[data-home-tab="orders"]');
  await act('[data-commission="first-meal"]',`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.commissions.completed["first-meal"]===true`);
  console.log('Three house stages begin through the real UI; workbench, farm, coop, crops, hens and first commission complete.');

  await enterExpedition('裂鳍鲨');
  await fight('shark','sharks');
  assert.ok((await home()).inventory.sharkTooth>=4);
  await enterHome();
  await tap('[data-home-tab="orders"]');
  await act('[data-commission="clear-channel"]',`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.commissions.completed["clear-channel"]===true`,3200);
  await tap('[data-home-tab="build"]');
  await act('[data-build-house]',`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.houseStage===3`,3200);
  await tap('[data-home-tab="orders"]');
  await act('[data-accept-order]',`!!JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.commissions.offers.rotation`,3200);
  await act('[data-commission="rotation-0"]',`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.commissions.rotation===1`,3200);
  assert.equal((await home()).houseStage,3);
  if(process.env.NIGHTPOST_REVIEW==='1')console.log(await browser.screenshot('homestead-complete-mobile'));
  await viewport(844,390);
  await delay(300);
  assert.equal(await evaluate(`(()=>{const r=document.querySelector('.homestead-panel').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth+1;})()`),true);
  if(process.env.NIGHTPOST_REVIEW==='1')console.log(await browser.screenshot('homestead-complete-landscape'));
  await viewport(390,844);
  console.log('Shark combat, both commissions, completed house, rotation order and portrait/landscape layouts pass.');

  async function enterCabin(){
    await reload();
    await waitFor('document.querySelector(".harbor")?.dataset.map==="live"');
    await tap('[data-atlas-toggle]');await tap('[data-route=homestead]');
    await tap('[data-home-guide]');
    await waitFor('document.querySelector("[data-site-act]").textContent.includes("进入小屋")');
    await tap('[data-site-act]');
    await waitFor('document.querySelector(".harbor").dataset.activity==="cabin"');
    await tap('[data-room=edit]');
  }
  await enterCabin();
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:303,y:450}]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await tap('[data-furnish=sofa]');await tap('[data-room=rotate]');
  assert.deepEqual((await home()).room[11],{id:'sofa',turn:1});
  await enterCabin();
  await viewport(568,320);await delay(400);
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:296,y:231}]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal(await evaluate('document.querySelector("[data-furnish=sofa]").getAttribute("aria-pressed")'),'true');
  await tap('[data-room=clear]');
  assert.equal((await home()).room[11],undefined);
  await tap('[data-room=edit]');await tap('[data-room=exit]');
  await waitFor('document.querySelector(".harbor").dataset.activity==="homestead"');
  await viewport(390,844);
  console.log('Walk-in cabin, furniture rotation, persistence, landscape selection and exit pass.');

  await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}));Object.assign(s.homestead.expedition,{nextRunId:4,active:null,cooldownUntil:0});s.homestead.tools.harpoon=3;localStorage.setItem(${JSON.stringify(STORAGE_KEY)},JSON.stringify(s));})()`);
  await reload();
  await waitFor('!!document.querySelector(".harbor canvas")');
  await enterExpedition('雾礁兽');
  await fight('reef','reefBeasts');
  assert.ok((await home()).inventory.moonShard>=2);

  await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}));Object.assign(s.homestead.expedition,{nextRunId:2,active:null,cooldownUntil:0});localStorage.setItem(${JSON.stringify(STORAGE_KEY)},JSON.stringify(s));})()`);
  await reload();
  await waitFor('!!document.querySelector(".harbor canvas")');
  await enterExpedition('漂浮物资');
  const go=await point('[data-helm="go"]');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[go]});
  try { await waitFor('document.querySelector("[data-world-hint]").textContent.includes("按住打捞")',5000); }
  finally { await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); }
  const salvage=await point('[data-salvage]');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[salvage]});
  await delay(350);
  await send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  await delay(1900);
  assert.equal((await home()).expedition.active.kind,'salvage','pointer cancellation must not settle salvage');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[salvage]});
  try { await waitFor(`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).homestead.expedition.active===null`,5000); }
  finally { await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); }
  assert.match(await evaluate('document.querySelector("[data-world-title]").textContent'),/远征完成/);
  console.log('Reef combat and proximity-based hold-to-salvage pass; touch cancellation does not award loot.');

  const legacy={version:1,stamps:80,wax:3,deliveries:2,opened:1,owned:{'LM-01':2},pending:{items:['LM-01','CY-02','LM-03','GC-04','CY-05'].map((id,index)=>({id,fresh:index===0,wax:index===0?0:1})),torn:false,flipped:[0,2]},fish:{silver:2},reefMarks:5,reefSeen:{coral:true},gates:1,reefLit:true,towerStep:3};
  await evaluate(`localStorage.setItem(${JSON.stringify(STORAGE_KEY)},${JSON.stringify(JSON.stringify(legacy))})`);
  await reload();
  await waitFor('!!document.querySelector(".harbor canvas")');
  await enterHome();
  await act('[data-gather="wood-b"]',`JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})).version===2`);
  const migrated=await stored();
  assert.equal(migrated.version,2);
  for(const key of ['stamps','wax','deliveries','opened','owned','pending','fish','reefMarks','reefSeen','gates','reefLit','towerStep'])assert.deepEqual(migrated[key],legacy[key]);
  assert.equal(migrated.homestead.houseStage,0);
  assert.deepEqual(browser.errors,[]);
  console.log('Old saves retain cards, fish, ruins and castle progress; no browser runtime errors.');
  await tap('[data-home-close]');
  await waitFor('!document.querySelector("[data-home-guide]").hidden');
  await tap('[data-home-guide]');
  await waitFor('document.querySelector(".site-action:not([hidden])")?.dataset.site==="house"');
  await tap('[data-home-guide]');
  await waitFor('document.querySelector(".site-action:not([hidden])")?.dataset.site==="shrine"');
  await tap('[data-site-act]');
  await waitFor('!document.querySelector(".battle-wheel").hidden');
  const wave=await point('[data-combat=wave]');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[wave]});
  await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:wave.x-165,y:wave.y}]});
  await waitFor('document.querySelector(".battle-wheel").dataset.aim==="cancel"');
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal(await evaluate('document.querySelector("[data-combat=wave]").disabled'),false);
  await tap('[data-combat=wave]');
  await waitFor('document.querySelector("[data-combat=wave]").disabled');
  await tap('[data-combat=star]');
  await waitFor('document.querySelector(".battle-wheel").hasAttribute("data-zone")');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[await point('[data-combat=attack]')]});
  try { await waitFor('document.querySelector(".battle-wheel").hidden',11000); }
  finally { await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); }
  assert.equal((await home()).inventory.crystal,1);
  assert.equal((await stored()).stamps,110);
  assert.deepEqual(browser.errors,[]);
  console.log('Touch aiming, cancel, wave, star and held attacks defeat the guardian and settle once.');

  await evaluate(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}));Object.assign(s.homestead.expedition,{nextRunId:2,active:null,cooldownUntil:0});localStorage.setItem(${JSON.stringify(STORAGE_KEY)},JSON.stringify(s));})()`);
  await reload();
  await waitFor('document.querySelector(".harbor")?.dataset.map==="live"');
  await tap('[data-atlas-toggle]');
  await tap('[data-route=homestead]');
  const position='document.querySelector(".voyage-panel").dataset.position';
  const input='document.querySelector(".harbor").dataset.input';
  const dock='!document.querySelector("[data-boarding]").hidden';
  const touch=(type,touchPoints)=>send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints});
  const key=(code,on)=>send('Input.dispatchKeyEvent',{type:on?'keyDown':'keyUp',key:code.toLowerCase(),code:'Key'+code});
  await waitFor(position+'.includes("28.55")');
  const start=await evaluate(position);
  const ground=[{x:155,y:320,id:1}];
  await touch('Start',ground);await touch('End',[]);await delay(450);
  assert.equal(await evaluate(position),start,'tap must not move the walker');
  const joy=await point('.voyage-stick');
  await touch('Start',[joy]);await touch('Move',[{...joy,y:joy.y+45}]);
  try { await waitFor(dock,8000); } finally { await touch('End',[]); }
  await tap('[data-boarding]');
  await waitFor('document.querySelector(".harbor").dataset.activity==="sail"');
  assert.equal(await evaluate(position),'26.0 / 34.9');
  await key('W',true);await waitFor('!('+dock+')');await key('W',false);
  await waitFor('document.querySelector("[data-world-title]").textContent.includes("漂浮物资")');
  const pending=(await home()).expedition.active;
  assert.equal(pending.kind,'salvage');
  assert.equal(await evaluate(input),'keyboard');
  assert.equal(await evaluate('document.querySelector(".voyage-stick").offsetWidth'),0);
  await key('S',true);await waitFor(dock);await key('S',false);
  await key('F',true);await key('F',false);
  await waitFor('document.querySelector(".harbor").dataset.activity==="homestead"');
  assert.deepEqual((await home()).expedition.active,pending);
  assert.equal((await stored()).stamps,110);
  await evaluate("Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[{connected:true,mapping:'standard',buttons:[],axes:[0,-1,0,0]}]})");
  await waitFor(input+'==="gamepad"');await waitFor('!('+dock+')');
  await touch('Start',ground);await touch('End',[]);await delay(200);
  const still=await evaluate(position);
  await delay(400);
  assert.equal(await evaluate(position),still,'held pad cannot take over after touch');
  assert.equal(await evaluate(input),'touch');
  await evaluate('delete navigator.getGamepads');
  assert.deepEqual(browser.errors,[]);
  console.log('Canvas tap stays put; joystick boarding, keyboard sailing, docking and exclusive simulated gamepad pass.');
} finally {
  await browser.close();
  if(process.env.NIGHTPOST_REVIEW!=='1')await rm(browser.output,{recursive:true,force:true});
}
