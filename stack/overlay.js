import * as T from 'three'
import {createStack} from './world.js'
import {phase,local,deck,seam,origin,span,end} from './phase.mjs'

// Both scenes sample the same drifting spray, in their own coordinates.
function shimmer(shore,scene,terrain,map){
 const points=[],inside=[]
 let seed=127
 const rand=()=>(seed=seed*16807%2147483647)/2147483647
 for(let i=0;i<5400;i++){
  const z=origin+(rand()*2-1)*span,x=seam+(rand()-.5)*.32
  const y=terrain(x,z)+rand()**2*4.6
  points.push(x,y,z)
  inside.push(z-origin,y-deck,end+seam-x)
 }
 const material=new T.PointsMaterial({color:0xc5fff6,size:.048,map,transparent:true,
  depthWrite:false,blending:T.AdditiveBlending,opacity:.68})
 const time={value:0}
 material.onBeforeCompile=shader=>{
  shader.uniforms.tide=time
  shader.vertexShader='uniform float tide; attribute float alongShore; attribute float offsetY;\n'+shader.vertexShader
   .replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float along=alongShore;
    float phase=along*3.+tide+sin(along*5.-tide*.83);
    transformed.y+=.13*sin(phase+(position.y+offsetY)*1.4);
   `)
   .replace('#include <logdepthbuf_vertex>',`
    gl_PointSize=min(gl_PointSize,13.)*(.67+.32*sin(phase+(position.y+offsetY)*23.));
    #include <logdepthbuf_vertex>
   `)
 }
 const pair=[shore,scene].map((target,i)=>{
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(i?inside:points,3))
  const count=inside.length/3
  g.setAttribute('alongShore',new T.Float32BufferAttribute(inside.filter((_,j)=>j%3===0),1))
  g.setAttribute('offsetY',new T.BufferAttribute(new Float32Array(count).fill(i?deck:0),1))
  const mist=new T.Points(g,material)
  target.add(mist)
  return mist
 })
 return t=>{
  time.value=t
  pair[0].position.y=pair[1].position.y=.08*Math.sin(t*1.7)
  pair[0].position.x=-.06*Math.sin(t)
  pair[1].position.z=-pair[0].position.x
 }
}

export function overlay(shore,terrain,map){
 const {scene,walls,update}=createStack(true)
 const p=phase(walls,terrain)
 const drift=shimmer(shore,scene,terrain,map)
 const camera=new T.PerspectiveCamera(61,1,.036,630)
 let age=0,noticed=-100
 function view(dt,island,feet){
  age+=dt;drift(age)
  const q=local(feet.x,feet.z)
  if(p.active&&Math.abs(q.z)<1.3&&Math.abs(q.x)<7&&age-noticed>66)noticed=age
  const weight=p.blend(feet.x,feet.z)
  if(!weight)return null
  const a=age-noticed,watch=Math.max(0,Math.min(1,a/3,(10-a)/2))
  update(dt,age,p.floor,watch)
  if(camera.aspect!==island.aspect||camera.fov!==island.fov){
   camera.aspect=island.aspect;camera.fov=island.fov;camera.updateProjectionMatrix()
  }
  const eye=local(island.position.x,island.position.z)
  camera.position.set(eye.x,island.position.y-deck,eye.z)
  camera.rotation.copy(island.rotation);camera.rotation.y+=Math.PI/2
  return {scene,camera,weight}
 }
 return Object.assign(p,{view})
}
