import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// An atlas of individual rooms. Each pane has its own blinds, mullions,
// fluorescent tubes, or just the light from a television in the next room.
function windows(random){
 const c=document.createElement('canvas')
 c.width=c.height=1024
 const g=c.getContext('2d')
 function box(x,y,w,h,color){
  g.fillStyle=color;g.fillRect(x,y,w,h)
 }
 box(0,0,1024,1024,'#05090d')
 for(let j=0;j<32;j++){
  const y=j*32
  box(0,y,1024,1,'#263235')
  for(let i=0;i<32;i++){
   const x=i*32,w=13+Math.floor(random()*13),h=10+Math.floor(random()*10)
   const on=random()<.33
   const tint=random()
   const color=tint<.42?'#ff984c':tint<.64?'#6de8e4':tint<.87?'#b0b6bc':'#fe4030'
   box(x+3,y+4,w+3,h+4,'#000000')
   if(on){
    g.globalAlpha=.19+.71*random()
    g.shadowColor=color;g.shadowBlur=8
    box(x+4,y+6,w,h,color)
    g.shadowBlur=0
    if(random()<.5)box(x+6,y+7,w-5,1.6,'#ffffe5')
    g.globalAlpha=1
   }
   box(x+4,y+6,w,h*.5,'#00000044')
   box(x+4+w*.51,y+5,1.5,h+2,'#05080b')
   if(random()<.4)box(x+4,y+6,w*random(),h,'#0b1115b0')
   if(random()<.3)for(let k=2;k<h;k+=3)box(x+4,y+6+k,w,1,'#05080b80')
   if(random()<.4){
    box(x+1,y+h+5,12,7,'#212a2b')
    for(let k=0;k<4;k++)box(x+2,y+h+6+k*1.4,9,.8,'#04090b')
   }
  }
 }
 const map=new T.CanvasTexture(c)
 map.wrapS=map.wrapT=T.RepeatWrapping
 return map
}

export function tenements(scene,marine,lime){
 let seed=23189
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const {sin,cos,PI}=Math
 const point=(a,r,y)=>new T.Vector3(r*sin(a),y,-r*cos(a))
 const structures=[],pipes=[],lamps=[]
 const up=new T.Vector3(0,1,0)
 function pipe(a,b,r){
  const diff=b.clone().sub(a)
  const g=new T.CylinderGeometry(r,r,diff.length(),5)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,diff.normalize()))
  pipes.push(g.translate(...a.clone().lerp(b,.5).toArray()))
 }
 function slab(a,r,y,w,h,d,lit=false){
  const g=new T.BoxGeometry(w,h,d),uv=g.attributes.uv
  if(lit){
   const startX=Math.floor(random()*32),startY=Math.floor(random()*32)
   for(let j=0;j<uv.count;j++){
    const face=Math.floor(j/4),x=face<2?d:w
    uv.setXY(j,(startX+Math.round(x/2.64)*uv.getX(j))/32,(startY+Math.round(h/2.85)*uv.getY(j))/32)
   }
  }
  const center=point(a,r,y)
  g.rotateY(-a).translate(...center.toArray())
  ;(lit?structures:pipes).push(g)
 }
 // Two stepped banks wrapped around the bay. Preserve a gap for the tower.
 for(const side of [-1,1])for(const back of [true,false]){
  let previous
  for(let b=.31;b<2.24;){
   const a=.13+side*b,r=(back?91:79)+random()*4
   const w=7+random()*10,d=6+random()*6
   const profile=Math.min(1,(b-.18)*2.3,(2.42-b)*2.2)
   const h=profile*((back?46:22)+random()*31+9*sin(b*10+side))
   const face=r-d*.5
   slab(a,r,h/2-1,w,h+2,d,true)
   slab(a,r,h,w+.48,.53,d+.5)
   slab(a,r-.5,h+1.8,w*.58,3.6,d*.64,true)
   for(let j=0;j<4;j++){
    const x=a+(random()-.5)*w/r
    const top=h+3+random()**3*17
    pipe(point(x,r,h),point(x,r,top),.053+random()*.11)
    if(top>h+10){
     lamps.push(point(x,r,top))
     pipe(point(x-.022,r,top-1.5),point(x+.022,r,top-1.5),.058)
    }
   }
   // Vertical service spines, lift housings, stacked cantilevers.
   slab(a+side*.032,face,h*.51,.57,h*1.04,1.35)
   for(let j=0;j<3;j++){
    const x=a+side*(.025+j*.006)
    pipe(point(x,face-1,0),point(x,face-1,h+1.4),j?.09:.17)
   }
   for(let j=6;j<h-2;j+=3+random()*6){
    slab(a-.021,face-.5,j,w*(.32+random()*.57),.31,2.3)
    if(random()<.45)slab(a-.023,face-.62,j+1,3.8,2.1,2,true)
   }
   if(previous){
    const from=point(a,face-2,h*.84),to=previous
    for(let l=0;l<3;l++){
     const path=new T.QuadraticBezierCurve3(from,from.clone().lerp(to,.5).addScaledVector(up,-3-l*2),to)
     pipes.push(new T.TubeGeometry(path,10,.065,4))
    }
   }
   previous=point(a,face-2,h*.78)
   b+=(w-.54)/r
  }
 }
 const blocks=new T.Mesh(mergeGeometries(structures),new T.ShaderMaterial({
  uniforms:{...marine,rooms:{value:windows(random)},cement:{value:lime}},
  vertexShader:`varying vec2 st; varying vec3 wall; varying float shade;
   void main(){
    st=uv;wall=position;shade=.55+.4*abs(normal.z)+.12*normal.x;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`uniform sampler2D rooms,cement,sky;
   uniform vec3 haze;uniform vec4 aperture;
   uniform float airTime,blackout,surge;
   varying vec2 st; varying vec3 wall; varying float shade;
   void main(){
    float distanceFog=smoothstep(23.,158.,distance(cameraPosition,wall));
    float grain=texture2D(cement,st*vec2(7.,3.)).r;
    vec3 block=texture2D(rooms,st).rgb;
    vec3 glass=max(vec3(0.),block-vec3(.11,.14,.15));
    float mist=texture2D(sky,vec2((wall.x+wall.z)*.0028+airTime*.002,.58+wall.y*.003)).r;
    float cloud=smoothstep(.15,.65,mist);
    float base=1.-smoothstep(0.,38.,wall.y);
    float damp=texture2D(cement,st*vec2(14.,1.3)).g;
    float salt=.41+.39*grain+.34*damp+.11*sin(107.*st.x);
    vec3 steel=vec3(.016,.023,.029)*shade*(.45+grain*2.);
    vec3 smog=vec3(.081,.08,.093)*(.19+.29*distanceFog+.24*base+.34*cloud)*salt;
    float district=floor(wall.x*.13)+floor(wall.z*.11);
    float grid=.90+.10*sin(airTime*.46+district);
    grid*=1.-smoothstep(.06,.47,blackout+aperture.z*(.83+.3*sin(district)));
    vec3 lights=glass*glass*vec3(2.8,2.28,2.08)*grid*(1.-.74*distanceFog);
    float tier=abs(fract(st.y*6.4)-.5);
    float tube=(1.-smoothstep(.004,.022,tier))*smoothstep(.37,.42,sin(district*12.1))*grid;
    lights+=mix(vec3(.12,.37,.38),vec3(.86,.053,.02),step(0.,sin(3.14*district)))*tube;
    vec3 col=steel+smog+lights+vec3(.035,.04,.066)*surge;
    col*=mix(vec3(1.),vec3(.85,.37,.52),aperture.z);
    gl_FragColor=vec4(col,1.);
   }`
 }))
 const trim=new T.Mesh(mergeGeometries(pipes),new T.MeshBasicMaterial({color:0x141b21,fog:false}))
 trim.material.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   outgoingLight+=vec3(.019,.024,.04)*smoothstep(10.,151.,gl_FragCoord.z/gl_FragCoord.w);
   #include <opaque_fragment>`)
 }
 const red=new T.Points(new T.BufferGeometry().setFromPoints(lamps),new T.PointsMaterial({color:0xff2e0a,size:.34,fog:false}))
 scene.add(blocks,trim,red)
}
