import * as T from 'three'
import {selection,size} from './selection.mjs'

// All species sense the same advancing front. Irregular arrival times keep
// neighboring colonies related without making them move in lockstep.
const field=`
 uniform float season,inheritance;
 uniform sampler2D ancestry,offspring;
 vec4 traits;

 uniform vec2 beaconXZ;
 varying vec4 life;
 vec2 toward(vec2 p){
  vec2 d=beaconXZ-p;
  return d/max(length(d),.01);
 }
 vec4 succession(vec2 p){
  vec2 cell=p/(2.*float(${size}))+.5;
  traits=mix(texture2D(ancestry,cell),texture2D(offspring,cell),smoothstep(.0,1.,inheritance));
  float site=sin(p.x*.49+p.y*.18)+.51*cos(p.y*.72-p.x*.23);
  float distanceLeft=length(beaconXZ-p);
  float age=season+7.*site+.32*(distanceLeft-46.);
  float change=smoothstep(0.,23.,age);
  float second=smoothstep(17.,52.,age);
  float tide=.5+.5*sin(age*.113+distanceLeft*.16+site);
  float wave=pow(tide,6.);
  return vec4(change,second,wave,mix(.5+site*.31,traits.r,.86));
 }
`
const pigments=`
 varying vec4 life;
 vec3 pigment(){
  vec3 early=mix(vec3(.044,.29,.27),vec3(.55,.071,.12),life.w);
  vec3 late=mix(vec3(.27,.095,.33),vec3(.64,.34,.18),life.w);
  return mix(mix(early,late,life.y),vec3(.46,.77,.73),life.z*.82);
 }
`
export function succession(x,z,ground=()=>1){
 const ecology=selection(ground)
 const inheritance={value:0}
 function genes(data){
  const map=new T.DataTexture(data,size,size)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return {value:map}
 }
 const ancestry=genes(ecology.past),offspring=genes(ecology.population)
 let generation=0
 const clusters=[]
 const season={value:0},beaconXZ={value:new T.Vector2(x,z)}
 function bind(shader,body){
  Object.assign(shader.uniforms,{season,beaconXZ,inheritance,ancestry,offspring})
  shader.vertexShader=field+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n'+body)
 }

 // Keep the original rain-wet surfaces, including their alpha cutouts and
 // fine bark texture. Move the pigment from the veins into the tips.
 function tint(material,kind){
  const old=material.onBeforeCompile
  const foliage=kind==='grass'||kind==='crown'
  const vertex=foliage?`
    vec3 base=instanceMatrix[3].xyz;
    life=succession(base.xz);
    float tip=smoothstep(.0,.97,uv.y);
    float bend=life.x*tip;
    vec2 axis=toward(base.xz);
    float turn=life.y*(.6+life.w*1.1)*tip;
    transformed.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*transformed.xz;
    transformed.x*=1.+bend*(traits.g-.71);
    transformed.y+=bend*(.04+.31*traits.b+.18*life.z-.42*life.y);
    transformed+=transpose(mat3(instanceMatrix))*vec3(axis.x,0.,axis.y)*bend*${kind==='grass'?'.41':'.14'};
   `:kind==='fan'?`
    vec2 base=modelMatrix[3].xz;
    life=succession(base);
    float tip=smoothstep(.02,1.04,position.y);
    float curl=life.x*(.84+life.y*.91+life.z*.32)*tip;
    transformed.xz=mat2(cos(curl),sin(curl),-sin(curl),cos(curl))*position.xz;
    transformed.x*=1.-(.69-.54*traits.g)*life.y;
    transformed.y+=tip*life.x*(.12+.37*traits.b-.17*life.y+.11*life.z);
    vec2 axis=toward(base);
    transformed+=transpose(mat3(modelMatrix))*vec3(axis.x,0.,axis.y)*tip*tip*life.x*.31;
   `:`life=succession(position.xz);`
  material.onBeforeCompile=shader=>{
   old.call(material,shader)
   bind(shader,vertex)
   shader.fragmentShader=pigments+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float detail=dot(diffuseColor.rgb,vec3(.26,.61,.13));
    float edge=${foliage?'smoothstep(.14,.91,vMapUv.y)':kind==='fan'?'smoothstep(.04,.38,detail)':'smoothstep(.024,.21,detail)'};
    float stain=life.x*(.39+.56*edge);
    vec3 dye=pigment();
    diffuseColor.rgb=mix(diffuseColor.rgb,dye*(.078+detail*2.38),stain);
    totalEmissiveRadiance+=stain*edge*dye*life.z*${kind==='fan'?'.24':'.061'};
   `)
  }
  material.customProgramCacheKey=()=>'succession-'+kind
  if(kind==='fan'){
   const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
   depth.onBeforeCompile=shader=>bind(shader,vertex)
   return depth
  }
 }

 // Build the bud and the open flower together. Every point has a partner
 // on the folded plant. Pin the base of each leaflet to its stem.
 function specimen(type){
  const open=[],folded=[],colors=[],uv=[],indices=[]
  const {sin,cos,PI}=Math
  const V=(...a)=>new T.Vector3(...a)
  function strip(rows,sample){
   const start=open.length/3
   for(let i=0;i<=rows;i++)for(let j=-1;j<=1;j++){
    const [a,b,c]=sample(i/rows,j)
    open.push(...a);folded.push(...b);colors.push(...c)
    uv.push(i/rows,(j+1)/2)
    const k=start+i*3+j+1
    if(i&&j>-1)indices.push(k-4,k-3,k,k-4,k,k-1)
   }
  }
  const frond=type===0
  const stalk=t=>V(.11*sin(t*4)*t,t*(frond?1.42:1.21),t*t*(frond?.64:.21))
  function stem(t,s){
   const v=stalk(t).add(V(s*.014*(1-.77*t),0,s===0?.008:0))
   return [v,v,[.14,.21,.12]]
  }
  strip(18,stem)
  const count=frond?15:5
  for(let i=0;i<count;i++)for(const side of [-1,1]){
   const f=i/count,h=.23+f*(frond?.75:.56)
   const root=stalk(h)
   const length=(frond?.41:.32)*(.39+.61*sin(PI*(f+.18)*.88))*(1-.48*f)
   const axis=V(side,.41+.42*f,frond?.27*sin(i*.73):sin(4*i)).normalize()
   strip(frond?4:8,(t,s)=>{
    const width=(frond?.049:.087)*sin(PI*t)**.73
    const leaf=root.clone().addScaledVector(axis,t*length)
    leaf.y+=.065*sin(t*PI)-t*t*.078
    leaf.z+=s*width
    leaf.y+=width*(s===0?.46:side*.22*s)
    const bud=root.clone().add(V(s*width*.16,t*length*.61,t*.02))
    return [leaf,bud,[.14+t*.31,.24+t*.27,.16+t*.19]]
   })
  }
  const head=stalk(1)
  const petals=frond?5:11
  for(let j=0;j<petals;j++){
   const a=j*2.4,r=frond?.105:.245+.067*cos(3*a)
   strip(9,(t,s)=>{
    const width=r*.31*sin(PI*t)**.78
    const angle=a+t*.65,spread=r*(t**1.5+.17*sin(t*PI))
    const lobe=head.clone().add(V(spread*cos(angle)-s*width*sin(angle),
     r*(.81*sin(PI*t*.94)+t*.27)+width*(s===0?.47:0),spread*sin(angle)+s*width*cos(angle)))
    const bud=head.clone().add(V(.19*width*cos(a+s),r*t,.19*width*sin(a+s)))
    return [lobe,bud,[.92,.18+t*.67,.27+t*.51]]
   })
  }
  const g=new T.BufferGeometry()
  for(const [name,data,size] of [['position',open,3],['bud',folded,3],['color',colors,3],['uv',uv,2]])
   g.setAttribute(name,new T.Float32BufferAttribute(data,size))
  g.setIndex(indices);g.computeVertexNormals()
  return g
 }
 function plant(scene,grasses,branches,ground){
  const beds=[[],[]]
  function seed(pos,size,angle,kind){beds[kind].push([pos,size,angle])}
  // Independent seed stream so the world layout stays identical.
  let state=324
  const random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
  for(const [x,z] of grasses){
   const type=random()>.67?1:0
   for(let j=0;j<2;j++){
    const a=x+random()-.5,b=z+random()-.5
    seed(new T.Vector3(a,ground(a,b)-.046,b),.44+random()*.59,random()*6.28,j===1?1-type:type)
   }
  }
  for(const [p,w] of branches)seed(p,w*.48,random()*6.28,1)
  for(const [kind,bed] of beds.entries()){
   const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:38,specular:0x675959})
   mat.onBeforeCompile=shader=>{
    bind(shader,`
     vec2 anchor=instanceMatrix[3].xz;
     life=succession(anchor);
     float growth=smoothstep(.06,.96,life.x+.14*life.w)*(1.-smoothstep(11.,18.,distance(anchor,cameraPosition.xz)));
     float family=.82*traits.g+.09+.09*sin(dot(anchor,vec2(4.83,1.63)));
     growth*=.43+.57*traits.a;
     float unfold=${kind?'life.y':'life.x'}*(.6+.35*family+.26*life.z);
     // Once the first bloom has passed, some crowns wind back into spires.
     float spiral=smoothstep(55.,99.,season)*(.28+.72*family);
     transformed=mix(bud,position,unfold);
     float height=transformed.y;
     float twist=height*height*spiral*(1.46+.66*life.z);
     transformed.xz=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*transformed.xz;
     transformed.xz*=1.1-.52*spiral;
     transformed.y*=.69+.56*traits.b+.31*spiral;
     transformed*=growth;
     vec2 axis=toward(anchor);
     vec2 lean=axis*(.18+.24*life.y+.18*life.z);
     lean.x+=.029*sin(season*1.51+anchor.x+anchor.y);
     transformed+=transpose(mat3(instanceMatrix))*vec3(lean.x,0.,lean.y)*height*height*growth;
    `)
    shader.vertexShader='attribute vec3 bud;\n'+shader.vertexShader
    shader.fragmentShader=pigments+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float petal=smoothstep(.74,.88,diffuseColor.r);
     vec3 hue=mix(pigment(),mix(vec3(.45,.7,1.),vec3(.99,.58,.42),life.w),petal*.54);
     float rib=1.-smoothstep(.0,.065,abs(vUv.y-.5));
     diffuseColor.rgb*=.39+1.47*hue;
     totalEmissiveRadiance+=hue*(.009+.078*petal+.038*rib)*(.47+life.z);
    `)
   }
   mat.defines={USE_UV:1}
   mat.customProgramCacheKey=()=>'flower-'+kind
   const mesh=new T.InstancedMesh(specimen(kind),mat,bed.length)
   const dummy=new T.Object3D()
   bed.forEach(([pos,size,angle],i)=>{
    dummy.position.copy(pos);dummy.scale.setScalar(size);dummy.rotation.y=angle
    dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)
   })
   mesh.name=kind?'Corollas':'Fronds'
   mesh.receiveShadow=true
   mesh.frustumCulled=false
   clusters.push({mesh,bed,matrices:mesh.instanceMatrix.array.slice()})
   scene.add(mesh)
  }
 }
 // Compact the two draws near the viewer. Time and position determine
 // the phenotype, so distant plants can re-enter at their correct age.
 const last=new T.Vector3(Infinity,0,Infinity)
 function update(time,eye){
  season.value=time
  const status=ecology.advance(time,eye)
  if(generation!==status.generation){
   generation=status.generation
   ancestry.value.needsUpdate=offspring.value.needsUpdate=true
  }
  inheritance.value=status.mix
  if(last.distanceToSquared(eye)<.36)return status
  last.copy(eye)
  for(const {mesh,bed,matrices} of clusters){
   let count=0
   for(let i=0;i<bed.length;i++){
    const p=bed[i][0]
    if((p.x-eye.x)**2+(p.z-eye.z)**2>19**2)continue
    mesh.instanceMatrix.array.set(matrices.subarray(i*16,i*16+16),count++*16)
   }
   mesh.count=count
   mesh.instanceMatrix.needsUpdate=true
  }
  return status
 }
 return {update,tint,plant}
}
