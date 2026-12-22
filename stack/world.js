import {metropolis} from './city.js'
import {transit} from './transit.js'
import {furnish} from './details.js'
import * as T from 'three'
import {build} from './build.js'
import {homes} from './home.js'
import {court} from './court.js'

// One scene builder for the standalone floor and the second Low Water realm.
// Consumers own the clock, camera, renderer and input.
export function createStack(connected=false){
 const scene=new T.Scene()
 scene.background=new T.Color(0x33172d)
 scene.fog=new T.FogExp2(0x341c3c,.032)
 scene.add(new T.HemisphereLight(0xafa9ed,0x8e5853,.66))
 const b=build(scene),plants=homes(b,connected),animate=court(b,plants)
 furnish(b,plants)
 const cars=transit(b)
 const skyline=metropolis(b)
 for(const s of [-1,1]){
  b.box(s*.53,1.36,-22.9,1.04,2.72,.12,0x504e54)
  b.box(s*1.1,1.41,-22.87,.094,2.83,.2,0x241f21)
  b.box(s*.9,1.23,-22.83,.024,2.35,.037,0x978375)
 }
 b.box(0,2.76,-22.84,2.3,.105,.12,0xff4932,b.glow)
 b.light(0,2.53,-22.29,0xfc2437,4,4)
 b.bake()
 function update(dt,age,floor,watch){
  animate(dt,age,floor,watch)
  cars(age)
  skyline(age,watch)
 }
 update(0,0,86,0)
 return {scene,walls:b.walls,update}
}
