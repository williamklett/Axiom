import {test} from 'node:test'
import assert from 'node:assert/strict'
import {regions,borders,zone} from './laws.mjs'
test('all border translations are reversible and maximize agreement',()=>{
 for(const [i,a] of regions.entries())for(const [j,b] of regions.entries()){
  const {map,score}=borders[i][j]
  assert.deepEqual(map.map(n=>borders[j][i].map[n]),[0,1,2,3])
  const count=m=>m.reduce((sum,x,u)=>sum+m.filter((y,v)=>b.op(x,y)===m[a.op(u,v)]).length,0)
  assert.equal(count(map),score)
  for(let k=0;k<256;k++){
   const m=[0,1,2,3].map(l=>k>>(2*l)&3)
   if(!m[0]&&new Set(m).size===4)assert.ok(count(m)<=score)
  }
 }
})
test('two pulses behave differently in each region',()=>{
 assert.deepEqual(regions.map(r=>r.op(1,1)),[2,0,1])
 const shore=zone(0,32),fen=zone(-22,-3),tower=zone(17,0)
 assert.equal(borders[shore][tower].map[2],3)
 assert.equal(regions[fen].op(borders[shore][fen].map[2],1),3)
})
import {exposure} from './laws.mjs'
test('opposite selection pressures and borrowed laws',()=>{
 for(const [area,speed,tool] of [[1,0,2],[2,4,1]]){
  assert.equal(exposure(area,speed,0,0,4),4)
  assert.equal(exposure(area,speed,tool,3,2),0)
  assert.equal(exposure(area,4-speed,0,2,1),0)
 }
 assert.equal(exposure(0,0,0,3,2),0)
})
import {tick} from './burn.mjs'
test('Burn takes debris before the dark player and the lanterns before the lit player',()=>{
 for(const light of [false,true]){
  const s={seen:0,items:[0,0,2,2,2,2,4].map((brightness,id)=>({id,brightness,visible:true}))}
  const step=beatNow=>tick(s,.02,{foreign:true,light,beatNow})
  step(0)
  assert.equal(step(16),0);assert.equal(step(32),1)
  if(light)for(let i=2;i<=5;i++)assert.equal(step(16*(i+1)),i)
  assert.equal(step(light?112:48),'ash')
 }
})
test('the door requires a brief pulse of light during selection',()=>{
 for(const [lit,seconds,outcome] of [[false,0,'ash'],[true,3,'taken'],[true,1.8,'door']]){
  const s={seen:0,open:true,next:16}
  assert.equal(tick(s,seconds,{light:lit,water:true,nearDoor:true,beatNow:16}),outcome)
 }
})

import {walkers,footing} from './mirror.mjs'
const flat=()=>1
function pair(floor=flat,blockers=[]){
 const m=walkers(flat,floor,blockers,()=>0),p={x:0,y:1,z:0}
 m.reset(p,0)
 function move(frames,right=0,forward=1,run=false,yaw=0){
  for(let i=0;i<frames;i++){
   m.step(p,yaw,right,forward,run,16,.01)
   assert.ok(Math.hypot(m.mate.x-p.x,m.mate.z-p.z)>=.73)
  }
 }
 return {m,p,move}
}
test('the double copies forward, lateral and backward travel on the right',()=>{
 const {m,p,move}=pair()
 const {x,z}=m.mate
 assert.ok(x>0&&z<0)
 move(100);move(50,1,0);move(30,0,-1)
 assert.ok(Math.hypot(m.mate.x-p.x-x,m.mate.z-p.z-z)<1e-6)
 move(220,0,0,false,Math.PI)
 assert.ok(m.mate.z>p.z&&m.mate.x<p.x)
})
test('both bodies are solid even with the double pinned against a wall',()=>{
 const {m,p}=pair()
 const {x,z}=m.mate
 // A narrow enclosure leaves the player room to approach from behind.
 const wall=[]
 for(let i=-12;i<=12;i++)wall.push([x+i*.25,z-.46,.2])
 const other=walkers(flat,flat,wall,()=>0)
 other.reset(p,0)
 for(let i=0;i<100;i++){
  other.step(p,-.38,0,1,true,16,.01)
  assert.ok(Math.hypot(other.mate.x-p.x,other.mate.z-p.z)>=.73)
 }
})
test('a grab resists, allows steering, trips, then releases',()=>{
 const {m,p,move}=pair()
 move(100);m.wait=0;move(152)
 assert.ok(m.pull>.95&&m.speed>0&&m.speed<1)
 const x=p.x
 move(35,1,0)
 assert.ok(p.x>x)
 move(60)
 assert.ok(m.fall>.65)
 move(200)
 assert.ok(!m.pull&&!m.fall&&m.speed>1.8)
})
test('rock triangles give footing, a running fall and a clean jump',()=>{
 const points=[[-.8,1.3,-2.4],[.8,1.3,-2.4],[0,1.3,-3]]
 const floor=footing(flat,[[0,-2.7,1,{count:3,getX:i=>points[i][0],getY:i=>points[i][1],getZ:i=>points[i][2]}]])
 assert.equal(floor(0,-2.5),1.3)
 assert.equal(floor(0,-2),1)
 for(const leap of [false,true]){
  const {m,p,move}=pair(floor)
  move(24,0,1,true)
  if(leap)m.leap()
  move(75,0,1,true)
  assert.equal(m.fall>.5,!leap)
  move(170)
  assert.ok(p.z< -3&&!m.fall&&!m.air)
 }
})

test('the pull needs physical contact and releases on separation',()=>{
 const {m,move}=pair()
 move(100);m.wait=0;move(150)
 assert.ok(m.pull>.9)
 m.mate.x+=2
 move(1)
 assert.equal(m.pull,0)
 move(100)
 assert.equal(m.fall,0)
})
