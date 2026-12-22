import castURL from './materials/castaways.webp'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const {sin,cos,PI,hypot}=Math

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
  const fallen=new T.Mesh(mergeGeometries(bodies),fabric)
  scene.add(fallen)
  fallen.name='Recovery crew';fallen.castShadow=true;fallen.receiveShadow=false
  fallen.layers.enable(1)
 })
 return positions.length
}
