import {metropolis} from './city.js'
import {transit} from './transit.js'
import {furnish} from './details.js'
import * as T from 'three'
import {recorder} from '../camera.js'
import {build,V} from './build.js'
import {homes} from './home.js'
import {court} from './court.js'
import {advance,lift} from './walk.mjs'

const gl=new T.WebGLRenderer({antialias:true}),scene=new T.Scene()
const cam=new T.PerspectiveCamera(68,1,.036,630)
const draw=recorder(gl)
document.body.prepend(gl.domElement)
function size(){
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
 gl.setPixelRatio(Math.min(devicePixelRatio,1.4,Math.sqrt(2230000/(innerWidth*innerHeight))))
 gl.setSize(innerWidth,innerHeight)
}
size();addEventListener('resize',size)
scene.background=new T.Color(0x33172d)
scene.fog=new T.FogExp2(0x341c3c,.032)
scene.add(new T.HemisphereLight(0xafa9ed,0x8e5853,.66))
const b=build(scene),plants=homes(b),animate=court(b,plants)
furnish(b,plants)
const cars=transit(b)
const skyline=metropolis(b)
for(const s of [-1,1]){
 b.box(s*.53,1.36,-22.9,1.04,2.72,.12,0x504e54)
 b.box(s*1.1,1.41,-22.87,.094,2.83,.2,0x241f21)
 b.box(s*.9,1.23,-22.83,.024,2.35,.037,0x978375)
}
b.box(0,2.76,-22.84,2.3,.105,.12,0xff4932,b.glow)
b.light(0,2.53,-22.29,0xfc2437,4,4)
b.bake()
const menu=document.querySelector('dialog'),button=document.querySelector('button'),notice=document.querySelector('output')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const music=new Audio('underpass.wav')
music.loop=true;music.volume=.27
let audio,hum,muted=false,noticed=-100,next=0
function listen(){
 if(!audio){
  audio=new AudioContext()
  hum=audio.createGain();hum.gain.value=.043;hum.connect(audio.destination)
  for(const hz of [48,48.21,71.8,96.04]){
   const v=audio.createOscillator()
   v.frequency.value=hz;v.connect(hum);v.start()
  }
  const data=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate)
  const wave=data.getChannelData(0)
  for(let i=0;i<wave.length;i++)wave[i]=Math.random()*2-1
  const rain=audio.createBufferSource(),low=audio.createBiquadFilter()
  rain.buffer=data;rain.loop=true;low.frequency.value=2900
  rain.connect(low).connect(hum);rain.start()
 }
 if(!muted){audio.resume();music.play().catch(()=>{})}
}
function tap(hz,duration,gain){
 if(!audio||muted)return
 const t=audio.currentTime,o=audio.createOscillator(),v=audio.createGain()
 o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*.61,t+duration)
 v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(gain,t+.012);v.gain.exponentialRampToValueAtTime(.0001,t+duration)
 o.connect(v).connect(audio.destination);o.start();o.stop(t+duration)
}
const p={x:0,z:21.34,vx:0,vz:0},keys=new Set()
let yaw=0,pitch=.004,age=0,phase=0,previous=performance.now(),floor=86,ride=-1,until=0
const near=()=>Math.hypot(p.x-lift.x,p.z-lift.z)<1.79
function pause(){
 if(document.pointerLockElement)document.exitPointerLock()
 music.pause();audio?.suspend();keys.clear()
 if(!menu.open)menu.showModal()
}
button.onclick=()=>{
 menu.close();button.textContent='Resume ↗';listen()
 gl.domElement.requestPointerLock?.()?.catch(()=>{})
}
menu.oncancel=e=>e.preventDefault()
document.onpointerlockchange=()=>{if(!document.pointerLockElement)pause()}
document.onmousemove=e=>{
 if(!menu.open&&document.pointerLockElement&&ride<0){yaw-=e.movementX*.0021;pitch-=e.movementY*.0021}
}
document.onkeydown=e=>{
 if(menu.open||e.repeat)return
 keys.add(e.code)
 if(e.code==='Escape')pause()
 if(e.code==='KeyM'){
  muted=!muted
  if(muted){music.pause();audio?.suspend()}else listen()
 }
 if(e.code==='KeyE'&&near()&&ride<0){ride=age;tap(476,1.5,.062)}
}
document.onkeyup=e=>keys.delete(e.code)
window.onblur=pause
const pulse={light:0,ghost:0},drift=V()
function frame(now){
 const dt=Math.min(.067,(now-previous)*.001)
 previous=now
 let lid=0,stride=0
 if(!menu.open){
  age+=dt
  if(ride>=0){
   const a=age-ride
   lid=Math.min(1,a*1.8,(2.78-a)*1.8)
   if(a>=1.33&&p.z<0){
    floor+=37
    Object.assign(p,{x:0,z:21.34,vx:0,vz:0});yaw=0;pitch=.004
    until=age+5.6;tap(742,1.1,.034)
   }
   if(a>=2.78){lid=0;ride=-1}
  }else{
   const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b))
   yaw+=axis('ArrowLeft','ArrowRight')*dt*1.67
   pitch+=axis('ArrowUp','ArrowDown')*dt*1.25
   pitch=T.MathUtils.clamp(pitch,-1.47,1.47)
   const moved=advance(p,b.walls,dt,yaw,axis('KeyD','KeyA'),axis('KeyW','KeyS'),keys.has('ShiftLeft')||keys.has('ShiftRight'))
   const prev=phase
   phase+=moved*4.17;stride=motion.matches?0:Math.min(1,moved/Math.max(.001,dt*1.6))
   if(Math.floor(prev/Math.PI)!==Math.floor(phase/Math.PI))tap(Math.abs(p.z)<14?154:111,.22,.072)
  }
  notice.value=ride>=0?'':near()?'E  /  Ascend 37 floors':age<until?'Floor '+floor+'   /   You left the chair like that.':''
  if(age>next&&Math.abs(p.z)<1.3&&Math.abs(p.x)<7){
   noticed=age;next=age+66
   tap(76,4.3,.087)
  }
  const a=age-noticed,watch=Math.max(0,Math.min(1,a/3,(10-a)/2))
  if(audio)hum.gain.setTargetAtTime(.043+.045*watch,audio.currentTime,.35)
  animate(dt,age,floor,watch);cars(age);skyline(age,watch)
 }
 cam.position.set(p.x+.024*stride*Math.sin(phase)*Math.cos(yaw),1.585-.026*stride*Math.cos(2*phase),p.z-.024*stride*Math.sin(phase)*Math.sin(yaw))
 cam.rotation.set(pitch,yaw,.007*stride*Math.sin(phase),'YXZ')
 draw(scene,cam,age,dt,pulse,0,drift,motion.matches,lid)
 requestAnimationFrame(frame)
}
cars(0);skyline(0,0);animate(0,0,floor,0);pause();frame(previous)
