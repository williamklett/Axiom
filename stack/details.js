import * as T from 'three'
import {V} from './build.js'

// Each tenant leaves a different trace in the same floor plan.
export function furnish(b,plants){
 const {box,block,cylinder,add,wood,concrete,glow,velvet,shadow,tube,cable,rand}=b
 const {plant,creeper}=plants
 const black=0x1b1620,brass=0xa77a44,cream=0xdabcd3
 for(const s of [-1,1])for(const x of [-9,0,9]){
  const w=x?5:4,z=a=>s*a
  const wall=x+s*(w-.18)
  // Shallow cabinets, old switches, picture hooks, slack appliance cables.
  box(wall-s*.23,.39,z(17.91),.56,.78,3.31,0x975134,wood)
  block(wall-s*.23,z(17.91),.56,3.31)
  box(wall-s*.23,.809,z(17.91),.59,.065,3.36,black)
  for(let j=0;j<4;j++){
   box(wall-s*.524,.41,z(16.7+j*.81),.044,.67,.773,0x8a5a49,wood)
   box(wall-s*.563,.59,z(16.7+j*.81),.036,.043,.29,brass)
  }
  for(const dir of [-1,1]){
   box(x+dir*2.21,1.28,z(14.14),.115,.18,.037,cream)
   box(x+dir*2.21,1.28,z(14.17),.042,.09,.032,black)
  }
  const corner=x-s*(w-1.5)
  box(corner,1.07,z(22.88),2.87,2.14,.08,0x714531,wood)
  for(let i=0;i<4;i++){
   box(corner-.994+i*.66,1.05,z(22.811),.64,2,.091,0x643d35,wood)
   cylinder(corner-.994+i*.66,.98,z(22.748),.021,.021,.22,brass)
  }
  for(let j=0;j<4;j++)plant(wall-s*.26,.85,z(16.54+.66*j),.3+rand()*.52)
  if(x===0&&s===1){
   // A rack of records and an amplifier. The turntable has been left on.
   box(wall-.23,1.05,19.01,.48,.375,.91,black)
   for(let j=0;j<6;j++){
    add(new T.CylinderGeometry(.03,.03,.056,10).rotateZ(Math.PI/2),brass,wall-.492,1.1,18.73+j*.105)
    box(wall-.49,.99,18.73+j*.105,.01,.018,.04,0xff4623,glow)
   }
   cylinder(wall-.25,1.251,19.01,.207,.207,.022,black)
   cylinder(wall-.25,1.267,19.01,.067,.067,.012,0xe5552f)
   tube(V(wall-.09,1.32,19.27),V(wall-.27,1.31,19.13),.01,cream)
   for(let i=0;i<3;i++){
    const a=16.8+i*1.08
    box(wall,1.93,a,.065,1.3,.95,black)
    box(wall-.041,1.93,a,.021,1.21,.87,0xd0b390,concrete)
    add(new T.CircleGeometry(.337,40).rotateY(-Math.PI/2),[0x802330,black,0x194144][i],wall-.056,2.05,a)
    for(let k=0;k<9;k++)box(wall-.059,1.49+k*.022,a,.013,.013,.23+k*.034,black)
   }
  }else if(x*s<0){
   // Unmade beds at the far end of the building.
   const bed=x-s*(w-2.48)
   box(bed,.24,z(19.51),1.42,.43,2.39,black,wood)
   box(bed,.5,z(19.51),1.48,.25,2.39,0xcbaf92,velvet,.096)
   box(bed,.688,z(20.28),1.16,.22,.6,0xe7cda6,velvet,.108)
   block(bed,z(19.51),1.48,2.39);shadow(bed,z(19.51),3.6,4.65)
   const sheet=new T.PlaneGeometry(1,1,34,32),p=sheet.attributes.position
   for(let j=0;j<=32;j++)for(let i=0;i<=34;i++){
    const a=i/17-1,u=j/32
    p.setXYZ(j*35+i,.85*Math.tanh(a*1.86),.68+.04*Math.sin(a*18+u*6)+.05*Math.sin(16*u+a*6)-.47*a**8-.49*u**16,s*(.68-1.81*u+.077*Math.sin(a*6)))
   }
   sheet.computeVertexNormals()
   add(sheet,s>0?0x5f7b69:0xab182a,bed,0,z(19.74),velvet)
  }else{
   for(let j=0;j<3;j++){
    box(wall-s*.12,1.34+j*.53,z(18),.35,.053,3.8,black)
    creeper(wall-s*.33,2.44,z(16.47+j*1.27),.82+rand()*.93)
    for(let k=0;k<4;k++)plant(wall-s*.15,1.38+j*.53,z(16.58+.9*k),.31+rand()*.36)
   }
  }
  cable([V(wall,2.98,z(15)),V(wall-s*.09,2.62,z(18.5)),V(wall,2.89,z(20.5))],.014,black)
  for(const d of [-1,1]){
   const a=x+d*(w-.27)
   tube(V(a,3.06,z(14.26)),V(a,3.06,z(22.87)),.044,brass)
  }
 }
}
