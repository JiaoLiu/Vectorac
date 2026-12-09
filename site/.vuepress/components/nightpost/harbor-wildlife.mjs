import * as T from 'three';

export function createWildlife(scene,ripple) {
  const oval=new T.SphereGeometry(1,10,7);
  const fin=new T.ConeGeometry(1,1,5);
  const material=(color)=>new T.MeshStandardMaterial({color,roughness:.82,flatShading:true});
  const blue=material(0x547d93), pale=material(0xbedce0), white=material(0xffefe2), grey=material(0x637486);
  const fishMat=new T.MeshBasicMaterial({color:0x2a7c7b,transparent:true,opacity:.55,depthWrite:false});
  function part(parent,geo,mat,x,y,z,sx,sy,sz) {
    const mesh=new T.Mesh(geo,mat);parent.add(mesh);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);return mesh;
  }
  function group(parent) { const result=new T.Group();parent.add(result);return result; }
  const birds=Array.from({length:5},(_,i)=>{
    const bird=group(scene);bird.scale.setScalar(.85+i*.085);
    part(bird,oval,white,0,0,0,.12,.085,.27);
    part(bird,oval,white,0,.02,.22,.074,.069,.10);
    const wings=[-1,1].map(side=>{
      const wing=group(bird);
      part(wing,oval,white,side*.19,0,-.02,.24,.028,.10).rotation.y=side*.24;
      part(wing,oval,grey,side*.395,-.006,-.08,.16,.024,.064).rotation.y=side*.43;
      return wing;
    });
    return {bird,wings};
  });
  const dolphins=Array.from({length:3},()=>{
    const root=group(scene), body=group(root);root.rotation.order='YXZ';
    part(body,oval,blue,0,.02,0,.27,.27,.72);
    part(body,oval,pale,0,-.12,.08,.235,.14,.54);
    part(body,oval,blue,0,0,.65,.125,.116,.29);
    part(body,fin,blue,0,.26,-.14,.12,.34,.26).rotation.x=-.32;
    for(const side of [-1,1]) part(body,oval,blue,side*.23,-.11,.09,.24,.04,.11).rotation.y=side*.64;
    const tail=group(body);tail.position.z=-.61;
    part(tail,oval,blue,0,0,-.16,.14,.10,.37);
    for(const side of [-1,1]) part(tail,oval,blue,side*.20,0,-.44,.28,.037,.15).rotation.y=side*.28;
    return {root,tail,wasAir:false};
  });
  const swimmers=Array.from({length:16},(_,i)=>{
    const fish=group(scene);
    part(fish,oval,fishMat,0,0,0,.105,.012,.225);
    part(fish,fin,fishMat,0,0,-.18,.10,.17,.009).rotation.x=-Math.PI/2;
    fish.scale.setScalar(.58+i%4*.17);
    return fish;
  });
  return (t,night)=>{
    birds.forEach(({bird,wings},i)=>{
      const a=t*.23+i*.64, x=Math.sin(a)*9.5,z=Math.cos(a)*6.6-1.9;
      bird.position.set(x,3.4+i*.33+Math.sin(a*2)*.44,z);
      bird.rotation.y=Math.atan2(Math.cos(a)*9.5,-Math.sin(a)*6.6);
      wings.forEach((wing,j)=>{wing.rotation.z=(j===0?-1:1)*Math.sin(t*6.9+i)*.57;});
    });
    dolphins.forEach((d,i)=>{
      const a=t*.27+i*.32,u=((t+i*.82)%4.9)/1.17;
      const air=u<1,x=-5+Math.cos(a)*3.5,z=7.6+Math.sin(a)*1.69;
      if(air!==d.wasAir && t>0) ripple(x,z,t);
      d.wasAir=air;d.root.visible=air;
      d.root.position.set(x,Math.sin(Math.min(u,1)*Math.PI)*1.12-.17,z);
      d.root.rotation.set((u-.5)*1.16,Math.atan2(-Math.sin(a)*3.5,Math.cos(a)*1.69),.1);
      d.tail.rotation.x=Math.sin(t*11+i)*.29;
    });
    fishMat.opacity=.66-night*.20;
    swimmers.forEach((fish,i)=>{
      const a=t*.34+i*.16;
      fish.position.set(8.1+Math.cos(a)*(2+i%4*.19),.048,2.6+Math.sin(a)*2.15+(i%3)*.24);
      fish.rotation.y=Math.atan2(-Math.sin(a),Math.cos(a));
    });
  };
}
