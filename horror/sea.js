// The thing in the sea, and the birds that know where it is.
// It wants the player's torch. It is seen only as a wake, a wet edge that comes
// too far up the sand, and once, for three seconds, an arm.
// Looks live in buildArm / buildWake / buildTide / buildBird. Rules live in create().
const TUNE={
 shore:{level:.04,open:-.3,rays:24,step:1.5,reach:42,every:.2,ease:4},
 attention:{
  band:9,                 // metres from the waterline where it notices
  gain:.025,              // per second in the band, torch on, walking
  dark:.5,                // x this with the torch off
  seaward:2.2,facing:.35, // x this with the torch on and pointed at the sea (dot > facing)
  running:1.6,runSpeed:5, // x this above runSpeed m/s
  wet:.3,                 // added per second while standing on the wet sheet
  fall:.018,              // lost per second outside the band
  threat:.8,threatFrom:.3},
 wake:{from:.2,far:25,near:15,speed:9,turn:2.4,ease:1.6,fade:.8,maxShore:34,
  width:13,length:26,lift:.07},
 tide:{from:.5,full:.95,reach:6,speed:1.1,lap:.35,hz:12,half:9,cols:17,rows:9,under:1.8,lift:.055},
 arm:{at:1,band:6,kill:7,grace:45,after:.3,
  warn:4,rise:1.2,fall:.38,hold:.7,back:2.8,
  offshore:7,follow:8,length:17,base:1.2,tip:.1,depth:2,hz:240,
  rings:44,sides:14,suckers:19,
  // Angle of each stretch of the arm from vertical, root to tip; positive leans inland.
  rear:[-.1,-.2,-.25,-.15,0,.15,.3,.5,.8,1.2,1.7,2.2],
  slam:[.2,.5,.9,1.3,1.6,1.9,2,1.9,1.7,1.6,1.55,1.5]},
 birds:{count:8,height:27,drift:2.6,rMin:5,rMax:15,speed:7,max:13,climb:6,
  landAt:.5,leaveAt:.4,landShore:14,leaveDist:20,spacing:.95,again:8,
  mirrorEvery:[24,46],mirrorFor:[8,14],mirrorAhead:14,mirrorUp:8.5},
 sound:{master:.75,surf:.055,tide:.13,moan:.12,rise:.17,wings:.09,thump:.5}
}
const {sin,cos,min,max,hypot,exp,abs,atan2,PI,sqrt}=Math,TAU=2*PI
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const turn=(a,b)=>{const d=(b-a)%TAU;return d>PI?d-TAU:d<-PI?d+TAU:d}
const pick=([a,b])=>a+Math.random()*(b-a)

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

// Local +y is up, local +z is inland, origin at the root.
// userData.bend(angles,sway,floor): lay the arm along a list of angles from
// vertical. floor(x,z) gives the lowest local y allowed there.
// userData.foam: the disturbed water around the root (positioned by the rules).
function buildArm(T){
 const A=TUNE.arm,{rings:R,sides:K}=A,arm=new T.Group()
 const radius=s=>A.tip+(A.base-A.tip)*(1-s)**1.15
 // Mottled skin, shared by colour and bump.
 const size=64,skin=new Uint8Array(size*size*4)
 let seed=9176
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<size*size;i++){
  const u=i%size/size*TAU,v=Math.floor(i/size)/size*TAU
  const g=175+34*sin(3*u+2*sin(2*v))*cos(4*v+sin(3*u))+46*(rnd()-.5)
  skin[i*4]=skin[i*4+1]=skin[i*4+2]=g;skin[i*4+3]=255
 }
 const map=new T.DataTexture(skin,size,size)
 map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.repeat.set(2,9);map.needsUpdate=true

 const count=(R+1)*(K+1),geo=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const nor=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const uv=new Float32Array(count*2),col=new Float32Array(count*3),index=[]
 const top=new T.Color(0x38262a),mid=new T.Color(0x6d4d4b),under=new T.Color(0xc9b5a0),c=new T.Color()
 for(let j=0;j<=R;j++)for(let k=0;k<=K;k++){
  const i=j*(K+1)+k,a=k/K*TAU,face=cos(a)+.12*sin(j*1.3+k)
  uv[i*2]=k/K;uv[i*2+1]=j/R
  c.copy(top).lerp(mid,smooth(-.5,.25,face)).lerp(under,smooth(.3,.75,face))
  col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b
  if(j<R&&k<K){const n=i+K+1;index.push(i,i+1,n,i+1,n+1,n)}
 }
 geo.setAttribute('position',pos);geo.setAttribute('normal',nor)
 geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setAttribute('color',new T.BufferAttribute(col,3));geo.setIndex(index)
 const flesh=new T.Mesh(geo,new T.MeshPhongMaterial({vertexColors:true,map,bumpMap:map,bumpScale:.6,specular:0xa9b4b2,shininess:70}))
 flesh.frustumCulled=false;arm.add(flesh)

 // One sucker: a raised pale rim round a dark cup, opening along +y.
 const cup=new T.LatheGeometry([[.92,-.55],[1.04,.08],[.9,.3],[.7,.24],[.5,.12],[.36,.08],[.22,.06],[0,.04]].map(p=>new T.Vector2(...p)),16)
 const cp=cup.attributes.position,cc=new Float32Array(cp.count*3)
 const rim=new T.Color(0xe2d3bd),hole=new T.Color(0x2a1715)
 for(let i=0;i<cp.count;i++){
  c.copy(hole).lerp(rim,smooth(.3,.62,hypot(cp.getX(i),cp.getZ(i))))
  cc[i*3]=c.r;cc[i*3+1]=c.g;cc[i*3+2]=c.b
 }
 cup.setAttribute('color',new T.BufferAttribute(cc,3))
 const N=A.suckers*2,suckers=new T.InstancedMesh(cup,new T.MeshPhongMaterial({vertexColors:true,specular:0xc4cac6,shininess:95}),N)
 suckers.instanceMatrix.setUsage(T.DynamicDrawUsage);suckers.frustumCulled=false;arm.add(suckers)

 // Broken water where it comes through the surface.
 const foam=new T.Mesh(new T.PlaneGeometry(9,9,9,9).rotateX(-PI/2),waterMaterial(T,`
 void main(){
  vec2 p=(q-.5)*9.;float r=length(p),n=noise(p*2.2+vec2(0.,time*.9)),f=noise(p*7.-time);
  float ring=(1.-smoothstep(.0,.9,abs(r-1.5-.35*sin(time*2.1)+(n-.5))))+.5*(1.-smoothstep(0.,.45,abs(r-3.1+.7*(n-.5))));
  finish(vec3(.4,.46,.45),ring*(.3+.7*f)*strength*(1.-smoothstep(3.6,4.4,r)));
 }`))
 foam.frustumCulled=false;foam.renderOrder=2;arm.userData.foam=foam

 const centre=new Float32Array((R+1)*3),P=pos.array,Q=nor.array,m=new T.Matrix4(),e=m.elements
 // Orthonormal frame at ring j: t along, u toward the suckers, s sideways.
 let tx,ty,tz,ux,uy,uz,sx,sy,sz
 function frameAt(j){
  const a=max(0,j-1)*3,b=min(R,j+1)*3
  tx=centre[b]-centre[a];ty=centre[b+1]-centre[a+1];tz=centre[b+2]-centre[a+2]
  let l=hypot(tx,ty,tz)||1;tx/=l;ty/=l;tz/=l
  ux=0;uy=-tz;uz=ty;l=hypot(uy,uz)||1;uy/=l;uz/=l
  sx=ty*uz-tz*uy;sy=tz*ux-tx*uz;sz=tx*uy-ty*ux
 }
 arm.userData.bend=(angles,sway,floor)=>{
  const seg=A.length/R,last=angles.length-1
  let x=0,y=0,z=0
  for(let j=0;j<=R;j++){
   const s=j/R,f=s*last,i=min(last-1,Math.floor(f)),th=angles[i]+(angles[i+1]-angles[i])*(f-i)
   if(j){y+=cos(th)*seg;z+=sin(th)*seg;x=sway*s*s+.35*s*sin(s*7+sway*2)}
   centre[j*3]=x;centre[j*3+1]=max(y,floor(x,z)+radius(s)*.7);centre[j*3+2]=z
  }
  for(let j=0;j<=R;j++){
   frameAt(j)
   const s=j/R,r=radius(s),o=j*3
   for(let k=0;k<=K;k++){
    const a=k/K*TAU,ca=cos(a),sa=sin(a),i=(j*(K+1)+k)*3
    const w=r*(1+.05*sin(j*.9+2*sin(a))+.03*sin(3*a+j*2.1))
    const nx=ux*ca+sx*sa,ny=uy*ca+sy*sa,nz=uz*ca+sz*sa
    Q[i]=nx;Q[i+1]=ny;Q[i+2]=nz
    P[i]=centre[o]+w*(nx-.16*ux*ca);P[i+1]=centre[o+1]+w*(ny-.16*uy*ca);P[i+2]=centre[o+2]+w*(nz-.16*uz*ca)
   }
  }
  for(let n=0;n<N;n++){
   // Two staggered rows, crowding and shrinking toward the tip.
   const side=n%2?1:-1,s=.16+.82*(1-(1-(n+.5)/N)**1.35),f=s*R,j=min(R-1,Math.floor(f)),g=f-j
   frameAt(j)
   const r=radius(s),a=side*.5,ca=cos(a),sa=sin(a),k=r*.3,o=j*3
   const nx=ux*ca+sx*sa,ny=uy*ca+sy*sa,nz=uz*ca+sz*sa
   const bx=ny*tz-nz*ty,by=nz*tx-nx*tz,bz=nx*ty-ny*tx
   e[0]=bx*k;e[1]=by*k;e[2]=bz*k;e[4]=nx*k;e[5]=ny*k;e[6]=nz*k;e[8]=tx*k;e[9]=ty*k;e[10]=tz*k
   for(let q=0;q<3;q++){
    const d=q===0?nx:q===1?ny:nz
    e[12+q]=centre[o+q]+(centre[o+3+q]-centre[o+q])*g+d*r*.97
   }
   suckers.setMatrixAt(n,m)
  }
  pos.needsUpdate=nor.needsUpdate=suckers.instanceMatrix.needsUpdate=true
 }
 return arm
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

function sounds(){
 const G=TUNE.sound,AC=globalThis.AudioContext||globalThis.webkitAudioContext
 let ac,master,surf,surfTone,pan,moan,rise,riseOsc,wings,wingTone,last=0
 function start(){
  if(ac||!AC)return
  ac=new AC()
  const gain=(v,to)=>{const g=ac.createGain();g.gain.value=v;g.connect(to);return g}
  const osc=(type,f,to)=>{const o=ac.createOscillator();o.type=type;o.frequency.value=f;o.connect(to);o.start();return o}
  master=gain(0,ac.destination)
  const buf=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate),d=buf.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  const noise=ac.createBufferSource();noise.buffer=buf;noise.loop=true
  pan=ac.createStereoPanner?.();if(pan)pan.connect(master)
  surf=gain(0,pan||master);surfTone=ac.createBiquadFilter();surfTone.frequency.value=420
  noise.connect(surfTone).connect(surf)
  wings=gain(0,master);wingTone=ac.createBiquadFilter();wingTone.type='bandpass';wingTone.frequency.value=520;wingTone.Q.value=.8
  noise.connect(wingTone).connect(wings);noise.start()
  moan=gain(0,master)
  const low=ac.createBiquadFilter();low.frequency.value=170;low.connect(moan)
  osc('sawtooth',41,low);osc('sawtooth',43.1,low);osc('triangle',81,gain(.5,low))
  rise=gain(0,master);riseOsc=osc('triangle',40,rise)
  // The pause menu stops the frame loop, so nothing else would silence this.
  setInterval(()=>{if(ac.state==='running'&&performance.now()-last>300)ac.suspend()},150)
 }
 if(globalThis.addEventListener&&AC){
  const once=()=>{start();removeEventListener('keydown',once);removeEventListener('pointerdown',once)}
  addEventListener('keydown',once);addEventListener('pointerdown',once)
 }
 const ease=(p,v,t)=>p.setTargetAtTime(v,ac.currentTime,t)
 return {
  update(quiet,near,tide,attention,side,warn,flap,t){
   if(!ac)return
   last=performance.now()
   if(ac.state==='suspended')ac.resume()
   ease(master.gain,quiet?0:G.master,quiet?.02:.2)
   if(quiet)return
   const wave=.55+.3*sin(t*.71)+.15*sin(t*1.13+1)
   ease(surf.gain,near*(G.surf+G.tide*tide)*wave,.25)
   ease(surfTone.frequency,380+260*wave+900*tide,.3)
   if(pan)ease(pan.pan,side*.7,.2)
   ease(moan.gain,G.moan*smooth(.2,.9,attention)*max(0,sin(t*.37)*.6+.4*sin(t*.23+2)+.25),.5)
   ease(rise.gain,warn<0?0:G.rise*(.25+.75*warn),.08)
   ease(riseOsc.frequency,warn<0?40:40*2**(1.7*warn),.05)
   ease(wings.gain,G.wings*flap,.025)
  },
  thump(){
   if(!ac)return
   const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain()
   o.frequency.setValueAtTime(78,t);o.frequency.exponentialRampToValueAtTime(24,t+.5)
   g.gain.setValueAtTime(TUNE.sound.thump,t);g.gain.exponentialRampToValueAtTime(.001,t+.75)
   o.connect(g).connect(master);o.start();o.stop(t+.8)
  }
 }
}

// ---------------------------------------------------------------- rules

export function create(ctx){
 const {T,scene,ground,player,torch}=ctx
 const S=TUNE.shore,N=TUNE.attention,W=TUNE.wake,E=TUNE.tide,A=TUNE.arm,B=TUNE.birds
 const wake=buildWake(T),tide=buildTide(T),arm=buildArm(T),foam=arm.userData.foam,audio=sounds()
 scene.add(wake,tide,arm,foam)
 // state is returned for debugging; nothing in the game reads it.
 const state={attention:0,shore:99,phase:'idle',reach:0,wet:false,safeAt:A.grace,birds:'fly'}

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
  const a=state.attention,busy=state.phase!=='idle',dt=s.dt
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
  const live=state.phase==='idle'||state.phase==='rear'
  const want=live&&shore.d<N.band&&!s.top?E.reach*smooth(E.from,E.full,state.attention):0
  state.reach+=clamp(want-state.reach,-E.speed*s.dt,E.speed*s.dt)
  state.wet=state.phase==='idle'&&state.reach>.4&&shore.d<state.reach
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

 // -- the arm
 const bend=new Float32Array(A.rear.length),HIDE=-A.length-2
 let at=0,armWait=0,ax=0,az=0,ay=HIDE,nx=0,nz=1,warm=4,rootOut=A.offshore
 const cosY=()=>nz,sinY=()=>nx // arm.rotation.y=atan2(inland x, inland z)
 // Local floor for the arm: keeps it on top of the sand instead of through it.
 function floor(x,z){
  const c=cosY(),n=sinY()
  return ground(ax+x*c+z*n,az-x*n+z*c)-ay
 }
 function setPhase(p){state.phase=p;at=0;armWait=0}
 function lethal(s){return !ctx.burnMode&&!s.top&&!s.won&&!(s.dead>0)&&s.elapsed>=max(state.safeAt,ctx.shared?.safeUntil||0)}
 function reachOut(s){
  const dt=s.dt
  if(state.phase==='idle'){
   if(warm>0){arm.visible=foam.visible=true;arm.position.y=-60;foam.material.uniforms.strength.value=0;warm--;return}
   arm.visible=foam.visible=false
   if(state.attention>=A.at&&shore.d<A.band&&lethal(s)){
    findShore()
    if(shore.d>=A.band)return
    sx=shore.nx;sz=shore.nz;sd=shore.d
    setPhase('rear');rootOut=A.offshore
    nx=-sx;nz=-sz;ax=shore.x+sx*rootOut;az=shore.z+sz*rootOut
    ctx.say('Get away from the water.')
    scatterBirds()
   }else return
  }
  at+=dt
  const p=state.phase
  if((p==='rear'||p==='fall')&&(s.top||s.won)){setPhase('back');state.attention=A.after;return}
  let rear=1,slam=0,lift=1
  if(p==='rear'||p==='fall'){
   state.attention=1
   // The root slides along the coast to stay in front of the player.
   if(sd<90){
    const gx=player.x+sx*(sd+rootOut)-ax,gz=player.z+sz*(sd+rootOut)-az,l=hypot(gx,gz)
    if(l>.001){const k=min(1,A.follow*dt/l);ax+=gx*k;az+=gz*k}
    nx=-sx;nz=-sz
   }
  }
  if(p==='rear'){
   lift=1-(1-clamp(at/A.rise))**3
   rear=.45+.55*smooth(0,A.rise,at)+.16*smooth(A.warn-.7,A.warn,at)
   if(at>=A.warn)setPhase('fall')
  }else if(p==='fall'){
   slam=clamp(at/A.fall)**2.2;rear=1.16
   if(at>=A.fall){
    slam=1;armWait=0
    findShore()
    audio.thump()
    setPhase('hold');state.attention=A.after
    if(shore.d<A.kill&&lethal(s))ctx.kill('The sea wanted me near it.')
   }
  }else if(p==='hold'){
   slam=1;if(at>=A.hold)setPhase('back')
  }else if(p==='back'){
   const k=smooth(0,1,at/A.back)
   slam=1-.35*k;lift=1-k*k
   ax-=nx*3.2*dt;az-=nz*3.2*dt // dragged out to sea as it sinks
   if(at>=A.back){setPhase('idle');arm.visible=foam.visible=false;return}
  }
  ay=-A.depth+(HIDE+A.depth)*(1-lift)
  arm.visible=foam.visible=true
  arm.position.set(ax,ay,az);arm.rotation.y=atan2(nx,nz)
  foam.position.set(ax,0,az)
  foam.material.uniforms.strength.value=clamp(lift*1.6)*(p==='hold'?1:.8)
  if((armWait-=dt)>0)return
  armWait=1/A.hz
  const t=s.elapsed
  for(let i=0;i<bend.length;i++){
   const f=i/(bend.length-1),r=A.rear[i]*rear+.1*f*sin(t*1.7-f*5)
   bend[i]=r+(A.slam[i]-r)*slam
  }
  arm.userData.bend(bend,(1-slam)*.9*sin(t*.8),floor)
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
  state.attention=0;state.reach=0;state.wet=false;state.phase='idle';state.safeAt=s.elapsed+A.grace
  w.vis=w.move=0;w.placed=false;wake.visible=tide.visible=arm.visible=foam.visible=false
  at=shoreWait=tideWait=armWait=0;sd=99;ay=HIDE
  findShore();regroup()
 }
 function water(u){
  // The sea is animated from the frame clock, not from elapsed.
  u.time.value=performance.now()*.001
  if(scene.fog){u.density.value=scene.fog.density??.014;u.haze.value.copy(scene.fog.color)}
 }

 let take=null
 return {state,update(s){
  if(s.take!==take){take=s.take;reset(s)}
  if(s.dead>0){audio.update(true);return}
  if((shoreWait-=s.dt)<=0){shoreWait=S.every;findShore()}
  easeShore(s.dt)
  if(state.phase==='idle')attend(s)
  flood(s)
  reachOut(s)
  swim(s)
  fly(s)
  water(wu);water(foam.material.uniforms)
  const a=state.attention
  if(ctx.shared&&a>N.threatFrom)ctx.shared.threat=max(ctx.shared.threat||0,a*N.threat)
  const p=state.phase,warn=p==='rear'?at/A.warn:p==='fall'?1:-1
  audio.update(s.muted||s.dead>0,s.top?0:smooth(30,2,sd),state.reach/E.reach,a,
   cos(s.yaw)*sx-sin(s.yaw)*sz,warn,flock.flap,s.elapsed)
 }}
}
