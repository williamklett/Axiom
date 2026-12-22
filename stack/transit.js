import * as T from 'three'
import {V} from './build.js'

// The express cars never open on this floor. Their occupants stay
// perfectly still as they pass the player in the rain.
export function transit(b){
 const dark=new T.MeshPhongMaterial({color:0x160f19,specular:0x564146})
 const cabins=[]
 const geometry=new T.BoxGeometry()
 const egg=new T.SphereGeometry(1,12,10)
 const wheel=new T.CylinderGeometry(.032,.032,190,5)
 const person=new T.MeshBasicMaterial({color:0x100a14})
 for(const s of [-1,1]){
  const x=s*6.28,z=-s*7.34
  const group=new T.Group()
  group.position.set(x,-34,z)
  group.rotation.y=s>0?0:Math.PI
  b.scene.add(group)
  function part(g,m,x,y,z,w,h,d){
   const mesh=new T.Mesh(g,m)
   mesh.position.set(x,y,z);mesh.scale.set(w,h,d);group.add(mesh)
  }
  for(const d of [-1,1]){
   for(const i of [-1,1]){
    const cable=new T.Mesh(wheel,dark)
    cable.position.set(x+d*1.22,0,z+i*.81)
    b.scene.add(cable)
    part(geometry,dark,d*1.22,0,i*.81,.13,3.2,.13)
   }
   part(geometry,dark,0,d*1.44,0,2.62,.37,1.8)
   part(geometry,dark,0,d*.96,.82,2.38,.045,.046)
   part(geometry,dark,0,d*.96,-.82,2.38,.045,.046)
  }
  const glass=new T.MeshBasicMaterial({color:s===1?0xff6233:0x42ddd2,side:T.DoubleSide})
  part(geometry,glass,0,0,-.68,2.37,2.54,.042)
  part(geometry,glass,0,1.22,0,2.38,.032,1.51)
  for(let i=-1;i<=1;i++){
   const a=i*.63
   part(egg,person,a,.52,.11,.139,.186,.162)
   part(egg,person,a,-.14,.07,.267,.59,.193)
   part(geometry,person,a,.298,.1,.134,.245,.13)
   for(const d of [-1,1]){
    part(egg,person,a+d*.112,-.974,.11,.093,.59,.107)
    part(egg,person,a+d*.248,-.21,.075,.077,.595,.091)
   }
  }
  const halo=b.halo(x,0,z,glass.color,5,.22)
  cabins.push({group,halo,s})
 }
 return t=>{
  for(const {group,halo,s} of cabins){
   const y=s*(((t*4.62+(s>0?43:6))%126)-63)
   group.position.y=halo.position.y=y
  }
 }
}
