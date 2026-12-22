import castURL from './materials/castaways.webp'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {mirrorPlane} from './mirror.mjs'
const V=(...args)=>new T.Vector3(...args)
const {sin,cos,PI,abs,hypot}=Math
function place(parent,item,x=0,y=0,z=0){
 parent.add(item);item.position.set(x,y,z);return item
}
function shape(parent,geo,mat,x,y,z){return place(parent,new T.Mesh(geo,mat),x,y,z)}
function oval(parent,mat,x,y,z,w,h,d){
 return shape(parent,new T.SphereGeometry(1,16,12),mat,x,y,z).scale.set(w,h,d)
}
// Cubic interpolation removes the ridges between successive profile rings.
function form(parent,mat,rows){
 const sides=56
 const curve=new T.CatmullRomCurve3(rows.map(([y,r,d=1])=>V(r,y,r*d)))
 const offset=new T.CatmullRomCurve3(rows.map(([y,,d,z=0])=>V(0,y,z)))
 const profile=curve.getPoints((rows.length-1)*6)
 const g=new T.LatheGeometry(profile.map(({x,y})=>new T.Vector2(x,y)),sides)
 const p=g.attributes.position
 const shifts=offset.getPoints(profile.length-1)
 for(let i=0;i<p.count;i++){
  const j=i%profile.length,a=2*PI*Math.floor(i/profile.length)/sides
  p.setZ(i,cos(a)*profile[j].z+shifts[j].z)
 }
 g.computeVertexNormals()
 // The UV split has duplicate vertices. Share their lighting normals.
 const normals=g.attributes.normal
 for(let i=0;i<profile.length;i++){
  const j=i+profile.length*sides
  const n=V().fromBufferAttribute(normals,i).add(V().fromBufferAttribute(normals,j)).normalize()
  normals.setXYZ(i,...n);normals.setXYZ(j,...n)
 }
 return shape(parent,g,mat,0,0,0)
}

export function negative({scene,ground,blockers,halo}){
 const root=place(scene,new T.Group())
 root.name='Negative'
 const ink=new T.MeshPhongMaterial({color:0x040506,specular:0x040506,shininess:18})
 // Mark only visible ink fragments. Normal depth testing still lets the
 // scene occlude the double. The recorder reads this mask before lens effects.
 ink.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
   '#include <opaque_fragment>\n gl_FragColor.a=0.;')
 }
 const chest=place(root,new T.Group(),0,1.02,0)
 form(chest,ink,[[-.16,.02],[-.12,.144,.79],[-.03,.177,.76],[.14,.124,.81],[.28,.17,.76],[.45,.218,.64],[.54,.241,.51],[.61,.106,.85],[.74,.07,1,.032],[.79,.005]])
 const head=place(chest,new T.Group(),0,.68,.024)
 form(head,ink,[[-.035,.012],[-.02,.073,1,.036],[.07,.117,1.11,.032],[.17,.123,1.07,.025],[.25,.09,1.14],[.29,.012],[.291,0]])
 const limbs=[]
 for(const side of [-1,1]){
  const hip=place(root,new T.Group(),side*.102,.99,0)
  form(hip,ink,[[-.52,.046],[-.48,.069],[-.35,.075,1.24,.012],[-.18,.096,1.21],[0,.093,1.18],[.044,.045]])
  const knee=place(hip,new T.Group(),0,-.48,0)
  form(knee,ink,[[-.47,.043],[-.356,.039],[-.16,.067,1.22,-.03],[0,.069],[.04,.035]])
  oval(knee,ink,0,-.456,.055,.06,.056,.14)
  const shoulder=place(chest,new T.Group(),side*.219,.505,0)
  form(shoulder,ink,[[-.402,.048],[-.27,.063],[-.07,.078],[0,.078],[.052,.052],[.061,.001]])
  const elbow=place(shoulder,new T.Group(),0,-.385,0)
  form(elbow,ink,[[-.55,.006],[-.466,.044,.55],[-.396,.05,.68],[-.335,.031],[-.12,.063],[0,.052],[.04,.012]])
  limbs.push({hip,knee,shoulder,elbow,side})
 }
 const hand=limbs[1].elbow
 const lamp=place(hand,new T.Sprite(new T.SpriteMaterial({map:halo,color:0xffedce,transparent:true,depthWrite:false,opacity:.8})),0,-.427,.056)
 lamp.scale.setScalar(.18)
 const mark=shape(chest,new T.RingGeometry(.042,.047,32),new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide}),0,.4,.149)
 const shadow=shape(scene,new T.PlaneGeometry(1.05,.7),new T.MeshBasicMaterial({map:halo,color:0x010201,transparent:true,depthWrite:false}),0,0,0)
 shadow.rotation.x=-PI/2
 root.traverse(o=>o.layers.enable(1))
 let plane,take=-1,gesture='',age=1,phase=0,lastX=0,lastZ=0,hidden=0,roof=false
 const copies=new Map()
 function act(key){
  if(['KeyE','KeyQ','KeyF','KeyR','KeyJ','KeyL','Tab'].includes(key)){gesture=key;age=0}
 }
 function update({player:p,yaw,pitch,elapsed,dt,torch,probes,keys,top,dead,ending,take:current,value}){
  if(ending){root.visible=shadow.visible=false;for(const copy of copies.values())copy.visible=false;return}
  const fx=-sin(yaw),fz=-cos(yaw)
  if(take!==current||roof!==top){
   take=current;roof=top;age=1;hidden=phase=0
   lastX=p.x;lastZ=p.z
   plane=mirrorPlane(p.x,p.z,p.x+fx*8.6-fz*.68,p.z+fz*8.6+fx*.68)
  }
  let [x,z]=plane.point(p.x,p.z)
  const dist=hypot(x-p.x,z-p.z)
  const offAxis=(x-p.x)*fx+(z-p.z)*fz
  // Once left far behind, move the mirror only while both sites are off camera.
  hidden=offAxis<0?hidden+dt:0
  if(!top&&!dead&&hidden>1.1&&dist>13){
   for(const sign of [1,-1]){
    const a=p.x-4*fx+sign*6*fz,b=p.z-4*fz-sign*6*fx
    if(ground(a,b)>.25&&!blockers.some(([u,v,r])=>hypot(a-u,b-v)<r+.25)){
     plane=mirrorPlane(p.x,p.z,a,b);x=a;z=b;hidden=0;break
    }
   }
  }
  const [dx,dz]=plane.direction(fx,fz)
  const mx=p.x-lastX,mz=p.z-lastZ,walk=hypot(mx,mz)
  const forward=(mx*fx+mz*fz)/Math.max(.0001,walk)
  const lateral=(mz*fx-mx*fz)/Math.max(.0001,walk)
  const jump=top?0:Math.max(0,p.y-ground(p.x,p.z))
  if(!dead&&jump<.1)phase+=Math.min(.5,walk)*4.4
  const stride=Math.min(1,walk/Math.max(.001,dt*3.8))
  lastX=p.x;lastZ=p.z
  const y=top?p.y:Math.max(ground(x,z),-.52)
  root.visible=hypot(x-p.x,z-p.z)>.28
  root.position.set(x,y+jump,z)
  root.rotation.y=Math.atan2(dx,dz)
  head.rotation.x=-pitch;head.rotation.z=.048*sin(elapsed*.71)
  chest.position.y=1.02+.009*sin(elapsed*1.67)-stride*.032*abs(sin(phase))
  chest.rotation.y=.09*stride*sin(phase)
  shadow.visible=root.visible&&!top
  shadow.position.set(x,y+.027,z);shadow.material.opacity=.92/(1+3*jump)
  age+=dt
  const action=sin(PI*Math.min(age/.72,1)),raising=keys.has('KeyC')||keys.has('Tab')
  for(const {hip,knee,shoulder,elbow,side} of limbs){
   const step=side*sin(phase)*stride
   hip.rotation.x=-.58*step*forward-Math.min(.6,jump)*(.58+.39*side)
   hip.rotation.z=side*(.045+.08*stride)+.43*step*lateral
   knee.rotation.x=.085+.71*Math.max(0,side*cos(phase))*stride+Math.min(.82,jump)
   shoulder.rotation.z=side*(.125+Math.min(jump,.9)*.76)
   shoulder.rotation.x=.46*step*forward-(side>0&&torch.visible ? .35 : 0)
   elbow.rotation.x=-.11-.37*stride
   if(side<0){
    shoulder.rotation.x-=raising ? .92 : action*(gesture==='KeyQ'?2.28:1.27)
    elbow.rotation.x-=raising ? .67 : .32*action
   }else if(torch.visible)elbow.rotation.x-=1.06+pitch*.64
  }
  lamp.visible=torch.visible
  mark.visible=gesture==='KeyF'||gesture==='KeyR'||raising
  mark.material.opacity=raising?.7:action
  mark.material.color.set([0x978d89,0xffc975,0x83edeb,0xf47468][value])
  mark.scale.setScalar(.78+action*1.88)
  for(const probe of probes){
   if(!copies.has(probe))copies.set(probe,place(scene,probe.m.clone()))
   const copy=copies.get(probe),q=probe.m.position,[a,b]=plane.point(q.x,q.z)
   copy.position.set(a,q.y+ground(a,b)-ground(q.x,q.z),b)
   copy.scale.copy(probe.m.scale);copy.material=probe.m.material
  }
  for(const [probe,copy] of copies)if(!probes.includes(probe)){scene.remove(copy);copies.delete(probe)}
 }
 return {act,update,root}
}

// Photo-textured relief meshes. The chroma silhouette gives the contact
// perimeter; measurements along the skeleton define shoulder, leg and head depth.
export function casualties({scene,ground,blockers,contact}){
 const positions=[
  [-1.22,28.4,1.11],[3.58,24.8,1.73],[-3.4,20,2.85],[1.4,14.5,.66],
  [6,10,-.9],[3.41,4,2.22],[7.35,-8.4,2.68],[5,-10.6,-.94],
  [14,1.43,-.24],[18,3.75,1.17],[22,-9,1.97],[31,13,.4],
  [-15.2,7.94,-1.86],[-19.8,-1.9,.81],[-25,-5.13,-1.4],[-21,15.5,2.46],
  [-10,31,-2.16],[-4,-21,.76],[14,-28,-.44],[9,36,.54],
  [-27,20,1.12],[28,21,2.42],[-18,-17,.45],[.4,39,-2.2]
 ]
 positions.forEach(([x,z,bearing],i)=>{
  // Nudge any prone figure clear of trunks, rocks and cabinets.
  for(let pass=0;pass<6;pass++)for(const [a,b,r] of blockers){
   const d=hypot(x-a,z-b)
   if(d>0&&d<r+1.02){x+=(x-a)*(r+1.02-d)/d;z+=(z-b)*(r+1.02-d)/d}
  }
  positions[i]=[x,z,bearing]
  for(let n=-.85;n<=.75;n+=.16)contact(x+n*sin(bearing),z+n*cos(bearing),.49,.76)
 })
 new T.TextureLoader().load(castURL,texture=>{
  const canvas=document.createElement('canvas'),w=canvas.width=1536,h=canvas.height=1024
  const ctx=canvas.getContext('2d')
  ctx.drawImage(texture.image,0,0,w,h)
  const image=ctx.getImageData(0,0,w,h),pixels=image.data
  const depth=new Float32Array(w*h)
  for(let k=0;k<depth.length;k++){
   const off=4*k
   const green=pixels[off+1]-Math.max(pixels[off],pixels[off+2])
   depth[k]=green>26?0:300
   if(green>7)pixels[off+1]-=green-4
  }
  // Two-pass distance to the nearest silhouette edge.
  for(const s of [1,-1]){
   for(let i=s>0?w+1:w*(h-1)-2;i>=w+1&&i<w*(h-1)-1;i+=s){
    const j=i-s*w
    depth[i]=Math.min(depth[i],1+depth[i-s],1+depth[j],1.414+depth[j-1],1.414+depth[j+1])
   }
  }
  // Pad the UV islands with dark neutral fabric tones for lower mip levels.
  for(let k=0;k<depth.length;k++){
   if(!depth[k]){pixels[k*4]=34;pixels[k*4+1]=32;pixels[k*4+2]=29}
  }
  ctx.putImageData(image,0,0)
  texture.dispose()
  const atlas=new T.CanvasTexture(canvas)
  atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4
  const fabric=new T.MeshPhongMaterial({color:0xb2b3b4,map:atlas,bumpMap:atlas,bumpScale:.002,
   specular:0x141414,shininess:10,side:T.DoubleSide,vertexColors:true})
  const models=[[24,444,254,239],[469,1011,716,688],[1031,1515,1268,1242]]
  const templates=models.map(([left,right,cx,head],type)=>{
   const vertices=[],uv=[],indices=[],colors=[]
   const d=5,cols=Math.floor((right-left)/d),rows=Math.floor(1024/d)
   const lookup=new Int32Array(cols*rows).fill(-1)
   for(let row=1;row<rows;row++)for(let col=1;col<cols;col++){
    const x=left+d*col,y=row*d,k=y*w+x,i=row*cols+col,r=depth[k]
    if(!r&&![k-d,k+d,k-w*d,k+w*d,k-d-w*d,k+d+w*d,k+d-w*d,k-d+w*d].some(index=>depth[index]))continue
    const scalp=Math.hypot((x-head)/73,(y-84)/83)
    const spine=cx+sin(y*.011)*13
    const across=Math.abs(x-spine)
    const torso=Math.max(0,1-((y-298)/240)**4-(across/(type===1?136:119))**4)
    const cranial=Math.sqrt(Math.max(0,1-scalp*scalp))
    const foot=y>858?Math.min(1,(y-858)/70):0
    const thickness=Math.min(.174,.0028*r)
    const height=Math.max(thickness,.211*torso**.5,.177*cranial,.131*foot)
    const edge=Math.min(1,r/50)
    const shade=.25+.75*edge
    const detail=(pixels[4*k]+pixels[4*k+1]+pixels[4*k+2])/765
    lookup[i]=vertices.length/3
    vertices.push((x-cx)*.00182, r===0?-.043:(.042+height+.023*detail)*Math.sqrt(edge*(2-edge))-.006,(y-510)*.00182)
    uv.push(x/w,1-y/h);colors.push(shade,shade,shade)
    const a=lookup[i-cols-1],b=lookup[i-cols],c=lookup[i-1],e=lookup[i]
    if(a>=0&&b>=0&&c>=0)indices.push(a,c,b)
    if(b>=0&&c>=0)indices.push(b,c,e)
   }
   // Smooth the relief over folds, keeping the surrounding edge buried.
   for(let n=0;n<4;n++){
    const previous=vertices.slice()
    for(let j=0;j<lookup.length;j++){
     const v=lookup[j]
     if(v<0||previous[3*v+1]<0)continue
     let sum=0
     for(const i of [j-cols,j-1,j+1,j+cols]){
      const neighbor=lookup[i]
      sum+=neighbor>=0?previous[3*neighbor+1]:-.04
     }
     vertices[3*v+1]=.28*previous[3*v+1]+.18*sum
    }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   g.setIndex(indices)
   return g
  })
  const bodies=positions.map(([x,z,angle],i)=>{
   const g=templates[i%3].clone()
   const size=.94+.08*sin(i*7)
   g.scale((i%2?-1:1)*size,size,size)
   g.rotateY(angle+PI);g.translate(x,0,z)
   const p=g.attributes.position
   for(let j=0;j<p.count;j++){
    const a=p.getX(j),b=p.getZ(j)
    p.setY(j,p.getY(j)+ground(a,b))
   }
   g.computeVertexNormals()
   return g
  })
  const fallen=shape(scene,mergeGeometries(bodies),fabric)
  fallen.name='Recovery crew';fallen.castShadow=true;fallen.receiveShadow=false
  fallen.layers.enable(1)
 })
 return positions.length
}
