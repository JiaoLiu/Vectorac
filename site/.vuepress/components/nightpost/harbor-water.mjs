import * as T from 'three';

// Crossfade fixed headings rather than rotating the ocean around the camera.
// Each train has its own dispersion, starting phase and slow packet envelope.
const trains=[.83,1.79,1.16,2.31,.95,1.54,.74,2.13,1.29,1.95,.89,1.62].map((k,i)=>{
  const angle=i*Math.PI/6+.08*Math.sin(i*4);
  return {x:Math.cos(angle),z:Math.sin(angle),k,speed:Math.sqrt(2.35*k)};
});
export function waveField() {
  const waves=trains.map(({x,z,k})=>new T.Vector4(x*k,z*k,0,0));
  const wind=new T.Vector2();
  let strength,heading;
  function update(time,dt,front,level=-1,direction=-1,instant=false){
    const ease=instant||strength===undefined?1:1-Math.exp(-dt*2.7);
    const target=level<0?front.swell:level;
    const angle=direction<0?front.wind+.47*Math.sin(time*.089)+.22*Math.sin(time*.21):direction*Math.PI/180;
    const delta=angle-(heading??angle);
    heading=instant?angle:(heading??angle)+ease*Math.atan2(Math.sin(delta),Math.cos(delta));
    wind.set(Math.cos(heading),Math.sin(heading));
    strength=(strength??target)*(1-ease)+target*ease;
    if(!target && strength<.005)strength=0;
    for(let i=0;i<trains.length;i++){
      const {x,z,k,speed}=trains[i],wave=waves[i];
      const along=x*wind.x+z*wind.y,across=x*wind.y-z*wind.x;
      const packet=.82+.21*Math.sin(time*(.21+i*.013)+i*3.8)+.14*Math.sin(time*.49+i*2);
      // Short chop follows the wind; long cross-swells persist between gusts.
      const spread=.045+.96*Math.max(0,along)**6+.35*Math.max(0,across)**4+.12*Math.max(0,-along)**3;
      wave.z=(time*speed+i*2.39)%(Math.PI*2);
      wave.w=strength*packet*spread*.142/Math.sqrt(k);
    }
    return strength;
  }
  function height(x,z){
    let y=0;
    for(const w of waves)y+=w.w*Math.sin(w.x*x+w.y*z-w.z);
    return y;
  }
  return {waves,wind,update,height};
}
// Value noise and the three projected caustic layers are adapted from
// xiaowuzicode/xiaodao-island, src/island/ocean-glsl.ts (MIT; see XIAODAO-LICENSE.txt).
const fragment = `
  varying vec3 world;
  uniform sampler2D shore;
  varying float energy;
  varying vec2 slope;
  uniform float time, night, cloud, mist;
  uniform vec2 wind;
  uniform vec3 horizon;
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
    grad*=.14+min(1.25,energy);
    vec3 eye=normalize(cameraPosition-world);
    vec3 n=normalize(vec3(grad.x-slope.x,1.,grad.y-slope.y));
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
    float flecks=noise(p*5.-wind*time*min(1.7,energy));
    float runs=noise(q*.72-wind*time*.53);
    float surf=smoothstep(.12,1.35,energy)*smoothstep(.18,.72,runs);
    float breaker=pow(.5+.5*cos(d*4.3+time*2.3+detail.x*5.+runs*2.),5.)*
      (1.-smoothstep(.38,2.1,d))*smoothstep(.30,.7,flecks);
    float tideBand=(1.-smoothstep(.11,.48,d))*(.24+.44*flecks);
    float age=max(0.,time-tap.z);
    float ring=(1.-smoothstep(.025,.14,abs(distance(p,tap.xy)-age*1.9)))*
      (1.-smoothstep(0.,2.2,age))*smoothstep(.04,.17,age);
    vec3 foam=mix(vec3(.80,.94,.87),vec3(.31,.68,.69),night);
    color=mix(color,foam,clamp((breaker*.78+tideBand)*surf+ring*.82,0.,.86));
    float sun=pow(max(0.,dot(reflect(-eye,n),normalize(vec3(-.28,.48,-.72)))),72.);
    float sparkle=smoothstep(.83,.99,flecks)*pow(max(0.,dot(n,eye)),3.);
    color+=vec3(.95,.80,.62)*sun*.42+vec3(.28,.52,.53)*sparkle*(1.-night*.42)*min(1.,.08+energy);
    color=mix(color,mix(vec3(.52,.68,.77),vec3(.145,.22,.37),night),fres*.65);
    float crest=smoothstep(.15,.31,world.y-.035+flecks*.06+runs*.09-.075);
    color=mix(color,foam,crest*(.21+.49*flecks)*smoothstep(.49,1.7,energy));
    color=mix(color,color*.56+vec3(.08,.10,.12),cloud);
    float fog=smoothstep(30.-17.*mist,106.-47.*mist,distance(cameraPosition,world));
    gl_FragColor=vec4(mix(color,horizon,fog),1.);
  }`;

export function makeWater(coasts) {
  const size=256, span=128, data=new Uint8Array(size*size);
  for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
    const x=((i+.5)/size-.5)*span,z=((j+.5)/size-.5)*span;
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
  const ocean=waveField();
  const pixel=span/size;
  function distanceAt(x,z){
    const u=x/pixel+(size-1)/2,v=z/pixel+(size-1)/2;
    if(u<0||v<0||u>=size-1||v>=size-1)return 13;
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,n=i+j*size;
    return ((1-b)*((1-a)*data[n]+a*data[n+1])+b*((1-a)*data[n+size]+a*data[n+size+1]))*13/255;
  }
  // Pack the offshore gradient (wind shadow) and shoaling factor once per vertex.
  const local=new T.Vector3();
  function coast(x,z){
    const d=distanceAt(x,z);
    if(d>=10)return local.set(0,0,1);
    const shadow=(1-T.MathUtils.smoothstep(d,1,10))*.82/(2*pixel);
    const port=T.MathUtils.smoothstep(Math.hypot(x*.63,z-4.7),1.6,5.3);
    return local.set((distanceAt(x+pixel,z)-distanceAt(x-pixel,z))*shadow,
      (distanceAt(x,z+pixel)-distanceAt(x,z-pixel))*shadow,
      (.09+.91*T.MathUtils.smoothstep(d,0,6))*(.31+.69*port));
  }
  function height(x,z){
    const c=coast(x,z);
    return ocean.height(x,z)*c.z*(1-T.MathUtils.clamp(c.x*ocean.wind.x+c.y*ocean.wind.y,0,.88));
  }
  const material=new T.ShaderMaterial({
    uniforms:{shore:{value:field},time:{value:0},night:{value:.25},tap:{value:new T.Vector3(0,0,-20)},
      waves:{value:ocean.waves},wind:{value:ocean.wind}},
    vertexShader:`varying vec3 world; uniform float swell;
      varying float energy;
      varying vec2 slope;
      uniform vec2 wind;
      uniform vec4 waves[${trains.length}];
      attribute vec3 coast;
      void main(){world=(modelMatrix*vec4(position,1.)).xyz;
        vec2 p=world.xz;
        float lee=1.-clamp(dot(coast.xy,wind),0.,.88);
        energy=swell*lee*(.72+.28*coast.z);
        float y=0.;
        slope=vec2(0.);
        for(int i=0;i<${trains.length};i++){
          vec4 w=waves[i];
          float phase=dot(w.xy,p)-w.z;
          y+=w.w*sin(phase);
          slope+=w.xy*w.w*cos(phase);
        }
        slope*=coast.z*lee;
        world.y+=y*coast.z*lee;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:fragment,
  });
  Object.assign(material.uniforms,{swell:{value:1},cloud:{value:0},mist:{value:0},horizon:{value:new T.Color()}});
  // Concentrate triangles close to the archipelago; the horizon needs few.
  const surface=new T.PlaneGeometry(245,245,208,208), pos=surface.attributes.position;
  const warp=v=>v*.44+.56*v*Math.pow(v/122.5,6);
  const exposure=new T.BufferAttribute(new Float32Array(pos.count*3),3);
  for(let i=0;i<pos.count;i++){
    const x=warp(pos.getX(i)),z=-warp(pos.getY(i));
    pos.setXY(i,x,-z);
    const c=coast(x,z);
    exposure.setXYZ(i,c.x,c.y,c.z);
  }
  surface.setAttribute('coast',exposure);
  const mesh=new T.Mesh(surface,material);
  mesh.rotation.x=-Math.PI/2;mesh.position.y=.035;
  function update(time,dt,front,level,direction,instant){
    material.uniforms.time.value=time;
    return material.uniforms.swell.value=ocean.update(time,dt,front,level,direction,instant);
  }
  return {mesh, uniform:material.uniforms, height, update, distanceAt, dispose:()=>field.dispose()};
}
