import * as T from 'three';

// Value noise and the three projected caustic layers are adapted from
// xiaowuzicode/xiaodao-island, src/island/ocean-glsl.ts (MIT; see XIAODAO-LICENSE.txt).
const fragment = `
  varying vec3 world;
  uniform sampler2D shore;
  uniform float time, night;
  uniform vec3 tap;
  float hash(vec2 p) {
    p = fract(p * vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y);
  }
  float noise(vec2 p) {
    vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
  }
  float caustic(vec2 p,float t) {
    const mat3 m=mat3(-2.,-1.,2.,3.,-2.,1.,1.,2.,2.);
    vec3 a=m*vec3(p*.62,t*.5)*.5,b=m*a*.4,c=m*b*.3;
    return pow(min(min(length(.5-fract(a)),length(.5-fract(b))),length(.5-fract(c))),7.)*25.;
  }
  void main() {
    vec2 p=world.xz;
    vec2 uv=p/76.+.5;
    float inside=step(0.,uv.x)*step(0.,uv.y)*step(uv.x,1.)*step(uv.y,1.);
    float d=mix(13.,texture2D(shore,uv).r*13.,inside);
    float depth=.3+d*.48+smoothstep(3.,9.,d)*5.;
    vec2 detail=vec2(noise(p*.32),noise(p*.31+3.24));
    vec2 q=p+detail*1.7;
    vec2 k1=vec2(3.9,1.35),k2=vec2(-1.8,3.3),k3=vec2(2.3,-2.2);
    vec2 grad=k1*cos(dot(k1,q)-time*1.2)*.014+k2*cos(dot(k2,q)+time*1.55)*.013+k3*cos(dot(k3,q)-time*.77)*.012;
    vec3 eye=normalize(cameraPosition-world);
    vec3 n=normalize(vec3(grad.x,1.,grad.y));
    float fres=.02+.98*pow(1.-max(.0,dot(eye,n)),4.);
    vec2 bedPoint=p+grad*min(depth,4.)*.35;
    vec3 shallow=mix(vec3(.06,.63,.55),vec3(.035,.29,.32),night);
    vec3 deep=mix(vec3(.034,.26,.48),vec3(.016,.095,.21),night);
    vec3 scatter=mix(shallow,deep,smoothstep(.3,8.0,depth));
    vec3 color=scatter;
    if(depth<8.) {
      float seabed=noise(bedPoint*3.6)*.53+noise(bedPoint*.95)*.47;
      vec3 bottom=mix(vec3(.12,.27,.22),vec3(.87,.75,.49),smoothstep(.18,.71,seabed));
      bottom+=vec3(.29,.45,.36)*caustic(bedPoint*2.1,time*.7)*(1.-night*.68);
      vec3 trans=exp(-vec3(1.24,.47,.38)*depth*(1.+fres*.7));
      bottom*=1.-night*.72;
      color=mix(scatter,bottom,trans);
    }
    float flecks=noise(p*5.+vec2(time*.55,0.));
    float breaker=pow(.5+.5*cos(d*5.1-time*2.+detail.x*4.),5.)*
      (1.-smoothstep(.38,2.1,d))*smoothstep(.30,.7,flecks);
    float tideBand=(1.-smoothstep(.11,.48,d))*(.35+.40*flecks);
    float age=max(0.,time-tap.z);
    float ring=(1.-smoothstep(.025,.14,abs(distance(p,tap.xy)-age*1.9)))*
      (1.-smoothstep(0.,2.2,age))*smoothstep(.04,.17,age);
    vec3 foam=mix(vec3(.80,.94,.87),vec3(.31,.68,.69),night);
    color=mix(color,foam,clamp(breaker*.51+tideBand+ring*.82,0.,.86));
    float sun=pow(max(0.,dot(reflect(-eye,n),normalize(vec3(-.28,.48,-.72)))),72.);
    float sparkle=smoothstep(.83,.99,flecks)*pow(max(0.,dot(n,eye)),3.);
    color+=vec3(.95,.80,.62)*sun*.42+vec3(.28,.52,.53)*sparkle*(1.-night*.42);
    color=mix(color,mix(vec3(.52,.68,.77),vec3(.145,.22,.37),night),fres*.65);
    float fog=smoothstep(42.,106.,distance(cameraPosition,world));
    gl_FragColor=vec4(mix(color,mix(vec3(.66,.76,.81),vec3(.19,.27,.40),night),fog),1.);
  }`;

export function makeWater(coasts) {
  const size=192, data=new Uint8Array(size*size);
  for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
    const x=((i+.5)/size-.5)*76,z=((j+.5)/size-.5)*76;
    let distance=13;
    for(const { x:cx,z:cz,sx,sz,outline } of coasts) {
      const px=(x-cx)/sx,pz=(z-cz)/sz;
      distance=Math.min(distance,(Math.hypot(px,pz)-outline(Math.atan2(pz,px)))*Math.min(sx,sz));
    }
    data[j*size+i]=Math.round(Math.max(0,distance)/13*255);
  }
  // LuminanceFormat keeps this generated distance field compatible with WebGL 1.
  const field=new T.DataTexture(data,size,size,T.LuminanceFormat);
  field.minFilter=field.magFilter=T.LinearFilter;field.needsUpdate=true;
  const material=new T.ShaderMaterial({
    uniforms:{shore:{value:field},time:{value:0},night:{value:.25},tap:{value:new T.Vector3(0,0,-20)}},
    vertexShader:`varying vec3 world; void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader:fragment,
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(245,245),material);
  mesh.rotation.x=-Math.PI/2;mesh.position.y=.035;
  return {mesh, uniform:material.uniforms, dispose:()=>field.dispose()};
}
