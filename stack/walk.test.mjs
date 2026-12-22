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

import {phase,turn,mirrorSignal} from './phase.mjs'
test('the second walker follows the island bearing, respects rails and resets on a new take',()=>{
 const p=phase([])
 for(let i=0;i<150;i++)p.follow(Math.sin(turn)*.1,-Math.cos(turn)*.1)
 assert.ok(Math.abs(p.x)<1e-8)
 assert.ok(p.z>=11.25&&p.z<11.36)
 p.toggle()
 const z=p.z
 p.follow(0,1)
 assert.equal(p.z,z)
 p.reset()
 assert.equal(p.z,21.34)
 assert.equal(p.weight,.5)
 assert.equal(p.active,false)
})
test('crossing the entire bridge swaps bits only once and the return inverts it',()=>{
 const p=phase([])
 let v=1,count=0
 const cycle=(key,n)=>{
  const input=new Set([key,'ShiftLeft'])
  for(let i=0;i<n;i++)p.step(.05,-turn,input,false,k=>{
   if(k==='cross'){v=mirrorSignal(v);count++}
  })
 }
 p.toggle()
 Object.assign(p,{x:-12,z:0})
 cycle('KeyD',55);cycle('KeyA',76)
 assert.equal(count,0)
 cycle('KeyD',170)
 assert.equal(count,1);assert.equal(v,2)
 cycle('KeyA',170)
 assert.equal(count,2);assert.equal(v,1)
 assert.deepEqual([0,1,2,3].map(mirrorSignal),[0,2,1,3])
})
test('a lift ride commits once and hidden exposure stays hidden across transitions',()=>{
 const p=phase([])
 p.hidden=true;p.toggle()
 Object.assign(p,{z:-21.6})
 p.enter();p.toggle()
 assert.equal(p.active,true)
 const events=[]
 for(let i=0;i<60;i++)p.step(.05,0,new Set(),true,e=>events.push(e))
 assert.deepEqual(events,['arrive'])
 assert.equal(p.floor,123)
 p.toggle();p.step(.05,0,new Set(),true,()=>{})
 assert.equal(p.weight,0)
})
