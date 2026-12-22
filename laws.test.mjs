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

import {mirrorPlane} from './mirror.mjs'
test('the double mirrors positions and headings across the same plane',()=>{
 const m=mirrorPlane(0,32,2,24)
 const near=(a,b)=>assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-9)
 near(m.point(0,32),[2,24])
 near(m.point(1,28),[1,28])
 near(m.direction(2,-8),[-2,8])
 near(m.direction(8,2),[8,2])
 for(const p of [[7,-18],[1,33],[-21,4]])near(m.point(...m.point(...p)),p)
})
