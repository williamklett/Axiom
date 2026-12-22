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

import * as T from 'three'
import {succession} from './succession.mjs'
test('new growth follows island time even when a patch is out of view',()=>{
 const scene=new T.Scene(),flora=succession(6,-16)
 flora.plant(scene,[[0,0],[40,40]],[],()=>1)
 const mesh=scene.getObjectByName('Corollas')
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'}
 mesh.material.onBeforeCompile(shader)
 const bud=mesh.geometry.attributes.bud,open=mesh.geometry.attributes.position
 assert.equal(bud.count,open.count)
 assert.ok(bud.array.every(Number.isFinite)&&open.array.every(Number.isFinite))
 const eye=new T.Vector3()
 flora.update(1,eye)
 assert.equal(mesh.count,1)
 const original=mesh.instanceMatrix.array.slice(0,16)
 flora.update(42,eye.set(40,0,40))
 assert.notDeepEqual(mesh.instanceMatrix.array.slice(0,16),original)
 flora.update(77,eye.set(0,0,0))
 assert.deepEqual(mesh.instanceMatrix.array.slice(0,16),original)
 flora.update(90,eye)
 assert.equal(shader.uniforms.season.value,90)
})

import {selection,size,period,dissipation} from './selection.mjs'
test('selection favors taller descendants on high ground and retains local tracks',()=>{
 const low=selection(()=>.6),high=selection(()=>4),trail=selection(()=>4)
 const away={x:-39,z:-39}
 assert.deepEqual(low.population,high.population)
 const heights=s=>s.population.filter((v,i)=>i%4===2).reduce((a,b)=>a+b)/size**2
 for(let n=1;n<=14;n++){
  const before=high.population.slice()
  high.advance(n*period,away)
  low.advance(n*period,away)
  trail.advance(n*period,{x:1,z:1})
  assert.deepEqual(high.past,before)
 }
 assert.ok(heights(high)>heights(low)+40)
 const stem=4*(size*size/2+size/2)+2
 assert.ok(trail.population[stem]<high.population[stem])
 assert.equal(trail.population[0],high.population[0])
})
test('turnover leaves a stable center until hostile laws dissolve the observer',()=>{
 const ambient=dissipation(0,1,0,3)
 assert.ok(ambient<=.32)
 const lost=dissipation(ambient,.3,1,2)
 assert.ok(lost>.98)
 assert.ok(dissipation(lost,0,0,2)<.01)
})

import {hunter} from './horror/wardrobe.mjs'
test('chase figures have full silhouettes and independent limb pivots',()=>{
 const texture=new T.Texture()
 for(const runner of [true,false]){
  const model=hunter(runner,texture)
  const bounds=new T.Box3().setFromObject(model)
  assert.ok(bounds.max.y>1.55&&bounds.max.z-bounds.min.z>.25)
  assert.equal(new Set([...model.userData.arms,...model.userData.legs]).size,4)
  assert.equal(model.userData.arms.length,2)
  assert.equal(model.userData.legs.length,2)
  if(!runner)assert.equal(model.userData.lamp.visible,false)
 }
})

import {echo} from './horror/sounder.mjs'
test('the Sounder repeats five heel strikes in time, then adds a late sixth',()=>{
 assert.deepEqual(echo([2]),[])
 assert.deepEqual(echo([1,2,2.5,3,3.25,3.75]),[0,.5,1,1.25,1.75,2.57])
})

import {create as createSounder} from './horror/sounder.mjs'
test('the hoist answers once, withdraws and keeps clear of active hunts',()=>{
 const scene=new T.Scene(),notes=[]
 let hunting=false
 const sounder=createSounder({scene,player:new T.Vector3(),ground:()=>0,blockers:[],
  shared:{onStage:()=>hunting},record:n=>notes.push(n),surfaces:{plate:new T.Texture(),lime:new T.Texture(),halo:new T.Texture()}})
 const bell=scene.getObjectByName('Sounder')
 function advance(from,to,take){
  for(let i=from;i<to;i++)sounder.update({take,elapsed:i/20,dt:.05,yaw:0,muted:true,heel:Math.min(18,Math.floor(i/10))})
 }
 advance(0,180,1)
 assert.equal(bell.visible,true)
 assert.equal(notes.length,0)
 advance(180,400,1)
 assert.equal(notes.length,1)
 assert.equal(bell.visible,false)
 hunting=true
 advance(400,580,2)
 assert.equal(bell.visible,false)
})

import {create as createCensus,censusFrame} from './horror/census.mjs'
test('the blackout conceals every population change at the longest game timestep',()=>{
 let previous=0
 for(let j=0;j<=235;j++){
  const {stage,lid,power}=censusFrame(j*.08)
  if(stage!==previous)assert.equal(lid,1)
  assert.ok(power>=0&&power<=1)
  previous=stage
 }
 assert.equal(previous,5)
 assert.equal(censusFrame(19).power,0)
})
test('the ward collects three in-game views, respects reduced motion and yields to a hunt',()=>{
 const scene=new T.Scene(),player=new T.Vector3(),aperture=new T.Vector4()
 let hunting=false
 const shared={onStage:()=>hunting},notes=[],stored=[]
 const archive={frames:[0,1,2].map(()=>({texture:new T.Texture()})),capture:-1}
 const visit=createCensus({scene,player,aperture,archive,shared,cam:new T.PerspectiveCamera(),
  surfaces:{lime:new T.Texture()},ground:()=>0,blockers:[],record:n=>notes.push(n)})
 const room=scene.getObjectByName('Observation'),crowd=scene.getObjectByName('Census')
 const tick=t=>visit.update({take:1,dt:.05,elapsed:t,yaw:0,muted:true,reduced:true})
 for(let j=0;j<700;j++){
  tick(j/20)
  assert.equal(shared.lid,0)
  if(archive.capture>=0){stored.push(archive.capture);archive.capture=-1}
  if(j===540)assert.equal(crowd.children[0].count,96)
 }
 assert.deepEqual(stored,[0,1,2])
 assert.equal(notes.length,1)
 assert.equal(room.visible,true)
 hunting=true;tick(35)
 assert.equal(room.visible,false)
 assert.equal(crowd.visible,false)
 assert.equal(aperture.z,0)
})
