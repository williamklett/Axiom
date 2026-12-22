import * as T from 'three'
import {createStack} from './world.js'
import {phase,turn} from './phase.mjs'

export function overlay(){
 const {scene,walls,update}=createStack()
 const p=phase(walls)
 const camera=new T.PerspectiveCamera(61,1,.036,630)
 let age=0,noticed=-100
 function view(dt,island,feet,yaw,pitch,air,obscure){
  age+=dt
  if(p.active&&Math.abs(p.z)<1.3&&Math.abs(p.x)<7&&age-noticed>66)noticed=age
  const a=age-noticed,watch=Math.max(0,Math.min(1,a/3,(10-a)/2))
  if(!p.weight)return null
  update(dt,age,p.floor,watch)
  if(camera.aspect!==island.aspect||camera.fov!==island.fov){
   camera.aspect=island.aspect;camera.fov=island.fov;camera.updateProjectionMatrix()
  }
  const angle=yaw+turn
  const sway=p.active?.024*p.stride*Math.sin(p.phase):
   (island.position.x-feet.x)*Math.cos(yaw)-(island.position.z-feet.z)*Math.sin(yaw)
  const eye=p.active?1.585-.026*p.stride*Math.cos(2*p.phase):
   Math.max(.56,Math.min(2.71,island.position.y-feet.y+air))
  camera.position.set(p.x+sway*Math.cos(angle),eye,p.z-sway*Math.sin(angle))
  if(p.active)camera.rotation.set(pitch,angle,.007*p.stride*Math.sin(p.phase),'YXZ')
  else {camera.rotation.copy(island.rotation);camera.rotation.y+=turn}
  return {scene,camera,weight:p.active?p.weight:p.weight*(1-.8*obscure)}
 }
 return Object.assign(p,{view})
}
