import * as T from 'three';
import { fishMesh } from './harbor-models.mjs';
import { fishSpecies } from './harbor-activities.mjs';
import { relics, reefFish } from './harbor-world.mjs';

// Separate pass below the surface: no town, birds or distant ocean draws on a dive.
export function makeReef({geom,group,mat,cyl,glow}) {
  const scene=new T.Scene(), sun=new T.DirectionalLight(0xfff5db,1.35);
  sun.position.set(-4,9,1);
  scene.background=new T.Color();
  scene.fog=new T.FogExp2(0x08758c,.112);
  scene.add(sun,new T.HemisphereLight(0xcaffff,0x5faaba,1.12));
  const t={value:0},dark={value:0};
  const bottom=new T.PlaneGeometry(64,64,96,96).rotateX(-Math.PI/2);
  const p=bottom.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,.17*Math.sin(p.getX(i)*1.7+p.getZ(i))+.1*Math.sin(p.getZ(i)*2));
  const sand=new T.ShaderMaterial({
    uniforms:{t,dark,water:{value:scene.background}},
    vertexShader:`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`varying vec3 w;uniform float t,dark;uniform vec3 water;
      void main(){
        vec2 q=w.xz*4.;
        float light=sin(q.x+sin(q.y+t))+cos(q.y+sin(q.x*.61-t*.7))+sin((q.x+q.y)*.54+t);
        float sun=.4*exp(-abs(light)*5.)+.035*sin(q.y*6.+q.x);
        vec3 c=vec3(.56,.78,.68)*(.77+sun+(w.y+5.)*.56)*(1.-dark*.58);
        gl_FragColor=vec4(mix(c,water,smoothstep(3.,15.,distance(w,cameraPosition))),1.);
      }`,
  });
  geom(scene,bottom,sand,-3,-5,11);
  // Light shafts and the ripple pattern on the sand drift at different rates.
  const rays=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.AdditiveBlending,uniforms:{t,dark},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float t,dark;
      void main(){float x=v.x*145.+v.y*6.+sin(t*.45+v.x*24.);
      float a=pow(.5+.5*sin(x*.27+sin(x*.72)),4.)*(.65+.35*sin(3.*x));
      gl_FragColor=vec4(.5,1.,.94,a*v.y*.19*(1.-dark*.7));}`});
  for(let z=2;z<=22;z+=4)geom(scene,new T.PlaneGeometry(32,7),rays,-3,-2,z);
  // All blades share one indexed mesh; tips bend and bases stay rooted.
  const positions=[],indices=[],colors=[];
  let seed=891;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<145;i++){
    const x=rand()*24-15,z=rand()*24-1;
    for(let j=0;j<7;j++){
      const h=.52+rand()*1.62,k=rand()-.5,base=positions.length/3;
      for(let l=0;l<=6;l++){
        const u=l/6,width=.078*(1-u*u);
        for(const side of [-1,1]){
          positions.push(x+k*u+side*width,-5.28+h*u,z+j*.04+side*width*k*3);
          colors.push(.02+u*.14,.24+u*.56,.27+u*.22);
        }
        const a=base+l*2;
        if(l)indices.push(a-2,a-1,a,a,a-1,a+1);
      }
    }
  }
  const grass=new T.BufferGeometry();
  grass.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  grass.setAttribute('color',new T.Float32BufferAttribute(colors,3));grass.setIndex(indices);
  geom(scene,grass,new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms:{t,dark,water:{value:scene.background}},
    vertexShader:`uniform float t; varying vec3 c;varying float d;
      void main(){vec3 p=position;float h=p.y+5.28;p.x+=.17*h*h*sin(2.*h+t*1.7+p.z);
      c=color;d=distance(cameraPosition,p);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec3 c;varying float d;uniform vec3 water;uniform float dark;
      void main(){gl_FragColor=vec4(mix(c*(1.-dark*.46),water,smoothstep(2.,13.,d)),1.);}`}),0,0,0);
  const transform=new T.Object3D();
  for(const [i,tint] of [0x3c6971,0xef816a,0xf4ab48,0xc17eb8].entries()){
    const rocks=new T.InstancedMesh(new T.DodecahedronGeometry(1),mat(tint,i?.27:0),i?90:80);
    scene.add(rocks);
    let x,z;
    for(let j=0;j<rocks.count;j++){
      if(!i || j%6===0){x=rand()*21-14;z=rand()*22;}
      const r=i?.08+rand()*.065:.26+rand()*.9;
      transform.position.set(x+(i?(j%6-3)*.12:0),-5,z+rand()*.28);
      transform.scale.set(r,i?.45+rand()*.67:r*.67,r);
      transform.rotation.set(rand()*.41,rand()*3,i?(3-j%6)*.3:rand());
      transform.updateMatrix();rocks.setMatrixAt(j,transform.matrix);
    }
  }
  const gems=relics.map(({x,z},i)=>{
    const shrine=group(scene,x,-4.88,z);
    cyl(shrine,mat(0x255660),0,.12,0,.35,.48,.44);
    cyl(shrine,mat(0xffc561,.52),0,.35,0,.39,.39,.06);
    const jewel=group(shrine,0,.86,0);
    geom(jewel,new T.OctahedronGeometry(.25),mat([0xffb65f,0x72ffe8,0xff8f98][i],.87),0,0,0);
    geom(jewel,new T.TorusGeometry(.32,.024,6,28),mat(0xffcb58,.66),0,0,0);
    glow(jewel,0,0,0,1.9,0xffcc65,.62);
    return jewel;
  });
  const school=Array.from({length:28},(_,i)=>{
    const species=fishSpecies.find(f=>f.id===reefFish[i%reefFish.length]);
    const fish=fishMesh(species);
    scene.add(fish);fish.scale.setScalar(.6+rand()*.54);
    fish.position.set(rand()*15-11,-1.35-rand()*2.85,rand()*14+4);
    if(i===0)fish.position.set(-.6,-3.65,9);
    return {species,fish,target:new T.Vector3(),base:fish.position.y};
  });
  const bubbles=new T.BufferGeometry(), dots=new T.Float32BufferAttribute(new Float32Array(116*3),3);
  bubbles.setAttribute('position',dots);
  const mist=new T.Points(bubbles,new T.PointsMaterial({size:.043,color:0xbdefff,transparent:true,opacity:.64,depthWrite:false}));
  mist.frustumCulled=false;scene.add(mist);
  const day=new T.Color(.035,.52,.62),night=new T.Color(.018,.135,.26);
  function update(time,dt,s,light,mask) {
    t.value=time;dark.value=light;
    scene.background.copy(day).lerp(night,light);scene.fog.color.copy(scene.background);
    sun.intensity=1.35-light;
    gems.forEach((gem,i)=>{
      gem.visible=!(mask&(1<<i));gem.rotation.y=time*1.3;gem.position.y=.98+.14*Math.sin(time*2+i);
    });
    school.forEach(({fish,target,base},i)=>{
      const p=fish.position;
      if(!target.z || p.distanceTo(target)<.36)target.set(rand()*15-11,base,rand()*14+4);
      const flee=Math.hypot(p.x-s.x,p.z-s.z)<1.18;
      const a=flee?Math.atan2(p.x-s.x,p.z-s.z):Math.atan2(target.x-p.x,target.z-p.z);
      const diff=a-fish.rotation.y;
      fish.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(1,dt*4);
      fish.translateZ(dt*(flee?2.05:.54+i%4*.085));
      p.y=base+.18*Math.sin(i+time*1.41);fish.rotation.z=Math.sin(time*5+i)*.09;
    });
    for(let i=0;i<dots.count;i++){
      const u=(time*.34+i*.618)%1;
      dots.setXYZ(i,i<10?s.x+.14*Math.sin(i+time):-3+8*Math.sin(i*75),i<10?-3.55+u*4:-5+5*u,
        i<10?s.z+.13*Math.cos(time+i):11+8*Math.cos(i*12));
    }
    dots.needsUpdate=true;
    flash.visible=!!tracked && time<until;
    if(flash.visible){flash.position.copy(tracked.position);flash.material.opacity=(until-time)*.42;}
  }
  const flash=glow(scene,0,0,0,1.45,0xffe6ab,.5);
  let tracked,until=0;
  function identify(ray){
    let best=Infinity,match;
    for(const entry of school){
      const p=entry.fish.position,d=p.distanceTo(ray.origin);
      const error=ray.distanceToPoint(p)/(.3*entry.fish.scale.x+.027*d);
      if(d<12 && error<1 && error<best){match=entry;best=error;}
    }
    if(!match)return;
    tracked=match.fish;until=t.value+1.5;
    return match.species;
  }
  return {scene,identify,update};
}
