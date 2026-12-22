import {overlay} from './stack/overlay.js'
import {mirrorSignal} from './stack/phase.mjs'
import {tenements} from './horror/tenements.mjs'
import {apertureGLSL,reliefMap} from './horror/eclipse.mjs'
import {dissipation} from './selection.mjs'
import {succession} from './succession.mjs'
import {highland} from './highland.js'
import {exposures} from './exposure.mjs'
import {walker,footing} from './footing.mjs'
import {casualties} from './presence.js'
import {seaFans} from './reef.js'
import {tidePool,spray} from './weather.js'
import wrackURL from './materials/wrack.webp'
import {recorder} from './camera.js'
import barkURL from './materials/bark.webp'
import limestoneURL from './materials/lime.webp'
import steelURL from './materials/door.webp'
import grassURL from './materials/sedge.webp'
import leavesURL from './materials/scrub.webp'
import {tick,inBurn,beat} from './burn.mjs'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {regions,zone,borders,exposure} from './laws.mjs'
import {initHorror} from './horror/index.js'
import {relief,crossing} from './horror/terrain.js'
import skyURL from './breach.png'
import soilURL from './sand.png'
const $=s=>document.querySelector(s), menu=$('dialog')
const {sin,cos,hypot,PI}=Math, TAU=2*PI, V=(...v)=>new T.Vector3(...v)
let seed=48
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const scene=new T.Scene(), cam=new T.PerspectiveCamera(61,1,.045,350)
const gl=new T.WebGLRenderer({antialias:true})
document.body.prepend(gl.domElement)
const archive={frames:Array.from({length:3},()=>new T.WebGLRenderTarget(384,216)),capture:-1}
const recordFrame=recorder(gl,archive)
onresize=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();gl.setPixelRatio(Math.min(devicePixelRatio,1.35,Math.sqrt(2450000/(innerWidth*innerHeight))));gl.setSize(innerWidth,innerHeight)}
onresize()
scene.fog=new T.FogExp2(0x53596b,.015)
scene.add(new T.HemisphereLight(0xc4cfd9,0x676152,.89))
const sun=new T.DirectionalLight(0xffebcd,1.06)
sun.position.set(-17,44,-60);scene.add(sun)
sun.color.set(0xb9fff6)
const rose=new T.DirectionalLight(0xff9279,.9)
rose.position.set(40,32,-47);scene.add(rose)
gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:1,far:155})
sun.shadow.normalBias=.045;sun.shadow.bias=-.00018
sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true
const loader=new T.TextureLoader()
function texture(url){
 const map=loader.load(url)
 map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
 return map
}
const sky=texture(skyURL),soil=texture(soilURL),wrack=texture(wrackURL)
T.DefaultLoadingManager.onLoad=()=>{sun.shadow.needsUpdate=true}
function mesh(geo,mat,x=0,y=0,z=0){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);scene.add(m);return m
}
// Sample the same radiance in the sky and in the wave reflections.
const wind={value:0}
const breath={value:1},haze={value:scene.fog.color},density={value:scene.fog.density}
const pulse=exposures(),surge={value:0}
const discharge=new T.DirectionalLight(0xcbd8ff,0)
scene.add(discharge)
const burnMode=location.hash==='#burn'
const aperture=new T.Vector4(0,-1,0,0)
const marineLight={pressure:{value:burnMode?null:reliefMap()},aperture:{value:aperture},surge,blackout:{value:0},source:{value:discharge.position},airTime:wind,sky:{value:sky},radiance:breath,haze,density}
const heavens=`
uniform sampler2D sky;
uniform float radiance,density,airTime,surge;
uniform vec3 source;
uniform vec3 haze;
${burnMode?'vec3 witness(vec3 d,vec3 c){return c;}':apertureGLSL}
vec3 skyLight(vec3 d){
 float u=.5+atan(d.x,-d.z)/6.283185;
 float v=min(.996,.405+.379*asin(clamp(d.y,-1.,1.)));
 vec2 pixel=vec2(u,max(.344,v));
 float shift=sin(airTime*.09+3.*v)*.003;
 pixel.x+=shift*sin(u*3.141593)*smoothstep(.38,.8,v);
 vec2 dx=dFdx(pixel),dy=dFdy(pixel);
 dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
 vec3 c=textureGrad(sky,pixel,dx,dy).rgb;
 float edge=smoothstep(.46,.5,abs(u-.5));
 c=mix(c,textureGrad(sky,vec2(1.-pixel.x,pixel.y),dx,dy).rgb,.5*edge);
 float power=smoothstep(.09,.76,max(c.r,c.g));
 c*=mix(.76,1.36*radiance,power);
 c+=power*vec3(.01,.064,.065)*smoothstep(.44,.56,u);
 float veil=smoothstep(.014,.034,density);
 c*=mix(vec3(1.),vec3(.65,.17,.46),veil);
 c=witness(d,c);
 vec3 overcast=mix(haze,c,smoothstep(-.025,.11+.16*veil,d.y));
 float arc=pow(max(dot(d,normalize(source)),0.),12.);
 return overcast*vec3(.88,.81,1.)+surge*vec3(.72,.89,1.)*(.42+arc*3.6)*(.42+overcast);

}`
const dome=mesh(new T.SphereGeometry(230,64,32),new T.ShaderMaterial({
 side:T.BackSide,uniforms:marineLight,
 vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:heavens+`
 varying vec3 dir;void main(){gl_FragColor=vec4(skyLight(normalize(dir)),1.);
 #include <colorspace_fragment>
 }`
}))
const matte=(color,opts)=>new T.MeshLambertMaterial({color,...opts})
const bright=color=>new T.MeshBasicMaterial({color})
const lime=texture(limestoneURL),plate=texture(steelURL)
function worn(color,map,bumpScale,specular=0x333333){
 return new T.MeshPhongMaterial({color,map,bumpMap:map,bumpScale,specular,shininess:22})
}
const metal=worn(0x514941,lime,.019),rust=worn(0xac5c37,lime,.04),ivory=worn(0xe4ddd5,lime,.02)

const box=(x,y,z,w,h,d,m)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z)
const cyl=(x,y,z,r,h,m,b=r)=>mesh(new T.CylinderGeometry(r,b,h,32),m,x,y,z)
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b))
function ground(x,z){
 const r=hypot(x*.98,z*.86)
 const dune=2.7*Math.exp(-((x-6)**2+(z+16)**2)/300)
 const raw=1.65+dune+.31*sin(x*.33+z*.22)+.21*cos(z*.55)+.12*sin(.84*x-.4*z)+.04*cos(x*2+z)
 return Math.max(raw+.027*sin(x*3.2+z*.8)*cos(2.7*z-x)+.014*cos(4*x-3*z)-.18*Math.max(0,r-52)-.05*Math.max(0,-x-22)+relief(x,z),crossing(x,z))
}
const terrain=new T.PlaneGeometry(188,188,376,376).rotateX(-PI/2)
const pts=terrain.attributes.position,colors=[]
for(let i=0;i<pts.count;i++){
 const x=pts.getX(i),z=pts.getZ(i),y=ground(x,z)
 pts.setY(i,y)
 const grass=clamp(.4+.4*sin(x*.36)+.22*cos(z*.7)+.15*rand())
 const shade=clamp(y*.62,.34,1)*(.76+.24*rand())*(1-.58*clamp(1-hypot(x-6,z+16)/6))
 colors.push(shade*(1-.59*grass),shade*(1-.42*grass),shade*(1-.63*grass))
}
soil.repeat.set(39,39)
terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrain.computeVertexNormals()
const sand=new T.MeshPhongMaterial({map:soil,vertexColors:true,bumpMap:soil,bumpScale:.125,specular:0x797e7e,shininess:40})
mesh(terrain,sand).receiveShadow=true
// Sample actual bottom elevation for the changing width of the surf.
const bed=new T.DataTexture(Float32Array.from({length:pts.count},(_,i)=>pts.getY(i)),377,377,T.RedFormat,T.FloatType)
bed.needsUpdate=true
const sea=mesh(new T.PlaneGeometry(360,360,360,360).rotateX(-PI/2),new T.ShaderMaterial({
 uniforms:{...marineLight,time:wind,bed:{value:bed}},
 vertexShader:`uniform float time; varying vec3 p;
 void main(){
  p=position;
  p.y+=.155*sin(p.x*.66+time*1.82+.4*sin(p.z*.75))+.068*cos(p.z*.86+p.x*.72+time*1.19);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 fragmentShader:heavens+`
 uniform float time;
 uniform sampler2D bed;
 varying vec3 p;
 float hash(vec2 s){
  vec3 a=fract(s.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
 }
 float swell(vec2 s){
  vec2 f=fract(s),i=floor(s);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 float bottom(vec2 point){
  vec2 st=clamp(188.+point*2.,0.,375.99);
  ivec2 i=ivec2(st);
  vec2 f=fract(st);
  return mix(mix(texelFetch(bed,i,0).r,texelFetch(bed,i+ivec2(1,0),0).r,f.x),
   mix(texelFetch(bed,i+ivec2(0,1),0).r,texelFetch(bed,i+ivec2(1),0).r,f.x),f.y);
 }
 void main(){
  vec2 u=p.xz;float depth=p.y-bottom(u);
  float t=time*.75;
  vec2 flow=vec2(t,.19*t);
  float chop=swell(u*vec2(2.7,.6)+flow*3.);
  float ripple=swell(u*5.-flow*1.5+chop);
  float fine=swell(u*22.+flow*2.+ripple);
  float breakers=swell(u*vec2(.8,1.4)-flow);
  vec2 tilt=vec2(.12*cos(u.x*.66+t*2.43),-.055*sin(u.y*.86+u.x*.72+t*1.59));
  tilt+=vec2(chop-.5,ripple-.5)*.25+.075*(fine-.5);
  vec3 v=normalize(p-cameraPosition),n=normalize(vec3(-tilt.x,1.,-tilt.y));
  vec3 r=reflect(v,n);
  float fresnel=.08+.74*pow(1.-max(0.,dot(-v,n)),4.);
  vec3 c=skyLight(normalize(vec3(r.x,abs(r.y),r.z)));
  vec3 water=mix(vec3(.017,.052,.052),c*.65,fresnel);
  float foam=1.-smoothstep(.02,.26,depth+.12*(chop+ripple-1.)+.065*(fine-.5));
  foam+=smoothstep(.61,.87,.47*breakers+.3*ripple+.23*fine)*smoothstep(.04,.17,p.y);
  water=mix(water,vec3(.44,.49,.47)*(.41+.59*fine),clamp(foam,0.,1.));
  gl_FragColor=vec4(mix(water,haze,smoothstep(.16,1.57,distance(cameraPosition,p)*density)),1.);
  #include <colorspace_fragment>
 }`
}))
// Weathered masonry, darkened where rain runs down from the gallery.
const plaster=texture(limestoneURL)
plaster.repeat.set(3,2.7)
// Keep the terrain scatter independent of visual quality and asset loading.
function skipLayout(count){for(let i=0;i<count;i++)rand()}
skipLayout(46000*5)
const X=6,Z=-16,H=ground(X,Z)
cyl(X,H+7,Z,2.15,16,worn(0xe8e2d7,plaster,.043,0x252321),3.35)
for(const [y,r,h,m] of [[0,3.52,1.7,metal],[14.8,2.42,.48,metal],[15.25,2.9,.35,metal],[15.6,1.8,.7,rust],[17.98,1.98,.22,metal]])cyl(X,H+y,Z,r,h,m)
cyl(X,H+18.7,Z,.11,1.4,metal,2.04)
cyl(X,H+19.8,Z,.06,1.6,metal)
const beacon=bright(0xff5028)
cyl(X,H+16.96,Z,1.52,2,beacon)
for(let i=0;i<24;i++){
 const a=i*TAU/24
 cyl(X+2.78*sin(a),H+15.93,Z+2.78*cos(a),.038,1.1,metal)
 if(i%2===0)cyl(X+1.65*sin(a),H+16.95,Z+1.65*cos(a),.082,2.1,metal)
}
for(const y of [15.98,16.45])mesh(new T.TorusGeometry(2.78,.04,6,48),metal,X,H+y,Z).rotation.x=PI/2
for(const y of [5,9,13]) for(let i=0;i<4;i++){
 const a=i*PI/2,r=3.33-y*.075
 box(X+sin(a)*r,H+y,Z+cos(a)*r,.55,1.23,.14,metal).rotation.y=a
}
box(X,H+1.1,Z+3.28,1.62,3.4,.56,metal)
const hatch=box(X,H+1.13,Z+3.6,1.39,2.78,.08,worn(0xe0e0e0,plate,.024,0x58544a))
box(X,H+1.13,Z+3.56,1.39,2.78,.06,bright(0x020303))
// Parallax on the raised frame, glazing, gasket and individually riveted flange.
const brass=worn(0xa37e56,lime,.025,0x766453)
const glass=new T.MeshPhongMaterial({color:0x111a19,shininess:112,specular:0x8a9da0})
function fitting(g,m,x,y,z){
 const part=new T.Mesh(g,m)
 part.position.set(x,y,z)
 hatch.add(part)
 return part
}
const hub=.746
fitting(new T.TorusGeometry(.305,.056,10,40),metal,0,hub,.061)
fitting(new T.TorusGeometry(.244,.017,10,40),brass,0,hub,.084)
fitting(new T.CircleGeometry(.24,48),glass,0,hub,.058)
for(let i=0;i<12;i++){
 const a=i*PI/6
 fitting(new T.CylinderGeometry(.016,.017,.023,6),brass,.305*cos(a),hub+.305*sin(a),.12).rotation.x=PI/2
}
for(const y of [-.91,.03,.99]){
 fitting(new T.BoxGeometry(.22,.105,.04),metal,-.608,y,.072)
 fitting(new T.CylinderGeometry(.037,.037,.2,12),rust,-.686,y,.094)
}
const sill=worn(0x9e9282,lime,.025)
box(X,H+2.91,Z+3.17,2.24,.22,1.18,sill)
for(const sign of [-1,1]){
 box(X+.91*sign,H+1.22,Z+3.17,.23,3.3,.98,sill)
 box(X+sign,H+.23,Z+3.24,.37,1.2,1.1,metal)
}
for(const y of [5,9,13])for(let j=0;j<4;j++){
 const a=j*PI/2,r=3.33-y*.075
 function trim(dx,dy,w,h,d,m){
  box(X+sin(a)*r+cos(a)*dx,H+y+dy,Z+cos(a)*r-sin(a)*dx,w,h,d,m).rotation.y=a
 }
 for(const sign of [-1,1])trim(sign*.32,0,.1,1.31,.24,sill)
 trim(0,-.68,.85,.13,.42,sill);trim(0,.67,.78,.1,.31,sill)
 trim(0,.01,.59,.045,.24,rust);trim(0,0,.048,1.22,.2,rust)
}
for(const [h,r] of [[.84,3.52],[1,3.35],[14.48,2.34],[17.85,1.89]])cyl(X,H+h,Z,r,.11,metal)
for(let i=0;i<16;i++){
 const a=i*PI/8
 box(X+2.4*sin(a),H+14.85,Z+2.4*cos(a),.12,.6,.88,metal).rotation.y=a
}
// The beacon sweeps the sea once the relays have charged.
const beamGeo=new T.CylinderGeometry(6,.65,70,40,1,true).rotateX(PI/2).translate(0,0,35)
const beam=mesh(beamGeo,new T.ShaderMaterial({
 transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`varying float fade;
 void main(){fade=1.-uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying float fade;void main(){gl_FragColor=vec4(1.,.89,.65,.13*fade*fade);}`
}),X,H+16.95,Z)
const haloCanvas=document.createElement('canvas')
haloCanvas.width=haloCanvas.height=128
const hctx=haloCanvas.getContext('2d'),gradient=hctx.createRadialGradient(64,64,0,64,64,64)
gradient.addColorStop(0,'white');gradient.addColorStop(.28,'#ffffff4a');gradient.addColorStop(1,'#ffffff00')
hctx.fillStyle=gradient;hctx.fillRect(0,0,128,128)
const halo=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(haloCanvas),transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
halo.scale.setScalar(13);halo.position.copy(beam.position);scene.add(halo)
const blockers=[[X,Z,3.55]]
const rock=worn(0x585854,lime,.082),bark=worn(0xada69a,texture(barkURL),.084,0x171514)
const flora=succession(X,Z,ground)
let entropy=0,epoch=0
flora.tint(bark,'bark')
const grasses=[],branches=[],trunks=[],stones=[]
let stateSeed=3458
function scatter(){return (stateSeed=Math.imul(stateSeed,1664525)+1013904223>>>0)/4294967296}
function boulder(x,y,z,r){
 const g=new T.IcosahedronGeometry(r,2),p=g.attributes.position
 for(let i=0;i<p.count;i++){
  const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
  const w=1+.11*sin(4*a/r+z)*cos(4*c/r+x)+.055*sin(10*b/r+x)
  p.setXYZ(i,w*a,w*b*.67,w*c*.86)
 }
 g.computeVertexNormals();g.rotateY(x).translate(x,y-.09*r,z)
 stones.push([x,z,r,p])
 batch(g,rock)
}
const batches=new Map()
function batch(g,m){
 if(!batches.has(m)) batches.set(m,[])
 batches.get(m).push(g.index?g.toNonIndexed():g)
}
// Continuous rings keep bark and normals joined across bends and root flares.
function limb(a,mid,b,r,end){
 const path=new T.QuadraticBezierCurve3(a,mid,b)
 const rings=r>.09?8:4,sides=r>.09?9:5
 const g=new T.TubeGeometry(path,rings,1,sides,false)
 const p=g.attributes.position,uv=g.attributes.uv
 for(let j=0;j<=rings;j++){
  const t=j/rings,center=path.getPointAt(t)
  const radius=end+(r-end)*(1-t)**1.32
  for(let k=0;k<=sides;k++){
   const i=j*(sides+1)+k,u=k/sides
   const bump=1+.095*sin(3*u*TAU+2*t)+.065*cos(5*u*TAU+t*6)
   const v=V().fromBufferAttribute(p,i).sub(center).multiplyScalar(radius*bump).add(center)
   p.setXYZ(i,...v);uv.setXY(i,u,t)
  }
 }
 g.computeVertexNormals()
 batch(g,bark)
}
function branch(a,d,r,n){
 const b=a.clone().add(d)
 if(n===5)trunks.push(a)
 if(n===2&&scatter()<.62)branches.push([b,1.1+scatter()*2])
 if(n<2){if(n===1)skipLayout(8);return}
 const mid=a.clone().lerp(b,.5).add(V(scatter()-.5,scatter()-.5,scatter()-.5).multiplyScalar(d.length()*.21))
 limb(a.clone().addScaledVector(d,-.065),mid,b,r,n===2?.005:r*.67)
 if(n>0) for(let i=0;i<2;i++){
  const v=d.clone().normalize().add(V(rand()*1.8-.9,rand()-.45,rand()*1.8-.9)).setLength(d.length()*(.58+.24*rand()))
  branch(b,v,r*.62,n-1)
 }
}

for(let i=0;i<2100;i++){
 const x=rand()*134-67,z=rand()*140-70,y=ground(x,z),path=Math.abs(x-(32-z)/8)<2&&z> -14
 if(y<-.35||path||hypot(x-X,z-Z)<5) continue
 if(i<350){
  const r=.15+rand()**3*1.48
  rand();boulder(x,y,z,r)
  if(r>1.12)blockers.push([x,z,r*.83])
 }else if(i<515 && y>.4 && (x>10||x< -7||z< -19)){
  branch(V(x,y-.25,z),V(rand()-1,1+rand()*2,rand()-.5),.1+rand()*.22,5)
  blockers.push([x,z,.32])
 }else if(y>.52){
  grasses.push([x,z])
  skipLayout(34*4)
 }
}
// Exposed outcrops on the otherwise open path.
for(const [x,z,r] of [[.75,25,.37],[1.72,17,.54],[4.7,4,.43],[4.1,-6,.31]]){
 boulder(x,ground(x,z),z,r)
}
// Wind bends the upper tips of crossed foliage patches. Anchors stay fixed.
function grove(url,instances,amount){
 const mat=matte(0xc0c6b4,{map:texture(url),alphaTest:.32,side:T.DoubleSide})
 mat.onBeforeCompile=shader=>{
  shader.uniforms.clock=wind
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float margin=min(vMapUv.x,1.-vMapUv.x);
   diffuseColor.a*=smoothstep(.0,.14,margin);
   diffuseColor.rgb*=mix(.11,1.15,smoothstep(.06,.63,vMapUv.y));
  `)
  shader.vertexShader='uniform float clock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   transformed.z+=.68*position.x*position.x+.13*uv.y*uv.y;
   transformed.y-=.57*position.x*position.x*(1.-uv.y);
   vec3 anchor=instanceMatrix[3].xyz;
   float gust=sin(clock*1.84-anchor.x*.8+anchor.z*.63)+.4*sin(clock*3.7+anchor.z);
   transformed.x+=uv.y*uv.y*gust*${amount};
  `)
 }
 flora.tint(mat,url===grassURL?'grass':'crown')
 const g=new T.PlaneGeometry(1,1,5,5).translate(0,.5,0)
 const o=new T.InstancedMesh(g,mat,instances.length),dummy=new T.Object3D()
 instances.forEach(([position,w,h,angle,roll],i)=>{
  dummy.position.copy(position);dummy.scale.set(w,h,1)
  dummy.rotation.set((scatter()-.5)*.35,angle,roll,'YXZ');dummy.updateMatrix()
  o.setMatrixAt(i,dummy.matrix);o.setColorAt(i,new T.Color().setScalar(.59+.41*scatter()))
 })
 o.receiveShadow=true;scene.add(o)
 return o
}
const shoots=[],twigs=[]
for(const [x,z] of grasses){
 const height=.36+scatter()*.63
 for(let i=0;i<5;i++){
  const a=x+scatter()*1.7-.85,b=z+scatter()*1.7-.85,h=height*(.65+scatter()*.53)
  shoots.push([V(a,ground(a,b)-.135,b),h*1.54,h,scatter()*PI,(scatter()-.5)*.19])
 }
}
for(const [p,w] of branches)for(let i=0;i<2;i++)twigs.push([p,w,w*(.47+.21*scatter()),i*PI/2+scatter(),scatter()-.5])
// Contact shading baked into a single-channel terrain mask.
const width=1024,shadeData=new Uint8Array(width*width).fill(255)
function contact(x,z,r,strength){
 const u=(x/188+.5)*width,v=(.5-z/188)*width,R=r*width/188
 for(let j=Math.floor(v-R);j<=v+R;j++)for(let i=Math.floor(u-R);i<=u+R;i++){
  const q=Math.max(0,1-((i-u)**2+(j-v)**2)/(R*R))
  const k=i+j*width
  shadeData[k]=Math.max(19,shadeData[k]*(1-strength*q*q))
 }
}
for(const [x,z,r] of stones)contact(x,z,r*1.9,.93)
for(const a of trunks)contact(a.x,a.z,1.63,.86)
for(const [a,w] of shoots)contact(a.x,a.z,w*.83,.63)
contact(X,Z,6,.93)
const occlusion=new T.DataTexture(shadeData,width,width,T.RedFormat)
occlusion.magFilter=T.LinearFilter;occlusion.minFilter=T.LinearFilter;occlusion.needsUpdate=true
sand.onBeforeCompile=shader=>{
 shader.uniforms.wrack={value:wrack}
 shader.uniforms.contactMap={value:occlusion}
 shader.fragmentShader='uniform sampler2D wrack,contactMap;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
  #include <map_fragment>
  float ao=texture2D(contactMap,vMapUv/39.).r;
  vec3 mud=texture2D(map,vMapUv.yx*.316).rgb;
  vec3 stones=texture2D(wrack,vMapUv*1.57).rgb;
  float gravel=smoothstep(.06,.20,mud.g);
  diffuseColor.rgb=mix(diffuseColor.rgb,stones*.86,gravel*.83)*ao*(.5+mud*1.6);
 `).replace('#include <specularmap_fragment>',`
  #include <specularmap_fragment>
  specularStrength*=ao*ao*smoothstep(.045,.32,mud.r);
 `)
}
// Clumps grow into the bases of trees and the sheltered side of boulders.
for(const [x,z,r] of [...stones,...trunks.map(a=>[a.x,a.z,.48])]){
 if(r<.3||ground(x,z)<.4||Math.abs(x-(32-z)/8)<2&&z> -14)continue
 for(let i=0;i<8;i++){
  const a=i*.53,b=x+cos(a)*r,c=z+sin(a)*r
  const h=.32+.61*scatter()
  shoots.push([V(b,ground(b,c)-.14,c),h*1.5,h,scatter()*PI,scatter()*.4-.2])
 }
}
const sedge=grove(grassURL,shoots,.042)
const scrub=grove(leavesURL,twigs,.017)
for(const a of trunks){
 for(let i=0;i<6;i++){
  const angle=i*2.4,x=a.x+cos(angle)*.74,z=a.z+sin(angle)*.74
  limb(a.clone().add(V(0,.86,0)),a.clone().add(V(.1*cos(angle),.21,.1*sin(angle))),V(x,ground(x,z)-.06,z),.17,.008)
 }
}
for(let i=0;i<1150;i++){
 const x=scatter()*75-37,z=scatter()*86-43,h=ground(x,z)
 if(h>0){
  const r=.024+scatter()**3*.16
  const g=new T.IcosahedronGeometry(r,0).scale(1,.47,.82).rotateY(z).translate(x,h,z)
  stones.push([x,z,r,g.attributes.position])
  batch(g,rock)
 }
}
for(const [m,geos] of batches)mesh(mergeGeometries(geos),m)
// A line of floating spray delineates each change of algebra.
scene.traverse(o=>{
 if(o.isMesh && (o.material.isMeshLambertMaterial||o.material.isMeshPhongMaterial)){
  o.castShadow=!o.isInstancedMesh&&o.geometry!==terrain
  o.receiveShadow=true
 }
})
const seams=[]
for(let i=0;i<4200;i++){
 const x=i<2700?rand()*84-42:-9,z=i<2700?7:7-rand()*53
 seams.push(x+rand()*.12,ground(x,z)+rand()**3*2.9,z+rand()*.12)
}
const seamGeo=new T.BufferGeometry()
seamGeo.setAttribute('position',new T.Float32BufferAttribute(seams,3))
const mist=new T.Points(seamGeo,new T.PointsMaterial({color:0xc5fff6,size:.095,map:halo.material.map,transparent:true,depthWrite:false,opacity:.72}))
scene.add(mist)
function station(x,z,name,goal){
 const y=ground(x,z)
 const lamp=bright(0xff961c)
 cyl(x,y+1.4,z,.06,3.6,metal)
 box(x,y+1.22,z,.83,1.1,.54,metal)
 box(x,y+1.22,z+.277,.68,.96,.04,rust)
 for(let i=-1;i<=1;i++)box(x,y+1.35+i*.12,z+.31,.46,.06,.04,metal)
 cyl(x,y+2.87,z,.18,.38,lamp)
 cyl(x,y+3.1,z,.21,.08,metal)
 const glow=new T.PointLight(0xff731a,5,4);glow.position.set(x,y+2.7,z+.24);scene.add(glow)
 blockers.push([x,z,.48])
 return {x,z,name,goal,lamp,glow,on:false}
}
const relays=[station(-22,-3,'Fen',3),station(17,0,'Tower',3)]
const door={x:X,z:Z+4,name:'Beacon'}
const torch=new T.SpotLight(0xfff3da,51,24,.51,.89,1.6)
scene.add(cam);cam.add(torch,torch.target);torch.position.set(.19,-.18,0);torch.target.position.set(0,-.1,-6)
const music=$('#music')
const audio=new Audio(music.value)
music.onchange=()=>{
 const cursor=audio.currentTime
 audio.src=music.value
 audio.currentTime=cursor
 music.blur()
}
audio.loop=true;audio.volume=.29
const keys=new Set(), player=V(0,ground(0,32),32)
let yaw=-.12,pitch=.125,loc=0,value=0,elapsed=0,until=0,notice='',muted=false,notes=false,top=false,won=false
// Match the diagonal used by PlaneGeometry in each half-metre cell.
function land(x,z){
 const a=188+x*2,b=188+z*2,i=Math.floor(a),j=Math.floor(b)
 if(i<0||j<0||i>=376||j>=376)return -10
 const u=a-i,v=b-j,k=j*377+i
 return u+v<=1?pts.getY(k)*(1-u-v)+pts.getY(k+1)*u+pts.getY(k+377)*v:
  pts.getY(k+378)*(u+v-1)+pts.getY(k+1)*(1-v)+pts.getY(k+377)*(1-u)
}
const floor=footing(land,stones)
const gait=walker(land,floor,blockers)
function resetWalk(){
 speed=0
 gait.reset(player)
}
const drops=[]
for(let i=0;i<1200;i++){
 const x=rand()*24-12,y=rand()*16-8,z=rand()*24-12
 drops.push(x,y,z,x+.036,y-.16,z)
}
const rainGeo=new T.BufferGeometry()
rainGeo.setAttribute('position',new T.Float32BufferAttribute(drops,3))
const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xb1b6b5,opacity:.18,transparent:true,depthWrite:false}))
scene.add(rain)
const probes=[],ball=new T.SphereGeometry(.135,12,8),inks=[0xb0aaaa,0xeec56e,0x59e1dd,0xff7062].map(bright)
function say(text){notice=text;until=elapsed+3}
function cast(){
 const m=mesh(ball,inks[value]);m.position.copy(cam.position)
 const v=cam.getWorldDirection(V()).multiplyScalar(14);v.y+=3
 probes.push({m,v,n:value,area:loc,age:0})
}
function updateProbes(dt){
 for(let i=probes.length-1;i>=0;i--){
  const p=probes[i],q=p.m.position
  p.age+=dt
  p.v.y-=regions[p.area].g*dt
  q.addScaledVector(p.v,dt)
  const next=zone(q.x,q.z)
  if(next!==p.area){
   const old=p.n
   p.n=borders[p.area][next].map[p.n];p.area=next;p.m.material=inks[p.n]
   say('Probe crossed  ·  '+old+' → '+p.n+'  /  '+regions[next].name)
  }
  const floor=Math.max(0,ground(q.x,q.z))+.135
  if(q.y<floor){
   q.y=floor;p.v.y=Math.abs(p.v.y)*[.45,.78,.08][next]
   p.v.x*=.76;p.v.z*=.76
  }
  p.loss=exposure(next,p.v.length(),0,p.loss||0,dt);p.m.scale.setScalar(1-p.loss/3.6)
  if(p.loss>=3.6||p.age>9||hypot(q.x-X,q.z-Z)<3.1){
   scene.remove(p.m);probes.splice(i,1)
  }
 }
}
const dist=o=>hypot(o.x-player.x,o.z-player.z)
function nearby(){return [...relays,door].find(o=>dist(o)<3.3)}
let damage=0, dead=0, take=1, syncing=0, speed=0
const log=[],discoveries=new Set()
function record(line){
 if(!log.includes(line)){log.push(line);if(log.length>7)log.shift()}
}
const tool=()=>keys.has('KeyC')?(loc===1&&relays[0].on?2:loc===2&&relays[1].on?1:0):0
function survival(dt){
 if(top||won){damage=0;return}
 // Mercy: the laws fill at 55% speed (about 6.5 s to erase instead of 3.6) and still drain at full speed.
 const exposed=exposure(loc,speed,tool(),damage,dt)
 damage=exposed>damage?damage+(exposed-damage)*.55:exposed
 if(damage>=3.6){
  const clue=loc===1?'The tape lost me when I stopped.':'Every footstep erased a little more of me.'
  discoveries.add(regions[loc].name+' / '+clue)
  dead=2.8;syncing=0;keys.clear();notes=false
  say('END OF TAPE  /  '+String(take).padStart(2,'0')+'   ·   '+clue)
  return
 }
 if(syncing){
  if(nearby()!==door||(speed>1&&['KeyW','KeyS','KeyA','KeyD'].some(k=>keys.has(k)))){
   syncing=0;say('Contact lost. Stay still.')
  }
  else if(speed>1)return // Let the final footstep settle before timing stillness.
  else if((syncing+=dt)>=5){syncing=0;ascend()}
 }
}
function respawn(){
 realm?.reset()
 take++;damage=dead=value=loc=0
 player.set(0,ground(0,32),32);yaw=-.12;pitch=.125;resetWalk()
 say('Tape '+take+'  /  Tab to review recordings')
}
function ascend(){
 won=top=true;player.set(X,H+15.44,Z-2.3);yaw=0;pitch=.14;resetWalk()
 beacon.color.set(0xffffcf);say('Beacon online  /  Low Water complete')
}
function use(){
 if(top){top=false;player.set(X,ground(X,Z+5),Z+5);yaw=PI;pitch=0;resetWalk();return}
 const obj=nearby()
 if(!obj)return say('Move closer to a relay or the tower door.')
 if(obj===door){
  if(!relays.every(r=>r.on))return say('Both relays must be online.')
  if(won)return ascend()
  syncing=.001;until=0
 }else if(obj.on){say(obj.name+' already online')}else if(value===obj.goal){
  value=0
  obj.on=true;obj.lamp.color.set(0x62ffb4);obj.glow.color.set(0x62ffb4)
  const clue=obj===relays[0]?'Hold C while still in the Tower.':'Hold C while moving in the Fen.'
  record(obj.name+' online / '+clue);say(clue)
 }else say('Rejected '+value+'  /  Need '+obj.goal+'. Try a different crossing.')
}
function look(dx,dy){yaw-=dx*.0023;pitch=clamp(pitch-dy*.0023,-1.48,1.48)}
function pause(){
 keys.clear();audio.pause();context?.suspend()
 if(document.pointerLockElement)document.exitPointerLock()
 if(!menu.open)menu.showModal()
}
function lock(){gl.domElement.requestPointerLock?.()?.catch(()=>say('Drag to look around'))}
$('button').onclick=()=>{
 soundBed()
 $('details').open=false;menu.close();$('button').textContent='RESUME ↗';lock()
 audio.play().catch(()=>say('Sound unavailable'))
}
gl.domElement.onclick=()=>{if(!document.pointerLockElement&&!menu.open)lock()}
document.onpointerlockchange=()=>{if(!document.pointerLockElement)pause()}
onmousemove=e=>{if(!menu.open&&(document.pointerLockElement||e.buttons))look(e.movementX,e.movementY)}
onblur=pause
menu.oncancel=e=>e.preventDefault()
onkeyup=e=>keys.delete(e.code)
onkeydown=e=>{
 if(menu.open||e.ctrlKey||e.altKey||e.metaKey)return
 if(e.code==='Tab'||e.code==='Space')e.preventDefault()
 if(e.repeat||dead)return
 if(realm&&!top&&!document.body.classList.contains("islet-eye")&&e.code==='KeyG'){
  if(realm.ride>=0)return
  realm.toggle();syncing=0;until=0;notes=false
  if(!realm.active)say('Low Water  /  Signal '+value)
  return
 }
 if(realm?.active&&e.code==='KeyE'){realm.enter();return}
 if(realm?.active&&['KeyF','KeyR','KeyQ','KeyL','Space','Tab'].includes(e.code))return
 if(realm&&!realm.active&&e.code==='KeyV'){
  realm.hidden=!realm.hidden
  say(realm.hidden?'Low Water only':'The Stack  /  Double exposure')
  return
 }
 if(burnMode){
  if(ending===4&&e.code==='Enter')location.reload()
  if(e.code==='KeyJ'&&state.jar&&ending<2){state.open=!state.open;state.next=state.open?16*(1+Math.floor((beatNow+4)/16)):null;until=0;return}
  if(e.code==='KeyE'){burnUse();return}
  if(['KeyF','KeyQ','KeyR','Tab'].includes(e.code))return
 }
 keys.add(e.code)
 switch(e.code){
  case 'Escape':pause();break
  case 'Tab':notes=!notes;break
  case 'KeyH':document.body.classList.toggle('clean');break
  case 'KeyM':muted=!muted;audio.muted=muted;if(!muted)audio.play();say(muted?'Sound off':'Sound on');break
  case 'KeyL':torch.visible=!torch.visible;break
  case 'KeyF':{
   const old=value,r=regions[loc];value=r.op(value,1)
   const line=r.name+'  /  '+old+' + 1 → '+value;record(line);say(line);break
  }
  case 'KeyR':value=0;say('Signal cleared');break
  case 'KeyE':use();break
  case 'KeyQ':cast();break
  case 'Space':if(!top)gait.leap()
 }
}
function keyboardLook(dt){
 const key=k=>Number(keys.has(k))
 look((key('ArrowRight')-key('ArrowLeft'))*720*dt,(key('ArrowDown')-key('ArrowUp'))*660*dt)
}
function move(dt){
 const key=k=>Number(keys.has(k))
 keyboardLook(dt)
 if(top)return
 const before=gait.phase,air=gait.air,fall=gait.fall
 const px=player.x,pz=player.z
 gait.step(player,yaw,key('KeyD')-key('KeyA'),key('KeyW')-key('KeyS'),
  key('ShiftLeft')||key('ShiftRight'),regions[loc].g,dt)
 speed=gait.speed
 // Stretched space: the horror layer scales the ground covered this frame.
 const pace=horror.pace(px,pz,player.x-px,player.z-pz)
 if(pace!==1){player.x=px+(player.x-px)*pace;player.z=pz+(player.z-pz)*pace}
 if(realm&&!dead)realm.follow(player.x-px,player.z-pz)
 const heel=Math.floor(gait.phase/PI)
 const landed=air>0&&!gait.air
 if(landed||(fall<.4&&gait.fall>=.4)||(heel!==Math.floor(before/PI)&&speed>.5)){
  const force=landed?1.35:gait.fall>=.4?1.6:.62+.33*gait.run
  footfall(force,player.y-land(player.x,player.z)>.055,heel%2?.16:-.16)
 }
 const next=zone(player.x,player.z)
 if(!burnMode&&next!==loc){
  const {score,map}=borders[loc][next]
  const line=regions[loc].name+' → '+regions[next].name+'   '+value+' → '+map[value];record(line);say(line)
  value=map[value];loc=next
 }

}
function bearing(o){
 const angle=Math.atan2(o.x-player.x,player.z-o.z)+yaw
 return '↑↗→↘↓↙←↖'[(Math.round(angle*8/TAU)%8+8)%8]+' '+Math.round(dist(o))+'m'
}
function stackEvent(kind){
 if(kind==='step')footfall(.57,true,Math.sin(realm.phase)*.13)
 if(kind==='arrive'){yaw=-.12;pitch=.004}
 if(kind==='cross'){
  const old=value
  value=mirrorSignal(value)
  record('Stack bridge   '+old+' → '+value)
 }
}
function stackHud(){
 $('header').textContent='● REC   '+String(take).padStart(2,'0')+'  /  THE STACK'
 $('aside').textContent='FLOOR '+realm.floor
 $('footer').textContent='SIGNAL   '+value+'\nG return to Low Water'
 $('#prompt').textContent=realm.ride>=0?'':realm.near()?'E  /  Ascend 37 floors':
  Math.abs(realm.z)<1.25?'Bridge  /  1 ⇄ 2':''
 $('#loss').style.opacity=0
}
function hud(){
 const near=nearby()
 $('header').textContent='● REC   '+String(take).padStart(2,'0')+'  /  '+regions[loc].name.toUpperCase()
 $('aside').textContent=top?'BEACON ONLINE':relays.map(o=>o.name+' ['+o.goal+']   '+(o.on?'ONLINE':bearing(o))).join('\n')+'\nBeacon   '+(won?'ONLINE':bearing(door))
 const tools=(relays[0].on?'   C stillness in Tower':'')+(relays[1].on?'   C motion in Fen':'')
 $('footer').textContent='SIGNAL   '+value+tools+'\n'+(notes?
 ['GENERATION '+epoch+'  /  SIGNAL LOSS '+Math.round(entropy*100)+'%',...discoveries,...log].join('\n')+'\nTab close':'F pulse   Q probe   R reset   Tab recordings'+(top?'':'\nG enter Stack   V '+(realm.hidden?'show overlay':'clear overlay')))
 $('#prompt').textContent=syncing?'Hold still  /  '+Math.ceil(5-syncing)+' s   ·   Hold C to borrow stillness':
 elapsed<until?notice:top?'E  /  Descend':near?'E  /  '+(near===door?'Ascend tower':'Tune '+near.name+' relay'):''
 const fade=damage/3.6
 $('#loss').style.opacity=dead?1:fade*.86
 audio.volume=dead?0:.29*(1-fade*.85)
}
// The Burn shares the island but runs on the soundtrack's 16-beat clock.

const state={seen:0,items:[],jar:false,open:false,erased:false,next:null}
const jar={x:-26,z:-8}
let footNoise
let burnRisk=0,beatNow=0,prevTime=0,loops=0,ending=0,foreign=false,context,surf,hum,rise
const film=$('#film'),cut=$('#cut')
function soundBed(){
 if(context)return context.resume()
 context=new AudioContext()
 const noise=context.createBuffer(1,context.sampleRate*4,context.sampleRate)
 const data=noise.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 footNoise=noise
 if(!burnMode)return
 const source=context.createBufferSource(),filter=context.createBiquadFilter()
 source.buffer=noise;source.loop=true;filter.frequency.value=560
 surf=context.createGain();surf.gain.value=0
 source.connect(filter).connect(surf).connect(context.destination);source.start()
 hum=context.createOscillator();rise=context.createGain()
 rise.gain.value=0;hum.type='triangle'
 hum.connect(rise).connect(context.destination);hum.start()
}
// A heel impact followed by a short scrape. Keep these on the same
// audio clock as the surf so pause and resume don't pile up steps.
function footfall(force,stone,pan){
 if(!context||muted||context.state!=='running')return
 const out=context.createStereoPanner()
 out.pan.value=pan
 out.connect(context.destination)
 const now=context.currentTime
 function layer(delay,hz,level,length){
  const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain()
  source.buffer=footNoise
  filter.type='bandpass'
  filter.frequency.value=hz*(.9+.2*Math.random())
  filter.Q.value=.78
  const start=now+delay
  gain.gain.setValueAtTime(0,start)
  gain.gain.linearRampToValueAtTime(force*level,start+.009)
  gain.gain.exponentialRampToValueAtTime(.0001,start+length)
  source.connect(filter).connect(gain).connect(out)
  source.start(start,Math.random()*3,length)
 }
 layer(0,stone?193:107,.45,.24)
 layer(.03,stone?2450:840,stone?.037:.055,stone?.096:.22)
}
function addProp(id,x,z,brightness){
 const group=new T.Group(),h=ground(x,z)
 function part(m){group.add(m);return m}
 if(id==='bucket'){
  part(cyl(x,h+.24,z,.31,.51,metal,.22))
  part(cyl(x,h+.51,z,.32,.045,ivory))
 }else if(id==='gull'){
  part(mesh(new T.SphereGeometry(.22,12,8),ivory,x,h+.12,z)).scale.set(2,.56,1)
  part(box(x+.24,h+.15,z,.16,.05,.85,metal)).rotation.y=.55
 }else{
  part(cyl(x,h+.62,z,.04,1.36,metal))
  part(cyl(x,h+1.38,z,.17,.4,bright(brightness===4?0xff2961:0xffbd53)))
  part(cyl(x,h+1.64,z,.18,.13,metal,.23))
  if(brightness===4){
   const glow=new T.PointLight(0xff0047,17,6);glow.position.set(x,h+1.65,z);part(glow)
   for(let i=0;i<12;i++)part(cyl(x+.14*sin(i),h+1.33,z+.13*cos(i),.022,.63,bright(0xff5069))).rotation.z=sin(i)*.7
  }
 }
 scene.add(group)
 group.brightness=brightness
 state.items.push(group)
}
if(burnMode){
 // Suppress Low Water's radio installations and use a single L-shaped seam.
 for(const o of scene.children)if(relays.some(r=>hypot(o.position.x-r.x,o.position.z-r.z)<.4))o.visible=false
 const attr=seamGeo.attributes.position
 for(let i=0;i<attr.count;i++)if(attr.getX(i)>-8.8)attr.setY(i,-20)
 mist.material.color.set(0xff3356);mist.material.size=.062
 torch.visible=false
 addProp('gull',-13,4,0);addProp('bucket',-15,3,0)
 for(let i=0;i<4;i++)addProp('lamp',-16-i*2,2-i*2,2)
 addProp('coral',jar.x,jar.z,4)
 fitting(new T.CircleGeometry(.228,40),bright(0xb87028),0,hub,.059)
 $('small').textContent='FIELD RECORDING   /   02   THE BURN'
 $('dialog p').innerHTML='A red seam has opened west of the lighthouse.<br>Bring back the coral. Get inside.'
 $('details p').innerHTML='WASD walk · Mouse or arrows look · Shift run · Space jump<br>L flashlight · E interact · J jar · M sound · Esc pause'
 $('a').textContent='Low Water ↗'
 $('a').href='#'
}
function burnUse(){
 if(ending)return
 if(!state.jar&&dist(jar)<3){
  state.jar=true;state.items.at(-1).visible=false;say('Coral sealed  /  J to open')
 }else if(dist(door)<3.5){
  if(!state.erased)return say('No handle. Light behind the glass.')
  ending=1;state.open=false;state.next=null;cut.className='lens'
 }else say('Nothing in reach.')
}
const tape=[]
function capture(){
 if(tape.length&&elapsed-tape.at(-1).t<.06)return
 tape.push({t:elapsed,position:player.clone(),yaw,pitch,light:torch.visible,foreign,
  items:state.items.map(o=>o.visible)})
 while(tape.length&&elapsed-tape[0].t>8)tape.shift()
}
function rewind(){
 if(dead>2.35||!tape.length)return
 cut.className='rewind'
 const shot=tape[Math.floor(tape.length*dead/2.36)]
 player.copy(shot.position);yaw=shot.yaw;pitch=shot.pitch
 torch.visible=shot.light;foreign=shot.foreign
 state.items.forEach((o,i)=>o.visible=shot.items[i])
}
function burnDeath(cause){
 dead=2.9;keys.clear();state.next=null
 cut.className=cause==='taken'?'water':'ash'
 if(cause==='taken')yaw+=1.6
}
function burnReset(){
 tape.length=0;respawn();until=0;cut.className='';torch.visible=false
 state.seen=0;state.open=false;state.next=null;foreign=false
 state.items.forEach(o=>o.visible=true)
 if(state.jar){
  state.items.at(-1).visible=false
  player.set(X,ground(X,Z+6),Z+6);yaw=0;pitch=0;resetWalk()
 }
}
function burnFrame(dt){
 const t=audio.currentTime
 if(t<prevTime-1)loops+=192
 beatNow=loops+t/beat
 prevTime=t
 const nearDoor=dist(door)<4
 if(ending){
  if(ending===1&&state.open){ending=2;state.next=16*(1+Math.floor(beatNow/16))}
  if(ending===2&&beatNow>=state.next){cut.className='visitor';ending=3;state.next+=8}
  if(ending===3&&beatNow>=state.next){ending=4;cut.className='ash';state.next=null}
 }else if(dead){
  dead-=dt;if(dead<=0)burnReset();else rewind()
 }else{
  for(let i=0;i<4;i++)move(dt/4)
  if(foreign!==inBurn(player.x,player.z)){
   foreign=!foreign;state.next=null;until=0
  }
  capture()
  const victim=tick(state,dt,{foreign,water:nearDoor||player.y<1.05,light:torch.visible,nearDoor,beatNow})
  if(victim==='ash'||victim==='taken')burnDeath(victim)
  else if(victim==='door'){
   state.open=false
   hatch.visible=false;sun.shadow.needsUpdate=true
   say('The doorway is empty.')
  }
 }
 const swell=state.next==null?0:clamp(1-(state.next-beatNow)/4)
 burnRisk=Math.max(state.seen/3,foreign&&!torch.visible?swell*.84:0)
 const threat=state.seen>1&&!ending&&!dead
 if(context){
  surf.gain.setTargetAtTime(muted||foreign||threat||ending||dead?0:.24,context.currentTime,.07)
  hum.frequency.value=48+90*swell
  rise.gain.setTargetAtTime(muted?0:swell*.18+(threat?.12:0),context.currentTime,.045)
 }
 audio.volume=dead||threat||ending===4?0:foreign||state.open?.42:.085
 film.style.backgroundColor=foreign?'#a000432d':state.open?'#ca23361a':'transparent'
 $('#loss').style.opacity=threat?.52:0
 $('header').textContent='● REC  '+String(take).padStart(2,'0')
 $('aside').textContent=ending?'':state.jar?'Tower  '+bearing(door):'Coral  '+bearing(jar)
 $('footer').textContent=ending?'':'L light   '+(state.jar?'J jar  /  '+(state.open?'OPEN':'SEALED'):'E interact')
 $('#prompt').textContent=ending?['','J  /  Open the jar','','','AXIOM    /    END OF TAPE    ·    Enter to replay'][ending]:
 dead?'◀◀   REW':elapsed<until?notice:
 nearDoor?'E  /  Door':dist(jar)<3&&!state.jar?'E  /  Take jar':swell?'◉':''
 return swell
}

// Horror layer hook. Everything frightening lives in ./horror.
const realm=burnMode?null:overlay()
const horror=initHorror({gl,T,scene,inStack:()=>!!realm?.active,contact,sedge,scrub,surfaces:{lime,plate,bark:bark.map,wrack,halo:halo.material.map},cam,ground,zone,regions,player,torch,blockers,relays,door,say,record,burnMode,music:audio,
 aperture,archive,footAudio:()=>context,
 tower:{x:X,z:Z,h:H},
 lift(v){gait.vy=v},
 kill(clue){
  if(dead||top||ending)return
  if(burnMode)return burnDeath('taken')
  discoveries.add(clue);dead=2.8;syncing=0;keys.clear();notes=false
  say('END OF TAPE  /  '+String(take).padStart(2,'0')+'   ·   '+clue)
 }})
window.onhashchange=()=>location.reload()
const burnSun=new T.Color(0x9944ff),burnRose=new T.Color(0xff0928),burnFog=new T.Color(0x511635)
const baseSun=sun.color.clone(),baseRose=rose.color.clone(),baseFog=scene.fog.color.clone()
let last=performance.now()
seaFans(scene,ground,V(X,H,Z),contact,flora)
flora.plant(scene,grasses.filter(([x,z])=>!horror.sheltered(x,z)),branches,ground)
casualties({scene,ground,blockers,contact})
resetWalk()
highland(scene,marineLight)
if(!burnMode){
 scene.fog.color.setHex(0x634950)
 sun.color.setHex(0xe9ded4)
 rose.color.setHex(0xff5238)
 tenements(scene,marineLight,lime)
}
const pool=tidePool(scene,wind,dome,terrain,sea)
spray(scene,wind,haze,density)
let lastGrowth=-1
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const beaconDirection=V()
const flashes=$('#flashes')
flashes.checked=!motion.matches
motion.addEventListener('change',()=>{if(motion.matches)flashes.checked=false})
let layerTime=0
function frame(now){
 const dt=Math.max(0,Math.min(.08,(now-last)/1000));last=now // never negative: a negative first frame wrecked the exposure (garish flashes)
 const inside=!!realm?.active
 const live=menu.open?0:dt
 if(!menu.open){
  if(inside){
   keyboardLook(dt)
   layerTime+=dt
  }
  realm?.step(dt,yaw,keys,motion.matches,stackEvent)
  if(inside)stackHud()
  else{
   elapsed+=dt
   if(burnMode)burnFrame(dt)
   else {
   if(dead){dead-=dt;if(dead<=0)respawn()}
   else for(let i=0;i<4&&!dead;i++){move(dt/4);updateProbes(dt/4);survival(dt/4)}
   hud()
   }
   horror.update({dt,elapsed,heel:Math.floor(gait.phase/PI),reduced:motion.matches||!flashes.checked,yaw,pitch,loc,speed,value,take,dead,top,won,foreign,muted})
  }
 }
 const ecology=flora.update(elapsed,player)
 epoch=ecology.generation
 if(!menu.open&&!inside){
  const loss=dead?1:burnMode?burnRisk:damage/3.6
  entropy=dissipation(entropy,ecology.pressure,loss,dt)
  if(top||ending)entropy=0
 }
 if(elapsed-lastGrowth>.86){
  sun.shadow.needsUpdate=true
  lastGrowth=elapsed
 }
 const active=!top&&!dead&&!ending
 const scale=motion.matches||!active?0:1
 const {phase,run,fall,side,impact,grade,load}=gait
 const stride=gait.stride*scale
 const sway=stride*(.034-.014*run)*sin(phase)+scale*.118*fall*side
 const breathMotion=scale*(sin(elapsed*1.67)+.27*sin(elapsed*4.23))
 const bounce=-cos(phase*2)+.19*sin(phase*4-.43)
 const dip=active?fall*1.02+scale*(.14*impact+.1*sin(PI*load/.135)):0
 cam.position.copy(player)
 cam.position.x+=cos(yaw)*sway;cam.position.z-=sin(yaw)*sway
 cam.position.y=(active?gait.eye:player.y)+1.61-dip+stride*(.024+.022*run)*bounce+.009*breathMotion
 const nod=.0023*breathMotion+.006*stride*sin(2*phase-.74)+scale*(-.65*fall-.13*impact+.24*grade)
 const roll=.011*stride*sin(phase)+.002*breathMotion+scale*(.31*side*fall)
 cam.rotation.set(clamp(pitch+nod,-1.51,1.51),yaw+.004*stride*cos(phase),roll,'YXZ')
 torch.target.position.set(.13*stride*cos(phase),-.12+.066*stride*sin(2*phase+.4)-dip,-6)
 dome.position.copy(cam.position)
 mist.position.y=.06*sin(elapsed*2)
 wind.value=motion.matches&&menu.open?wind.value:now*.001
 breath.value=1+.15*sin(elapsed*.51)+.09*sin(elapsed*.21)+(won?.26:0)
 sun.intensity=1.6*breath.value*(1-.83*aperture.z)
 rose.intensity=.85+.42*sin(elapsed*.33)+1.84*aperture.z
 if(!won)beacon.color.setScalar(.72+2.6*Math.max(0,cos(wind.value*1.4))**8).multiply(new T.Color(1,.123,.037))
 beam.visible=won
 beam.rotation.y=elapsed*.49
 halo.material.color.copy(beacon.color)
 halo.material.opacity=won?.7:.62
 const streaks=rainGeo.attributes.position
 rain.position.copy(cam.position)
 for(let i=0;i<streaks.count;i+=2){
  const y=8-((8-drops[3*i+1]+elapsed*10)%16)
  const x=drops[3*i]-.225*y
  streaks.setXY(i,x,y);streaks.setXY(i+1,x+.036,y-.16)
 }
 streaks.needsUpdate=true
 if(burnMode){
  const blend=1-Math.exp(-dt*5)
  sun.color.lerp(foreign?burnSun:baseSun,blend)
  rose.color.lerp(foreign?burnRose:baseRose,blend)
  scene.fog.color.lerp(foreign?burnFog:baseFog,blend)
  scene.fog.density+=((foreign?.034:.015)-scene.fog.density)*blend
  density.value=scene.fog.density
 }
 pulse.step(dt,!inside&&!aperture.z&&flashes.checked&&active&&!menu.open,yaw)
 surge.value=pulse.light
 marineLight.blackout.value=pulse.ghost+pulse.light
 discharge.position.set(-sin(pulse.heading),.41,-cos(pulse.heading))
 discharge.intensity=pulse.light*6.5
 pool.visible=cam.position.distanceTo(pool.position)<33
 cam.updateMatrixWorld()
 beaconDirection.set(X,H+17,Z).applyMatrix4(cam.matrixWorldInverse).normalize()
 const layer=realm&&active?realm.view(live,cam,player,yaw,pitch,gait.air,Math.max(aperture.z,damage/3.6,nearby()?.67:0)):null
 const lid=inside?(realm.ride<0?0:clamp(Math.min(realm.ride,2.78-realm.ride)*1.8,0,1)):active?horror.lid():0
 recordFrame(scene,cam,elapsed+layerTime,dt,pulse,inside?0:entropy,beaconDirection,motion.matches,lid,layer)
 requestAnimationFrame(frame)
}
pause();frame(last)
