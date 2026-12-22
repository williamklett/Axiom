import {advance,lift,slide} from './walk.mjs'

// Stack north points down the apartment aisle, island north at the beacon.
// Use the same rigid rotation for the camera and every island displacement.
export const turn=.12
const c=Math.cos(turn),s=Math.sin(turn)
export function phase(walls){
 const p={}
 function reset(){
  Object.assign(p,{x:0,z:21.34,vx:0,vz:0,floor:86,active:false,
   weight:p.hidden?0:.5,hidden:!!p.hidden,phase:0,stride:0,ride:-1,blocked:0,bank:0})
 }
 reset()
 function follow(dx,dz){
  if(p.active||p.hidden)return
  const distance=Math.hypot(dx,dz)
  const moved=slide(p,walls,dx*c+dz*s,dz*c-dx*s)
  if(distance>.001&&moved<distance*.45)p.blocked=.78
 }
 function toggle(){
  if(p.ride>=0)return
  p.active=!p.active
  p.vx=p.vz=p.stride=p.bank=p.blocked=0
 }
 const near=()=>Math.hypot(p.x-lift.x,p.z-lift.z)<1.79
 function enter(){
  if(p.active&&near()&&p.ride<0)p.ride=0
 }
 function step(dt,yaw,keys,reduced,events){
  p.blocked=Math.max(0,p.blocked-dt)
  const target=p.active?1:p.hidden?0:p.blocked>.22?.19:.5
  p.weight+=(target-p.weight)*(reduced?1:1-Math.exp(-dt*6.5))
  if(Math.abs(target-p.weight)<.005)p.weight=target
  if(!p.active)return
  if(p.ride>=0){
   const prev=p.ride
   p.ride+=dt
   if(prev<1.32&&p.ride>=1.32){
    p.floor+=37
    Object.assign(p,{x:0,z:21.34,vx:0,vz:0,stride:0,bank:0})
    events('arrive')
   }
   if(p.ride>2.78)p.ride=-1
   return
  }
  const axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b))
  const moved=advance(p,walls,dt,yaw+turn,axis('KeyD','KeyA'),axis('KeyW','KeyS'),keys.has('ShiftLeft')||keys.has('ShiftRight'))
  const before=p.phase
  p.phase+=moved*4.17
  p.stride=reduced?0:Math.min(1,moved/Math.max(.001,dt*1.6))
  if(Math.floor(before/Math.PI)!==Math.floor(p.phase/Math.PI))events('step')
  // A completed bridge traversal exchanges the low and high bits.
  // Turning back on the bridge cannot produce extra pulses.
  if(Math.abs(p.z)>1.25)p.bank=0
  else if(Math.abs(p.x)>=11.25){
   const side=Math.sign(p.x)
   if(p.bank&&p.bank!==side)events('cross')
   p.bank=side
  }
 }
 return Object.assign(p,{follow,step,reset,toggle,enter,near})
}
export const mirrorSignal=n=>((n&1)<<1)|((n&2)>>1)
