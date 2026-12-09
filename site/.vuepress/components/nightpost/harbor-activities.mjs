export const fishSpecies = [
  { id:'silver', name:'银鳞鲹', weight:50, fight:.2, stamps:60 },
  { id:'amber', name:'金纹鯛', weight:30, fight:.4, stamps:80 },
  { id:'jade', name:'翡翠花鲈', weight:14, fight:.6, stamps:110 },
  { id:'moon', name:'月尾魟', weight:6, fight:.82, stamps:150 },
];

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

export function stepFishing(line, now, dt, holding) {
  if(line.phase==='wait' && now>=line.biteAt) {
    line.phase='bite';
    line.endAt=now+1750;
  } else if(line.phase==='bite' && now>=line.endAt) return 'missed';
  if(line.phase!=='reel') return line.phase;
  const t=(now-line.started)/1000;
  const pull=Math.max(0,Math.sin(t*2.9))**3*line.fish.fight;
  const target=(holding?.67:.23)+pull*.54;
  line.tension+=(target-line.tension)*(1-Math.exp(-dt*6));
  if(line.tension>.82) line.strain+=dt;
  else line.strain=Math.max(0,line.strain-dt*2);
  if(line.strain>=.53) return 'snapped';
  if(holding && line.tension>=.33 && line.tension<=.82) line.progress+=dt/(2.25+line.fish.fight*2);
  else if(!holding) line.progress=Math.max(0,line.progress-dt*.07);
  if(line.progress>=1) return 'landed';
  return t>21?'missed':'reel';
}
