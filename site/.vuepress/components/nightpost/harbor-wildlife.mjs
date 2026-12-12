import * as T from 'three';
import { gullWing, fishMesh } from './harbor-models.mjs';
import { fisheries, fishSpecies } from './harbor-activities.mjs';
import { dolphinTrack, dolphinWaters, wander } from './harbor-world.mjs';

export function createWildlife(scene,ripple) {
  const oval=new T.SphereGeometry(1,10,7);
  const fin=new T.ConeGeometry(1,1,5);
  const material=(color)=>new T.MeshStandardMaterial({color,roughness:.82,flatShading:true});
  const blue=material(0x547d93), pale=material(0xbedce0), white=material(0xffefe2), grey=material(0x637486);
  const ochre=material(0xe9a73b);
  function part(parent,geo,mat,x,y,z,sx,sy,sz) {
    const mesh=new T.Mesh(geo,mat);parent.add(mesh);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);return mesh;
  }
  function group(parent) { const result=new T.Group();parent.add(result);return result; }
  const birds=Array.from({length:5},(_,i)=>{
    const bird=group(scene);bird.scale.setScalar(.85+i*.085);
    part(bird,oval,white,0,0,0,.12,.085,.27);
    part(bird,oval,white,0,.02,.22,.074,.069,.10);
    part(bird,fin,ochre,0,.011,.345,.043,.13,.041).rotation.x=Math.PI/2;
    part(bird,oval,grey,0,-.016,-.23,.086,.028,.15);
    for(const side of [-1,1]) part(bird,oval,grey,side*.064,.043,.254,.013,.013,.014);
    const wings=[-1,1].map(side=>{
      const wing=gullWing(side);bird.add(wing);
      return wing;
    });
    return {bird,wings,brain:{x:-8+i*2,z:2+i,h:i},alt:3.1+i*.3};
  });
  const dolphins=dolphinWaters.flatMap(w=>Array.from({length:w.count},()=>{
    const root=group(scene), body=group(root);root.rotation.order='YXZ';
    part(body,oval,blue,0,.02,0,.27,.27,.72);
    part(body,oval,pale,0,-.12,.08,.235,.14,.54);
    part(body,oval,blue,0,0,.65,.125,.116,.29);
    part(body,fin,blue,0,.26,-.14,.12,.34,.26).rotation.x=-.32;
    for(const side of [-1,1]) part(body,oval,blue,side*.23,-.11,.09,.24,.04,.11).rotation.y=side*.64;
    const tail=group(body);tail.position.z=-.61;
    part(tail,oval,blue,0,0,-.16,.14,.10,.37);
    for(const side of [-1,1]) part(tail,oval,blue,side*.20,0,-.44,.28,.037,.15).rotation.y=side*.28;
    return {root,tail,move:dolphinTrack(w)};
  }));
  const swimmers=fishSpecies.map((species,i)=>{
    const fish=fishMesh(species);scene.add(fish);fish.scale.setScalar(.49+i%4*.065);
    const zone=fisheries.find(z=>z.id===species.zone);
    return {fish,zone,brain:{x:zone.x+2+i%3*.42,z:zone.z+1.95+i%2*.48,h:i}};
  });
  return (t,night,dt,ship,tide)=>{
    birds.forEach((b,i)=>{
      const {bird,wings,brain}=b;
      wander(brain,dt,()=>{
        if(night>.8) return [-7+i*.72,1.2+i*.36];
        if(Math.random()<.35) return [ship.x+Math.random()*4-2,ship.z+Math.random()*4-2];
        return [Math.random()*26-13,Math.random()*18-8];
      },night>.8?.75:1.85);
      const roost=night>.8 && Math.hypot(brain.x+7-i*.72,brain.z-1.2-i*.36)<2;
      b.alt+=((roost?1.55:3.4+i*.26)-b.alt)*dt;
      bird.position.set(brain.x,b.alt+.13*Math.sin(t*1.1+i),brain.z);
      bird.rotation.y=brain.h;
      bird.rotation.z=.14*Math.sin(t*1.3+i);
      wings.forEach((wing,j)=>{wing.rotation.z=(j===0?-1:1)*(.10+Math.sin(t*5.1+i)*.58*Math.max(0,Math.sin(t*.71+i)));});
    });
    dolphins.forEach((d,i)=>{
      const p=d.move(dt);
      if(p.splash) ripple(p.x,p.z,t);
      d.root.visible=p.visible;
      if(!p.visible)return;
      d.root.position.set(p.x,p.y+tide(p.x,p.z),p.z);
      d.root.rotation.set(p.tilt,p.heading,.1);
      d.tail.rotation.x=Math.sin(t*11+i)*.29;
    });
    swimmers.forEach(({fish,zone,brain},i)=>{
      const dx=brain.x-ship.x,dz=brain.z-ship.z,near=Math.hypot(dx,dz)<2.8;
      if(near){brain.goal=[brain.x+dx,brain.z+dz];brain.ttl=.65;}
      wander(brain,dt,()=>[zone.x+.9+Math.random()*3.3,zone.z+1.7+Math.random()*2.2],near?1.5:.52);
      fish.position.set(brain.x,tide(brain.x,brain.z)+.05+.026*Math.sin(t*2+i),brain.z);
      fish.rotation.y=brain.h;
      fish.rotation.z=Math.sin(t*3+i)*.13;
    });
  };
}
