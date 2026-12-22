// The tidal causeway, and what it is worth crossing for.
//
//  THE CROSSING  30 m of stones over black water, a hand-line down one side. The line answers to somebody a few steps
//                behind you, and goes still if you turn to look. Something keeps pace under the surface, on one side, then the other.
//  THE TIDE      six minutes. The path is open for three and a half; a bell gives 25 s of warning; then it is awash for two and a
//                half. Whoever is past half-way is carried on to the islet and stays there until the water goes down.
//  THE EYE       a tall mast with a camera, and a viewer on a post at its foot. Hold E: the whole island, seen from out here, half a
//                second late. It frames whatever is hunting, dark relays, open pits. It also frames someone standing where the take
//                began. Their lamp is your lamp. Looking spends low water four times faster.
//  THE TEA       still hot. A little less of it each time you look up from the viewer.
//
// Nothing here kills. This module moves the player in one place, current(): along the path, never off it.
// Written to ctx.shared: tide {level 0..1, open, left}  (left: seconds until the path closes, or opens)
// Read if present: ctx.shared.hunters (links.js), .pits, .anomalies, each a list of {x,z}. Without .pits, the pits are read from the scene
import {salt} from './salt.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const {sin,cos,atan2,hypot,abs,min,max,floor,round,exp,PI,random}=Math,TAU=2*PI

// Seconds and metres.
const TUNE={
 tide:{cycle:360,low:185,warn:25,rise:10,fall:12,start:[0,30], // a take begins inside a low water, start s into it
  shut:.3,push:1.5,lift:.72,sunk:-.35},                          // level that closes the path; m/s of the current; sheet height, high and low
 look:{near:1.2,hold:2,spend:4,w:480,h:270,hz:4,late:2,fov:21,pan:.32,wide:1.2,walk:.6}, // spend: low water used per second; pan rad/s
 line:{side:1.16,behind:3.4,close:1.5,amp:.17,notice:.55},
 rings:{every:.62,side:2.1,life:2.4,cross:[7,13],pause:1.6}
}
// t runs along the path: x=-46-1.42t. The numbers are terrain.js crossing().
const zc=t=>20.4+.012*t*t+.5*sin(.7*t),xc=t=>-46-1.42*t
export const ISLET={
 x:-76,z:25,path:{from:4.3,to:18.1,step:1.42},
 viewer:{x:-72.8,z:24.1},mast:{x:-73.5,z:22.9,high:12},buoy:{x:-61,z:31.5},tea:{x:-73.2,z:26.3}, // all in front of the drowned city's wall, x about -74.7
 rule:'Go out at low water. Every second at the viewer spends four of it. When the bell starts you have 25 s; caught past half-way, you stay.'
}
const clamp=(v,a=0,b=1)=>max(a,min(b,v)),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const between=([a,b])=>a+random()*(b-a)
const swell=(x,z,t)=>.155*sin(x*.66+t*1.82+.4*sin(z*.75))+.068*cos(z*.86+x*.72+t*1.19) // island.js sea
const SWELL='float swell_(vec3 p,float t){return .155*sin(p.x*.66+t*1.82+.4*sin(p.z*.75))+.068*cos(p.z*.86+p.x*.72+t*1.19);}'
const WOOD=0,IRON=1,PLAIN=3 // salt.js

// ---------------------------------------------------------------- things to look at

function build(ctx){
 const {T,scene,ground}=ctx,V=(x,y,z)=>new T.Vector3(x,y,z),UP=V(0,1,0)
 let seed=771;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const worn=salt(T,ctx.surfaces.lime,ctx.surfaces),paint=new T.Color(),turn=new T.Quaternion()
 // Pieces gather in world space and become one mesh in the coast's own material.
 function kit(){
  const parts=[]
  const k={
   add(geo,color,type,clean){
    const g=geo.index?geo.toNonIndexed():geo,a=g.attributes.position,n=g.attributes.normal,c=a.count
    const uv=new Float32Array(c*2),fin=new Float32Array(c*2),rgb=new Float32Array(c*3)
    paint.set(color).multiplyScalar(clean?1:.72+.42*rand())
    for(let i=0;i<c;i+=3){
     const x=abs(n.getX(i)+n.getX(i+1)+n.getX(i+2)),y=abs(n.getY(i)+n.getY(i+1)+n.getY(i+2)),z=abs(n.getZ(i)+n.getZ(i+1)+n.getZ(i+2))
     for(let j=i;j<i+3;j++){
      uv[2*j]=x>y&&x>z?a.getZ(j):a.getX(j);uv[2*j+1]=y>=x&&y>=z?a.getZ(j):a.getY(j)
      fin[2*j]=type;fin[2*j+1]=clean?1:a.getY(j)-.12           // below the tide mark is always wet
      rgb[3*j]=paint.r;rgb[3*j+1]=paint.g;rgb[3*j+2]=paint.b
     }
    }
    const o=new T.BufferGeometry()
    o.setAttribute('position',a);o.setAttribute('normal',n);o.setAttribute('uv',new T.BufferAttribute(uv,2))
    o.setAttribute('finish',new T.BufferAttribute(fin,2));o.setAttribute('color',new T.BufferAttribute(rgb,3))
    parts.push(o)
   },
   box(x,y,z,w,h,d,color,type=WOOD,ry=0,rz=0,rx=0){
    k.add(new T.BoxGeometry(w,h,d).applyMatrix4(new T.Matrix4().compose(V(x,y,z),turn.setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),V(1,1,1))),color,type)
   },
   rod(a,b,r,color,type=WOOD,end=r,sides=7){
    const d=b.clone().sub(a),l=d.length()
    k.add(new T.CylinderGeometry(end,r,l,sides).applyQuaternion(turn.setFromUnitVectors(UP,d.divideScalar(l))).translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2),color,type)
   },
   wire(points,r,color,type=IRON,n=14){k.add(new T.TubeGeometry(new T.CatmullRomCurve3(points),n,r,5),color,type)},
   mesh(){const m=new T.Mesh(mergeGeometries(parts),worn);m.receiveShadow=true;scene.add(m);return m}
  }
  return k
 }

 // --- Boards lashed over the widest gaps, and the posts of the hand-line.
 const wood=kit(),L=TUNE.line,posts=[]
 for(const i of [4,6,7,9,11,12,14,16]){
  const x0=xc(i+.08),z0=zc(i+.08),x1=xc(i+.92),z1=zc(i+.92),a=atan2(-(z1-z0),x1-x0),l=hypot(x1-x0,z1-z0)
  const nx=(z1-z0)/l,nz=-(x1-x0)/l,n=i%3?2:3
  for(let b=0;b<n;b++){
   const off=(b-(n-1)/2)*.25+.03*rand(),along=.16*(rand()-.5)
   wood.box((x0+x1)/2+nx*off+along,.325+.012*rand(),(z0+z1)/2+nz*off,l+.34+.2*rand(),.042,.2+.03*rand(),0x625848,WOOD,a+.05*(rand()-.5),.02*(rand()-.5),.05*(rand()-.5))
  }
  for(const e of [.2,.8]){const x=x0+(x1-x0)*e,z=z0+(z1-z0)*e;wood.box(x,.355,z,.05,.03,n*.25+.06,0x8d8066,PLAIN,a+.1*(rand()-.5));wood.box(x+.06,.352,z,.03,.026,n*.25+.05,0x8d8066,PLAIN,a-.12)}
 }
 for(let t=3.4;t<18.6;t+=1.63){
  const x=xc(t),z=zc(t)+L.side+.05*rand(),y=max(ground(x,z),-.7),lx=.3*(rand()-.5),lz=.1+.22*rand()
  const base=V(x-lx*.4,y-.4,z-lz*.3),top=V(x+lx*.5,max(1.2,y+.95)+.16*rand(),z+lz*.6)
  wood.rod(base,top,.055,0x6b5f50,WOOD,.043)
  wood.rod(top.clone().lerp(base,.05),top.clone().lerp(base,.11),.062,0x8d8066,PLAIN) // the lashing
  posts.push(top.lerp(base,.08))
 }
 // Tide boards at both ends: light and dark, a hand's width each.
 for(const [t,side] of [[4.9,-1.35],[17.2,-1.45]]){
  const x=xc(t),z=zc(t)+side
  for(let j=-3;j<9;j++)wood.box(x,.07+j*.15,z,.13,.15,.05,j%2?0xe4ddd5:0x342e2b,PLAIN,1.5)
 }
 wood.mesh()

 // --- The hand-line. It sags between posts, and dips where it is touched.
 const curve=[]
 posts.forEach((p,i)=>{const q=posts[i+1];curve.push(p);if(q)for(const u of [.25,.5,.75]){const m=p.clone().lerp(q,u);m.y-=.2*4*u*(1-u);curve.push(m)}})
 const rope=new T.TubeGeometry(new T.CatmullRomCurve3(curve,false,'centripetal'),(posts.length-1)*14,.017,6)
 {
  const a=rope.attributes.position,q=new Float32Array(a.count*2)
  for(let i=0;i<a.count;i++){
   let j=0;while(j<posts.length-2&&a.getX(i)<posts[j+1].x)j++
   q[2*i]=(-46-a.getX(i))/1.42;q[2*i+1]=sin(PI*clamp((posts[j].x-a.getX(i))/(posts[j].x-posts[j+1].x)))
  }
  rope.setAttribute('span',new T.BufferAttribute(q,2))
 }
 const touch={value:new T.Vector4(0,0,0,0)} // where along the path, how hard, clock
 const hemp=new T.MeshPhongMaterial({color:0x9a8c70,map:ctx.surfaces.bark,shininess:12,specular:0x222222})
 hemp.onBeforeCompile=s=>{
  s.uniforms.touch=touch
  s.vertexShader='attribute vec2 span;uniform vec4 touch;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float near=exp(-pow((span.x-touch.x)/.85,2.));
   transformed.y-=span.y*(near*touch.y+.012*sin(touch.z*1.3+span.x));
   transformed.z+=span.y*(near*touch.y*(.55+.4*sin(touch.z*7.+span.x*2.))+.02*sin(touch.z*1.1+span.x*.8));`)
 }
 const line=new T.Mesh(rope,hemp);scene.add(line)

 // --- The islet: mast, viewer, the crate with the tea on it.
 const S=kit(),M=ISLET.mast,B=ISLET.viewer,C=ISLET.tea,my=ground(M.x,M.z),by=ground(B.x,B.z)+.24,cy=ground(C.x,C.z),head=my+M.high
 S.rod(V(M.x,my-.5,M.z),V(M.x+.05,my+6.3,M.z),.115,0x6b5f50,WOOD,.09,9)
 S.rod(V(M.x+.13,my+5.4,M.z),V(M.x+.1,head,M.z),.075,0x7a6d5b,WOOD,.05,8)
 for(const y of [5.55,5.75,6.05,6.2])S.rod(V(M.x+.06,my+y,M.z),V(M.x+.06,my+y+.09,M.z),.17,0x8d8066,PLAIN,.17,9)
 for(let i=0;i<9;i++)S.rod(V(M.x+.03,my+.9+i*.55,M.z-.2),V(M.x+.03,my+.9+i*.55+.03*(i%3-1),M.z+.2),.018,0x774630,IRON) // rungs, too few
 for(const a of [-1.3,.1,1.5]){const gx=M.x+2.3*cos(a),gz=M.z+2*sin(a);S.wire([V(M.x+.1,my+9.6,M.z),V((M.x+gx)/2,my+4.7,(M.z+gz)/2),V(gx,max(ground(gx,gz),0)-.05,gz)],.011,0x514941)}
 S.box(M.x+.2,head+.1,M.z,.52,.24,.26,0x9a978c,IRON);S.box(M.x+.24,head+.25,M.z,.66,.025,.34,0x774630,IRON)
 S.rod(V(M.x+.4,head+.09,M.z),V(M.x+.56,head+.08,M.z),.085,0x23282a,IRON,.095,14)
 S.wire([V(M.x+.12,head-.05,M.z+.06),V(M.x+.16,my+7,M.z+.1),V(M.x+.2,my+2.2,M.z-.02),V((M.x+B.x)/2,my+.62,(M.z+B.z)/2),V(B.x-.02,by+.45,B.z+.05),V(B.x,by+1.05,B.z+.02)],.016,0x171614,PLAIN,40)
 // Its screen faces the open sea: to use it, stand with your back to the water.
 S.box(B.x+.03,by+.3,B.z,.12,1.74,.12,0x7d6f5d);S.box(B.x+.02,by+1.33,B.z,.4,.34,.46,0x5c6660,IRON,0,.12);S.box(B.x+.03,by+1.53,B.z,.48,.03,.52,0x774630,IRON,0,.12)
 for(const s of [-1,1])S.box(B.x-.27,by+1.36,B.z+.235*s,.2,.3,.018,0x23282a,IRON,0,.12)
 S.box(B.x-.27,by+1.19,B.z,.2,.018,.46,0x23282a,IRON,0,.12);S.rod(V(B.x+.05,by+1.3,B.z+.22),V(B.x+.05,by+1.3,B.z+.29),.035,0x23282a,IRON,.035,10)
 const plank=(x,y,z,w,h,d)=>S.box(x,y,z,w,h,d,0x4b4338,WOOD,.3),sn=sin(.3),cn=cos(.3)
 plank(C.x,cy+.4,C.z,.5,.025,.4)
 for(let i=0;i<3;i++)for(const s of [-.19,.19])plank(C.x+s*sn,cy+.1+i*.12,C.z+s*cn,.5,.09,.02)
 for(const s of [-.24,.24])plank(C.x+s*cn,cy+.2,C.z-s*sn,.02,.36,.38)
 S.mesh();ctx.contact?.(C.x,C.z,.6,.5)
 // Only what nobody could walk through: the post, the mast, and the wall of the drowned city, which stands on this rock. Nothing on the path.
 ctx.blockers.push([B.x,B.z,.1],[M.x,M.z,.14]);for(let z=21.5;z<28.8;z+=.8)ctx.blockers.push([-75.5+(z-23.1)*.36,z,.4])
 const screen=new T.Mesh(new T.PlaneGeometry(.38,.25),new T.MeshBasicMaterial({color:0x1a2a26}))
 screen.position.set(B.x-.2,by+1.32,B.z);screen.rotation.set(0,-PI/2,0);scene.add(screen)

 // --- Tea.
 const mug=new T.Group(),ty=cy+.4135
 mug.position.set(C.x-.06,ty,C.z-.03);mug.rotation.y=2.1;scene.add(mug)
 const enamel=new T.MeshPhongMaterial({color:0xd9d6cb,specular:0x999999,shininess:70,side:T.DoubleSide})
 mug.add(new T.Mesh(mergeGeometries([
  new T.LatheGeometry([[0,0],[.036,0],[.041,.006],[.042,.088],[.044,.092],[.039,.09],[.037,.006],[0,.005]].map(p=>new T.Vector2(...p)),28),
  new T.TorusGeometry(.024,.0055,8,20).translate(.052,.047,0)]),enamel))
 const tea=new T.Mesh(new T.CircleGeometry(.0385,24).rotateX(-PI/2),new T.MeshPhongMaterial({color:0x2c1206,specular:0xbbbbbb,shininess:120}));mug.add(tea)
 const steam=new T.Mesh(new T.PlaneGeometry(.2,.42,1,1).translate(0,.21,0),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{t:{value:0},on:{value:1}},vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 q;uniform float t,on;
   float h(vec2 s){return fract(sin(dot(s,vec2(12.9,78.2)))*43758.5);}
   float n(vec2 s){vec2 i=floor(s),f=fract(s);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
   void main(){float bend=(n(vec2(2.,q.y*3.-t*.7))-.5)*.75*q.y,w=.07+.2*q.y,x=(q.x-.5-bend)/w;
    float a=exp(-x*x)*n(vec2(q.x*7.,q.y*5.-t*1.1))*smoothstep(0.,.1,q.y)*smoothstep(1.,.25,q.y);
    gl_FragColor=vec4(vec3(.5,.55,.56),a*.42*on);}`}))
 steam.position.set(C.x-.06,ty+.06,C.z-.03);scene.add(steam)

 // --- The tide bell: a small cage on a float, close enough to see it rock.
 const F=kit()
 F.add(new T.CylinderGeometry(.62,.42,.5,16),0x774630,IRON,true);F.add(new T.TorusGeometry(.62,.05,6,20).rotateX(PI/2).translate(0,.22,0),0x514941,IRON,true)
 for(let i=0;i<4;i++){const a=i*PI/2+.4;F.rod(V(.45*cos(a),.2,.45*sin(a)),V(.12*cos(a),1.75,.12*sin(a)),.025,0x514941,IRON)}
 F.add(new T.LatheGeometry([[.001,.42],[.09,.4],[.13,.25],[.17,.08],[.24,0],[.21,.01]].map(p=>new T.Vector2(...p)),20).translate(0,1.05,0),0xa37e56,IRON,true)
 F.add(new T.CylinderGeometry(.16,.16,.06,12).translate(0,1.77,0),0x514941,IRON,true)
 const buoy=F.mesh()
 return {touch,tea,steam,buoy,head,screen}
}

// Water over the bar. The island's own sea shader on a sheet that swells up along the path, so the two meet without a seam.
function buildSheet({T,scene}){
 const sea=scene.children.find(o=>o.material?.uniforms?.bed&&o.material.uniforms.time)
 const along=72,across=18,from=2.6,to=19.6,pos=[],prof=[],idx=[]
 for(let i=0;i<=along;i++)for(let j=0;j<=across;j++){
  const t=from+(to-from)*i/along,v=j/across*2-1
  pos.push(xc(t),0,zc(t)+7*v*abs(v)**.35);prof.push(exp(-6*v*v)*(1-smooth(17.9,19.6,t)))
  if(i<along&&j<across){const a=i*(across+1)+j,b=a+across+1;idx.push(a,b,a+1,a+1,b,b+1)}
 }
 const g=new T.BufferGeometry();g.setIndex(idx)
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('prof',new T.Float32BufferAttribute(prof,1))
 const lift={value:-1},time=sea?.material.uniforms.time??{value:0}
 const vertexShader=`uniform float time,lift;attribute float prof;varying vec3 p;${SWELL}
  void main(){p=position;p.y=swell_(p,time)*(1.-.35*prof)+mix(-.3,lift,prof);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
 const m=new T.Mesh(g,new T.ShaderMaterial(sea?
  {uniforms:{...sea.material.uniforms,lift},vertexShader,fragmentShader:sea.material.fragmentShader,side:T.DoubleSide}:
  {uniforms:{time,lift},vertexShader,fragmentShader:'varying vec3 p;void main(){gl_FragColor=vec4(.03,.06,.06,1.);}',side:T.DoubleSide}))
 m.frustumCulled=false;m.visible=false;scene.add(m)
 return {mesh:m,lift,time}
}

// Rings on the water, eight at most. Each lies on the swell and spreads.
function buildRings({T,scene},time){
 const N=8,geo=new T.PlaneGeometry(2.4,2.4,6,6).rotateX(-PI/2),born=new T.InstancedBufferAttribute(new Float32Array(N*4).fill(-99),4)
 const g=new T.InstancedBufferGeometry();g.index=geo.index;g.setAttribute('position',geo.attributes.position);g.setAttribute('uv',geo.attributes.uv)
 g.instanceCount=N;g.setAttribute('born',born) // x, z, time, strength
 const m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time,life:{value:TUNE.rings.life}},
  vertexShader:`uniform float time;attribute vec4 born;varying vec2 q;varying float age,k;${SWELL}
   void main(){q=uv*2.-1.;age=time-born.z;k=born.w;vec3 p=position;p.xz+=born.xy;p.y=.03+swell_(p,time);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:`uniform float life;varying vec2 q;varying float age,k;
   void main(){float u=age/life;if(u<0.||u>1.)discard;float r=length(q*vec2(1.,1.12)),R=.1+.8*sqrt(u);
    float w=exp(-pow((r-R)/.045,2.))+.6*exp(-pow((r-R*.62)/.04,2.));float dark=smoothstep(.34,.0,r)*(1.-u);
    float a=clamp(w*.6*(1.-u)+dark*.5,0.,1.)*k*smoothstep(1.,.9,r);
    gl_FragColor=vec4(mix(vec3(.005,.012,.012),vec3(.34,.4,.4),w/(w+dark+.01)),a);}`}))
 m.frustumCulled=false;m.renderOrder=2;scene.add(m)
 let i=0
 return {add(x,z,k){i=(i+1)%N;born.setXYZW(i,x,z,time.value,k);born.needsUpdate=true}}
}

// ---------------------------------------------------------------- the viewer

// Slow-scan television: one small canvas, four stills a second. The 3D scene is never rendered twice. The ground is drawn once,
// a few columns a frame while the player is out here, as a strip seen from the mast; stills are cut from it and written on.
function buildEye(ctx,made){
 const {T,scene,ground,player,torch,relays,tower}=ctx,K=TUNE.look,MOST=28,w=K.w,h=K.h,E=made.head
 const PX=h/(K.fov*PI/180),half=w/2/PX,EAST=-PI/2,LEFT=EAST+K.wide+half,TOP=.24,DOWN=.34 // pixels per radian; yaw of the strip's left edge
 const make=(a,b)=>{const c=document.createElement('canvas');c.width=a;c.height=b;return c}
 const strip=make(Math.ceil(2*(K.wide+half)*PX),Math.ceil((TOP+DOWN+K.fov*PI/180)*PX)),land=strip.getContext('2d'),SKY=(TOP+K.fov*PI/360)*PX
 const canvas=make(w,h),pen=canvas.getContext('2d'),view=document.createElement('div'),noise=make(256,256)
 view.id='islet-eye';view.append(canvas);document.getElementById('film').before(view)
 {const g=noise.getContext('2d'),d=g.createImageData(256,256);for(let i=0;i<d.data.length;i+=4){d.data[i]=d.data[i+1]=d.data[i+2]=random()*255;d.data[i+3]=26};g.putImageData(d,0,0)}
 const M=ISLET.mast,ex=M.x+.62,ez=M.z
 const across=(x,z)=>{let a=LEFT-atan2(-(x-ex),-(z-ez));return (a+(a<-PI?TAU:a>PI?-TAU:0))*PX},down=(x,y,z)=>SKY-Math.atan((y-E)/hypot(x-ex,z-ez))*PX
 const grey=v=>{v=round(255*clamp(v));return 'rgb('+round(v*.8)+','+v+','+round(v*.9)+')'}
 const haze=(v,d)=>.24+(v-.24)*exp(-d/85) // everything fades toward the sky just above the horizon
 let col=0
 function develop(columns){ // true once the strip is finished
  if(col>=strip.width)return true
  if(!col){const g=land.createLinearGradient(0,0,0,SKY);g.addColorStop(0,grey(.1));g.addColorStop(.6,grey(.17));g.addColorStop(1,grey(.4));land.fillStyle=g;land.fillRect(0,0,strip.width,strip.height)}
  for(let n=0;n<columns&&col<strip.width;n++,col+=2){
   const a=LEFT-(col+1)/PX,dx=-sin(a),dz=-cos(a);let last=strip.height,before=0
   for(let r=7;r<150;r*=1.035){
    const x=ex+dx*r,z=ez+dz*r,g=ground(x,z),wet=g<.03,y=SKY-Math.atan((max(g,0)-E)/r)*PX
    // Lit from behind the tower: slopes that face away are dark. The sea is dark, and flecked.
    const grain=abs(sin(x*127.1+z*311.7)*43758.5)%1
    const v=wet?.075+(grain>.965?.16:0)+.03*sin(x*.5+z*.23):.2+clamp((before-g)*.45,-.09,.2)+.11*grain
    if(y<last){land.fillStyle=grey(haze(v,r));land.fillRect(col,y,2,Math.ceil(last-y)+1);last=y}
    before=g
   }
  }
  if(col>=strip.width)furnish()
  return col>=strip.width
 }
 function furnish(){
  const trees=ctx.blockers.filter(b=>b[2]===.32).map(b=>[b[0],b[1],hypot(b[0]-ex,b[1]-ez)]).sort((a,b)=>b[2]-a[2])
  land.lineCap='round'
  for(const [x,z,d] of trees){
   const g=ground(x,z),X=across(x,z),Y=down(x,g,z),H=PX/d*(2.7+1.4*abs(sin(x*3+z)));land.strokeStyle=grey(haze(.05,d));land.lineWidth=max(1,PX/d*.17)
   land.beginPath();land.moveTo(X,Y);land.lineTo(X+H*.09*sin(z),Y-H*.6)
   for(let i=-2;i<3;i++){land.moveTo(X+H*.06*sin(z),Y-H*(.42+.04*i));land.lineTo(X+i*H*.2+H*.08*sin(x+i),Y-H*(.82+.13*cos(i*1.9+x)))}
   land.stroke()
  }
  // The tower. If the island ever mislays it, it is still here.
  const d=hypot(tower.x-ex,tower.z-ez),s=PX/d,X=across(tower.x,tower.z),Y=down(tower.x,tower.h,tower.z)
  land.fillStyle=grey(.47);land.beginPath();land.moveTo(X-3.3*s,Y);land.lineTo(X-2.1*s,Y-15*s);land.lineTo(X+2.1*s,Y-15*s);land.lineTo(X+3.3*s,Y);land.fill()
  land.fillStyle=grey(.2);land.fillRect(X-2.9*s,Y-15.6*s,5.8*s,.7*s);land.beginPath();land.moveTo(X-2.1*s,Y-18*s);land.lineTo(X,Y-20.4*s);land.lineTo(X+2.1*s,Y-18*s);land.fill()
  land.fillStyle=grey(.9);land.fillRect(X-1.5*s,Y-17.9*s,3*s,2*s)
  for(const r of relays){const q=PX/hypot(r.x-ex,r.z-ez),X=across(r.x,r.z),Y=down(r.x,ground(r.x,r.z),r.z);land.fillStyle=grey(.05);land.fillRect(X-.42*q,Y-1.8*q,.84*q,1.8*q);land.fillRect(X-1,Y-3.2*q,2,3.2*q)}
 }

 const holes=[]
 function findHoles(){ // living.js writes each pit's centre and radius into its mesh
  holes.length=0
  for(const o of scene.children){
   const a=o.visible&&o.geometry?.attributes.aPit;if(!a)continue
   for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getY(i);if(!holes.some(q=>abs(q.x-x)+abs(q.z-z)<.1))holes.push({x,z,r:a.getZ(i)})}
  }
 }
 // Stills wait in a short queue, so the picture is always half a second old. Marks: kind, x, y, pixels per metre, metres away.
 const queue=Array.from({length:K.late+1},()=>({n:0,yaw:0,pitch:0,lamp:false,marks:new Float32Array(MOST*5)}))
 function mark(q,kind,x,y,z){
  if(q.n>=MOST)return
  const X=across(x,z)-(LEFT-q.yaw)*PX+w/2,Y=down(x,y,z)-SKY+q.pitch*PX+h/2,m=q.marks,i=q.n*5
  if(X<-30||X>w+30||Y<-30||Y>h+30)return
  m[i]=kind;m[i+1]=X;m[i+2]=Y;m[i+3]=PX/hypot(x-ex,z-ez);m[i+4]=hypot(x-player.x,z-player.z);q.n++
 }
 function survey(q,visit){
  q.n=0;q.yaw=yaw;q.pitch=pitch;q.lamp=torch.visible
  const sh=ctx.shared
  // Someone stands where the take began. The next time, at the end of the stones. Then on them.
  const t=visit===2?2.4:max(9,14-visit),x=visit<2?0:xc(t),z=visit<2?32:zc(t)
  mark(q,5,x,ground(x,z),z)
  if(sh.hunters)for(const o of sh.hunters)if(o.active!==false)mark(q,0,o.x,max(0,ground(o.x,o.z)),o.z)
  for(const r of relays)mark(q,r.on?2:1,r.x,ground(r.x,r.z)+2.9,r.z)
  for(const p of sh.pits??holes)mark(q,3,p.x,ground(p.x,p.z),p.z)
  if(sh.anomalies)for(const a of sh.anomalies)mark(q,4,a.x,ground(a.x,a.z)+.6,a.z)
 }
 const clock=t=>{t=max(0,Math.ceil(t));return floor(t/60)+':'+String(t%60).padStart(2,'0')}
 function draw(q,s,tide){
  const blink=floor(s.elapsed*2)%2,bright='#eef6ea'
  pen.drawImage(strip,round((LEFT-q.yaw)*PX-w/2),round(SKY-q.pitch*PX-h/2),w,h,0,0,w,h)
  pen.font='11px monospace';pen.lineWidth=1;pen.textAlign='left'
  for(let j=0;j<q.n;j++){
   const i=j*5,m=q.marks,k=m[i],x=round(m[i+1])+.5,y=round(m[i+2])+.5,p=m[i+3]
   if(k===0||k===5){                                          // it frames faces, and is not particular
    const H=max(10,1.75*p),W=max(2,.24*p),a=max(8,H*.62),b=H*.68,c=a*.45,Y=y-H/2
    pen.fillStyle='#050807';pen.fillRect(x-W,y-H*.82,2*W,H*.82);pen.beginPath();pen.arc(x,y-H*.9,max(1.4,.15*p),0,TAU);pen.fill()
    if(k===5&&q.lamp){pen.fillStyle='#fff';pen.fillRect(x+W-.5,y-H*.62,2.4,2.4);pen.fillStyle='rgba(255,255,255,.18)';pen.beginPath();pen.arc(x+W+.7,y-H*.57,7,0,TAU);pen.fill()}
    pen.strokeStyle=pen.fillStyle=bright;pen.beginPath()
    for(let e=-1;e<2;e+=2)for(let f=-1;f<2;f+=2){pen.moveTo(x+e*a,Y+f*(b-c));pen.lineTo(x+e*a,Y+f*b);pen.lineTo(x+e*(a-c),Y+f*b)}
    pen.stroke();pen.fillText(k===5?'0 m':round(m[i+4])+' m',x+a+4,Y+4)
   }else if(k===3){pen.fillStyle='#020303';pen.strokeStyle='#7fc9d2';pen.beginPath();pen.ellipse(x,y,max(5,1.5*p),max(2,.35*p),0,0,TAU);pen.fill();pen.stroke()}
   else if(k===4){pen.strokeStyle='#d2bfe6';pen.setLineDash([3,3]);pen.strokeRect(x-8,y-8,16,16);pen.setLineDash([])}
   else if(k===2){pen.fillStyle='#6effb9';pen.beginPath();pen.arc(x,y,2.6,0,TAU);pen.fill()}
   else if(blink){pen.strokeStyle=pen.fillStyle='#ffaa3c';pen.beginPath();pen.moveTo(x-5,y-5);pen.lineTo(x+5,y+5);pen.moveTo(x+5,y-5);pen.lineTo(x-5,y+5);pen.stroke();pen.fillText('no signal',x+9,y+4)}
  }
  // Snow, and a few lines of the picture out of step: many while it tunes in, some when the water is coming.
  pen.drawImage(noise,-floor(random()*128),-floor(random()*100));pen.drawImage(noise,256-floor(random()*32),-floor(random()*100));pen.drawImage(noise,-floor(random()*128),156);pen.drawImage(noise,256-floor(random()*32),156)
  for(let i=0,n=written<=K.late?22:tide.phase==='warn'?4:1;i<n;i++){const y=floor(random()*(h-14)),q=3+floor(random()*10);pen.drawImage(canvas,0,y,w,q,floor((random()-.5)*(n>9?120:14)),y,w,q)}
  pen.fillStyle=bright;pen.fillText('● REC',26,27);pen.textAlign='right'
  if(tide.phase!=='warn'||blink)pen.fillText((tide.open?'LOW WATER ':'NO WAY BACK ')+clock(tide.left),w-26,27)
  pen.textAlign='center';pen.fillText('◂ look ▸',w/2,h-20)
 }
 let on=false,wait=0,n=0,written=0,yaw=0,pitch=0,yaw0=0,pitch0=0,home=0,glimpse=false,dark=0
 return {
  get on(){return on},holes,queue,canvas,
  // Called while the player is on the islet. The little screen shows a still before anybody looks.
  ready(s,tide){if(!develop(14))return false;if(!glimpse){glimpse=true;pitch=-.13;yaw=EAST-.1;survey(queue[0],1);queue[0].n=0;draw(queue[0],s,tide)
   const ink=new T.CanvasTexture(canvas);ink.generateMipmaps=false;ink.minFilter=T.LinearFilter;ink.colorSpace=T.SRGBColorSpace // uploaded once
   made.screen.material.map=ink;made.screen.material.color.setHex(0x9fb5aa);made.screen.material.needsUpdate=true}return true},
  shade(k){k=round(k*20)/20;if(k!==dark){dark=k;view.style.opacity=k;view.className=''}},
  open(s){
   on=true;wait=n=written=0;yaw0=s.yaw;pitch0=s.pitch;findHoles()
   yaw=home=atan2(-(tower.x-ex),-(tower.z-ez))-.2;pitch=-.04 // it starts on the tower, a little to the right
   dark=1;view.style.opacity=1;view.className='on';pen.fillStyle='#050807';pen.fillRect(0,0,w,h)
  },
  close(){on=false;dark=0;view.style.opacity=0;view.className=''},
  frame(s,tide,visit){
   const step=K.pan*s.dt
   yaw+=clamp(clamp(home+s.yaw-yaw0,EAST-K.wide,EAST+K.wide)-yaw,-step,step);pitch+=clamp(clamp(-.04+(s.pitch-pitch0)*.5,-DOWN,TOP)-pitch,-step*.6,step*.6)
   if((wait-=s.dt)>0)return
   wait=max(0,wait+1/K.hz)
   survey(queue[n],visit);n=(n+1)%queue.length;written++
   draw(queue[written>K.late?n:0],s,tide) // n is now the oldest
  }
 }
}

// ---------------------------------------------------------------- sound

function sounds(){
 const AC=globalThis.AudioContext||globalThis.webkitAudioContext
 let ac,out,rush,hum,noise,muted=true
 const wake=()=>{
  if(!AC)return
  try{
   if(!ac){
    ac=new AC();out=ac.createGain();out.gain.value=0;out.connect(ac.destination)
    noise=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=random()*2-1
    const src=ac.createBufferSource(),f=ac.createBiquadFilter();src.buffer=noise;src.loop=true;f.type='lowpass';f.frequency.value=520
    rush=ac.createGain();rush.gain.value=0;src.connect(f).connect(rush).connect(out);src.start()
    const o=ac.createOscillator();o.type='sawtooth';o.frequency.value=50;const lf=ac.createBiquadFilter();lf.frequency.value=260
    hum=ac.createGain();hum.gain.value=0;o.connect(lf).connect(hum).connect(out);o.start()
   }
   if(ac.state==='suspended'&&!document.querySelector('dialog')?.open)ac.resume()?.catch?.(()=>{})
  }catch{}
 }
 addEventListener('keydown',wake);addEventListener('pointerdown',wake)
 // Loops fade by themselves unless they are asked for again: a paused game goes quiet.
 const hold=(g,v)=>{const t=ac.currentTime;g.cancelScheduledValues(t);g.setTargetAtTime(v,t,.12);g.setTargetAtTime(0,t+.35,.12)}
 function tone(hz,to,len,v,pan=0,type='sine'){
  if(!ac||muted)return
  const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain(),p=ac.createStereoPanner();p.pan.value=pan
  o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(to,t+len)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+len)
  o.connect(g).connect(p).connect(out);o.start(t);o.stop(t+len+.05)
 }
 function burst(hz,len,v,pan=0){
  if(!ac||muted)return
  const t=ac.currentTime,s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),p=ac.createStereoPanner();p.pan.value=pan
  s.buffer=noise;f.type='bandpass';f.frequency.value=hz;f.Q.value=1.4
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+len)
  s.connect(f).connect(g).connect(p).connect(out);s.start(t,random()*2,len+.05)
 }
 return {
  loops(m,water,mains){if(!ac)return;if(m!==muted)out.gain.setTargetAtTime(m?0:.5,ac.currentTime,.03);muted=m;hold(rush.gain,m?0:water);hold(hum.gain,m?0:mains)},
  bell(v,pan){for(const [r,l,k] of [[1,3.2,.5],[2.4,1.9,.32],[3.86,1,.2],[5.9,.4,.12]])tone(331*r,329*r,l,v*k,pan)},
  knock(pan){tone(92,41,.24,.5,pan);burst(240,.11,.22,pan)},          // underneath the boards
  creak(pan){tone(210+90*random(),150,.3,.035,pan,'sawtooth');burst(900,.16,.05,pan)},
  drop(pan){burst(620,.2,.07,pan)},
  click(){tone(1500,300,.05,.12,0,'square');burst(2400,.05,.1)}
 }
}

// ---------------------------------------------------------------- rules

export function create(ctx){
 if(ctx.burnMode)return {update(){}}
 const {scene,player,shared}=ctx,W=TUNE.tide,K=TUNE.look,L=TUNE.line,R=TUNE.rings,P=ISLET.path,B=ISLET.viewer
 const made=build(ctx),sheet=buildSheet(ctx),rings=buildRings(ctx,sheet.time),eye=buildEye(ctx,made),sound=sounds()
 const menu=document.querySelector('dialog')
 const style=document.createElement('style'),prompt=document.createElement('div')
 style.textContent='#islet{position:fixed;pointer-events:none;bottom:calc(16% + 3.6em);width:100%;text-align:center}body.clean #islet,body:has(dialog[open]) #islet{display:none}body.islet-eye :is(aside,#aim,footer,#errands){visibility:hidden}body.islet-eye #islet{bottom:1.2vh}'+
  '#islet-eye{position:fixed;inset:0;z-index:0;opacity:0;pointer-events:none;background:#010202;display:grid;place-items:center}#islet-eye canvas{position:static;width:min(94vw,158vh);height:auto;aspect-ratio:16/9;border-radius:3.4vw;visibility:hidden;filter:contrast(1.12) brightness(1.3)}#islet-eye.on canvas{visibility:visible}'+
  '#islet-eye.on:after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(#0000 0 2px,#0004 2px 3px),radial-gradient(ellipse,#0000 48%,#000b 92%)}'
 prompt.id='islet';document.head.append(style);document.body.append(prompt)
 let words='';const put=t=>{if(t!==words)prompt.textContent=words=t}

 const tide=shared.tide={level:0,open:true,left:0,phase:'low'}
 let s=null,take=-1,clock=0,held=false,holding=0,looks=0,tea=1,teaTo=1,looked=0
 let lastT=null,dir=0,flow=0,told=false,strokeAt=0,rock=0
 let handAt=5,hand=0,still=0,creakAt=0,prevT=0,way=1
 let ringSide=1,ringAt=0,ringLeft=8,ringGap=0,wet=0

 const pan=(x,z)=>clamp(sin(atan2(x-player.x,player.z-z)+s.yaw),-.9,.9)
 const away=()=>!!ctx.inStack?.() // in the other city: this one goes on without them
 const atViewer=()=>hypot(player.x-B.x,player.z-B.z)<K.near
 // -- E, only at the viewer. Capture phase, so island.js does not also answer it.
 addEventListener('keydown',e=>{
  if(ctx.inStack?.()||e.code!=='KeyE'||!s||menu?.open||e.ctrlKey||e.altKey||e.metaKey||s.dead>0||s.top||away())return
  if(eye.on){e.stopPropagation();if(!e.repeat)shut();return}
  if(atViewer()){e.stopPropagation();if(!e.repeat)held=true}
 },true)
 addEventListener('keyup',e=>{if(e.code==='KeyE')held=false},true)
 addEventListener('blur',()=>{held=false})

 function shut(){
  if(!eye.on)return
  eye.close();held=false;holding=0;sound.click();document.body.classList.remove('islet-eye')
  if(looked>3)teaTo=teaTo<.2?1:teaTo-.27 // somebody has had some of it. When it is empty it is full
 }
 function viewer(){
  if(s.dead>0||s.top||away()){shut();held=false}
  if(eye.on){
   looked+=s.dt
   // Walking, or the thing in the sea, takes your face off the glass.
   if(s.speed>K.walk&&looked>.5||!atViewer()||shared.onStage?.()==='sea')return shut()
   eye.frame(s,tide,looks);put('E  /  Leave it');return
  }
  const near=!away()&&hypot(player.x-B.x,player.z-B.z)<9&&eye.ready(s,tide)&&atViewer()&&!(s.dead>0)
  holding=held&&near&&s.speed<K.walk?holding+s.dt:max(0,holding-s.dt*3)
  eye.shade(smooth(.1,1,holding/K.hold))
  put(near&&holding<.05?'Hold E  /  Look back':'')
  if(holding>=K.hold){
   holding=0;held=false;looks++;looked=0;sound.click();eye.open(s);document.body.classList.add('islet-eye')
   if(looks===1)ctx.record('The islet / It is a live picture. Somebody is in it.')
  }
 }

 // -- the tide
 function turnTide(){
  const before=clock,flood=W.low+W.warn
  clock+=s.dt
  // The price of looking: low water runs four times as fast, but never into the warning.
  if(eye.on&&before<W.low)clock=min(max(clock,W.low),clock+s.dt*(K.spend-1))
  if(clock>=W.cycle)clock-=W.cycle
  const c=clock,ebb=W.cycle-W.fall
  tide.phase=c<W.low?'low':c<flood?'warn':c<flood+W.rise?'rise':c<ebb?'high':'fall'
  tide.level=c<W.low?0:c<flood?.16*smooth(W.low,flood,c):c<flood+W.rise?.16+.84*smooth(flood,flood+W.rise,c):c<ebb?1:1-smooth(ebb,W.cycle,c)
  const was=tide.open;tide.open=c<flood||tide.phase==='fall'&&tide.level<W.shut
  tide.left=c<flood?flood-c:W.cycle-c
  if(tide.open!==was){told=false;dir=0}
  sheet.mesh.visible=tide.level>.02;sheet.lift.value=W.sunk+(W.lift-W.sunk)*tide.level**.6
  darken(tide.phase==='low'?0:tide.phase==='warn'?smooth(W.low,W.low+10,c):1)
  // The bell on its float. In the last seconds of low water the swell finds it.
  const F=ISLET.buoy,t=sheet.time.value,heavy=tide.phase==='warn'?1:tide.phase==='rise'?.7:tide.phase==='low'?.12:.3
  rock+=(heavy-rock)*(1-exp(-s.dt*1.5))
  made.buoy.position.set(F.x,swell(F.x,F.z,t)+.04,F.z);made.buoy.rotation.set(rock*.42*sin(t*2.6),.3*sin(t*.13),rock*.36*sin(t*2.1+1))
  if((tide.phase==='warn'||tide.phase==='rise')&&s.elapsed>strokeAt){
   strokeAt=s.elapsed+1.15+.25*random();sound.bell(.5*exp(-hypot(player.x-F.x,player.z-F.z)/38),pan(F.x,F.z))
  }
 }
 // The stones go dark before the water comes. Their colours belong to places.js' mesh, so they are always put back.
 let stones=null,dry=null
 function darken(k){
  k=round(k*8)/8;if(k===wet)return
  wet=k;stones??=scene.children.find(o=>o.name==='causeway'&&o.geometry?.attributes.color)
  if(!stones)return
  const a=stones.geometry.attributes.color,p=stones.geometry.attributes.position;dry??=a.array.slice()
  for(let i=0;i<a.count;i++){const m=p.getX(i)+stones.position.x>-71.5?1-.62*k:1;for(let j=3*i;j<3*i+3;j++)a.array[j]=dry[j]*m}
  a.needsUpdate=true
 }
 // -- MOVES THE PLAYER. While the path is awash, a current carries anyone on it along it: back to the nearer end if they have
 // only started, on to the islet if they are past half-way. It never lets go mid-way, and never moves them off the stones.
 function current(){
  const t=(-46-player.x)/P.step,d=player.z-zc(t)
  if(tide.open||s.dead>0||s.top||away()||t<=P.from||t>=P.to||abs(d)>1.6){lastT=null;dir=0;flow=0;return}
  if(!dir){
   dir=t>(P.from+P.to)/2?1:-1;lastT=t
   if(!told){told=true;ctx.say(dir>0?'It has closed behind you. Keep going.':'The water is over the stones.')}
  }
  flow=min(W.push,flow+W.push*s.dt)
  const go=lastT+dir*flow*s.dt/P.step,to=dir>0?max(t,go):min(t,go)
  player.x=xc(to);player.z=zc(to)+clamp(d,-1,1);lastT=to
 }

 // -- company
 function company(){
  const t=(-46-player.x)/P.step,on=t>P.from-1&&t<P.to+.6&&abs(player.z-zc(t))<1.8&&!(s.dead>0),moving=s.speed>.5
  if(on&&abs(t-prevT)>.004&&moving)way=t>prevT?1:-1
  prevT=t
  // The hand on the rope. Behind you by a few steps; closer if you stop; and nothing at all if you look at it.
  still=moving?0:still+s.dt
  const want=t-way*(still>2.5?L.close:L.behind)/P.step
  const dx=xc(handAt)-player.x,dz=zc(handAt)+L.side-player.z,q=hypot(dx,dz)||1,seen=(-sin(s.yaw)*dx-cos(s.yaw)*dz)/q>L.notice
  const live=on&&!seen&&want>3.6&&want<18
  hand+=((live?1:0)-hand)*(1-exp(-s.dt*(live?1.2:9)))
  if(!on)handAt=want;else if(!seen)handAt+=clamp(want-handAt,-3.4*s.dt,3.4*s.dt)
  made.touch.value.set(handAt,hand*L.amp*(moving?1:.7),s.elapsed%1000,0)
  if(hand>.5&&s.elapsed>creakAt){creakAt=s.elapsed+.7+random()*1.4;sound.creak(pan(xc(handAt),zc(handAt)+L.side))}
  // The thing underneath. Beside you, then under you, then beside you.
  if(!on||tide.level>.5||t<5.4){ringLeft=5;return}
  if(ringGap>0){if((ringGap-=s.dt)<=0){ringSide=-ringSide;ringLeft=between(R.cross)}else return}
  if((ringLeft-=s.dt)<=0){ringGap=R.pause;sound.knock(0);return}
  if((ringAt-=s.dt)<=0&&(moving||random()<s.dt*.8)){
   ringAt=R.every;const a=t+way*(.25+.3*random())
   rings.add(xc(a),zc(a)+ringSide*(R.side+.35*random()),.55+.45*random())
   if(random()<.35)sound.drop(pan(xc(a),zc(a)+ringSide*2))
  }
 }

 function reset(){
  shut();eye.shade(0);clock=between(W.start);tide.phase='low';tide.level=0;tide.open=true
  held=false;holding=looks=0;tea=teaTo=1;lastT=null;dir=0;told=false;hand=0;ringLeft=8;ringGap=0;strokeAt=creakAt=0;put('')
 }
 // tide, eye, setClock and hand are for tests; the game only calls update.
 return {tide,eye,setClock:v=>{clock=v},get hand(){return [handAt,hand,ringSide]},update(state){
  s=state
  if(s.take!==take){take=s.take;reset()}
  turnTide();current();company();viewer()
  tea+=(eye.on?0:teaTo-tea)*min(1,s.dt*4) // only ever between looks
  made.tea.position.y=.012+.07*tea;made.steam.rotation.y=atan2(player.x-ISLET.tea.x,player.z-ISLET.tea.z)
  made.steam.material.uniforms.t.value=s.elapsed%500;made.steam.material.uniforms.on.value=.35+.65*tea
  const far=max(0,hypot(player.x-clamp(player.x,-72,-52),player.z-22)-2)
  sound.loops(s.muted||s.dead>0,.3*tide.level*exp(-far/12),eye.on?.05:0)
 }}
}
