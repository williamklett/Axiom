import {obsidian} from './obsidian.js'
import castURL from './materials/castaways.webp'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {ease} from './mirror.mjs'
const V=(...args)=>new T.Vector3(...args)
const {sin,cos,PI,hypot}=Math
function place(parent,item,x=0,y=0,z=0){
 parent.add(item);item.position.set(x,y,z);return item
}
function shape(parent,geo,mat,x,y,z){return place(parent,new T.Mesh(geo,mat),x,y,z)}
export function negative({scene,ground,floor,gait,halo,...lighting}){
 const root=place(scene,new T.Group())
 root.name='Negative'
 const chest=place(root,new T.Group(),0,1.02,0)
 const head=place(chest,new T.Group(),0,.68,.024)
 const limbs=[]
 for(const side of [-1,1]){
  const hip=place(root,new T.Group(),side*.102,.99,0)
  const knee=place(root,new T.Group()),ankle=place(root,new T.Group())
  const shoulder=place(chest,new T.Group(),side*.219,.505,0)
  const elbow=place(shoulder,new T.Group(),0,-.385,0)
  limbs.push({hip,knee,ankle,shoulder,elbow,side,plant:V(),from:V()})
 }
 const updateSurface=obsidian({root,chest,head,limbs,...lighting})
 const hand=limbs[1].elbow
 const lamp=place(hand,new T.Sprite(new T.SpriteMaterial({map:halo,color:0xffedce,transparent:true,depthWrite:false,opacity:.8})),0,-.427,.056)
 lamp.scale.setScalar(.18)
 const mark=shape(chest,new T.RingGeometry(.042,.047,32),new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide}),0,.4,.149)
 const shadow=shape(scene,new T.PlaneGeometry(1.05,.7),new T.MeshBasicMaterial({map:halo,color:0x010201,transparent:true,depthWrite:false}),0,0,0)
 shadow.rotation.x=-PI/2
 root.traverse(o=>o.layers.enable(1))
 let take=-1,gesture='',age=1,roof=false
 const copies=new Map()
 function act(key){
  if(['KeyE','KeyQ','KeyF','KeyR','KeyJ','KeyL','Tab'].includes(key)){gesture=key;age=0}
 }
 function update({player:p,yaw,pitch,elapsed,dt,torch,probes,keys,top,dead,ending,take:current,value}){
  if(ending){root.visible=shadow.visible=false;for(const copy of copies.values())copy.visible=false;return}
  const {mate,load,impact,run,reach,pull,air}=gait
  const {x,z,heading,phase,stride,vx,vz}=mate
  const reset=take!==current||roof!==top
  if(reset){take=current;roof=top;age=1}
  const y=top?p.y:mate.y
  const jump=top?0:air
  const fall=gait.fall*(1-reach)
  const bend=.12*sin(PI*load/.135)+.16*impact+.48*fall
  const pace=hypot(vx,vz)
  const forward=(vx*sin(heading)+vz*cos(heading))/Math.max(.5,pace)
  root.visible=true
  root.position.set(x,y+jump,z)
  root.rotation.y=heading
  const pelvis=.95+.007*sin(elapsed*1.67)-stride*(.026*cos(2*phase)+.053*run)-bend
  chest.position.set(.029*stride*sin(phase),pelvis,0)
  chest.rotation.set(.18*run*stride+.94*fall+.32*reach+.12*impact,.12*stride*sin(phase)-.31*reach,
   .038*stride*sin(phase+.34)+fall*.19*gait.side)
  head.rotation.x=-pitch-.6*chest.rotation.x
  head.rotation.z=.022*sin(elapsed*.71)-chest.rotation.z*.5
  shadow.visible=!top
  shadow.position.set(x,y+.027,z);shadow.material.opacity=.92/(1+3*jump)
  age+=dt
  const action=sin(PI*Math.min(age/.72,1)),raising=keys.has('KeyC')||keys.has('Tab')
  for(const leg of limbs){
   const {hip,knee,ankle,shoulder,elbow,side,plant,from}=leg
   // Hold each stance foot in world space. During swing, aim half a
   // stance ahead and solve the two leg segments around a forward knee.
   const cycle=(phase/(2*PI)+(side>0?.5:0))%1
   const swing=Math.min(1,cycle/(.46+.13*run))
   const step=side*cos(phase-.17)
   const rest=V(side*(.107+.048*reach),0,.12*side*reach-.24*fall)
    .applyAxisAngle(V(0,1,0),heading).add(root.position)
   const lead=Math.min(.20,.47/Math.max(.1,pace))*stride
   const target=rest.clone().add(V(vx*lead,0,vz*lead))
   target.y=(top?y:floor(target.x,target.z))+.059
   if(reset||!leg.ready||plant.distanceToSquared(rest)>1.15){plant.copy(target);from.copy(target);leg.ready=true}
   if(cycle<leg.last)from.copy(plant)
   leg.last=cycle
   if(swing<1||leg.swing<1)plant.lerpVectors(from,target,ease(swing))
   leg.swing=swing
   if(stride<.6||reach||jump||fall){
    plant.lerp(target,1-Math.exp(-dt*13))
    from.copy(plant)
   }
   const foot=plant.clone().sub(root.position).applyAxisAngle(V(0,1,0),-heading)
   foot.y+=sin(PI*swing)*(.133+.16*run)*stride
   if(jump)foot.lerp(V(side*.14,.21+.09*side,.09*side-.12),Math.min(1,air*5))
   hip.position.set(side*.099+chest.position.x,pelvis-.012,side*.04*stride*sin(phase))
   const axis=foot.sub(hip.position)
   const length=Math.max(.35,Math.min(.924,axis.length()))
   axis.normalize()
   ankle.position.copy(hip.position).addScaledVector(axis,length)
   const pole=V(.12*side,0,1)
   pole.addScaledVector(axis,-pole.dot(axis)).normalize()
   const mid=(length*length+.48**2-.448**2)/(2*length)
   knee.position.copy(hip.position).addScaledVector(axis,mid).addScaledVector(pole,Math.sqrt(.48**2-mid**2))
   ankle.rotation.x=.37*sin(PI*swing)*stride+.34*Math.min(1,air*4)
   shoulder.rotation.z=side*(.115+Math.min(jump,.9)*.76+fall*.42)
   shoulder.rotation.x=.49*step*stride*forward-.12*run-(side>0&&torch.visible ? .35 : 0)-fall*1.28
   elbow.rotation.x=-.15-.35*stride-.56*run
   if(side<0){
    shoulder.rotation.x-=raising ? .92 : action*(gesture==='KeyQ'?2.28:1.27)
    elbow.rotation.x-=raising ? .67 : .32*action
   }else if(torch.visible)elbow.rotation.x-=1.06+pitch*.64
   if(reach&&side<0){
    const goal=chest.worldToLocal(V(p.x,p.y+1.33-.42*pull,p.z)).sub(shoulder.position)
    const aim=new T.Quaternion().setFromUnitVectors(V(0,-1,0),goal.normalize())
    shoulder.quaternion.slerp(aim,reach)
    elbow.rotation.x*=1-reach
   }
  }
  updateSurface()
  lamp.visible=torch.visible
  mark.visible=gesture==='KeyF'||gesture==='KeyR'||raising
  mark.material.opacity=raising?.7:action
  mark.material.color.set([0x978d89,0xffc975,0x83edeb,0xf47468][value])
  mark.scale.setScalar(.78+action*1.88)
  for(const probe of probes){
   if(!copies.has(probe)){
    const copy=place(scene,probe.m.clone())
    copy.userData.offset=V(x-p.x,0,z-p.z)
    copies.set(probe,copy)
   }
   const copy=copies.get(probe),q=probe.m.position,a=q.x+copy.userData.offset.x,b=q.z+copy.userData.offset.z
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
