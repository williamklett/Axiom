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

import {walker,footing} from './footing.mjs'
const flat=()=>1
function hike(floor=flat,blockers=[]){
 const m=walker(flat,floor,blockers),p={x:0,y:1,z:0}
 m.reset(p)
 function move(frames,right=0,forward=1,run=false,yaw=0){
  for(let i=0;i<frames;i++){
   m.step(p,yaw,right,forward,run,16,.01)
  }
 }
 return {m,p,move}
}
test('uninterrupted travel across open ground stops at a solid obstacle',()=>{
 const {p,move}=hike(flat,[[0,-60,.5]])
 move(3000)
 assert.ok(p.z < -55)
 move(800)
 assert.ok(p.z>=-59.25&&p.z< -59.2)
})
test('rock triangles give footing, a running fall and a clean jump',()=>{
 const points=[[-.8,1.3,-2.4],[.8,1.3,-2.4],[0,1.3,-3]]
 const floor=footing(flat,[[0,-2.7,1,{count:3,getX:i=>points[i][0],getY:i=>points[i][1],getZ:i=>points[i][2]}]])
 assert.equal(floor(0,-2.5),1.3)
 assert.equal(floor(0,-2),1)
 for(const leap of [false,true]){
  const {m,p,move}=hike(floor)
  move(24,0,1,true)
  if(leap)m.leap()
  move(75,0,1,true)
  assert.equal(m.fall>.5,!leap)
  move(170)
  assert.ok(p.z< -3&&!m.fall&&!m.air)
 }
})

import {exposures} from './exposure.mjs'
test('exposures are isolated, bounded and hold one image each',()=>{
 const e=exposures(()=>0)
 let last=0,count=0
 for(let i=0;i<9000;i++){
  e.step(.01,true,0)
  assert.ok(e.light<=1&&e.ghost>=0&&e.ghost<1)
  if(e.capture){
   assert.ok(count?i-last>=1500:i>=600)
   last=i;count++
  }
 }
 assert.ok(count>=5)
})
test('disabling flashes clears the imprint and delays the next burst',()=>{
 const e=exposures(()=>0)
 for(let i=0;i<65;i++)e.step(.1,true,0)
 assert.ok(e.ghost>0)
 e.step(.01,false,0)
 assert.ok(!e.capture&&!e.ghost&&!e.light)
 for(let i=0;i<50;i++){
  e.step(.1,true,0)
  assert.equal(e.light,0)
 }
})
