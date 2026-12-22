import * as T from 'three'

// Sea fans are lattices of tapered branches. Build one indexed mesh per
// colony, including the bridges between neighboring radials.
export function seaFans(scene,ground,tower,contact,flora){
 let seed=93856
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const {sin,cos,PI}=Math
 const vector=(...xyz)=>new T.Vector3(...xyz)
 const skeleton=new T.MeshPhongMaterial({vertexColors:true,shininess:30,specular:0x7f5044,side:T.DoubleSide})
 const depth=flora.tint(skeleton,'fan')
 function colony(x,y,z,size,turn,lean,tilt,adult=true){
  const positions=[],colors=[],indices=[]
  const ring=5
  const tint=new T.Color().setHSL(.008+random()*.047,.52+random()*.21,.35+.19*random())
  const pale=new T.Color(0xffc9a6),base=new T.Color(0x532c25)
  const fold=2+random()*3
  function stem(line,rad,tip,c0,c1){
   let last=positions.length/3
   for(let i=0;i<line.length;i++){
    const p=line[i],t=i/(line.length-1)
    const a=line[Math.min(i+1,line.length-1)].clone().sub(line[Math.max(0,i-1)]).normalize()
    const normal=vector(-a.y,a.x,0).normalize(),b=a.clone().cross(normal)
    const r=(tip*t+rad*(1-t))*(.9+random()*.2)
    const c=c0.clone().lerp(c1,t)
    for(let j=0;j<ring;j++){
     const u=2*PI*j/ring
     positions.push(...p.clone().addScaledVector(normal,r*cos(u)).addScaledVector(b,r*sin(u)))
     colors.push(c.r,c.g,c.b)
     if(i){
      const k=last+j,n=last+(j+1)%ring
      indices.push(k-ring,n-ring,k,n-ring,n,k)
     }
    }
    last+=ring
   }
  }
  function point(theta,t,noise=0){
   const w=.85*t*sin(theta)
   return vector(w+noise,.12+t*cos(theta)*.94+Math.abs(w)*.19,.07*sin(w*fold+t)*t+.074*t*t*sin(11*w)+noise)
  }
  stem([vector(0,-.07,0),vector(-.024,.04,.01),point(0,.08)],.049,.025,base,tint)
  const rays=adult?29:15
  let prev
  for(let j=0;j<rays;j++){
   const angle=-1.24+j*2.48/(rays-1)
   const end=(.85+.15*random())*(1-.14*Math.abs(angle)+.08*sin(angle*6))
   const line=[]
   for(let i=0;i<=13;i++){
    const r=end*i/13
    const a=angle+.055*sin(9*r+angle*3)
    const p=point(a,r,(random()-.5)*.023)
    line.push(p)
    if(i>3){
     const side=random()>.5?1:-1
     const b=point(a+side*.061,r+.042)
     const c=point(a+side*.084,r+.096)
     stem([p,b,c],.005,.0019,tint,pale)
     if(prev&&random()<.52)stem([prev[i-1],p],.004,.002,tint,tint)
    }
   }
   stem(line,.017,.003,base,tint.clone().lerp(pale,.5))
   prev=line
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices);g.computeVertexNormals()
  const o=new T.Mesh(g,skeleton)
  o.customDepthMaterial=depth
  o.position.set(x,y,z);o.scale.setScalar(size);o.rotation.set(tilt,turn,lean,'YXZ')
  o.castShadow=o.receiveShadow=true;scene.add(o)
 }
 for(const [x,z,s,a] of [[3.25,27.9,1.53,-.69],[-2.8,26.6,1.18,.62],[-1.7,20,.93,.55],[5.6,18,1.2,-.65],[-2,10,1,.6],[7.4,6,.8,-.4],[9.2,-10,1.3,-.84],[3,-11,1.15,.42],[-17,6,1.11,1],[-21,-2,1.64,.3],[16,3,1.02,-.46]]){
  contact(x,z,s,.86)
  for(let j=0;j<4;j++){
   const u=x+(random()-.5)*.64,v=z+(random()-.5)*.59
   colony(u,ground(u,v),v,s*(j===0?1:.28+random()*.43),a+random()-.5,random()*.83-.415,random()*.7-.26,j===0)
  }
 }
 for(const side of [-1,1])for(let i=0;i<15;i++){
  const a=side*(.41+.16*random()+.063*sin(i*.6)),h=.8+i*.32
  const r=3.295-.075*h
  colony(tower.x+r*sin(a),tower.y+h,tower.z+r*cos(a),.25+random()*.76,a,-side*(.3+random()*.78),.55,i%4===0)
 }
}
