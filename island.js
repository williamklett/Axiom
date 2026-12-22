import {tick,inBurn,beat} from './burn.mjs'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {regions,zone,borders,exposure} from './laws.mjs'
import {initHorror} from './horror/index.js'
import skyURL from './breach.png'
import soilURL from './sand.png'
const $=s=>document.querySelector(s), menu=$('dialog')
const {sin,cos,hypot,PI}=Math, TAU=2*PI, V=(...v)=>new T.Vector3(...v)
let seed=48
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const scene=new T.Scene(), cam=new T.PerspectiveCamera(69,1,.045,350)
const gl=new T.WebGLRenderer({antialias:true})
document.body.prepend(gl.domElement)
onresize=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();gl.setPixelRatio(Math.min(devicePixelRatio,1.35));gl.setSize(innerWidth,innerHeight)}
onresize()
scene.fog=new T.FogExp2(0x647475,.014)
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
const sky=texture(skyURL),soil=texture(soilURL)
function mesh(geo,mat,x=0,y=0,z=0){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);scene.add(m);return m
}
// Sample the same radiance in the sky and in the wave reflections.
const breath={value:1}
const heavens=`
uniform sampler2D sky;
uniform float radiance;
vec3 skyLight(vec3 d){
 float u=.5+atan(d.x,-d.z)/6.283185;
 float v=min(.996,.405+.379*asin(clamp(d.y,-1.,1.)));
 vec2 pixel=vec2(u,max(.344,v));
 vec2 dx=dFdx(pixel),dy=dFdy(pixel);
 dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
 vec3 c=textureGrad(sky,pixel,dx,dy).rgb;
 float edge=smoothstep(.46,.5,abs(u-.5));
 c=mix(c,textureGrad(sky,vec2(1.-u,max(.344,v)),dx,dy).rgb,.5*edge);
 float power=smoothstep(.09,.76,max(c.r,c.g));
 c*=mix(.76,1.36*radiance,power);
 c+=power*vec3(.01,.064,.065)*smoothstep(.44,.56,u);
 return mix(vec3(.11,.16,.16),c,smoothstep(-.025,.11,d.y));
}`
const dome=mesh(new T.SphereGeometry(230,64,32),new T.ShaderMaterial({
 side:T.BackSide,uniforms:{sky:{value:sky},radiance:breath},
 vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:heavens+`
 varying vec3 dir;void main(){gl_FragColor=vec4(skyLight(normalize(dir)),1.);
 #include <colorspace_fragment>
 }`
}))
const matte=(color,opts)=>new T.MeshLambertMaterial({color,...opts})
const bright=color=>new T.MeshBasicMaterial({color})
const metal=matte(0x282728), wood=matte(0x493a2d), rust=matte(0x75402b), ivory=matte(0xc1bbab)
const box=(x,y,z,w,h,d,m)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z)
const cyl=(x,y,z,r,h,m,b=r)=>mesh(new T.CylinderGeometry(r,b,h,32),m,x,y,z)
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b))
function ground(x,z){
 const r=hypot(x*.98,z*.86)
 const dune=2.7*Math.exp(-((x-6)**2+(z+16)**2)/300)
 const raw=1.65+dune+.31*sin(x*.33+z*.22)+.21*cos(z*.55)+.12*sin(.84*x-.4*z)+.04*cos(x*2+z)
 return raw-.18*Math.max(0,r-32)-.07*Math.max(0,-x-8)
}
const terrain=new T.PlaneGeometry(124,124,248,248).rotateX(-PI/2)
const pts=terrain.attributes.position,colors=[]
for(let i=0;i<pts.count;i++){
 const x=pts.getX(i),z=pts.getZ(i),y=ground(x,z)
 pts.setY(i,y)
 const grass=clamp(.4+.4*sin(x*.36)+.22*cos(z*.7)+.15*rand())
 const shade=clamp(y*.62,.34,1)*(.76+.24*rand())*(1-.58*clamp(1-hypot(x-6,z+16)/6))
 colors.push(shade*(1-.59*grass),shade*(1-.42*grass),shade*(1-.63*grass))
}
soil.repeat.set(26,26)
terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrain.computeVertexNormals()
const sand=new T.MeshPhongMaterial({map:soil,vertexColors:true,bumpMap:soil,bumpScale:.055,specular:0x535858,shininess:24})
mesh(terrain,sand).receiveShadow=true
const sea=mesh(new T.PlaneGeometry(360,360,240,240).rotateX(-PI/2),new T.ShaderMaterial({
 uniforms:{time:{value:0},radiance:breath,sky:{value:sky}},
 vertexShader:`uniform float time; varying vec3 p;
 void main(){p=position;p.y+=.12*sin(p.x*.8+time*1.8)+.07*cos(p.z*1.5+p.x+time);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:heavens+`uniform float time;varying vec3 p;
 void main(){vec2 uv=p.xz;float a=0.;for(int i=1;i<7;i++){
 float k=float(i);a+=sin(uv.x*k*k+time*k+sin(uv.y*k+time)*2.)/k;uv=mat2(.8,.6,-.6,.8)*uv;}
 vec3 v=normalize(p-cameraPosition);vec3 r=reflect(v,normalize(vec3(.14*a,1.,.09*sin(a*4.))));
 vec3 c=skyLight(normalize(vec3(r.x,abs(r.y),r.z)));
 gl_FragColor=vec4(mix(vec3(.012,.036,.04)+c*.65,vec3(.10,.13,.14),smoothstep(12.,98.,distance(cameraPosition,p))),1.);
 #include <colorspace_fragment>
 }`
}))
// Weathered masonry, darkened where rain runs down from the gallery.
const canvas=document.createElement('canvas');canvas.width=canvas.height=1024
const ctx=canvas.getContext('2d')
ctx.fillStyle='#aaa89b';ctx.fillRect(0,0,1024,1024)
for(let i=0;i<46000;i++){
 ctx.fillStyle='rgba(35,29,18,'+rand()*.14+')'
 ctx.fillRect(rand()*1024,rand()**1.6*1024,1+rand()*4,rand()**5*73+2)
}
const plaster=new T.CanvasTexture(canvas);plaster.colorSpace=T.SRGBColorSpace
const X=6,Z=-16,H=ground(X,Z)
cyl(X,H+7,Z,2.15,16,matte(0xffffff,{map:plaster}),3.35)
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
box(X,H+1,Z+3.6,1.27,3.19,.08,rust)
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
const rock=matte(0x494844,{flatShading:true}),bark=matte(0x302b25)
const batches=new Map()
function batch(g,m){
 if(!batches.has(m)) batches.set(m,[])
 batches.get(m).push(g.index?g.toNonIndexed():g)
}
function stick(a,b,r,s,m){
 const d=b.clone().sub(a),mid=a.clone().lerp(b,.5)
 const g=new T.CylinderGeometry(s,r,d.length(),6)
 g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()))
 batch(g.translate(...mid),m)
}
function branch(a,d,r,n){
 const b=a.clone().add(d)
 stick(a,b,r,r*.65,bark)
 if(n>0) for(let i=0;i<2;i++){
  const v=d.clone().normalize().add(V(rand()*1.8-.9,rand()-.45,rand()*1.8-.9)).setLength(d.length()*(.58+.24*rand()))
  branch(b,v,r*.62,n-1)
 }
}
const blades=[]
for(let i=0;i<2100;i++){
 const x=rand()*90-45,z=rand()*100-50,y=ground(x,z),path=Math.abs(x-(32-z)/8)<2&&z> -14
 if(y<-.35||path||hypot(x-X,z-Z)<5) continue
 if(i<350){
  const r=.15+rand()**3*1.48
  batch(new T.DodecahedronGeometry(r,0).scale(1,.4+rand()*.5,.83).rotateY(x).translate(x,y-.08,z),rock)
  if(r>.55)blockers.push([x,z,r*.83])
 }else if(i<515 && y>.4 && (x>10||x< -7||z< -19)){
  branch(V(x,y-.25,z),V(rand()-1,1+rand()*2,rand()-.5),.1+rand()*.22,5)
  blockers.push([x,z,.32])
 }else if(y>.52){
  for(let j=0;j<34;j++){
   const a=x+rand()*2-1,b=z+rand()*2-1,h=ground(a,b)-.06
   blades.push(a-.042,h,b,a+.042,h,b+.04,a+rand()*.46,h+.14+rand()*.59,b+rand()*.39)
  }
 }
}
const grass=new T.BufferGeometry()
grass.setAttribute('position',new T.Float32BufferAttribute(blades,3));grass.computeVertexNormals()
mesh(grass,matte(0x595637,{side:T.DoubleSide}))
for(const [m,geos] of batches)mesh(mergeGeometries(geos),m)
// A line of floating spray delineates each change of algebra.
scene.traverse(o=>{
 if(o.isMesh && o.material.isMeshLambertMaterial){
  o.castShadow=o.geometry!==grass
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
const mist=new T.Points(seamGeo,new T.PointsMaterial({color:0xc5fff6,size:.032,transparent:true,opacity:.64}))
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
const torch=new T.SpotLight(0xfff0ce,83,30,.48,.84,1.65)
scene.add(cam);cam.add(torch,torch.target);torch.position.set(.19,-.18,0);torch.target.position.set(0,-.1,-6)
const audio=new Audio('undertow.wav')
audio.loop=true;audio.volume=.29
const keys=new Set(), player=V(0,ground(0,32),32)
let yaw=-.12,pitch=.205,vy=0,walking=0,loc=0,value=0,elapsed=0,until=0,notice='',muted=false,notes=false,top=false,won=false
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
 damage=exposure(loc,speed,tool(),damage,dt)
 if(damage>=3.6){
  const clue=loc===1?'The tape lost me when I stopped.':'Every footstep erased a little more of me.'
  discoveries.add(regions[loc].name+' / '+clue)
  dead=2.8;syncing=0;keys.clear();notes=false
  say('END OF TAPE  /  '+String(take).padStart(2,'0')+'   ·   '+clue)
  return
 }
 if(syncing){
  if(speed>1||nearby()!==door){syncing=0;say('Contact lost. Stay still.')}
  else if((syncing+=dt)>=5){syncing=0;ascend()}
 }
}
function respawn(){
 take++;damage=dead=vy=value=loc=0
 player.set(0,ground(0,32),32);yaw=-.12;pitch=.205
 say('Tape '+take+'  /  Tab to review recordings')
}
function ascend(){
 won=top=true;player.set(X,H+15.44,Z-2.3);vy=0;yaw=0;pitch=.14
 beacon.color.set(0xffffcf);say('Beacon online  /  Low Water complete')
}
function use(){
 if(top){top=false;player.set(X,ground(X,Z+5),Z+5);yaw=PI;pitch=0;return}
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
 if(burnMode)soundBed()
 menu.close();$('button').textContent='RESUME ↗';lock()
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
  case 'KeyM':muted=!muted;audio.muted=muted;if(!muted)audio.play();say(muted?'Sound off':'Sound on');break
  case 'KeyL':torch.visible=!torch.visible;break
  case 'KeyF':{
   const old=value,r=regions[loc];value=r.op(value,1)
   const line=r.name+'  /  '+old+' + 1 → '+value;record(line);say(line);break
  }
  case 'KeyR':value=0;say('Signal cleared');break
  case 'KeyE':use();break
  case 'KeyQ':cast();break
  case 'Space':if(!top&&player.y<=ground(player.x,player.z)+.04)vy=5.5
 }
}
function move(dt){
 const key=k=>Number(keys.has(k))
 look((key('ArrowRight')-key('ArrowLeft'))*720*dt,(key('ArrowDown')-key('ArrowUp'))*660*dt)
 if(top)return
 const dir=V(key('KeyD')-key('KeyA'),0,key('KeyS')-key('KeyW')).normalize().applyAxisAngle(V(0,1,0),yaw)
 const step=dt*(key('ShiftLeft')||key('ShiftRight')?7:3.9)
 const px=player.x,pz=player.z
 function clear(x,z){return ground(x,z)>.04&&!blockers.some(([a,b,r])=>hypot(x-a,z-b)<r+.24)}
 if(clear(player.x+dir.x*step,player.z))player.x+=dir.x*step
 if(clear(player.x,player.z+dir.z*step))player.z+=dir.z*step
 speed=hypot(player.x-px,player.z-pz)/dt
 const next=zone(player.x,player.z)
 if(!burnMode&&next!==loc){
  const {score,map}=borders[loc][next]
  const line=regions[loc].name+' → '+regions[next].name+'   '+value+' → '+map[value];record(line);say(line)
  value=map[value];loc=next
 }
 vy-=dt*regions[loc].g;player.y+=dt*vy
 const h=ground(player.x,player.z)
 if(player.y<=h){player.y=h;vy=0;walking+=dir.length()*step*2.65}
}
function bearing(o){
 const angle=Math.atan2(o.x-player.x,player.z-o.z)+yaw
 return '↑↗→↘↓↙←↖'[(Math.round(angle*8/TAU)%8+8)%8]+' '+Math.round(dist(o))+'m'
}
function hud(){
 const near=nearby()
 $('header').textContent='● REC   '+String(take).padStart(2,'0')+'  /  '+regions[loc].name.toUpperCase()
 $('aside').textContent=top?'BEACON ONLINE':relays.map(o=>o.name+' ['+o.goal+']   '+(o.on?'ONLINE':bearing(o))).join('\n')+'\nBeacon   '+(won?'ONLINE':bearing(door))
 const tools=(relays[0].on?'   C stillness in Tower':'')+(relays[1].on?'   C motion in Fen':'')
 $('footer').textContent='SIGNAL   '+value+tools+'\n'+(notes?
 [...discoveries,...log].join('\n')+'\nTab close':'F pulse   Q probe   R reset   Tab recordings')
 $('#prompt').textContent=syncing?'Hold still  /  '+Math.ceil(5-syncing)+' s   ·   Hold C to borrow stillness':
 elapsed<until?notice:top?'E  /  Descend':near?'E  /  '+(near===door?'Ascend tower':'Tune '+near.name+' relay'):''
 const fade=damage/3.6
 $('#loss').style.opacity=dead?1:fade*.86
 audio.volume=dead?0:.29*(1-fade*.85)
}
// The Burn shares the island but runs on the soundtrack's 16-beat clock.
const burnMode=location.hash==='#burn'
const state={seen:0,items:[],jar:false,open:false,erased:false,next:null}
const jar={x:-26,z:-8}
let beatNow=0,prevTime=0,loops=0,ending=0,foreign=false,context,surf,hum,rise
const film=$('#film'),cut=$('#cut')
function soundBed(){
 if(context)return context.resume()
 context=new AudioContext()
 const noise=context.createBuffer(1,context.sampleRate*4,context.sampleRate)
 const data=noise.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 const source=context.createBufferSource(),filter=context.createBiquadFilter()
 source.buffer=noise;source.loop=true;filter.frequency.value=560
 surf=context.createGain();surf.gain.value=0
 source.connect(filter).connect(surf).connect(context.destination);source.start()
 hum=context.createOscillator();rise=context.createGain()
 rise.gain.value=0;hum.type='triangle'
 hum.connect(rise).connect(context.destination);hum.start()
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
 cyl(X,H+1.62,Z+3.7,.22,.07,bright(0xffb462)).rotation.x=PI/2
 $('small').textContent='FIELD RECORDING   /   02   THE BURN'
 $('dialog p').innerHTML='A red seam has opened west of the lighthouse.<br>Bring back the coral. Get inside.'
 $('dialog p+p').innerHTML='WASD walk · Mouse or arrows look · Shift run · Space jump<br>L flashlight · E interact · J jar · M sound · Esc pause'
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
  player.set(X,ground(X,Z+6),Z+6);yaw=0;pitch=0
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
   for(const o of scene.children)if(o.position.x===X&&o.position.z>Z+3&&o.position.z<Z+4)o.visible=false
   say('The doorway is empty.')
  }
 }
 const swell=state.next==null?0:clamp(1-(state.next-beatNow)/4)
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
const horror=initHorror({T,scene,cam,ground,zone,regions,player,torch,blockers,relays,door,say,record,burnMode,
 tower:{x:X,z:Z,h:H},
 kill(clue){
  if(dead||top||ending)return
  if(burnMode)return burnDeath('taken')
  discoveries.add(clue);dead=2.8;syncing=0;keys.clear();notes=false
  say('END OF TAPE  /  '+String(take).padStart(2,'0')+'   ·   '+clue)
 }})
window.onhashchange=()=>location.reload()
let last=performance.now()
function frame(now){
 const dt=Math.min(.08,(now-last)/1000);last=now
 if(!menu.open){
  elapsed+=dt
  if(burnMode)burnFrame(dt)
  else {
  if(dead){dead-=dt;if(dead<=0)respawn()}
  else for(let i=0;i<4&&!dead;i++){move(dt/4);updateProbes(dt/4);survival(dt/4)}
  hud()
  }
  horror.update({dt,elapsed,yaw,pitch,loc,speed,value,take,dead,top,won,foreign,muted})
 }
 cam.position.copy(player);cam.position.y+=1.61+.032*sin(walking)+.009*sin(elapsed*2)
 cam.rotation.set(pitch+.002*sin(elapsed*1.8),yaw,.004*sin(walking*.5),'YXZ')
 dome.position.copy(cam.position)
 mist.position.y=.06*sin(elapsed*2)
 sea.material.uniforms.time.value=elapsed
 breath.value=1+.15*sin(elapsed*.51)+.09*sin(elapsed*.21)+(won?.26:0)
 sun.intensity=1.6*breath.value
 rose.intensity=.85+.42*sin(elapsed*.33)
 if(!won)beacon.color.setScalar(.15+.85*Math.max(0,cos(elapsed*1.4))**12).multiply(new T.Color(1,.15,.05))
 beam.visible=won
 beam.rotation.y=elapsed*.49
 halo.material.color.copy(beacon.color)
 halo.material.opacity=won?.7:.45
 const streaks=rainGeo.attributes.position
 rain.position.copy(cam.position)
 for(let i=0;i<streaks.count;i+=2){
  const y=8-((8-drops[3*i+1]+elapsed*10)%16)
  const x=drops[3*i]-.225*y
  streaks.setXY(i,x,y);streaks.setXY(i+1,x+.036,y-.16)
 }
 streaks.needsUpdate=true
 if(foreign){
  sun.color.set(0x9944ff);rose.color.set(0xff0928)
  scene.fog.color.set(0x511635);scene.fog.density=.034
 }else if(burnMode){
  sun.color.set(0xb9fff6);rose.color.set(0xff9279)
  scene.fog.color.set(0x647475);scene.fog.density=.014
 }
 gl.render(scene,cam)
 requestAnimationFrame(frame)
}
pause();frame(last)
