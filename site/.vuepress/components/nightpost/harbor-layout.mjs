import { FISH_TENSION_WARNING, SHOAL_BONUS, castLine, fisheries, fishSpecies, hookFish, requiresRelease, stepFishing } from './harbor-activities.mjs';
import { climates, courtStations, floorNames, fortGround, homeSites, houseDoor, nearDock, homesteadNpc, homesteadPlots, nearbySite, nearRelic, northRoad, onGround, orchardRoad, reefFish, relics, shrine } from './harbor-world.mjs';
import { sights, stops } from './harbor-markup.mjs';
import { FURNITURE } from './homestead-state.mjs';

export const initial = [0, 3.6];
export const paths = [
  [[-1.2, 2.7], [-4.7, 2.7], [-5.1, .15]],
  [[0, 2.6], [0, -.65], [0, -2.7], [0, -3.16]],
  [[1.15, 2.7], [4.6, 2.7], [5.15, .8]],
];

const ease = x => x * x * (3 - 2 * x);
const mix = (a, b, t) => a + (b - a) * t;
const branches=[...paths,northRoad,orchardRoad].map(path=>[initial,...path]);
function nearestTrail(point) {
  let nearest={distance:Infinity};
  branches.forEach((path,branch)=>path.slice(1).forEach(([x,z], index)=>{
    const [a,b]=path[index], vx=x-a,vz=z-b, len=vx*vx+vz*vz;
    const amount=Math.max(0,Math.min(1,((point[0]-a)*vx+(point[1]-b)*vz)/len));
    const at=[a+amount*vx,b+amount*vz],distance=Math.hypot(point[0]-at[0],point[1]-at[1]);
    if(distance<nearest.distance) nearest={branch,index,at,distance};
  }));
  return nearest;
}
function walkRoute(from,to) {
  const a=nearestTrail(from), b=nearestTrail(to);
  const middle=a.branch!==b.branch
    ? [...branches[a.branch].slice(0,a.index+1).reverse(),...branches[b.branch].slice(1,b.index+1)]
    : a.index<b.index ? branches[a.branch].slice(a.index+1,b.index+1)
      : a.index>b.index ? branches[a.branch].slice(b.index+1,a.index+1).reverse() : [];
  return [from,...middle,b.at].filter((p,i,all)=>!i || Math.hypot(p[0]-all[i-1][0],p[1]-all[i-1][1])>.025);
}
function harborPoint(points, fraction) {
  const segments = points.slice(1).map(([x, z], i) => Math.hypot(x - points[i][0], z - points[i][1]));
  let distance = segments.reduce((a, b) => a + b, 0) * Math.max(0, Math.min(1, fraction));
  let i = 0;
  while (i < segments.length - 1 && distance > segments[i]) distance -= segments[i++];
  const [x, z] = points[i], [nextX, nextZ] = points[i + 1];
  const step = segments[i] ? distance / segments[i] : 1;
  return [mix(x, nextX, step), mix(z, nextZ, step), Math.atan2(nextX - x, nextZ - z)];
}

export function mountHarbor(root, { getFish, caught, interact, getReef, collect, observe, crossGate, getHomestead, homeAction, sound }) {
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const pins=[...root.querySelectorAll('.harbor-pin')], start=root.querySelector('.harbor-start');
  const traveler=root.querySelector('.harbor-traveler'), tideText=root.querySelector('.harbor-tide span');
  const receipt=root.querySelector('.harbor-receipt');
  const landmarks=[...root.querySelectorAll('[data-sight]')], discovery=root.querySelector('.harbor-discovery');
  const layer=root.querySelector('.harbor-scene');
  const shell=root.closest('.jobs'), letter=shell.querySelector('.letter'), person=root.querySelector('.harbor-person');
  const note=letter.querySelector('.job-note'),defaultNote=note.textContent;
  let receiptTimer;
  const fishPanel=root.querySelector('.fish-panel'), fishButton=fishPanel.querySelector('[data-fish-action]');
  const fishHint=fishPanel.querySelector('p'), fishMeters=fishPanel.querySelector('.fish-meters');
  const tensionBar=fishMeters.querySelector('[role=meter]'), reelBar=fishMeters.querySelector('[role=progressbar]');
  const fishPercent=fishMeters.querySelector('.fish-percent');
  const fishBook=fishPanel.querySelector('ul');
  const discovered=new Set();
  try {
    const previous=JSON.parse(localStorage.getItem('nightpost-sights-v1') || '[]');
    if(Array.isArray(previous)) for(const id of previous) if(sights.some(s=>s.key===id)) discovered.add(id);
  } catch {}
  let receiptPin, scene, frame=0, flight, closed=false, from=performance.now(), elapsed=0;
  let current=initial, heading=Math.PI, phase, onScreen=true, lastFrame=-Infinity;
  let makeScene, dusk=false, activity='roam', recipient, cast, holding=false, fishFrame=0, fishLast=0, fishPaint=0;
  let reelPress=false, zone=fisheries[0];
  let homeRules,homeTab='inventory',homeDirty=true,homePaint=0,selectedPlot='plot-a';
  let combat=null,combatKind=null,combatRun=0,attackQueued=false,dodgeQueued=false;
  let salvageHolding=false,salvageProgress=0,expeditionSettled=false,expeditionLast=0,salvageId=null;
  const atlas=root.querySelector('[data-atlas-toggle]'),routes=root.querySelector('#island-routes');
  function atlasOpen(open){
    if(open)skyOpen(false);
    routes.hidden=!open;
    atlas.setAttribute('aria-expanded',String(open));
    for(const b of routes.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.route===atlas.value));
  }
  const voyage=root.querySelector('.voyage-panel'), hint=voyage.querySelector('[data-world-hint]'), use=voyage.querySelector('[data-interact]');
  let station=-1,floor=0;
  const depthPad=root.querySelector('.depth-pad'),meter=depthPad.querySelector('output');
  function changeFloor(index){
    floor=index;station=-1;use.hidden=true;
    voyage.dataset.floor=String(floor);
    title.textContent=(floor+1)+'F · '+floorNames[floor];
    hint.textContent='自由走动或选择地点前往';
    for(const b of voyage.querySelectorAll('[data-floor]'))b.setAttribute('aria-pressed',String(Number(b.dataset.floor)===floor));
    for(const b of voyage.querySelectorAll('[data-station]'))b.hidden=(courtStations[b.dataset.station].floor||0)!==floor;
    setCamera('court',floor);
  }
  const dive=voyage.querySelector('[data-dive]'), pickup=voyage.querySelector('[data-relic]');
  const skyPanel=root.querySelector('.sky-panel'),skyToggle=root.querySelector('[data-sky-toggle]');
  const swimButton=shell.querySelector('[data-harbor-mode=swim]');
  const title=voyage.querySelector('[data-world-title]');
  const homePanel=root.querySelector('.homestead-panel'),homeContent=homePanel.querySelector('[data-home-content]');
  const homePages=homePanel.querySelector('.home-pages'),homeToggle=voyage.querySelector('[data-home-toggle]');
  const quick=voyage.querySelector('[data-home-quick]');
  const guide=voyage.querySelector('[data-home-guide]'),siteBar=root.querySelector('.site-action');
  const siteAct=siteBar.querySelector('[data-site-act]');
  let siteId=null,siteIndex=0,siteChoice,choiceCount=0,walkingToSite=false;
  function walkToSite(id){
    const p=homeSites[id];
    walkingToSite=true;
    gatherTarget=null;
    scene.homestead.target=[p.x,p.z+(id==='shrine'?2:id==='house'?0:.75)];
    hint.textContent=id==='shrine'?'沿石阶前往北境星阙':'正在走向工地';
  }
  function siteOptions(id,h,now){
    const r=homeRules;
    if(id==='shrine'){
      const left=Math.ceil((h.shrineReadyAt-now)/1000);
      return left>0?[{label:'守卫休眠',detail:left+' 秒后可挑战'}]:
        [{label:'挑战星阙守卫',detail:'晶石 ×1 · 邮票 +30',start:true}];
    }
    if(id==='house'){
      if(h.houseStage===3)return [{label:'进入小屋',detail:'参观 · 布置家具',enter:true}];
      return [{label:['建造地基','搭建主体','点亮新家'][h.houseStage],cost:r.HOUSE_COSTS[h.houseStage+1],action:'buildHouse'}];
    }
    const type=h.facilities[id]?.facilityId,choices=[];
    if(!type){
      for(const [key,f] of Object.entries(r.FACILITIES)){
        if(h.houseStage>=r.FACILITY_STAGE[key]&&!facilityPlot(h,key))
          choices.push({label:'建造'+f.name,cost:f.cost,action:'placeFacility',args:[id,key]});
      }
      if(!choices.length)choices.push({label:'前往主屋',detail:h.houseStage?'搭建主体解锁更多设施':'先建地基解锁设施',walk:'house'});
    }else if(type==='workbench'){
      for(const [key,name] of Object.entries(r.TOOL_NAMES)){
        const level=h.tools[key]+1;
        if(level<=3)choices.push({label:'制作'+level+'级'+name,cost:r.TOOL_RECIPES[key][level],action:'craftTool',args:[key]});
      }
    }else if(type==='farm'){
      for(const soil of r.SOIL_IDS){
        const crop=h.crops[soil],prefix=soil==='soil-a'?'甲畦 · ':'乙畦 · ';
        if(!crop){
          for(const [key,c] of Object.entries(r.CROPS))
            choices.push({label:prefix+'种'+c.name,action:'plantCrop',args:[soil,key,now]});
        }else{
          const c=r.CROPS[crop.cropId],left=Math.ceil((crop.plantedAt+c.duration-now)/1000);
          if(left<=0)choices.unshift({label:prefix+'收获'+c.name,action:'harvestCrop',args:[soil,now]});
          else choices.push({label:prefix+c.name,detail:left+' 秒后成熟'});
        }
      }
    }else if(type==='coop'){
      for(const [i,hen] of r.ANIMAL_IDS.entries()){
        const animal=h.animals[hen],label='母鸡 '+(i+1);
        if(!animal)choices.push({label:'喂养'+label,cost:{wheat:1},action:'feedHen',args:[hen,now]});
        else if(now>=animal.readyAt)choices.unshift({label:'收取鸡蛋',action:'collectEgg',args:[hen,now]});
        else choices.push({label,detail:Math.ceil((animal.readyAt-now)/1000)+' 秒后下蛋'});
      }
    }
    return choices;
  }
  function updateSite(){
    const p=scene.homestead,id=nearbySite(p),h=getHomestead();
    const busy=!homePanel.hidden||!routes.hidden||!skyPanel.hidden||!!combat;
    guide.hidden=busy;
    const toHouse=id==='shrine'||(id!=='house'&&(h.houseStage<3||p.z>24));
    guide.value=toHouse?'house':'shrine';
    const label=toHouse?'前往主屋':'北境 · 挑战守卫';
    if(guide.textContent!==label)guide.textContent=label;
    if(id!==siteId){siteId=id;siteIndex=0;}
    if(!p.target&&walkingToSite){
      walkingToSite=false;
      hint.textContent=id==='shrine'?'进入石阵挑战 · 离开即可撤退':'靠近材料采集 · 沿栈桥登船';
    }
    if(!id||busy||p.target){siteBar.hidden=true;return;}
    const choices=siteOptions(id,h,Date.now());
    choiceCount=choices.length;
    if(!choiceCount){siteBar.hidden=true;return;}
    const c=siteChoice=choices[siteIndex%choiceCount];
    const missing=Object.entries(c.cost||{}).filter(([key,n])=>h.inventory[key]<n);
    const short=missing.map(([key,n])=>homeRules.ITEM_NAMES[key]+(n-h.inventory[key])).join(' ');
    c.need=missing[0]?.[0];
    const detail=short?'缺 '+short+' · 寻找':c.detail||homeRules.materialText(c.cost);
    siteBar.hidden=false;siteBar.dataset.site=id;
    siteBar.firstElementChild.hidden=siteBar.lastElementChild.hidden=choiceCount<2;
    siteAct.disabled=!(c.start||c.action||c.walk||c.enter);
    siteAct.toggleAttribute('data-missing',!!short);
    if(siteAct.firstElementChild.textContent!==c.label)siteAct.firstElementChild.textContent=c.label;
    if(siteAct.lastElementChild.textContent!==detail)siteAct.lastElementChild.textContent=detail;
  }
  function useSite(){
    const c=siteChoice,p=scene.homestead;
    if(siteBar.hidden||!c||siteId!==nearbySite(p)||combat)return;
    if(c.walk)return walkToSite(c.walk);
    if(c.enter&&getHomestead().houseStage===3)return mode('cabin');
    if(c.start)return startGuardian();
    if(c.need){
      if(c.need==='crystal')return walkToSite('shrine');
      if(c.need==='wheat'&&facilityPlot(getHomestead(),'farm'))return walkToSite(facilityPlot(getHomestead(),'farm'));
      const h=getHomestead(),nodes=Object.entries(homeRules.RESOURCE_NODES).filter(([id,n])=>
        n.kind===c.need&&(h.nodes[id]?.respawnAt||0)<=Date.now());
      const distance=n=>Math.hypot(n.x-p.x,n.z-p.z);
      nodes.sort((a,b)=>distance(a[1])-distance(b[1]));
      if(nodes.length)visitResource(nodes[0][0]);
      else hint.textContent=({wheat:'先建农田种灯麦',moonShard:'去外海远征挑战雾礁兽',sharkTooth:'出海挑战裂鳍鲨'})[c.need]||'资源正在再生，稍后再来';
      return;
    }
    if(c.action&&applyHome(c.action,c.args||[],c.label+'完成')){
      siteIndex=0;siteBar.hidden=true;siteChoice=null;
    }
  }
  let gatherTarget=null;
  function openHome(open) {
    homePanel.hidden=!open;
    homeToggle.setAttribute('aria-expanded',String(open));
    if(open){
      atlasOpen(false);skyOpen(false);
      renderHome();
    }
  }
  function updateGather(){
    const h=getHomestead(),p=scene.homestead,now=Date.now();
    const nodes=homeRules.RESOURCE_NODES;
    if(gatherTarget && !p.target)gatherTarget=null;
    let nearest=null,range=1.8;
    for(const [id,n] of Object.entries(nodes)){
      if((h.nodes[id]?.respawnAt||0)>now)continue;
      const distance=Math.hypot(p.x-n.x,p.z-n.z);
      if(distance<=range){nearest=id;range=distance;}
      if(id===gatherTarget && distance<=1.8){
        gatherTarget=null;p.target=null;gather(id);return;
      }
    }
    quick.hidden=!nearest;
    if(nearest && quick.value!==nearest){
      quick.value=nearest;
      quick.textContent='采集'+homeRules.ITEM_NAMES[nodes[nearest].kind];
    }
  }
  function gather(id){
    const kind=homeRules.RESOURCE_NODES[id].kind,before=getHomestead().inventory[kind];
    const p=scene.homestead;
    if(applyHome('gatherNode',[id,Date.now(),{x:p.x,z:p.z}],'采集完成')){
      hint.textContent=homeRules.ITEM_NAMES[kind]+' +'+(getHomestead().inventory[kind]-before);
      quick.hidden=true;
    }
  }
  function visitResource(id){
    walkingToSite=false;
    const n=homeRules.RESOURCE_NODES[id];
    openHome(false);
    if(approach(n.x,n.z)){scene.homestead.target=null;gatherTarget=null;gather(id);}
    else {gatherTarget=id;hint.textContent='前往'+n.name+' · 到达后自动采集';}
  }
  const homeSummary=homePanel.querySelector('[data-home-summary]'),expeditionPad=voyage.querySelector('[data-expedition-pad]');
  const salvageButton=expeditionPad.querySelector('[data-salvage]'),retryButton=expeditionPad.querySelector('[data-expedition-retry]');
  let observed='',showUntil=0;
  function skyOpen(open){
    skyPanel.hidden=!open;skyToggle.setAttribute('aria-expanded',String(open));
    shell.querySelector('.harbor-tools').hidden=open;
    if(open)skyPanel.scrollTop=0;
  }
  const facilityPlot=(h,id)=>Object.entries(h.facilities).find(([,f])=>f.facilityId===id)?.[0];
  const affordable=(h,cost)=>Object.entries(cost||{}).every(([id,n])=>h.inventory[id]>=n);
  function approach(x,z,range=1.8){
    if(!scene)return false;
    const p=scene.homestead;
    if(Math.hypot(p.x-x,p.z-z)<=range)return true;
    p.target=[x,z];hint.textContent='正在前往 · 手动移动可中断';return false;
  }
  function applyHome(name,args,success){
    const next=homeAction(name,...args);
    if(next){homeDirty=true;hint.textContent=success;renderHome();}
    else hint.textContent='现在无法完成：检查材料、距离、冷却和设施条件。';
    return next;
  }
  function renderHome(){
    if(!homeRules||activity!=='homestead')return;
    const scroll=homePages.scrollTop;
    const h=getHomestead(),r=homeRules,now=Date.now(),cost=r.materialText;
    homeSummary.innerHTML=`<b>家园 ${h.houseStage}/3 级</b><div>${r.ITEM_NAMES?Object.keys(r.ITEM_NAMES).map(id=>`<span>${r.ITEM_NAMES[id]} <b>${h.inventory[id]}</b></span>`).join(''):''}</div>`;
    for(const b of homePanel.querySelectorAll('[data-home-tab]'))b.setAttribute('aria-pressed',String(b.dataset.homeTab===homeTab));
    if(homeTab==='inventory'){
      homeContent.innerHTML=`<p>空手可采集；斧头、镐子会提高产量。资源 20 秒后再生。</p><ul class="home-nodes">${Object.entries(r.RESOURCE_NODES).map(([id,n])=>{
        const left=Math.max(0,Math.ceil(((h.nodes[id]?.respawnAt||0)-now)/1000));
        return `<li><span>${n.name}<small>${r.ITEM_NAMES[n.kind]} · ${left?'恢复中 '+left+' 秒':'可采集'}</small></span><button data-gather="${id}" ${left?'disabled':''}>${scene&&Math.hypot(scene.homestead.x-n.x,scene.homestead.z-n.z)<=1.8?'采集':'前往'}</button></li>`;
      }).join('')}</ul><div class="home-tools">${Object.entries(r.TOOL_NAMES).map(([id,name])=>`<span>${name} ${h.tools[id]} 级</span>`).join('')}</div>`;
    }else if(homeTab==='build'){
      const houseCost=r.HOUSE_COSTS[h.houseStage+1];
      homeContent.innerHTML=`<section><b>我的房屋 · ${['空地','地基木架','主体屋顶','亮灯完工'][h.houseStage]}</b>${houseCost?`<p>${cost(houseCost)}</p><button data-build-house ${affordable(h,houseCost)?'':'disabled'}>建造第 ${h.houseStage+1} 阶段</button>`:'<p>新家已经亮灯，仍可制作三级工具和完成轮换订单。</p>'}</section>
        <section><b>选择设施基座</b><div class="home-plots">${r.PLOT_IDS.map(id=>`<button data-plot="${id}" aria-pressed="${selectedPlot===id}">${id.slice(-1).toUpperCase()} · ${h.facilities[id]?r.FACILITIES[h.facilities[id].facilityId].name:'空地'}</button>`).join('')}</div>
        ${Object.entries(r.FACILITIES).map(([id,f])=>`<button data-facility="${id}" ${h.facilities[selectedPlot]||facilityPlot(h,id)||h.houseStage<r.FACILITY_STAGE[id]||!affordable(h,f.cost)?'disabled':''}>在 ${selectedPlot.slice(-1).toUpperCase()} 放置${f.name} · ${cost(f.cost)}</button>`).join('')}</section>`;
    }else if(homeTab==='craft'){
      const workbench=facilityPlot(h,'workbench');
      homeContent.innerHTML=workbench?Object.entries(r.TOOL_NAMES).map(([id,name])=>{
        const level=h.tools[id],recipe=r.TOOL_RECIPES[id][level+1];
        return `<section><b>${name} · ${level}/3 级</b>${recipe?`<p>${cost(recipe)}</p><button data-tool="${id}" ${affordable(h,recipe)?'':'disabled'}>制作升级</button>`:'<p>已升到最高级。</p>'}</section>`;
      }).join(''):'<p>先在房屋设施中放置工作台，再靠近工作台制作。</p>';
    }else if(homeTab==='farm'){
      const farm=facilityPlot(h,'farm'),coop=facilityPlot(h,'coop');
      homeContent.innerHTML=`<section><b>两块土畦</b>${farm?r.SOIL_IDS.map(id=>{
        const crop=h.crops[id];if(!crop)return `<p>${id==='soil-a'?'甲':'乙'}畦 <button data-plant="${id}:turnip">种星萝卜</button><button data-plant="${id}:wheat">种灯麦</button></p>`;
        const left=Math.max(0,Math.ceil((crop.plantedAt+r.CROPS[crop.cropId].duration-now)/1000));
        return `<p>${r.CROPS[crop.cropId].name} · ${left?'成长中 '+left+' 秒':'已经成熟'} <button data-harvest="${id}" ${left?'disabled':''}>收获</button></p>`;
      }).join(''):'<p>放置农田后解锁，离线也会继续生长。</p>'}</section>
        <section><b>两只母鸡</b>${coop?r.ANIMAL_IDS.map((id,i)=>{const hen=h.animals[id],left=hen?Math.max(0,Math.ceil((hen.readyAt-now)/1000)):0;return `<p>母鸡 ${i+1} · ${hen?(left?'喂养中 '+left+' 秒':'可以收蛋'):'尚未喂食'} <button ${hen?`data-egg="${id}" ${left?'disabled':''}`:`data-feed="${id}" ${h.inventory.wheat?'':'disabled'}`}>${hen?'收蛋':'喂 1 灯麦'}</button></p>`;}).join(''):'<p>房屋二阶段后放置鸡舍，喂灯麦可以收蛋。</p>'}</section>`;
    }else{
      const board=r.commissionBoard({homestead:h}),rotation=r.rotationOrder({homestead:h});
      homeContent.innerHTML=board.map(c=>`<section><b>${c.npc} · ${c.name}</b><p>交付 ${cost(c.cost)} → ${cost(c.reward)} + ${c.stamps} 邮票</p><button data-commission="${c.id}" ${c.completed||!c.available||!affordable(h,c.cost)?'disabled':''}>${c.completed?'已完成':c.available?'交付委托':'房屋 '+c.stage+' 阶段解锁'}</button></section>`).join('')+
        (board.every(c=>c.completed)?`<section><b>轮换订单</b>${rotation?`<p>${rotation.name} · ${cost(rotation.cost)} → ${cost(rotation.reward)} + ${rotation.stamps} 邮票</p><button data-commission="${rotation.id}" ${affordable(h,rotation.cost)&&now<=rotation.expiresAt?'':'disabled'}>交付订单</button>`:'<button data-accept-order>向阿禾接取轮换订单</button>'}</section>`:'');
    }
    homePages.scrollTop=scroll;
    homeDirty=false;
  }
  function refreshHome(now){
    const h=getHomestead(),r=homeRules;
    if(homeTab==='inventory'){
      for(const button of homeContent.querySelectorAll('[data-gather]')){
        const id=button.dataset.gather,n=r.RESOURCE_NODES[id],left=Math.max(0,Math.ceil(((h.nodes[id]?.respawnAt||0)-now)/1000));
        button.disabled=left>0;
        button.textContent=scene&&Math.hypot(scene.homestead.x-n.x,scene.homestead.z-n.z)<=1.8?'采集':'前往';
        button.closest('li').querySelector('small').textContent=`${r.ITEM_NAMES[n.kind]} · ${left?'恢复中 '+left+' 秒':'可采集'}`;
      }
    }else if(homeTab==='farm'){
      for(const button of homeContent.querySelectorAll('[data-harvest]')){
        const crop=h.crops[button.dataset.harvest];if(!crop)continue;
        const left=Math.max(0,Math.ceil((crop.plantedAt+r.CROPS[crop.cropId].duration-now)/1000));
        button.disabled=left>0;button.parentElement.firstChild.textContent=`${r.CROPS[crop.cropId].name} · ${left?'成长中 '+left+' 秒':'已经成熟'} `;
      }
      for(const button of homeContent.querySelectorAll('[data-egg]')){
        const hen=h.animals[button.dataset.egg];if(!hen)continue;
        const left=Math.max(0,Math.ceil((hen.readyAt-now)/1000));
        button.disabled=left>0;button.parentElement.firstChild.textContent=`母鸡 ${r.ANIMAL_IDS.indexOf(button.dataset.egg)+1} · ${left?'喂养中 '+left+' 秒':'可以收蛋'} `;
      }
    }else if(homeTab==='orders'){
      const rotation=r.rotationOrder({homestead:h});
      if(rotation){const button=homeContent.querySelector(`[data-commission="${rotation.id}"]`);if(button)button.disabled=now>rotation.expiresAt||!affordable(h,rotation.cost);}
    }
  }
  function homeControl(button){
    if(!homeRules||activity!=='homestead')return false;
    if(button===homeToggle || button.hasAttribute('data-home-close')){
      openHome(homePanel.hidden);return true;
    }
    if(button===quick){visitResource(quick.value);return true;}
    if(button===guide){walkToSite(guide.value);return true;}
    if(button===siteAct){useSite();return true;}
    if(button.dataset.siteShift&&choiceCount){
      siteIndex=(siteIndex+choiceCount+Number(button.dataset.siteShift))%choiceCount;
      updateSite();return true;
    }
    if(button.dataset.homeTab){homeTab=button.dataset.homeTab;homePages.scrollTop=0;renderHome();return true;}
    const h=getHomestead(),r=homeRules,now=Date.now();
    if(button.dataset.gather){
      visitResource(button.dataset.gather);return true;
    }
    if(button.hasAttribute('data-build-house')){
      if(!approach(houseDoor.x,houseDoor.z,.7))return true;
      applyHome('buildHouse',[],'房屋建设推进了一个阶段！');return true;
    }
    if(button.dataset.plot){selectedPlot=button.dataset.plot;renderHome();return true;}
    if(button.dataset.facility){
      const id=button.dataset.facility,p=homesteadPlots[selectedPlot];if(!approach(p.x,p.z))return true;
      applyHome('placeFacility',[selectedPlot,id],`${r.FACILITIES[id].name}放置完成。`);return true;
    }
    if(button.dataset.tool){
      const plot=facilityPlot(h,'workbench'),p=homesteadPlots[plot];if(!p||!approach(p.x,p.z,2.1))return true;
      applyHome('craftTool',[button.dataset.tool],`${r.TOOL_NAMES[button.dataset.tool]}升级完成。`);return true;
    }
    if(button.dataset.plant||button.dataset.harvest){
      const plot=facilityPlot(h,'farm'),p=homesteadPlots[plot];if(!p||!approach(p.x,p.z,2.1))return true;
      if(button.dataset.plant){const [soil,crop]=button.dataset.plant.split(':');applyHome('plantCrop',[soil,crop,now],'种子已播下，离线也会成长。');}
      else applyHome('harvestCrop',[button.dataset.harvest,now],'收获完成，作物已放入背包。');return true;
    }
    if(button.dataset.feed||button.dataset.egg){
      const plot=facilityPlot(h,'coop'),p=homesteadPlots[plot];if(!p||!approach(p.x,p.z,2.1))return true;
      if(button.dataset.feed)applyHome('feedHen',[button.dataset.feed,now],'母鸡吃饱了，过一会儿来收蛋。');
      else applyHome('collectEgg',[button.dataset.egg,now],'收到 1 枚鸡蛋。');return true;
    }
    if(button.hasAttribute('data-accept-order')){
      if(!approach(homesteadNpc.first.x,homesteadNpc.first.z,2.1))return true;
      applyHome('acceptRotation',[now],'已接取限时轮换订单。');return true;
    }
    if(button.dataset.commission){
      const id=button.dataset.commission,npc=id==='clear-channel'?homesteadNpc.second:homesteadNpc.first;
      if(!approach(npc.x,npc.z,2.1))return true;
      applyHome('completeCommission',[id,now],'委托完成，奖励已经入账！');return true;
    }
    return false;
  }
  const marker=root.querySelector('.sea-target');
  const wheel=root.querySelector('.battle-wheel');
  const skills=Object.fromEntries([...wheel.querySelectorAll('button')].map(b=>[b.dataset.combat,b]));
  let casting=null,skillQueued=null,firing=null;
  function resetCast(){
    if(combat)combat.aim=null;
    casting=skillQueued=firing=null;
    attackQueued=dodgeQueued=false;
    delete wheel.dataset.aim;
  }
  function battleControls(show){
    resetCast();
    wheel.hidden=!show;
    root.toggleAttribute('data-battle',show);
    if(show)paintBattle();
    else {
      for(const b of Object.values(skills))b.lastElementChild.textContent='';
      wheel.removeAttribute('data-zone');delete wheel.dataset.airborne;
    }
  }
  function queueSkill(skill,aim){
    if(!combat||combat.result||wheel.hidden)return;
    if(skill==='attack')attackQueued=true;
    else if(skill==='dodge')dodgeQueued=true;
    else skillQueued={skill,aim};
  }
  function paintBattle(){
    const text=combat.charged?'反击':'普攻';
    const label=skills.attack.querySelector('span');
    if(label.textContent!==text)label.textContent=text;
    skills.attack.toggleAttribute('data-charged',combat.charged);
    for(const [id,b] of Object.entries(skills)){
      const left=combat[id+'Cooldown'];
      b.disabled=(left>0&&!(id==='attack'&&firing!==null))||(id==='dodge'&&!engaged);
      const value=left>0?left.toFixed(1):'';
      if(b.lastElementChild.textContent!==value)b.lastElementChild.textContent=value;
    }
    wheel.dataset.airborne=combat.shots.length;
    wheel.toggleAttribute('data-zone',!!combat.zone);
  }
  let loot=null,engaged=false,readyAt=0;
  const sailing=()=>activity==='sail'||activity==='expedition';
  const boarding=root.querySelector('[data-boarding]');
  function canBoard(){
    if(!scene||!homePanel.hidden||!routes.hidden||!skyPanel.hidden)return false;
    if(sailing())return nearDock(scene.sailing(),true);
    return activity==='homestead'&&!combat&&nearDock(scene.homestead);
  }
  function clearEncounter(){
    battleControls(false);
    combat=combatKind=loot=null;
    engaged=attackQueued=dodgeQueued=salvageHolding=expeditionSettled=false;
    salvageProgress=readyAt=0;
    marker.hidden=expeditionPad.hidden=retryButton.hidden=true;
    scene?.expeditionState(null,null);
  }
  function prepareExpedition(){
    clearEncounter();
    if(!scene||!homeRules)return;
    const h=getHomestead(),ship=scene.sailing();
    combatKind=homeRules.nextEncounter(h);
    const salvage=combatKind==='salvage';
    loot=homeRules.encounterPoint(ship,scene.openWater,salvage?3.8:5);
    if(!loot){
      combatKind=null;readyAt=Date.now()+1000;
      hint.textContent='驶离岸边，寻找开阔水面';return;
    }
    if(!salvage){
      combat=homeRules.createCombat(combatKind,h.tools.harpoon,ship);
      combat.enemyX=loot.x;combat.enemyZ=loot.z;
    }
    expeditionLast=performance.now();
    salvageButton.hidden=!salvage;
    battleControls(!salvage);
    expeditionPad.hidden=!salvage;
    scene.expeditionState(combatKind,combat,false,loot);
    if(activity==='expedition'||salvage)engage();
    else hint.textContent='长按普攻连发 · 拖动技能瞄准';
  }
  function engage(){
    if(engaged)return;
    const active=getHomestead().expedition.active || homeAction('beginExpedition',Date.now())?.homestead.expedition.active;
    if(!active)return;
    combatRun=active.runId;
    engaged=true;
    hint.textContent=combat?.toolLevel?'红圈蓄力时闪避':'船载攻击 · 红圈亮起时闪避';
  }
  function finishExpedition(){
    if(expeditionSettled)return;
    const next=homeAction('settleExpedition',combatRun,Date.now());
    if(!next){hint.textContent='结算未成功，请重试同一事件。';return;}
    expeditionSettled=true;salvageHolding=false;homeDirty=true;
    battleControls(false);
    expeditionPad.hidden=marker.hidden=true;
    const reward=homeRules.EXPEDITIONS[combatKind];
    title.textContent='远征完成 · '+reward.name;hint.textContent=`获得 ${homeRules.materialText(reward.reward)}，+${reward.stamps} 邮票。`;
    scene.expeditionState(combatKind,combat,true);
    readyAt=Date.now()+3000;
  }
  function startGuardian(){
    const h=getHomestead();
    if(h.shrineReadyAt>Date.now()||nearbySite(scene.homestead)!=='shrine')return;
    clearEncounter();
    combatKind='guardian';
    combat=homeRules.createCombat(combatKind,Math.max(h.tools.pick,h.tools.axe));
    battleControls(true);
    salvageButton.hidden=true;
    engaged=true;expeditionLast=performance.now();
    scene.expeditionState(combatKind,combat);
    hint.textContent='长按普攻连发 · 拖动技能瞄准';
  }
  function updateGuardian(now){
    const p=scene.homestead;
    if(Math.hypot(p.x-shrine.x,p.z-shrine.z)>5){
      clearEncounter();title.textContent='我的岛屿';hint.textContent='已离开星阙，可随时回来挑战';return;
    }
    fightStep(p,Math.max(0,(now-expeditionLast)/1000));
    expeditionLast=now;
    if(!combat.result)return;
    const win=combat.result==='victory';
    const reward=win&&homeAction('settleShrine',combat,Date.now());
    title.textContent='我的岛屿';
    hint.textContent=reward?'守卫已平息 · 晶石 +1 · 邮票 +30':'挑战结束 · 可以再次挑战';
    clearEncounter();
  }
  function updateExpedition(now){
    if(!scene||!homeRules)return;
    const ship=scene.sailing(),time=Date.now();
    voyage.dataset.position=ship.x.toFixed(1)+' / '+ship.z.toFixed(1);
    // Discovery also marks salvage as engaged. A safe harbor cancels runtime
    // effects only: keep the unresolved run in the save, with no payout.
    if(nearDock(ship,true)){
      if(combatKind)clearEncounter();
      title.textContent='家园栈桥';
      hint.textContent='向外海航行，或在这里下船';
      return;
    }
    if(!combatKind||expeditionSettled){
      if(time<readyAt)return;
      const remaining=Math.ceil((getHomestead().expedition.cooldownUntil-time)/1000);
      if(remaining>0){
        title.textContent='自由航行 · '+remaining+' 秒后发现新目标';
        hint.textContent=ship.blocked?'前方受阻，请转向或倒船':voyage.dataset.position;
        return;
      }
      prepareExpedition();
      if(!combatKind)return;
    }
    const dt=Math.min(.05,Math.max(0,(now-expeditionLast)/1000));expeditionLast=now;
    if(combat?.result){
      if(combat.result==='defeat'&&Math.hypot(ship.x-combat.enemyX,ship.z-combat.enemyZ)>13)clearEncounter();
      return;
    }
    const x=combat?.enemyX??loot.x,z=combat?.enemyZ??loot.z;
    const distance=Math.hypot(ship.x-x,ship.z-z);
    if(distance>13){
      clearEncounter();readyAt=time+3000;
      title.textContent='自由航行';hint.textContent='已驶离目标，继续探索';return;
    }
    if(!combat){
      const near=distance<4.2;
      salvageProgress=near&&salvageHolding?Math.min(1.6,salvageProgress+dt):Math.max(0,salvageProgress-dt*2);
      title.textContent=`漂浮物资 · 打捞 ${Math.round(salvageProgress/1.6*100)}%`;
      hint.textContent=near?'按住打捞，松开或驶离会中断。':'靠近发光木箱 · '+distance.toFixed(1)+' 米';
      if(salvageProgress>=1.6)finishExpedition();
      return;
    }
    if(!engaged&&(attackQueued||skillQueued))engage();
    fightStep(ship,dt);
    if(combat.result==='victory')finishExpedition();
    if(combat.result==='defeat'){
      battleControls(false);
      marker.hidden=true;expeditionPad.hidden=retryButton.hidden=false;
      hint.textContent='船体受损，材料已保留。可重新挑战。';
    }
  }
  function fightStep(ship,dt){
    const land=combatKind==='guardian';
    if(casting&&!casting.cancel)combat.aim={skill:casting.skill,...homeRules.spellTarget(combat,casting.skill,ship.x,ship.z,casting.aim)};
    const events=engaged?homeRules.stepCombat(combat,dt,{
      playerX:ship.x,playerZ:ship.z,attack:attackQueued||firing!==null,dodge:dodgeQueued,
      shotAim:mouseLocked()?scene.crosshair():null,...skillQueued,
    }):[];
    skillQueued=null;
    attackQueued=dodgeQueued=false;
    for(const cue of ['launch','wave','star','hostile'])if(events.includes(cue))sound(cue);
    if(events.includes('hit')){
      sound('impact');
      const [x,y]=coord(combat.enemyX,land?1.72:1,combat.enemyZ);
      const damage=document.createElement('b');
      damage.className='battle-damage';
      damage.textContent='−'+combat.lastDamage;
      damage.style.left=Math.max(26,Math.min(root.clientWidth-26,x+34))+'px';
      damage.style.top=Math.max(44,y)+'px';
      root.append(damage);
      const frames=motion.matches?[{opacity:1},{opacity:0}]:[
        {transform:'translateY(8px) scale(.75)'},{transform:'translateY(-6px) scale(1.3)',offset:.22},
        {transform:'translateY(-36px)',opacity:0},
      ];
      damage.animate(frames,{duration:650}).finished.finally(()=>damage.remove());
    }
    if(events.includes('dodge'))sound('flip');
    if(events.includes('warning'))hint.textContent=combat.lock?'快离开红色轨迹！':'红圈收尾时闪避！';
    if(events.includes('hurt')){sound('obsidian');hint.textContent='受损 −1 · 闪避成功可反击';}
    if(events.includes('evaded'))hint.textContent='避开了！下一击伤害 +2';
    if(events.includes('miss'))hint.textContent='未命中 · 靠近或调整方向';
    if(events.includes('hit')&&combat.phase!=='windup')hint.textContent='命中！ −'+combat.lastDamage;
    if(ship.blocked)hint.textContent='前方受阻，请转向或倒船';
    const name=land?'星阙守卫':homeRules.EXPEDITIONS[combatKind].name;
    const distance=Math.hypot(ship.x-combat.enemyX,ship.z-combat.enemyZ);
    title.textContent=engaged?`${name} ${combat.enemyHp}/${combat.maxEnemyHp} · ${land?'体力':'船'} ${combat.playerHp}/4`:`发现${name} · ${distance.toFixed(1)} 米`;
    paintBattle();
  }
  function positionTarget(){
    if(!combatKind||expeditionSettled||combat?.result)return;
    const land=combatKind==='guardian';
    const [x,y]=coord(combat?.enemyX??loot.x,land?2.65:combat?.kind==='reef'?1.8:1.15,combat?.enemyZ??loot.z);
    const top=voyage.querySelector('.voyage-info').getBoundingClientRect().bottom-root.getBoundingClientRect().top;
    marker.hidden=false;
    marker.style.left=Math.min(root.clientWidth-46,Math.max(46,x))+'px';
    marker.style.top=Math.min(root.clientHeight-65,Math.max(top+marker.offsetHeight+4,y-12))+'px';
    marker.toggleAttribute('data-warning',combat?.phase==='windup');
    marker.style.setProperty('--hp',combat?combat.enemyHp/combat.maxEnemyHp:salvageProgress/1.6);
    const label=marker.querySelector('span');
    const text=combat?.phase==='windup'?'闪避！':land?'星阙守卫':homeRules.EXPEDITIONS[combatKind].name;
    if(label.textContent!==text)label.textContent=text;
  }
  function reefStatus(){
    const s=scene.swim;
    const missing=relics.map(({x,z,name},i)=>({i,name,d:Math.hypot(x-s.x,z-s.z)}))
      .filter(r=>!(s.mask&(1<<r.i))).sort((a,b)=>a.d-b.d);
    const nearest=missing[0];
    voyage.dataset.position=s.x.toFixed(1)+' / '+s.z.toFixed(1);
    const depth=s.diving?'reef':'surface';
    depthPad.hidden=false;
    const reading=(s.diving?Math.max(.1,s.depth):0).toFixed(1)+' m';
    if(meter.textContent!==reading)meter.textContent=reading;
    if(voyage.dataset.depth!==depth)voyage.dataset.depth=depth;
    const count=reefFish.filter(id=>s.seen[id]).length;
    const area=s.z>29?'深海遗迹':s.z>16?'沉船湾':'珊瑚湾';
    if(s.z>16 && s.diving && crossGate(s)){
      observed='穿过光环！+30 邮票';showUntil=elapsed+2.6;
    }
    const tip=!s.diving?area+' · 游泳':elapsed<showUntil?observed:
      '点鱼观察 '+count+'/'+reefFish.length+(count===reefFish.length?' · 已集齐':' · 集齐奖 100 邮票');
    if(title.textContent!==tip)title.textContent=tip;
    const msg=!s.diving?'按住下潜，松开悬停 · 拖动画面环顾':s.z>16?
      area+' · '+(s.gates&(s.z>29?2:1)?'光环已点亮':'穿过光环 +30 邮票'):nearest?
      '遗珍 '+(3-missing.length)+'/3 · '+nearest.name+' '+nearest.d.toFixed(1)+' m':
      s.lit?'潮汐之心已点亮 · 自由探索':'遗珍 3/3 · 回城点亮潮汐之心';
    if(hint.textContent!==msg)hint.textContent=msg;
    const diveLabel=s.cruise?'停止升降':s.diving?'自动上浮':'自动下潜';
    if(dive.textContent!==diveLabel)dive.textContent=diveLabel;
    pickup.hidden=!s.diving || s.lit;
    const action=!nearest?'回城交付':nearRelic(relics[nearest.i],s)?'拾取'+nearest.name:'游向'+nearest.name;
    if(pickup.textContent!==action)pickup.textContent=action;
    return nearest;
  }
  const pointers=new Map();

  const coord = (x,y,z) => scene ? scene.project(x,y,z) : [
    root.clientWidth*(.5+x*.059),root.clientHeight*(.55+z*.058-y*.018),
  ];
  function locate() {
    if(closed) return;
    scene?.resize();
    draw(performance.now());
    positionLabels();
  }
  function positionLabels() {
    for(let i=0;i<stops.length;i++) {
      const s=stops[i], [x,y]=coord(s.x,s.y,s.z);
      pins[i].style.left=Math.max(46,Math.min(root.clientWidth-46,x))+'px';
      pins[i].style.top=Math.max(60,Math.min(root.clientHeight-70,y))+'px';
      pins[i].hidden=Boolean(scene && (['fish','homestead','expedition'].includes(activity) || x<18 || x>root.clientWidth-18 || y<126 || y>root.clientHeight-25));
    }
    for(let i=0;i<sights.length;i++) {
      const s=sights[i], [x,y]=coord(s.x,s.y,s.z);
      landmarks[i].hidden=!scene || ['fish','homestead','expedition'].includes(activity) || x<22 || x>root.clientWidth-22 || y<125 || y>root.clientHeight-112;
      landmarks[i].style.left=x+'px';
      landmarks[i].style.top=y+'px';
      landmarks[i].toggleAttribute('data-found', discovered.has(s.key));
    }
    placeReceipt();
    const [x,y]=coord(initial[0],.55,initial[1]+.47);
    start.style.left=x+'px'; start.style.top=y+'px';
  }
  function placeReceipt() {
    if(!receiptPin || receipt.hidden) return;
    const x=parseFloat(receiptPin.style.left), y=parseFloat(receiptPin.style.top);
    const half=receipt.offsetWidth/2+7;
    receipt.style.left=Math.max(half,Math.min(root.clientWidth-half,x))+'px';
    receipt.style.top=Math.max(129,Math.min(root.clientHeight-receipt.offsetHeight-80,y+17))+'px';
  }
  function clearReceipt(){
    clearTimeout(receiptTimer);
    receipt.hidden=true;receiptPin=null;
    delete root.dataset.arrival;
    pins.forEach(pin=>pin.classList.remove('selected'));
    note.textContent=defaultNote;note.classList.remove('job-arrived');
  }
  function showReceipt(route, kind, title, detail) {
    clearTimeout(receiptTimer);
    if(kind!=='traveling')receiptTimer=setTimeout(clearReceipt,2000);
    receiptPin=pins.find(pin=>pin.dataset.destination===route);
    receipt.hidden=!receiptPin;
    if(!receiptPin) return receipt;
    receipt.dataset.kind=kind;
    receipt.querySelector('strong').textContent=title;
    receipt.querySelector('span').textContent=detail;
    placeReceipt();
    return receipt;
  }
  function settle(success) {
    if(!flight) return;
    const trip=flight;
    flight=null;
    if(success) {
      current=trip.points.at(-1);
      root.dataset.arrival=trip.correct?'delivered':'missed';
    } else {
      current=initial; heading=Math.PI;
      delete root.dataset.arrival;
      pins.forEach(pin=>pin.classList.remove('selected'));
    }
    root.removeAttribute('aria-busy');
    atlas.disabled=false;
    pins.forEach(pin=>{pin.disabled=false;});
    trip.resolve(success);
    if(!document.hidden) queueMicrotask(upgrade);
  }
  function draw(now) {
    if(closed) return;
    const time=motion.matches && voyage.hidden ? elapsed : Math.min((now-from)/1000, elapsed+.1);
    elapsed=time;
    if(flight) {
      const progress=motion.matches?1:Math.min(1,(now-flight.start)/flight.duration);
      const [x,z,direction]=harborPoint(flight.points,ease(progress));
      current=[x,z]; heading=direction;
      if(progress===1) settle(true);
    }
    if(scene && (activity==='swim'||activity==='court'))Object.assign(scene.swim,getReef());
    if(scene&&getHomestead)scene.syncHomestead(getHomestead());
    if(sailing())updateExpedition(now);
    if(activity==='homestead' && scene && homeRules){
      if(combat)updateGuardian(now);
      if(combat)quick.hidden=true;
      else updateGather();
      updateSite();
      if(homeDirty){renderHome();homePaint=now;}
      else if(!homePanel.hidden && now-homePaint>=250){refreshHome(Date.now());homePaint=now;}
    }
    if(scene?.render(time,current,Boolean(flight),heading,motion.matches) || !scene) positionLabels();
    if(scene&&activity==='homestead'){
      const {x,z}=scene.homestead;
      voyage.dataset.position=x.toFixed(2)+' / '+z.toFixed(2);
    }
    boarding.hidden=!canBoard();
    if(scene && phase!==scene.seaState) { phase=scene.seaState;tideText.textContent=phase; }
    if(scene && activity==='swim')reefStatus();
    if(activity==='court' && station>=0) use.disabled=!scene?.atStation(station);
    if(scene && (sailing()||combat))positionTarget();
    const [x,y]=coord(current[0],.94,current[1]);
    traveler.style.left=x+'px'; traveler.style.top=y+'px';
  }
  function tick(now) {
    frame=0;
    // Keep the courier responsive while capping the ambient sea to ~30 FPS.
    if(flight || now-lastFrame>=1000/30-1) {
      if(scene&&!voyage.hidden)pollPad(Math.min(.1,(now-lastFrame)/1000));
      draw(now); lastFrame=now;
    }
    schedule();
  }
  function schedule() {
    if(!frame && !closed && !document.hidden && (!motion.matches || !voyage.hidden) && (flight || (scene && onScreen))) frame=requestAnimationFrame(tick);
  }
  function visibility() {
    cancelAnimationFrame(frame); frame=0;
    if(document.hidden) { clearReceipt();settle(false); if(cast) resetFish('这一竿已收起。'); return; }
    from=performance.now()-elapsed*1000;
    upgrade(); locate(); schedule();
  }
  function lose() {
    scene?.canvas.removeEventListener('webglcontextlost',lose);
    scene?.dispose();scene=null;root.dataset.map='chart';
    swimButton.hidden=true;
    if(activity==='fish') resetFish('3D 不可用，已收竿。');
    mode('roam');
    locate();
  }
  function setCamera(mode, route) {
    if(!scene) return;
    root.dataset.camera=mode;
    root.dataset.drag=mode==='offshore'?'pan':'orbit';
    discovery.hidden=true;
    scene.view(mode, route);
    if(mode==='home') atlas.value='';
    if(motion.matches) draw(performance.now()); else schedule();
  }
  const roomBar=root.querySelector('.room-tools'),roomOptions=roomBar.querySelector('[data-room-options]');
  let slot=-1;
  function selectSlot(index){
    slot=index;
    roomOptions.hidden=slot<0;
    root.toggleAttribute('data-decorating',slot>=0);
    roomBar.querySelector('[data-room=edit]').textContent=slot<0?'布置':'完成';
    scene?.editRoom(slot);
    if(slot<0)return;
    const item=getHomestead().room[slot];
    roomOptions.querySelector('output').textContent=(slot+1)+' · '+(item?FURNITURE[item.id]:'空位')+' ｜ 点格换位';
    for(const b of roomOptions.querySelectorAll('[data-furnish]'))b.setAttribute('aria-pressed',String(b.dataset.furnish===item?.id));
    for(const b of roomOptions.querySelectorAll('[data-room]'))b.disabled=!item;
  }
  function decorate(button){
    const action=button.dataset.room;
    if(action==='exit')return mode('homestead','door');
    if(action==='edit'){
      releaseMouse();stopHelm();
      return selectSlot(slot<0?5:-1);
    }
    if(slot<0)return;
    const prev=getHomestead().room[slot];
    const id=action==='clear'?null:action==='rotate'?prev?.id:button.dataset.furnish;
    const turn=action==='rotate'?(prev.turn+1)%4:0;
    if(homeAction('furnish',slot,id,turn))selectSlot(slot);
  }
  function mode(next,site='swim') {
    if(flight && next!==activity) return;
    if(slot>=0)selectSlot(-1);
    roomBar.hidden=next!=='cabin';
    if(!['court','cabin','sail','swim','homestead','expedition'].includes(next))releaseMouse();
    if(!flight&&next!==activity)clearReceipt();
    if(activity!==next) { person.hidden=true;recipient=null; }
    if(activity==='fish' && next!=='fish') {
      resetFish();fishBook.hidden=true;
      fishPanel.querySelector('[data-fish-book]').setAttribute('aria-expanded','false');
      scene?.fish('idle',elapsed);
    }
    clearEncounter();
    activity=next;
    depthPad.hidden=true;
    atlasOpen(false);
    skyOpen(false);
    stopHelm();
    boarding.hidden=true;boarding.textContent=sailing()?'靠岸下船':'登船出海';
    station=-1;use.hidden=true;
    voyage.hidden=!['court','cabin','sail','swim','homestead','expedition'].includes(next);
    openHome(false);homeToggle.hidden=next!=='homestead';quick.hidden=true;gatherTarget=null;
    siteBar.hidden=guide.hidden=true;siteId=null;walkingToSite=false;
    expeditionPad.hidden=true;
    if(!voyage.hidden){
      title.textContent=next==='swim'?'珊瑚湾 · 浮潜':next==='sail'?'海上邮路 · 自由驾驶':next==='homestead'?'我的岛屿 · 采集与建设':next==='expedition'?'外海远征 · 正在准备':'潮汐堡 · 公会大厅';
      voyage.querySelector('[data-reef-pad]').hidden=next!=='swim';
      voyage.querySelector('[data-court-pad]').hidden=next!=='court';
      voyage.querySelector('[data-sail-pad]').hidden=next==='court'||next==='homestead';
      voyage.querySelector('[data-helm=back]').textContent=next==='swim'||next==='homestead'?'后退':'倒船';
      voyage.querySelector('[data-helm=go]').textContent=next==='homestead'?'前行':'前进';
      for(const [key,label] of [['left','左'],['right','右']]){
        const b=voyage.querySelector('[data-helm='+key+']');
        b.textContent=next==='swim'||next==='homestead'?(key==='left'?'←':'→'):(key==='left'?'↶':'↷');
        b.setAttribute('aria-label',label+(next==='swim'?'游':next==='homestead'?'走':'舵'));
      }
      hint.textContent=next==='court'?'选择地点前往':next==='homestead'?'靠近材料采集 · 沿栈桥登船':'拖动转动视角';
    }
    root.dataset.activity=next;
    letter.hidden=next!=='post';
    fishPanel.hidden=next!=='fish';
    shell.querySelectorAll('.harbor-tools button').forEach(button=>{
      button.setAttribute('aria-expanded',String(button.dataset.harborMode===next));
    });
    if(next==='fish') {
      atlas.value=zone.id;setCamera('fish',zone);
      resetFish();
      renderFishBook();
    } else if(next==='court'){atlas.value=next;changeFloor(0);}
    else if(!voyage.hidden) {
      atlas.value=next==='swim'?site:next;
      setCamera(next,site);
      if(next==='swim' && site!=='swim')scene.swim.cruise=-1;
      if(next==='homestead'){homeDirty=true;renderHome();}
      draw(performance.now());schedule();
    }
    else if(next==='roam' || next==='post') setCamera('home');
    positionLabels();
    if(!voyage.hidden)captureMouse();
  }
  function select(route) {
    if(!scene) { mode('post'); return true; }
    if(flight || activity==='fish') return false;
    clearReceipt();
    const index=stops.findIndex(s=>s.route===route);
    if(index<0) return false;
    const stop=stops[index];
    setCamera('site',index);
    recipient=route;
    person.hidden=false;
    person.querySelector('strong').textContent=stop.resident;
    person.querySelector('p').textContent=stop.voice;
    person.querySelector('[data-handover]').textContent=activity==='post'?'送这封信':'接取邮差委托';
    return false;
  }
  function renderFishBook() {
    const fishCounts=getFish();
    fishPanel.querySelector('.fish-port').textContent=zone.name;
    fishPanel.querySelector('strong small').textContent=`${Object.keys(fishCounts).length}/${fishSpecies.length}`;
    fishBook.innerHTML=fisheries.map(f=>{
      const entries=fishSpecies.filter(s=>s.zone===f.id), count=entries.filter(s=>fishCounts[s.id]).length;
      return `<li><b>${f.name} · ${count}/4</b><br>${entries.map(s=>fishCounts[s.id]?`${s.name} ×${fishCounts[s.id]}`:'未发现').join(' ／ ')}</li>`;
    }).join('');
  }
  function resetFish(message) {
    cancelAnimationFrame(fishFrame);fishFrame=0;cast=null;holding=false;
    fishMeters.hidden=true;fishButton.textContent='抛竿';fishPanel.dataset.phase='ready';
    atlas.disabled=false;
    fishHint.textContent=message || `${zone.name} · ${zone.subtitle}。每尾 60–150 邮票；集齐本地四种再奖 ${SHOAL_BONUS}。浮标下沉时提竿。`;
    scene?.fish('ready',elapsed);
    if(motion.matches) draw(performance.now());
  }
  function updateGauge(element,value) {
    const percent=element===reelBar ? Math.floor(Math.min(1,value)*100) : Math.round(Math.min(1,value)*100);
    const label=String(percent);
    if(element.getAttribute('aria-valuenow')===label) return;
    element.setAttribute('aria-valuenow',label);
    element.style.setProperty('--fill',String(percent/100));
    if(element===reelBar) fishPercent.textContent=label+'%';
  }
  function fishTick(now) {
    if(!cast || document.hidden || activity!=='fish') { fishFrame=0;return; }
    const phase=cast.phase, step=stepFishing(cast,now,Math.min(.067,(now-fishLast)/1000),holding);
    fishLast=now;
    if(step==='landed') {
      updateGauge(reelBar,1);
      const {id,name,stamps}=cast.fish;
      const fresh=!getFish()[id];
      resetFish();
      const reward=caught(id,fishHint);
      fishHint.textContent=reward ? `${fresh?'新发现':'钓到'} · ${name}！+${reward} 邮票${reward>stamps?`（含渔场集齐奖 ${SHOAL_BONUS}）`:''}` : '这一竿未能结算，请再试一次。';
      scene?.fish('result',elapsed,id);renderFishBook();
      if(motion.matches) draw(now);
      return;
    }
    if(step==='missed' || step==='snapped') { resetFish(step==='snapped'?'线绷断了。下次鱼猛拉时，先松手。':'鱼跑了，再抛一竿吧。');return; }
    if(step==='bite' && phase!=='bite') {
      fishPanel.dataset.phase='bite';fishHint.textContent='！浮标下沉，现在提竿！';
      fishButton.textContent='提竿';scene?.fish('bite',elapsed);
    }
    if(step==='reel') {
      updateGauge(tensionBar,cast.tension);
      updateGauge(reelBar,cast.progress);
      const danger=cast.pulling || cast.tension>FISH_TENSION_WARNING;
      fishMeters.dataset.danger=String(danger);
      const hint=danger?'鱼在挣扎！先松手，等张力条变绿。':
        requiresRelease(cast)?'现在可以按住收线。张力变黄就松手。':'按住收线，进度满了就能上鱼。';
      if(hint!==fishHint.textContent) fishHint.textContent=hint;
    }
    if(motion.matches && now-fishPaint>=100) { draw(now);fishPaint=now; }
    fishFrame=requestAnimationFrame(fishTick);
  }
  function fishAction() {
    if(!scene) { fishHint.textContent='这台设备暂时不能开启 3D 垂钓。可以继续使用海图送信。';return; }
    const now=performance.now();
    if(!cast) {
      cast=castLine(now,Math.random,zone.id);atlas.disabled=true;fishLast=now;fishPanel.dataset.phase='wait';
      fishHint.textContent='看着浮标，等鱼咬钩…';fishButton.textContent='收竿';
      scene.fish('wait',elapsed);fishFrame=requestAnimationFrame(fishTick);return;
    }
    if(cast.phase==='reel') return;
    const result=hookFish(cast,now);
    if(result!=='hooked') { resetFish(result==='early'?'收早了，看到叹号再提竿。':'鱼跑了，再抛一竿吧。');return; }
    fishPanel.dataset.phase='reel';fishMeters.hidden=false;fishMeters.dataset.danger='false';
    updateGauge(tensionBar,cast.tension);updateGauge(reelBar,0);
    fishButton.textContent='按住收线';scene.fish('reel',elapsed);
  }
  function control(event) {
    const button=event.target.closest('button');
    if(!button) return;
    if(activity==='cabin'&&roomBar.contains(button)){decorate(button);return;}
    if(button===atlas){atlasOpen(routes.hidden);return;}
    if(button===boarding){
      if(canBoard())mode(sailing()?'homestead':'sail','dock');
      return;
    }
    if(homeControl(button))return;
    if(button.dataset.route){
      if(!scene || flight || cast)return;
      const target=button.dataset.route;
      if(['homestead','expedition'].includes(target)&&!homeRules)return;
      if(['atlas','fort'].includes(target)){mode('roam');setCamera(target);}
      else if(['swim','wreck','ruins'].includes(target))mode('swim',target);
      else if(['sail','court','homestead','expedition'].includes(target))mode(target);
      else {zone=fisheries.find(s=>s.id===target);mode('fish');}
      atlas.value=target;atlas.focus({preventScroll:true});return;
    }
    if(button.closest('.weather-choices')){
      if(button.hasAttribute('data-sea'))scene.setSea(Number(button.dataset.sea));
      else if(button.hasAttribute('data-wind'))scene.setWind(Number(button.dataset.wind));
      else scene.setWeather(Number(button.dataset.weather));
      for(const b of button.parentElement.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===button));
      draw(performance.now());return;
    }
    if(button===skyToggle){skyOpen(skyPanel.hidden);return;}
    if(button.hasAttribute('data-now')){
      scene.setTime(null);draw(performance.now());return;
    }
    if(activity==='swim' && button===dive){
      const s=scene.swim;
      s.cruise=s.cruise?0:s.diving?1:-1;
      draw(performance.now());return;
    }
    if(activity==='swim' && button===pickup){
      const next=reefStatus();
      if(!next){
        mode('court');voyage.querySelector('[data-station="3"]').click();
      }else if(nearRelic(relics[next.i],scene.swim)){
        collect(next.i,scene.swim);draw(performance.now());
      }else{
        const {x,z}=relics[next.i];scene.swim.cruise=-1;scene.swim.target=[x,z];
      }
      return;
    }
    if(activity==='court' && button.hasAttribute('data-floor')){
      changeFloor(Number(button.dataset.floor));return;
    }
    if(activity==='court' && button.hasAttribute('data-station')){
      if((courtStations[button.dataset.station].floor||0)!==floor)return;
      station=Number(button.dataset.station);scene.station(station);hint.textContent=courtStations[station].note;
      use.textContent=station>=4?['取齿轮','装入齿轮','转动星仪'][station-4]:station===0?'兑换邮票':station===3?'点亮潮汐之心':'拓印';use.hidden=false;use.disabled=true;
      draw(performance.now());return;
    }
    if(activity==='court' && button===use && station>=0 && scene.atStation(station)){
      hint.textContent=interact(station);draw(performance.now());return;
    }
    if(button.dataset.combat){
      if(event.detail===0)queueSkill(button.dataset.combat);
      return;
    }
    if(sailing()&&button===retryButton){
      prepareExpedition();if(combat)engage();return;
    }
    if(sailing()&&button===salvageButton)return;
    if(button.hasAttribute('data-fish-action')) {
      // Release of the same hold may synthesize a click after the catch reset the control to “cast”.
      if(reelPress) reelPress=false;
      else fishAction();
    }
    else if(button.hasAttribute('data-fish-book')) {
      fishBook.hidden=!fishBook.hidden;button.setAttribute('aria-expanded',String(!fishBook.hidden));
    } else if(button.hasAttribute('data-harbor-close')) { person.hidden=true;recipient=null; }
    else if(button.dataset.harborMode) mode(activity===button.dataset.harborMode?'roam':button.dataset.harborMode);
    else if(button.dataset.camera==='sun' && scene) {
      dusk=button.getAttribute('aria-pressed')!=='true';
      button.setAttribute('aria-pressed', String(dusk));
      button.textContent=dusk?'☾ 夜晚':'☀ 白天';
      scene.dusk(dusk);
      if(motion.matches) draw(performance.now()); else schedule();
    } else if(scene && ['near','far'].includes(button.dataset.camera)) {
      scene.zoom(button.dataset.camera==='near'?.74:1.31);
      if(motion.matches) draw(performance.now());else schedule();
    } else if(button.dataset.camera) {
      if(flight) return;
      if(activity==='fish' || (button.dataset.camera==='offshore' && activity!=='roam')) mode('roam');
      setCamera(button.dataset.camera);
      if(button.dataset.camera==='offshore'){
        atlas.value='';discovery.textContent='外海观豚 · 拖动平移，双指缩放。点「全岛」返回。';
        discovery.hidden=false;
      }
    } else if(button.dataset.sight) {
      const sight=sights.find(s=>s.key===button.dataset.sight);
      if(!sight) return;
      discovered.add(sight.key);
      try { localStorage.setItem('nightpost-sights-v1', JSON.stringify([...discovered])); } catch {}
      button.setAttribute('data-found','');
      discovery.hidden=false;
      discovery.textContent=`夜港见闻 ${discovered.size}/${sights.length} · ${sight.name}：${sight.note}`;
    }
  }
  function allowPagePan() {
    return document.documentElement.hasAttribute('data-island-pan') && stickId===null && !held.size;
  }
  function down(event) {
    if(!routes.hidden || !skyPanel.hidden)return;
    if(event.pointerType==='mouse'&&!voyage.hidden&&slot<0&&layer.requestPointerLock){
      if(mouseLocked())return;
      if(!lockFailed){captureMouse();return;}
    }
    const secondary=event.pointerType==='mouse' && event.button===2 && activity==='roam';
    if(!scene || (!secondary && event.button!==0) || pointers.size>=2) return;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,start:event.timeStamp,moved:pointers.size>0 || secondary || stickId!==null || held.size>0,pan:secondary || event.shiftKey});
    if (event.pointerType==='touch' && pointers.size===1 && allowPagePan()) {
      pointers.get(event.pointerId).awaitDirection=true;
    } else layer.setPointerCapture(event.pointerId);
  }
  function move(event) {
    const pointer=pointers.get(event.pointerId);
    if(!pointer || !scene) return;
    const other=[...pointers.entries()].find(([id])=>id!==event.pointerId)?.[1];
    if (pointer.awaitDirection && !other) {
      const dx=Math.abs(event.clientX-pointer.startX), dy=Math.abs(event.clientY-pointer.startY);
      if (Math.max(dx,dy)<6) return;
      pointer.moved=true;
      if (dy>=dx) return; // Wait for native pointercancel without nudging the camera.
      pointer.awaitDirection=false;
    }
    if(other) {
      pointer.awaitDirection=other.awaitDirection=false;
      pointer.moved=other.moved=true;
      const from=Math.hypot(pointer.x-other.x,pointer.y-other.y),to=Math.hypot(event.clientX-other.x,event.clientY-other.y);
      if(from>8 && to>8) scene.zoom(from/to);
    }
    const dx=event.clientX-pointer.x, dy=event.clientY-pointer.y;
    pointer.x=event.clientX; pointer.y=event.clientY;
    if(!dx && !dy) return;
    pointer.moved ||= Math.hypot(event.clientX-pointer.startX,event.clientY-pointer.startY)>5;
    root.dataset.camera='free';
    if(activity==='roam' && (other || pointer.pan || root.dataset.drag==='pan')){
      scene.pan(other?dx/2:dx,other?dy/2:dy);
      discovery.hidden=true;
    } else if(!other) scene.orbit(dx,dy);
    if(motion.matches) draw(performance.now()); else schedule();
  }
  function up(event) {
    const pointer=pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if(!scene || !pointer || pointer.moved || event.timeStamp-pointer.start>500 || event.type!=='pointerup' || activity==='fish') return;
    const rect=layer.getBoundingClientRect(),x=event.clientX-rect.x,y=event.clientY-rect.y;
    if(slot>=0){
      const next=scene.roomAt(x,y);
      if(next>=0)selectSlot(next);
      return;
    }
    if(combat&&!combat.result){
      const [u,v]=scene.project(combat.enemyX,combatKind==='guardian'?1.6:.45,combat.enemyZ);
      if(Math.hypot(u-x,v-y)<45){attackQueued=true;return;}
    }
    if(activity!=='roam' && activity!=='swim')return;
    const hit=scene.inspect(x,y,elapsed);
    if(hit?.species && activity==='swim'){
      const result=observe(hit.species.id);
      observed=hit.species.name+' · '+(result||'已观察');
      showUntil=elapsed+2.4;return;
    }
    if(hit && activity==='roam' && !flight) {
      if(onGround(hit,fortGround,.85)) {mode('court');return;}
      const destination=fisheries.slice(1).find(s=>Math.hypot((s.x-hit[0])/3.7,(s.z-2.45-hit[1])/2.85)<=1);
      if(destination) { zone=destination;mode('fish');return; }
      scene.focus(...hit);root.dataset.camera='focus';discovery.hidden=true;
      if(motion.matches) draw(performance.now());else schedule();
      return;
    }
  }
  const events=new AbortController(), options={signal:events.signal};
  function pointSkill(e){
    const dx=e.clientX-casting.x,dy=e.clientY-casting.y;
    const length=Math.hypot(dx,dy);
    casting.aim=length<10?null:scene.aimVector(dx/21,dy/21);
    casting.cancel=length>142;
    wheel.dataset.aim=casting.cancel?'cancel':casting.skill;
    if(casting.cancel)combat.aim=null;
  }
  wheel.addEventListener('pointerdown',e=>{
    const b=e.target.closest('[data-combat]');
    if(!b||b.disabled||!combat||combat.result||e.button!==0)return;
    e.preventDefault();
    const skill=b.dataset.combat;
    b.setPointerCapture(e.pointerId);
    if(skill==='attack'){
      firing=e.pointerId;attackQueued=true;
    }else if(skill==='dodge')dodgeQueued=true;
    else if(!casting){
      casting={skill,id:e.pointerId,x:e.clientX,y:e.clientY};
      pointSkill(e);
    }
  },options);
  wheel.addEventListener('pointermove',e=>{if(casting?.id===e.pointerId)pointSkill(e);},options);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])wheel.addEventListener(name,e=>{
    if(e.pointerId===firing)firing=null;
    if(casting?.id!==e.pointerId)return;
    if(name==='pointerup'){
      pointSkill(e);
      if(!casting.cancel)queueSkill(casting.skill,casting.aim);
    }
    casting=null;combat.aim=null;delete wheel.dataset.aim;
  },options);
  skyPanel.querySelector('[data-hour]').addEventListener('input',e=>{
    scene.setTime(Number(e.target.value)/60);draw(performance.now());
  },options);
  document.addEventListener('pointerdown',e=>{
    if(!homePanel.hidden && !homePanel.contains(e.target) && !homeToggle.contains(e.target))openHome(false);
    if(!skyPanel.hidden && !skyPanel.contains(e.target) && e.target!==skyToggle)skyOpen(false);
    if(!routes.hidden && !e.target.closest('.harbor-atlas'))atlasOpen(false);
  },options);
  const stick=root.querySelector('.voyage-stick'),knob=stick.firstElementChild;
  const defaultInput=()=>navigator.maxTouchPoints||matchMedia('(any-pointer:coarse)').matches?'touch':'keyboard';
  root.dataset.input=defaultInput();
  let lockFailed=false,lockPending=false;
  const mouseLocked=()=>document.pointerLockElement===layer;
  function captureMouse(){
    if(!layer.requestPointerLock||mouseLocked()||lockPending||root.dataset.input!=='keyboard'||slot>=0||voyage.hidden)return;
    lockPending=true;
    try {
      layer.requestPointerLock()?.catch(lockError);
    }catch {lockError();}
  }
  function lockError(){
    lockFailed=true;lockPending=false;
    if(!closed&&!voyage.hidden)hint.textContent='未锁定鼠标 · 拖动转向';
  }
  function releaseMouse(){
    if(mouseLocked())document.exitPointerLock();
    root.removeAttribute('data-look');root.removeAttribute('data-scope');
    scene?.mouseView(false,false);
  }
  document.addEventListener('pointerlockerror',lockError,options);
  document.addEventListener('pointerlockchange',()=>{
    lockPending=false;
    if(!mouseLocked()){
      if(root.hasAttribute('data-look')){releaseMouse();stopHelm();}
      return;
    }
    if(voyage.hidden||slot>=0||root.dataset.input!=='keyboard'){releaseMouse();return;}
    lockFailed=false;
    root.dataset.look='';
    scene.mouseView(true,false);
  },options);
  document.addEventListener('mousemove',e=>{
    if(!mouseLocked()||!scene)return;
    const speed=root.hasAttribute('data-scope')?.26:.49;
    scene.orbit(e.movementX*speed,e.movementY*speed);
  },options);
  document.addEventListener('mousedown',e=>{
    if(!mouseLocked())return;
    if(e.button===2){
      root.dataset.scope='';scene.mouseView(true,true);
    }else if(e.button===0&&combat&&!combat.result){
      firing='mouse';attackQueued=true;
    }
  },options);
  document.addEventListener('mouseup',e=>{
    if(e.button===0&&firing==='mouse')firing=null;
    if(e.button===2&&mouseLocked()){
      root.removeAttribute('data-scope');scene.mouseView(true,false);
    }
  },options);
  function selectInput(next){
    if(next===root.dataset.input)return;
    if(next!=='keyboard')releaseMouse();
    stopHelm();
    root.dataset.input=next;
  }
  root.addEventListener('pointerdown',e=>{
    selectInput(e.pointerType==='mouse'?'keyboard':'touch');
  },{...options,capture:true});
  let stickId=null,stickRect,stickX=0,stickY=0;
  const held=new Map(), keyMap={ArrowUp:'go',ArrowDown:'back',ArrowLeft:'left',ArrowRight:'right',w:'go',s:'back',a:'left',d:'right',q:'rise',e:'sink'};
  function drive(){
    if(!scene)return;
    const keys=new Set(held.values());
    scene.helm.stickX=stickX;scene.helm.stickY=stickY;
    scene.helm.steer=stickId!==null?0:Number(keys.has('right'))-Number(keys.has('left'));
    scene.helm.thrust=stickId!==null?0:Number(keys.has('go'))-Number(keys.has('back'));
    scene.helm.vertical=Number(keys.has('rise'))-Number(keys.has('sink'));
    if(keys.has('rise') || keys.has('sink'))scene.swim.cruise=0;
    if(keys.size || stickId!==null || stickX || stickY){
      scene.helm.target=scene.swim.target=null;
      gatherTarget=null;walkingToSite=false;
      if(scene.homestead)scene.homestead.target=null;
      for(const pointer of pointers.values())pointer.moved=true;
    }
  }
  function moveStick(e){
    if(e.pointerId!==stickId)return;
    const {left,top,width}=stickRect,radius=width*.32;
    const x=e.clientX-left-width/2,y=e.clientY-top-width/2;
    const dist=Math.hypot(x,y),scale=Math.max(0,Math.min(1,(dist/radius-.12)/.88))/(dist||1);
    stickX=x*scale;stickY=-y*scale;
    knob.style.transform='translate('+stickX*radius+'px,'+(-stickY*radius)+'px)';
    drive();
  }
  function releaseStick(){
    stickId=null;stickX=stickY=0;knob.style.transform='';stick.removeAttribute('data-active');
  }
  stick.addEventListener('pointerdown',e=>{
    if(stickId!==null || e.button!==0 || !scene||root.dataset.input!=='touch')return;
    e.preventDefault();stickId=e.pointerId;stickRect=stick.getBoundingClientRect();
    stick.setPointerCapture(stickId);stick.dataset.active='';moveStick(e);
  },options);
  stick.addEventListener('pointermove',moveStick,options);
  root.addEventListener('pointerdown',e=>{
    const b=e.target.closest('[data-helm]');if(!b || voyage.hidden)return;
    e.preventDefault();b.setPointerCapture(e.pointerId);held.set(e.pointerId,b.dataset.helm);drive();
  },options);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(name,e=>{
    if(stickId===e.pointerId){releaseStick();drive();}
    if(salvageId===e.pointerId){salvageId=null;salvageHolding=false;}
    if(held.delete(e.pointerId))drive();
  },options);
  function interactNear(){
    if(activity==='cabin'){mode('homestead','door');return;}
    const action=[boarding,siteAct,quick,use,pickup,retryButton].find(b=>!b.disabled&&b.getClientRects().length);
    action?.click();
  }
  document.addEventListener('keydown',e=>{
    if(voyage.hidden||slot>=0||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('select,input,textarea'))return;
    if(activity==='cabin'&&e.code==='KeyB'&&!e.repeat){decorate(roomBar.querySelector('[data-room=edit]'));return;}
    const skill=combat&&!combat.result&&({Space:'attack',ShiftLeft:'dodge',ShiftRight:'dodge',KeyQ:'wave',KeyE:'star'})[e.code];
    const dir=keyMap[e.key.length===1?e.key.toLowerCase():e.key];
    if(!skill&&!dir&&e.code!=='KeyF')return;
    e.preventDefault();
    if(e.repeat)return;
    selectInput('keyboard');
    if(e.code==='KeyF'){
      if(!expeditionPad.hidden&&!salvageButton.hidden)salvageHolding=true;
      else interactNear();
      return;
    }
    if(skill){queueSkill(skill,mouseLocked()?scene.crosshair():null);if(skill==='attack')firing='keyboard';return;}
    if(activity!=='swim'&&(dir==='rise'||dir==='sink'))return;
    held.set(e.code,dir);drive();
  },options);
  // A held axis cannot reclaim control from a newer touch/key until released.
  let padDown=0,padMoving=false,padBlocked=false;
  function pollPad(dt){
    if(!navigator.getGamepads||padBlocked)return;
    let pad;
    try {pad=Array.from(navigator.getGamepads()).find(p=>p?.connected&&p.mapping==='standard');}
    catch {padBlocked=true;}
    if(!pad){
      if(root.dataset.input==='gamepad')selectInput(defaultInput());
      padDown=0;padMoving=false;return;
    }
    const axis=i=>Math.abs(pad.axes[i])>.2?pad.axes[i]:0;
    const x=axis(0),y=-axis(1),rx=axis(2),ry=axis(3);
    const moving=!!(x||y||rx||ry);
    const down=pad.buttons.reduce((mask,b,i)=>b.pressed?mask|(1<<i):mask,0);
    const pressed=down&~padDown,fresh=pressed||(moving&&!padMoving);
    padDown=down;padMoving=moving;
    if(document.hidden||!document.hasFocus())return;
    if(fresh)selectInput('gamepad');
    if(root.dataset.input!=='gamepad')return;
    if(rx||ry)scene.orbit(rx*dt*320,-ry*dt*240);
    const length=Math.max(1,Math.hypot(x,y));
    stickX=x/length;stickY=y/length;
    if(activity==='swim'){
      for(const [mask,key] of [[16,'rise'],[32,'sink']]){
        if(down&mask)held.set(key,key);else held.delete(key);
      }
    }
    drive();
    if(!wheel.hidden){
      firing=down&4?'gamepad':null;
      if(pressed&4)queueSkill('attack');
      if(pressed&2)queueSkill('dodge');
      if(pressed&16)queueSkill('wave');
      if(pressed&32)queueSkill('star');
    }
    if(!expeditionPad.hidden&&!salvageButton.hidden)salvageHolding=!!(down&1);
    else if(pressed&1)interactNear();
  }
  document.addEventListener('keyup',e=>{if(held.delete(e.code))drive();},options);
  document.addEventListener('keyup',e=>{if(e.code==='KeyF'&&root.dataset.input==='keyboard')salvageHolding=false;},options);
  document.addEventListener('keyup',e=>{if(e.code==='Space'&&firing==='keyboard')firing=null;},options);
  function stopHelm(){
    resetCast();
    held.clear();releaseStick();pointers.clear();attackQueued=dodgeQueued=salvageHolding=false;salvageId=null;
    if(scene)scene.swim.cruise=0;
    if(mouseLocked()){root.removeAttribute('data-scope');scene?.mouseView(true,false);}
    drive();
  }
  window.addEventListener('orientationchange',stopHelm,options);
  window.addEventListener('blur',stopHelm,options);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopHelm();},options);
  shell.addEventListener('click',control,options);
  function suppressSelection(event){
    if(event.target.closest?.('textarea,input:not([type=range]),[contenteditable=true]')) return;
    if(shell.contains(event.target) || event.target.closest?.('.top'))event.preventDefault();
  }
  for(const type of ['contextmenu','selectstart','dragstart'])
    document.addEventListener(type,suppressSelection,{...options,capture:true});
  // Only a single, unassisted canvas swipe may move the page. Keep the
  // joystick, held buttons, pinch zoom and fishing gestures in the game.
  shell.addEventListener('touchstart',event=>{
    if (event.touches.length===1 && layer.contains(event.target) && allowPagePan()) return;
    if(event.cancelable && event.target.closest('.harbor-scene,.voyage-stick,[data-helm],[data-combat],[data-salvage],.fish-panel[data-phase=reel] [data-fish-action]'))
      event.preventDefault();
  },{...options,passive:false,capture:true});
  salvageButton.addEventListener('pointerdown',event=>{
    if(!sailing()||combatKind!=='salvage'||salvageId!==null||event.button!==0)return;
    event.preventDefault();salvageId=event.pointerId;salvageHolding=true;salvageButton.setPointerCapture(salvageId);
  },options);
  for(const name of ['pointerup','pointercancel','lostpointercapture','blur'])salvageButton.addEventListener(name,()=>{salvageId=null;salvageHolding=false;},options);
  fishButton.addEventListener('pointerdown',event=>{
    if(!event.isPrimary || event.button!==0) return;
    reelPress=cast?.phase==='reel';
    if(!reelPress) return;
    event.preventDefault();
    cast.reelInput=event.pointerType==='mouse'?'desktop':'touch';
    holding=true;fishButton.setPointerCapture(event.pointerId);
  },options);
  for(const name of ['pointerup','pointercancel','lostpointercapture','blur']) fishButton.addEventListener(name,()=>{holding=false;},options);
  fishButton.addEventListener('keydown',event=>{
    if(event.key!==' ' && event.key!=='Enter') return;
    if(!event.repeat) reelPress=false;
    if(cast?.phase==='reel') { event.preventDefault();cast.reelInput='desktop';holding=true;reelPress=true; }
  },options);
  fishButton.addEventListener('keyup',event=>{
    if(reelPress && (event.key===' ' || event.key==='Enter')) event.preventDefault();
    holding=false;
  },options);
  window.addEventListener('blur',()=>{holding=false;},options);
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    if(mouseLocked()){releaseMouse();stopHelm();return;}
    if(slot>=0){selectSlot(-1);return;}
    if(!homePanel.hidden){openHome(false);homeToggle.focus();return;}
    if(!routes.hidden){atlasOpen(false);atlas.focus();return;}
    if(!skyPanel.hidden){skyOpen(false);return;}
    if(!voyage.hidden&&root.dataset.input==='keyboard')return;
    mode('roam');
  },options);
  layer.addEventListener('pointerdown',down,options);
  layer.addEventListener('pointermove',move,options);
  layer.addEventListener('wheel',event=>{
    if(!scene) return;
    event.preventDefault();
    scene.zoom(Math.exp(Math.max(-130,Math.min(130,event.deltaY))*.0028));
    if(motion.matches) draw(performance.now());else schedule();
  },{...options,passive:false});
  for(const type of ['pointerup','pointercancel','lostpointercapture']) layer.addEventListener(type,up,options);
  function upgrade() {
    // Keep the current route visible and uninterrupted if the 3D bundle arrives late.
    if(closed || flight || document.hidden || !makeScene) return;
    const create=makeScene;
    makeScene=null;
    try {
      scene=create(root);
      scene.canvas.addEventListener('webglcontextlost',lose);
      root.dataset.map='live';
      swimButton.hidden=false;
      dusk=scene.initialNight;
      const sun=root.querySelector('[data-camera=sun]');
      sun.textContent=dusk?'☾ 夜晚':'☀ 白天';sun.setAttribute('aria-pressed',String(dusk));
      mode(activity);
    } catch {
      root.dataset.map='chart';
    }
    locate(); schedule();
  }
  const resize=new ResizeObserver(locate);
  const intersection=new IntersectionObserver(([entry])=>{
    onScreen=entry.isIntersecting;
    if(!onScreen && !flight) { cancelAnimationFrame(frame); frame=0; }
    if(onScreen) {
      from=performance.now()-elapsed*1000;
      schedule();
    }
  });
  intersection.observe(root);
  resize.observe(root); document.addEventListener('visibilitychange',visibility);
  motion.addEventListener('change',visibility);
  // Reduced motion stops the ambient loop, but not the local clock.
  const clockRefresh=setInterval(()=>{
    if(motion.matches && scene && onScreen && !document.hidden && !frame)draw(performance.now());
  },15000);
  locate();schedule();
  return {
    showReceipt,mode,select,chosen:()=>recipient,
    enable3D(create) {
      if(closed) return;
      makeScene=create;
      upgrade();
    },
    enableHomestead(module) {
      homeRules=module;homeDirty=true;
      if(activity==='homestead')renderHome();
    },
    deliver(route,correct) {
      const i=stops.findIndex(s=>s.route===route);
      if(closed || flight || i<0) return Promise.resolve(false);
      root.dataset.arrival='traveling';
      person.hidden=true;recipient=null;
      if(scene) setCamera('follow',i);
      root.setAttribute('aria-busy','true');
      atlas.disabled=true;
      pins.forEach((pin,n)=>{pin.disabled=true;pin.classList.toggle('selected',i===n);});
      return new Promise(resolve=>{
        const points=walkRoute(current,paths[i].at(-1));
        // A stationary handoff still plays through the acknowledgement before awarding stamps.
        flight={points:points.length>1?points:[current,current],correct,start:performance.now(),duration:correct?2100:1250,resolve};
        if(document.hidden) settle(false); else { draw(performance.now()); schedule(); }
      });
    },
    dispose() {
      if(closed) return;
      releaseMouse();
      clearReceipt();
      cancelAnimationFrame(fishFrame);
      closed=true;makeScene=null;events.abort();settle(false);clearInterval(clockRefresh);cancelAnimationFrame(frame);resize.disconnect();intersection.disconnect();
      document.removeEventListener('visibilitychange',visibility);motion.removeEventListener('change',visibility);
      scene?.canvas.removeEventListener('webglcontextlost',lose);
      scene?.dispose();
    },
  };
}
