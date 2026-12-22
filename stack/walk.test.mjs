import test from 'node:test'
import assert from 'node:assert/strict'
import {walkable,advance} from './walk.mjs'

test('a sprint stops at the rail and the bridge crosses the open shaft',()=>{
 const p={x:0,z:14,vx:0,vz:0}
 const run=(x,z)=>{for(let i=0;i<150;i++)advance(p,[],.067,0,x,z,true)}
 run(0,1)
 assert.ok(p.z>=11.25&&p.z<11.52)
 run(1,0)
 assert.ok(p.x>13.4&&p.x<=13.72)
 Object.assign(p,{x:12,z:0,vx:0,vz:0})
 run(-1,0)
 assert.ok(p.x< -13.4&&p.x>=-13.72)
 assert.equal(walkable(0,5,[]),false)
})
test('furniture blocks diagonal travel without trapping the player',()=>{
 const p={x:0,z:20,vx:0,vz:0}
 const walls=[[-2,2,18,19]]
 for(let i=0;i<45;i++)advance(p,walls,.016,0,1,1,true)
 assert.ok(p.z>=19&&p.x>1)
 for(let i=0;i<90;i++)advance(p,walls,.016,0,0,-1,false)
 assert.ok(p.z>20)
})

import {phase,local,seam,deck,end,mirrorSignal} from './phase.mjs'
import {walker} from '../footing.mjs'

const land=()=>1.5
function crossing(z,walls=[],blockers=[]){
 const border=phase(walls,land),feet={x:0,y:land(),z}
 const gait=walker(land,land,blockers,border)
 gait.reset(feet)
 function walk(n,direction=1){
  let air=0,impact=0
  for(let i=0;i<n;i++){
   gait.step(feet,-direction*Math.PI/2,0,1,false,border.active?10:16,.01)
   air=Math.max(air,gait.air);impact=Math.max(impact,gait.impact)
  }
  return {air,impact}
 }
 return {feet,border,gait,walk}
}
test('the entire shimmer is traversable, with a continuous fade and a physical drop',()=>{
 for(const z of [19,24,28,32,35,39,45]){
  const {feet,border,gait,walk}=crossing(z)
  assert.equal(border.blend(0,z),0)
  assert.equal(border.blend(seam,z),.5)
  walk(410)
  assert.ok(border.active&&gait.vx>1.8)
  assert.equal(border.blend(feet.x,z),1)
  assert.equal(feet.y,deck)
  const {air,impact}=walk(430,-1)
  assert.ok(!border.active&&air>1&&impact>.8)
  assert.equal(feet.y,land())
  assert.ok(Math.abs(feet.z-z)<1e-6)
  walk(380)
  assert.ok(border.active)
 }
})
test('apartment furniture replaces island collision past the border',()=>{
 const {walk,feet,border}=crossing(32,[[-1,1,21,22]],[[6,32,.65]])
 walk(550)
 assert.ok(border.active&&local(feet.x,feet.z).z>=22&&feet.x>7)
})
test('the bridge swaps bits once per full crossing',()=>{
 const p=phase([],land),events=[]
 p.active=true
 for(const u of [-12,0,-12,0,12,13,0,-12])p.tick({x:seam+end,z:32+u},.05,e=>events.push(e))
 assert.deepEqual(events,['cross','cross'])
 assert.deepEqual([0,1,2,3].map(mirrorSignal),[0,2,1,3])
})
test('a lift ride commits once and returns to the apartment floor',()=>{
 const p=phase([],land),feet={x:seam+end+21.6,z:32,y:deck},events=[]
 p.active=true;p.enter(feet)
 for(let i=0;i<60;i++)p.tick(feet,.05,e=>events.push(e))
 assert.deepEqual(events,['arrive'])
 assert.equal(p.floor,123)
 assert.equal(local(feet.x,feet.z).z,20.3)
 p.reset()
 assert.equal(p.active,false)
 assert.equal(p.floor,86)
})
test('turning on landing climbs back without snapping up to the floor',()=>{
 const {walk,feet,border}=crossing(32)
 walk(300)
 walk(160,-1)
 assert.ok(!border.active&&feet.x>seam-3)
 assert.equal(feet.y,land())
 for(let i=0;i<180&&!border.active;i++){
  const y=feet.y
  walk(1)
  assert.ok(Math.abs(feet.y-y)<.06)
 }
 assert.ok(border.active)
})
