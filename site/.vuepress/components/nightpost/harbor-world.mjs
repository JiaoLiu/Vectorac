const tau=2*Math.PI;
const limit=(v,a,b)=>Math.max(a,Math.min(b,v));
// Northward expansion preserves the launch channel along the southern docks.
export const mainGround={x:0,z:-5.4,sx:13,sz:8.5,variant:3};
export const fortGround={x:2.8,z:-14.4,sx:7.9,sz:5.8,variant:12};
export const homesteadGround={x:26,z:21.35,sx:10.8,sz:9.2,variant:17};
export const homesteadHouse={x:26,z:24.8};
export const homesteadDock={x:26,z:33.5};
export function nearDock(p,afloat=false){
  return Math.hypot(p.x-homesteadDock.x,p.z-homesteadDock.z)<=(afloat?3:1.35);
}
export const shrine={x:26,z:16.45};
export const houseDoor={x:homesteadHouse.x,z:homesteadHouse.z+1.65};
export const expeditionPoint={x:40,z:34};
export const homesteadPlots={
  'plot-a':{x:23.9,z:25.1},'plot-b':{x:28.2,z:25.1},
  'plot-c':{x:23.9,z:27.2},'plot-d':{x:28.2,z:27.2},
};
export const homesteadNpc={first:{x:24.7,z:23.1},second:{x:27.5,z:23.0}};
export const homeSites={house:houseDoor,...homesteadPlots,shrine};
export function nearbySite(p){
  let nearest=null,range=Infinity;
  for(const [id,site] of Object.entries(homeSites)){
    const d=Math.hypot(p.x-site.x,p.z-site.z);
    if(d<range && d<=(id==='shrine'?3.1:id==='house'?1.62:1.38)){
      nearest=id;range=d;
    }
  }
  return nearest;
}
export const mountainPeaks=[[-16,-32,17,1.1],[7,-39,19,1.2],[22,-34,15,1.2]].flatMap(([rx,rz,height,size])=>
  Array.from({length:5},(_,p)=>({
    x:rx+(p-2)*2,y:-.7,z:rz+Math.sin(p)*1.5,
    sx:size*(2.6+p*.2),sy:height*(.18+(p*3%5)*.052),sz:size*(2+p*.09),
    rotation:[.17,p*.58,.13],variant:p,
  })));
export const hallScale={x:2.15,z:1.95};
export const northRoad=[[0,2.6],[2.65,1.25],[2.65,-6.9],[2.8,-9.8]];
export const orchardRoad=[[-1.2,2.7],[-4.7,2.0],[-7.8,-.4],[-7.8,-6.9],[-8.8,-8.4]];
export function onGround([x,z],g,margin=1) {
  return Math.hypot((x-g.x)/g.sx,(z-g.z)/g.sz)<=margin;
}
export function homesteadPoint(x,z,houseStage=3) {
  // Keep the walker on the boards, with an overlap at the shore for entering from either side.
  if(z>28.52 && Math.abs(x-homesteadDock.x)<.8)
    return [homesteadDock.x+limit(x-homesteadDock.x,-.34,.34),Math.min(z,homesteadDock.z-.25)];
  let dx=x-homesteadGround.x,dz=z-homesteadGround.z;
  const radius=Math.hypot(dx/homesteadGround.sx,dz/homesteadGround.sz);
  if(radius>.79){dx*=.79/radius;dz*=.79/radius;}
  x=homesteadGround.x+dx;z=homesteadGround.z+dz;
  if(houseStage>0){
    dx=x-homesteadHouse.x;dz=z-homesteadHouse.z;
    const distance=Math.hypot(dx,dz);
    if(distance<1.18){const scale=1.18/(distance||1);x=homesteadHouse.x+(distance?dx:1)*scale;z=homesteadHouse.z+(distance?dz:0)*scale;}
  }
  return [x,z];
}
export function homesteadStep(s,dt,yaw,controls,houseStage=3) {
  const steer=controls.stickX||controls.steer||0,thrust=controls.thrust||controls.stickY||0;
  let [dx,dz]=screenMotion(steer,thrust,yaw);
  if(steer||thrust)s.target=null;
  else if(s.target){
    const [x,z]=homesteadPoint(...s.target,houseStage);
    dx=x-s.x;dz=z-s.z;
    if(Math.hypot(dx,dz)<.035)s.target=null;
    // Slide along a tangent when a tap would send the walker through the house.
    const a=s.x-homesteadHouse.x,b=s.z-homesteadHouse.z,r=Math.hypot(a,b);
    if(houseStage && r<1.55 && a*dx+b*dz<0 && Math.abs(a*dz-b*dx)<1.18*Math.hypot(dx,dz)){
      const side=a*dz-b*dx<0?-1:1;
      dx=-side*b;dz=side*a;
    }
  }
  const length=Math.hypot(dx,dz);
  if(!length){[s.x,s.z]=homesteadPoint(s.x,s.z,houseStage);return;}
  const speed=s.target?1:Math.min(length,1),step=Math.min(length,Math.min(dt,.1)*2.65*speed)/length;
  s.h=Math.atan2(dx,dz);
  [s.x,s.z]=homesteadPoint(s.x+dx*step,s.z+dz*step,houseStage);
}
export function hallPoint(x,z){
  return [limit(x,-2.95*hallScale.x,2.95*hallScale.x),limit(z,-1.67*hallScale.z,2.33*hallScale.z)];
}

// Habitats are wholly over navigable water. Two quiet inner-bay animals;
// the two larger pods can only be seen up close by sailing beyond the reefs.
export const dolphinWaters=[
  {name:'湾西',x:-8.8,z:12.3,rx:2.6,rz:1.15,count:2,offshore:false},
  {name:'南方深水',x:1,z:22,rx:5.1,rz:1.4,count:4,offshore:true},
  {name:'东部外洋',x:21.4,z:-13,rx:1.8,rz:4.4,count:3,offshore:true},
];
export function dolphinTrack(w,random=Math.random) {
  const waypoint=()=>{
    const a=tau*random(),r=Math.sqrt(random());
    return [w.x+Math.cos(a)*w.rx*r,w.z+Math.sin(a)*w.rz*r];
  };
  let [x,z]=waypoint(),target=waypoint(),heading=0;
  let wait=(w.offshore?2:10)+random()*(w.offshore?8:18),jump=-1;
  const pose={x,z,heading,y:-.42,tilt:0,splash:false,visible:false};
  return dt=>{
    const dx=target[0]-x,dz=target[1]-z,d=Math.hypot(dx,dz);
    if(d<.16) target=waypoint();
    else {
      const step=Math.min(d,dt*(jump>=0?1.5:.78));
      x+=dx/d*step;z+=dz/d*step;
      const dir=Math.atan2(dx,dz);
      heading+=Math.atan2(Math.sin(dir-heading),Math.cos(dir-heading))*Math.min(1,dt*4);
    }
    pose.splash=false;
    if(jump<0){
      wait-=dt;
      if(wait<=0) jump=0;
    }else if((jump+=dt/1.45)>=1){
      jump=-1;wait=(w.offshore?3:12)+random()*(w.offshore?7:14);pose.splash=true;
    }
    pose.x=x;pose.z=z;pose.heading=heading;pose.visible=jump>=0;
    pose.y=jump<0?-.45:-.22+Math.sin(jump*Math.PI)*(w.offshore?1.32:.72);
    pose.tilt=jump<0?0:(jump-.5)*1.45;
    return pose;
  };
}
export function skyAt(hour) {
  const angle=(hour-6)*tau/24, elevation=Math.sin(angle);
  const blend=limit((.16-elevation)/.40,0,1);
  return {angle,elevation,night:blend*blend*(3-2*blend),twilight:Math.max(0,1-Math.abs(elevation)/.31)};
}
export function localHour(date=new Date()) {
  return date.getHours()+date.getMinutes()/60+date.getSeconds()/3600+date.getMilliseconds()/3600000;
}
export function advanceClock(clock,wallHour,dt,immediate=false) {
  const elapsed=(wallHour-clock.wallHour+24)%24;
  clock.wallHour=wallHour;
  if(clock.skipHours>0) {
    const fast=immediate?clock.skipHours:Math.min(clock.skipHours,dt*7);
    clock.skipHours=Math.max(0,clock.skipHours-fast);
    clock.worldHour=(clock.worldHour+elapsed+fast)%24;
    if(clock.skipHours===0) clock.hourOffset=(clock.worldHour-wallHour+24)%24;
  } else clock.worldHour=(wallHour+clock.hourOffset)%24;
}

export function setHour(clock,wallHour,hour=null) {
  clock.skipHours=0;
  clock.wallHour=wallHour;
  clock.worldHour=hour??wallHour;
  clock.hourOffset=(clock.worldHour-wallHour+24)%24;
}
// The same weather front passes over the island for all visits on a local day.
export const climates=['晴朗','多云','海雾','阵雨','风暴'];
export function weatherAt(hour,day,override=-1) {
  const cycle=[0,1,2,0,1,3,0,4,1,0,2,3];
  const slot=Math.floor(hour/2);
  const id=i=>override>=0?override:cycle[(day*5+i+12)%12];
  const from=slot?id(slot-1):override>=0?override:cycle[((day-1)*5+11)%12];
  const current=id(slot), u=limit((hour-slot*2)*6,0,1);
  const blend=values=>values[from]+(values[current]-values[from])*u*u*(3-2*u);
  const hours=day*24+hour;
  // Long lulls in fair weather; a fog bank can leave the sea completely still.
  const breeze=limit(.36+.74*Math.sin(hours*1.27)+.31*Math.sin(hours*.61),0,1);
  return {name:climates[current],cloud:blend([0,.45,.55,.68,.92]),mist:blend([0,.13,1,.32,.48]),
    rain:blend([0,0,0,.42,1]),swell:blend([.49*breeze,.48+.44*breeze,0,1.07+.36*breeze,1.94]),
    wind:hours*.43+1.26*Math.sin(hours*.81)};
}
export const reefFish=['coral','clown','parrot','pearlray','violet','amber','moon'];
export function observeFish(state,id){
  if(!reefFish.includes(id))return null;
  const seen=reefFish.filter(key=>state.reefSeen?.[key]===true);
  if(seen.includes(id))return null;
  const reefSeen=Object.fromEntries([...seen,id].map(key=>[key,true]));
  return {...state,reefSeen,stamps:state.stamps+(seen.length+1===reefFish.length?100:0)};
}
export const diveSites={
  swim:{x:-2,z:6.1,name:'珊瑚湾'},
  wreck:{x:-6,z:19,name:'沉船湾'},
  ruins:{x:3,z:31,name:'深海遗迹'},
};
export const bedDepth=z=>5+limit(z-13,0,23)*.76;
export const diveLimit=z=>bedDepth(z)-1.35;
// Depth is measured from the surface, not from the sloping seabed.
// Manual vertical input takes priority over cruise and stops on release.
export function depthStep(s,dt,vertical=0){
  const bottom=diveLimit(s.z);
  if(vertical)s.cruise=0;
  const direction=vertical || s.cruise || 0; // positive = toward daylight
  const speed=direction>0?3.8:3.2;
  const previous=s.depth;
  const initial=direction*s.velocity>0?Math.abs(s.velocity):.55;
  const rate=Math.min(speed,initial+dt*6);
  s.depth=limit(previous-direction*rate*Math.min(dt,.1),0,bottom);
  if(direction>0 && s.depth<.05)s.depth=0;
  s.velocity=direction && s.depth!==previous?direction*rate:0;
  if((s.depth===0 && direction>0) || (s.depth===bottom && direction<0 && !s.target))s.cruise=0;
  s.diving=s.depth>0;
}
export const gates=[{x:-6,z:23},{x:3,z:36}];
export function passGate(state,s) {
  if(!s.diving)return null;
  const i=gates.findIndex(g=>Math.hypot(g.x-s.x,g.z-s.z,bedDepth(g.z)-2-s.depth)<1.1);
  if(i<0 || state.gates&(1<<i))return null;
  return {...state,gates:(state.gates&3)|(1<<i),stamps:state.stamps+30};
}
export function swimPoint(x,z){
  z=limit(z,6,39);
  // Stay west of the sandbar until clear of both the pier and the fishing islands.
  return [limit(x,-10-limit(z-11,0,6),1+limit(z-11,0,6)*2),z];
}
export const relics=[
  {x:-2,z:9,name:'潮音贝'}, {x:-6,z:13,name:'月光珠'}, {x:.4,z:15,name:'沉船罗盘'},
];
export function nearRelic(item,s){
  return item && s.diving && Math.hypot(item.x-s.x,item.z-s.z)<1.45 && Math.abs(diveLimit(item.z)-s.depth)<=1;
}
export function collectRelic(state,index,swimmer) {
  const mask=state.reefMarks&7;
  if(mask&(1<<index) || !nearRelic(relics[index],swimmer))return null;
  return {...state,reefMarks:mask|(1<<index)};
}
export function screenMotion(steer,thrust,yaw){
  return [steer*Math.cos(yaw)-thrust*Math.sin(yaw),-steer*Math.sin(yaw)-thrust*Math.cos(yaw)];
}
export function swimStep(s,dt,yaw,controls) {
  const steer=controls.stickX||controls.steer,thrust=controls.thrust||controls.stickY||0;
  let [dx,dz]=screenMotion(steer,thrust,yaw);
  if(steer||thrust)s.target=null;
  else if(s.target) {
    dx=s.target[0]-s.x;dz=s.target[1]-s.z;
    if(Math.hypot(dx,dz)<.02)s.target=null;
  }
  const length=Math.hypot(dx,dz);
  if(!length)return;
  const speed=s.target?1:Math.min(length,1);
  const step=Math.min(length,dt*speed*(s.z>16?4.4:2.85))/length;
  s.h=Math.atan2(dx,dz);
  [s.x,s.z]=swimPoint(s.x+dx*step,s.z+dz*step);
}
export const floorNames=['公会大厅','藏书阁','潮钟工坊','观星台'];
export const courtStations=[
  {name:'商会柜台',x:-2.1,z:.95,note:'用 1 枚重复卡回赠的封蜡，换 12 张邮票。'},
  {name:'海图档案室',x:0,z:-1.65,note:'潮汐表藏在柜底，抄下第一枚航印。'},
  {name:'钟楼书房',x:2.1,z:.9,note:'钟楼保存着第二枚航印。找齐两枚，领 50 邮票。'},
  {name:'潮汐祭坛',x:0,z:.55,note:'献上三件海底遗珍，点亮潮汐之心，领取 100 邮票。'},
  {name:'翻阅星谱',floor:1,x:-1.65,z:-.45,note:'星谱里藏着一枚星盘齿轮。'},
  {name:'修复潮钟',floor:2,x:1.65,z:-.45,note:'装入藏书阁的齿轮，校准潮钟。'},
  {name:'点亮星图',floor:3,x:0,z:.65,note:'潮钟校准后，转动星仪，领取 100 邮票。'},
].map(s=>({...s,x:s.x*hallScale.x,z:s.z*hallScale.z}));
export function courtAction(state,index) {
  if(index>=4 && index<=6){
    const step=index-4, progress=state.towerStep||0;
    if(progress>step)return {message:'这里的探索已完成。'};
    if(progress<step)return {message:progress?'先到三楼修复潮钟。':'先到二楼翻阅星谱。'};
    return {state:{...state,towerStep:step+1,stamps:state.stamps+(step===2?100:0)},
      message:['找到星盘齿轮，去三楼修复潮钟。','潮钟开始转动，登顶点亮星图。','星图已点亮！+100 邮票。'][step]};
  }
  if(index===3) {
    if(state.reefLit)return {message:'潮汐之心已经点亮。'};
    if((state.reefMarks&7)!==7)return {message:'从栈桥下水潜入珊瑚湾，找齐三件遗珍。'};
    return {state:{...state,reefLit:true,stamps:state.stamps+100},message:'点亮潮汐之心！+100 邮票。'};
  }
  if(index===0) {
    if(state.wax<1) return {message:'没有封蜡。拆包收录重复卡时会得到封蜡。'};
    return {state:{...state,wax:state.wax-1,stamps:state.stamps+12},message:'交易完成：−1 封蜡，+12 邮票。'};
  }
  if(index!==1 && index!==2) return null;
  const before=(Number(state.courtMarks)||0)&3, after=before|(1<<(index-1));
  if(before===after) return {message:'这枚航印已拓过。'};
  return {state:{...state,courtMarks:after,stamps:state.stamps+(after===3?50:0)},
    message:after===3?'两枚航印已集齐，航海公会奖励 +50 邮票。':'获得第一枚航印，再去另一处找找。'};
}

export const createFleet=()=>[
  {x:-7,z:8,h:1,route:[[-11,10],[-18,10],[-18,15],[-6,11]]},
  {x:8,z:7,h:0,route:[[12,12],[22,8],[23,6],[23,-6],[21,-7],[21,6],[12,7]]},
  {x:-1,z:12,h:0,route:[[-2,17],[12,18],[9,13],[0,14]]},
  {x:0,z:6.3,h:0,player:true},
].map(v=>({...v,leg:0}));
// Intersect the actual mountain mesh with the water plane. The convex hull is
// sampled once, keeping both the shallows and per-frame hull checks inexpensive.
export function waterlineCoast(geometry,matrix,level=.035,samples=128) {
  const position=geometry.attributes.position,index=geometry.index,e=matrix;
  const vertex=i=>{
    const j=(index?index.array[i]:i)*3;
    const x=position.array[j],y=position.array[j+1],z=position.array[j+2];
    return [e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]];
  };
  const points=[],count=index?index.count:position.count;
  for(let i=0;i<count;i+=3) {
    const triangle=[vertex(i),vertex(i+1),vertex(i+2)];
    for(let j=0;j<3;j++) {
      const a=triangle[j],b=triangle[(j+1)%3];
      if((a[1]<level)===(b[1]<level) || a[1]===b[1])continue;
      const t=(level-a[1])/(b[1]-a[1]);
      points.push([a[0]+(b[0]-a[0])*t,a[2]+(b[2]-a[2])*t]);
    }
  }
  const unique=[...new Map(points.map(p=>[p.map(v=>v.toFixed(6)).join(','),p])).values()]
    .sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const lower=[],upper=[];
  for(const p of unique){while(lower.length>1&&cross(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p);}
  for(const p of [...unique].reverse()){while(upper.length>1&&cross(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p);}
  const hull=lower.slice(0,-1).concat(upper.slice(0,-1)),x=e[12],z=e[14],radii=new Float64Array(samples);
  for(let i=0;i<samples;i++) {
    const angle=i*tau/samples,dx=Math.cos(angle),dz=Math.sin(angle);
    let radius=Infinity;
    for(let j=0;j<hull.length;j++) {
      const a=hull[j],b=hull[(j+1)%hull.length],ax=a[0]-x,az=a[1]-z,ex=b[0]-a[0],ez=b[1]-a[1];
      const denominator=dx*ez-dz*ex;
      if(Math.abs(denominator)<1e-9)continue;
      const t=(ax*ez-az*ex)/denominator,u=(ax*dz-az*dx)/denominator;
      if(t>0&&u>=-1e-8&&u<=1+1e-8)radius=Math.min(radius,t);
    }
    radii[i]=radius;
  }
  return {x,z,sx:1,sz:1,outline:angle=>{
    const at=((angle%tau+tau)%tau)/tau*samples,i=Math.floor(at),t=at-i;
    return radii[i]*(1-t)+radii[(i+1)%samples]*t;
  }};
}
export function navigable(x,z,coasts,radius=1.18) {
  if(Math.abs(x)>60 || Math.abs(z)>60) return false;
  if(z>28.4 && z<homesteadDock.z+radius && Math.abs(x-homesteadDock.x)<.48+radius)return false;
  return coasts.every(c=>{
    const dx=(x-c.x)/c.sx,dz=(z-c.z)/c.sz;
    return Math.hypot(dx,dz)>c.outline(Math.atan2(dz,dx))+radius/Math.min(c.sx,c.sz);
  });
}
export function stepFleet(fleet,dt,water,helm={},yaw=0) {
  dt=limit(dt,0,.10);
  for(const b of fleet) {
    if(b.player && !helm.active) continue;
    const dest=b.player?helm.target:b.route[b.leg];
    const dx=dest?dest[0]-b.x:0,dz=dest?dest[1]-b.z:0;
    const dist=Math.hypot(dx,dz);
    if(!b.player && dist<1) b.leg=(b.leg+1)%b.route.length;
    const stick=b.player && Math.hypot(helm.stickX||0,helm.stickY||0);
    const manual=b.player && (stick || helm.thrust || helm.steer);
    let speed=b.player?(manual?(helm.thrust||0)*3.4:dest&&dist>.35?2.6:0):.98;
    if(stick){
      const [sx,sz]=screenMotion(helm.stickX,helm.stickY,yaw);
      const turn=Math.atan2(sx,sz)-b.h;
      const delta=Math.atan2(Math.sin(turn),Math.cos(turn));
      b.h+=limit(delta,-dt*3.7,dt*3.7);
      // Pivot before accelerating so an abrupt reversal never drives into a pier.
      speed=(helm.thrust||stick)*3.4*Math.max(0,Math.cos(delta));
    }else if(manual) b.h+=(helm.steer||0)*dt*1.65;
    else if(dest && dist>.2) {
      const delta=Math.atan2(Math.sin(Math.atan2(dx,dz)-b.h),Math.cos(Math.atan2(dx,dz)-b.h));
      b.h+=limit(delta,-dt*1.4,dt*1.4);
    }
    b.blocked=false;
    if(!speed) continue;
    // A conservative hull radius covers the bow even while a ship is turning in place.
    let moved=false;
    for(const offset of (manual?[0]:[0,.45,-.45,.94,-.94,1.45,-1.45])) {
      const dir=b.h+offset, x=b.x+Math.sin(dir)*speed*dt,z=b.z+Math.cos(dir)*speed*dt;
      const safe=(px,pz)=>water(px,pz) && fleet.every(other=>other===b || Math.hypot(other.x-px,other.z-pz)>=2.72);
      if(!safe(x,z) || (!manual && !safe(x+Math.sin(dir)*.42,z+Math.cos(dir)*.42))) continue;
      b.x=x;b.z=z;b.h+=offset*Math.min(1,dt*3);moved=true;break;
    }
    if(!moved) {
      b.blocked=true;
      if(!b.player) b.leg=(b.leg+1)%b.route.length;
    }
  }
}

// Pick a destination, turn toward it, then make a new decision on arrival or timeout.
export function wander(a,dt,pick,speed) {
  a.ttl=(a.ttl||0)-dt;
  if(!a.goal || a.ttl<=0 || Math.hypot(a.goal[0]-a.x,a.goal[1]-a.z)<.38) {
    a.goal=pick(a);a.ttl=5+Math.random()*7;
  }
  const desired=Math.atan2(a.goal[0]-a.x,a.goal[1]-a.z);
  const turn=Math.atan2(Math.sin(desired-a.h),Math.cos(desired-a.h));
  a.h+=limit(turn,-dt*2.1,dt*2.1);
  a.x+=Math.sin(a.h)*dt*speed;a.z+=Math.cos(a.h)*dt*speed;
}
