import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {regions,zone,borders} from './laws.mjs'
import skyURL from './sky.png'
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
scene.fog=new T.FogExp2(0x788285,.017)
scene.add(new T.HemisphereLight(0xc4cfd9,0x676152,1.13))
const sun=new T.DirectionalLight(0xffebcd,1.06)
sun.position.set(-30,19,-12);scene.add(sun)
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
const dome=mesh(new T.SphereGeometry(230,64,32),new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false,color:0xcdced2}))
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
mesh(terrain,matte(0xffffff,{map:soil,vertexColors:true}))
const sea=mesh(new T.PlaneGeometry(360,360,240,240).rotateX(-PI/2),new T.ShaderMaterial({
 uniforms:{time:{value:0},sky:{value:sky}},
 vertexShader:`uniform float time; varying vec3 p;
 void main(){p=position;p.y+=.12*sin(p.x*.8+time*1.8)+.07*cos(p.z*1.5+p.x+time);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform float time;uniform sampler2D sky;varying vec3 p;
 void main(){vec2 uv=p.xz;float a=0.;for(int i=1;i<7;i++){
 float k=float(i);a+=sin(uv.x*k*k+time*k+sin(uv.y*k+time)*2.)/k;uv=mat2(.8,.6,-.6,.8)*uv;}
 vec3 v=normalize(p-cameraPosition);vec3 r=reflect(v,normalize(vec3(.14*a,1.,.09*sin(a*4.))));
 vec3 c=texture2D(sky,vec2(.5+atan(r.z,r.x)/6.28,.5+abs(r.y)*.32)).rgb;
 gl_FragColor=vec4(mix(vec3(.012,.036,.04)+c*.44,vec3(.10,.13,.14),smoothstep(12.,98.,distance(cameraPosition,p))),1.);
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
let yaw=-.12,pitch=.115,vy=0,walking=0,loc=0,value=0,elapsed=0,until=0,notice='',muted=false,notes=false,top=false,won=false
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
  if(p.age>9||hypot(q.x-X,q.z-Z)<3.1){
   scene.remove(p.m);probes.splice(i,1)
  }
 }
}
const dist=o=>hypot(o.x-player.x,o.z-player.z)
function nearby(){return [...relays,door].find(o=>dist(o)<3.3)}
function use(){
 if(top){top=false;player.set(X,ground(X,Z+5),Z+5);yaw=PI;pitch=0;return}
 const obj=nearby()
 if(!obj)return say('Move closer to a relay or the tower door.')
 if(obj===door){
  if(!relays.every(r=>r.on))return say('Both relays must be online.')
  won=top=true;player.set(X,H+15.44,Z+2.3);vy=0;yaw=PI;pitch=-.43
  beacon.color.set(0xffffcf);say('Beacon online  /  Low Water complete')
 }else if(obj.on){say(obj.name+' already online')}else if(value===obj.goal){
  value=0
  obj.on=true;obj.lamp.color.set(0x62ffb4);obj.glow.color.set(0x62ffb4)
  say(obj.name+' online  ·  Signal absorbed')
 }else say(loc===2?'Bring 2 from the strand, then pulse here.':'Carry 2 across from the strand.')
}
function look(dx,dy){yaw-=dx*.0023;pitch=clamp(pitch-dy*.0023,-1.48,1.48)}
function pause(){
 keys.clear();audio.pause()
 if(document.pointerLockElement)document.exitPointerLock()
 if(!menu.open)menu.showModal()
}
function lock(){gl.domElement.requestPointerLock?.()?.catch(()=>say('Drag to look around'))}
$('button').onclick=()=>{
 menu.close();$('button').textContent='RESUME ↗';lock()
 if(!muted)audio.play().catch(()=>say('Sound unavailable'))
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
 if(e.repeat)return
 keys.add(e.code)
 switch(e.code){
  case 'Escape':pause();break
  case 'Tab':notes=!notes;break
  case 'KeyM':muted=!muted;audio.muted=muted;if(!muted)audio.play();say(muted?'Sound off':'Sound on');break
  case 'KeyL':torch.visible=!torch.visible;break
  case 'KeyF':{
   const old=value,r=regions[loc];value=r.op(value,1)
   say(old+' '+r.sign+' 1 = '+value);break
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
 function clear(x,z){return ground(x,z)>.04&&!blockers.some(([a,b,r])=>hypot(x-a,z-b)<r+.24)}
 if(clear(player.x+dir.x*step,player.z))player.x+=dir.x*step
 if(clear(player.x,player.z+dir.z*step))player.z+=dir.z*step
 const next=zone(player.x,player.z)
 if(next!==loc){
  const {score,map}=borders[loc][next]
  say('Signal '+value+' → '+map[value]+'  ·  '+score+'/16 combinations preserved')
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
function exceptions(from,to){
 const {map}=borders[from][to],fail=[]
 for(let a=1;a<4;a++)for(let b=a;b<4;b++){
  if(map[regions[from].op(a,b)]!==regions[to].op(map[a],map[b]))fail.push(a+regions[from].sign+b)
 }
 return fail.length?'   fails: '+fail.join(', '):''
}
function hud(){
 const r=regions[loc],near=nearby()
 $('header').textContent=r.name.toUpperCase()+'   /   '+r.g+' m/s²'
 $('aside').textContent=top?'BEACON ONLINE':relays.map(o=>o.name+' ['+o.goal+']   '+(o.on?'ONLINE':bearing(o))).join('\n')+'\nBeacon   '+(won?'ONLINE':bearing(door))
 $('footer').textContent='SIGNAL   '+value+'    /    '+r.law+'\n'+(notes?
 regions.map((b,j)=>b.name+'   '+[0,1,2,3].map(n=>n+b.sign+'1='+b.op(n,1)).join('  ')).join('\n')+'\n\nFrom here, signals 0 1 2 3 become\n'+regions.map((b,j)=>b.name+'   '+borders[loc][j].map.join(' ')+'   '+borders[loc][j].score+'/16'+exceptions(loc,j)).join('\n')+'\nFailures list unordered pairs. Each relay absorbs its signal.':
 'F pulse   Q probe   R reset   Tab notes')
 $('#prompt').textContent=elapsed<until?notice:top?'E  /  Descend':near?'E  /  '+(near===door?'Ascend tower':'Tune '+near.name+' relay'):''
}
let last=performance.now()
function frame(now){
 const dt=Math.min(.08,(now-last)/1000);last=now
 if(!menu.open){
  elapsed+=dt
  for(let i=0;i<4;i++){move(dt/4);updateProbes(dt/4)}
  hud()
 }
 cam.position.copy(player);cam.position.y+=1.61+.032*sin(walking)+.009*sin(elapsed*2)
 cam.rotation.set(pitch+.002*sin(elapsed*1.8),yaw,.004*sin(walking*.5),'YXZ')
 dome.position.copy(cam.position)
 mist.position.y=.06*sin(elapsed*2)
 sea.material.uniforms.time.value=elapsed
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
 gl.render(scene,cam)
 requestAnimationFrame(frame)
}
pause();frame(last)
