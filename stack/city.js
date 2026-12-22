import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {apertureGLSL,reliefMap} from '../horror/eclipse.mjs'
import {V} from './build.js'
import stone from '../materials/lime.webp'

const {sin,cos,PI,abs,max,min}=Math
// The same velvet as Low Water. Close the seam entirely around the district.
export function metropolis({scene,rand}){
 const airTime={value:0},aperture={value:new T.Vector4(0,-1,1,0)}
 const map=new T.TextureLoader().load(stone)
 map.wrapS=map.wrapT=T.RepeatWrapping
 const sky=new T.Mesh(new T.SphereGeometry(530,64,32),new T.ShaderMaterial({
  side:T.BackSide,uniforms:{airTime,aperture,pressure:{value:reliefMap()},sky:{value:map}},
  vertexShader:`varying vec3 dir;void main(){
   dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
  }`,
  fragmentShader:`varying vec3 dir;uniform float airTime;uniform sampler2D sky;
   ${apertureGLSL}
   void main(){
    vec3 d=normalize(dir);
    vec3 curtain=witness(d,vec3(.0));
    gl_FragColor=vec4(mix(vec3(.093,.026,.041),curtain,smoothstep(-.08,.26,d.y)),1.);
   }`
 }))
 sky.frustumCulled=false;scene.add(sky)
 const towers=[],steel=[],beacons=[],tubes=[]
 function block(x,y,z,w,h,d,id=-1){
  const g=new T.BoxGeometry(w,h,d)
  if(id<0)steel.push(g.translate(x,y,z))
  else{
   const uv=g.attributes.uv
   for(let i=0;i<uv.count;i++){
    const f=Math.floor(i/4)
    uv.setXY(i,uv.getX(i)*(f<2?d:w),uv.getY(i)*(f===2||f===3?d:h))
   }
   g.setAttribute('sector',new T.Float32BufferAttribute(Array(24).fill(id),1))
   towers.push(g.translate(x,y,z))
  }
 }
 function strip(x,y,z,w,h,d,color){
  const g=new T.BoxGeometry(w,h,d),rgb=new Float32Array(72)
  for(let i=0;i<24;i++)color.toArray(rgb,i*3)
  g.setAttribute('color',new T.BufferAttribute(rgb,3));tubes.push(g.translate(x,y,z))
 }
 const neon=[new T.Color(3.3,.08,.027),new T.Color(.08,1.04,1.2),new T.Color(1.6,.47,.09)]
 let id=0
 function tower(x,z,w,d,top){
  const base=-118
  block(x,(base+top)/2,z,w,top-base,d,id++)
  block(x,top,z,w+.74,.68,d+.7)
  const near=Math.hypot(x,z)<135
  const colour=neon[Math.floor(rand()*neon.length)]
  const face=z>0?-1:1
  if(near||rand()<.45){
   const a=x+(rand()-.5)*w*.49
   block(a,top+1.66,z,w*.48,3.34,d*.53,id++)
   for(let k=0;k<(near?4:1);k++){
    const xx=x+(rand()-.5)*w*.8,zz=z+(rand()-.5)*d*.72
    const h=3+rand()**3*15
    block(xx,top+h*.5,zz,.19,h,.19)
    if(h>6)beacons.push(V(xx,top+h,zz))
   }
   for(const s of [-1,1]){
    block(x+s*w*.475,top-34,z+face*d*.5,.36,68,1.21)
    block(x+s*w*.5,top-34,z+d*.3,1.2,68,.44)
   }
   if(near){
    for(let i=0;i<6;i++){
     const y=top-1-i*8.1
     block(x,y,z,w+.43,.22,d+.43)
     if(rand()<.29)strip(x,y-.21,z+face*(d/2+.38),w*.72,.21,.23,colour)
    }
    for(let k=0;k<4;k++)block(x+(rand()-.5)*w*.77,top+.76,z+(rand()-.5)*d*.7,1.9,1.61,1.72)
   }
  }
  if(rand()<.39){
   const s=x>0?-1:1
   strip(x+s*(w/2+.4),top-9,z+d*.44,.34,17,.27,colour)
   strip(x+s*w*.38,top-9,z+face*(d/2+.74),.24,17,.24,colour)
  }
 }
 // Leave two old rail cuttings through the dense grid. Low roofs close to
 // the camera expose layer after layer of taller districts behind them.
 for(let i=-15;i<=15;i++)for(let j=-15;j<=15;j++){
  const x=22*i+(rand()-.5)*4,z=22*j+(rand()-.5)*4
  const r=Math.hypot(x,z)
  if(r<38||r>334||abs(i)===0||j===0||j===-3||rand()<.064)continue
  const height=-33+min(r,178)*.22+rand()**1.7*min(58,r*.42)+8*sin(.057*x+.03*z)
  tower(x,z,11+rand()*9,11+rand()*8,height)
 }
 // Crowned relay towers & the vertical stacks across the concourse.
 for(const [x,z,h] of [[-37,-105,42],[29,-137,54],[94,-32,38],[-114,29,53],[160,30,55]]){
  tower(x,z,12,13,h)
  block(x,h+3,z,7,6,7)
  for(let i=0;i<4;i++){
   block(x,h+6+i*4,z,2.4-i*.49,4,2.4-i*.49)
   strip(x,h+7+i*4,z,2.65-i*.49,.47,2.65-i*.49,neon[0])
  }
  block(x,h+26,z,.27,13,.27);beacons.push(V(x,h+32,z))
 }
 // Cross streets break the sightline long before the end of the mesh.
 for(const side of [-1,1]){
  for(let j=0;j<4;j++){
   const r=side*(178+j*39)
   tower(r,side*(j%2?11:-4),21,20,23+rand()*41)
   tower(side*(j%2?7:-3),r,22,23,19+rand()*35)
  }
  // Elevated crosstown walkways and overhead traction lines.
  for(const [r,y] of [[57,-18],[107,-3],[147,12]]){
   block(side*r,y,0,4.1,2.9,38)
   strip(side*(r-2.1),y+.24,0,.16,.79,27,neon[r===107?1:2])
   for(let j=-6;j<=6;j++)block(side*(r-2.25),y,j*2.25,.19,2.92,.16)
   for(let i=0;i<4;i++){
    const line=new T.QuadraticBezierCurve3(V(side*r,y+12,-19),V(side*r,y+3-i*.64,0),V(side*(r+2),y+9,19))
    steel.push(new T.TubeGeometry(line,20,.058,4))
   }
  }
  for(const a of [-1,1]){
   for(let j=0;j<7;j++){
    const x=side*(43+rand()*36),z=a*(27+rand()*52)
    const y=rand()*17-14
    block(x,y,z,5.1,1.16,4.7)
    block(x,y+2,z,2.6,3,3.3)
    block(x,y+7,z,.29,12,.29)
    block(x,-59+y*.5,z,4,118+y,3.8)
    beacons.push(V(x,y+13,z))
   }
  }
 }
 const atmosphere=`
  vec3 smog(vec3 p,vec3 c){
   float d=distance(p,cameraPosition);
   float haze=1.-exp(-.0047*d);
   float low=1.-smoothstep(-89.,20.,p.y);
   vec3 air=mix(vec3(.085,.028,.044),vec3(.048,.048,.076),low);
   return mix(c,air,clamp(haze*.78+low*.2,0.,.92));
  }`
 const vert=`varying vec3 p;varying vec2 st;varying vec3 n; varying float lot;attribute float sector;
  void main(){p=position;st=uv;n=normal;lot=sector;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
 const skin=new T.ShaderMaterial({uniforms:{airTime,map:{value:map}},
  vertexShader:vert,fragmentShader:`
   varying vec3 p;varying vec2 st;varying vec3 n;varying float lot;
   uniform sampler2D map;uniform float airTime;
   ${atmosphere}
   float hash(vec2 v){
    vec3 a=fract(v.xyx*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
   }
   void main(){
    float seed=hash(vec2(lot,8.));
    float width=1.34+seed*2.;
    vec2 grid=st/vec2(width,2.62+seed*.9);
    vec2 id=floor(grid)+lot*7.;
    float room=hash(id);
    float grime=texture2D(map,st*.053).r;
    float damp=texture2D(map,st*vec2(.28,.016)).g;
    float block=hash(floor(id*vec2(.3,.18)));
    float fin=1.-smoothstep(.006,.035,abs(fract(grid.x)-.5));
    vec2 pane=abs(fract(grid)-.5);
    float style=hash(vec2(lot,2.));
    float edge=min(.28+.15*style-pane.x,.169+.15*seed-pane.y);
    float aa=min(.22,.49*fwidth(edge));
    float window=smoothstep(-aa-.002,aa+.002,edge)*(1.-abs(n.y));
    float on=smoothstep(.56+.2*seed,.61+.2*seed,room);
    float power=.71+.29*sin(lot+airTime*.41+room*53.);
    vec3 tint=mix(vec3(1.36,.46,.17),vec3(.096,.72,.78),smoothstep(.38,.71,block));
    tint=mix(tint,vec3(.83,.047,.17),step(.91,room)*step(.43,seed));
    float floorLine=(.35+.65*step(.086,pane.y))*(1.-.72*fin);
    floorLine*=.42+.58*step(.19,fract(grid.x*3.)+room*.13);
    float utility=1.-smoothstep(.14,.175,length((fract(grid)-vec2(.78,.17))*vec2(.77,1.6)));
    vec3 stone=vec3(.024,.026,.039)*(.16+.55*grime+.58*damp+seed)*(.54+.48*n.z+.64*abs(n.y));
    vec3 c=stone+window*(on*tint*floorLine*power*(.26+1.2*grime)+vec3(.019,.013,.022));
    c*=1.-utility*.68;
    c+=vec3(.019,.012,.014)*step(.46,pane.y);
    gl_FragColor=vec4(smog(p,c),1.);
   }`})
 scene.add(new T.Mesh(mergeGeometries(towers),skin))
 // Suspended double track and moving train lights.
 for(const z of [-66,66]){
  block(0,-12,z,520,1.12,7)
  for(let i=-10;i<=10;i++){
   block(i*23,-58,z,1.52,92,4)
   block(i*23,-9,z, .12,6,.14)
   strip(i*23,-11.28,z+3.44,17,.11,.12,neon[2])
  }
 }
 const plain=new T.ShaderMaterial({vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec3 p;${atmosphere}void main(){gl_FragColor=vec4(smog(p,vec3(.008,.007,.014)),1.);}`})
 scene.add(new T.Mesh(mergeGeometries(steel),plain))
 scene.add(new T.Mesh(mergeGeometries(tubes),new T.MeshBasicMaterial({vertexColors:true,fog:false})))
 const lamps=new T.PointsMaterial({color:0xff2808,size:.63,fog:false})
 scene.add(new T.Points(new T.BufferGeometry().setFromPoints(beacons),lamps))
 // Light trails move independently in opposing lanes below the lift shafts.
 const street=new T.Mesh(new T.PlaneGeometry(780,780).rotateX(-Math.PI/2),new T.ShaderMaterial({
  uniforms:{airTime},vertexShader:`varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 q;uniform float airTime;
   vec3 lane(vec2 p){
    float d=mod(p.y+11.,22.)-11.;
    float a=p.x+airTime*sign(d)*(8.+2.*sin(floor(p.y/22.)));
    float s=abs(mod(a+p.y*.1,14.)-7.);
    float bright=exp(-abs(abs(d)-1.7)*2.)*(.22+.84*exp(-s*.78));
    return mix(vec3(1.4,.046,.012),vec3(.86,.69,.49),step(0.,d))*bright;
   }
   void main(){gl_FragColor=vec4(vec3(.026,.016,.031)+lane(q)+lane(q.yx),1.);}`
 }))
 street.position.y=-94;scene.add(street)
 const train=new T.Group()
 const car=new T.BoxGeometry(10.7,2.75,3.2),lit=new T.BoxGeometry(1.34,.83,3.27)
 const enamel=new T.MeshBasicMaterial({color:0x302533,fog:false}),lamp=new T.MeshBasicMaterial({color:0xff9868,fog:false})
 for(let j=0;j<8;j++){
  const body=new T.Mesh(car,enamel)
  body.position.x=-11*j;train.add(body)
  for(let i=0;i<5;i++){
   const windows=new T.Mesh(lit,lamp)
   windows.position.set(-11*j-3.86+i*1.93,.32,0)
   train.add(windows)
  }
 }
 scene.add(train)
 return (t,watch)=>{
  train.position.set((t*11+162)%550-220,-10,-66)
  airTime.value=t;aperture.value.w=watch*8.6
  lamps.size=.42+.19*sin(t*1.49)
 }
}
