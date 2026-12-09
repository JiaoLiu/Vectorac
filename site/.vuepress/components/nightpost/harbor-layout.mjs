import { FISH_TENSION_WARNING, castLine, fishSpecies, hookFish, requiresRelease, stepFishing } from './harbor-activities.mjs';

export const stops = [
  { route: '灯市', icon: '灯', x: -5.1, z: -.7, y: 1.35, color: '#ffc785', resident:'猫掌柜', voice:'夜市还开着。你找的是哪封信的主人？' },
  { route: '云驿', icon: '云', x: 0, z: -4.3, y: 2.35, color: '#a4cff4', resident:'守驿人·阿霁', voice:'风铃刚响了三声，下一班云船就要靠岸。' },
  { route: '归潮', icon: '潮', x: 5.15, z: -.05, y: 1.22, color: '#85e2d2', resident:'灯塔领航人', voice:'潮水正在转向。要带信上船，就交给我吧。' },
];

const sights = [
  { key: 'market', x: -4.1, y: 1.09, z: .85, name: '不熄的夜市', note: '这排灯笼彻夜不熄，好让晚归的船看得见家。' },
  { key: 'cloud', x: 1.5, y: 1.25, z: -3.65, name: '云驿风铃', note: '云伯用三声铃报风向；今晚第三声，从海上来。' },
  { key: 'beacon', x: 4.3, y: 1.18, z: 1.1, name: '归潮航灯', note: '灯塔转过来之前，领航人用水里的灯影辨别方向。' },
];

export function harborMarkup() {
  const fallback = `<svg class="harbor-chart" viewBox="0 0 700 360" preserveAspectRatio="none" aria-hidden="true">
    <defs><pattern id="chart-wave" width="45" height="26" patternUnits="userSpaceOnUse"><path d="M4 12q8-5 16 0t16 0" fill="none" stroke="#4d8c94" stroke-opacity=".45"/></pattern></defs>
    <rect width="700" height="360" fill="url(#chart-wave)"/>
    <path d="M0 38Q120 98 225 25T455 47T700 19M0 305Q120 258 232 326T470 318T700 282" fill="none" stroke="#739e9f" stroke-opacity=".23"/>
    <path d="M345 300V106m0 127L142 237l-1-65m204 61 214 4 11-52" fill="none" stroke="#deb67a" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round"/>
    <path d="m40 164 45-44 92-6 48 45-25 53-80 11-72-24zm216-73 42-60 101 1 51 59-29 49-105 3zm221 82 64-44 78 7 50 42-37 52-103-6z" fill="#182f35" stroke="#578e93" stroke-width="2"/>
    <path d="M83 166h106m94-72h132m85 90h146" stroke="#b8905e" stroke-opacity=".55"/>
    <path d="m95 154 19-19 19 19m28 1 14-15 14 15m125-57 30-27 30 27m179 68 7-31 7 31 6-3m-18 3h16" fill="none" stroke="#f0c987" stroke-width="2"/>
    <circle cx="345" cy="300" r="5" fill="#f6d39c"/>
  </svg>`;
  return `<div class="harbor" data-map="chart" aria-label="山海夜港投递地图">
    ${fallback}<div class="harbor-scene" aria-hidden="true"></div>
    <span class="harbor-tide" aria-hidden="true">◌ <span>潮水起伏</span></span>
    ${stops.map((s, i) => `<button class="harbor-pin harbor-pin-${i}" data-destination="${s.route}" style="--pin:${s.color}" aria-label="投递到${s.route}"><i></i><span>${s.icon}</span><b>${s.route}</b></button>`).join('')}
    <div class="harbor-sights" aria-label="探索地标">${sights.map(s => `<button data-sight="${s.key}" aria-label="发现${s.name}" title="${s.name}">✧</button>`).join('')}</div>
    <div class="harbor-camera" role="group" aria-label="夜港镜头">
      <button data-camera="home" aria-label="回到全岛视角">全岛</button>
      <button data-camera="pier" aria-label="巡游码头">巡港</button>
      <button data-camera="sun" aria-label="切换暮色与夜景" aria-pressed="false">☾</button>
      <button data-camera="near" aria-label="拉近岛屿">＋</button>
      <button data-camera="far" aria-label="拉远岛屿">−</button>
    </div>
    <div class="harbor-docks" aria-label="飞往地标">${stops.map(s=>`<button data-harbor-site="${s.route}">${s.route}</button>`).join('')}</div>
    <p class="harbor-discovery" hidden role="status"></p>
    <aside class="harbor-person" hidden><strong></strong><p></p><button data-handover="true">把信交给他</button><button data-harbor-close>返回</button></aside>
    <aside class="fish-panel" hidden aria-label="归潮钓鱼">
      <button class="fish-close" data-harbor-mode="roam" aria-label="退出钓鱼">×</button>
      <strong>归潮垂钓 <small></small></strong><p role="status"></p>
      <div class="fish-meters" hidden data-danger="false">
        <span>收线进度 <b class="fish-percent" aria-hidden="true">0%</b></span><div class="fish-gauge" role="progressbar" aria-label="收线进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
        <span>鱼线张力</span><div class="fish-gauge" role="meter" aria-label="鱼线张力" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
      </div>
      <button data-fish-action>抛竿</button><button data-fish-book aria-expanded="false">鱼册</button><ul hidden></ul>
    </aside>
    <div class="harbor-receipt" aria-hidden="true" hidden><strong></strong><span></span></div>
    <span class="harbor-traveler" aria-hidden="true"></span><span class="harbor-start" aria-hidden="true">夜邮栈桥</span>
  </div>`;
}

export const initial = [0, 3.6];
export const paths = [
  [[-1.2, 2.7], [-4.7, 2.7], [-5.1, .15]],
  [[0, 2.6], [0, -.65], [0, -2.7], [0, -3.16]],
  [[1.15, 2.7], [4.6, 2.7], [5.15, .8]],
];

const ease = x => x * x * (3 - 2 * x);
const mix = (a, b, t) => a + (b - a) * t;
const branches=paths.map(path=>[initial,...path]);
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

export function mountHarbor(root, { getFish, caught }) {
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const pins=[...root.querySelectorAll('.harbor-pin')], start=root.querySelector('.harbor-start');
  const traveler=root.querySelector('.harbor-traveler'), tideText=root.querySelector('.harbor-tide span');
  const receipt=root.querySelector('.harbor-receipt');
  const landmarks=[...root.querySelectorAll('[data-sight]')], discovery=root.querySelector('.harbor-discovery');
  const layer=root.querySelector('.harbor-scene');
  const shell=root.closest('.jobs'), letter=shell.querySelector('.letter'), person=root.querySelector('.harbor-person');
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
  let makeScene, dusk=false, activity='roam', recipient, cast, holding=false, fishFrame=0, fishLast=0, walking;
  let reelPress=false;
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
      pins[i].hidden=Boolean(scene && (activity==='fish' || x<18 || x>root.clientWidth-18 || y<126 || y>root.clientHeight-25));
    }
    for(let i=0;i<sights.length;i++) {
      const s=sights[i], [x,y]=coord(s.x,s.y,s.z);
      landmarks[i].hidden=!scene || activity==='fish' || x<22 || x>root.clientWidth-22 || y<125 || y>root.clientHeight-112;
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
  function showReceipt(route, kind, title, detail) {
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
    pins.forEach(pin=>{pin.disabled=false;});
    trip.resolve(success);
    if(!document.hidden) queueMicrotask(upgrade);
  }
  function draw(now) {
    if(closed) return;
    const time=motion.matches ? 0 : Math.min((now-from)/1000, elapsed+.07);
    elapsed=time;
    if(flight) {
      const progress=motion.matches?1:Math.min(1,(now-flight.start)/flight.duration);
      const [x,z,direction]=harborPoint(flight.points,ease(progress));
      current=[x,z]; heading=direction;
      if(progress===1) settle(true);
    } else if(walking) {
      const progress=motion.matches?1:Math.min(1,(now-walking.start)/walking.duration);
      const [x,z,direction]=harborPoint(walking.points,ease(progress));
      current=[x,z];heading=direction;
      if(progress===1) { walking=null;root.removeAttribute('data-walking'); }
    }
    const nextPhase=motion.matches?'夜潮':Math.cos(time*.53)>0?'涨潮中':'退潮中';
    if(phase!==nextPhase) { tideText.textContent=nextPhase;phase=nextPhase; }
    if(scene?.render(time,current,Boolean(flight || walking),heading,motion.matches) || !scene) positionLabels();
    const [x,y]=coord(current[0],.94,current[1]);
    traveler.style.left=x+'px'; traveler.style.top=y+'px';
  }
  function tick(now) {
    frame=0;
    // Keep the courier responsive while capping the ambient sea to ~30 FPS.
    if(flight || now-lastFrame>=1000/30-1) { draw(now); lastFrame=now; }
    schedule();
  }
  function schedule() {
    if(!frame && !closed && !document.hidden && !motion.matches && (flight || (scene && onScreen))) frame=requestAnimationFrame(tick);
  }
  function visibility() {
    cancelAnimationFrame(frame); frame=0;
    if(document.hidden) { settle(false);walking=null;root.removeAttribute('data-walking'); if(cast) resetFish('这一竿已收起。'); return; }
    from=performance.now()-elapsed*1000;
    upgrade(); locate(); schedule();
  }
  function lose() {
    scene?.canvas.removeEventListener('webglcontextlost',lose);
    scene?.dispose();scene=null;root.dataset.map='chart';
    if(activity==='fish') resetFish('3D 不可用，已收竿。');
    locate();
  }
  function setCamera(mode, route) {
    if(!scene) return;
    root.dataset.camera=mode;
    discovery.hidden=true;
    scene.view(mode, route);
    if(motion.matches) draw(performance.now()); else schedule();
  }
  function mode(next) {
    if(flight && next!==activity) return;
    if(activity!==next) { person.hidden=true;recipient=null;walking=null;root.removeAttribute('data-walking'); }
    if(activity==='fish' && next!=='fish') {
      resetFish();fishBook.hidden=true;
      fishPanel.querySelector('[data-fish-book]').setAttribute('aria-expanded','false');
      scene?.fish('idle',elapsed);
    }
    activity=next;
    root.dataset.activity=next;
    letter.hidden=next!=='post';
    fishPanel.hidden=next!=='fish';
    shell.querySelectorAll('.harbor-tools button').forEach(button=>{
      button.setAttribute('aria-expanded',String(button.dataset.harborMode===next));
    });
    if(next==='fish') {
      setCamera('fish');
      resetFish();
      renderFishBook();
    } else if(next==='roam') setCamera('home');
    positionLabels();
  }
  function select(route) {
    if(!scene) { mode('post'); return true; }
    if(flight || activity==='fish') return false;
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
    fishPanel.querySelector('strong small').textContent=`${Object.keys(fishCounts).length}/${fishSpecies.length}`;
    fishBook.innerHTML=fishSpecies.map(s=>`<li>${fishCounts[s.id]?`${s.name} ×${fishCounts[s.id]}`:'未收录'}</li>`).join('');
  }
  function resetFish(message) {
    cancelAnimationFrame(fishFrame);fishFrame=0;cast=null;holding=false;
    fishMeters.hidden=true;fishButton.textContent='抛竿';fishPanel.dataset.phase='ready';
    fishHint.textContent=message || `等浮标冒出叹号再提竿。钓上鱼可得 ${fishSpecies[0].stamps}–${fishSpecies.at(-1).stamps} 邮票。`;
    scene?.fish('ready',elapsed);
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
      const {id,name}=cast.fish;
      resetFish();
      const reward=caught(id,fishHint);
      fishHint.textContent=reward ? `钓到 ${name}！已收入鱼册 · +${reward} 邮票` : '这一竿未能结算，请再试一次。';
      scene?.fish('result',elapsed);renderFishBook();return;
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
    fishFrame=requestAnimationFrame(fishTick);
  }
  function fishAction() {
    if(!scene) { fishHint.textContent='这台设备暂时不能开启 3D 垂钓。可以继续使用海图送信。';return; }
    const now=performance.now();
    if(!cast) {
      cast=castLine(now);fishLast=now;fishPanel.dataset.phase='wait';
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
      dusk=!dusk;
      button.setAttribute('aria-pressed', String(dusk));
      button.textContent=dusk?'☀':'☾';
      scene.dusk(dusk);
      if(motion.matches) draw(performance.now()); else schedule();
    } else if(scene && ['near','far'].includes(button.dataset.camera)) {
      scene.zoom(button.dataset.camera==='near'?.74:1.31);
      if(motion.matches) draw(performance.now());else schedule();
    } else if(button.dataset.camera) {
      setCamera(button.dataset.camera);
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
  function down(event) {
    if(!scene || event.button!==0 || pointers.size>=2) return;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY,moved:pointers.size>0});
    layer.setPointerCapture(event.pointerId);
  }
  function move(event) {
    const pointer=pointers.get(event.pointerId);
    if(!pointer || !scene) return;
    const other=[...pointers.entries()].find(([id])=>id!==event.pointerId)?.[1];
    if(other) {
      pointer.moved=other.moved=true;
      const from=Math.hypot(pointer.x-other.x,pointer.y-other.y),to=Math.hypot(event.clientX-other.x,event.clientY-other.y);
      if(from>8 && to>8) scene.zoom(from/to);
    }
    const dx=event.clientX-pointer.x, dy=event.clientY-pointer.y;
    pointer.x=event.clientX; pointer.y=event.clientY;
    if(!dx && !dy) return;
    pointer.moved ||= Math.abs(dx)+Math.abs(dy)>2;
    root.dataset.camera='free';
    if(!other) scene.orbit(dx,dy);
    if(motion.matches) draw(performance.now()); else schedule();
  }
  function up(event) {
    const pointer=pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if(!scene || !pointer || pointer.moved || event.type!=='pointerup' || activity==='fish') return;
    const rect=layer.getBoundingClientRect(), hit=scene.inspect(event.clientX-rect.x,event.clientY-rect.y,elapsed);
    if(hit && Math.hypot(hit[0]/8.5,(hit[1]+1.4)/4.4)<.95 && !flight) {
      if(activity==='post') {
        const points=walkRoute(current,hit);
        if(points.length>1) {
          const length=points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0);
          walking={points,start:performance.now(),duration:Math.max(320,length*235)};
          root.dataset.walking='';
        }
      } else { scene.focus(...hit);root.dataset.camera='focus'; }
      if(motion.matches) draw(performance.now()); else schedule();
    }
  }
  const events=new AbortController(), options={signal:events.signal};
  shell.addEventListener('click',control,options);
  fishPanel.addEventListener('contextmenu',event=>event.preventDefault(),options);
  fishPanel.addEventListener('selectstart',event=>event.preventDefault(),options);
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
    if(event.key==='Escape') mode('roam');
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
      root.dataset.camera='home';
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
  locate();schedule();
  return {
    showReceipt,mode,select,chosen:()=>recipient,
    enable3D(create) {
      if(closed) return;
      makeScene=create;
      upgrade();
    },
    deliver(route,correct) {
      const i=stops.findIndex(s=>s.route===route);
      if(closed || flight || i<0) return Promise.resolve(false);
      walking=null;root.removeAttribute('data-walking');root.dataset.arrival='traveling';
      person.hidden=true;recipient=null;
      if(scene) setCamera('follow',i);
      root.setAttribute('aria-busy','true');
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
      cancelAnimationFrame(fishFrame);
      closed=true;makeScene=null;events.abort();settle(false);cancelAnimationFrame(frame);resize.disconnect();intersection.disconnect();
      document.removeEventListener('visibilitychange',visibility);motion.removeEventListener('change',visibility);
      scene?.canvas.removeEventListener('webglcontextlost',lose);
      scene?.dispose();
    },
  };
}
