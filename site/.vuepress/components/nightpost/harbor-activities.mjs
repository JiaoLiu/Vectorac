export const fisheries = [
  {id:'harbor', name:'归潮港', subtitle:'港内暖流', x:5.25,z:2.64},
  {id:'pearls', name:'珍珠湾', subtitle:'蚝棚与粉珊瑚', x:-14,z:5.8},
  {id:'wind', name:'风帆屿', subtitle:'风磨与洄游鱼群', x:15.2,z:2.1},
  {id:'stars', name:'星灯岬', subtitle:'观星台外的深蓝水道', x:-13.4,z:-17.2},
];
export const SHOAL_BONUS=100;
const homeFish = [
  { id:'silver', name:'银鳞鲹', weight:50, fight:.2, stamps:60 },
  { id:'amber', name:'金纹鯛', weight:30, fight:.4, stamps:80 },
  { id:'jade', name:'翡翠花鲈', weight:14, fight:.6, stamps:110 },
  { id:'moon', name:'月尾魟', weight:6, fight:.82, stamps:150 },
];
const offshoreFish=[
  ['coral','珊瑚蝶鱼','pearls',0xff9847,'disc'], ['clown','双带小丑鱼','pearls',0xf27643,'stripe'],
  ['parrot','青衣鹦嘴鱼','pearls',0x42beb6,'disc'], ['pearlray','白点鹰魟','pearls',0x8397bc,'ray'],
  ['mackerel','蓝背鲭','wind',0x5383ae,'dart'], ['needle','青针鱼','wind',0x6cb89a,'needle'],
  ['bonito','条纹鲣','wind',0x566e9a,'stripe'], ['marlin','帆旗鱼','wind',0x5368b0,'sail'],
  ['lantern','金眼灯鱼','stars',0xe9a84c,'dart'], ['ribbon','银带鱼','stars',0x95c9d7,'needle'],
  ['violet','紫霞仙子','stars',0xc78ed1,'disc'], ['comet','流星蝠鲼','stars',0x7279ba,'ray'],
];
export const fishSpecies=[
  ...homeFish.map((f,i)=>({...f,zone:'harbor',color:[0x80b5be,0xe3ae55,0x66ad89,0x897eaa][i],form:['dart','disc','stripe','ray'][i]})),
  ...offshoreFish.map(([id,name,zone,color,form],i)=>({...homeFish[i%4],id,name,zone,color,form})),
];

export const FISH_TENSION_WARNING = .74;
const FISH_TENSION_LIMIT = .82;

export function castLine(now, random=Math.random, zone='harbor') {
  const pool=fishSpecies.filter(s=>s.zone===zone);
  if(!pool.length) throw new RangeError('未知渔场');
  let roll=random()*100;
  const fish=pool.find(species=>(roll-=species.weight)<0) || pool[pool.length-1];
  return { phase:'wait', fish, castAt:now, biteAt:now+1650+random()*1900, endAt:0, tension:.25, progress:0, strain:0 };
}

export function hookFish(line, now) {
  if(line.phase==='wait') return 'early';
  if(line.phase!=='bite' || now>=line.endAt) return 'missed';
  line.phase='reel';
  line.started=now;
  return 'hooked';
}

// Touch players need to react on every fish. Mouse and keyboard retain
// forgiving reeling for the two common species, even on a touch-capable PC.
export const requiresRelease = line => line.fish.fight >= .6 || line.reelInput !== 'desktop';

export function stepFishing(line, now, dt, holding) {
  if(line.phase==='wait' && now>=line.biteAt) {
    line.phase='bite';
    line.endAt=now+1750;
  } else if(line.phase==='bite' && now>=line.endAt) return 'missed';
  if(line.phase!=='reel') return line.phase;
  const t=(now-line.started)/1000;
  // Larger fish pull harder and longer; common desktop catches stay below yellow.
  const phase=t<.85 ? -1 : (t-.85)%(2.65-line.fish.fight*.35);
  const surge=.94+line.fish.fight*.24;
  const pulse=Math.max(0,Math.min(1,phase/.15,(surge-phase)/.18));
  const strict=requiresRelease(line);
  line.pulling=strict && phase>=0 && phase<surge;
  const target=(holding ? .56 : .20)+pulse*(strict ? .37+line.fish.fight*.15 : .08+line.fish.fight*.15);
  line.tension+=(target-line.tension)*(1-Math.exp(-dt*8));
  if(line.tension>FISH_TENSION_LIMIT) line.strain+=dt;
  else line.strain=Math.max(0,line.strain-dt*2);
  if(line.strain>=.45) return 'snapped';
  if(holding && !line.pulling && line.tension>=.33 && line.tension<=FISH_TENSION_WARNING)
    line.progress+=dt/(2.25+line.fish.fight*2);
  if(line.progress>=1) return 'landed';
  return t>21?'missed':'reel';
}
