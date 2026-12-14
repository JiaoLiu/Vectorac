import * as T from 'three';
import { fishMesh } from './harbor-models.mjs';
import { fishSpecies } from './harbor-activities.mjs';
import { bedDepth, gates, relics, reefFish } from './harbor-world.mjs';

// Only while crossing the waterline: composite the reef over the harbor from
// the same camera. Reuse one capped target; deeper dives draw the reef directly.
export function makeWaterline(renderer){
  const target=new T.WebGLRenderTarget(1,1);
  target.texture.encoding=renderer.outputEncoding;
  const size=new T.Vector2(),screen=new T.Scene(),camera=new T.Camera();
  const material=new T.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,
    uniforms:{reef:{value:target.texture},progress:{value:0},time:{value:0}},
    vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;uniform sampler2D reef;uniform float progress,time;
      void main(){
        float wave=.022*sin(v.x*14.+time*3.)+.009*sin(v.x*39.-time*4.);
        float d=mix(-.16,1.16,progress)-v.y+wave;
        float edge=exp(-abs(d)*42.);
        vec3 c=texture2D(reef,v+vec2(wave*.36,.014)*edge).rgb;
        float through=smoothstep(.05,.48,progress)*(1.-smoothstep(.17,.38,length((v-.5)*vec2(1.15,1.))));
        gl_FragColor=vec4(c+vec3(.26,.54,.56)*edge,max(through,smoothstep(-.11,.08,d)));
      }`,
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  quad.frustumCulled=false;screen.add(quad);
  function draw(reef,view,progress,time){
    renderer.getDrawingBufferSize(size);
    const scale=Math.min(1,1050/Math.max(size.x,size.y));
    target.setSize(Math.round(size.x*scale),Math.round(size.y*scale));
    material.uniforms.progress.value=progress;material.uniforms.time.value=time;
    const clear=renderer.autoClear;
    try{
      renderer.setRenderTarget(target);
      renderer.render(reef,view);
      renderer.setRenderTarget(null);
      renderer.autoClear=false;renderer.render(screen,camera);
    }finally{renderer.autoClear=clear;renderer.setRenderTarget(null);}
  }
  return {draw,dispose(){target.dispose();material.dispose();quad.geometry.dispose();}};
}

// Separate pass below the surface: no town, birds or distant ocean draws on a dive.
export function makeReef({geom,box,group,mat,cyl,glow}) {
  const scene=new T.Scene(), sun=new T.DirectionalLight(0xfff5db,1.35);
  sun.position.set(-4,9,1);
  scene.background=new T.Color();
  scene.fog=new T.FogExp2(0x08758c,.112);
  scene.add(sun,new T.HemisphereLight(0xcaffff,0x5faaba,1.12));
  const t={value:0},dark={value:0};
  // Looking back up: a moving ceiling of light, fading away at depth.
  const surface=new T.ShaderMaterial({side:T.BackSide,uniforms:{t,dark,water:{value:scene.background}},
    vertexShader:`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`varying vec3 w;uniform float t,dark;uniform vec3 water;
      void main(){
        vec2 p=w.xz;
        float waves=sin(2.8*p.x+sin(p.y*3.+t))+cos(p.y*4.-t*1.2+p.x)+.4*sin(p.y*13.+p.x*7.+t);
        float glint=pow(clamp(.5+.2*waves,0.,1.),4.);
        vec3 sky=mix(vec3(.22,.8,.83),vec3(.74,.98,1.),glint)*(1.-dark*.72);
        gl_FragColor=vec4(mix(sky,water,smoothstep(.4,17.,distance(cameraPosition,w))),1.);
      }`});
  geom(scene,new T.PlaneGeometry(80,86).rotateX(-Math.PI/2),surface,0,.12,22);
  const bottom=new T.PlaneGeometry(76,80,114,160).rotateX(-Math.PI/2);
  const p=bottom.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,-bedDepth(p.getZ(i)+22)+.17*Math.sin(p.getX(i)*1.7+p.getZ(i))+.1*Math.sin(p.getZ(i)*2));
  const sand=new T.ShaderMaterial({
    uniforms:{t,dark,water:{value:scene.background}},
    vertexShader:`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`varying vec3 w;uniform float t,dark;uniform vec3 water;
      void main(){
        vec2 q=w.xz*4.;
        float light=sin(q.x+sin(q.y+t))+cos(q.y+sin(q.x*.61-t*.7))+sin((q.x+q.y)*.54+t);
        float sun=.4*exp(-abs(light)*5.)+.035*sin(q.y*6.+q.x);
        float depth=clamp(w.z-13.,0.,23.)*.76;
        vec3 c=mix(vec3(.56,.78,.68),vec3(.14,.38,.49),depth/17.48)*(.77+sun+(w.y+5.+depth)*.56)*(1.-dark*.58);
        gl_FragColor=vec4(mix(c,water,smoothstep(3.,15.,distance(w,cameraPosition))),1.);
      }`,
  });
  geom(scene,bottom,sand,0,0,22);
  // Light shafts and the ripple pattern on the sand drift at different rates.
  const rays=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.AdditiveBlending,uniforms:{t,dark},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float t,dark;
      void main(){float x=v.x*145.+v.y*6.+sin(t*.45+v.x*24.);
      float a=pow(.5+.5*sin(x*.27+sin(x*.72)),4.)*(.65+.35*sin(3.*x));
      gl_FragColor=vec4(.5,1.,.94,a*v.y*.19*(1.-dark*.7));}`});
  for(let z=2;z<=42;z+=4)geom(scene,new T.PlaneGeometry(46,bedDepth(z)+2),rays,-2,-bedDepth(z)/2,z);
  // All blades share one indexed mesh; tips bend and bases stay rooted.
  const positions=[],indices=[],colors=[];
  let seed=891;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<340;i++){
    const x=rand()*38-21,z=rand()*46;
    for(let j=0;j<7;j++){
      const h=.52+rand()*1.62,k=rand()-.5,base=positions.length/3;
      for(let l=0;l<=6;l++){
        const u=l/6,width=.078*(1-u*u);
        for(const side of [-1,1]){
          positions.push(x+k*u+side*width,-bedDepth(z)-.28+h*u,z+j*.04+side*width*k*3);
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
      void main(){vec3 p=position;float h=p.y+5.28+clamp(p.z-13.,0.,23.)*.76;p.x+=.17*h*h*sin(2.*h+t*1.7+p.z);
      c=color;d=distance(cameraPosition,p);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec3 c;varying float d;uniform vec3 water;uniform float dark;
      void main(){gl_FragColor=vec4(mix(c*(1.-dark*.46),water,smoothstep(2.,13.,d)),1.);}`}),0,0,0);
  const transform=new T.Object3D();
  for(const [i,tint] of [0x3c6971,0xef816a,0xf4ab48,0xc17eb8].entries()){
    const rocks=new T.InstancedMesh(new T.DodecahedronGeometry(1),mat(tint,i?.27:0),i?210:200);
    scene.add(rocks);
    let x,z;
    for(let j=0;j<rocks.count;j++){
      if(!i || j%6===0){x=rand()*36-20;z=rand()*44;}
      const r=i?.08+rand()*.065:.26+rand()*.9;
      transform.position.set(x+(i?(j%6-3)*.12:0),-bedDepth(z),z+rand()*.28);
      transform.scale.set(r,i?.45+rand()*.67:r*.67,r);
      transform.rotation.set(rand()*.41,rand()*3,i?(3-j%6)*.3:rand());
      transform.updateMatrix();rocks.setMatrixAt(j,transform.matrix);
    }
  }
  const timber=mat(0x87503b),gold=mat(0xffbe64,.55),aqua=mat(0x4ffaff,.94),stone=mat(0x417787);
  const wreck=group(scene,-6,-bedDepth(24),24);
  wreck.rotation.set(.63,-.13,.22);
  for(let j=-3;j<=3;j++){
    const width=1.24-.075*j*j;
    box(wreck,timber,j*.81,.12,0,.79,.36,width*2);
    for(const side of [-1,1]){
      const h=j===1&&side<0?.37:1.28;
      box(wreck,timber,j*.81,h*.5,side*width,.78,h,.18);
      box(wreck,gold,j*.81,h,side*width,.8,.08,.22);
      if(h>1)cyl(wreck,stone,j*.81,.72,side*(width+.09),.18,.18,.08,10).rotation.x=Math.PI/2;
    }
  }
  cyl(wreck,timber,-.7,2,0,.08,.15,4.6).rotation.z=.19;
  box(wreck,timber,-1.26,3.44,0,2.68,.14,.14);
  for(let i=0;i<6;i++){
    const x=3+(i%2?2.45:-2.45),z=32+Math.floor(i/2)*3.1;
    const y=-bedDepth(z);
    cyl(scene,stone,x,y+2,z,.4,.58,4.5,9);
    cyl(scene,aqua,x,y+3.65,z,.47,.47,.12,9);
    box(scene,stone,x,y+4.2,z,1.32,.49,1.32);
    if(i%2)box(scene,stone,3,y+4.5,z,5.8,.36,1);
    glow(scene,x,y+3.65,z,2,0x56ffff,.72);
  }
  const rings=gates.map(({x,z})=>{
    const y=-bedDepth(z)+2;
    glow(scene,x,y,z,3,0x73ffff,.65);
    return geom(scene,new T.TorusGeometry(1.28,.084,6,32),aqua,x,y,z);
  });
  const gems=relics.map(({x,z},i)=>{
    const shrine=group(scene,x,-bedDepth(z)+.12,z);
    cyl(shrine,mat(0x255660),0,.12,0,.35,.48,.44);
    cyl(shrine,mat(0xffc561,.52),0,.35,0,.39,.39,.06);
    const jewel=group(shrine,0,.86,0);
    geom(jewel,new T.OctahedronGeometry(.25),mat([0xffb65f,0x72ffe8,0xff8f98][i],.87),0,0,0);
    geom(jewel,new T.TorusGeometry(.32,.024,6,28),mat(0xffcb58,.66),0,0,0);
    glow(jewel,0,0,0,1.9,0xffcc65,.62);
    return jewel;
  });
  const school=Array.from({length:56},(_,i)=>{
    const species=fishSpecies.find(f=>f.id===reefFish[i%reefFish.length]);
    const fish=fishMesh(species);
    scene.add(fish);fish.scale.setScalar(.6+rand()*.54);
    const zone=Math.floor(i/14);
    fish.position.set(rand()*24-14,0,rand()*10+zone*9+4);
    if(i===0)fish.position.set(-.6,-3.65,9);
    return {species,fish,target:new T.Vector3(),zone,base:1+rand()*(zone>1?6:2.5)};
  });
  const bubbles=new T.BufferGeometry(), dots=new T.Float32BufferAttribute(new Float32Array(116*3),3);
  bubbles.setAttribute('position',dots);
  const mist=new T.Points(bubbles,new T.PointsMaterial({size:.043,color:0xbdefff,transparent:true,opacity:.64,depthWrite:false}));
  mist.frustumCulled=false;scene.add(mist);
  const day=new T.Color(.035,.52,.62),night=new T.Color(.018,.135,.26),deep=new T.Color(.024,.08,.19);
  function update(time,dt,s,light,mask) {
    t.value=time;dark.value=light;
    scene.background.copy(day).lerp(night,light).lerp(deep,Math.min(1,s.depth/24));scene.fog.color.copy(scene.background);
    sun.intensity=1.35-light;
    rings.forEach((ring,i)=>{ring.material=s.gates&(1<<i)?gold:aqua;});
    gems.forEach((gem,i)=>{
      gem.visible=!(mask&(1<<i));gem.rotation.y=time*1.3;gem.position.y=.98+.14*Math.sin(time*2+i);
    });
    school.forEach(({fish,target,base,zone},i)=>{
      const p=fish.position;
      if(!target.z || Math.hypot(p.x-target.x,p.z-target.z)<.36)target.set(rand()*28-16,0,rand()*12+zone*9+3);
      const flee=Math.hypot(p.x-s.x,p.z-s.z)<1.18;
      const a=flee?Math.atan2(p.x-s.x,p.z-s.z):Math.atan2(target.x-p.x,target.z-p.z);
      const diff=a-fish.rotation.y;
      fish.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(1,dt*4);
      fish.translateZ(dt*(flee?2.05:.54+i%4*.085));
      p.y=Math.min(-.9,base-bedDepth(p.z))+.18*Math.sin(i+time*1.41);fish.rotation.z=Math.sin(time*5+i)*.09;
    });
    for(let i=0;i<dots.count;i++){
      const u=(time*.34+i*.618)%1;
      dots.setXYZ(i,s.x+(i<10?.14*Math.sin(i+time):8*Math.sin(i*75)),-s.depth+(i<10?u*4:8*u-4),
        s.z+(i<10?.13*Math.cos(time+i):8*Math.cos(i*12)));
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
