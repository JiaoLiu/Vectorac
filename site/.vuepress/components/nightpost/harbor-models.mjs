import * as T from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// One draw per fish, including fins and markings. All shapes face +Z.
export function fishMesh(species) {
  const parts=[], c=new T.Color(species.color).convertSRGBToLinear();
  const belly=new T.Color(0xffedc6).convertSRGBToLinear(), shade=new T.Color();
  const ray=species.form==='ray', slim=species.form==='needle', disc=species.form==='disc';
  const width=ray?.32:slim?.065:disc?.14:.13, height=ray?.085:slim?.075:disc?.27:.17;
  function add(g,tint) {
    const geo=g.index?g.toNonIndexed():g, pos=geo.attributes.position, colors=[];
    if(geo!==g) g.dispose();
    geo.deleteAttribute('uv');
    for(let i=0;i<pos.count;i++) {
      const tone=tint || shade.copy(belly).lerp(c,T.MathUtils.smoothstep(pos.getY(i)/height,-.8,.25));
      const band=!tint && species.form==='stripe' && Math.cos(pos.getZ(i)*38)>.65 && pos.getY(i)>0?.58:1;
      colors.push(tone.r*band,tone.g*band,tone.b*band);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));parts.push(geo);
  }
  function blade(points,color) {
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
    g.computeVertexNormals();add(g,color);
  }
  add(new T.SphereGeometry(1,16,10).scale(width,height,slim?.58:.42));
  for(const side of [-1,1]) {
    add(new T.SphereGeometry(.026,8,5).translate(side*width*.72,height*.35,.24),new T.Color(0x152d38));
    blade([[side*width*.72,.01,.18],[side*(ray?.69:width+.13),ray?.075:-.115,-.14],[side*width*.52,-.02,-.33]],c);
    if(!ray) blade([[0,.02,-.32],[0,side*height*1.15,-.66],[0,side*.023,-.53]],c);
  }
  if(ray || slim || species.form==='sail') {
    const back=ray, g=new T.ConeGeometry(back?.031:.032,back?.65:.30,6);
    add(g.rotateX(back?-Math.PI/2:Math.PI/2).translate(0,0,back?-.67:.49),c);
  }
  if(!ray) blade([[0,height*.86,.16],[0,height*(species.form==='sail'?2.7:1.55),-.03],[0,height*.55,-.28]],c);
  const merged=mergeBufferGeometries(parts);parts.forEach(g=>g.dispose());
  return new T.Mesh(merged,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.48}));
}

// A jointed gull wing: swept primaries read as separate feathers against the sky.
export function gullWing(side) {
  const outline=[[.04,.11],[.28,.16],[.55,.02],[.80,-.19],[.57,-.12],[.70,-.24],[.47,-.14],[.55,-.23],[.25,-.13],[.05,-.12]];
  const vertices=[],colors=[];
  for(let i=0;i<outline.length;i++) {
    for(const [x,z] of [[.32,-.015],outline[i],outline[(i+1)%outline.length]]) {
      vertices.push(side*x,Math.sin(x*5)*.085,z);
      const tone=x>.54?.16:x>.43?.55:.91; colors.push(tone*.95,tone,tone);
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}));
}
