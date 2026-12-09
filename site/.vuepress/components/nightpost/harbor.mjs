import * as T from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { initial, paths, stops } from './harbor-layout.mjs';
import { makeWater } from './harbor-water.mjs';
import { createWildlife } from './harbor-wildlife.mjs';

export function makeScene(root) {
  const layer = root.querySelector('.harbor-scene');
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x101b31, 1);
  renderer.outputEncoding = T.sRGBEncoding;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(41,1,.12,115);
  const lamp = new T.HemisphereLight(0xb4d3ff, 0x4d3146, 1.27);
  scene.add(lamp);
  const key = new T.DirectionalLight(0xffdfa8, 1.28);
  key.position.set(-5, 8, 4);
  scene.add(key);
  const rim = new T.DirectionalLight(0x9edcff, .43);
  rim.position.set(4, 3, -8);
  scene.add(rim);

  const cache = new Map();
  function mat(color, emit = 0, opacity = 1) {
    const name = [color, emit, opacity].join(':');
    if (!cache.has(name)) cache.set(name, new T.MeshStandardMaterial({
      color: new T.Color(color).convertSRGBToLinear(),
      emissive: emit ? new T.Color(color).convertSRGBToLinear() : 0,
      emissiveIntensity: emit, roughness: .88,
      transparent: opacity < 1, opacity, depthWrite: opacity === 1,
    }));
    return cache.get(name);
  }
  const timber = mat(0x744d3a), ochre = mat(0xb18860), post = mat(0x5a3b30);
  const plaster = mat(0xbf9d79), jade = mat(0x286167), redRoof = mat(0x683948), blueRoof = mat(0x274e66);
  const lit = mat(0xffbe67, .92), mint = mat(0xa5eee2, .62);
  const no = mat(0x101a21,.38, .34);
  const unitBox = new T.BoxGeometry(1,1,1);
  function box(parent, material, x,y,z, w,h,d) {
    const mesh = new T.Mesh(unitBox, material);
    mesh.position.set(x,y,z); mesh.scale.set(w,h,d);
    parent.add(mesh);
    return mesh;
  }
  function geom(parent, geometry, material, x,y,z) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x,y,z); parent.add(mesh);
    return mesh;
  }
  function group(parent,x,y,z) {
    const g = new T.Group(); g.position.set(x,y,z); parent.add(g); return g;
  }
  function cyl(parent, material, x,y,z, r1,r2,h,n=9) {
    return geom(parent, new T.CylinderGeometry(r1,r2,h,n),material,x,y,z);
  }
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const painting = canvas.getContext('2d');
  const shine = painting.createRadialGradient(32,32,0,32,32,32);
  shine.addColorStop(0,'rgba(255,255,255,.9)');
  shine.addColorStop(.18,'rgba(255,255,255,.43)');
  shine.addColorStop(1,'rgba(255,255,255,0)');
  painting.fillStyle = shine; painting.fillRect(0,0,64,64);
  const glowMap = new T.CanvasTexture(canvas);
  function glow(parent, x,y,z, size, color, opacity) {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map: glowMap, color, opacity, transparent:true,
      blending:T.AdditiveBlending, depthWrite:false }));
    sprite.position.set(x,y,z); sprite.scale.set(size,size,1); parent.add(sprite); return sprite;
  }
  const coasts=[];

  function island(x,z, sx,sz, top, variant) {
    const base = group(scene,x,0,z);
    const outline=angle=>1.11*(1+.075*Math.sin(angle*3+variant)+.049*Math.cos(angle*7+variant));
    coasts.push({x,z,sx,sz,outline});
    const ringSize=32, points=[], colors=[], indices=[];
    const layers=[[1.24,-.22,0x35566b],[1.10,.09,0xd3ae7e],[.98,.24,0xa99875],[.96,.58,0x697677],[.86,top,variant===0?0x989f62:0x719e78],[.56,top+.018,0xb5aa76],[0,top+.018,0xb9a97a]];
    for(let r=0;r<layers.length;r++) for(let i=0;i<ringSize;i++) {
      const [radius,y,tint]=layers[r], angle=i*2*Math.PI/ringSize;
      const wobble=1+.075*Math.sin(angle*3+variant)+.049*Math.cos(angle*7+variant);
      const height=r>=4?0: .078*Math.sin(angle*9+variant+r*.4);
      points.push(Math.cos(angle)*wobble*radius*sx,y+height,Math.sin(angle)*wobble*radius*sz);
      const shade=r>=5?1: r===4?.95+.045*Math.sin(angle*11+r):.83+.15*Math.sin(angle*11+r);
      const color=new T.Color(tint).convertSRGBToLinear().multiplyScalar(shade);
      colors.push(color.r,color.g,color.b);
      if(r>0) {
        const a=(r-1)*ringSize+i,b=(r-1)*ringSize+(i+1)%ringSize;
        indices.push(a,a+ringSize,b,b,a+ringSize,b+ringSize);
      }
    }
    const terrain=new T.BufferGeometry();
    terrain.setAttribute('position',new T.Float32BufferAttribute(points,3));
    terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3)); terrain.setIndex(indices);terrain.computeVertexNormals();
    geom(base,terrain,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}),0,0,0);
    for(let i=0;i<17;i++) {
      const a = i * 2.399 + variant, r = i % 2 ? 1.04 : .94;
      const rock=geom(base,new T.DodecahedronGeometry(.12+(i%5)*.044,0),mat(i%2?0x526777:0x849394),Math.cos(a)*sx*r,.16+(i%3)*.065,Math.sin(a)*sz*r);
      rock.scale.set(1.32,.67,1); rock.rotation.set(a,.55,a*.5);
    }
    return base;
  }
  // One continuous walkable landmass, with the smaller outer islets as scenery.
  const mainland=island(0,-1.65,9.0,5.0,.62,3);
  island(-11.0,0,1.35,1.09,.42,4);
  island(10.5,-6.4,1.6,1.43,.48,5);
  island(3.8,9.4,1.12,.92,.38,6);
  function roof(parent, y, w,d,h, material) {
    // A curved four-sided hip roof, with lifted eaves and a narrow ridge.
    const rings = [[.50,.50,0],[.33,.32,h*.31],[.20,.14,h*.74],[.14,.024,h]];
    const vertices = [], indices = [];
    const n = 8;
    for (const [rx,rz,ry] of rings) {
      for(let side=0;side<4;side++) for(let i=0;i<n;i++) {
        const f = i/n, corner = Math.pow(Math.abs(2*f-1),3);
        const x = [-1+2*f,1,1-2*f,-1][side], z = [1,1-2*f,-1,-1+2*f][side];
        vertices.push(x*rx*w, y+ry+corner*h*.24*(1-ry/h), z*rz*d);
      }
    }
    const m = n*4;
    for(let r=0;r<3;r++) for(let i=0;i<m;i++) {
      const a=r*m+i,b=r*m+(i+1)%m;
      indices.push(a,b,b+m,a,b+m,a+m);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3)); geo.setIndex(indices); geo.computeVertexNormals();
    const cap = geom(parent,geo,material,0,0,0); cap.material.side = T.DoubleSide;
    box(parent,ochre,0,y+h+.025,0,w*.31,.05,.07);
    for(const x of [-1,1]) for(const z of [-1,1]) {
      const tip = box(parent,ochre,x*w*.475,y+h*.20,z*d*.48,.16,.052,.075);
      tip.rotation.z=x*.36;
    }
  }
  function lantern(parent,x,y,z, scale=1, hue=0xff9b48) {
    box(parent,post,x,y+.13*scale,z,.028*scale,.24*scale,.028*scale);
    const l = cyl(parent,mat(hue,.83),x,y,z,.105*scale,.087*scale,.17*scale,7);
    l.rotation.y = Math.PI/7;
    box(parent,post,x,y-.10*scale,z,.14*scale,.033*scale,.14*scale);
    glow(parent,x,y,z,.58*scale,hue,.43);
  }
  function pavilion(parent,x,y,z,s,color,tall=false) {
    const b = group(parent,x,y,z); b.scale.setScalar(s);
    box(b,ochre,0,.08,0,1.66,.16,1.36);
    box(b,plaster,0,.52,0,1.30,.78,1.07);
    for(const xx of [-.57,0,.57]) {
      for(const zz of [-.53,.53]) box(b,timber,xx,.50,zz,.07,.84,.07);
    }
    for(const xx of [-.28,.28]) {
      box(b,lit,xx,.53,.547,.39,.42,.023);
      box(b,timber,xx,.53,.565,.025,.42,.023);
      box(b,timber,xx,.58,.565,.38,.025,.023);
    }
    box(b,lit,.66,.5,.09,.023,.36,.53);
    roof(b,.89,1.92,1.67,.39,color);
    if(tall) {
      box(b,plaster,0,1.36,0,.81,.49,.69);
      box(b,lit,0,1.40,.355,.43,.28,.025);
      roof(b,1.59,1.29,1.12,.29,color);
    }
    for(const xx of [-.70,.70]) lantern(b,xx,.76,.67,.68);
    return b;
  }
  function pine(parent,x,y,z,s) {
    const tree=group(parent,x,y,z); tree.scale.setScalar(s);
    cyl(tree,post,0,.42,0,.028,.055,.83,5);
    const green=mat(0x29585e), tip=mat(0x38706c);
    for(let i=0;i<3;i++) {
      const cone=cyl(tree,i===2?tip:green,i*.04,.41+i*.19,0,.04,.29-i*.055,.30,7);
      cone.rotation.z=-.12;
    }
  }
  const town=island(-5.1,-.7,2.35,1.87,.79,0);
  const mountain=island(0,-4.3,2.26,1.74,.79,1);
  const shore=island(5.15,-.05,2.16,1.83,.79,2);
  const sea=makeWater(coasts);scene.add(sea.mesh);
  pavilion(town,-.06,.78,-.43,1.08,redRoof,true);
  pavilion(town,-1.32,.71,.36,.57,redRoof);
  pavilion(town,1.29,.72,.24,.59,jade);
  for(const [x,z] of [[-.96,-1.07],[1.36,-.66],[.82,1.05]]) pine(town,x,.74,z,.85);
  const terrace=cyl(mountain,mat(0x4a6b7a),0,1.05,-.29,1.25,1.63,.59,8);
  terrace.scale.z=.78;
  pavilion(mountain,0,1.34,-.55,1,blueRoof,true);
  for(const [x,z,s] of [[-1,.16,1],[1.11,.06,.91],[1.24,-.63,.76],[-1.57,-.2,.8]]) pine(mountain,x,.81,z,s);
  for(let i=0;i<5;i++) box(mountain,mat(0x779a9b),0,.82+i*.089,.99-i*.16,.87,.13,.31);
  pavilion(shore,-1.0,.72,.11,.56,jade);
  pine(shore,-1.08,.79,-.82,.92); pine(shore,.76,.78,.73,.79);
  const lighthouse=group(shore,.47,.75,-.56);
  cyl(lighthouse,ochre,0,.08,0,.53,.60,.16,9);
  cyl(lighthouse,mat(0xd2bc93),0,.76,0,.28,.42,1.40,9);
  cyl(lighthouse,mat(0x934e48),0,.86,0,.338,.354,.22,9);
  cyl(lighthouse,mat(0x934e48),0,1.26,0,.298,.319,.17,9);
  cyl(lighthouse,post,0,1.51,0,.39,.34,.13,10);
  cyl(lighthouse,lit,0,1.68,0,.235,.235,.34,10);
  cyl(lighthouse,redRoof,0,1.94,0,.05,.42,.28,10);
  glow(lighthouse,0,1.72,0,2.4,0xffc16e,.65);
  const rotatingLight=group(lighthouse,0,1.72,0);
  const beam=new T.ShaderMaterial({ transparent:true, depthWrite:false, side:T.DoubleSide,
    uniforms:{}, vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 u;void main(){ float a=pow(max(0.,1.-u.y),1.4)*pow(max(0.,1.-abs(u.x-.5)*2.),1.4);gl_FragColor=vec4(1.,.82,.52,a*.23);}' });
  const rays=new T.BufferGeometry();
  rays.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-1.7,-.46,9,1.7,-.46,9],3));
  rays.setAttribute('uv',new T.Float32BufferAttribute([.5,0,0,1,1,1],2));
  geom(rotatingLight,rays,beam,0,0,0);
  for(let i=0;i<5;i++) lantern(town, -1.41+i*.67,.99,1.19,.69,0xf7a64e);
  for(let i=0;i<3;i++) lantern(shore, -.76+i*.57,.97,1.02,.67,0x98d8ca);
  function booth(parent,x,z, color, angle=0) {
    const stand=group(parent,x,.80,z);stand.rotation.y=angle;
    for(const xx of [-.36,.36]) for(const zz of [-.24,.24]) box(stand,timber,xx,.37,zz,.048,.74,.048);
    box(stand,ochre,0,.31,0,.73,.10,.52);
    for(let n=0;n<7;n++) {
      const cloth=box(stand,n%2?plaster:color,(n-3)*.118,.72,0,.118,.052,.71);
      cloth.rotation.x=-.24;
    }
    for(let n=0;n<5;n++) cyl(stand,mat(n%2?0xc88949:0xa56845),-.25+n*.13,.397,.02,.064,.047,.075,7);
  }
  booth(town,-1.3,.83,redRoof,.22); booth(town,.93,.96,jade,-.13);
  booth(shore,-.92,.76,blueRoof,.3);
  const greens=[mat(0x47754a),mat(0x749251),mat(0xc88778)];
  const road=mat(0xd9b788);
  for(const [x,z,w,d] of [[0,-1.0,1.18,5.1],[-2.6,.05,4.5,.91],[2.7,.27,4.6,.91],[-4,-2.3,1.05,3.8],[4.1,-2.4,1.05,3.9],[0,-4.0,9.2,.86]]) {
    box(mainland,road,x,.65,z+1.65,w,.039,d);
  }
  for(const [x,z,s,color] of [[-3.45,-1.6,.75,jade],[-6.6,-2.25,.77,redRoof],[2.1,-2.6,.62,redRoof],[3.2,-5,.76,blueRoof],[6.05,-3.4,1.03,jade],[-2.4,-4.65,.77,redRoof],[.1,-1.25,.64,jade]]) {
    pavilion(mainland,x,.63,z+1.65,s,color);
  }
  for(let n=0;n<40;n++) {
    const a=n*2.399,x=Math.sin(a)*(2.4+n%7*.78),z=-2.55+Math.cos(a)*(1.8+n%5*.39);
    if(Math.abs(x)<1 || Math.abs(z+.05)<.75 || Math.abs(z+4)<.6 || (x>2.5 && x<5 && z>-3.25)) continue;
    cyl(mainland,timber,x,.89,z+1.65,.055,.082,.57,5);
    const b=geom(mainland,new T.IcosahedronGeometry(.46+n%4*.095,1),greens[n%7===0?2:n%2],x,1.3,z+1.65);
    b.scale.set(1.05,1.1+(n%3)*.16,.84);b.rotation.y=n;
  }
  for(let n=0;n<13;n++) {
    const x=-3.5+n*.57,z=-5.65+Math.sin(n*.48)*.39;
    const knoll=geom(mainland,new T.DodecahedronGeometry(1,0),mat(n%2?0x758463:0x929077),x,.56,z+1.65);
    knoll.scale.set(.74+(n%5)*.13,.97+(n%4)*.37,1.02);knoll.rotation.set(.2,n*.42,.14);
  }
  for(const [parent,variant] of [[town,0],[mountain,1],[shore,2]]) {
    for(let n=0;n<12;n++) {
      const a=n*2.399+variant, x=Math.sin(a)*(1.46+n%3*.16), z=Math.cos(a)*(1.03+n%2*.18);
      if(Math.abs(x)<.65 && z>.6) continue;
      if(n%4===0) pine(parent,x,.70,z,.46+n*.013);
      else {
        const shrub=geom(parent,new T.IcosahedronGeometry(.15+n%3*.039,0),mat(n%2?0x507a5b:0x9eaa68),x,.76,z);
        shrub.scale.set(1.3,.78,1);
      }
    }
  }
  const ranges=[[-16,-32,17,1.1],[7,-39,19,1.2],[22,-34,15,1.2]];
  for(const [rx,rz,height,size] of ranges) {
    const ridge=group(scene,rx,-1,rz);
    for(let p=0;p<5;p++) {
      const peak=geom(ridge,new T.DodecahedronGeometry(1,0),mat(p%2?0x324768:0x263652), (p-2)*2,1.3+(p%3)*.55,Math.sin(p)*1.5);
      peak.scale.set(size*(2.6+p*.2),height*(.25+(p*3%5)*.065),size*(2+p*.09));
      peak.rotation.set(.41,p*.58,.20+p*.12);
    }
  }
  scene.fog=new T.FogExp2(0x8196aa,.012);

  function pier(x1,z1,x2,z2,w=.68) {
    const length=Math.hypot(x2-x1,z2-z1), part=group(scene,(x1+x2)/2,.0,(z1+z2)/2);
    part.rotation.y=Math.atan2(x2-x1,z2-z1);
    box(part,timber,0,.55,0,w,.13,length+.14);
    for(let i=0,n=Math.max(1,Math.ceil(length/.20));i<n;i++) {
      const z=(i+.5)*length/n-length/2;
      box(part,i%4===0?ochre:timber,0,.64,z,w+.04,.045,length/n*.91);
    }
    for(let i=0,n=Math.max(1,Math.round(length));i<=n;i++) {
      const z=i*length/n-length/2;
      for(const x of [-w*.49,w*.49]) box(part,post,x,.40,z,.067,.81,.067);
    }
  }
  for(const points of paths) {
    const full=[initial,...points];
    for(let i=1;i<full.length;i++) pier(...full[i-1], ...full[i]);
  }
  box(scene,ochre,0,.59,3.36,1.58,.16,1.08);
  for(const x of [-.68,.68]) lantern(scene,x,1.14,3.63,.77);
  const moon = geom(scene,new T.SphereGeometry(1.1,18,14),new T.MeshBasicMaterial({color:0xffedcb,fog:false}),10,7,-33);
  const moonHalo=glow(scene,moon.position.x,moon.position.y,moon.position.z,7,0xffd6a1,.53);
  // The harbor's static opaque scenery is batched by material; walkers and sails stay independent.
  scene.updateMatrixWorld(true);
  const staticBatches=new Map(), retired=new Set();
  scene.traverse(mesh=>{
    if(!mesh.isMesh || !mesh.material.isMeshStandardMaterial || mesh.material.transparent) return;
    const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    geometry.deleteAttribute('uv'); // All batched materials are untextured.
    geometry.applyMatrix4(mesh.matrixWorld);
    const batch=staticBatches.get(mesh.material) || [];
    batch.push({mesh,geometry});staticBatches.set(mesh.material,batch);
  });
  for(const [material,batch] of staticBatches) {
    if(batch.length>1) {
      const geometry=mergeBufferGeometries(batch.map(item=>item.geometry));
      if(geometry) {
        for(const {mesh} of batch) { mesh.removeFromParent(); retired.add(mesh.geometry); }
        geom(scene,geometry,material,0,0,0);
      }
    }
    for(const {geometry} of batch) geometry.dispose();
  }

  function boat(color,s) {
    const craft=group(scene,0,0,0); craft.scale.setScalar(s);
    const hull=cyl(craft,mat(color),0,.18,0,.41,.30,.23,6); hull.scale.z=2.42;
    const rim=cyl(craft,ochre,0,.29,0,.40,.39,.08,6); rim.scale.z=2.43;
    box(craft,post,0,.60,.08,.076,.76,.072);
    box(craft,timber,0,.42,-.21,.52,.26,.55);
    const sailGeo=new T.BufferGeometry();
    sailGeo.setAttribute('position',new T.Float32BufferAttribute([0,1.04,.08,0,.46,.08,.15,.53,.74,0,1.04,.08,.15,.53,.74,.055,.94,.53],3));
    sailGeo.computeVertexNormals();
    const cloth=mat(color===0x764c46?0xc78b61:0xd4c39c);
    cloth.side=T.DoubleSide;
    geom(craft,sailGeo,cloth,0,0,0);
    lantern(craft,0,.44,.64,.57);
    const wake=geom(craft,new T.PlaneGeometry(.85,2.15),new T.ShaderMaterial({transparent:true,depthWrite:false,
      vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 u;void main(){float f=abs(u.x-.5);float a=exp(-abs(f-u.y*.43)*33.)*sin(3.14159*u.y);gl_FragColor=vec4(.57,.86,.84,a*.38);}' }),
      0,.012,-1.69);
    wake.rotation.x=-Math.PI/2;
    return craft;
  }
  const boats=[boat(0x764c46,1.11),boat(0x3e6067,.82),boat(0x72483b,.91)];
  const ripple=(x,z,t)=>sea.uniform.tap.value.set(x,z,t);
  const wildlife=createWildlife(scene,ripple);
  const fishingPole=group(scene,5.25,.77,2.64);
  box(fishingPole,post,.25,.65,.14,.062,1.25,.064).rotation.z=-.60;
  const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffeac8}));
  line.frustumCulled=false;scene.add(line);
  const linePoints=new T.BufferAttribute(new Float32Array(9),3);line.geometry.setAttribute('position',linePoints);
  const float=geom(scene,new T.SphereGeometry(.126,10,7),mat(0xff7649,.39),0,0,0);
  const caught=geom(scene,new T.SphereGeometry(.22,10,7),mat(0xffd49a,.22),0,0,0);caught.scale.set(1.6,.62,.55);
  let fishing='idle', landedAt=-10, castAt=-10;
  function courier(color, size, letter=false) {
    const person=group(scene,0,0,0); person.scale.setScalar(size);
    const shadow=geom(person,new T.CircleGeometry(.27,14),no,0,.012,0);
    shadow.rotation.x=-Math.PI/2;
    const body=group(person,0,0,0);
    const cloth=mat(color,letter ? .04 : 0),skin=mat(0xffd4a7), cap=mat(0xb9894d);
    const sphere=new T.SphereGeometry(1,11,8);
    geom(body,sphere,cloth,0,.35,0).scale.set(.172,.214,.128);
    geom(body,sphere,skin,0,.62,.025).scale.set(.123,.13,.102);
    cyl(body,cap,0,.706,0,.11,.19,.065,13);
    geom(body,sphere,cap,0,.721,0).scale.set(.156,.073,.139);
    for(const side of [-1,1]) {
      geom(body,sphere,cloth,side*.17,.36,.042).scale.set(.066,.123,.065);
      geom(body,sphere,skin,side*.189,.27,.061).scale.set(.04,.044,.04);
      box(body,post,side*.078,.142,0,.09,.155,.074);
      geom(body,sphere,post,side*.042,.635,.114).scale.set(.012,.014,.010);
    }
    box(body,mat(0xa25240),.08,.39,.133,.030,.27,.023).rotation.z=-.50;
    if(letter) {
      box(body,mat(0xffdca0),.16,.37,.155,.14,.11,.028);
    }
    const feet=[-.076,.076].map(x=>box(body,post,x,.084,0,.08,.153,.081));
    return {person,body,feet};
  }
  const leader=courier(0x3c9998,1.18,true), walkers=[courier(0x6cabb0,.80),courier(0xd67e70,.79)];
  const fishingKeeper=courier(0xa47845,.89), receiver=courier(0x6379ab,.91);
  function stand(h,x,y,z,heading,step=0) {
    h.person.position.set(x,y,z); h.person.rotation.y=heading;
    h.body.position.y=Math.abs(step)*.041;
    h.feet[0].position.z=step*.10; h.feet[1].position.z=-step*.10;
  }
  const mark = new T.Vector3(), look=new T.Vector3(), cameraDirection=new T.Vector3(), duskTint=new T.Color(0xf7ae79);
  const preset={home:[-.20,.68,0,-.55,1],pier:[-.46,.42,0,2.55,.37],fish:[.91,.41,6.05,3.55,.29]};
  let width=0,height=0, pose=[...preset.home], goal=[...pose], tracking=false, duskLevel=.25, duskTarget=.25, camDirty=true;
  function view(which, stopIndex) {
    tracking=which==='follow';
    if(tracking) {
      const stop=stops[stopIndex];
      goal=[stopIndex===2?.64:-.48,.40,stop.x,stop.z,.35];
    } else if(which==='site') {
      const stop=stops[stopIndex];
      goal=[stopIndex===2?.63:-.42,.43,stop.x,stop.z,.34];
    } else goal=[...(preset[which] || preset.home)];
  }
  function orbit(dx,dy) {
    tracking=false;
    const yaw=goal[0]-dx*.007;
    goal=[pose[0]+Math.atan2(Math.sin(yaw-pose[0]),Math.cos(yaw-pose[0])),
      T.MathUtils.clamp(goal[1]+dy*.004,.25,1.1),goal[2],goal[3],goal[4]];
  }
  function updateCamera(immediate, position) {
    if(tracking && position) {
      goal[2]=position[0]; goal[3]=position[1];
    }
    let moving=camDirty;
    for(let i=0;i<pose.length;i++) {
      if(Math.abs(goal[i]-pose[i])<=.001 && pose[i]===goal[i]) continue;
      pose[i]=immediate || Math.abs(goal[i]-pose[i])<.003 ? goal[i] : T.MathUtils.lerp(pose[i],goal[i],.17);
      moving=true;
    }
    if(!moving) return false;
    const [yaw,pitch,x,z,zoom]=pose;
    const distance=(width/height>=1.35?19:Math.max(20,17/(width/height)))*zoom;
    const h=distance*Math.cos(pitch);
    look.set(x,.45,z);
    cameraDirection.set(Math.sin(yaw)*h,Math.sin(pitch)*distance,Math.cos(yaw)*h);
    camera.position.copy(look).add(cameraDirection);
    camera.lookAt(look);camera.updateMatrixWorld();
    camDirty=false;
    return true;
  }
  function resize() {
    width=layer.clientWidth; height=layer.clientHeight;
    if(!width || !height) return;
    camera.aspect=width/height;
    camera.fov=camera.aspect<.8?48:41;
    camera.updateProjectionMatrix();
    camDirty=true;updateCamera(true);
    const pixels=width*height;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1,1.35,Math.sqrt(1600000/pixels)));
    renderer.setSize(width,height,false);
  }
  function project(x,y,z) {
    mark.set(x,y,z).project(camera);
    return [(mark.x*.5+.5)*width,(.5-mark.y*.5)*height];
  }
  const motes = Array.from({length:22}, (_,i) => glow(scene,0,0,0,.26+(i%3)*.10,
    i%3===0?0xb1e8f6:0xffce7a,.21));
  function render(time, position, traveling, heading, immediate) {
    if(!width || !height) return;
    const moving=updateCamera(immediate, position);
    duskLevel=immediate?duskTarget:T.MathUtils.lerp(duskLevel,duskTarget,.09);
    sea.uniform.night.value=duskLevel;
    sea.uniform.time.value=time;
    key.intensity=1.75-duskLevel*.93;
    lamp.intensity=1.28-duskLevel*.32;
    moon.material.color.set(0xffedcb).lerp(duskTint,duskLevel);
    moonHalo.material.opacity=.53-duskLevel*.19;
    const tide=Math.sin(time*.53)*.12;
    wildlife(time,duskLevel);
    rotatingLight.rotation.y=-.95+time*.38;
    for(let i=0;i<boats.length;i++) {
      const angle=time*(.093-i*.012)+i*2.2, r=3.8+i*.8, z=6.15+i*.39;
      const b=boats[i], x=Math.cos(angle)*r, dz=Math.sin(angle)*.85;
      b.position.set(x,.09+tide+.085*Math.sin(time*2+i),z+dz);
      b.rotation.set(.10*Math.sin(time*1.7+i),Math.atan2(-Math.sin(angle)*r,Math.cos(angle)*.85),.08*Math.sin(time*1.4+i));
    }
    walkers.forEach((h,i)=>{
      const x=i ? 4.95 : -4.92, z=.55+i*.45+(Math.sin(time*.58+i)*.42);
      stand(h,x,.79,z,Math.cos(time*.58+i)>=0?0:Math.PI,Math.sin(time*8+i)*.7);
    });
    const [x,z] = position;
    const onLanding=z< -3.4 ? .79 : z<1.25 && Math.abs(x)>2 ? .81 : .66;
    stand(leader,x,onLanding,z,heading,traveling?Math.sin(time*17):0);
    stand(fishingKeeper,5.35,.65,2.64,1.05,.04*Math.sin(time*2));
    stand(receiver,.43,.81,-3.15,.08,.065*Math.sin(time*2.5));
    fishingPole.visible=fishing!=='idle';
    line.visible=float.visible=fishing!=='idle' && fishing!=='ready' && fishing!=='result';
    if(line.visible) {
      const u=Math.min(1,(time-castAt)*2.7), splash=fishing==='bite'?Math.sin(time*27)*.095:Math.sin(time*4)*.025;
      float.position.set(5.7+u*1.7,.09+Math.sin(Math.PI*u)*.84+splash,2.75+u*1.68);
      linePoints.setXYZ(0,5.82,1.8,2.78);linePoints.setXYZ(1,(5.82+float.position.x)/2,.51,(2.78+float.position.z)/2);
      linePoints.setXYZ(2,float.position.x,float.position.y,float.position.z);linePoints.needsUpdate=true;
    }
    caught.visible=fishing==='result' && time-landedAt<1.7;
    if(caught.visible) {
      const u=Math.min(1,(time-landedAt)*.78);
      caught.position.set(7.35-u*1.91,.17+Math.sin(u*Math.PI)*1.66+u*.67,4.4-u*1.51);
      caught.rotation.set(time*5,time*7,time*3);
    }
    for(let i=0;i<motes.length;i++) {
      motes[i].position.set(Math.sin(i*2.39+time*.12)*(2.1+i*.26),1.28+(i%7)*.38+Math.sin(i+time*.7)*.15,-5.7+i%5*1.47);
      motes[i].material.opacity=.24+.21*Math.sin(i+time*.58);
    }
    renderer.render(scene,camera);
    return moving;
  }
  function dispose() {
    const geometries=new Set(), materials=new Set();
    scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});
    for(const g of new Set([...geometries,...retired])) g.dispose();
    for(const m of materials) m.dispose();
    sea.dispose();glowMap.dispose(); renderer.dispose();
    if(!renderer.getContext().isContextLost()) renderer.forceContextLoss();
    renderer.domElement.remove();
  }
  layer.append(renderer.domElement);
  const ray=new T.Raycaster(), ground=new T.Plane(new T.Vector3(0,1,0),0), hit=new T.Vector3();
  function inspect(x,y,time) {
    ray.setFromCamera({x:x/width*2-1,y:1-y/height*2},camera);
    if(!ray.ray.intersectPlane(ground,hit) || Math.abs(hit.x)>12 || Math.abs(hit.z)>11) return false;
    ripple(hit.x,hit.z,time);
    return [hit.x,hit.z];
  }
  function focus(x,z) { tracking=false; goal=[goal[0],.41,x,z,.29]; }
  function fish(phase,time) {
    fishing=phase;
    if(phase==='wait') { castAt=time;ripple(7.4,4.43,time); }
    if(phase==='bite') ripple(7.4,4.43,time);
    if(phase==='result') landedAt=time;
  }
  return { resize, project, render, dispose, view, orbit, inspect, focus, fish,
    zoom:ratio=>{tracking=false;goal[4]=T.MathUtils.clamp(goal[4]*ratio,.19,1.75);},
    dusk:value=>{duskTarget=value?.83:.25;}, canvas:renderer.domElement };
}
