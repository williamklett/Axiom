import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import lime from '../materials/lime.webp'
import bark from '../materials/bark.webp'

export const V=(...v)=>new T.Vector3(...v)
const up=V(0,1,0)
function texture(url){
 const t=new T.TextureLoader().load(url)
 t.wrapS=t.wrapT=T.RepeatWrapping
 return t
}
export function build(scene){
 let seed=95943
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const walls=[],batches=new Map()
 const metal=new T.MeshPhongMaterial({vertexColors:true,specular:0x424048,shininess:52})
 const concrete=new T.MeshPhongMaterial({vertexColors:true,map:texture(lime),specular:0x232122})
 const wood=new T.MeshPhongMaterial({vertexColors:true,map:texture(bark),specular:0x443331})
 const glow=new T.MeshBasicMaterial({vertexColors:true})
 const foliage=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x363935,shininess:19})
 foliage.onBeforeCompile=s=>{
  s.fragmentShader='#define USE_UV\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float spine=abs(vUv.x-.5);
   float veins=pow(.5+.5*cos(vUv.y*139.-spine*8.),5.);
   diffuseColor.rgb*=.46+.31*vUv.y+.22*veins+.68*exp(-spine*45.);
  `)
  s.vertexShader='#define USE_UV\n'+s.vertexShader
 }
 const velvet=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x44131c,shininess:10})
 function add(g,c,x,y,z,m=metal){
  const b=g.index?g.toNonIndexed():g,n=b.attributes.position.count
  const a=new Float32Array(n*3),rgb=c.isColor?c:new T.Color(c)
  for(let i=0;i<n;i++)rgb.toArray(a,i*3)
  b.setAttribute('color',new T.BufferAttribute(a,3))
  if(!batches.has(m))batches.set(m,[])
  batches.get(m).push(b.translate(x,y,z))
 }
 function box(x,y,z,w,h,d,c,m,round=0){
  const g=round?new RoundedBoxGeometry(w,h,d,1,round):new T.BoxGeometry(w,h,d)
  if(m===concrete||m===wood){
   const uv=g.attributes.uv
   for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*Math.max(.4,w*.42)+x,uv.getY(i)*Math.max(.3,Math.max(d,h)*.41)+z)
  }
  add(g,c,x,y,z,m)
 }
 function block(x,z,w,d){
  walls.push([x-w/2-.2,x+w/2+.2,z-d/2-.2,z+d/2+.2])
 }
 function tube(a,b,r,c,m=metal,sides=7){
  const dir=b.clone().sub(a)
  const g=new T.CylinderGeometry(r,r,dir.length(),sides)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
  add(g,c,...a.clone().lerp(b,.5).toArray(),m)
 }
 function cable(points,r,c,m=metal){
  add(new T.TubeGeometry(new T.CatmullRomCurve3(points),12,r,5),c,0,0,0,m)
 }
 function cylinder(x,y,z,top,bottom,h,c,m){
  add(new T.CylinderGeometry(top,bottom,h,20),c,x,y,z,m)
 }
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d'),gr=ctx.createRadialGradient(64,64,0,64,64,64)
 gr.addColorStop(0,'white');gr.addColorStop(.32,'#ffffff64');gr.addColorStop(1,'#ffffff00')
 ctx.fillStyle=gr;ctx.fillRect(0,0,128,128)
 const map=new T.CanvasTexture(canvas)
 const ao=new T.MeshBasicMaterial({vertexColors:true,map,transparent:true,depthWrite:false,opacity:.87})
 function shadow(x,z,w,d,y=.012){
  add(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),0x040107,x,y,z,ao)
 }
 function halo(x,y,z,color,size,opacity=.42){
  const s=new T.Sprite(new T.SpriteMaterial({map,color,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
  s.position.set(x,y,z);s.scale.setScalar(size);scene.add(s)
  return s
 }
 function light(x,y,z,c,power,range){
  const l=new T.PointLight(c,power,range,1.83)
  l.position.set(x,y,z);scene.add(l);return l
 }
 function bake(){
  for(const [mat,list] of batches){
   scene.add(new T.Mesh(mergeGeometries(list),mat))
  }
  batches.clear()
 }
 return {scene,walls,add,box,block,rand,metal,concrete,wood,glow,foliage,velvet,tube,cable,cylinder,shadow,halo,light,bake}
}
