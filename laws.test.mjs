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
