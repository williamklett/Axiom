import {lift,walkable} from './walk.mjs'

// Island coordinates are authoritative. Standing in the kitchen looking
// east is the same pose as looking north in the Stack's modelling space.
export const seam=4.25,deck=2.61,origin=32,end=25,span=13.72
export const local=(x,z)=>({x:z-origin,z:end+seam-x})
export const mirrorSignal=n=>((n&1)<<1)|((n&2)>>1)
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
export function phase(walls,terrain){
 const p={active:false,floor:86,ride:-1,bank:0,start:seam-3}
 function reset(){Object.assign(p,{active:false,floor:86,ride:-1,bank:0,start:seam-3})}
 function frontage(z){return Math.abs(z-origin)<=span}
 // The field lifts you to the floor on approach. On the way out it
 // releases you at that same elevation until you touch the island.
 function height(x,z){
  if(p.active)return deck
  if(x>seam||x<=p.start||!frontage(z))return -Infinity
  const lift=smooth((x-p.start)/(seam-p.start))
  return terrain(x,z)+(deck-terrain(x,z))*lift
 }
 function entering(from,x,z){
  return !p.active&&from.x<seam&&x>=seam&&frontage(z)
 }
 function clear(from,x,z,islandClear){
  if(p.active||entering(from,x,z)){
   if(x<seam)return frontage(z)&&islandClear(x,z)
   const q=local(x,z)
   return q.z>22.76?frontage(z):walkable(q.x,q.z,walls)
  }
  return islandClear(x,z)
 }
 function transfer(from,feet){
  if(p.active&&feet.x<seam||entering(from,feet.x,feet.z)){
   p.start=p.active?seam:seam-3
   p.active=!p.active
   p.bank=0
  }else if(!p.active){
   // Walking around the end of the strip puts you beneath its far edge.
   p.start=feet.x>=seam?seam:Math.max(seam-3,Math.min(p.start,feet.x))
  }
 }
 function near(feet){
  const q=local(feet.x,feet.z)
  return p.active&&Math.hypot(q.x-lift.x,q.z-lift.z)<1.79
 }
 function enter(feet){if(near(feet)&&p.ride<0)p.ride=0}
 function tick(feet,dt,event){
  if(!p.active)return
  if(p.ride>=0){
   const before=p.ride
   p.ride+=dt
   if(before<1.32&&p.ride>=1.32){
    p.floor+=37
    Object.assign(feet,{x:seam+end-20.3,y:deck,z:origin})
    p.bank=0
    event('arrive')
   }
   if(p.ride>2.78)p.ride=-1
   return
  }
  const q=local(feet.x,feet.z)
  if(Math.abs(q.z)>1.25)p.bank=0
  else if(Math.abs(q.x)>=11.25){
   const side=Math.sign(q.x)
   if(p.bank&&p.bank!==side)event('cross')
   p.bank=side
  }
 }
 function blend(x,z){
  const dx=x-seam
  const w=smooth(.5+(p.active?dx:-Math.abs(dx))/6)
  return p.active?w:w*smooth((span+1.5-Math.abs(z-origin))/1.5)
 }
 return Object.assign(p,{reset,height,clear,transfer,tick,near,enter,blend})
}
