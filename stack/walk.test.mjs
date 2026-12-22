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
