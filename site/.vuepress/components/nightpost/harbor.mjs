import * as T from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { initial, paths } from './harbor-layout.mjs';
import { stops } from './harbor-markup.mjs';
import { makeWater } from './harbor-water.mjs';
import { makeReef, makeWaterline } from './harbor-reef.mjs';
import { bedDepth, depthStep, diveSites, homesteadStep, screenMotion, setHour, shrine, swimStep, weatherAt } from './harbor-world.mjs';
import { createWildlife } from './harbor-wildlife.mjs';
import { fisheries, fishSpecies } from './harbor-activities.mjs';
import { fishMesh } from './harbor-models.mjs';
import { advanceClock, courtStations, createFleet, dolphinWaters, expeditionPoint, fortGround, hallPoint, hallScale, homesteadDock, homesteadGround, localHour, mainGround, mountainPeaks, navigable, northRoad, orchardRoad, skyAt, stepFleet, waterlineCoast } from './harbor-world.mjs';
import { createHomesteadScene } from './homestead-scene.mjs';
import { createCabin } from './cabin.mjs';
import { roomSlots } from './homestead-state.mjs';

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
    const layers=[[1.24,-.22,0x35566b],[1.10,.09,0xc3a578],[.98,.24,0x95856a],[.96,.58,0x62716c],[.86,top,variant===0?0x858f57:0x658c62],[.56,top+.018,0x839953],[0,top+.018,0x89955d]];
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
  // Postal streets stay connected. The shipping lanes lead to separate fishing islands.
  const makeGround=(g,y)=>island(g.x,g.z,g.sx,g.sz,y,g.variant);
  makeGround(mainGround,.62);
  const mainland=group(scene,0,0,-1.65); // Existing harbor streets keep their addresses.
  makeGround(fortGround,.83);
  const fortScale=group(scene,fortGround.x,.83,fortGround.z);
  fortScale.scale.set(1.88,1.42,1.72);
  const citadel=group(fortScale,0,-.83,0);
  island(-15.5,-3,1.35,1.09,.42,4);
  island(14.6,-9.2,1.6,1.43,.48,5);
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
    // Set the entrance off-centre: stepped sill, lacquered door, brass handle and a hanging shop sign.
    box(b,post,.41,.41,.565,.31,.61,.050);
    box(b,color,.41,.41,.60,.24,.54,.045);
    box(b,ochre,.48,.39,.63,.033,.052,.022);
    box(b,ochre,.41,.106,.70,.50,.085,.22);
    box(b,timber,-.31,.34,.62,.51,.09,.13);
    for(const [j,hue] of [0xcb775a,0xd7b366,0xcb775a].entries())
      cyl(b,mat(hue),-.48+j*.16,.42,.62,.058,.038,.082,6);
    box(b,timber,-.73,.85,.45,.41,.05,.055);
    box(b,jade,-.89,.68,.45,.17,.27,.044);
    box(b,ochre,-.89,.69,.48,.092,.035,.016);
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
  const offshore=fisheries.slice(1).map(({x,z},i)=>island(x,z-2.45,3.2+i*.26,2.42,.68,8+i));
  for(const m of mountainPeaks) {
    const peak=geom(scene,new T.IcosahedronGeometry(1,1),mat(m.variant%2?0x719895:0x517888),m.x,m.y,m.z);
    peak.scale.set(m.sx,m.sy,m.sz);peak.rotation.set(...m.rotation);peak.updateMatrix();
    coasts.push(waterlineCoast(peak.geometry,peak.matrix.elements));
  }
  makeGround(homesteadGround,.66);
  // The northern court and the two resource trails share the town's static batches.
  const courtGate=group(scene,shrine.x,.68,shrine.z);
  const paving=mat(0xc3ac82),granite=mat(0x526579),vermilion=mat(0x984637);
  cyl(courtGate,granite,0,.03,0,2.42,2.5,.09,12);
  cyl(courtGate,ochre,0,.085,0,1.93,1.96,.04,12);
  cyl(courtGate,jade,0,.11,0,1.82,1.84,.04,12);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    box(courtGate,lit,1.68*Math.sin(a),.14,1.68*Math.cos(a),.12,.02,.12).rotation.y=a+.78;
  }
  const arch=group(courtGate,0,0,-1.55);
  for(const side of [-1,1]){
    box(arch,vermilion,side*1.45,1.75,0,.28,3.5,.28);
    box(arch,granite,side*1.45,.22,0,.55,.44,.55);
    lantern(arch,side*2,2.65,.42,2);
    pavilion(courtGate,side*3.1,.01,-.64,1.15,redRoof,true);
    for(let i=0;i<8;i++){
      const peak=geom(scene,new T.DodecahedronGeometry(1,0),i%2?granite:mat(0x567775),
        26+side*(4.65+i*.64),.35,16.2+i*.64);
      peak.scale.set(1.32,1.2+(i*7%5)*.69,1.1);peak.rotation.y=i;
    }
    for(let i=0;i<27;i++){
      const a=(i*.061-.8),r=.79+.075*Math.sin(i*2.4);
      pine(scene,26+side*Math.cos(a)*10.6*r,.65,21.6+Math.sin(a)*9*r,.86+(i%5)*.32);
    }
    for(let i=0;i<12;i++){
      const z=19.1+i*.73;
      box(scene,paving,26+side*(1.38+.16*Math.sin(i)),.686,z,.73,.024,.62).rotation.y=Math.sin(i)*.15;
      if(i%3===0){
        const x=26+side*1.92;
        box(scene,timber,x,1.04,z,.064,.78,.064);
        lantern(scene,x,1.47,z,1.18);
      }
    }
  }
  box(arch,vermilion,0,3.15,0,4.85,.27,.34);
  box(arch,ochre,0,2.66,0,3.76,.14,.23);
  roof(arch,3.3,5.8,2.01,.78,blueRoof);
  roof(arch,4.05,3.38,1.49,.72,jade);
  box(arch,lit,0,2.94,.22,.6,.6,.1).rotation.z=.785;
  glow(arch,0,2.94,.4,2.8,0xffcb78,.8);
  const sea=makeWater(coasts);scene.add(sea.mesh);
  // Lower bailey with a gatehouse, flanking halls and an avenue up to the keep.
  for(const side of [-1,1]){
    pavilion(citadel,side*1.64,.84,-.72,.72,blueRoof);
    pavilion(citadel,side*1.62,.84,.82,.59,jade);
    for(let i=0;i<4;i++) lantern(citadel,side*.72,1.32,-.46+i*.48,.8);
  }
  const stone=mat(0x91a1a2), trim=mat(0xcac5ac), royal=mat(0x426883);
  for(const x of [-2.55,2.55]) for(const z of [-1.9,1.9]){
    cyl(citadel,stone,x,2.07,z,.57,.69,2.52,12);
    cyl(citadel,trim,x,3.3,z,.70,.59,.21,12);
    cyl(citadel,royal,x,3.97,z,.025,.78,1.22,8);
    for(const [y,r,h] of [[.97,.73,.27],[1.22,.7,.07],[2.16,.65,.105],[3.12,.64,.12],[3.45,.74,.08]])
      cyl(citadel,y===3.45?ochre:trim,x,y,z,r,r+.027,h,12);
    for(let j=0;j<8;j++){
      const bay=group(citadel,x,0,z);bay.rotation.y=j*Math.PI/4;
      box(bay,blueRoof,0,2.61,.583,.185,.55,.054);
      box(bay,lit,0,2.63,.614,.09,.38,.028);
      box(bay,trim,0,2.32,.614,.22,.065,.11);
      box(bay,trim,0,1.66,.644,.09,.83,.104);
    }
    box(citadel,ochre,x,4.72,z,.035,.47,.035);
    box(citadel,redRoof,x+.17,4.82,z,.32,.15,.032);
  }
  for(const x of [-2.55,2.55]) box(citadel,stone,x,1.54,0,.31,1.5,3.75);
  box(citadel,stone,0,1.57,-1.9,5.1,1.5,.32);
  for(const x of [-1.72,1.72]) box(citadel,stone,x,1.53,1.9,1.8,1.46,.36);
  box(citadel,trim,0,2.42,1.9,2.25,.28,.48);
  for(let i=-5;i<=5;i++) box(citadel,trim,i*.46,2.55,1.9,.27,.32,.38);
  // A tiered palace and a brass orrery rise above the outer ring of towers.
  const gold=mat(0xeaae50,.23), lacquer=mat(0xa94235), slate=mat(0x183b55);
  const keep=group(citadel,0,0,-.58);
  for(let i=0;i<4;i++){
    const y=.86+i*1.28,w=2.4-i*.43;
    box(keep,i?trim:stone,0,y+.56,0,w,1.16,w*.8);
    box(keep,gold,0,y+.11,0,w+.13,.08,w*.8+.13);
    for(let side=0;side<4;side++){
      const face=group(keep,0,y,0);face.rotation.y=side*Math.PI/2;
      const extent=side%2?w*.8:w,d=side%2?w*.5:w*.4;
      for(let j=-1;j<=1;j++){
        box(face,slate,j*extent*.31,.63,d,extent*.23,.71,.06);
        box(face,lit,j*extent*.31,.64,d+.035,extent*.15,.55,.02);
        box(face,lacquer,j*extent*.31,.64,d+.055,.032,.58,.03);
      }
      for(const s of [-1,1])box(face,lacquer,s*extent*.485,.6,d,.09,1.2,.09);
    }
    const storey=group(keep,0,y+1.12,0);
    roof(storey,-.065,w+.93,w*.8+.85,.61,gold);
    roof(storey,0,w+.95,w*.8+.87,.6,slate);
  }
  cyl(keep,gold,0,6.58,0,.018,.14,.62);
  for(const angle of [0,1.13])geom(keep,new T.TorusGeometry(.46,.036,6,32),gold,0,7,0).rotation.y=angle;
  geom(keep,new T.OctahedronGeometry(.24),mint,0,7,0);
  glow(keep,0,7,0,3,0x84fff2,.7);
  for(const side of [-1,1]){
    const x=side*1.09;
    for(let i=0;i<9;i++){
      pine(citadel,side*(3.33+.29*Math.sin(i*2)),.73,i*.43-1.72,.74+i%4*.25);
      if(i<5)pine(citadel,side*(1+i*.37),.75,2.56+.1*Math.sin(i),.64+i%3*.19);
    }
    box(citadel,trim,x,1.74,1.94,.48,1.89,.64);
    box(citadel,lacquer,x,1.96,2.28,.36,1.21,.055);
    box(citadel,gold,x,2.12,2.32,.19,.19,.05).rotation.z=.785;
    lantern(citadel,side*.72,2.02,2.31,1.22);
    for(let i=0;i<8;i++)box(citadel,trim,side*2.55,2.38,i*.44-1.53,.37,.29,.24);
  }
  roof(group(citadel,0,2.69,1.91),0,3.13,1.42,.58,slate);
  for(let i=0;i<8;i++) box(citadel,trim,0,.83-i*.016,2.0+i*.25,1.22,.085,.29);

  // Separate playable room behind the gate; no camera at the harbor can see this set.
  const floorX=i=>220+i*160;
  let roomX=floorX(0),floor=0;
  const hall=group(scene,roomX,0,0);
  box(hall,stone,0,-.18,0,7.4,.36,6.2);
  for(let i=-3;i<=3;i++) for(let j=-2;j<=2;j++)
    box(hall,(i+j)%2?trim:mat(0xb9b49f),i,.012,j, .985,.035,.98);
  box(hall,stone,0,1.18,-2.8,7.25,2.36,.32);
  for(const x of [-3.5,3.5]) {
    box(hall,stone,x,.56,0,.28,1.12,5.6);
    for(const z of [-2.5,-.5,1.6]) { cyl(hall,trim,x,1.3,z,.24,.27,2.6,8);lantern(hall,x*.92,1.55,z,1.3); }
  }
  box(hall,redRoof,0,.061,.55,.98,.025,3.4);
  for(let i=-2;i<=2;i++) {
    box(hall,royal,i*1.35,1.52,-2.57,.63,1.12,.045);
    box(hall,lit,i*1.35,1.62,-2.53,.12,.64,.02);
  }
  const counter=group(hall,-2.17,0,.26), archive=group(hall,0,0,-2.17),library=group(hall,2.45,0,-.15);
  box(counter,timber,0,.45,0,1.52,.89,.54);
  for(let i=0;i<4;i++) cyl(counter,mat(0xdcac55),-.45+i*.27,.94,-.02,.106,.09,.08,8);
  box(archive,timber,0,.47,0,1.53,.9,.55);
  box(archive,plaster,0,.95,.04,.94,.045,.37);
  for(let i=0;i<3;i++) box(library,timber,0,.30+i*.34,0,1.16,.08,.53);
  for(let i=0;i<10;i++) box(library,i%2?royal:redRoof,-.45+i*.098,.78,0,.069,.31,.32);
  // Spread the masonry, furniture and floor out without stretching props or visitors.
  for(const prop of hall.children){
    prop.position.x*=hallScale.x;prop.position.z*=hallScale.z;
    if(prop===hall.children[0] || (prop.geometry===unitBox && (
      prop.scale.x>3.3 || prop.scale.z>3 || (prop.scale.x===.985 && prop.scale.z===.98)))){
      prop.scale.x*=hallScale.x;prop.scale.z*=hallScale.z;
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const x=side*2.8,z=-3.7+i*2.4;
      cyl(hall,trim,x,1.2,z,.21,.29,2.35,10);
      cyl(hall,ochre,x,2.4,z,.37,.30,.21,10);
      lantern(hall,x*.91,1.79,z+.19,1.05);
    }
    box(hall,royal,side*4.75,.061,0,1.2,.03,4.5);
  }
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
  for(const route of [northRoad,orchardRoad]) {
    for(let i=1;i<route.length;i++) {
      const [ax,az]=route[i-1],[bx,bz]=route[i];
      const paving=box(scene,road,(ax+bx)/2,.66,(az+bz)/2,.82,.075,Math.hypot(bx-ax,bz-az)+.25);
      paving.rotation.y=Math.atan2(bx-ax,bz-az);
    }
  }
  // West orchard and east workshops make the expanded land readable at walking scale.
  for(let i=0;i<12;i++){
    const x=-9.6+(i%3)*1.13,z=-8.65+Math.floor(i/3)*1.03;
    if(Math.abs(x+7.8)<.50)continue;
    cyl(scene,post,x,.99,z,.058,.095,.69,7);
    const crown=geom(scene,new T.IcosahedronGeometry(.52,1),greens[i%3===0?2:1],x,1.58,z);
    crown.scale.set(1.13,.92,1.06);
  }
  for(const [x,z,s] of [[-5.9,-8.2,.89],[6.3,-7.5,1.12],[8.1,-6,.97],[9.4,-7.5,.78],[5.8,-9.2,.77]])
    pavilion(scene,x,.65,z,s,x<0?redRoof:jade);
  booth(scene,-8.9,-8.75,redRoof,.38);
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
  // The three harbors have distinct silhouettes even when no labels are visible.
  pier(homesteadGround.x,28.4,homesteadDock.x,homesteadDock.z-.25,.95);
  for(const x of [homesteadGround.x-.39,homesteadGround.x+.39]) lantern(scene,x,1.08,29.25,.72);
  const [pearls,wind,stars]=offshore;
  for(const [i,land] of offshore.entries()) {
    const {x,z}=fisheries[i+1];
    pier(x,z-1.24,x,z+.20,.83);
    pavilion(land,-1.32,.68,.13,.82,[jade,redRoof,blueRoof][i]);
    for(let k=0;k<8;k++) pine(land,-2.4+k*.57,.69,-1.2+.32*Math.sin(k*2),.73+k%3*.31);
    for(let k=0;k<5;k++) box(land,ochre,-1.15+k*.27,.72,1.05,.26,.055,.32);
  }
  for(let k=0;k<3;k++){
    const raft=group(pearls,1.2+k*.67,.12,2.35+k%2*.32);
    for(const x of [-.23,.23]) box(raft,timber,x,0,0,.07,.07,1.16);
    for(let i=0;i<4;i++) {
      box(raft,ochre,0,.04,i*.29-.44,.64,.055,.066);
      cyl(raft,mat(0xe29c86),.22,.10,i*.29-.44,.065,.06,.105,8);
    }
  }
  cyl(wind,plaster,.69,1.61,-.12,.49,.82,1.87,10);
  cyl(wind,redRoof,.69,2.68,-.12,.016,.70,.51,10);
  const windHub=new T.Vector3(wind.position.x+.69,2.19,wind.position.z+.48);
  cyl(stars,mat(0x747596),.58,1.03,-.14,.88,1.12,.67,12);
  geom(stars,new T.SphereGeometry(.82,16,8,0,Math.PI*2,0,Math.PI/2),blueRoof,.58,1.37,-.14);
  const brass=mat(0xe1b25e);
  for(let i=0;i<3;i++) {
    const ring=geom(stars,new T.TorusGeometry(.43,.024,5,36),brass,.58,2.42,-.14);
    ring.rotation.set(.44+i*.93,i*.76,.4);
  }
  for(let i=0;i<6;i++) lantern(stars,-1.35+i*.46,1.04,1.33,.68);
  for(const points of paths) {
    const full=[initial,...points];
    for(let i=1;i<full.length;i++) pier(...full[i-1], ...full[i]);
  }
  box(scene,ochre,0,.59,3.36,1.58,.16,1.08);
  for(const x of [-.68,.68]) lantern(scene,x,1.14,3.63,.77);
  const moon = geom(scene,new T.SphereGeometry(1.1,18,14),new T.MeshBasicMaterial({color:0xffedcb,fog:false}),10,7,-33);
  const moonHalo=glow(scene,moon.position.x,moon.position.y,moon.position.z,7,0xffd6a1,.53);
  const sun=geom(scene,new T.SphereGeometry(1.46,18,14),new T.MeshBasicMaterial({color:0xffdc87,fog:false}),0,0,0);
  const sunHalo=glow(scene,0,0,0,8,0xffb569,.58);
  // Distant banks are rendered in one batch with the rest of the static scenery.
  for(let i=0;i<9;i++){
    const a=i*2.399, x=Math.cos(a)*37,z=Math.sin(a)*36;
    if(Math.hypot(x-homesteadGround.x,z-homesteadGround.z)<15)continue;
    for(let j=0;j<4;j++) {
      const cloud=geom(scene,new T.IcosahedronGeometry(1,1),mat(0xf6ead7),x+j*1.12,6.7+i%3+(j%2)*.39,z);
      cloud.scale.set(1.7+j%2,.62+(j%3)*.21,1.03);
    }
  }
  const starGeo=new T.BufferGeometry(), starCoords=[];
  for(let i=0;i<310;i++) {
    const y=.03+.96*(i+.5)/310, span=66*Math.sqrt(1-y*y), a=i*2.39996;
    starCoords.push(Math.cos(a)*span,66*y,Math.sin(a)*span);
  }
  starGeo.setAttribute('position',new T.Float32BufferAttribute(starCoords,3));
  const skyStars=new T.Points(starGeo,new T.PointsMaterial({color:0xe1ecff,size:.145,transparent:true,depthWrite:false,fog:false}));
  scene.add(skyStars);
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
  // Separate interiors sit beyond each other's far plane. Their moving parts
  // must not be folded into the exterior's static mesh batches.
  const upper=[1,2,3].map(level=>{
    const room=group(scene,floorX(level),0,0);
    const accent=[null,redRoof,jade,royal][level];
    box(room,level===1?timber:slate,0,-.21,0,15,.4,12);
    box(room,accent,0,.02,.3,3,.05,10.4);
    for(const s of [-1,1]){
      box(room,gold,s*1.4,.06,.3,.06,.04,10.4);
      box(room,trim,s*7.16,.42,0,.2,.86,11.2);
      for(let j=-1;j<=1;j++){
        cyl(room,trim,s*6.96,1.45,j*4.8,.22,.33,3);
        lantern(room,s*6.6,2.25,j*4.8,1.7);
      }
    }
    box(room,level===3?royal:timber,0,1.7,-5.6,14.7,3.4,.3);
    return room;
  });
  const [stacks,workshop,observatory]=upper;
  upper.forEach((room,i)=>{room.visible=false;});
  for(let i=-2;i<=2;i++){
    const x=i*2.62;
    for(let row=0;row<4;row++){
      box(stacks,ochre,x,.4+row*.72,-5,2.45,.12,.65);
      for(let k=0;k<7;k++){
        const h=.36+((k+row)%3)*.09;
        box(stacks,[jade,redRoof,plaster,royal][(k+row)%4],x-1+k*.33,.47+row*.72+h/2,-4.91,.28,h,.44);
      }
    }
  }
  box(stacks,timber,-3.55,.48,-2.25,3.1,.96,1.1);
  for(const s of [-1,1])box(stacks,trim,-3.55+s*.37,1.06,-2.25,.74,.1,.88).rotation.z=s*.16;
  glow(stacks,-3.55,1.32,-2.25,2.6,0xffc972,.77);
  const wheels=[[-2,2.4,1.64],[.88,1.64,1.05],[3.44,2.25,1.32]].map(([x,y,r])=>{
    const hub=group(workshop,x,y,-3.46);
    geom(hub,new T.TorusGeometry(r,.13,6,32),gold,0,0,0);
    for(let i=0;i<12;i++){
      const spoke=group(hub,0,0,0);spoke.rotation.z=i*Math.PI/6;
      box(spoke,ochre,0,r+.13,0,.25,.28,.36);
      if(i%2===0)box(spoke,gold,0,r/2,0,.12,r,.11);
    }
    cyl(hub,lit,0,0,0,.22,.22,.32).rotation.x=Math.PI/2;
    return hub;
  });
  const starDial=group(observatory,0,1.92,-1.35);
  cyl(observatory,royal,0,.38,-1.35,1.12,1.63,.76,16);
  for(let j=0;j<3;j++)geom(starDial,new T.TorusGeometry(1.49-j*.18,.05,6,50),gold,0,0,0).rotation.set(j*.72,j*.87,0);
  geom(starDial,new T.IcosahedronGeometry(.6,1),mint,0,0,0);
  const constellation=group(observatory,0,2.5,-4.95);
  for(let i=0;i<30;i++){
    const x=Math.sin(i*76)*6.25,y=Math.cos(i*1.7)*1.78;
    geom(constellation,new T.OctahedronGeometry(.096),lit,x,y,0);
    glow(constellation,x,y,0,.94,0x8ceaff,.8);
  }
  const altar=group(hall,0,.05,.06);
  cyl(altar,royal,0,.22,0,.55,.74,.43,10);
  cyl(altar,gold,0,.49,0,.64,.59,.11,10);
  const heart=geom(altar,new T.OctahedronGeometry(.33),mint,0,1.15,0);
  const aura=glow(altar,0,1.15,0,3,0x62ffff,.82);
  for(let i=0;i<2;i++)geom(altar,new T.TorusGeometry(.54,.028,6,32),gold,0,1.15,0).rotation.y=i*1.54;
  const rotor=group(scene,windHub.x,windHub.y,windHub.z);
  for(let i=0;i<4;i++){
    const arm=group(rotor,0,0,0);arm.rotation.z=i*Math.PI/2+.45;
    box(arm,timber,0,.55,0,.05,1.15,.055);
    box(arm,plaster,.11,.77,.006,.20,.72,.035);
    for(let j=0;j<3;j++) box(arm,ochre,.11,.53+j*.20,.034,.21,.028,.022);
  }

  function boat(color,s) {
    const craft=group(scene,0,0,0); craft.scale.setScalar(s);
    const outline=new T.Shape();
    outline.moveTo(0,-1.13);outline.quadraticCurveTo(.54,-.50,.38,.69);
    outline.quadraticCurveTo(.33,.99,0,1.02);outline.quadraticCurveTo(-.33,.99,-.38,.69);
    outline.quadraticCurveTo(-.54,-.50,0,-1.13);
    const hullGeo=new T.ExtrudeGeometry(outline,{depth:.18,bevelEnabled:true,bevelSize:.058,bevelThickness:.06,bevelSegments:2,curveSegments:8});
    hullGeo.rotateX(-Math.PI/2);geom(craft,hullGeo,mat(color),0,.09,0);
    const deck=new T.ShapeGeometry(outline);deck.rotateX(-Math.PI/2);deck.scale(.90,1,.94);
    geom(craft,deck,ochre,0,.335,0);
    box(craft,post,0,.60,.08,.076,.76,.072);
    box(craft,timber,0,.42,-.21,.52,.26,.55);
    const sailGeo=new T.BufferGeometry();
    sailGeo.setAttribute('position',new T.Float32BufferAttribute([0,1.04,.08,0,.46,.08,.15,.53,.74,0,1.04,.08,.15,.53,.74,.055,.94,.53],3));
    sailGeo.computeVertexNormals();
    const cloth=mat(color===0x764c46?0xc78b61:0xd4c39c);
    cloth.side=T.DoubleSide;
    const sail=geom(craft,sailGeo,cloth,0,.01,0);sail.scale.set(1.25,1.43,1.13);
    box(craft,post,0,.97,.08,.044,1.08,.045);
    // The courier stands on the starboard aft deck. A high port-quarter
    // pennant stays clear of both the sail and the courier in the chase view.
    box(craft,post,-.27,1.015,-.73,.035,1.33,.035);
    const pennant=new T.Shape();
    pennant.moveTo(0,0);pennant.lineTo(-.46,.015);pennant.lineTo(-.35,-.105);
    pennant.lineTo(-.46,-.225);pennant.lineTo(0,-.20);pennant.closePath();
    const pennantMat=mat(0xb86155);pennantMat.side=T.DoubleSide;
    geom(craft,new T.ShapeGeometry(pennant),pennantMat,-.27,1.68,-.73);
    geom(craft,new T.SphereGeometry(.045,8,6),brass,-.27,1.71,-.73);
    for(const side of [-1,1]) {
      box(craft,jade,side*.253,.43,-.21,.025,.12,.32);
      const rail=box(craft,timber,side*.32,.39,.1,.032,.045,.96);rail.rotation.y=side*.06;
    }
    box(craft,blueRoof,0,.59,-.23,.61,.065,.61);
    lantern(craft,0,.44,.64,.57);
    const wake=geom(craft,new T.PlaneGeometry(.85,2.15),new T.ShaderMaterial({transparent:true,depthWrite:false,
      vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 u;void main(){float f=abs(u.x-.5);float a=exp(-abs(f-u.y*.43)*33.)*sin(3.14159*u.y);gl_FragColor=vec4(.57,.86,.84,a*.38);}' }),
      0,.012,-1.69);
    wake.rotation.x=-Math.PI/2;
    craft.userData.wake=wake;
    return craft;
  }
  const boats=[boat(0x764c46,1.11),boat(0x3e6067,.82),boat(0x72483b,.91),boat(0x286761,.98)];
  const fleet=createFleet(), helm={active:false,target:null,steer:0,thrust:0};
  const water=(x,z)=>navigable(x,z,coasts);
  const ripple=(x,z,t)=>sea.uniform.tap.value.set(x,z,t);
  const wildlife=createWildlife(scene,ripple);
  const fishingPole=group(scene,5.25,.77,2.64);
  box(fishingPole,post,.25,.65,.14,.062,1.25,.064).rotation.z=-.60;
  const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffeac8}));
  line.frustumCulled=false;scene.add(line);
  const linePoints=new T.BufferAttribute(new Float32Array(9),3);line.geometry.setAttribute('position',linePoints);
  const float=geom(scene,new T.SphereGeometry(.126,10,7),mat(0xff7649,.39),0,0,0);
  let caught=fishMesh(fishSpecies[0]), activeZone=fisheries[0];
  scene.add(caught);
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
  const leader=courier(0x3c9998,1.18,true);
  const streets=[[-5,.63,-3.7,.63],[-4.7,2.55,-2.3,2.55],[.17,-3.1,.17,-1.1],[2.3,2.6,4.5,2.6],[4.15,-3.5,4.15,-1.7],[-2.3,-3.91,-.8,-3.91]];
  const walkers=streets.map((_,i)=>({...courier([0x6cabb0,0xd67e70,0xc2a15e,0x638b69,0x8772a3,0xaf7762][i],.86),p:i%2,to:i%2,wait:i}));
  // Work props belong to the resident, not the street. Porters unload their
  // parcel at the pier and lantern keepers take their lamps out at dusk.
  const trades=['vendor','porter','scribe','porter','keeper','vendor'];
  walkers.forEach((w,i)=>{
    const prop=group(w.body,0,.34,.19);
    if(trades[i]==='keeper') lantern(prop,.17,-.03,0,.82);
    else if(trades[i]==='scribe'){
      box(prop,plaster,0,0,0,.30,.03,.19);
      box(prop,post,.09,.06,.01,.015,.15,.015).rotation.z=-.35;
    } else {
      box(prop,ochre,0,.03,.025,.31,.17,.21);
      box(prop,trades[i]==='porter'?plaster:jade,0,.03,.025,.054,.178,.218);
    }
    w.prop=prop;
  });
  const courtier=courier(0xdba357,1), visitor=courier(0x3c9998,1.14,true);
  stand(courtier,floorX(0)-2.18*hallScale.x,.04,-.22*hallScale.z,0);
  const avatar={x:0,z:2.05,dest:null}, captain=fleet.at(-1);
  const fishingKeeper=courier(0xa47845,.89), receiver=courier(0x6379ab,.91);
  function stand(h,x,y,z,heading,step=0) {
    h.person.position.set(x,y,z); h.person.rotation.y=heading;
    h.body.position.y=Math.abs(step)*.041;
    h.feet[0].position.z=step*.10; h.feet[1].position.z=-step*.10;
  }
  const homeModels=createHomesteadScene({T,scene,group,box,geom,cyl,mat,glow,pavilion,roof,lantern,courier,stand});
  const homeWalk={active:false,x:26,z:28.55,h:0,target:null};
  let homeData=null,exploring=false,expeditionView={kind:null,combat:null,salvageDone:false};
  const mark = new T.Vector3(), look=new T.Vector3(), cameraDirection=new T.Vector3();
  const preset={home:[-.21,.55,0,-5.65,1.58],fort:[.27,.28,2.8,-14,1.14],atlas:[-.26,.96,0,-6,2.48],pier:[-.46,.42,0,2.55,.37]};
  const swim={active:false,diving:false,x:-2,z:6.1,h:0,target:null};
  const diver=group(scene,0,0,0), suit=mat(0x193c58), yellow=mat(0xffb535);
  geom(diver,new T.SphereGeometry(.24,16,12),yellow,0,0,.32);
  geom(diver,new T.SphereGeometry(.22,14,8),jade,0,.025,.39).scale.z=.87;
  geom(diver,new T.SphereGeometry(1,12,10),suit,0,0,-.04).scale.set(.19,.17,.39);
  cyl(diver,yellow,0,.15,-.06,.095,.095,.42).rotation.x=Math.PI/2;
  const fins=[-1,1].map(side=>{
    box(diver,suit,side*.25,.03,.12,.11,.12,.4).rotation.y=side*.53;
    return box(diver,mint,side*.13,0,-.51,.17,.06,.42);
  });
  const waterlineDepth=.58;
  let reef,waterline,weather=-1,seaLevel=-1,direction=-1,swell=0;
  const drops=[];
  for(let i=0;i<960;i++){
    const x=Math.random()*26-13,y=Math.random()*24-12,z=Math.random()*26-13;
    drops.push(x,y,z,x-.08,y+.39,z);
  }
  const shower=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xb9e7ff,transparent:true,depthWrite:false}));
  const rainPos=new T.Float32BufferAttribute(drops,3);
  shower.geometry.setAttribute('position',rainPos);shower.frustumCulled=false;scene.add(shower);
  const overcast=new T.Color(.32,.43,.53);
  const hour=localHour(), initialNight=skyAt(hour).night>.5;
  const clock={wallHour:hour,worldHour:hour,hourOffset:0,skipHours:0};
  const daySky=new T.Color(0xaed9e6), nightSky=new T.Color(0x101a38);
  const dayLight=new T.Color(0xffe5b0), nightLight=new T.Color(0x829ce8);
  scene.background=daySky.clone();
  const sunset=new T.Color(0xe6a684);
  let width=0,height=0, pose=[...preset.home], goal=[...pose], tracking=false, duskLevel=+initialNight,camDirty=true;
  let lastTime=0,inside=false,aimY=2.28,targetY=2.28;
  let cabin,inCabin=false,editSlot=-1,locked=false,aiming=false;
  function crosshair(){
    const range=T.MathUtils.clamp((1.11-pose[1])*5.6+.4,.4,6);
    return {x:-Math.sin(pose[0])*range,z:-Math.cos(pose[0])*range};
  }
  const clockLabel=root.querySelector('[data-camera=sun]');
  function view(which, stopIndex) {
    const wasInside=inside;
    targetY=which==='fort'?4.42:which==='home'?2.28:which==='homestead'?.66:.45;
    inCabin=which==='cabin';editSlot=-1;
    inside=which==='court'||inCabin;exploring=which==='expedition';helm.active=which==='sail'||exploring;
    if(cabin)cabin.room.visible=inCabin;
    homeWalk.active=which==='homestead';homeModels.setActivity(helm.active?'expedition':homeWalk.active?'homestead':'roam');
    if(diver.parent!==scene)scene.add(diver);
    swim.active=which==='swim';swim.diving=false;swim.target=null;
    helm.target=null;helm.steer=helm.thrust=0;
    tracking=which==='follow';
    if(homeWalk.active){
      captain.x=homesteadDock.x;captain.z=homesteadDock.z+1.4;captain.h=0;
      Object.assign(homeWalk,{x:homesteadDock.x,z:stopIndex==='dock'?homesteadDock.z-.55:28.55,h:Math.PI,target:null});
      if(stopIndex==='door')homeWalk.z=26.55;
      goal=[.04,.61,homeWalk.x,homeWalk.z,.44];pose=[...goal];camDirty=true;
    } else if(exploring){
      captain.x=expeditionPoint.x;captain.z=expeditionPoint.z;captain.h=Math.PI;
      goal=[captain.h+Math.PI,.50,captain.x,captain.z,.56];pose=[...goal];camDirty=true;
    } else if(swim.active){
      const {x,z}=diveSites[stopIndex]||diveSites.swim;
      Object.assign(swim,{x,z,h:0,depth:0,velocity:0,cruise:0});
      diver.rotation.set(0,0,0,'YXZ');
      goal=[Math.PI,.33,swim.x,swim.z,.24];
    } else if(inside) {
      floor=inCabin?4:stopIndex??0;roomX=floorX(floor);
      upper.forEach((room,i)=>{room.visible=i+1===floor;});
      avatar.x=0;avatar.z=2.05*hallScale.z;avatar.dest=null;
      goal=[.02,floor?.52:.79,roomX,floor?0:avatar.z,floor?.84:.54];pose=[...goal];camDirty=true;
      if(inCabin){
        cabin??=createCabin({T,scene,group,box,cyl,geom,mat,glow},roomX);
        Object.assign(avatar,{x:0,z:2.85,h:Math.PI});
        goal=[.03,.69,roomX,0,.68];pose=[...goal];
      }
    } else if(helm.active) {
      goal=[captain.h+Math.PI,.50,captain.x,captain.z,.62];
      if(stopIndex==='dock'){pose=[...goal];camDirty=true;}
    } else if(tracking) {
      const stop=stops[stopIndex];
      goal=[stopIndex===2?.64:-.48,.40,stop.x,stop.z,.35];
    } else if(which==='offshore') {
      const bay=dolphinWaters.find(w=>w.offshore);
      goal=[.36,.39,bay.x,bay.z,.58];
    } else if(which==='fish') {
      activeZone=stopIndex;
      fishingPole.position.set(activeZone.x,.77,activeZone.z);
      goal=activeZone.id==='harbor'?[.34,.48,activeZone.x+.42,activeZone.z+.47,.37]
        :[-.32,.48,activeZone.x+.28,activeZone.z-.5,.51];
    } else if(which==='site') {
      const stop=stops[stopIndex];
      goal=[stopIndex===2?.63:-.42,.43,stop.x,stop.z,.34];
    } else goal=[...(preset[which] || preset.home)];
    if(wasInside && !inside) {pose=[...goal];camDirty=true;}
  }
  function orbit(dx,dy) {
    if(editSlot>=0)return;
    tracking=false;
    const yaw=goal[0]-dx*.007;
    goal=[pose[0]+Math.atan2(Math.sin(yaw-pose[0]),Math.cos(yaw-pose[0])),
      T.MathUtils.clamp(goal[1]+dy*.004,swim.active?-.85:.25,1.1),goal[2],goal[3],goal[4]];
  }
  // Move in the camera's horizontal basis, not the ship's heading. Vertical
  // screen motion covers more sea at shallow angles than in a top-down view.
  function pan(dx,dy) {
    if(!height || inside || helm.active || tracking)return;
    const [yaw,pitch]=pose;
    const distance=camera.position.distanceTo(look);
    const units=2*distance*Math.tan(camera.fov*Math.PI/360)/height;
    const right=-dx*units, forward=-dy*units/Math.max(.35,Math.sin(pitch));
    goal[2]=T.MathUtils.clamp(goal[2]+right*Math.cos(yaw)+forward*Math.sin(yaw),-30,30);
    goal[3]=T.MathUtils.clamp(goal[3]-right*Math.sin(yaw)+forward*Math.cos(yaw),-30,30);
  }
  function updateCamera(immediate, position) {
    if(tracking && position) {
      goal[2]=position[0]; goal[3]=position[1];
    }
    let moving=camDirty;
    if(aimY!==targetY) {
      aimY=immediate || Math.abs(aimY-targetY)<.005?targetY:T.MathUtils.lerp(aimY,targetY,.17);
      moving=true;
    }
    for(let i=0;i<pose.length;i++) {
      if(Math.abs(goal[i]-pose[i])<=.001 && pose[i]===goal[i]) continue;
      pose[i]=immediate || Math.abs(goal[i]-pose[i])<.003 ? goal[i] : T.MathUtils.lerp(pose[i],goal[i],.17);
      moving=true;
    }
    if(!moving) return false;
    const [yaw,pitch,x,z,zoom]=pose;
    const editing=inCabin&&editSlot>=0;
    const sidePanel=editing&&width>height;
    const distance=editing?Math.max(14.7,13.4*height/Math.max(220,width-(sidePanel?200:0))):
      inCabin?Math.max(14,14/camera.aspect)*T.MathUtils.clamp(zoom,.4,1.35):
      swim.active?T.MathUtils.clamp(zoom*15,2.9,6):
      (width/height>=1.35?19:Math.max(20,17/(width/height)))*zoom;
    const h=distance*Math.cos(pitch);
    look.set(x,swim.active?-swim.depth:aimY,z);
    if(sidePanel)look.x+=distance*Math.tan(camera.fov*Math.PI/360)*190/height;
    if(editing&&!sidePanel)look.z+=distance*Math.tan(camera.fov*Math.PI/360)*70/height;
    if(locked&&(homeWalk.active||helm.active)){
      const offset=crosshair();
      look.x+=offset.x;look.z+=offset.z;
      look.y=homeWalk.active?.82:.22;
    }
    cameraDirection.set(Math.sin(yaw)*h,Math.sin(pitch)*distance,Math.cos(yaw)*h);
    const keepInView=locked&&(homeWalk.active||helm.active)?Math.hypot(look.x-x,look.z-z)*2.45:0;
    camera.position.copy(look).addScaledVector(cameraDirection,Math.max(aiming?.86:1,keepInView/distance));
    if(swim.active){
      const immersion=T.MathUtils.smoothstep(swim.depth,0,waterlineDepth);
      // Keep the chase camera in front of the pier while it crosses the surface.
      if(camera.position.z<4.2 && z>4.2){
        const clearance=(z-4.2)/(z-camera.position.z);
        const pull=(1-clearance)*(1-T.MathUtils.smoothstep(swim.depth,1.25,3.1));
        camera.position.lerp(look,pull);
      }
      const above=Math.max(.45,Math.sin(pitch)*distance);
      const below=T.MathUtils.clamp(camera.position.y,1.15-bedDepth(camera.position.z),-.32);
      camera.position.y=T.MathUtils.lerp(above,below,immersion);
    }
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
    const dt=Math.min(.1,Math.max(0,time-lastTime));lastTime=time;
    const now=new Date();
    advanceClock(clock,localHour(now),dt,immediate);
    const day=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000;
    const front=weatherAt(clock.worldHour,day,weather);
    swell=sea.update(time,dt,front,seaLevel,direction,immediate);
    const tide=sea.height;
    const minutes=Math.floor(clock.worldHour*60),pad=n=>String(n).padStart(2,'0');
    const status=(clock.hourOffset||clock.skipHours?'预览 ':'当地 ')+pad(Math.floor(minutes/60))+':'+pad(minutes%60)+' · '+front.name;
    const dial=root.querySelector('[data-sky-toggle]');
    if(dial.textContent!==status) {
      dial.textContent=status;
      root.querySelector('[data-hour]').value=minutes;
    }
    const sky=skyAt(clock.worldHour);duskLevel=sky.night;
    const skyName=sky.twilight>.48?(clock.worldHour<12?'晨曦':'晚霞'):duskLevel>.5?'夜晚':'白天';
    const skyLabel=(duskLevel>.5?'☾ ':'☀ ')+skyName;
    if(clockLabel.textContent!==skyLabel) clockLabel.textContent=skyLabel;
    clockLabel.setAttribute('aria-pressed',String(clock.skipHours>0?skyAt(clock.worldHour+clock.skipHours).night>.5:duskLevel>.5));
    stepFleet(fleet,dt,water,helm,pose[0]);
    if(helm.active) {goal[2]=captain.x;goal[3]=captain.z;}
    if(homeWalk.active){
      homesteadStep(homeWalk,dt,pose[0],helm,homeData?.houseStage||0);
      goal[2]=homeWalk.x;goal[3]=homeWalk.z;
    }
    if(homeData)homeModels.sync(homeData,Date.now());
    const fight=expeditionView.combat;
    homeModels.update(time,dt,{activity:helm.active?'expedition':homeWalk.active?'homestead':'roam',
      ...expeditionView,captain:homeWalk.active?homeWalk:captain,tide,immediate});
    leader.person.visible=!swim.active;
    diver.visible=swim.active;
    if(swim.active) {
      swimStep(swim,dt,pose[0],helm);
      goal[2]=swim.x;goal[3]=swim.z;
      const previous=swim.depth;
      depthStep(swim,dt,helm.vertical);
      if(swim.depth!==previous)camDirty=true;
      const immersion=T.MathUtils.smoothstep(swim.depth,0,1.25);
      const floatY=T.MathUtils.lerp(tide(swim.x,swim.z)+.065,.045*Math.sin(time*2),immersion);
      diver.position.set(swim.x,floatY-swim.depth,swim.z);
      const tilt=-Math.atan(swim.velocity*.48);
      diver.rotation.x=T.MathUtils.lerp(diver.rotation.x,tilt,1-Math.exp(-dt*9));
      const turn=swim.h-diver.rotation.y;
      diver.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*12));
      const kick=swim.velocity || swim.target || helm.thrust || helm.steer || helm.stickX || helm.stickY;
      fins.forEach((fin,i)=>fin.rotation.x=Math.sin(time*7+i*Math.PI)*(kick?.65:.21));
    }
    if(inside){
      if(floor===2 && swim.towerStep>=2)wheels.forEach((wheel,i)=>wheel.rotation.z=time*(i===1?-.54:.54));
      if(floor===3){
        constellation.visible=swim.towerStep>=3;
        starDial.rotation.y=time*.64;
      }
      heart.visible=aura.visible=!!swim.lit;
      heart.rotation.y=time*1.6;
      altar.rotation.y=time*.6;
    }
    if(inCabin){
      cabin.sync(homeData.room,editSlot);
      goal[2]=roomX+(editSlot<0?avatar.x*.5:0);goal[3]=editSlot<0?avatar.z*.42:0;
    }else if(inside){goal[2]=roomX+avatar.x*(floor?.45:.82);goal[3]=floor?avatar.z*.28-1:avatar.z*.74;}
    const moving=updateCamera(immediate, position);
    if(swim.diving){
      reef??=makeReef({geom,box,group,mat,cyl,glow});
      reef.update(time,dt,swim,duskLevel,swim.mask);
      if(swim.depth>=waterlineDepth){
        if(diver.parent!==reef.scene)reef.scene.add(diver);
        renderer.render(reef.scene,camera);
        return moving;
      }
    }
    if(diver.parent!==scene)scene.add(diver);
    sea.uniform.night.value=duskLevel;
    const cloud=inside?0:front.cloud;
    scene.background.copy(daySky).lerp(nightSky,duskLevel).lerp(sunset,sky.twilight*.78).lerp(overcast,cloud*(1-.78*duskLevel));
    scene.fog.color.copy(scene.background);
    // Keep fog in the distance even when portrait framing pulls the camera back.
    const framing=Math.max(1,camera.position.distanceTo(look)/24);
    scene.fog.density=inside?.012:(.009+front.mist*.017)/framing;
    sea.uniform.horizon.value.copy(scene.background);
    sea.uniform.cloud.value=cloud;
    sea.uniform.mist.value=front.mist/framing;
    shower.visible=!inside && front.rain>0;
    if(shower.visible){
      shower.position.copy(camera.position).lerp(look,.53);
      shower.material.opacity=.24+front.rain*.4;
      shower.geometry.setDrawRange(0,2*Math.ceil(front.rain*drops.length/6));
      for(let i=0;i<rainPos.count;i+=2){
        const y=12-((drops[i*3+1]+12+time*12)%24);
        rainPos.setY(i,y);rainPos.setY(i+1,y+.39);
      }
      rainPos.needsUpdate=true;
    }
    key.color.copy(dayLight).lerp(nightLight,duskLevel);
    key.intensity=(1.40-duskLevel*.95)*(1-cloud*.68);
    lamp.intensity=1.02-duskLevel*.62;
    if(inCabin){
      scene.background.setHex(0x10252c);
      lamp.intensity=1.23;key.intensity=1.25;key.color.copy(dayLight);
    }
    lit.emissiveIntensity=.07+duskLevel*1.9;
    skyStars.material.opacity=duskLevel*duskLevel*.93*(1-cloud);
    rotatingLight.visible=duskLevel>.4;
    rotor.rotation.z=time*.48;
    sun.position.set(36*Math.cos(sky.angle),27*sky.elevation,-30);
    moon.position.set(-sun.position.x,-sun.position.y,-29);
    key.position.set(sun.position.x*(1-2*duskLevel),5+Math.abs(sun.position.y),-8);
    sunHalo.position.copy(sun.position);moonHalo.position.copy(moon.position);
    sun.visible=sunHalo.visible=sun.position.y>-.8 && cloud<.6;
    moon.visible=moonHalo.visible=moon.position.y>-.8 && cloud<.6;
    wildlife(time,duskLevel,dt,captain,tide);
    rotatingLight.rotation.y=-.95+time*.38;
    for(let i=0;i<boats.length;i++) {
      const b=boats[i],ship=fleet[i];
      const dx=Math.sin(ship.h)*.7,dz=Math.cos(ship.h)*.7;
      if(dt || immediate)b.userData.wake.visible=dt>0 && (ship.x!==b.position.x || ship.z!==b.position.z);
      b.position.set(ship.x,.09+tide(ship.x,ship.z),ship.z);
      const pitch=tide(ship.x-dx,ship.z-dz)-tide(ship.x+dx,ship.z+dz);
      const roll=tide(ship.x+dz,ship.z-dx)-tide(ship.x-dz,ship.z+dx);
      b.rotation.set(pitch*.52,ship.h,roll*.43,'YXZ');
    }
    walkers.forEach((h,i)=>{
      const [ax,az,bx,bz]=streets[i],delta=h.to-h.p;
      if(Math.abs(delta)<.015) {
        h.wait-=dt;
        if(h.wait<=0){h.to=duskLevel>.8 && i%2===0?0:1-h.to;h.wait=2+Math.random()*6;}
      } else h.p+=Math.sign(delta)*Math.min(Math.abs(delta),dt*.29);
      stand(h,ax+(bx-ax)*h.p,.79,az+(bz-az)*h.p,Math.atan2(bx-ax,bz-az)+(delta<0?Math.PI:0),Math.abs(delta)>.015?Math.sin(time*8+i)*.7:0);
      h.prop.visible=trades[i]==='keeper'?duskLevel>.42:trades[i]==='porter'?h.to===1:true;
      if(Math.abs(delta)<.015 && trades[i]!=='keeper'){
        h.prop.rotation.x=.18*Math.sin(time*2+i);
        h.body.rotation.x=.08+.08*Math.sin(time*2+i);
      } else h.body.rotation.x=0;
    });
    const [x,z] = position;
    const dodgeTime=fight?fight.invulnerableUntil-fight.time:0;
    const dodgeMotion=!immediate&&dodgeTime>0?Math.sin(dodgeTime/.65*Math.PI):0;
    const strike=!immediate&&fight?Math.max(0,1-(fight.time-fight.castAt)/.33):0;
    leader.body.rotation.set(-strike*.4,0,dodgeMotion*.55);
    const onLanding=z< -3.4 ? .79 : z<1.25 && Math.abs(x)>2 ? .81 : .66;
    if(helm.active) {
      const craft=boats.at(-1);
      craft.rotation.z+=dodgeMotion*.38;
      if(leader.person.parent!==craft)craft.add(leader.person);
      stand(leader,.06,.33,-.68,0);
    } else if(homeWalk.active) {
      if(leader.person.parent!==scene)scene.add(leader.person);
      const facing=locked&&fight?pose[0]+Math.PI:fight?Math.atan2((fight.aim?.x??fight.enemyX)-homeWalk.x,(fight.aim?.z??fight.enemyZ)-homeWalk.z):homeWalk.h;
      stand(leader,homeWalk.x,.7+dodgeMotion*.38,homeWalk.z,facing,Math.sin(time*11)*(homeWalk.target||helm.thrust||helm.steer||helm.stickX||helm.stickY?1:0));
    } else {
      if(leader.person.parent!==scene)scene.add(leader.person);
      stand(leader,x,onLanding,z,heading,traveling?Math.sin(time*17):0);
    }
    if(inside) {
      let direction=avatar.h??Math.PI,walking=false;
      const [mx,mz]=screenMotion(helm.stickX||helm.steer,helm.stickY||helm.thrust,pose[0]);
      if(inCabin&&editSlot>=0){
        walking=false;
      }else if(mx||mz){
        const step=dt*2.8/Math.max(1,Math.hypot(mx,mz));
        if(inCabin){
          const free=(x,z)=>!roomSlots.some((p,i)=>homeData.room[i]&&Math.abs(p.x-x)<1.04&&Math.abs(p.z-z)<1.04);
          const x=T.MathUtils.clamp(avatar.x+mx*step,-4.96,4.96),z=T.MathUtils.clamp(avatar.z+mz*step,-3.65,3.8);
          if(free(x,avatar.z))avatar.x=x;
          if(free(avatar.x,z))avatar.z=z;
        }else [avatar.x,avatar.z]=hallPoint(avatar.x+mx*step,avatar.z+mz*step);
        direction=Math.atan2(mx,mz);walking=true;avatar.dest=null;
      }else if(avatar.dest){
        const [tx,tz]=avatar.dest,dx=tx-avatar.x,dz=tz-avatar.z,len=Math.hypot(dx,dz);
        const step=immediate?len:Math.min(len,dt*2.8);
        if(len>.01){avatar.x+=dx/len*step;avatar.z+=dz/len*step;direction=Math.atan2(dx,dz);walking=true;}
        else avatar.dest=null;
      }
      avatar.h=direction;
      stand(visitor,roomX+avatar.x,.09,avatar.z,direction,walking?Math.sin(time*11):0);
      visitor.person.visible=editSlot<0;
    }
    const dx=activeZone.x-fisheries[0].x,dz=activeZone.z-fisheries[0].z;
    stand(fishingKeeper,activeZone.x+.10,.65,activeZone.z,1.05,.04*Math.sin(time*2));
    stand(receiver,.43,.81,-3.15,.08,.065*Math.sin(time*2.5));
    fishingPole.visible=fishing!=='idle';
    line.visible=float.visible=fishing!=='idle' && fishing!=='ready' && fishing!=='result';
    if(line.visible) {
      const u=Math.min(1,(time-castAt)*2.7), splash=fishing==='bite'?Math.sin(time*27)*.095:Math.sin(time*4)*.025;
      float.position.set(dx+5.7+u*1.7,.09+Math.sin(Math.PI*u)*.84+splash,dz+2.75+u*1.68);
      float.position.y+=tide(float.position.x,float.position.z);
      linePoints.setXYZ(0,dx+5.82,1.8,dz+2.78);linePoints.setXYZ(1,(dx+5.82+float.position.x)/2,.51,(dz+2.78+float.position.z)/2);
      linePoints.setXYZ(2,float.position.x,float.position.y,float.position.z);linePoints.needsUpdate=true;
    }
    caught.visible=fishing==='result' && time-landedAt<1.7;
    if(caught.visible) {
      const u=Math.min(1,(time-landedAt)*.78);
      caught.position.set(dx+7.35-u*1.91,.17+Math.sin(u*Math.PI)*1.66+u*.67,dz+4.4-u*1.51);
      caught.rotation.set(.16,1.9+u*.6,.18*Math.sin(time*8));
    }
    for(let i=0;i<motes.length;i++) {
      motes[i].position.set(Math.sin(i*2.39+time*.12)*(2.1+i*.26),1.28+(i%7)*.38+Math.sin(i+time*.7)*.15,-5.7+i%5*1.47);
      motes[i].material.opacity=duskLevel*(.24+.21*Math.sin(i+time*.58));
    }
    if(swim.diving){
      // The air pass must never see the underside of land or a back-facing sea.
      const y=camera.position.y;
      camera.position.y=Math.max(.36,y);camera.lookAt(look);
      renderer.render(scene,camera);
      camera.position.y=y;camera.lookAt(look);
      waterline??=makeWaterline(renderer);
      reef.scene.add(diver);
      waterline.draw(reef.scene,camera,swim.depth/waterlineDepth,time);
    }else renderer.render(scene,camera);
    return moving;
  }
  function dispose() {
    const geometries=new Set(), materials=new Set();
    for(const world of [scene,reef?.scene])world?.traverse(o=>{
      if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);
      if(o.isInstancedMesh)o.dispose();
    });
    for(const g of new Set([...geometries,...retired])) g.dispose();
    for(const m of materials) m.dispose();
    waterline?.dispose();sea.dispose();glowMap.dispose(); renderer.dispose();
    if(!renderer.getContext().isContextLost()) renderer.forceContextLoss();
    renderer.domElement.remove();
  }
  layer.append(renderer.domElement);
  const ray=new T.Raycaster(), ground=new T.Plane(new T.Vector3(0,1,0),0), hit=new T.Vector3();
  function inspect(x,y,time) {
    ray.setFromCamera({x:x/width*2-1,y:1-y/height*2},camera);
    if(swim.diving){
      const species=reef.identify(ray.ray);
      if(species)return {species};
    }
    if(swim.active||inside||homeWalk.active||helm.active)return false;
    if(!ray.ray.intersectPlane(ground,hit)) return false;
    if(Math.abs(hit.x)>30 || Math.abs(hit.z)>30) return false;
    ripple(hit.x,hit.z,time);
    return [hit.x,hit.z];
  }
  function focus(x,z) { tracking=false;targetY=.45; goal=[goal[0],.41,x,z,.29]; }
  function fish(phase,time,id) {
    fishing=phase;
    if(phase==='wait') castAt=time;
    if(phase==='wait' || phase==='bite') ripple(activeZone.x+2.15,activeZone.z+1.79,time);
    if(phase==='result') {
      landedAt=time;scene.remove(caught);caught.geometry.dispose();caught.material.dispose();
      caught=fishMesh(fishSpecies.find(s=>s.id===id) || fishSpecies[0]);scene.add(caught);
    }
  }
  return { resize, project, render, dispose, view, orbit, pan, inspect, focus, fish,
    swim,
    setTime:hour=>setHour(clock,localHour(),hour),setWeather:id=>{weather=id;},
    setSea:level=>{seaLevel=level;},setWind:degrees=>{direction=degrees;},
    get seaState(){return swell===0?'静海':swell<.55?'微浪':swell<1.5?'涌浪':'风浪';},
    zoom:ratio=>{tracking=false;goal[4]=T.MathUtils.clamp(goal[4]*ratio,.19,2.5);},
    helm,station:i=>{const s=courtStations[i];avatar.dest=[s.x,s.z];},
    homestead:homeWalk,
    crosshair,
    mouseView(active,zoom){locked=active;aiming=zoom;camDirty=true;},
    editRoom(slot){
      if(!inCabin)return;
      if(editSlot>=0&&slot<0)Object.assign(avatar,{x:0,z:2.85});
      editSlot=slot;
      goal=slot>=0?[0,1.52,roomX,0,.68]:[.03,.69,roomX,0,.68];
      pose=[...goal];camDirty=true;
    },
    roomAt(x,y){
      ray.setFromCamera({x:x/width*2-1,y:1-y/height*2},camera);
      if(!ray.ray.intersectPlane(ground,hit))return -1;
      return roomSlots.findIndex(p=>Math.abs(hit.x-roomX-p.x)<1.23&&Math.abs(hit.z-p.z)<1.2);
    },
    aimVector:(x,y)=>{
      const [yaw,pitch]=pose,z=y/Math.max(.45,Math.sin(pitch));
      return {x:x*Math.cos(yaw)+z*Math.sin(yaw),z:z*Math.cos(yaw)-x*Math.sin(yaw)};
    },
    syncHomestead:home=>{homeData=home;homeModels.sync(home,Date.now());},
    expeditionState:(kind,combat,salvageDone=false,loot)=>{expeditionView={kind,combat,salvageDone,loot};},
    openWater:water,
    atStation:i=>Math.hypot(avatar.x-courtStations[i].x,avatar.z-courtStations[i].z)<.22,
    sailing:()=>({x:captain.x,z:captain.z,h:captain.h,blocked:captain.blocked}),
    initialNight,dusk:value=>{clock.skipHours=((value?23:11)-clock.worldHour+24)%24;}, canvas:renderer.domElement };
}
