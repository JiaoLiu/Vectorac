export const fishSpecies = [
  { id:'silver', name:'银鳞鲹', weight:50, fight:.2, stamps:60 },
  { id:'amber', name:'金纹鯛', weight:30, fight:.4, stamps:80 },
  { id:'jade', name:'翡翠花鲈', weight:14, fight:.6, stamps:110 },
  { id:'moon', name:'月尾魟', weight:6, fight:.82, stamps:150 },
];

export const FISH_TENSION_WARNING = .74;
const FISH_TENSION_LIMIT = .82;

export function castLine(now, random=Math.random) {
  let roll=random()*100;
  const fish=fishSpecies.find(species=>(roll-=species.weight)<0) || fishSpecies[0];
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
