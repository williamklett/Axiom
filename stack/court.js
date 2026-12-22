import * as T from 'three'
import {V} from './build.js'
const {sin,cos,PI}=Math
// Dense utility shafts rise on either side of the galleries. All visible
// floors are drawn together, with room lights controlled in the shader.
function towers(b){
 const {scene,rand}=b
 const time={value:0},offset={value:0},attention={value:0}
 const skin=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{time,offset,attention},
  vertexShader:`varying vec3 world;varying vec2 st;
   void main(){world=position;st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 world;varying vec2 st;
   uniform float time,offset,attention;
   float hash(vec2 v){
    vec3 p=fract(v.xyx*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);
   }
   float rect(vec2 p,vec2 halfSize){
    vec2 d=halfSize-abs(p);return smoothstep(-.009,.01,min(d.x,d.y));
   }
   void main(){
    vec2 id=floor(st)+vec2(0.,offset),uv=fract(st)-.5;
    float unit=hash(id),bank=hash(floor(id/vec2(3.,6.))),style=hash(id+9.);
    float width=.39-.09*step(.65,style);
    vec3 tint=mix(vec3(1.25,.31,.13),vec3(.09,.64,.67),step(.52,bank));
    if(style>.89)tint=vec3(1.35,.05,.17);
    if(style<.16)tint=vec3(.34,.21,.71);
    float distanceFog=1.-exp(-.018*length(cameraPosition-world));
    float window=rect(uv,vec2(width,.34));
    float room=hash(floor(st*vec2(1.,4.)));
    vec2 p=uv+vec2(.1*unit-.06,.015);
    float on=smoothstep(.32,.36,unit)*(.2+.8*style);
    float tv=.8+.2*sin(time*(2.+style)+unit*46.);
    float pulse=sin(.27*id.y-1.23*time+.055*id.x);
    on*=smoothstep(-1.,-.85,pulse)*tv;
    // A wave of attention climbs the shaft from below.
    float watch=smoothstep(.0,.35,attention-.0025*(world.y+103.));
    tint=mix(tint,vec3(1.3,.16,.045),watch);
    on=mix(on,.71,watch);
    vec3 wall=vec3(.025,.022,.034)*(.36+bank+room*.19);
    vec3 c=wall*(1.-window*.89);
    float blinds=.72+.28*smoothstep(.45,.53,fract(uv.y*16.));
    float lit=.28+.25*uv.y+.38*step(.4,style)*blinds;
    float frame=rect(uv,vec2(.014,.34))+rect(uv-vec2(.0,.17),vec2(.42,.013));
    float shade=step(.32,style)*step(uv.x,.25*unit-.19);
    lit*=1.-.88*shade;
    lit+=1.6*rect(p-vec2(.03,.256),vec2(.216,.024));
    float headX=.24*sin(.59*time+id.y)*(1.-watch);
    float person=length((uv-vec2(headX,.052))*vec2(1.,1.1));
    if(unit>.84||watch>.48){
     float x=uv.x-headX;
     float coat=rect(vec2(x,uv.y+.205),vec2(.083,.151));
     float neck=rect(vec2(x,uv.y+.023),vec2(.027,.054));
     float shoulders=smoothstep(.084,.105,length(vec2(x,uv.y+.115)));
     lit*=1.-max(max(coat,neck),max(1.-shoulders,1.-smoothstep(.042,.056,person)));
    }
    c+=window*tint*on*lit*(1.-clamp(frame,0.,1.));
    c+=on*tint*.072*exp(-5.*dot(uv,uv));
    c*=1.-.87*rect(uv-vec2(-.29,-.29),vec2(.119,.072));
    c+=vec3(.027,.019,.032)*smoothstep(.44,.48,abs(uv.x));
    vec3 haze=mix(vec3(.016,.012,.034),vec3(.14,.033,.062),smoothstep(-14.,56.,world.y));
    gl_FragColor=vec4(mix(c,haze,distanceFog),1.);
   }`})
 const positions=[],uv=[],idx=[]
 // Every bay is a physical recess, with protruding balconies and service cores.
 function facade(side,axis,depth,u0,u1,low,high){
  const xyz=(u,v,r)=>axis?[side*r,v,u]:[u,v,side*r]
  const n=Math.ceil((u1-u0)/2.72)
  for(let i=0;i<n;i++){
   const a=u0+(u1-u0)*i/n,bay=u0+(u1-u0)*(i+1)/n
   const r=depth+.58*rand()
   const id=i+axis*43+side*12
   const k=positions.length/3
   positions.push(...xyz(a,low,r),...xyz(bay,low,r),...xyz(a,high,r),...xyz(bay,high,r))
   uv.push(id,low/3.42,id+1,low/3.42,id,high/3.42,id+1,high/3.42)
   idx.push(k,k+1,k+2,k+2,k+1,k+3)
   b.tube(V(...xyz(a,low,r-.25)),V(...xyz(a,high,r-.25)),i%4?.087:.29,0x26252e)
   if(i%3===1)b.tube(V(...xyz(a+.19,low,r-.34)),V(...xyz(a+.19,high,r-.34)),.048,0x764330)
  }
  for(let y=low;y<high;y+=3.42){
   const m=xyz((u0+u1)/2,y,depth-.45),l=u1-u0
   b.box(...m,axis?2.08:l,.207,axis?l:2.08,0x3c303b)
   b.tube(V(...xyz(u0,y+.86,depth-1.4)),V(...xyz(u1,y+.86,depth-1.4)),.04,0x383237)
   if(rand()<.57){
    const a=u0+rand()*(u1-u0-5)
    b.tube(V(...xyz(a,y-.16,depth-1)),V(...xyz(a+4.9,y-.16,depth-1)),.057,rand()<.5?0xff484b:0x64ceee,b.glow)
   }
  }
 }
 for(const s of [-1,1]){
  facade(s,1,16,-24,-9,-102.6,102.6)
  facade(s,1,16,9,24,-102.6,102.6)
  facade(s,1,16,-9,9,-102.6,-6.84)
  facade(s,0,14.52,-14,14,-102.6,0)
  if(s>0)facade(s,0,14.52,-14,14,3.42,102.6)
  else{
   facade(s,0,14.52,-14,-10,3.42,102.6)
   facade(s,0,14.52,10,14,3.42,102.6)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx);scene.add(new T.Mesh(g,skin))
 return {time,offset,attention}
}

export function court(b,{plant,creeper}){
 const {scene,box,rand,metal,concrete,glow,block,tube,cable,light,halo}=b
 const city=towers(b)
 const rail=0x463d43
 function guard(x,z,x2,z2){
  const n=Math.ceil(Math.hypot(x2-x,z2-z)/1.75)
  for(const y of [.16,.82,1.054])tube(V(x,y,z),V(x2,y,z2),y===1.054?.041:.018,rail)
  for(let j=0;j<=n*5;j++){
   const u=j/(n*5)
   const px=x+(x2-x)*u,pz=z+(z2-z)*u
   tube(V(px,j%5?.16:0,pz),V(px,j%5?.83:1.06,pz),j%5?.012:.038,rail)
  }
 }
 for(const s of [-1,1]){
  box(0,-.145,s*12.5,28,.28,3,0x676268,concrete)
  box(s*12.5,-.145,0,3,.28,22,0x676268,concrete)
  guard(-11,s*11,11,s*11)
  guard(13.93*s,-9,13.93*s,9)
  for(const d of [-1,1]){
   guard(s*11,d*1.25,s*11,d*11)
   for(let j=0;j<4;j++){
    const x=s*(3.55+j*2.09),z=d*11.48
    plant(x,0,z,.58+rand()*.61)
    if(j%2)creeper(x-.25,3.47,d*12.36,2.64)
    plant(s*13.49,0,d*(2+j*2.42),1.24+rand()*.64)
   }
   box(s*13.91,1.55,d*10.5,.18,3.1,3,0x444146,concrete)
   box(s*13.86,1.55,d*10.5,.24,2.61,1.41,0x1b282c,metal)
   for(const k of [-1,1])box(s*13.72,1.3,d*10.5+k*.34,.028,2.5,.023,0x726253)
   box(s*13.71,2.46,d*10.5,.03,.04,1.1,0xff4123,glow)
   box(s*12.6,3.4,d*9.6,3.06,.21,4.8,rail)
   tube(V(s*12.64,3.21,d*8),V(s*12.64,3.21,d*10),.046,0xffac8c,glow)
   halo(s*12.6,3.14,d*10.5,0xff6359,1.75)
  }
  light(s*12.5,2.56,0,s>0?0x13e6cb:0xe3125b,22,10)
  for(let j=0;j<7;j++){
   const z=-10+j*3.22,x=s*11.1
   if(Math.abs(z)<1.35)continue
   tube(V(x,-99,z),V(x,100,z),.05+rand()*.13,0x35252e)
   for(let y=-7;y<9;y++)b.cylinder(x,3.42*y,z,.204,.204,.104,rail)
  }
  for(let j=0;j<22;j++){
   const y=-60+rand()*122
   if(Math.abs(y)<8)continue
   const start=V(s*13,y,-12),end=V(-s*13,y+rand()*6,10+rand()*2)
   for(let n=0;n<3;n++)cable([start,V(0,y-1.8-n*.41,-1),end],.028,rail)
  }
  for(let j=0;j<10;j++){
   const x=s*(3.4+rand()*7),y=3.6+rand()*4
   cable([V(x,y,14),V(x+.58,y-1.1,10),V(s*12,y+.32,5)],.029,0x1b1322)
  }
  for(let j=0;j<4;j++){
   const z=s*(3.4+j*1.81)
   creeper(s*11.2,3.32,z,1.94)
  }
  for(let j=0;j<6;j++){
   const x=-10+j*4
   box(x,3.16,s*12.97,3.66,.082,.1,0x4b3d37)
   box(x,3.09,s*12.97,3.26,.064,.078,j%2?0xf55337:0x62eccc,glow)
  }
  // Through the lower galleries, the same bridge keeps repeating.
  for(let j=1;j<=6;j++){
   const y=s*10.26*j
   box(0,y,0,23,.36,2.6,0x322b32)
   box(0,y-.21,1.31,21,.046,.04,j%2?0xdb3621:0x498a9a,glow)
   for(const d of [-1,1])tube(V(-11,y+1,d*1.19),V(11,y+1,d*1.19),.047,rail)
  }
  guard(-11,s*1.25,11,s*1.25)
 }
 box(0,-.146,0,22,.278,2.53,0x4a4343,concrete)
 for(let j=-36;j<=36;j++)box(j*.3,.002,0,.017,.008,2.49,rail)
 light(0,2.58,12.9,0x19becc,19,9)
 light(0,2.58,-12.9,0xf51944,17,10)
 // A continuous fall of rain inside the light well.
 const drops=new Float32Array(6*3600)
 for(let i=0;i<drops.length;i+=6){
  const x=rand()*22-11,y=rand()*43-21,z=rand()*22-11
  drops.set([x,y,z,x+.013,y-.28,z],i)
 }
 const g=new T.BufferGeometry(),pos=new T.BufferAttribute(drops,3)
 g.setAttribute('position',pos)
 scene.add(new T.LineSegments(g,new T.LineBasicMaterial({color:0x9db0c7,transparent:true,opacity:.19,depthWrite:false})))
 return (dt,t,floor,watch)=>{
  city.attention.value=watch
  city.time.value=t;city.offset.value=floor
  for(let i=0;i<drops.length;i+=6){
   let y=drops[i+1]-dt*12
   if(y< -21)y+=43
   drops[i+1]=y;drops[i+4]=y-.28
  }
  pos.needsUpdate=true
 }
}
