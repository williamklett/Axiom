// The thing in the sea, and the birds that know where it is.
// It wants the player's torch. It is seen as a wake, a wet edge that comes too
// far up the sand, a pale shape under the surface, and then the tentacle.
//
// The tentacle is a simulated chain (makeChain) with skin on it (buildTentacle).
// Nothing in it is keyframed: hunt() only decides where the tip wants to be and
// how hard the muscle pulls; the body follows late, overshoots and sags.
// Looks live in the build* functions, sound in sounds(), rules in create().
//
// Phases: idle > nose > probe > draw            the harmless warning
//         idle > come > stalk > (feint > rest) > rear > sweep | lash > hold
//                                                     > reach > grab
//         and then sink. Most attacks are bluffs: stalk > (feint) > sink.
//
// HOW TO GET OUT OF A GRAB: sprint inland (hold Shift, run away from the sea)
// for TUNE.grab.escape seconds in total. The coils slacken the moment you start.
// Speeds are set against the walker in footing.mjs: walk 1.88 m/s, sprint 4.85.
const TUNE={
 shore:{level:.04,open:-.3,rays:24,step:1.5,reach:42,every:.2,ease:4},
 attention:{
  band:9,                 // metres from the waterline where it notices
  gain:.0125,             // per second in the band, torch on, walking
  dark:.5,                // x this with the torch off
  seaward:2.2,facing:.35, // x this with the torch on and pointed at the sea (dot > facing)
  running:1.6,runSpeed:2.8, // x this above runSpeed m/s
  wet:.12,                // added per second while standing on the wet sheet
  fall:.018,              // lost per second outside the band
  threat:.8,threatFrom:.3},
 wake:{from:.2,far:25,near:15,speed:9,turn:2.4,ease:1.6,fade:.8,maxShore:34,
  width:13,length:26,lift:.07},
 tide:{from:.5,full:.95,reach:6,speed:1.1,lap:.35,hz:12,half:9,cols:17,rows:9,under:1.8,lift:.055},
 // The body. Two of them: the one that hunts, and one that only shows itself.
 body:{main:{length:21,count:28,base:1.25,tip:.04,taper:2.25,rings:96,sides:24,suckers:44},
  second:{length:14,count:24,base:.7,tip:.03,taper:2,rings:60,sides:16,suckers:26}},
 chain:{hz:120,most:4,iterations:7,
  root:10,tip:3.4,        // muscle, rad/s, at each end (x the drive's power)
  damping:.33,            // below 1 it overshoots
  bend:.42,bendTip:.004,  // stiffness at the root and at the tip
  gravity:9.8,tone:.7,    // tone: how much of its own weight the muscle carries
  air:.25,water:2.6,grip:.35,fastest:46},
 probe:{at:.6,band:8,nose:2.6,feel:[4,6.5],draw:2.4,again:[7,14],reach:5.5,memory:1.5,keep:2.1,flinch:.8},
 hunt:{at:1,band:6,limit:9,
  grace:60,               // seconds into a take before anything here may kill
  every:260,              // seconds spent near the water between lethal attempts; the rest are bluffs
  calm:90,                // after any attack the sea wants nothing for this long
  come:[1.7,2.5],stalk:[4.2,6.6],      // seconds; 'stalk' starts as it breaks the surface
  lead:[.6,1],follow:5.5,offshore:8,depth:3,side:4.5,
  wall:71.5,closest:2.5,  // the drowned tenements stand past this radius; rise in front of them, at least this far out
  feint:.55,bluffSlap:.6,feintBeside:[2.6,3.6],rest:[.8,1.6],    // rest: from the false slap to the true strike's release
  rear:.55,patience:2.6,hold:.95,sink:3.2,
  weights:{sweep:.35,lash:.35,grab:.3}},
 sweep:{time:1.5,arc:1.2,inland:5},
 lash:{fall:[.26,.5],width:1.05,past:1.2},
 grab:{reach:2.3,speed:4.3,catch:1.05,settle:.45,time:4,slowest:.6,fastest:3,
  escape:1.2,             // seconds of sprinting inland, in total, that frees the player
  first:{time:7,escape:.7}, // the first one is a lesson
  sprint:2.4,             // m/s of the player's own that counts as sprinting without Shift
  walk:.15,run:.42,       // how much of the player's own step still counts while held
  tight:.6,loose:1.25,longest:10,
  entry:1.15,             // radians off the seaward line where the coil begins, so the limb comes down beside the eye
  mercy:.6},              // mercy: share of 'time' that must pass before it can pull them under
 second:{from:3,beside:[9,13],offshore:6},
 surface:{size:34,cells:54,points:15,lift:.075,hump:.5},
 drops:140,
 birds:{count:8,height:27,drift:2.6,rMin:5,rMax:15,speed:7,max:13,climb:6,
  landAt:.5,leaveAt:.4,landShore:14,leaveDist:20,spacing:.95,again:8,
  mirrorEvery:[24,46],mirrorFor:[8,14],mirrorAhead:14,mirrorUp:8.5},
 sound:{master:.62,surf:.055,tide:.13,moan:.1,wings:.09,
  groan:.34,creak:.2,slither:.17,grip:.24,heart:.55,exhale:.26,hiss:.09,crack:.5,slap:.6,thump:.75,fade:.1}
}
const {sin,cos,min,max,hypot,exp,abs,atan2,PI,sqrt,floor,sign}=Math,TAU=2*PI
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const turn=(a,b)=>{const d=(b-a)%TAU;return d>PI?d-TAU:d<-PI?d+TAU:d}
const pick=([a,b])=>a+Math.random()*(b-a)
// Slow wandering in -1..1 that does not visibly repeat.
const wander=(t,k)=>(sin(t*.73+k)+.6*sin(t*1.31+k*1.7)+.35*sin(t*2.17+k*2.3))/1.95

// ---------------------------------------------------------------- looks

// Rides the same swell as the sea mesh in island.js. Keep the two in step.
const SWELL=`uniform float time,lift;varying vec2 q;varying vec3 world;
void main(){
 q=uv;vec4 w=modelMatrix*vec4(position,1.);
 w.y=lift+.155*sin(w.x*.66+time*1.82+.4*sin(w.z*.75))+.068*cos(w.z*.86+w.x*.72+time*1.19);
 world=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
}`
const WATER=`uniform float time,strength,density,moving;uniform vec3 haze;varying vec2 q;varying vec3 world;
float hash(vec2 s){vec3 a=fract(s.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 s){vec2 f=fract(s),i=floor(s);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void finish(vec3 c,float a){
 float far=distance(cameraPosition,world)*density;
 gl_FragColor=vec4(mix(c,haze,smoothstep(.16,1.57,far)),clamp(a,0.,1.));
 #include <colorspace_fragment>
}`
function waterMaterial(T,body){
 return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{time:{value:0},lift:{value:TUNE.wake.lift},strength:{value:0},moving:{value:0},
   density:{value:.014},haze:{value:new T.Color(0x647475)}},
  vertexShader:SWELL,fragmentShader:WATER+body})
}

// Local -z is the way it swims. userData.uniforms: strength 0..1, moving 0..1.
function buildWake(T){
 const {width,length}=TUNE.wake
 const geo=new T.PlaneGeometry(width,length,13,26).rotateX(-PI/2).translate(0,0,length*.5-5)
 const mat=waterMaterial(T,`
 void main(){
  float x=(q.x-.5)*${width.toFixed(1)},z=(1.-q.y)*${length.toFixed(1)}-5.;
  float n=noise(world.xz*1.7+time*.3),fine=noise(world.xz*6.-time*.6);
  // The body: long, blunt at the front, thinning to nothing.
  float wide=mix(1.5,.35,smoothstep(-2.,11.,z))*(1.+.25*sin(z*.9-time*1.1));
  float body=(1.-smoothstep(wide*.35,wide,abs(x)+.3*(n-.5)))*smoothstep(-3.6,-1.5,z)*(1.-smoothstep(6.,12.,z));
  // The V, and a smooth bulge of pushed water ahead of it.
  float back=z+3.,arm=abs(abs(x)-(.35+back*.27));
  float line=(1.-smoothstep(.06,.24+.035*back,arm))*step(0.,back)*exp(-back*.085);
  float bow=1.-smoothstep(.1,.55,abs(length(vec2(x*.8,z+1.6))-1.9));
  bow*=step(z,-1.6);
  float foam=(line*(.35+.65*fine)+bow*.45*n)*moving;
  float edge=smoothstep(0.,.06,q.x)*smoothstep(1.,.94,q.x)*smoothstep(0.,.1,q.y);
  float dark=body*.72,pale=clamp(foam*.75,0.,1.)*edge;
  float a=1.-(1.-dark)*(1.-pale);
  vec3 c=mix(vec3(.006,.013,.014),vec3(.36,.42,.41),pale/max(a,.001));
  finish(c,a*strength);
 }`)
 const m=new T.Mesh(geo,mat)
 m.frustumCulled=false;m.renderOrder=2;m.userData.uniforms=mat.uniforms
 return m
}

// A grid of cols x rows the rules drape over the sand; row 0 is under the sea,
// the last row is the leading edge. userData: position attribute to write.
function buildTide(T){
 const {cols,rows}=TUNE.tide,geo=new T.BufferGeometry(),n=cols*rows
 const pos=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)
 const up=new Float32Array(n*3),col=new Float32Array(n*4),index=[]
 for(let c=0;c<cols;c++)for(let r=0;r<rows;r++){
  const i=c*rows+r,side=smooth(1,.72,abs(c/(cols-1)*2-1)),lip=r===rows-2?1:0
  up[i*3+1]=1
  col[i*4]=lip?.62:.035;col[i*4+1]=lip?.68:.05;col[i*4+2]=lip?.66:.052
  col[i*4+3]=side*(r===0||r===rows-1?0:lip?.5:.74)
  if(c<cols-1&&r<rows-1)index.push(i,i+1,i+rows,i+1,i+rows+1,i+rows)
 }
 geo.setAttribute('position',pos);geo.setAttribute('normal',new T.BufferAttribute(up,3))
 geo.setAttribute('color',new T.BufferAttribute(col,4));geo.setIndex(index)
 const m=new T.Mesh(geo,new T.MeshPhongMaterial({vertexColors:true,transparent:true,depthWrite:false,
  side:T.DoubleSide,specular:0xb9c6c4,shininess:95,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))
 m.frustumCulled=false;m.renderOrder=1;m.visible=false
 return m
}

// ---------------------------------------------------------------- the tentacle

// A chain of points with inertia. `drive` is all the control there is.
function makeChain(ground,{length,count:n,base,tip,taper}){
 const C=TUNE.chain,h=1/C.hz,N=n+1,L=length/n,HIST=80
 const f=()=>new Float64Array(N)
 const x=f(),y=f(),z=f(),ox=f(),oy=f(),oz=f(),gx=f(),gy=f(),gz=f(),along=f(),low=f(),rad=f(),inv=f()
 const X=f(),Y=f(),Z=f() // what is drawn: between the last two steps
 const hist=new Float64Array(HIST*3),table=new Float64Array(25)
 let head=0,spare=0,clock=0,m=0,ticks=0,qx=0,qy=0,qz=0
 const drive={rx:0,ry:0,rz:0,   // root
  tx:0,ty:0,tz:0,ease:9,        // where the tip wants to be, and how fast that wish moves
  nx:0,nz:1,                    // inland
  power:1,lag:.3,               // muscle strength; seconds before the tip hears what the root heard
  lay:0,bx:1,bz:0,              // 0 slack arches up, 1 slack bows sideways along (bx,bz)
  wave:.5,rate:2,               // travelling curl along the body
  curl:0,limp:0,slick:0,sunk:false,ceil:99,deep:99,top:99, // the first `deep` points keep below `ceil`, the rest below `top`
  coil:0,cx:0,cy:0,cz:0,cr:.6,turn:1,
  rocks:[]}
 const D=drive
 for(let i=0;i<N;i++){const s=i/n;rad[i]=tip+(base-tip)*(1-s)**taper;inv[i]=i?.25+.75*s:0}
 const o=[0,0,0]
 // The shape the muscle asks for: up out of the root, over, and down to (a,b,c).
 function curve(t,a,b,c){
  const u=1-t,k0=u*u*u,k1=3*u*u*t,k2=3*u*t*t,k3=t*t*t,up=1-D.lay
  const hx=a-D.rx,hz=c-D.rz,l=hypot(hx,hz)||1,m1=m*.85,m2=m*.6,back=m*.3*up
  o[0]=k0*D.rx+k1*(D.rx+D.bx*D.lay*m1)+k2*(a+D.bx*D.lay*m2-hx/l*back)+k3*a
  o[1]=k0*D.ry+k1*(D.ry+up*(m1+1.5))+k2*(b+up*m2)+k3*b
  o[2]=k0*D.rz+k1*(D.rz+D.bz*D.lay*m1)+k2*(c+D.bz*D.lay*m2-hz/l*back)+k3*c
 }
 function measure(){
  let sum=0,a=D.rx,b=D.ry,c=D.rz;table[0]=0
  for(let i=1;i<25;i++){curve(i/24,qx,qy,qz);sum+=hypot(o[0]-a,o[1]-b,o[2]-c);table[i]=sum;a=o[0];b=o[1];c=o[2]}
  return sum
 }
 const COIL=10,ENTRY=TUNE.grab.entry
 // Choose the slack that makes the curve exactly as long as the body is.
 function fit(){
  const want=L*(n-COIL*D.coil)*.98
  let lo=0,hi=length*1.5
  for(let i=0;i<10;i++){m=(lo+hi)/2;if(measure()<want)lo=m;else hi=m}
  const total=measure()
  for(let i=0,j=1;i<N;i++){
   const d=min(total,i*L*.985);while(j<24&&table[j]<d)j++
   along[i]=(j-1+(d-table[j-1])/max(1e-6,table[j]-table[j-1]))/24
  }
 }
 function floors(){
  for(let i=0;i<N;i++){
   if(ticks%8>1&&y[i]>low[i]+4)continue // well clear of it: look less often
   let g=ground(x[i],z[i])
   for(const r of D.rocks){const k=1-((x[i]-r[0])**2+(z[i]-r[1])**2)/(r[2]*r[2]*1.5);if(k>0)g+=r[2]*.95*sqrt(k)}
   low[i]=g
  }
 }
 function step(touch){
  clock+=h
  const e=1-exp(-D.ease*h)
  qx+=(D.tx-qx)*e;qy+=(D.ty-qy)*e;qz+=(D.tz-qz)*e
  head=(head+1)%HIST;hist[head*3]=qx;hist[head*3+1]=qy;hist[head*3+2]=qz
  if(ticks++%2===0)floors()
  const sx=-D.nz,sz=D.nx,first=n-COIL,most=C.fastest*h
  for(let i=1;i<N;i++){
   const s=i/n,back=(head-min(HIST-1,floor(D.lag*s*C.hz))+HIST)%HIST*3
   curve(along[i],hist[back],hist[back+1],hist[back+2])
   const env=D.wave*s*(1.3-.5*s),a=env*sin(s*9-clock*D.rate),b=.75*env*cos(s*7.3-clock*D.rate*.83+1)
   let gx=o[0]+sx*a+D.nx*b*.5,gy=o[1]+b*(1-.7*D.lay),gz=o[2]+sz*a+D.nz*b*.5
   let w=(C.root+(C.tip-C.root)*s**.8)*D.power,zeta=C.damping
   if(D.coil>0&&i>=first){
    const j=i-first,k=D.coil,end=j===COIL?1:j===COIL-1?.5:0
    const an=atan2(-D.nz,-D.nx)+D.turn*(j*L/D.cr-ENTRY+.12*sin(clock*1.6+j)),r=D.cr+rad[i]+.22*end
    const px=D.cx+cos(an)*r,pz=D.cz+sin(an)*r,py=D.cy+.42+j*.085+end*(.28+.1*sin(clock*2.3))
    gx+=(px-gx)*k;gy+=(py-gy)*k;gz+=(pz-gz)*k;w+=(17-w)*k;zeta+=(.6-zeta)*k
   }
   {const c=i<D.deep?D.ceil:D.top;if(gy>c)gy=c}
   const wet=y[i]<0,drag=1-min(.6,(2*zeta*w+(wet?C.water:C.air))*h),k=w*w*h*h*(1-.92*D.limp)
   const g=wet?.04:1-C.tone*(1-D.limp)
   let vx=(x[i]-ox[i])*drag,vy=(y[i]-oy[i])*drag,vz=(z[i]-oz[i])*drag
   const v=hypot(vx,vy,vz);if(v>most){const c=most/v;vx*=c;vy*=c;vz*=c}
   ox[i]=x[i];oy[i]=y[i];oz[i]=z[i]
   {const c=i<D.deep?D.ceil:D.top;if(y[i]>c)vy-=min(.02,(y[i]-c)*.03)}
   x[i]+=vx+(gx-x[i])*k;y[i]+=vy+(gy-y[i])*k-C.gravity*g*h*h;z[i]+=vz+(gz-z[i])*k
  }
  ox[0]=x[0];oy[0]=y[0];oz[0]=z[0];x[0]=D.rx;y[0]=D.ry;z[0]=D.rz
  // The tip's own muscle: each joint turned a little further than the last.
  if(D.curl&&D.coil<.5)for(let i=n-9;i<n;i++){
   const th=D.curl*(.12+.055*(i-n+9)),c=cos(th),q=sin(th)
   let dx=x[i]-x[i-1],dy=y[i]-y[i-1],dz=z[i]-z[i-1];const l=hypot(dx,dy,dz)||1;dx/=l;dy/=l;dz/=l
   const d=dx*sx+dz*sz // turn (dx,dy,dz) about the sideways axis
   const ax=dx*c-sz*dy*q+sx*d*(1-c),ay=dy*c+(sz*dx-sx*dz)*q,az=dz*c+sx*dy*q+sz*d*(1-c),k=.05*(1-D.limp)
   x[i+1]+=(x[i]+ax*L-x[i+1])*k;y[i+1]+=(y[i]+ay*L-y[i+1])*k;z[i+1]+=(z[i]+az*L-z[i+1])*k
  }
  for(let r=0;r<C.iterations;r++){
   const back=r&1
   for(let q=0;q<n;q++){
    const i=back?n-1-q:q,j=i+1,dx=x[j]-x[i],dy=y[j]-y[i],dz=z[j]-z[i],d=hypot(dx,dy,dz)||1e-6
    const c=(d-L)/d/(inv[i]+inv[j]),a=c*inv[i],b=c*inv[j]
    x[i]+=dx*a;y[i]+=dy*a;z[i]+=dz*a;x[j]-=dx*b;y[j]-=dy*b;z[j]-=dz*b
   }
   if(r<3)for(let i=1;i<n;i++){
    const s=i/n,k=(C.bendTip+(C.bend-C.bendTip)*(1-s)**2)*(1-.6*D.limp)
    x[i]+=((x[i-1]+x[i+1])/2-x[i])*k;y[i]+=((y[i-1]+y[i+1])/2-y[i])*k;z[i]+=((z[i-1]+z[i+1])/2-z[i])*k
   }
  }
  // The sea bed does not stop the root, nor any of it once it is leaving.
  const hold=C.grip*(1-D.slick)
  for(let i=5;i<N;i++){
   if(low[i]<0?i<11||D.sunk:i<D.deep&&D.ceil<9)continue // under water it goes through rock, unseen
   const g=low[i]+rad[i]*.8-max(0,14-i)*.3
   if(y[i]<g){y[i]=g;if(oy[i]<g)oy[i]=g;ox[i]+=(x[i]-ox[i])*hold;oz[i]+=(z[i]-oz[i])*hold}
  }
  touch?.()
 }
 const chain={drive,x,y,z,X,Y,Z,rad,n,L,length,low,
  time:()=>clock,
  // Lay it out in the water, straight, from the root towards (tx,ty,tz).
  reset(){
   const dx=D.tx-D.rx,dz=D.tz-D.rz,l=hypot(dx,dz)||1
   qx=D.tx;qy=D.ty;qz=D.tz;spare=0
   for(let i=0;i<HIST;i++){hist[i*3]=qx;hist[i*3+1]=qy;hist[i*3+2]=qz}
   for(let i=0;i<N;i++){
    X[i]=ox[i]=x[i]=D.rx+dx/l*i*L+.3*sin(i)*dz/l;Y[i]=oy[i]=y[i]=D.ry;Z[i]=oz[i]=z[i]=D.rz+dz/l*i*L-.3*sin(i)*dx/l
   }
  },
  // Returns the simulated time, which falls behind the clock below 30 fps.
  advance(dt,touch){
   const t=min(dt,C.most*h);spare+=t
   fit()
   let k=0
   while(spare>=h&&k<C.most+1){step(touch);spare-=h;k++}
   if(!(abs(x[n])+abs(y[n])+abs(z[n])<1e5))chain.reset()
   const a=spare/h
   for(let i=0;i<N;i++){X[i]=ox[i]+(x[i]-ox[i])*a;Y[i]=oy[i]+(y[i]-oy[i])*a;Z[i]=oz[i]+(z[i]-oz[i])*a}
   return t
  }}
 return chain
}

// Tileable mottling, shared by colour and bump.
let skinMap
function skin(T){
 if(skinMap)return skinMap
 const n=128,d=new Uint8Array(n*n*4)
 let seed=9176
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const grid=k=>{const g=Float32Array.from({length:k*k},rnd);return(u,v)=>{
  const a=u*k,b=v*k,i=floor(a),j=floor(b),p=smooth(0,1,a-i),q=smooth(0,1,b-j),at=(x,y)=>g[(y%k)*k+x%k]
  return (at(i,j)*(1-p)+at(i+1,j)*p)*(1-q)+(at(i,j+1)*(1-p)+at(i+1,j+1)*p)*q}}
 const a=grid(5),b=grid(11),c=grid(27),e=grid(64)
 for(let i=0;i<n*n;i++){
  const u=i%n/n,v=floor(i/n)/n,vein=1-abs(2*b(u,v)-1)
  const blot=smooth(.42,.6,a(u,v)*.6+c(u,v)*.4)
  const spot=smooth(.62,.7,b(u,v)*.55+c(u,v)*.45),fold=max(0,sin(v*TAU*7+2.5*a(u,v)))**5
  const g=112+72*blot+34*c(u,v)+26*e(u,v)-46*vein**6-62*spot-30*fold
  d[i*4]=min(255,g+8);d[i*4+1]=min(255,g-5*blot);d[i*4+2]=min(255,g);d[i*4+3]=255
 }
 const m=skinMap=new T.DataTexture(d,n,n)
 m.wrapS=m.wrapT=T.RepeatWrapping;m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipmapLinearFilter
 m.generateMipmaps=true;m.anisotropy=4;m.needsUpdate=true
 return m
}
// Wet flesh: a film of water that slides toward the root, and an edge that takes the sky.
function flesh(T,opts,uniforms,film){
 const mat=new T.MeshPhongMaterial({vertexColors:true,...opts})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms)
  s.fragmentShader=`uniform float slide,wet;
   float h2(vec2 s){vec3 a=fract(s.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
   float n2(vec2 s){vec2 f=fract(s),i=floor(s);f=f*f*(3.-2.*f);
    return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
  `+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   ${film?`vec2 run=vec2(vMapUv.x*9.,vMapUv.y*2.2+slide);
   float f0=n2(run),f1=n2(run+vec2(.35,0.)),f2=n2(run+vec2(0.,.3));
   normal=normalize(normal+wet*vec3((f0-f1)*.95,(f0-f2)*.6,0.));`:''}`)
   .replace('#include <opaque_fragment>',`
   float rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.8);
   outgoingLight+=rim*vec3(.085,.125,.13)*(.45+.55*wet)+diffuseColor.rgb*vec3(.045,.042,.036);
   // Held against the lamp it must not burn out to white.
   outgoingLight/=1.+1.7*max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
   outgoingLight=clamp(outgoingLight,vec3(0.),vec3(.40,.41,.39));
   #include <opaque_fragment>`)
 }
 mat.customProgramCacheKey=()=>'sea-flesh'+film
 return mat
}

function buildTentacle(T,chain,{rings:R,sides:K,suckers:M}){
 const group=new T.Group(),{n,rad,X,Y,Z}=chain,uniforms={slide:{value:0},wet:{value:1}}
 const map=skin(T).clone();map.repeat.set(3,20);map.needsUpdate=true
 const count=(R+1)*(K+1),geo=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const nor=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const uv=new Float32Array(count*2),col=new Float32Array(count*3),index=[]
 const top=new T.Color(0x23262a),mid=new T.Color(0x5d5450),under=new T.Color(0xf0e4d6),c=new T.Color()
 for(let j=0;j<=R;j++)for(let k=0;k<=K;k++){
  const i=j*(K+1)+k,a=k/K*TAU,face=cos(a)+.14*sin(j*1.3+k*TAU/K)
  uv[i*2]=k/K;uv[i*2+1]=j/R
  c.copy(top).lerp(mid,smooth(-.6,.2,face)).lerp(under,smooth(.18,.62,face))
  col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b
  if(j<R&&k<K){const q=i+K+1;index.push(i,i+1,q,i+1,q+1,q)}
 }
 geo.setAttribute('position',pos);geo.setAttribute('normal',nor)
 geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setAttribute('color',new T.BufferAttribute(col,3));geo.setIndex(index)
 const tube=new T.Mesh(geo,flesh(T,{map,bumpMap:map,bumpScale:.34,specular:0x776a72,shininess:88},uniforms,true))
 tube.frustumCulled=false;group.add(tube)

 // One sucker: a raised pale rim round a dark cup, opening along +y.
 const cup=new T.LatheGeometry([[.8,-.5],[1.04,.1],[.86,.32],[.58,.16],[.3,.04],[0,-.04]].map(p=>new T.Vector2(...p)),11)
 const cp=cup.attributes.position,cc=new Float32Array(cp.count*3),rim=new T.Color(0xe9dfc6),hole=new T.Color(0x251719)
 for(let i=0;i<cp.count;i++){
  c.copy(hole).lerp(rim,smooth(.35,.8,hypot(cp.getX(i),cp.getZ(i))))
  cc[i*3]=c.r;cc[i*3+1]=c.g;cc[i*3+2]=c.b
 }
 cup.setAttribute('color',new T.BufferAttribute(cc,3))
 const suckers=new T.InstancedMesh(cup,flesh(T,{specular:0xd4dad6,shininess:110},uniforms,false),M)
 suckers.instanceMatrix.setUsage(T.DynamicDrawUsage);suckers.frustumCulled=false;group.add(suckers)

 const P=pos.array,Q=nor.array,A=suckers.instanceMatrix.array
 const ca=Float64Array.from({length:K+1},(_,k)=>cos(k/K*TAU)),sa=Float64Array.from({length:K+1},(_,k)=>sin(k/K*TAU))
 // Per ring: centre, tangent, toward the suckers, sideways, radius.
 const F=new Float64Array((R+1)*13)
 function spline(a,i,t){
  const p1=a[i],p2=a[i+1],p0=i?a[i-1]:2*p1-p2,p3=i<n-1?a[i+2]:2*p2-p1
  return .5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t*t*t)
 }
 // swell: 0..1 how hard the muscle is working; it shows as bands moving down the body.
 group.userData.draw=(time,dt,swell,wet)=>{
  uniforms.slide.value=(uniforms.slide.value+dt*(.5+1.6*wet))%1000;uniforms.wet.value=.35+.65*wet
  for(let j=0;j<=R;j++){
   const f=j/R*n,i=min(n-1,floor(f)),t=f-i,o=j*13,s=j/R
   F[o]=spline(X,i,t);F[o+1]=spline(Y,i,t);F[o+2]=spline(Z,i,t)
   F[o+12]=(rad[i]+(rad[i+1]-rad[i])*t)*(1+(.035+.05*swell)*sin(s*34-time*3.1)*(1-s*.6))*(j===R?.04:j===R-1?.72:1)
  }
  // Carry one frame along the body so it never flips, then twist it slowly.
  // Suckers face inland where it stands up, and down where it lies.
  let ux=chain.drive.nx,uy=-.7,uz=chain.drive.nz
  for(let j=0;j<=R;j++){
   const o=j*13,a=max(0,j-1)*13,b=min(R,j+1)*13,s=j/R
   let tx=F[b]-F[a],ty=F[b+1]-F[a+1],tz=F[b+2]-F[a+2],l=hypot(tx,ty,tz)||1;tx/=l;ty/=l;tz/=l
   const d=ux*tx+uy*ty+uz*tz;ux-=d*tx;uy-=d*ty;uz-=d*tz
   l=hypot(ux,uy,uz)
   if(l<1e-4){ux=ty;uy=-tx;uz=0;l=hypot(ux,uy)||1}
   ux/=l;uy/=l;uz/=l
   const sx=ty*uz-tz*uy,sy=tz*ux-tx*uz,sz=tx*uy-ty*ux
   const w=s*(.75*sin(time*.41+s*2.6)+.35*sin(time*.9-s*5)),cw=cos(w),sw=sin(w)
   F[o+3]=tx;F[o+4]=ty;F[o+5]=tz
   F[o+6]=ux*cw+sx*sw;F[o+7]=uy*cw+sy*sw;F[o+8]=uz*cw+sz*sw
   F[o+9]=sx*cw-ux*sw;F[o+10]=sy*cw-uy*sw;F[o+11]=sz*cw-uz*sw
  }
  for(let j=0,i=0;j<=R;j++){
   const o=j*13,r=F[o+12],a=F[o+6],b=F[o+7],c=F[o+8],d=F[o+9],e=F[o+10],g=F[o+11]
   for(let k=0;k<=K;k++,i+=3){
    const p=ca[k],q=sa[k],x=a*p+d*q,y=b*p+e*q,z=c*p+g*q
    // Flattened under the suckers, knuckled along the back.
    const w=r*(p>.3?1-.16*(p-.3):1+.17*max(0,-p)**3*abs(sin(j*1.07)))
    Q[i]=x;Q[i+1]=y;Q[i+2]=z
    P[i]=F[o]+w*x;P[i+1]=F[o+1]+w*y;P[i+2]=F[o+2]+w*z
   }
  }
  for(let k=0;k<M;k++){
   // Two staggered rows, crowding and shrinking toward the tip. Each breathes on its own.
   const s=.12+.865*(1-(1-(k+.5)/M)**1.3),j=min(R-1,floor(s*R)),t=s*R-j,o=j*13,q=k*16
   const an=(k%2?1:-1)*.52,p=cos(an),v=sin(an),r=F[o+12]+(F[o+25]-F[o+12])*t
   const z=r*.31*(1+.13*sin(time*1.9+k*2.4)),d=r*.9
   const x=F[o+6]*p+F[o+9]*v,y=F[o+7]*p+F[o+10]*v,w=F[o+8]*p+F[o+11]*v,tx=F[o+3],ty=F[o+4],tz=F[o+5]
   A[q]=(y*tz-w*ty)*z;A[q+1]=(w*tx-x*tz)*z;A[q+2]=(x*ty-y*tx)*z
   A[q+4]=x*z;A[q+5]=y*z;A[q+6]=w*z;A[q+8]=tx*z;A[q+9]=ty*z;A[q+10]=tz*z
   A[q+12]=F[o]+(F[o+13]-F[o])*t+x*d;A[q+13]=F[o+1]+(F[o+14]-F[o+1])*t+y*d;A[q+14]=F[o+2]+(F[o+15]-F[o+2])*t+w*d;A[q+15]=1
  }
  pos.needsUpdate=nor.needsUpdate=suckers.instanceMatrix.needsUpdate=true
 }
 return group
}

// Everything seen on and through the surface: one patch of water that knows where
// the body is. The sea itself is opaque, so what is under it is painted on top.
// uniforms: pts (x,y,z,radius) along the body, bulk (x,z,angle,strength) of the
// thing it belongs to, burst (x,z,strength) where it is about to come up.
function buildSurface(T){
 const {size,cells,points,lift,hump}=TUNE.surface
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
  uniforms:{time:{value:0},lift:{value:lift},strength:{value:0},density:{value:.014},haze:{value:new T.Color(0x647475)},
   pts:{value:Array.from({length:points},()=>new T.Vector4(0,-50,0,.1))},bulk:{value:new T.Vector4()},burst:{value:new T.Vector3()}},
  vertexShader:`uniform float time,lift,strength;uniform vec4 pts[${points}];varying vec3 world;varying vec2 local;varying float rise;
  void main(){
   vec4 w=modelMatrix*vec4(position,1.);rise=0.;local=position.xz;
   for(int i=0;i<${points-1};i++){
    vec2 a=pts[i].xz,b=pts[i+1].xz-a,q=w.xz-a;float t=clamp(dot(q,b)/max(dot(b,b),1e-4),0.,1.);
    float y=mix(pts[i].y,pts[i+1].y,t),r=mix(pts[i].w,pts[i+1].w,t),d=length(q-b*t);
    rise=max(rise,exp(-d*d/(.35+2.2*r*r+.3))*smoothstep(-2.4,-.35,y)*(1.-smoothstep(.1,.9,y))*(.35+.65*smoothstep(.05,.5,r)));
   }
   rise*=strength;
   w.y=lift+.155*sin(w.x*.66+time*1.82+.4*sin(w.z*.75))+.068*cos(w.z*.86+w.x*.72+time*1.19)+${hump.toFixed(2)}*rise;
   world=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
  }`,
  fragmentShader:`uniform float time,strength,density;uniform vec3 haze,burst;uniform vec4 pts[${points}],bulk;varying vec3 world;varying vec2 local;varying float rise;
  float hash(vec2 s){vec3 a=fract(s.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  float noise(vec2 s){vec2 f=fract(s),i=floor(s);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
  void over(inout vec4 c,vec3 k,float a){a=clamp(a,0.,1.);float o=a+c.a*(1.-a);c=vec4((k*a+c.rgb*c.a*(1.-a))/max(o,1e-4),o);}
  void main(){
   vec2 u=world.xz;
   float n=noise(u*1.6+time*.35),fine=noise(u*7.-time*1.1),mid=noise(u*3.1+vec2(time*.8,-time*.5));
   // What lies below is bent by the water above it.
   vec2 bent=u+.2*vec2(sin(u.y*2.3+time*2.1+n*3.),sin(u.x*2.+time*1.7))+.35*(vec2(n,mid)-.5);
   float pale=0.,core=0.,collar=0.,halo=0.;
   for(int i=0;i<${points-1};i++){
    vec2 a=pts[i].xz,b=pts[i+1].xz-a;float l=max(dot(b,b),1e-4);
    vec2 q=bent-a;float t=clamp(dot(q,b)/l,0.,1.),y=mix(pts[i].y,pts[i+1].y,t),r=mix(pts[i].w,pts[i+1].w,t),d=length(q-b*t),deep=max(0.,-y);
    float seen=(1.-smoothstep(.0,.5,y-r))*exp(-deep*.3);
    pale=max(pale,seen*(1.-smoothstep(r*.3,r*1.6+.6+.3*deep,d)));
    core=max(core,seen*(1.-smoothstep(r*.25,r*1.3+.38,d)));
    halo=max(halo,seen*(1.-smoothstep(r,r*1.7+1.5,d)));
    q=u-a;t=clamp(dot(q,b)/l,0.,1.);y=mix(pts[i].y,pts[i+1].y,t);r=mix(pts[i].w,pts[i+1].w,t);d=length(q-b*t);
    // Only where it stands up out of the water, not where it lies along it.
    float steep=abs(pts[i+1].y-pts[i].y);steep/=sqrt(l+steep*steep);
    collar=max(collar,smoothstep(.12,.6,steep)*(1.-smoothstep(r*.4,r*1.2+.75,abs(y-.1)))*(1.-smoothstep(.12,.5+.5*n,abs(d-r*1.05-.12)))*smoothstep(.0,.12,r));
   }
   vec4 c=vec4(0.);
   // The rest of it: only ever a darkness, slowly turning over.
   vec2 g=u-bulk.xy;float ca=cos(bulk.z),sa=sin(bulk.z);
   g=vec2(g.x*ca+g.y*sa,g.y*ca-g.x*sa)/vec2(11.,5.6);
   over(c,vec3(.004,.010,.012),bulk.w*.8*(1.-smoothstep(.45,1.,length(g)+.22*(n-.5))));
   // Water piled up over it, shaded like the sea around it.
   vec3 nrm=cross(dFdy(world),dFdx(world));nrm/=max(length(nrm),1e-9);if(nrm.y<0.)nrm=-nrm;
   nrm=normalize(nrm+.3*vec3(mid-.5,0.,fine-.5));
   vec3 v=normalize(cameraPosition-world);float fres=.05+.8*pow(clamp(1.-dot(v,nrm),0.,1.),4.);
   over(c,mix(vec3(.012,.036,.038),haze*.9,fres),smoothstep(.04,.4,rise)*.8);
   // Dark round it, so that it is not mistaken for foam.
   over(c,vec3(.006,.02,.022),strength*halo*.72);
   over(c,mix(vec3(.09,.19,.16),vec3(.38,.45,.32),core),strength*pale*(.78+.3*core)*(.85+.15*sin(time*1.3+u.x*.6))*(1.-.2*fres));
   // Broken water: a collar where it stands through, a boil where it will.
   float foam=collar*(.35+.65*fine)*1.15;
   float br=length(u-burst.xy),ring=abs(br-(1.15+.3*sin(time*1.7)+.5*(n-.5)));
   foam+=burst.z*((1.-smoothstep(.0,.55,ring))*(.3+.7*fine)+.75*(1.-smoothstep(.2,1.2,br))*smoothstep(.45,.8,noise(u*5.+time*vec2(1.7,-2.3))));
   foam+=smoothstep(.45,.95,rise)*smoothstep(.7,.9,fine*.6+mid*.4)*.3;
   over(c,vec3(.42,.48,.46),foam*strength);
   float edge=1.-smoothstep(${(size*.4).toFixed(1)},${(size*.495).toFixed(1)},length(local));
   gl_FragColor=vec4(mix(c.rgb,haze,smoothstep(.16,1.57,distance(cameraPosition,world)*density)),c.a*edge);
   #include <colorspace_fragment>
  }`})
 const mesh=new T.Mesh(new T.PlaneGeometry(size,size,cells,cells).rotateX(-PI/2),mat)
 mesh.frustumCulled=false;mesh.renderOrder=2;mesh.visible=false
 return mesh
}

// The wet dark it leaves on the sand under itself, so that it has weight.
function buildShade(T,chain,ground){
 const N=chain.n+1,geo=new T.BufferGeometry(),index=[]
 const pos=new T.BufferAttribute(new Float32Array(N*9),3).setUsage(T.DynamicDrawUsage)
 const col=new T.BufferAttribute(new Float32Array(N*12),4).setUsage(T.DynamicDrawUsage)
 for(let i=0;i<N-1;i++)for(let k=0;k<2;k++){const a=i*3+k;index.push(a,a+1,a+3,a+1,a+4,a+3)}
 geo.setAttribute('position',pos);geo.setAttribute('color',col);geo.setIndex(index)
 const m=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
  polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}))
 m.frustumCulled=false;m.renderOrder=1
 m.userData.draw=()=>{
  const {X,Y,Z,rad,n,low}=chain
  for(let i=0;i<=n;i++){
   const a=max(0,i-1),b=min(n,i+1);let dx=X[b]-X[a],dz=Z[b]-Z[a];const l=hypot(dx,dz)
   if(l>.05){dx/=l;dz/=l}else{dx=1;dz=0}
   const high=Y[i]>low[i]+4,g=high?low[i]:ground(X[i],Z[i]),up=max(0,Y[i]-g),w=rad[i]*1.5+.16+.14*up
   for(let k=0;k<3;k++){
    const x=X[i]-dz*w*(k-1),z=Z[i]+dx*w*(k-1)
    pos.setXYZ(i*3+k,x,(k===1||high?g:ground(x,z))+.045,z)
    col.setXYZW(i*3+k,.01,.012,.013,k===1&&i<n?.72*exp(-up*.75)*smooth(-.1,.15,g):0)
   }
  }
  pos.needsUpdate=col.needsUpdate=true
 }
 return m
}

// Water flung off it. One pool, drawn as streaks and beads.
function buildDrops(T){
 const n=TUNE.drops,seg=new T.BufferAttribute(new Float32Array(n*6),3).setUsage(T.DynamicDrawUsage)
 const dot=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)
 const p=new Float32Array(n*3),v=new Float32Array(n*3),life=new Float32Array(n),a=new T.BufferGeometry(),b=new T.BufferGeometry()
 a.setAttribute('position',seg);b.setAttribute('position',dot);seg.array.fill(-90);dot.array.fill(-90)
 const round=new Uint8Array(16*16*4).fill(255)
 for(let i=0;i<256;i++)round[i*4+3]=255*smooth(7.5,3,hypot(i%16-7.5,floor(i/16)-7.5))
 const bead=new T.DataTexture(round,16,16);bead.magFilter=T.LinearFilter;bead.needsUpdate=true
 const lines=new T.LineSegments(a,new T.LineBasicMaterial({color:0xaebcba,transparent:true,opacity:.42,depthWrite:false}))
 const beads=new T.Points(b,new T.PointsMaterial({color:0xb9c6c3,size:.05,map:bead,transparent:true,opacity:.5,depthWrite:false}))
 lines.frustumCulled=beads.frustumCulled=false
 const group=new T.Group();group.add(lines,beads);group.visible=false
 let next=0,live=0
 group.userData={
  add(x,y,z,vx,vy,vz){const i=next*3;next=(next+1)%n;life[i/3]=1.6;p[i]=x;p[i+1]=y;p[i+2]=z;v[i]=vx;v[i+1]=vy;v[i+2]=vz;live=1.7},
  update(dt,ground){
   group.visible=live>0;if(live<=0)return
   live-=dt
   for(let k=0,i=0;k<n;k++,i+=3){
    if(life[k]<=0)continue
    life[k]-=dt;v[i+1]-=9.8*dt;p[i]+=v[i]*dt;p[i+1]+=v[i+1]*dt;p[i+2]+=v[i+2]*dt
    if(life[k]<=0||p[i+1]<max(-.1,ground(p[i],p[i+2]))){life[k]=0;p[i+1]=-90;v[i]=v[i+1]=v[i+2]=0}
    for(let q=0;q<3;q++){dot.array[i+q]=seg.array[i*2+q]=p[i+q];seg.array[i*2+3+q]=p[i+q]-v[i+q]*.028}
   }
   seg.needsUpdate=dot.needsUpdate=true
  }}
 return group
}

// Local -z is forward. userData.left/right are the wings, hinged at the body.
let birdParts
function buildBird(T){
 if(!birdParts){
  const wing=s=>{
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute([0,0,-.17, 0,0,.15, s*.45,.03,-.2,  s*.45,.03,-.2, 0,0,.15, s*.95,-.02,.14],3))
   g.computeVertexNormals();return g
  }
  birdParts={
   body:new T.OctahedronGeometry(1,1).scale(.095,.09,.33),
   left:wing(-1),right:wing(1),
   mat:new T.MeshLambertMaterial({color:0x17191b,side:T.DoubleSide,flatShading:true})}
 }
 const {body,left,right,mat}=birdParts,b=new T.Group()
 b.rotation.order='YXZ'
 b.add(new T.Mesh(body,mat))
 const l=new T.Mesh(left,mat),r=new T.Mesh(right,mat)
 b.add(l,r);b.userData={left:l,right:r}
 return b
}

// ---------------------------------------------------------------- sound

// Steady voices are set every frame from `mix`; anything not asked for falls
// away within .4 s. Single blows go through a bus that cut() closes on every
// change of state, so nothing outlives what made it.
function sounds(){
 const G=TUNE.sound,AC=globalThis.AudioContext||globalThis.webkitAudioContext
 const mix={near:0,tide:0,attention:0,flap:0,side:0,body:0,
  groan:0,tense:0,creak:0,slither:0,grip:0,heart:0,exhale:0}
 let ac,master,white,bus,V,last=0,beat=0
 const gain=(v,to)=>{const g=ac.createGain();g.gain.value=v;g.connect(to);return g}
 const filter=(type,f,q,to)=>{const b=ac.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;b.connect(to);return b}
 const osc=(type,f,to)=>{const o=ac.createOscillator();o.type=type;o.frequency.value=f;o.connect(to);o.start();return o}
 const panner=()=>{const p=ac.createStereoPanner?.();if(p)p.connect(master);return p}
 function start(){
  if(ac||!AC)return
  ac=new AC()
  const press=ac.createDynamicsCompressor()
  press.threshold.value=-20;press.ratio.value=5;press.attack.value=.004;press.release.value=.22;press.connect(ac.destination)
  master=gain(0,press)
  const buf=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate),d=buf.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  white=buf
  const noise=ac.createBufferSource();noise.buffer=buf;noise.loop=true;noise.start()
  V={shorePan:panner(),bodyPan:panner()}
  const shore=V.shorePan||master,body=V.bodyPan||master
  // The sea, and something in it that is not the sea.
  V.surf=gain(0,shore);V.surfTone=filter('lowpass',420,.7,V.surf);noise.connect(V.surfTone)
  V.wings=gain(0,master);noise.connect(filter('bandpass',520,.8,V.wings))
  V.moan=gain(0,master);const low=filter('lowpass',170,.7,V.moan)
  osc('sawtooth',41,low);osc('sawtooth',43.1,low);osc('triangle',81,gain(.5,low))
  // Groan: two rough voices through a wet throat. Tension raises them and opens it.
  V.groan=gain(0,body);V.throat=[[210,5,1],[430,7,.6],[900,9,.22]].map(([f,q,g])=>filter('bandpass',f,q,gain(g,V.groan)))
  const chest=filter('lowpass',130,.8,gain(1.1,V.groan)),shape=ac.createWaveShaper()
  shape.curve=Float32Array.from({length:257},(_,i)=>Math.tanh((i/128-1)*2.6));shape.connect(chest);for(const t of V.throat)shape.connect(t)
  V.voices=[osc('sawtooth',36,gain(.5,shape)),osc('sawtooth',37.7,gain(.5,shape)),osc('triangle',18,gain(.5,shape))]
  // Gargle: noise shaking the pitch.
  V.gargle=gain(0,V.voices[0].detune);V.gargle.connect(V.voices[1].detune);noise.connect(filter('lowpass',14,1,V.gargle))
  // Creak: slow pulses ringing in something tight. Stick, slip, stick.
  V.creak=gain(0,body);V.ticks=osc('sawtooth',17,gain(0,ac.destination))
  for(const [f,q,g] of [[640,14,1],[1130,18,.7],[1870,20,.35]]){const r=filter('bandpass',f,q,gain(g*3,V.creak));V.ticks.connect(r)}
  V.tickJitter=gain(0,V.ticks.frequency);noise.connect(filter('lowpass',7,1,V.tickJitter))
  // The same, close and low, against your own ribs.
  V.grip=gain(0,master);V.squeeze=osc('sawtooth',23,filter('bandpass',310,11,gain(3,V.grip)));V.squeeze.connect(filter('bandpass',545,13,gain(1.6,V.grip)))
  V.gripJitter=gain(9,V.squeeze.frequency);noise.connect(filter('lowpass',5,1,V.gripJitter))
  // Slither: grains of wet sand.
  V.slither=gain(0,body);V.grain=gain(.4,V.slither);V.sand=filter('bandpass',1700,.9,V.grain);noise.connect(V.sand)
  const rough=gain(5,V.grain.gain);noise.connect(filter('lowpass',19,1,rough))
  // The long breath out as it goes under, and the foam closing.
  V.exhale=gain(0,body);V.breath=filter('lowpass',900,1.2,V.exhale);noise.connect(V.breath)
  V.hiss=gain(0,body);noise.connect(filter('highpass',4200,.5,V.hiss))
  bus=gain(1,body)
  // The pause menu stops the frame loop, so nothing else would silence this.
  setInterval(()=>{if(ac.state==='running'&&performance.now()-last>300)ac.suspend()},150)
 }
 if(globalThis.addEventListener&&AC){
  const once=()=>{start();removeEventListener('keydown',once);removeEventListener('pointerdown',once)}
  addEventListener('keydown',once);addEventListener('pointerdown',once)
 }
 const ease=(p,v,t)=>p.setTargetAtTime(v,ac.currentTime,t)
 // A burst of noise or a tone with a sharp front and an exponential tail.
 function burst(level,time,type,from,to,q,out=bus,delay=0){
  const t=ac.currentTime+delay,g=gain(0,out)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.004);g.gain.exponentialRampToValueAtTime(.0008,t+time)
  let src
  if(type==='tone'){src=ac.createOscillator();src.connect(g);src.frequency.setValueAtTime(from,t);src.frequency.exponentialRampToValueAtTime(to,t+time*.7)}
  else{const f=filter(type,from,q,g);f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(to,t+time*.8)
   src=ac.createBufferSource();src.buffer=white;src.connect(f)}
  src.start(t,type==='tone'?undefined:Math.random()*2);src.stop(t+time+.02)
 }
 const ready=()=>ac&&ac.state==='running'&&master
 return {mix,
  get context(){return ac},
  update(quiet,t,dt){
   if(!ac)return
   last=performance.now()
   if(ac.state==='suspended')ac.resume()
   ease(master.gain,quiet?0:G.master,quiet?.02:.1)
   if(quiet)return
   const M=mix,F=G.fade,wave=.55+.3*sin(t*.71)+.15*sin(t*1.13+1),x=M.tense
   ease(V.surf.gain,M.near*(G.surf+G.tide*M.tide)*wave,.25)
   ease(V.surfTone.frequency,380+260*wave+900*M.tide,.3)
   if(V.shorePan)ease(V.shorePan.pan,clamp(M.side*.7,-1,1),.2)
   if(V.bodyPan)ease(V.bodyPan.pan,clamp(M.body*.85,-1,1),.06)
   ease(V.moan.gain,M.groan>0?0:G.moan*smooth(.2,.9,M.attention)*max(0,sin(t*.37)*.6+.4*sin(t*.23+2)+.25),F)
   ease(V.wings.gain,G.wings*M.flap,.025)
   ease(V.groan.gain,G.groan*M.groan*(.7+.3*sin(t*1.9+sin(t*.7)*2)),F)
   const f=34*2**(1.25*x)*(1+.05*sin(t*2.3))
   ease(V.voices[0].frequency,f,.08);ease(V.voices[1].frequency,f*1.047,.08);ease(V.voices[2].frequency,f*.5,.08)
   ease(V.gargle.gain,900*(1-.4*x),.1)
   V.throat.forEach((b,i)=>ease(b.frequency,[190,410,860][i]*(1+.55*x+.16*sin(t*1.3+i*1.9)),.1))
   ease(V.creak.gain,G.creak*M.creak,F);ease(V.ticks.frequency,11+34*x,.08);ease(V.tickJitter.gain,60+160*x,.1)
   ease(V.slither.gain,G.slither*M.slither,F);ease(V.sand.frequency,1300+900*M.slither+300*sin(t*3.1),.08)
   ease(V.grip.gain,G.grip*M.grip*(.6+.4*sin(t*2.7)),F);ease(V.squeeze.frequency,15+20*M.grip+5*sin(t*1.1),.1)
   ease(V.exhale.gain,G.exhale*M.exhale,F);ease(V.breath.frequency,220+900*M.exhale,.15);ease(V.hiss.gain,G.hiss*M.exhale,F)
   if(M.heart>0&&(beat-=dt)<=0){
    beat=.78-.34*M.heart
    burst(G.heart*M.heart,.17,'tone',62,34,0);burst(G.heart*.7*M.heart,.15,'tone',52,30,0,bus,.17)
   }else if(!M.heart)beat=0
  },
  // Close the bus on whatever was still ringing.
  cut(){
   if(!ac)return
   const old=bus;old.gain.setTargetAtTime(0,ac.currentTime,G.fade);bus=gain(1,V.bodyPan||master)
   setTimeout(()=>old.disconnect(),900)
  },
  crack(k=1){if(ready()){burst(G.crack*k,.09,'highpass',3400,900,.8);burst(G.crack*.5*k,.05,'bandpass',5200,2400,2)}},
  whoosh(k=1){if(ready())burst(.22*k,.42,'bandpass',300,1500,1.4)},
  impact(k=1){
   if(!ready())return
   burst(G.slap*k,.34,'lowpass',2600,240,1.6);burst(G.slap*.55*k,.2,'bandpass',900,380,3,bus,.018)
   burst(G.slap*.3*k,.5,'highpass',2600,5200,.6,bus,.05)
   burst(G.thump*k,.75,'tone',82,23,0)
  }}
}

// ---------------------------------------------------------------- rules

export function create(ctx){
 const {T,scene,ground,player,torch}=ctx
 const S=TUNE.shore,N=TUNE.attention,W=TUNE.wake,E=TUNE.tide,H=TUNE.hunt,R=TUNE.probe,G=TUNE.grab,B=TUNE.birds
 const wake=buildWake(T),tide=buildTide(T),surface=buildSurface(T),drops=buildDrops(T),audio=sounds(),mix=audio.mix
 const make=kind=>{const c=makeChain(ground,TUNE.body[kind]);return {c,D:c.drive,skin:buildTentacle(T,c,TUNE.body[kind]),shade:buildShade(T,c,ground)}}
 const main=make('main'),other=make('second'),C=main.c,D=main.D
 scene.add(wake,tide,surface,main.skin,main.shade,other.skin,other.shade,drops)
 for(const o of [main.skin,main.shade,other.skin,other.shade])o.visible=false
 // state is returned for debugging; nothing in the game reads it.
 const state={attention:0,shore:99,phase:'idle',bluff:false,calmUntil:0,nearFor:0,grabs:0,at:0,reach:0,wet:false,safeAt:H.grace,birds:'fly',
  kind:'',events:0,freed:0,held:0,chain:C,drive:D,force:null,second:false}

 // While it is only warning, the sea goes on noticing the player.
 const quietPhase=()=>state.phase==='idle'||state.phase==='nose'||state.phase==='probe'||state.phase==='draw'
 // Nearest waterline. (x,z) is on it, (nx,nz) points from the player out to sea.
 const shore={d:99,x:0,z:0,nx:0,nz:1}
 function alongRay(a,limit){
  const dx=cos(a),dz=sin(a)
  let lo=0,hi=0
  while(hi<limit){
   hi+=S.step
   // Pools behind the beach do not count: it has to be open water beyond.
   if(ground(player.x+dx*hi,player.z+dz*hi)<S.level&&
    ground(player.x+dx*(hi+6),player.z+dz*(hi+6))<S.level&&ground(player.x+dx*(hi+12),player.z+dz*(hi+12))<S.open){
    for(let i=0;i<6;i++){const m=(lo+hi)/2;if(ground(player.x+dx*m,player.z+dz*m)<S.level)hi=m;else lo=m}
    return hi
   }
   lo=hi
  }
  return 99
 }
 function findShore(){
  let best=99,angle=0
  for(let i=0;i<S.rays;i++){
   const a=i*TAU/S.rays,d=alongRay(a,min(S.reach,best+S.step))
   if(d<best){best=d;angle=a}
  }
  if(best<99)for(let i=0,h=TAU/S.rays/2;i<3;i++,h/=2){
   const c=angle
   for(let k=-1;k<2;k+=2){const d=alongRay(c+k*h,best+S.step);if(d<best){best=d;angle=c+k*h}}
  }
  shore.d=state.shore=best
  if(best<99){
   shore.nx=cos(angle);shore.nz=sin(angle)
   shore.x=player.x+shore.nx*best;shore.z=player.z+shore.nz*best
  }
 }
 // Signed distance seaward from a point near the coast to the waterline.
 function toWater(x,z,nx,nz){
  let t=7
  while(t>-7&&ground(x+nx*t,z+nz*t)<S.level)t-=1
  let lo=t,hi=t+1
  for(let i=0;i<5;i++){const m=(lo+hi)/2;if(ground(x+nx*m,z+nz*m)<S.level)hi=m;else lo=m}
  return hi
 }

 // Smoothed coast frame for everything that is drawn.
 let sx=0,sz=1,sd=99,shoreWait=0
 function easeShore(dt){
  if(shore.d>90){sd=99;return}
  if(sd>90){sx=shore.nx;sz=shore.nz;sd=shore.d;return}
  const k=1-exp(-S.ease*dt)
  sx+=(shore.nx-sx)*k;sz+=(shore.nz-sz)*k;sd+=(shore.d-sd)*k
  const l=hypot(sx,sz);if(l>.05){sx/=l;sz/=l}else{sx=shore.nx;sz=shore.nz}
 }

 // -- attention
 function attend(s){
  const dt=s.dt
  if(!s.top&&shore.d<N.band)state.nearFor+=dt
  if(s.elapsed<state.calmUntil){state.attention=0;return}
  if(s.top||shore.d>N.band){state.attention=max(0,state.attention-N.fall*dt);return}
  let g=N.gain
  if(!torch.visible)g*=N.dark
  else if(-sin(s.yaw)*shore.nx-cos(s.yaw)*shore.nz>N.facing)g*=N.seaward
  if(s.speed>N.runSpeed)g*=N.running
  if(state.wet)g+=N.wet
  state.attention=min(1,state.attention+g*dt)
 }

 // -- wake
 const w={x:0,z:0,yaw:0,vis:0,move:0,placed:false},wu=wake.userData.uniforms
 function swim(s){
  const a=state.attention,busy=!quietPhase(),dt=s.dt
  let show=a>W.from&&sd<W.maxShore&&!busy?smooth(W.from,W.from+.15,a):0
  if(sd<90){
   const out=sd+W.far+(W.near-W.far)*smooth(W.from,1,a)
   const gx=player.x+sx*out-w.x,gz=player.z+sz*out-w.z,far=hypot(gx,gz)
   if(!w.placed||far>30&&w.vis<.02){w.x+=gx;w.z+=gz;w.placed=true;w.yaw=atan2(-sz,sx)}
   else if(far>1e-4){
    const v=min(W.speed,far*W.ease),k=min(1,v*dt/far)
    w.x+=gx*k;w.z+=gz*k
    // It only turns its body when it is really travelling.
    if(v>.5)w.yaw+=clamp(turn(w.yaw,atan2(-gx,-gz)),-W.turn*dt,W.turn*dt)
    w.move+=(smooth(.3,2.6,v)-w.move)*(1-exp(-1.8*dt))
   }
  }
  if(ground(w.x,w.z)>-.7)show=0
  w.vis+=(show-w.vis)*(1-exp(-W.fade*dt*2))
  wake.visible=w.vis>.01||warm>0 // warm: compile the shader before it is needed
  wake.position.set(w.x,0,w.z);wake.rotation.y=w.yaw
  wu.strength.value=w.vis;wu.moving.value=w.move
 }

 // -- the wet sheet
 const tp=tide.geometry.attributes.position
 let tideWait=0
 function flood(s){
  const live=quietPhase()||state.phase==='come'||state.phase==='stalk'
  const want=live&&shore.d<N.band&&!s.top?E.reach*smooth(E.from,E.full,state.attention):0
  state.reach+=clamp(want-state.reach,-E.speed*s.dt,E.speed*s.dt)
  state.wet=quietPhase()&&state.reach>.4&&shore.d<state.reach
  tide.visible=state.reach>.05&&sd<90
  if(!tide.visible||(tideWait-=s.dt)>0)return
  tideWait=1/E.hz
  const cx=player.x+sx*sd,cz=player.z+sz*sd
  let i=0
  for(let c=0;c<E.cols;c++){
   const f=c/(E.cols-1)*2-1,u=f*E.half,x=cx-sz*u,z=cz+sx*u,edge=toWater(x,z,sx,sz)
   const tongue=state.reach*(1-f*f)*(1+.12*sin(u*1.3+s.elapsed*.4))+E.lap*sin(s.elapsed*1.1+u*.35)*min(1,state.reach)
   for(let r=0;r<E.rows;r++,i++){
    const along=edge+E.under-(E.under+max(0,tongue))*r/(E.rows-1)
    const px=x+sx*along,pz=z+sz*along
    tp.setXYZ(i,px,ground(px,pz)+E.lift,pz)
   }
  }
  tp.needsUpdate=true
 }

 // -- the tentacle
 const su=surface.material.uniforms,shared=()=>ctx.shared
 const px=n=>player.x+sx*n,pz=n=>player.z+sz*n // n metres seaward of the player
 // The last couple of seconds of the player's path, ten a second.
 const trail={x:new Float32Array(32),z:new Float32Array(32),i:0,wait:0}
 let lastX=player.x,lastZ=player.z,vx=0,vz=0,ownX=0,ownZ=0,shift=false,warm=4
 let at=0,span=0,probeWait=0,seed=0,side=0,offshore=H.offshore,pale=0,burst=0,wetness=0,bulkSpin=0,shed=0
 let kind='',lead=.8,feinted=false,out=0,lx=0,lz=0,ldx=0,ldz=0,from=1,struck=false,tension=0
 let coil=0,coilX=0,coilZ=0,slack=0,seenX=0,seenZ=0
 if(globalThis.addEventListener){
  const key=e=>{if(e.code==='ShiftLeft'||e.code==='ShiftRight')shift=e.type==='keydown'}
  addEventListener('keydown',key);addEventListener('keyup',key);addEventListener('blur',()=>{shift=false})
 }
 function watch(s){
  ownX=player.x-lastX;ownZ=player.z-lastZ
  if(hypot(ownX,ownZ)>2.5){ownX=ownZ=0;vx=vz=0} // moved by something else
  if(s.dt>1e-4){const k=1-exp(-s.dt/.12);vx+=(ownX/s.dt-vx)*k;vz+=(ownZ/s.dt-vz)*k}
  if((trail.wait-=s.dt)<=0){trail.wait=.1;trail.i=(trail.i+1)%32;trail.x[trail.i]=player.x;trail.z[trail.i]=player.z}
 }
 const inHide=()=>{const a=shared()?.hides;if(shared()?.indoors?.(player.x,player.z))return true;if(a)for(const h of a)if(hypot(player.x-h.x,player.z-h.z)<h.r)return true;return false}
 // Something solid between the player and the water, close enough to crouch behind.
 function covered(){
  if(inHide())return true
  const dx=D.rx-player.x,dz=D.rz-player.z,l=hypot(dx,dz)||1
  for(const [x,z,r] of ctx.blockers){
   if(r<.45)continue
   const a=((x-player.x)*dx+(z-player.z)*dz)/l
   if(a>0&&a<r+2.2&&abs((x-player.x)*dz-(z-player.z)*dx)/l<r+.15)return true
  }
  return false
 }
 const lethal=s=>!ctx.burnMode&&!s.top&&!s.won&&!(s.dead>0)&&s.elapsed>=max(state.safeAt,shared()?.safeUntil||0)
 function kill(s){
  findShore()
  if(shore.d>H.limit||!lethal(s))return false
  go('hold',H.hold) // should the game refuse the death, it simply lets go
  ctx.kill('The sea wanted me near it.');return true
 }
 function go(phase,time=0){state.phase=phase;at=0;span=time;struck=false;audio.cut()}
 function aim(x,y,z,ease,power,lag,lay){D.tx=x;D.ty=y;D.tz=z;D.ease=ease;D.power=power;D.lag=lag;D.lay=lay}
 // Bring the root to a place offshore of the player, in water deep enough to hide it.
 function berth(off,along,rate,dt,depth){
  if(sd>90)return
  let x=px(sd+off)-sz*along,z=pz(sd+off)+sx*along
  while(off>H.closest&&hypot(x,z)>H.wall){off-=.75;x-=sx*.75;z-=sz*.75}
  for(let i=0;i<4&&ground(x,z)>-.7&&hypot(x,z)<H.wall;i++){x+=sx*1.5;z+=sz*1.5}
  const dx=x-D.rx,dz=z-D.rz,l=hypot(dx,dz)
  if(l>.001){const k=min(1,rate*dt/l);D.rx+=dx*k;D.rz+=dz*k}
  D.ry+=(depth-D.ry)*(1-exp(-2*dt))
  const ix=px(sd)-D.rx,iz=pz(sd)-D.rz,q=hypot(ix,iz)||1,k=1-exp(-3*dt)
  D.nx+=(ix/q-D.nx)*k;D.nz+=(iz/q-D.nz)*k;const m=hypot(D.nx,D.nz)||1;D.nx/=m;D.nz/=m
 }
 function bow(way){D.bx=-sz*way;D.bz=sx*way}
 // Lay it out far offshore, pointing in.
 function launch(far){
  findShore();if(shore.d>90)return false
  sx=shore.nx;sz=shore.nz;sd=shore.d
  D.rx=px(sd+far+C.length*.75);D.rz=pz(sd+far+C.length*.75);D.ry=-1.3;D.nx=-sx;D.nz=-sz
  D.tx=px(sd+far);D.ty=-.7;D.tz=pz(sd+far)
  D.coil=coil=D.limp=D.curl=D.slick=0;D.power=1;D.wave=.5;D.rate=2
  seed=Math.random()*99;from=Math.random()<.5?-1:1;pale=0;bow(from)
  D.rocks=ctx.blockers.filter(([x,z,r])=>r>.5&&r<3&&hypot(x-player.x,z-player.z)<18)
  C.reset();return true
 }
 function splash(x,y,z,n,power){
  for(let i=0;i<n;i++){const a=Math.random()*TAU,v=power*(.3+Math.random());drops.userData.add(x+cos(a)*.3,y+.1,z+sin(a)*.3,cos(a)*v*.6,v*(.6+Math.random()*.7),sin(a)*v*.6)}
 }
 // Has the body itself touched the player? Asked at every step of the chain.
 function touching(reach,high){
  for(let i=9;i<C.n;i++){
   const ax=C.x[i],az=C.z[i],dx=C.x[i+1]-ax,dz=C.z[i+1]-az
   const t=clamp(((player.x-ax)*dx+(player.z-az)*dz)/(dx*dx+dz*dz||1)),r=C.rad[i]
   if(hypot(ax+dx*t-player.x,az+dz*t-player.z)<reach+r){
    const y=C.y[i]+(C.y[i+1]-C.y[i])*t
    if(y-r<player.y+high&&y+r>player.y+.12)return true
   }
  }
  return false
 }
 let hit=false
 const feel=()=>{if(!hit)hit=touching(.42,1.6)}
 function predict(t){lx=player.x+vx*t;lz=player.z+vz*t}
 function choose(){
  if(H.weights[state.force])return state.force
  const along=abs(vx*-sz+vz*sx),w={...H.weights}
  if(along>1.8)w.sweep*=1.5
  if(hypot(vx,vz)<.6)w.grab*=1.5
  if(covered()){w.sweep*=.15;w.lash*=.8}
  if(sd>6.5)w.sweep*=.4
  if(w[kind])w[kind]*=.45
  let r=Math.random()*(w.sweep+w.lash+w.grab)
  return (r-=w.sweep)<0?'sweep':(r-=w.lash)<0?'lash':'grab'
 }
 function sink(){shared()?.release?.('sea',now);state.attention=0;state.calmUntil=now+H.sink+H.calm;go('sink',H.sink)}
 let now=0
 function hunt(s){
  const dt=s.dt,t=s.elapsed;now=t
  let p=state.phase
  if(p==='idle'){
   if(warm>0){ // compile every shader before it is needed
    warm--;main.skin.visible=other.skin.visible=main.shade.visible=other.shade.visible=surface.visible=drops.visible=warm>0;su.strength.value=0
    return
   }
   probeWait-=dt
   const a=state.attention
   if(s.top||s.won)return
   if((a>=H.at||state.force)&&shore.d<H.band&&lethal(s)&&(shared()?.claim?shared().claim('sea',t):true)){
    if(!launch(9))return
    state.events++;feinted=false;state.bluff=!state.force&&state.nearFor<H.every;if(!state.bluff)state.nearFor=0
    kind='';side=pick([-H.side,H.side]);lead=pick(H.lead);offshore=H.offshore;out=0
    go('come',pick(H.come));scatterBirds()
   }else if(a>=R.at&&shore.d<R.band&&probeWait<=0){
    if(!launch(8))return
    side=pick([-3,3]);go('nose',R.nose)
   }else return
   p=state.phase
  }
  const hunting=p!=='nose'&&p!=='probe'&&p!=='draw'&&p!=='sink'
  if(hunting){
   shared()?.claim?.('sea',t);state.attention=1
   if(!lethal(s)){sink();p='sink'}
  }else if((s.top||s.won)&&(p==='nose'||p==='probe')){go('draw',R.draw);p='draw'}
  // Below 30 fps the body runs slow, so the strike's clock runs slow with it.
  const step=min(dt,TUNE.chain.most/TUNE.chain.hz);at+=step
  const u=span?clamp(at/span):0,W1=wander(t,seed),W2=wander(t*1.17,seed+5),W3=wander(t*.83,seed+11)
  hit=false
  let touch=null,wantBurst=0,wantCoil=0,wantCurl=.7*W3,wantPale=1
  mix.groan=mix.creak=mix.slither=mix.grip=mix.heart=mix.exhale=0
  D.ceil=p==='come'||p==='nose'||p==='probe'?-.32:99;D.deep=p==='probe'?C.n*.52:99;D.top=p==='probe'?1.5:99;D.sunk=p==='sink'||p==='draw';D.slick=0;D.wave+=(.55-D.wave)*min(1,2*dt);D.rate=2;D.limp+=(0-D.limp)*min(1,5*dt)

  if(p==='nose'||p==='come'){
   // Under the water, coming in: only a paleness, and the surface lifting over it.
   const c=p==='come',near=2.2-1.4*u
   berth(c?17-9*u:16-7*u,side*u*u,c?11:7,dt,-1.25)
   aim(px(sd+near)-sz*(side*.2+W1),-.4-.4*(1-u),pz(sd+near)+sx*(side*.2+W1),5,1,.45,1)
   D.wave=1.5;D.rate=3.2;wantCurl=0;wantBurst=smooth(.45,1,u)
   mix.groan=c?.35*u:.12*u;tension=.1*u
   if(at>=span){
    if(c){go('stalk',pick(H.stalk));ctx.say('Get away from the water.');splash(C.x[C.n],0,C.z[C.n],18,3)}
    else{go('probe',pick(R.feel));splash(C.x[C.n],0,C.z[C.n],7,1.6)}
   }
  }else if(p==='probe'){
   // It feels its way to where the player was, and stops short of where they are.
   const j=(trail.i-Math.round(R.memory*10)+32)%32
   berth(12,side,3,dt,-1.6)
   let dx=trail.x[j]-px(sd),dz=trail.z[j]-pz(sd),l=hypot(dx,dz)||1
   const near=hypot(C.x[C.n]-player.x,C.z[C.n]-player.z)
   const far=min(l,R.reach,max(.6,sd-R.keep))*smooth(0,.6,u) // never further up the beach than they are
   let x=px(sd)+dx/l*far-sz*.85*W1*1.4,z=pz(sd)+dz/l*far+sx*.85*W1*1.4
   const gx=x-player.x,gz=z-player.z,g=hypot(gx,gz)||1
   if(g<R.keep){x=player.x+gx/g*R.keep;z=player.z+gz/g*R.keep}
   const tap=max(0,sin(t*2.3+2*W2))**2
   aim(x,ground(x,z)+.1+.42*tap,z,4,1.15,.35,1);bow(from)
   D.wave=.3;D.slick=.7;wantCurl=.12+.3*W3
   mix.slither=.35+.5*(1-tap);mix.groan=.1;tension=0
   if(at>=span||near<R.flinch||shore.d>R.band+4)go('draw',R.draw)
  }else if(p==='draw'){
   berth(10+6*u,side,4,dt,-1.6-1.5*u)
   aim(px(sd+3+7*u),-.9-1.6*u,pz(sd+3+7*u),5,1.1,.12,1)
   wantCurl=1.1*(1-u);wantPale=1-smooth(.35,1,u)
   mix.exhale=.4*(1-u);mix.slither=.4*(1-u);tension=0
   if(at>=span){go('idle');probeWait=pick(R.again);hide();return}
  }else if(p==='stalk'){
   // Up, swaying, and always looking a little ahead of where they are going.
   const rise=smooth(0,1.1,at),hidden=inHide()
   if(!hidden){predict(lead);seenX=lx;seenZ=lz}
   offshore+=((sd>5?6.5:H.offshore)-offshore)*min(1,dt)
   berth(offshore,side+1.5*W2,H.follow,dt,-H.depth)
   const dx=seenX-px(sd),dz=seenZ-pz(sd),k=.3+.16*W2,gx=px(sd-0)+dx*k,gz=pz(sd)+dz*k
   aim(gx-sz*1.9*W1,.4+rise*(4.4+1.5*W2+1.5*u),gz+sx*1.9*W1,3.2,1,.38,.12+.1*W3)
   D.wave=.85+.3*W3;wantCurl=.35+1.15*W3
   tension=.15+.75*u;mix.groan=.55+.45*u;mix.creak=.12+.35*u*u;mix.exhale=.3*(1-rise)
   out=shore.d>H.limit-.5||hidden?out+dt:max(0,out-dt)
   if(out>H.patience)sink()
   else if(at>=span&&!hidden&&shore.d<H.limit-.5){
    if(state.bluff&&Math.random()>H.bluffSlap)sink()
    else if(state.bluff||!feinted&&Math.random()<H.feint){
     feinted=true;const beside=pick(H.feintBeside),w=-sign(vx*-sz+vz*sx||W1||1)
     lx=player.x-sz*w*beside+sx*.8;lz=player.z+sx*w*beside+sz*.8;kind='feint';go('rear',H.rear*.75)
    }else ready()
   }
  }else if(p==='rear'){
   // Everything drawn back and up. This is the half second to change direction in.
   berth(offshore,side,1.5,dt,-H.depth)
   tension=.9+.1*u;mix.groan=1;mix.creak=1;wantCurl=-1.3*u
   if(kind==='sweep'){
    const a=-from*TUNE.sweep.arc*1.05,l=offshore+4,c=cos(a),q=sin(a)
    aim(D.rx+(D.nx*c-D.nz*q)*l,1.6+2.2*sin(u*PI),D.rz+(D.nz*c+D.nx*q)*l,9,1.9,.16,.55);bow(from)
   }else if(kind==='grab')aim(px(sd-.5)-sz*W1,1.1+1.2*sin(u*PI),pz(sd-.5)+sx*W1,8,1.6,.2,.45)
   else aim(px(sd+1.5)+(lx-px(sd))*-.15,9.4,pz(sd+1.5)+(lz-pz(sd))*-.15,9,1.9,.16,0)
   if(at>=span){
    if(kind==='feint')go('feint',.5);else{go(kind==='grab'?'reach':kind,kind==='sweep'?TUNE.sweep.time:kind==='grab'?G.reach:.5)}
    kind==='grab'||kind==='sweep'?audio.whoosh(.8):audio.crack(kind==='feint'?.7:1)
   }
  }else if(p==='lash'||p==='feint'){
   const past=p==='lash'?TUNE.lash.past:.2,x=lx+ldx*past,z=lz+ldz*past,[soon,late]=TUNE.lash.fall
   D.limp=0;aim(x,ground(x,z)+.05,z,34,3.3,.07,0);D.wave=.12;wantCurl=0
   tension=1;
   mix.creak=.4
   let low=9;for(let i=C.n-8;i<=C.n;i++)low=min(low,C.y[i]-C.low[i]-C.rad[i])
   if(at>=soon&&low<.25||at>=late){
    const e=max(0,min(C.n,C.n-3))
    splash(C.x[e],C.low[e],C.z[e],36,4.6);audio.crack(.6)
    if(p==='lash'){
     // Under it, or within an arm's width of the line it fell along.
     const a=clamp((player.x-lx)*ldx+(player.z-lz)*ldz,-1.5,past),off=hypot(player.x-lx-ldx*a,player.z-lz-ldz*a)
     struck=true;if(off<TUNE.lash.width&&!inHide()&&kill(s))return
     go('hold',H.hold)
    }else{go('rest',pick(H.rest));side=clamp(-side*1.3||H.side,-6,6)}
    audio.impact(p==='lash'?1:.8)
   }
  }else if(p==='hold'){
   // Spent. It lies where it fell, and then gathers itself.
   D.limp=.95*(1-smooth(.35,1,u));D.power=1;aim(C.x[C.n],C.low[C.n]+.2,C.z[C.n],3,.9,.3,.5);D.wave=.3
   wantCurl=1.2*smooth(.4,1,u);mix.slither=.5*smooth(.3,1,u);tension=.2;mix.groan=.3*u
   berth(offshore,side*.2,1,dt,-H.depth)
   if(at>=span)sink()
  }else if(p==='rest'){
   // It missed, it seems. The root is already somewhere else.
   const k=smooth(.2,1,u);D.limp=.9*(1-smooth(0,.3,u))
   berth(offshore,side,9,dt,-H.depth);mix.slither=.7*(1-k)+.15;mix.groan=.5*k;tension=.3+.5*k
   aim(px(sd-1)-sz*W1,.6+3.6*k,pz(sd-1)+sx*W1,5,1.1,.3,.35*(1-k));wantCurl=1.1*(1-k)-.5*k
   if(state.bluff){if(at>=span)sink()}
   else if(at>=span-H.rear){inHide()?go('stalk',1):ready()}
  }else if(p==='sweep'){
   // Low and flat along the beach, the tip trailing behind the elbow.
   const e=smooth(-.12,1,at/TUNE.sweep.time),a=from*TUNE.sweep.arc*(2*e-1.05),l=offshore+TUNE.sweep.inland-.6,c=cos(a),q=sin(a)
   const x=D.rx+(D.nx*c-D.nz*q)*l,z=D.rz+(D.nz*c+D.nx*q)*l
   D.limp=0;D.slick=.96;aim(x,max(0,ground(x,z))+.4,z,30,2.7,.13,.86);bow(-from);D.wave=.15;wantCurl=.3
   tension=.9;mix.slither=1;mix.creak=.3;touch=struck?null:feel
   if(at>=span)go('hold',H.hold*.8)
  }else if(p==='reach'){
   // A blind hand, quick, close to the ground. It follows; it is slower than a sprint.
   const hidden=inHide(),v=G.speed*smooth(-.1,.4,at)
   if(at<=step){lx=C.x[C.n];lz=C.z[C.n]}
   if(!hidden){predict(.12);seenX=lx0(lx);seenZ=lz0(lz)}
   const dx=seenX-handX,dz=seenZ-handZ,l=hypot(dx,dz)||1,k=min(1,v*step/l)
   handX+=dx*k;handZ+=dz*k
   berth(max(3.4,min(offshore,14-sd)),side*.3,5,dt,-H.depth)
   aim(handX,ground(handX,handZ)+.55+.25*W1,handZ,20,2.1,.1,.3);D.wave=.25;D.slick=.6;wantCurl=-.5
   tension=.8;mix.slither=.9;mix.groan=.6
   let near=9;for(let i=C.n-7;i<=C.n;i++)near=min(near,hypot(C.x[i]-player.x,C.z[i]-player.z))
   if(!hidden&&near<G.catch&&hypot(handX-player.x,handZ-player.z)<G.catch&&shore.d<=H.limit){
    go('grab',G.longest);state.freed=0;lesson=state.grabs++?G:G.first;D.turn=from;coilX=player.x;coilZ=player.z
    ctx.say('It has me. Sprint inland.');audio.impact(.35);rouse()
   }else if(at>=span||shore.d>H.limit+1)go('hold',H.hold*.6)
  }else if(p==='grab'){
   if(hold(s))return
   wantCoil=1;D.slick=1;tension=.5+.5*u;mix.grip=1-.5*slack;mix.heart=.55+.45*clamp(at/lesson.time);mix.creak=.25;mix.groan=.35
  }else if(p==='sink'){
   const k=smooth(0,1,u)
   berth(offshore+9*k,side,4.5,dt,-H.depth-1.2*k)
   aim(px(sd+2+5*u),1.6*(1-u)-3.5*u,pz(sd+2+5*u),2.6,.8,.35,.3+.5*u);D.limp=.45*sin(PI*u)
   wantCurl=1.4*(1-u);D.wave=.6;tension=.1;wantPale=1-smooth(.5,1,u)
   mix.exhale=smooth(0,.12,u)*(1-u*.8);mix.groan=.25*(1-u)
   if(at>=span){go('idle');probeWait=pick(R.again);hide();return}
  }
  state.at=at
  coil+=(wantCoil-coil)*(1-exp(-(wantCoil?6:9)*step));if(coil<.01&&!wantCoil)coil=0
  D.coil=coil
  if(coil>0&&p!=='grab'){D.cx=coilX;D.cz=coilZ;D.cr=G.loose}
  D.curl+=(wantCurl-D.curl)*(1-exp(-4*dt))
  C.advance(dt,touch)
  if(hit&&!struck){
   struck=true
   if(!covered()){audio.impact(1);if(kill(s))return}
  }
  pale+=(wantPale-pale)*(1-exp(-3*dt));burst+=(wantBurst-burst)*(1-exp(-4*dt))
  shedWater(dt)
  main.skin.userData.draw(t,dt,tension,wetness);main.shade.userData.draw()
  main.skin.visible=main.shade.visible=true
  paint(s)
 }
 let handX=0,handZ=0,lesson=G
 // The hand may not be led past the line it is allowed to cross.
 const lx0=x=>shore.d>H.limit?handX:x,lz0=z=>shore.d>H.limit?handZ:z
 function ready(){
  kind=state.kind=choose()
  if(kind==='lash'){predict(H.rear+.33)
   // Never lay it further inland than it may kill.
   const over=((lx-px(sd))*-sx+(lz-pz(sd))*-sz)-(H.limit-1);if(over>0){lx+=sx*over;lz+=sz*over}}
  handX=C.x[C.n];handZ=C.z[C.n]
  if(kind==='sweep')from=vx*-sz+vz*sx>0?-1:vx*-sz+vz*sx<0?1:from // meets a runner head on
  aimLine();go('rear',H.rear)
 }
 function aimLine(){const dx=lx-D.rx,dz=lz-D.rz,l=hypot(dx,dz)||1;ldx=dx/l;ldz=dz/l}
 // -- held. This is the one place the module moves the player: it sets
 // ctx.player.x/z each frame, toward the sea, never through anything solid.
 function free(x,z){
  for(const [a,b,r] of ctx.blockers)if(hypot(x-a,z-b)<r+.24&&hypot(x-a,z-b)<hypot(player.x-a,player.z-b))return false
  return true
 }
 function hold(s){
  // Inland is away from the nearest water, or away from the thing itself: on a spit they differ.
  const dt=s.dt,k=max(dt,1e-4),speed=hypot(ownX,ownZ)/k,rl=hypot(D.rx-player.x,D.rz-player.z)||1
  const inland=-min(ownX*shore.nx+ownZ*shore.nz,(ownX*(D.rx-player.x)+ownZ*(D.rz-player.z))/rl)/k
  // Sprinting is Shift, or simply that speed: some ground is slower than it looks.
  const sprint=speed>.6&&inland>speed*.5&&(shift||speed>G.sprint)
  if(sprint)state.freed+=dt
  // It gives at once when they do the right thing, and a little when they nearly do.
  slack+=((sprint?.55:inland>.6?.25:0)+.45*clamp(state.freed/lesson.escape)-slack)*(1-exp(-11*dt))
  const taut=smooth(0,G.settle,at)
  // Give back most of the step they took, then pull.
  const keep=1-(1-(sprint?G.run:G.walk))*taut
  player.x=lastX+ownX*keep;player.z=lastZ+ownZ*keep
  const left=max(.35,lesson.time+G.settle-at)
  let v=clamp(shore.d/left,G.slowest,G.fastest)*smooth(G.settle*.5,G.settle+.5,at)*(sprint?.3:1)
  for(let i=0;i<7&&v>0;i++){
   const a=(i+1>>1)*(i%2?1:-1)*.45,c=cos(a),q=sin(a),nx=shore.nx*c-shore.nz*q,nz=shore.nz*c+shore.nx*q
   if(free(player.x+nx*v*dt,player.z+nz*v*dt)&&(at>lesson.time*G.mercy||ground(player.x+nx*v*dt,player.z+nz*v*dt)>S.level+.02)){player.x+=nx*v*dt;player.z+=nz*v*dt;break}
  }
  player.y=max(player.y,ground(player.x,player.z))
  state.held=at;coilX=player.x;coilZ=player.z
  // Two turns when tight, barely one when it is losing them.
  D.cx=player.x;D.cz=player.z;D.cy=player.y-.25*slack;D.cr=G.tight+(G.loose-G.tight)*slack
  const e=atan2(-D.nz,-D.nx)-D.turn*G.entry
  aim(player.x+cos(e)*D.cr,player.y+.5,player.z+sin(e)*D.cr,30,1.6,.05,.1);D.wave=.3
  berth(5.5,-D.turn*2.5,6,dt,-2.2) // it stands over them and hauls
  if(at>lesson.time*G.mercy&&(ground(player.x,player.z)<S.level||shore.d<.05)){if(kill(s)){shared()?.release?.('sea',now);return true}}
  if(state.freed>=lesson.escape||shore.d>H.limit||at>=G.longest){ctx.say('Loose. Keep going.');audio.crack(.5);sink()}
  return false
 }
 function shedWater(dt){
  let up=0;for(let i=6;i<=C.n;i++)if(C.y[i]>.3)up++
  const wantWet=state.phase==='come'||state.phase==='nose'||up<4?1:.35
  wetness+=(wantWet-wetness)*min(1,dt*(wantWet>wetness?6:.35))
  shed+=dt*up*(1.2+9*max(0,wetness-.4))
  while(shed>1){shed--;const i=6+floor(Math.random()*(C.n-6));if(C.y[i]>.4)drops.userData.add(C.x[i],C.y[i]-C.rad[i],C.z[i],0,-.4,0)}
 }
 function paint(s){
  const P=su.pts.value,k=C.n/(P.length-1)
  for(let i=0;i<P.length;i++){const j=Math.round(i*k);P[i].set(C.X[j],C.Y[j],C.Z[j],C.rad[j])}
  bulkSpin+=s.dt*.11
  su.strength.value=pale
  const lx=D.rx-D.nx*(5+1.2*wander(s.elapsed*.5,seed)),lz=D.rz-D.nz*5
  su.bulk.value.set(lx,lz,atan2(D.nx,-D.nz)+.35*sin(bulkSpin*3),pale)
  su.burst.value.set(C.X[C.n],C.Z[C.n],burst)
  const g=TUNE.surface.size/TUNE.surface.cells,mid=C.n>>1 // whole cells, so the swell does not crawl
  surface.position.set(Math.round((C.X[mid]+D.rx)/2/g)*g,0,Math.round((C.Z[mid]+D.rz)/2/g)*g);surface.visible=pale>.005
 }
 function hide(){main.skin.visible=main.shade.visible=surface.visible=false;pale=burst=0}

 // -- the other one. It never touches anybody. It only lets itself be seen.
 let otherAge=-1,otherSide=1,ox=0,oz=0
 function rouse(){
  if(state.events<TUNE.second.from||otherAge>=0)return
  const Q=other.D,far=pick(TUNE.second.beside)*(otherSide=Math.random()<.5?-1:1)
  let x=px(sd+TUNE.second.offshore)-sz*far,z=pz(sd+TUNE.second.offshore)+sx*far
  for(let i=0;i<8&&ground(x,z)>-.7;i++){x+=sx*1.5;z+=sz*1.5}
  if(ground(x,z)>-.7)return
  ox=x;oz=z;otherAge=0;state.second=true
  Q.rx=x;Q.rz=z;Q.ry=-9;Q.nx=-sx;Q.nz=-sz;Q.tx=x-sx;Q.ty=-3;Q.tz=z-sz;Q.power=1;Q.lag=.4;Q.lay=0;Q.wave=1;Q.rate=2.4;Q.ease=3
  other.c.reset()
 }
 function display(s){
  if(otherAge<0)return
  const dt=s.dt,t=s.elapsed,Q=other.D,held=state.phase==='grab'
  otherAge=held||otherAge<3?min(otherAge+dt,3.5):otherAge+dt
  const up=smooth(0,1.4,otherAge)*(1-smooth(4,7.5,otherAge))
  let nx=player.x-ox,nz=player.z-oz;const l=hypot(nx,nz)||1;nx/=l;nz/=l
  Q.nx=nx;Q.nz=nz;Q.ry=-9+6.6*up
  const a=wander(t*1.4,3),b=wander(t*1.2,8)
  Q.tx=ox+nx*3+nz*2.6*a;Q.tz=oz+nz*3-nx*2.6*a;Q.ty=-4+up*(9.5+1.6*b);Q.curl=.5+1.3*b
  other.c.advance(dt);other.skin.userData.draw(t+40,dt,.6,1)
  other.skin.visible=true
  if(otherAge>7.5){otherAge=-1;state.second=other.skin.visible=false}
 }

 // -- birds
 const flock={x:player.x,z:player.z,mode:'fly',wait:0,cx:0,cz:0,flap:0,mirror:pick(B.mirrorEvery),mirroring:false}
 const birds=Array.from({length:B.count},(_,i)=>{
  const o=buildBird(T),r=B.rMin+(B.rMax-B.rMin)*((i*.618)%1),a=i*2.4
  scene.add(o)
  return {o,l:o.userData.left,r:o.userData.right,rad:r,a,w:(i%4===3?-1:1)*B.speed/r,h:B.height+4*sin(i*2.1),
   beat:i,vx:0,vy:0,vz:0,yaw:0,roll:0,down:false,gx:0,gy:0,gz:0,delay:0}
 })
 function regroup(){
  flock.x=player.x;flock.z=player.z;flock.mode='fly';flock.wait=0;flock.mirroring=false;flock.mirror=pick(B.mirrorEvery)
  for(const b of birds){
   b.down=false;b.vx=b.vy=b.vz=0
   b.o.position.set(flock.x+b.rad*cos(b.a),b.h,flock.z+b.rad*sin(b.a))
  }
 }
 // Every one of them, in the same instant.
 function scatterBirds(){
  if(flock.mode!=='land')return
  flock.mode='fly';flock.wait=B.again
  for(const b of birds)if(b.down||b.o.position.y<b.gy+6){b.down=false;b.vy=B.climb;b.vx=-sx*2.5+sin(b.a)*2;b.vz=-sz*2.5+cos(b.a)*2}
 }
 function callDown(){
  flock.mode='land';flock.mirroring=false
  const off=max(.9,sd*.5),px=player.x+sx*sd,pz=player.z+sz*sd
  flock.cx=px-sx*off;flock.cz=pz-sz*off
  birds.forEach((b,i)=>{
   const u=(i-(B.count-1)/2)*B.spacing,x=px-sz*u,z=pz+sx*u,k=toWater(x,z,sx,sz)-off
   b.gx=x+sx*k;b.gz=z+sz*k;b.gy=ground(b.gx,b.gz)+.1
   b.down=false;b.delay=i*.22
  })
 }
 function fly(s){
  const dt=s.dt,a=state.attention,dx=player.x-flock.x,dz=player.z-flock.z,dl=hypot(dx,dz)
  if(dl>.01){const k=min(1,B.drift*dt/dl);flock.x+=dx*k;flock.z+=dz*k}
  flock.wait-=dt
  if(flock.mode==='fly'){
   if(a>B.landAt&&flock.wait<=0&&state.phase==='idle'&&shore.d<B.landShore&&!s.top)callDown()
  }else if(a<B.leaveAt||s.top||hypot(player.x-flock.cx,player.z-flock.cz)>B.leaveDist)scatterBirds()
  state.birds=flock.mode
  if(flock.mode==='fly'&&(flock.mirror-=dt)<=0){
   flock.mirroring=!flock.mirroring;flock.mirror=pick(flock.mirroring?B.mirrorFor:B.mirrorEvery)
  }
  // A settled bird only turns to follow you while you are not looking at it.
  const unseen=-sin(s.yaw)*(flock.cx-player.x)-cos(s.yaw)*(flock.cz-player.z)<0
  let beats=0
  for(let i=0;i<B.count;i++){
   const b=birds[i],p=b.o.position
   let work=0,face=b.yaw
   if(flock.mode==='land'&&(b.delay-=dt)<=0){
    const gx=b.gx-p.x,gy=b.gy-p.y,gz=b.gz-p.z,l=hypot(gx,gy,gz)
    if(l<.08){
     if(!b.down){b.down=true;p.set(b.gx,b.gy,b.gz)}
     if(unseen||l>0)b.yaw=atan2(-(player.x-p.x),-(player.z-p.z))
     b.o.rotation.set(0,b.yaw,0);b.roll=0
     // Wings folded along the back.
     b.l.rotation.set(0,1.38,-.1);b.r.rotation.set(0,-1.38,.1);b.l.scale.set(.5,1,.4);b.r.scale.set(.5,1,.4)
     continue
    }
    const v=clamp(l*1.7,.5,B.max),k=min(1,v*dt/l)
    p.x+=gx*k;p.y+=gy*k;p.z+=gz*k
    b.vx=gx/l*v;b.vy=gy/l*v;b.vz=gz/l*v
    face=l<3?atan2(-(player.x-p.x),-(player.z-p.z)):atan2(-gx,-gz)
    work=l<8?1:.15
   }else{
    b.a+=b.w*dt
    let tx=flock.x+b.rad*cos(b.a),ty=b.h+1.5*sin(s.elapsed*.3+i),tz=flock.z+b.rad*sin(b.a),top=B.max
    const mirror=i===0&&flock.mirroring&&!s.top
    if(mirror){
     tx=player.x-sin(s.yaw)*B.mirrorAhead;tz=player.z-cos(s.yaw)*B.mirrorAhead;ty=player.y+B.mirrorUp;top=24
    }
    const gx=tx-p.x,gy=ty-p.y,gz=tz-p.z,l=hypot(gx,gy,gz)||1,v=min(top,l*1.8)/l,k=1-exp(-(mirror?5:2.2)*dt)
    b.vx+=(gx*v-b.vx)*k;b.vz+=(gz*v-b.vz)*k;b.vy+=(clamp(gy*v,-B.climb,B.climb)-b.vy)*k
    p.x+=b.vx*dt;p.y+=b.vy*dt;p.z+=b.vz*dt
    if(hypot(b.vx,b.vz)>.4)face=atan2(-b.vx,-b.vz)
    if(mirror)face=s.yaw
    work=mirror?0:b.vy>1.2?1:smooth(.55,.8,sin(s.elapsed*.45+i*1.7))
    if(mirror&&l<6)b.yaw=face // exactly the player's heading once it is in place
   }
   const d=turn(b.yaw,face);b.yaw+=d*(1-exp(-6*dt))
   b.roll+=(clamp(d*1.4,-.6,.6)-b.roll)*(1-exp(-4*dt))
   b.o.rotation.set(clamp(b.vy*.03,-.4,.4),b.yaw,b.roll)
   b.beat+=dt*(5+9*work)
   const lift=.12+(.1+.65*work)*sin(b.beat)
   b.l.rotation.set(0,0,-lift);b.r.rotation.set(0,0,lift);b.l.scale.set(1,1,1);b.r.scale.set(1,1,1)
   if(work>.3){const near=1/(1+hypot(p.x-player.x,p.y-player.y,p.z-player.z)*.16);beats+=near*work*max(0,sin(b.beat))}
  }
  flock.flap=min(1,beats*.5)
 }

 function reset(s){
  shared()?.release?.('sea',s.elapsed)
  state.attention=0;state.reach=0;state.wet=false;state.phase='idle';state.safeAt=s.elapsed+H.grace;state.events=state.nearFor=state.calmUntil=0
  w.vis=w.move=0;w.placed=false;wake.visible=tide.visible=other.skin.visible=other.shade.visible=drops.visible=false;hide()
  shoreWait=tideWait=0;sd=99;otherAge=-1;state.second=false;coil=slack=0;probeWait=2
  lastX=player.x;lastZ=player.z;vx=vz=0;trail.x.fill(player.x);trail.z.fill(player.z)
  audio.cut();findShore();regroup()
 }
 function water(u){
  // The sea is animated from the frame clock, not from elapsed.
  u.time.value=performance.now()*.001
  if(scene.fog){u.density.value=scene.fog.density??.014;u.haze.value.copy(scene.fog.color)}
 }

 let take=null
 return {state,audio,update(s){
  if(s.take!==take){take=s.take;reset(s)}
  if(s.dead>0){audio.update(true);return}
  watch(s)
  if((shoreWait-=s.dt)<=0){shoreWait=state.phase==='grab'||state.phase==='reach'?S.every*.4:S.every;findShore()}
  easeShore(s.dt)
  if(quietPhase())attend(s)
  flood(s)
  hunt(s)
  if(state.phase!=='grab')slack+=(0-slack)*min(1,s.dt*3)
  display(s)
  drops.userData.update(s.dt,ground)
  swim(s)
  fly(s)
  water(wu);water(su)
  lastX=player.x;lastZ=player.z
  const a=state.attention
  if(ctx.shared&&a>N.threatFrom)ctx.shared.threat=max(ctx.shared.threat||0,a*N.threat)
  const l=hypot(D.rx-player.x,D.rz-player.z)||1,rx=cos(s.yaw),rz=-sin(s.yaw)
  mix.near=s.top?0:smooth(30,2,sd);mix.tide=state.reach/E.reach;mix.attention=a;mix.flap=flock.flap
  mix.side=rx*sx+rz*sz;mix.body=state.phase==='idle'?0:(rx*(C.X[C.n>>1]-player.x)+rz*(C.Z[C.n>>1]-player.z))/l;mix.tense=clamp(tension)
  if(state.phase==='idle')mix.groan=mix.creak=mix.slither=mix.grip=mix.heart=mix.exhale=0
  audio.update(s.muted||s.dead>0,s.elapsed,s.dt)
 }}
}
