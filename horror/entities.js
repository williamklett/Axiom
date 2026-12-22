// Three hunters from design/07-enemies.md. None of them hates you: each obeys
// one law, and the law that explains it also beats it.
//   THE WAVER    takes the dark. Keep away, or hold the torch on it until it stops.
//   THE BATHERS  keep you here by looking. Unwatched, they come nearer.
//   THE USHER    stands where you are certain to go. Turn aside at the last moment.
const {sin,cos,hypot,atan2,PI,max,min,abs,exp,floor,random}=Math

// Everything worth tuning. Seconds, metres, metres per second. Speeds are written
// for a 3.9 m/s walk and a 7 m/s sprint; create() scales them to the real walker.
export const TUNE={
 grace:60,
 waver:{wake:100,wakeNear:28,slow:2.5,fast:3.3,follow:.5,stand:2.4,near:5.5,ash:5,cool:.7,minSpawn:28,chase:35,tire:25,back:80,
  reach:12,wind:1.6,accel:5,charge:9,grab:1.5,warning:4.5,chargeTime:7,     // dark: wind-up, then the charge
  beamRange:14,hold:3,holdStep:.5,holdMax:4.5,point:1.1,lunge:.4,burst:1.6}, // light: stopped, then finished
 bathers:{enter:22,leave:25,visit:170,rest:140,arc:14,notice:1,warn:1,last:6,kill:11,recover:2,
  every:.9,pace:.64,touch:1.7,gaze:12,close:1.6,wake:.7},
 usher:{first:130,gap:24,minGap:8,warn:5,touch:1.1,step:1.5,turnFrom:5,turnSin:.42,shrink:.85,
  lost:.45,miss:2.6,idle:1,walk:1.6,accel:1.1,rush:5.5,keep:1.3,
  patience:3,hunt:2.5,huntTime:14,life:45,rest:120,erased:100}
}

const clamp=(x,a=0,b=1)=>max(a,min(x,b))
const ease=(k,dt)=>1-exp(-k*dt)

export function create(ctx){
 const {T,scene,cam,ground,player,torch,blockers,burnMode}=ctx
 const k=ctx.speeds?.k??1,stroll=(ctx.speeds?.walk??3.9)/3.9 // how much slower the player sprints, and walks
 const scaled=(o,...names)=>{o={...o};for(const n of names)o[n]*=k;return o}
 const W=scaled({...TUNE.waver,start:3},'slow','fast','start','accel','charge'),B=TUNE.bathers
 const U=scaled(TUNE.usher,'walk','accel','rush','hunt')
 const add=(parent,geo,mat,x=0,y=0,z=0)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m}
 let take=-1,clock=0,armed=false          // armed: this frame may hurt the player
 let px=player.x,pz=player.z,vx=0,vz=0,v=0 // measured motion, smoothed

 // --- What the camera and torch can see. Results land in `eye`, no allocation.
 const eye={d:0,seen:false,lit:false,pan:0}
 let sy=0,cy=1,sp=0,cp=1,tanV=.69,tanH=1.2
 function aim(x,y,z){
  const dx=x-player.x,dy=y-player.y-1.61,dz=z-player.z
  const f=-dx*sy-dz*cy,side=dx*cy-dz*sy,depth=f*cp+dy*sp,up=dy*cp-f*sp
  eye.d=hypot(dx,dz);eye.pan=clamp(side/(eye.d+.5),-1,1)
  eye.seen=depth>.1&&abs(side)<depth*tanH+.2&&abs(up)<depth*tanV+.5
  eye.lit=torch.visible&&depth>.1&&hypot(side,up)<depth*.25+.35
  return eye
 }
 // Optional shared channel from horror/index.js: hiding places and a threat level.
 const threat=k=>{const h=ctx.shared;if(h)h.threat=max(h.threat||0,clamp(k))}
 function sheltered(){
  const h=ctx.shared?.hides
  if(h)for(let i=0;i<h.length;i++)if(hypot(h[i].x-player.x,h[i].z-player.z)<h[i].r)return true
  return false
 }
 const dry=(x,z)=>ground(x,z)>.04
 // True when a person could walk straight from the player to (x,z).
 function open(x,z){
  if(!dry(x,z))return false
  const dx=x-player.x,dz=z-player.z,l2=dx*dx+dz*dz||1
  for(let i=0;i<blockers.length;i++){
   const b=blockers[i],k=clamp(((b[0]-player.x)*dx+(b[1]-player.z)*dz)/l2)
   if(hypot(player.x+dx*k-b[0],player.z+dz*k-b[1])<b[2]+.3)return false
  }
  return true
 }

 // --- Sound. Everything is a few permanent nodes whose gains we move.
 let au=null
 function wakeAudio(){
  if(au){if(au.c.state==='suspended')au.c.resume();return}
  const AC=globalThis.AudioContext||globalThis.webkitAudioContext
  if(!AC)return
  const c=new AC(),master=c.createGain();master.gain.value=0;master.connect(c.destination)
  const buf=c.createBuffer(1,c.sampleRate*3,c.sampleRate),data=buf.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=random()*2-1
  const noise=c.createBufferSource();noise.buffer=buf;noise.loop=true;noise.start()
  const voice=(src,type,freq,q)=>{ // source -> filter -> gain -> pan -> master
   const g=c.createGain(),p=c.createStereoPanner();g.gain.value=0
   if(type){const f=c.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;src.connect(f).connect(g)}
   else src.connect(g)
   g.connect(p).connect(master);return {g:g.gain,p:p.pan,t:-1}
  }
  const osc=(type,freq)=>{const o=c.createOscillator();o.type=type;o.frequency.value=freq;o.start();return o}
  const knockO=osc('sine',120),thinO=osc('triangle',610),subO=osc('sine',46)
  au={c,master:master.gain,slap:voice(noise,'bandpass',850,1.1),surf:voice(noise,'lowpass',430,.4),
   hiss:voice(noise,'highpass',2600,.5),roar:voice(noise,'lowpass',210,5),knock:voice(knockO),thin:voice(thinO),sub:voice(subO),
   on:false,at:-1,knockF:knockO.frequency,thinF:thinO.frequency}
 }
 addEventListener('keydown',wakeAudio);addEventListener('pointerdown',wakeAudio)
 // Ten updates a second is plenty, and keeps the browser's event lists short.
 function set(n,val,pan=0){
  if(!au)return false
  const t=au.c.currentTime,o=au[n]
  if(t<o.t+.1)return false
  o.t=t;o.g.setTargetAtTime(val,t,.09);o.p.setTargetAtTime(pan,t,.05);return true
 }
 function hit(n,val,pan,decay){
  if(!au)return
  const t=au.c.currentTime,g=au[n].g
  au[n].p.setTargetAtTime(pan,t,.01)
  g.cancelScheduledValues(t);g.setTargetAtTime(val,t,.006);g.setTargetAtTime(0,t+.04,decay)
 }
 function knock(freq,val,pan){if(au)au.knockF.setValueAtTime(freq,au.c.currentTime);hit('knock',val,pan,.09)}
 function masterLevel(on){
  if(!au)return
  // The second call is a dead man's switch: if frames stop (pause), so do we.
  const t=au.c.currentTime
  if(on===au.on&&t<au.at+.1)return
  au.on=on;au.at=t
  au.master.cancelScheduledValues(t)
  au.master.setTargetAtTime(on?.55:0,t,.04);au.master.setTargetAtTime(0,t+.4,.06)
 }

 // ======================================================= THE LOOK: shared kit
 // Everything from here to "1. THE WAVER" only builds and moves meshes. None of
 // it uses Math.random or touches a rule, so the hunters behave the same without it.
 let grainSeed=7341
 const grain=()=>((grainSeed=Math.imul(grainSeed,1664525)+1013904223>>>0)/4294967296)
 const lerp=(a,b,k)=>a+(b-a)*k,step=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
 const wet={value:0}                       // seconds, drives the water that runs down everything
 // Read a smooth curve through rows of [y,a,b,...]; column c at height y.
 function curve(rows,y,c){
  let i=0;while(i<rows.length-2&&y>rows[i+1][0])i++
  const a=rows[i],b=rows[i+1],p=rows[max(0,i-1)],n=rows[min(rows.length-1,i+2)],h=b[0]-a[0],t=clamp((y-a[0])/h)
  const ma=(b[c]-p[c])/(b[0]-p[0]||1)*h,mb=(n[c]-a[c])/(n[0]-a[0]||1)*h,t2=t*t,t3=t2*t
  return a[c]*(2*t3-3*t2+1)+ma*(t3-2*t2+t)+b[c]*(3*t2-2*t3)+mb*(t3-t2)
 }
 // A tiling pair of maps: normals, and [tone, roughness, runs of water].
 function surface(size,seed,shape){
  const L=[],tile=(n,k)=>{const g=new Float32Array(n*n);for(let i=0;i<g.length;i++)g[i]=grain();L[k]={n,g}}
  grainSeed=seed;[4,8,16,32,64,128].forEach(tile)
  const noise=(k,u,v)=>{
   const {n,g}=L[k],x=u*n,y=v*n,i=floor(x),j=floor(y);let f=x-i,h=y-j;f*=f*(3-2*f);h*=h*(3-2*h)
   const a=(i%n+n)%n,b=(a+1)%n,c=((j%n+n)%n)*n,d=(((j+1)%n+n)%n)*n
   return (g[a+c]*(1-f)+g[b+c]*f)*(1-h)+(g[a+d]*(1-f)+g[b+d]*f)*h
  }
  const H=new Float32Array(size*size),A=new Uint8Array(size*size*4),N=new Uint8Array(size*size*4),o=[0,0,0,0]
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   const k=i+j*size;shape(noise,i/size,j/size,o);H[k]=o[0]
   for(let c=0;c<3;c++)A[k*4+c]=255*clamp(o[c+1])
   A[k*4+3]=255
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   const dx=H[(i+1)%size+j*size]-H[(i+size-1)%size+j*size],dy=H[i+(j+1)%size*size]-H[i+(j+size-1)%size*size]
   const l=1/hypot(dx,dy,1),k=(i+j*size)*4
   N[k]=127.5-127.5*dx*l;N[k+1]=127.5-127.5*dy*l;N[k+2]=127.5+127.5*l;N[k+3]=255
  }
  const tex=d=>{const t=new T.DataTexture(d,size,size);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter
   t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
  return {normal:tex(N),data:tex(A)}
 }
 const oilskin=surface(256,911,(n,u,v,o)=>{ // buckled rubber: sharp creases, pinholes, long runs
  const warp=.06*n(1,u,v),r=1-abs(2*n(2,u+warp,v)-1),q=1-abs(2*n(3,u,v+warp)-1),fine=n(5,u,v)
  o[0]=2.2*r**9+1.1*q**8+.35*n(3,u,v)+.32*fine
  o[1]=.35+.5*n(1,u,v)+.3*n(3,u,v)*n(4,u,v)
  o[2]=.42+.5*n(2,u,v)*n(4,u,v)+.25*fine
  o[3]=n(2,u,v)*.6+n(3,u,v)*.4
 })
 const hide=surface(256,2207,(n,u,v,o)=>{ // drowned skin: pores, fine wrinkles across, blotches
  const w=1-abs(2*n(3,u*1,v*2)-1),b=n(1,u,v)*.6+n(2,u,v)*.4
  o[0]=.3*w**4+.8*n(4,u,v)+.45*n(5,u,v)+.8*n(2,u,v)
  o[1]=.25+.95*step(.3,.72,b)*(.75+.5*n(4,u,v))
  o[2]=.4+.45*n(3,u,v)+.3*n(5,u,v)
  o[3]=n(2,u,v)*.6+n(3,u,v)*.4
 })
 const linen=surface(256,3119,(n,u,v,o)=>{ // soaked sheet: weave, and creases that all run down
  const r=1-abs(2*n(3,u,v*.25)-1),q=1-abs(2*n(4,u,v*.25)-1)
  o[0]=1.5*r**7+.7*q**6+.22*sin(u*PI*256)*sin(v*PI*256)+.3*n(5,u,v)
  o[1]=.35+.6*n(1,u,v)*n(2,u,v)+.3*n(3,u,v*.25)
  o[2]=.5+.4*n(2,u,v)+.2*n(5,u,v)
  o[3]=n(2,u,v)*.6+n(3,u,v)*.4
 })
 // Wet physical material. `solid` meshes have no uv and are mapped from their own
 // rest position; `inner` darkens the back of cloth; `tear` lets the surface come apart.
 function skinOf(map,o){
  const {solid,uniforms,inner=1,tear,scale=.5,runs=1,head='',body='',vertHead='',vert='',...rest}=o
  if(!solid)rest.normalMap=map.normal,rest.roughnessMap=map.data
  const m=new T.MeshPhysicalMaterial({vertexColors:true,metalness:0,...rest})
  if(!solid)m.normalScale.setScalar(scale)
  m.onBeforeCompile=s=>{
   s.uniforms.brine={value:ctx.surfaces.lime};s.uniforms.wet=wet;s.uniforms.tear=tear||{value:0}
   if(solid){s.uniforms.wetN={value:map.normal};s.uniforms.wetD={value:map.data}}
   for(const k in uniforms)s.uniforms[k]=uniforms[k]
   s.vertexShader=`varying vec3 vRest,vRestN;\n${vertHead}\n`+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vRest=position;vRestN=normal;${vert}`)
   const read=solid?`float side=clamp(abs(vRestN.x)*1.5-abs(vRestN.z)*.8,0.,1.);
     vec2 ua=vRest.xy*2.1,ub=vRest.zy*2.1+.37;
     vec4 film=mix(texture2D(wetD,ua),texture2D(wetD,ub),side);
     vec2 run=mix(ua,ub,side)*.5;`:`vec4 film=texture2D(roughnessMap,vRoughnessMapUv);vec2 run=vRoughnessMapUv;`
   const data=solid?'wetD':'roughnessMap'
   s.fragmentShader=`varying vec3 vRest,vRestN;uniform sampler2D brine;uniform float wet,tear;
    ${solid?'uniform sampler2D wetN,wetD;uniform mat3 normalMatrix;':''}\n${head}\n`+s.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
     ${read}
     // Water: narrow sheets that slide down and leave the surface slick.
     float flow=texture2D(${data},vec2(run.x*2.6,run.y*.22+wet*.055)).b*.6+texture2D(${data},vec2(run.x*5.3+.4,run.y*.4+wet*.13)).b*.4;
     flow=smoothstep(.52,.68,flow)*${runs.toFixed(2)};
     if(tear>0.&&film.r*.55+film.b*.6<tear)discard;
     diffuseColor.rgb*=(.45+.95*film.r)*(1.-.3*flow)*mix(1.,.02,smoothstep(0.,.34,tear));
     if(!gl_FrontFacing)diffuseColor.rgb*=${inner.toFixed(2)};
     // Salt streaks stay attached to the fabric as it folds and falls.
     float tide=texture2D(brine,run*vec2(2.8,.64)).g;
     float salt=smoothstep(.15,.46,tide+.19*film.b);
     diffuseColor.rgb*=mix(vec3(.37,.47,.52),vec3(.97,.99,.96),salt);
     float gloss=1.16-.16*salt,shine=1.;${body}`)
    .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(clamp(roughness*(.55+.9*film.g),.05,1.),.16,flow*.8)*gloss;
     if(!gl_FrontFacing)roughnessFactor=1.;`)
    .replace('#include <clearcoat_normal_fragment_maps>',(solid?`
     vec2 na=texture2D(wetN,ua).xy*2.-1.,nb=texture2D(wetN,ub).xy*2.-1.;
     vec2 na2=texture2D(wetN,ua*3.7).xy*2.-1.;
     normal=normalize(normal+normalMatrix*(vec3(na.x*(1.-side),mix(na.y,nb.y,side),nb.x*side)+.6*vec3(na2,0.)*(1.-side))*${scale.toFixed(2)});`:'')+`
     #ifdef USE_CLEARCOAT
     clearcoatNormal=normalize(mix(clearcoatNormal,normal,.75));
     #endif`)
    .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
     #ifdef USE_CLEARCOAT
     material.clearcoat*=gl_FrontFacing?shine*gloss*(.35+.65*flow+.3*film.b)*(1.-.8*smoothstep(0.,.3,tear)):0.;
     #endif
     material.specularColor*=gl_FrontFacing?shine:.1;material.specularF90*=gl_FrontFacing?shine:.1;`)
  }
  m.customProgramCacheKey=()=>'hunter'+(solid?1:0)+inner+scale+runs+head+body+vert
  return m
 }
 // One BufferGeometry made of rows x columns patches; `wrap` closes the columns.
 function patches(list){
  let n=0,t=0;for(const p of list){p.o=n;n+=p.r*p.c;t+=(p.r-1)*(p.c-1)*6}
  const g=new T.BufferGeometry(),idx=new Uint16Array(t);let k=0
  for(const p of list)for(let i=0;i<p.r-1;i++)for(let j=0;j<p.c-1;j++){
   const a=p.o+i*p.c+j,b=a+p.c;idx[k++]=a;idx[k++]=a+1;idx[k++]=b;idx[k++]=a+1;idx[k++]=b+1;idx[k++]=b
  }
  const attr=(name,s)=>{const a=new T.BufferAttribute(new Float32Array(n*s),s);g.setAttribute(name,a);return a.array}
  const out={g,list,n,pos:attr('position',3),nor:attr('normal',3),col:attr('color',3),uv:attr('uv',2)}
  g.setIndex(new T.BufferAttribute(idx,1));return out
 }
 // Smooth normals straight from the lattice. No allocation.
 function relight(s,from=0){
  const P=s.pos,Q=s.nor
  for(let l=from;l<s.list.length;l++){
   const {o,r,c,wrap}=s.list[l]
   for(let i=0;i<r;i++)for(let j=0;j<c;j++){
    const k=(o+i*c+j)*3
    const j0=j?j-1:wrap?c-2:0,j1=j<c-1?j+1:wrap?1:j,i0=i?i-1:0,i1=i<r-1?i+1:i
    const a=(o+i*c+j0)*3,b=(o+i*c+j1)*3,d=(o+i0*c+j)*3,e=(o+i1*c+j)*3
    const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[e]-P[d],vy=P[e+1]-P[d+1],vz=P[e+2]-P[d+2]
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,q=hypot(nx,ny,nz)
    if(q>1e-12){Q[k]=nx/q;Q[k+1]=ny/q;Q[k+2]=nz/q}else if(i){Q[k]=Q[k-c*3];Q[k+1]=Q[k-c*3+1];Q[k+2]=Q[k-c*3+2]}
   }
  }
  s.g.attributes.position.needsUpdate=s.g.attributes.normal.needsUpdate=true
 }
 const paint=(s,k,r,g,b)=>{s.col[k*3]=r;s.col[k*3+1]=g;s.col[k*3+2]=b}
 // Soft ragged dot, for steam and ash; and the darkened, soaked sand under a body.
 const puffMap=(()=>{
  const c=document.createElement('canvas');c.width=c.height=64
  const g=c.getContext('2d');grainSeed=55
  for(let i=0;i<46;i++){
   const a=grain()*7,r=grain()**.8*20,x=32+cos(a)*r,y=32+sin(a)*r,w=5+grain()*9,f=g.createRadialGradient(x,y,0,x,y,w)
   f.addColorStop(0,'rgba(255,255,255,.3)');f.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=f;g.fillRect(x-w,y-w,w*2,w*2)
  }
  return new T.CanvasTexture(c)
 })()
 const stainMat=new T.MeshBasicMaterial({color:0x040505,map:puffMap,transparent:true,opacity:.85,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
 const stainGeo=new T.PlaneGeometry(2,2).rotateX(-PI/2)
 // Lie flat on whatever slope is at (x,z), inside a parent turned by `yaw`.
 const slope={x:0,z:0}
 function lean(x,z,yaw){
  const gx=(ground(x+.5,z)-ground(x-.5,z)),gz=(ground(x,z+.5)-ground(x,z-.5)),c=cos(yaw),q=sin(yaw)
  slope.x=gx*c-gz*q;slope.z=gx*q+gz*c;return slope
 }
 // Water dripping from a list of points. Each drop hangs, then falls.
 function drips(parent,n){
  const g=new T.BufferGeometry(),pos=new Float32Array(n*6),from=new Float32Array(n*4)
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  const m=new T.LineSegments(g,new T.LineBasicMaterial({color:0x8d9694,transparent:true,opacity:.3,depthWrite:false}))
  m.frustumCulled=false;parent.add(m)
  return {m,from,n,run(time,x=0,y=0,z=0){
   for(let i=0;i<n;i++){
    const k=i*6,h=from[i*4+1]-from[i*4+3],t=(time*.8+i*.618)%1*1.3,f=min(h,4.9*t*t),o=t<.02||f>=h?0:min(.12,.02+t*.16)
    pos[k]=pos[k+3]=x+from[i*4];pos[k+2]=pos[k+5]=z+from[i*4+2]
    pos[k+1]=y+from[i*4+1]-f;pos[k+4]=pos[k+1]+o
   }
   g.attributes.position.needsUpdate=true
  }}
 }

 // ======================================================== 1. THE WAVER
 // Far off: someone waving for help. Near: a raincoat full of arms. It takes
 // the dark. Within reach and with the torch off, it goes still, roars, and
 // charges faster than you can run. The beam stops it dead; hold the beam and
 // it is finished. Torch on but pointed elsewhere, standing near it burns you.
 //
 // MESH (restyle here). Must return: root; body (hidden when it bursts); legs[2]
 // pivoting at the hip; arms[] of {sh,el,side,p,w} hanging down -Y, front is +Z.
 // Also returned, for animateWaver only: the coat, the limbs inside it, the burst.
 function buildWaver(){
  const root=new T.Group(),body=new T.Group();scene.add(root);root.add(body)
  const tear={value:0}
  const coatMat=skinOf(oilskin,{side:T.DoubleSide,inner:.008,tear,scale:.3,roughness:.71,clearcoat:.23,clearcoatRoughness:.3,
   body:'shine=smoothstep(.0012,.006,vColor.g);'})
  const limbMat=skinOf(hide,{tear,scale:.6,roughness:.59,clearcoat:.51,clearcoatRoughness:.16})

  // The coat: hem to collar, a short storm cape over the shoulders, a deep hood.
  const slump=y=>.1*max(0,(y-.85)/.95)**1.7                       // it leans toward you
  const cut=[[.2,.335,.285],[.6,.28,.235],[.98,.222,.178],[1.2,.212,.16],[1.35,.215,.142],[1.43,.19,.122],[1.48,.13,.1],[1.52,.092,.086],[1.57,.082,.082]]
  const cape=[[1.14,.292,.2],[1.26,.287,.186],[1.36,.268,.17],[1.43,.222,.148],[1.48,.158,.122],[1.53,.108,.1],[1.57,.094,.092]]
  const R1=42,C1=66,R2=9,C2=54,R3=20,C3=36
  const s=patches([{r:R1,c:C1},{r:R2,c:C2},{r:R3,c:C3,wrap:true}])
  const rest=new Float32Array(s.n*3),ang=new Float32Array(s.n),tag=new Float32Array(s.n) // tag: 1 coat, 2 cape, 3 hood
  const put=(k,x,y,z,a,t,u,v)=>{rest[k*3]=x;rest[k*3+1]=y;rest[k*3+2]=z;ang[k]=a;tag[k]=t;s.uv[k*2]=u;s.uv[k*2+1]=v}
  // Round crests, pinched valleys; folds merge as they climb toward the shoulders.
  const fold=(a,n,q)=>abs(sin(a*n*.5+q))-.64
  const ring=(rows,y,a,out)=>{ // a point on a body-shaped cross-section
   const c=cos(a),q=sin(a),e=.86
   out.x=curve(rows,y,1)*Math.sign(q)*abs(q)**e;out.z=curve(rows,y,2)*Math.sign(c)*abs(c)**e
  }
  const o={x:0,z:0}
  for(let i=0;i<R1;i++)for(let j=0;j<C1;j++){
   const t=max(0,i-1)/(R1-2),a=j/(C1-1)*PI*2,hem=.035*sin(a*2+.6)+.022*sin(a*5+1)+.015*sin(a*11)
   let y=lerp(.21+hem,1.57,t**1.04);if(!i)y+=.03
   ring(cut,y,a,o)
   const p=clamp((1.42-y)/1),deep=.012+.05*p**1.15
   const f=fold(a,8,.45*sin(y*2.1)+.3)*deep*(.8+.5*sin(a*3+1))+fold(a,13,1.4+sin(y*2.6+a)*.3)*deep*.5*step(1.3,.8,y)
    +.0045*sin(y*31+2.4*sin(a*2+.5)+a*3)*step(.75,1,y)*step(1.4,1.15,y)
   const g=1+(f-(i?0:.012))/hypot(o.x,o.z)
   put(s.list[0].o+i*C1+j,o.x*g,y,o.z*g+slump(y),a,1,a*.6,y*1.7)
  }
  for(let i=0;i<R2;i++)for(let j=0;j<C2;j++){
   const t=max(0,i-1)/(R2-2),a=.015+j/(C2-1)*(PI*2-.03),low=1.17+.03*cos(a*2)+.014*sin(a*7+2)-.03*cos(a)
   let y=lerp(low,1.57,t);if(!i)y+=.016
   ring(cape,y,a,o)
   const f=fold(a,7,.8+sin(y*4)*.3)*.024*(1-t)**.7,g=1+(f-(i?0:.01))/hypot(o.x,o.z)
   put(s.list[1].o+i*C2+j,o.x*g,y,o.z*g+slump(y),a,2,a*.7+3,y*1.7)
  }
  // Hood rows run from deep inside, out over the rim, and back to the crown.
  const prof=[[-.04,.7],[.0,.78],[.04,.84],[.08,.89],[.115,.93],[.142,.955],[.15,.975],[.142,1.0]]
  for(let i=0;i<R3;i++)for(let j=0;j<C3;j++){
   const f=j/(C3-1)*PI*2-PI,top=cos(f),q=sin(f)           // 0 is the peak, +-PI the throat
   let z,r
   if(i<8)[z,r]=prof[i]
   else{const t=(i-7)/(R3-8),b=t*PI/2;z=.13-.31*sin(b);r=1.01*cos(b)**.62+.09*sin(b*2)}
   const drape=.016*fold(f,13,.4+i*.05)*clamp((i-6)/6)*(1.1-top)+.006*sin(i*1.3+f*4)*clamp((i-7)/4)
   r+=drape/.15
   const rim=clamp(1-abs(z-.15)/.2)
   // The opening is a tall drop, drawn shut at the throat; the peak hangs over it.
   const low=top<0?top*top:0,sag=.012*sin(f*3+1)+.008*sin(f*7)
   let x=q*.142*r*(1-.1*top-.5*low*rim),y=top*(top>0?.168:.17)*r-.03*rim*max(0,top)**2+rim*sag-.03*clamp(-z/.18),w=z*.98+rim*(.085*max(0,top)-.05*low+sag)
   // Head bowed, and a little to one side, as if listening.
   const cp=cos(.2),sp=sin(.2);[y,w]=[y*cp-w*sp,w*cp+y*sp];[x,y]=[x*.995+y*.1,y*.995-x*.1]
   put(s.list[2].o+i*C3+j,x+.006,y+1.678,w+.04+slump(1.6),f,3,f*.5+1,z*1.9+4)
  }
  grainSeed=77
  for(let k=0;k<s.n;k++){ // dulled ochre, going green and black where it drags in the wet
   const y=rest[k*3+1],a=ang[k],n=.5+.5*sin(a*5+y*9+2*sin(a*3)),low=step(1.25,.42,y+.14*n),salt=clamp(1-abs(y-.93-.05*n-.02*sin(a*9))/.018)
   let r=lerp(.05,.008,low),g=lerp(.039,.011,low),b=lerp(.016,.009,low)
   const age=(.72+.28*n)*(tag[k]===1?1-.7*step(.86,1.12,y)*step(1.3,1.18,y):1)
   r=(r+salt*.03)*age;g=(g+salt*.03)*age;b=(b+salt*.027)*age
   if(tag[k]===3){const i=floor((k-s.list[2].o)/C3),d=i<6?.012+.05*(i/6)**3:1;r*=d;g*=d;b*=d}
   paint(s,k,r,g,b)
  }
  s.pos.set(rest);relight(s)
  const coat=new T.Mesh(s.g,coatMat);coat.frustumCulled=false;body.add(coat)
  const hollow=add(body,new T.SphereGeometry(1,20,14),new T.MeshBasicMaterial({color:0x000000}),0,1.665,slump(1.6)+.035)
  hollow.scale.set(.112,.14,.09);hollow.rotation.x=.2

  // Sleeves: two rigid pieces each, soft at the elbow, so a far arm costs nothing.
  const arms=[],legs=[]
  function sleeve(len,rows,seed,open){
   const p=patches(open?[{r:15,c:17,wrap:true},{r:7,c:9,wrap:true},{r:7,c:9,wrap:true},{r:7,c:9,wrap:true}]:[{r:15,c:17,wrap:true}])
   for(let i=0;i<15;i++)for(let j=0;j<17;j++){
    // Rows climb from the cuff (or elbow) to the top. The first two turn the cuff inside.
    const t=open?max(0,i-2)/12:i/14,a=j/16*PI*2,k=i*17+j,y=-len*(1-t),bend=clamp(1-abs(t-(open?1:0))*2.6)
    let r=curve(rows,t,1)+.013*(abs(sin(t*13+1.3*sin(a+seed)+a*.5))-.6)*(.3+bend)+.007*(abs(sin(a*2.5+seed+t*2))-.6)
    if(open&&i<2)r*=.72+.12*i
    p.pos[k*3]=sin(a)*r;p.pos[k*3+1]=y+(open&&i<2?.05-.02*i:0)+(open&&i===2?.008*sin(a*2+seed):0);p.pos[k*3+2]=cos(a)*r*.92
    p.uv[k*2]=a*.22+seed;p.uv[k*2+1]=y*1.7
    const d=(open&&i<2?.08:1)*(.75+.25*sin(a*3+t*7+seed)),low=open?step(.5,0,t):0
    paint(p,k,lerp(.05,.016,low)*d,lerp(.039,.017,low)*d,lerp(.016,.012,low)*d)
   }
   for(let l=1;l<p.list.length;l++)for(let i=0;i<7;i++)for(let j=0;j<9;j++){ // what passes, far off, for a hand
    const t=i/6,a=j/8*PI*2,k=p.list[l].o+i*9+j,q=(l-2)*.028,r=.026*(1-t)**.6+.002
    p.pos[k*3]=q*(1+t*.9)-sin(a)*r;p.pos[k*3+1]=-len+.04-t*(.16-.022*abs(l-2));p.pos[k*3+2]=cos(a)*r+.03*t*t
    p.uv[k*2]=a*.1;p.uv[k*2+1]=t*.3;paint(p,k,.085,.08,.07)
   }
   relight(p);return p.g
  }
  const upRow=[[0,.066],[.35,.074],[.8,.09],[1,.082]],loRow=[[0,.086],[.3,.074],[1,.066]]
  for(let i=0;i<2;i++){ // 0 is the arm that waves
   const side=i?1:-1,sh=new T.Group(),el=new T.Group()
   sh.position.set(side*.2,1.395,.035);el.position.y=-.29;sh.add(el);body.add(sh)
   add(sh,sleeve(.33,upRow,1+i*2,false),coatMat);add(el,sleeve(.3,loRow,2+i*3,true),coatMat)
   arms.push({sh,el,side,p:i*2.399,w:5.6+1.17*i,lx:0,lz:0,le:0,lex:0})
  }
  // Rubber boots, and the dark that fills them.
  const bootProf=[[-.02,.1,-.02,.036],[.0,.1,-.02,.05],[.12,.09,.0,.05]]
  const bp=patches([{r:18,c:15,wrap:true}])
  for(let i=0;i<18;i++)for(let j=0;j<15;j++){
   const a=j/14*PI*2,k=i*15+j,t=i/17
   let x,y,z,r
   if(i<8){ // sole and foot, a tube from toe to heel
    const u=i/7;r=(.043+.011*sin(min(1,u*1.5)*PI*.5))*(i?1:.2);z=lerp(.185,.03,u);y=-.6+r*.9;x=sin(a)*r*1.08
    const c=cos(a);z+=0;y+=c*r*(c<0?.72:.95);z+=u*u*c*.03
   }else{const u=(i-8)/9;r=lerp(.05,.068,u)+.004*sin(u*9+a*2);x=sin(a)*r;y=lerp(-.55,-.0,u);z=cos(a)*r+.0;if(i<10){z-=0}}
   bp.pos[k*3]=x;bp.pos[k*3+1]=y;bp.pos[k*3+2]=z
   bp.uv[k*2]=a*.2;bp.uv[k*2+1]=t;const d=.7+.3*sin(a*2+t*9);paint(bp,k,.008*d,.0095*d,.008*d)
  }
  relight(bp)
  for(const x of [-.105,.105]){const l=add(body,bp.g,coatMat,x,.62,.0);l.rotation.y=x*1.6;legs.push(l)}

  // The arms of the thing inside: 7 through the seam, 2 down the sleeves.
  const L=9,RR=25,CC=11
  const f=patches(Array.from({length:L},()=>({r:RR,c:CC,wrap:true})))
  for(let l=0;l<L;l++)for(let i=0;i<RR;i++)for(let j=0;j<CC;j++){
   const k=l*RR*CC+i*CC+j,a=j/(CC-1)*PI*2,t=i/(RR-1),u=step(-.45,-.85,cos(a)),n=.65+.35*sin(i*1.9+l*2+3*sin(a+l)),d=(.35+.65*step(0,.25,t))
   // mauve-brown back, spotted; pale sucker side
   paint(f,k,lerp(.026*n,.105,u)*d,lerp(.016*n,.082,u)*d,lerp(.018*n,.07,u)*d)
   f.uv[k*2]=a*.09+l*.3;f.uv[k*2+1]=t*1.6
  }
  const limbs=new T.Mesh(f.g,limbMat);limbs.frustumCulled=false;body.add(limbs)
  const cup=new T.LatheGeometry([[1.05,-.3],[.98,.36],[.5,.3],[0,-.1]].map(p=>new T.Vector2(...p)),8)
  const cc=new Float32Array(cup.attributes.position.count*3)
  for(let i=0;i<cc.length/3;i++){const r=hypot(cup.attributes.position.getX(i),cup.attributes.position.getZ(i)),d=r<.3?.08:r<.8?.6:r<1?1.1:.7;cc[i*3]=.17*d;cc[i*3+1]=.145*d;cc[i*3+2]=.12*d}
  cup.setAttribute('color',new T.BufferAttribute(cc,3))
  const S=16,cups=new T.InstancedMesh(cup,limbMat,L*S);cups.frustumCulled=false;body.add(cups)
  const limb=[]
  const fan=[-2.75,.25,-1.95,-1.1,2.85,-.35,-1.55]
  for(let i=0;i<L;i++)limb.push({ // eased pose: base bend, mid bend, tip curl, length, sag
   i,a:i<7?fan[i]:0,y:i<7?[1.2,1.24,.86,.92,1.02,1.06,.7][i]:0,x:i<7?[-.035,.04,-.03,.03,-.04,.04,0][i]:0,
   L:i<7?[1.02,.96,1.18,1.12,.9,1.0,.86][i]:.62,r:i<7?[.05,.046,.056,.053,.043,.048,.045][i]:.034,p:i*2.399,w:.62+.17*(i*3%4),
   b:0,m:0,c:0,len:0,g:0,q:0,go:0})
  // Three weights that share the bend out along a limb; each sums to one.
  const bends=[[],[],[]]
  for(let i=1;i<RR;i++){const t=i/(RR-1);bends[0].push(step(.12,.22,t)*step(.46,.3,t));bends[1].push(step(.4,.55,t)*step(.85,.65,t));bends[2].push(step(.5,1,t)**1.4+.02)}
  for(const w of bends){const t=w.reduce((a,b)=>a+b);for(let i=0;i<w.length;i++)w[i]/=t}

  // Steam while it burns; black ash when it goes.
  const N=110,puff=new Float32Array(N*3),puffGeo=new T.BufferGeometry()
  puffGeo.setAttribute('position',new T.BufferAttribute(puff,3))
  const steamMat=new T.PointsMaterial({color:0x7d8685,size:.5,map:puffMap,transparent:true,opacity:0,depthWrite:false})
  const steam=new T.Points(puffGeo,steamMat);steam.frustumCulled=false;root.add(steam)
  const cloud=Float32Array.from({length:N*3},()=>grain())
  // Scraps of coat, thrown out by the burst and left on the sand.
  const F=130,scrap=new T.PlaneGeometry(1,1,2,2),sp=scrap.attributes.position
  for(let i=0;i<9;i++)sp.setXYZ(i,sp.getX(i)*(.7+.6*grain()),sp.getY(i)*(.6+.8*grain()),(grain()-.5)*.7)
  scrap.computeVertexNormals();scrap.setAttribute('color',new T.BufferAttribute(new Float32Array(27).fill(.012),3))
  const scraps=new T.InstancedMesh(scrap,skinOf(oilskin,{side:T.DoubleSide,inner:1,roughness:.6,clearcoat:.4,clearcoatRoughness:.3}),F)
  scraps.frustumCulled=false;scraps.visible=false;root.add(scraps)
  const fly=Array.from({length:F},()=>{
   const a=grain()*PI*2,h=.4+1.4*grain(),v=1.2+5.5*grain()**1.6
   return {x:cos(a)*.14,y:h,z:sin(a)*.12,vx:cos(a)*v,vy:-.4+3.6*grain()*(h/1.6),vz:sin(a)*v,s:.03+.13*grain()**2.2,a:grain()*6,b:grain()*6,w:4+12*grain()}
  })
  const stain=add(root,stainGeo,stainMat.clone(),0,.03);stain.scale.setScalar(.62)
  const drip=drips(root,14)
  for(let i=0;i<14;i++){const a=i*2.4;drip.from.set([sin(a)*.29,.4,cos(a)*.24,0],i*4)}
  return {root,body,legs,arms,s,rest,ang,tag,coat,hollow,f,limbs,cups,limb,bends,RR,CC,S,N,puff,puffGeo,cloud,steam,steamMat,scraps,fly,stain,drip,tear,
   wait:9,stale:true,swell:0,limpid:0,last:'wave',flow:0,rate:1}
 }
 // mode, phase and energy come from the rules; everything else here is looks.
 // `near` metres, t seconds left in a timed mode, going>0 while it walks.
 const dummy=new T.Object3D(),va=new T.Vector3(),vb=new T.Vector3(),vc=new T.Vector3(),qa=new T.Quaternion(),qb=new T.Quaternion()
 function animateWaver(o,s,mode,phase,energy,near,timer,held,going){
  const dt=s.dt,{body,legs,arms,hollow,limb}=o,fast=mode==='charge'||mode==='lunge',wave=mode==='wave'
  const ash=mode==='ash'?1-timer/W.burst:0,crowd=mode==='wave'?clamp((24-near)/10):1,run=going?sin(phase*(fast?7:9)):0
  if(mode!==o.last){if(o.last==='ash')o.stale=true;o.last=mode}
  o.root.position.y+=abs(run)*(fast?.13:.045)
  legs[0].rotation.x=run*(fast?1.1:.6);legs[1].rotation.x=-run*(fast?1.1:.6)
  // It stands like someone tired. The sway comes from the waving arm.
  const sway=wave?.032*sin(phase*2.8):fast?.1*run:0
  body.rotation.z+=(sway-body.rotation.z)*ease(9,dt)
  body.rotation.x+=((fast?.34:mode==='wind'?-.07:0)-body.rotation.x)*ease(8,dt)
  // Under a held beam the whole coat strains.
  body.position.x=mode==='point'?.006*sin(s.elapsed*71)*(1-timer/W.point):0
  for(const a of arms){
   let rx,rz,e,ex=0,k=ease(9,dt)
   const up=a.side<0
   if(mode==='point'){rx=-PI/2-.02;rz=a.side*.42;e=0;ex=.12;k=ease(14,dt)}
   else if(mode==='wind'){rx=-.25;rz=a.side*1.75;e=a.side*.35;k=ease(5,dt)}
   else if(ash){rx=-.6;rz=a.side*2;e=a.side*.6}
   else if(fast){rx=-1.35+.3*cos(phase*3+a.p);rz=a.side*(.25+.2*sin(phase*3.4+a.p));e=a.side*-.2;ex=-.35-.25*sin(phase*4+a.p)}
   else if(up){ // one human arm: the shoulder leads, the elbow follows late, the wrist is thrown
    const p=phase*5.6;rx=.1+.06*cos(p);rz=-(2.5+.2*sin(p));e=-(.42+.62*sin(p-.75));k=1
   }else{rx=-.12+.05*sin(phase*2.8);rz=.15+.03*sin(phase*2.8+1);e=-.06;ex=-.24}
   a.lx+=(rx-a.lx)*k;a.lz+=(rz-a.lz)*k;a.le+=(e-a.le)*k;a.lex+=(ex-a.lex)*k
   a.sh.rotation.set(a.lx,0,a.lz);a.el.rotation.set(a.lex,0,a.le)
  }
  const close=near<30||ash>0
  o.limbs.visible=o.cups.visible=close&&(crowd>.02);o.drip.m.visible=near<30&&!ash
  hollow.visible=ash<.08
  o.tear.value=ash?.06+1.1*step(0,.3,ash):0;o.coat.visible=ash<.36
  for(const a of arms)a.sh.visible=ash<.36
  legs[0].visible=legs[1].visible=ash<.36;if(ash>.36)o.limbs.visible=o.cups.visible=false
  o.stain.material.opacity=ash?.95*step(1,.75,ash):.8;o.stain.scale.setScalar(ash?.62+1.5*(1-(1-ash)**4):.62)
  o.wait+=dt
  if(o.stale||close&&(o.wait>=.05||ash)){ // stale: a new coat, even far away, after the last one burst
   o.stale=false;const d=min(.1,o.wait);o.wait=0;bodyOfWaver(o,mode,phase,energy,near,held,crowd,ash,d)}
  smokeOfWaver(o,s,mode,energy,near,ash,dt)
 }
 function bodyOfWaver(o,mode,phase,energy,near,held,crowd,ash,dt){
  const {s,rest,ang,tag,f,limb,bends,RR,CC,S,cups,arms}=o,P=s.pos,time=phase*.9
  const calm=mode==='wave',strain=calm?clamp(held/W.hold):0,burst=ash?1-(1-ash)**5:0
  // Bulges: something shifts under the cloth, slowly, and the cloth settles after it.
  o.rate+=((mode==='wind'||mode==='point'?0:energy)-o.rate)*ease(6,dt);o.flow+=o.rate*dt // held poses stop dead
  const open=.075*crowd*(calm?.75+.25*sin(time*.7):1.25),big=(calm?.05:.07)*crowd*(1-.6*strain)
  o.swell+=(big-o.swell)*ease(4,dt);o.limpid+=(open-o.limpid)*ease(4,dt)
  const lift=clamp((abs(arms[0].lz)-1.1)/1.4),lift2=clamp((abs(arms[1].lz)-1.1)/1.4)
  for(let k=0;k<s.n;k++){
   const x=rest[k*3],y=rest[k*3+1],z=rest[k*3+2],a=ang[k],kind=tag[k]
   const l=hypot(x,z)||1;let d=0,ox=0,oy=0,oz=0
   if(kind===1){
    for(let b=0;b<5;b++){
     let q=a-(b*1.31+.5+.5*sin(time*.23+b*2));q-=PI*2*Math.round(q/(PI*2))
     const h=y-(.9+.36*sin(time*(.31+.05*b)+b*1.9)),e=q*q*5+h*h*42
     if(e<5)d+=o.swell*(.65+.35*sin(time*.6+b))*exp(-e)
    }
    // The front seam is forced apart from the inside, and its edges curl away.
    const m=min(a,PI*2-a),side=a<PI?1:-1,w=o.limpid*step(1.44,1.2,y)*(1+.35*sin(y*9+time*.4)),e=exp(-m*1.5)
    ox=side*w*e;oz=.35*w*exp(-m*4)
    const hang=(1.4-y)*.018;ox+=hang*sin(phase*1.9+y*2+a);oz+=hang*cos(phase*1.5+y*2+a)
   }else if(kind===2){
    const side=x<0?-1:1,r=side<0?lift:lift2,e=step(.06,.26,x*side)
    oy=r*e*.12;ox=-side*r*e*.055;d=o.swell*.25*(1+sin(a*3+time*.5))
   }
   if(burst){const g=burst*(.5+.5*sin(a*7+y*13));d+=g*.9;oy+=burst*(.35*sin(y*9+a*3)+.25)}
   P[k*3]=x+x/l*d+ox;P[k*3+1]=y+oy;P[k*3+2]=z+z/l*d+oz
  }
  relight(s)

  // Limbs: walk along each one, bending a frame as we go. U is the sucker side.
  const Q=f.pos,M=cups.instanceMatrix.array
  let m=0
  for(const b of limb){
   const cuff=b.i>6,arm=cuff?arms[b.i-7]:null,w=time*b.w+b.p,sw=sin(w),cw=cos(w*.71+1)
   let tb,tm,tc,tl=1,tg=0,tq=0,k=5
   if(mode==='point'){tb=-1.12+.1*(b.i%3);tm=1.2-.1*(b.i%3);tc=.05;tl=1.3;k=13}
   else if(mode==='wind'){tb=-1.5+.12*(b.i%3);tm=.75-.45*(b.i%2);tc=.7+.5*(b.i*2%3);tl=1.05+.1*(b.i%3);tq=1.5;k=4}
   else if(ash){tb=-1.5;tm=-.3;tc=.9;tl=1.25;k=16}
   else if(!calm){tb=-.6-.35*sw;tm=.35+.5*cw;tc=.6+.9*sin(w*1.7);tl=1.12;tq=.9;k=7}
   else{ // coil, uncoil, rest across one another
    tb=-1.12-.28*sw;tm=.15+.55*cw;tc=2.7+1.3*sin(w*.8+2);tl=.55+.45*crowd;tg=.8;tq=.7
    tb=lerp(tb,-1.05,strain);tm=lerp(tm,1.1,strain);tc=lerp(tc,.1,strain*strain);tg*=1-strain;tq*=1-strain
   }
   if(cuff){tb*=.35;tm*=.5;if(calm)tc*=.7}
   const e=ease(k,dt),out=calm?clamp(crowd*2.2-b.i*.12):1
   b.b+=(tb-b.b)*e;b.m+=(tm-b.m)*e;b.c+=(tc-b.c)*e;b.g+=(tg-b.g)*e;b.q+=(tq-b.q)*e;b.len+=(tl*out-b.len)*ease(mode==='wind'||fastMode(mode)?6:2.5,dt)
   // Where it starts, and which way it leaves.
   let x,y,z,tx,ty,tz,ux,uy,uz
   if(cuff){
    qa.setFromEuler(arm.sh.rotation);qb.setFromEuler(arm.el.rotation)
    vb.set(0,-.24,0).applyQuaternion(qb);vb.y-=.29;vb.applyQuaternion(qa).add(arm.sh.position)
    va.set(0,-1,0).applyQuaternion(qb).applyQuaternion(qa);x=vb.x;y=vb.y;z=vb.z;tx=va.x;ty=va.y;tz=va.z
    ux=0;uy=-.25;uz=1
   }else{
    x=b.x;y=b.y;z=.03+.1*max(0,(y-.85)/.95)**1.7;tx=0;ty=0;tz=1;ux=-cos(b.a);uy=-sin(b.a);uz=0
    if(!calm||strain>.3){ // take aim
     const g=mode==='wind'?0:calm?strain:1,ax=-x*g,ay=(1.5-y)*g,az=max(1.2,near)
     const q=hypot(ax,ay,az);tx=ax/q;ty=ay/q;tz=az/q
    }
   }
   let q=ux*tx+uy*ty+uz*tz;ux-=tx*q;uy-=ty*q;uz-=tz*q;q=hypot(ux,uy,uz)||1;ux/=q;uy/=q;uz/=q
   const len=b.L*b.len,ds=len/(RR-1),thin=min(1,b.len*1.6),o0=f.list[b.i].o
   let cup=0
   for(let i=0;i<RR;i++){
    const t=i/(RR-1)
    if(i){
     const bend=b.b*bends[0][i-1]+b.m*bends[1][i-1]+b.c*bends[2][i-1]
     let c=cos(bend),n=sin(bend),ax=tx*c+ux*n,ay=ty*c+uy*n,az=tz*c+uz*n
     ux=ux*c-tx*n;uy=uy*c-ty*n;uz=uz*c-tz*n;tx=ax;ty=ay;tz=az
     // a slow sideways wave, then its own weight
     const la=b.q*.13*sin(o.flow+b.p-t*4.5),bx=ty*uz-tz*uy,by=tz*ux-tx*uz,bz=tx*uy-ty*ux
     tx+=bx*la;ty+=by*la-b.g*ds*(.4+t*1.4);tz+=bz*la
     n=hypot(tx,ty,tz);tx/=n;ty/=n;tz/=n
     n=ux*tx+uy*ty+uz*tz;ux-=tx*n;uy-=ty*n;uz-=tz*n;n=hypot(ux,uy,uz)||1;ux/=n;uy/=n;uz/=n
     x+=tx*ds;y+=ty*ds;z+=tz*ds
    }
    const bx=uy*tz-uz*ty,by=uz*tx-ux*tz,bz=ux*ty-uy*tx // T x N, with N = -U
    const r=b.r*thin*((1-t)**1.05*.95+.04)*(1+.05*sin(t*38+b.p)+.08*sin(t*9-time*1.3))
    for(let j=0;j<CC;j++){
     const a=j/(CC-1)*PI*2,c=cos(a),n=sin(a)*1.1*r,h=c<0?c*.74*r:c*r,k=(o0+i*CC+j)*3
     Q[k]=x-ux*h+bx*n;Q[k+1]=y-uy*h+by*n;Q[k+2]=z-uz*h+bz*n
    }
    // Two staggered rows of suckers, smaller toward the tip.
    if(i>4&&cup<S&&i<5+S){
     const g=(i&1?1:-1)*r*.43,v=r*.5,h=r*.72,k=m*16
     M[k]=bx*v;M[k+1]=by*v;M[k+2]=bz*v;M[k+3]=0;M[k+4]=ux*v;M[k+5]=uy*v;M[k+6]=uz*v;M[k+7]=0
     M[k+8]=tx*v;M[k+9]=ty*v;M[k+10]=tz*v;M[k+11]=0
     M[k+12]=x+ux*h+bx*g;M[k+13]=y+uy*h+by*g;M[k+14]=z+uz*h+bz*g;M[k+15]=1
     cup++;m++
    }
   }
  }
  relight(f);cups.instanceMatrix.needsUpdate=true
 }
 const fastMode=m=>m==='charge'||m==='lunge'||m==='ash'
 function smokeOfWaver(o,s,mode,energy,near,ash,dt){
  const {N,puff,steamMat,fly,scraps,cloud}=o
  if(ash){ // black ash: a hard shell first, then it hangs and falls
   const r=1-(1-ash)**4
   steamMat.color.setHex(0x050505);steamMat.opacity=.96*step(1,.45,ash);steamMat.size=.34+.75*r
   for(let i=0;i<N;i++){
    const a=cloud[i*3]*PI*2,h=cloud[i*3+1],v=.15+2.1*cloud[i*3+2]**1.2
    puff[i*3]=cos(a)*r*v;puff[i*3+1]=max(.06,.25+1.5*h+r*(1.5*h-.25)-1.5*ash*ash*(.4+h));puff[i*3+2]=sin(a)*r*v
   }
   const t=ash*W.burst,k=2.6,e=(1-exp(-k*t))/k;scraps.visible=true
   for(let i=0;i<fly.length;i++){
    const p=fly[i],y=p.y+p.vy*e-3.1*t*t,down=y<.03
    dummy.position.set(p.x+p.vx*e,max(.03,y),p.z+p.vz*e)
    const w=down?0:p.w*t;dummy.rotation.set(down?-PI/2+.2*sin(p.a):p.a+w,p.b+w*.6,down?p.a:w*.4)
    dummy.scale.setScalar(p.s*step(1,.86,ash)+1e-4);dummy.updateMatrix();scraps.setMatrixAt(i,dummy.matrix)
   }
   scraps.instanceMatrix.needsUpdate=true
  }else{
   scraps.visible=false
   steamMat.color.setHex(0x7d8685);steamMat.size=.5
   steamMat.opacity=(fastMode(mode)?.16:.09*energy)*clamp((40-near)/20)
   for(let i=0;i<N;i++){
    const t=(s.elapsed*.4+i*.381966)%1,a=i*i*2.4+t*1.3,r=.1+(.2+.35*(i%5)/4)*t
    puff[i*3]=cos(a)*r;puff[i*3+1]=1.35+1.3*t;puff[i*3+2]=sin(a)*r-.1
   }
   o.drip.run(s.elapsed)
  }
  o.steam.visible=steamMat.opacity>.004;o.puffGeo.attributes.position.needsUpdate=true
 }
 const waver=(()=>{
  const look=buildWaver(),{root}=look
  const spots=[[28,-2],[24,-8],[30,8],[27,20],[-10,-2],[25,-18],[-4,43],[8,8],[-30,18],[40,24],[-26,-20],[12,50],[-18,38]]
  // wave -> wind -> charge -> (wave), or in the beam: -> point -> lunge -> ash -> gone
  let mode='gone',x=0,z=0,held=0,heat=0,timer=0,tell=0,phase=0,lastBeat=0,erased=0,said=0,hush=0,chased=0,woke=false,near=99,heard=0,toBell=0
  function place(hidden){
   // Prefer a spot with a clear view; mid-take, never appear on screen.
   for(let pass=0;pass<2;pass++)for(let i=0;i<spots.length;i++){
    const [a,b]=spots[hidden?(i*3+erased)%spots.length:i]
    if(!dry(a,b)||hypot(a-player.x,b-player.z)<W.minSpawn)continue
    if(aim(a,ground(a,b)+1.5,b).seen===hidden&&(hidden||!pass)||(!pass&&!hidden&&!open(a,b)))continue
    x=a;z=b;mode='wave';held=heat=said=chased=tell=heard=0;woke=false;return true
   }
   return false
  }
  function go(speed,dt){
   const k=speed*dt/near,nx=x+(player.x-x)*k,nz=z+(player.z-z)*k
   if(!dry(nx,nz))return 0
   x=nx;z=nz
   for(let i=0;i<blockers.length;i++){
    const b=blockers[i],ox=x-b[0],oz=z-b[1],d=hypot(ox,oz),r=b[2]+.35
    if(d<r&&d>.001){ // slide round it, always the same way
     x=b[0]+ox/d*r-oz/d*speed*dt*.8;z=b[1]+oz/d*r+ox/d*speed*dt*.8
    }
   }
   return speed
  }
  const calm=()=>{mode='wave';tell=0;chased=W.chase} // gives up; only waves for a while
  return {
   reset(){mode='gone';timer=erased=held=heat=hush=0;root.visible=false;near=99;place(false)},
   hide(){root.visible=false;near=99},
   get near(){return near},get heat(){return heat},get mode(){return mode},get x(){return x},get z(){return z},
   update(s,quiet,hid){
    const dt=s.dt
    if(mode==='gone'){
     near=99;root.visible=false;set('hiss',0);set('roar',0)
     if((timer-=dt)<=0&&!place(clock>1))timer=2
     return
    }
    aim(x,ground(x,z)+1.45,z);near=max(.01,eye.d)
    const pan=eye.pan,hunting=mode==='wind'||mode==='charge'
    const lit=eye.lit&&near<W.beamRange&&!burnMode
    root.visible=!burnMode||near>26 // in the Burn it is only ever a distant figure
    let going=0,energy=1,roar=0

    if(mode==='wave'||hunting){
     // In the beam it must stop, and stopping is what ends it.
     if(lit){held+=dt;energy=max(.12,1-held/W.hold);if(hunting)threat(.6)}else held=max(0,held-dt*1.5)
     if(held>=min(W.holdMax,W.hold+erased*W.holdStep)){mode='point';timer=W.point;heat=0}
    }
    if(mode==='wave'){
     if(!burnMode&&clock>TUNE.grace&&(clock>W.wake||near<W.wakeNear))woke=true
     // It jogs to whoever came to help, in bouts: a chase, then a while of only waving.
     if(woke&&(chased+=dt)>W.chase+W.tire)chased=0
     if(woke&&chased<W.chase&&!lit&&!quiet&&near>W.stand){
      const top=W.slow+(W.fast-W.slow)*clamp((clock-W.wake)/90)
      going=go(v>stroll?min(top,v*W.follow):top,dt) // walking away works, if you go at the first warning
     }
     // Dark, and close enough: it comes for you.
     if(armed&&!quiet&&!hid&&!torch.visible&&near<W.reach){
      mode='wind';tell=heat=0;ctx.say('It has stopped waving. LIGHT. PUT THE LIGHT ON IT.')
     }
     // Torch on but elsewhere: standing near it still burns.
     hush-=dt
     if(armed&&torch.visible&&!lit&&!hid&&near<W.near){
      heat+=dt;threat(.35+.65*heat/W.ash)
      if(said<1){said=1;if(hush<=0)ctx.say('Too warm. It burns brighter than I do.')}
      if(said<2&&heat>W.ash*.35){said=2;hush=20;ctx.say('My sleeves are ash. Back away, or light its face.')}
      if(heat>=W.ash){heat=0;ctx.kill('I let it stand near me. The light would have stopped it.');return}
     }else{heat=max(0,heat-dt*W.cool);if(!heat)said=0}
    }else if(hunting){
     if(hid||quiet||tell>W.wind+W.chargeTime)calm()
     else if(!lit){
      tell+=dt;threat(.6+.4*clamp(tell/W.wind))
      if(mode==='wind'){roar=tell<.35?0:.25+.4*clamp(tell/W.wind);if(tell>=W.wind)mode='charge'}
      else{
       roar=.8;energy=2
       const speed=min(W.charge,W.start+W.accel*(tell-W.wind))
       if(near>W.grab*.85)going=go(speed,dt)
       // Contact kills, but never sooner than the full warning.
       if(near<W.grab&&tell>=W.warning&&armed){calm();ctx.kill('It takes whatever is dark. The torch would have stopped it.');return}
      }
     }
    }else{
     timer-=dt
     if(mode==='point'&&timer<=0){mode='lunge';timer=W.lunge;ctx.say('It thought I had come to help.')}
     else if(mode==='lunge'){ // one last stride, and it stops short
      if(near>1.8)going=go(min(26,(near-1.7)/max(dt,.05)),dt)
      roar=.9;energy=2;threat(1)
      if(timer<=0){mode='ash';timer=W.burst;hit('slap',.7,pan,.12);knock(38,.8,pan)}
     }else if(mode==='ash'&&timer<=0){mode='gone';timer=W.back;erased++;root.visible=false;return}
    }

    phase+=dt*energy
    const fast=mode==='charge'||mode==='lunge'
    root.position.set(x,ground(x,z),z);root.rotation.y=atan2(player.x-x,player.z-z)
    // A bell turns it round while it sounds. Once it is coming for you, nothing does.
    const bell=ctx.shared?.bell,rung=bell&&s.elapsed<bell.until&&mode==='wave'&&hypot(bell.x-x,bell.z-z)>1
    if(rung)toBell=atan2(bell.x-x,bell.z-z)
    heard=mode==='wave'?clamp(heard+(rung?dt:-dt)*1.4):0
    if(heard){const turn=toBell-root.rotation.y;root.rotation.y+=atan2(sin(turn),cos(turn))*heard*heard*(3-2*heard)}
    animateWaver(look,s,mode,phase,energy,near,timer,held,going)
    // Wet cloth slapping; then none, which is the warning; then heavy feet.
    const beat=floor(phase*(fast?2.2:near<14?5.2:1.8))
    if(beat!==lastBeat&&root.visible){
     if(mode==='wave')hit('slap',(near<14?.2:.12)*clamp(1-near/60)**1.6*(.7+.3*random()),pan,.045)
     else if(going&&mode==='charge')knock(46,.85*clamp(1.1-near/22),pan)
    }
    lastBeat=beat
    set('hiss',mode!=='wave'||burnMode?0:.012*clamp(1-near/14)+.09*heat/W.ash,pan*.6)
    set('roar',roar,pan*.7)
   }
  }
 })()

 // ======================================================= 2. THE BATHERS
 // Nine drowned people. They wait in the western surf, and later they come and stand
 // behind you. Keep one open-eyed Bather in frame. They never move while
 // watched; every moment that none of them is, all nine are nearer. Eyes close
 // one at a time and the torch opens them. Meet their gaze long enough and
 // they are satisfied; or back out of range without looking away.
 //
 // MESH (restyle here). Must return nine {m,face(lid)}: m is an Object3D with
 // its origin at the feet and its front toward +Z; lid is 0 open, 1 half, 2 shut.
 // Each body is grown once, at load, from a soft union of bones (a small
 // surface-nets mesher), so shoulders, throats and eye sockets are one skin.
 function growBather(f,mat){
  // Limits of the lattice at height y, so cells are fine at the face and coarse at the knee.
  const wide=[[-.05,.2],[.55,.21],[.68,.34],[1.3,.335],[1.42,.29],[1.5,.17],[1.58,.135],[1.85,.135]]
  const Y=[];for(let y=-.03;y<1.84;)Y.push(y),y+=y<.6?.1:y<1.36?.068:y<1.5?.04:.0185
  const nx=20,ny=Y.length,nz=14,F=f.fwd,hz=.075+F
  let part=0,arm=0 // set by the field: 0 skin, 1 hair; and how far the arms are
  const cap=(x,y,z,ax,ay,az,bx,by,bz,r0,r1)=>{
   const ux=bx-ax,uy=by-ay,uz=bz-az,k=clamp(((x-ax)*ux+(y-ay)*uy+(z-az)*uz)/(ux*ux+uy*uy+uz*uz))
   return hypot(x-ax-ux*k,y-ay-uy*k,z-az-uz*k)-r0-(r1-r0)*k
  }
  const egg=(x,y,z,a,b,c)=>{const p=hypot(x/a,y/b,z/c),q=hypot(x/a/a,y/b/b,z/c/c);return p*(p-1)/(q+1e-6)}
  const join=(a,b,k)=>{const h=max(0,k-abs(a-b))/k;return min(a,b)-h*h*k*.25}
  const carve=(a,b,k)=>-join(-a,b,k)
  function field(X,y,z){
   const x=abs(X),w=f.wide,s=X<0?-1:1
   part=0;let d=9
   if(y<1.62){
    if(y<1.05){
     d=cap(x,y,z,.082*w,.92,0,.088,.5,.014,.088*w,.054);d=join(d,cap(x,y,z,.088,.5,.014,.085,.07,-.02,.055,.036),.03)
     if(y<.2)d=join(d,cap(x,y,z,.085,.035,-.035,.1,.024,.1,.036,.026),.04)
    }
    if(y>.7){
     d=join(d,egg(x,y-.94,z+.005,.158*w,.13,.108*w),.05);d=join(d,egg(x,y-1.1,z-.012-.03*f.belly,.135*w+.02*f.belly,.19,.095*w+.05*f.belly),.06)
     d=join(d,egg(x,y-1.29,z+.012,.16*w,.17,.106*w),.06)
     d=join(d,cap(x,y,z,.03,1.485,-.018,.165*w,1.42-f.slope,-.03,.05,.052),.075)
     if(y>1.36&&z>0)d=join(d,cap(x,y,z,.015,1.415,.052,.14*w,1.432-f.slope,.02,.009,.011),.03)
    }
    // Arms hang a little forward and away, palms back.
    const o=f.out,a0=.182*w
    arm=cap(x,y,z,a0,1.395-f.slope,-.028,a0+.035+o,1.12,-.035,.05,.036)
    arm=join(arm,cap(x,y,z,a0+.035+o,1.12,-.035,a0+.04+o,.86,.025+f.hang*s,.037,.024),.02)
    arm=join(arm,egg(x-a0-.04-o,y-.775,z-.035-f.hang*s,.022,.075,.044),.02)
    arm=join(arm,cap(x,y,z,a0+.036+o,.75,.05+f.hang*s,a0+.028+o,.665,.05+f.hang*s,.019,.013),.012)
    arm=join(arm,cap(x,y,z,a0+.036+o,.75,.022+f.hang*s,a0+.026+o,.675,.024+f.hang*s,.019,.013),.012)
    arm+=0;const t=d;d=join(d,arm,y>1.2?.05:.012);arm-=t
   }else arm=9
   if(y>1.36){
    const x1=X-f.roll*(y-1.5),e=abs(x1)
    let h=egg(e,y-1.655,z-hz+.012,.084*f.head,.1,.098);h=join(h,egg(e,y-1.578,z-hz-.018,.06,.05,.064),.045) // skull, jaw
    d=join(d,cap(e,y,z,0,1.42,-.02,0,1.56,.04+F,.06,.05),.05)
    d=join(d,cap(e,y,z,.062,1.42,.01,.03,1.56,.05+F,.012,.01),.03)                    // the cords of the neck
    h=join(h,cap(e,y,z,.012,1.676,hz+.078,.05,1.672,hz+.055,.011,.012),.025)             // brow
    h=carve(h,egg(e-.0315,y-1.643,z-hz-.083,.0245,.019,.03),.018)                       // sockets
    h=join(h,egg(e-.0315,y-1.642,z-hz-.052,.0165,.0145,.018),.008)                       // lids, always there, always shut
    h=join(h,cap(e,y,z,0,1.655,hz+.077,0,1.615,hz+.09,.006,.0095),.014)                // what is left of a nose
    h=carve(h,cap(e,y,z,0,1.573,hz+.09,.021,1.569,hz+.078,.0035,.0025),.011)             // a mouth, closed for good
    d=join(d,h,.02)
    h=0;d=join(d,egg(e-.082*f.head,y-1.635,z-hz+.012,.011,.031,.019),.012)                   // ears
    if(f.hair){
     const q=atan2(e,hz-.03-z),r=.0035*sin(q*21+y*5)+.002*sin(q*47-y*9)
     let g=egg(e,y-1.672,z-hz+.022,.088,.108,.106)
     g=max(g,(z-hz-.028)-(1.69-y)*-.55-(e>.05?.03:0))
     if(f.hair>1){
      g=join(g,max(egg(e,y-1.5,z-.0-F*.5+.035,.1,.23,.055),(1.36-y)),.04)              // down the back
      g=join(g,cap(e,y,z,.076,1.66,hz+.01,.088,1.45+.02*s,.05,.024,.018),.025)          // and forward, over the shoulders
     }
     g+=r
     if(g<d){part=1;d=join(d,g,.006)}else d=join(d,g,.006)
    }
   }
   return d
  }
  const V=new Float32Array(nx*ny*nz),at=(i,j,k)=>i+nx*(j+ny*k)
  const px=(i,y)=>(i/(nx-1)*2-1)*curve(wide,y,1),pz=(k,y)=>{const h=step(1.36,1.56,y);return lerp(.012,.055+F,h)+(k/(nz-1)*2-1)*lerp(lerp(.17,.165+F*.5,step(.3,1.2,y)),.15,h)}
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)V[at(i,j,k)]=field(px(i,Y[j]),Y[j],pz(k,Y[j]))
  const cell=new Int32Array(nx*ny*nz).fill(-1),pos=[],idx=[]
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
   let x=0,y=0,z=0,n=0
   for(let e=0;e<12;e++){
    const ax=e>>2,u=e&1,v=e>>1&1,a=ax===0?[0,u,v]:ax===1?[u,0,v]:[u,v,0],b=[...a];b[ax]=1
    const p=V[at(i+a[0],j+a[1],k+a[2])],q=V[at(i+b[0],j+b[1],k+b[2])]
    if(p<0===q<0)continue
    const t=p/(p-q),ya=Y[j+a[1]],yb=Y[j+b[1]]
    x+=lerp(px(i+a[0],ya),px(i+b[0],yb),t);y+=lerp(ya,yb,t);z+=lerp(pz(k+a[2],ya),pz(k+b[2],yb),t);n++
   }
   if(n){cell[at(i,j,k)]=pos.length/3;pos.push(x/n,y/n,z/n)}
  }
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++)for(let ax=0;ax<3;ax++){
   const p=V[at(i,j,k)],q=V[ax===0?at(i+1,j,k):ax===1?at(i,j+1,k):at(i,j,k+1)]
   if(p<0===q<0)continue
   const c=(u,v)=>cell[ax===0?at(i,j-1+u,k-1+v):ax===1?at(i-1+v,j,k-1+u):at(i-1+u,j-1+v,k)]
   const a=c(0,0),b=c(1,0),d=c(1,1),e=c(0,1)
   if(min(a,b,d,e)<0)continue
   p<0?idx.push(a,b,d,a,d,e):idx.push(a,d,b,a,e,d)
  }
  const n=pos.length/3,nor=new Float32Array(n*3),col=new Float32Array(n*3),trait=new Float32Array(n*4),h=.0025
  const skin=f.tone
  for(let i=0;i<n;i++){
   let x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2],gx,gy,gz
   for(let r=0;r<3;r++){ // slide onto the true surface, then read its normal
    const d=field(x,y,z);gx=field(x+h,y,z)-field(x-h,y,z);gy=field(x,y+h,z)-field(x,y-h,z);gz=field(x,y,z+h)-field(x,y,z-h)
    const l=hypot(gx,gy,gz)||1;gx/=l;gy/=l;gz/=l
    if(r<2){const m=clamp(d,-.012,.012);x-=gx*m;y-=gy*m;z-=gz*m}
   }
   pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z;nor[i*3]=gx;nor[i*3+1]=gy;nor[i*3+2]=gz
   const ao=clamp(.25+field(x+gx*.045,y+gy*.045,z+gz*.045)/.045*.75,.12,1)
   field(x,y,z);const hair=part,torso=clamp(.5+arm/.03)
   // Livid hands and shins; a tide mark at the waist; the sockets are bruises.
   const e=hypot(abs(x)-.0315,(y-1.643)*1.1),bruise=z>hz?step(.036,.014,e):0,liv=clamp(step(1.0,.68,y)*.75+(1-torso)*step(1.2,.7,y)*.4),tide=clamp(1-abs(y-.76)/.05)
   let q=ao*(1-.62*bruise)*(1-.35*tide)
   col[i*3]=lerp(skin[0],.05,liv)*q;col[i*3+1]=lerp(skin[1],.046,liv)*q;col[i*3+2]=lerp(skin[2],.054,liv)*q
   if(hair)col[i*3]=.005*ao,col[i*3+1]=.006*ao,col[i*3+2]=.0055*ao
   trait[i*4]=y>1.5?0:torso;trait[i*4+1]=hair;trait[i*4+2]=f.hem;trait[i*4+3]=f.neck
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3))
  g.setAttribute('color',new T.BufferAttribute(col,3));g.setAttribute('trait',new T.BufferAttribute(trait,4));g.setIndex(idx)
  g.scale(f.tall,f.tall,f.tall)
  return new T.Mesh(g,mat)
 }
 function buildBathers(){
  const mat=skinOf(hide,{solid:true,scale:.21,roughness:.65,clearcoat:.22,clearcoatRoughness:.3,
   vertHead:'attribute vec4 trait;varying vec4 vTrait;',vert:'vTrait=trait;',head:'varying vec4 vTrait;',
   // Wool bathing suits, a century out of date, soaked black; hair the same.
   body:`float hem=vTrait.z+.012*film.b+.004*sin(vRest.x*140.);
    float dip=step(1.2,vTrait.w),top=vTrait.w-.13*dip*exp(-vRest.x*vRest.x*190.)*step(0.,vRest.z)-.07*dip*exp(-vRest.x*vRest.x*190.)*step(vRest.z,0.);
    float wool=smoothstep(.45,.55,vTrait.x)*step(hem,vRest.y)*step(vRest.y,top)*(1.-step(.5,vTrait.y));
    float knit=vRest.x*790.+3.*film.b;
    float rib=.77+.23*sin(knit)*(1.-smoothstep(1.,3.,fwidth(knit)));
    float line=vRest.y+.085*tide+.035*film.b;
    diffuseColor.rgb*=mix(vec3(.23,.34,.33),vec3(.76,.85,.87),smoothstep(.49,.86,line));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.007,.0095,.011)*rib*(.6+film.r)*(vRest.y<hem+.02||vRest.y>top-.014?1.9:1.),wool);
    gloss=mix(gloss,1.25,wool);gloss=mix(gloss,.62,vTrait.y);`})
  // Eyes: wet, too pale, the pupils very small. One mesh per head, closed by squashing it.
  const eye=patches([{r:6,c:11,wrap:true},{r:6,c:11,wrap:true}])
  for(let e=0;e<2;e++)for(let i=0;i<6;i++)for(let j=0;j<11;j++){
   const k=e*66+i*11+j,t=[1,.7,.4,.24,.13,0][i],a=j/10*PI*2,r=sin(t*1.45)*.0205,d=t<.2?0:t<.3?.6:1-.45*t*t
   eye.pos[k*3]=(e?.0315:-.0315)-sin(a)*r;eye.pos[k*3+1]=cos(a)*r*.64;eye.pos[k*3+2]=.054+.0205*cos(t*1.45)
   paint(eye,k,.2*d+.002,.215*d+.002,.185*d+.002)
  }
  relight(eye)
  const eyeMat=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.12,clearcoat:1,clearcoatRoughness:.04})
  // The glint: light thrown back out of an open eye. Never smaller than a couple of pixels.
  const gp=new Float32Array(54),gc=new Float32Array(54),glintGeo=new T.BufferGeometry()
  glintGeo.setAttribute('position',new T.BufferAttribute(gp,3));glintGeo.setAttribute('color',new T.BufferAttribute(gc,3))
  const dot=document.createElement('canvas');dot.width=dot.height=32
  const dg=dot.getContext('2d'),soft=dg.createRadialGradient(16,16,0,16,16,16)
  soft.addColorStop(0,'#fff');soft.addColorStop(.3,'#fffc');soft.addColorStop(.55,'#fff3');soft.addColorStop(1,'#fff0');dg.fillStyle=soft;dg.fillRect(0,0,32,32)
  const glintMat=new T.PointsMaterial({size:.036,map:new T.CanvasTexture(dot),vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false})
  glintMat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <logdepthbuf_vertex>','gl_PointSize=max(gl_PointSize,3.6);\n#include <logdepthbuf_vertex>')}
  const glint=new T.Points(glintGeo,glintMat);glint.frustumCulled=false;scene.add(glint)
  // Rings of disturbed water. They ride the same swell as the sea's own shader.
  const ringGeo=new T.RingGeometry(.1,1.15,24,3).rotateX(-PI/2)
  const ringMat=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
   uniforms:{time:{value:0},haze:{value:scene.fog?scene.fog.color:new T.Color(0x647475)},density:{value:.014}},
   vertexShader:`uniform float time;varying vec3 p;varying vec2 q;varying float seed;
    void main(){q=position.xz;seed=instanceMatrix[3].z;p=(instanceMatrix*vec4(position,1.)).xyz;
     p.y+=.022+.155*sin(p.x*.66+time*1.82+.4*sin(p.z*.75))+.068*cos(p.z*.86+p.x*.72+time*1.19);
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
   fragmentShader:`uniform float time,density;uniform vec3 haze;varying vec3 p;varying vec2 q;varying float seed;
    float hash(vec2 s){vec3 a=fract(s.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float n(vec2 s){vec2 i=floor(s),f=fract(s);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    void main(){float r=length(q*vec2(1.,1.35)),w=n(q*6.+seed)*.5+n(q*17.-time*.3)*.5;
     float wave=sin(r*30.-time*3.4+seed+w*3.);
     float ring=smoothstep(.72,1.,wave)*smoothstep(1.1,.35,r)*.5*(.4+w);
     float foam=smoothstep(.34,.17,r+.13*w)*smoothstep(.35,.7,w)*.9;
     float dark=smoothstep(.62,.12,r)*.45;
     float a=clamp(ring+foam,0.,1.);
     vec3 c=mix(vec3(.012,.03,.03),vec3(.36,.41,.4),a/(a+dark*(1.-a)+.001));
     float d=distance(cameraPosition,p)*density;
     gl_FragColor=vec4(mix(c,haze,1.-exp(-d*d)),(a+dark*(1.-a)));
     #include <colorspace_fragment>
    }`})
  const rings=new T.InstancedMesh(ringGeo,ringMat,9),stains=new T.InstancedMesh(stainGeo,stainMat,9)
  rings.frustumCulled=stains.frustumCulled=false;scene.add(rings,stains)
  const drip=drips(scene,54),out=[]
  const looks=[ // height, build, head forward, hair, belly, arms out, sag of shoulders, head tilt, hem, neckline
   [1.0,1.0,.03,0,.1,.012,.02,.0,.7,1.4],[.94,.9,.05,2,0,.01,.03,.16,.74,1.38],[1.06,1.06,.035,1,.3,.022,.015,-.05,.78,1.02],
   [.9,.95,.045,2,.5,.02,.035,-.12,.72,1.39],[1.03,.95,.06,1,0,.012,.04,.09,.8,1.05],[.97,1.1,.03,1,1,.03,.02,0,.76,1.03],
   [1.08,.92,.055,2,0,.014,.03,-.2,.7,1.4],[.86,.86,.04,0,0,.008,.02,.05,.73,1.39],[1.01,1.04,.05,1,.6,.024,.03,.12,.79,1.04]]
  looks.forEach(([tall,wide,fwd,hair,belly,armOut,slope,roll,hem,neck],i)=>{
   const pale=.86+.05*(i*5%4),m=growBather({tall,wide,fwd,hair,belly,out:armOut,slope,roll,hem,neck,
    head:1-.04*(i%3),hang:.012*((i*7%5)-2),tone:[.098*pale,.108*pale,.092*pale]},mat)
   scene.add(m)
   const lids=new T.Mesh(eye.g,eyeMat),tilt=roll*.145
   lids.position.set(tilt*tall,1.643*tall,(.075+fwd)*tall);lids.scale.setScalar(tall);m.add(lids)
   for(let k=0;k<6;k++){ // where the water leaves it: fingers, elbows, chin, hair
    const s=k&1?1:-1,p=k<4?[s*(.182*wide+.03+armOut),k<2?.66:1.08,k<2?.04:-.05]:k<5?[tilt,1.52,.13+fwd]:[.09*s,1.36,.085]
    drip.from.set(p.map(v=>v*tall),(i*6+k)*4)
   }
   const b={m,lids,tall,want:1,open:1,x:tilt,z:.075+.076+fwd,bright:0}
   b.face=l=>{b.want=l===0?1:l===1?.4:0}
   out.push(b)
  })
  const local=drip.from.slice()
  out.look={rings,stains,ringMat,glintGeo,gp,gc,glint,drip,local}
  return out
 }
 // Nothing here moves a Bather. Only lids, light on the eyes, and water.
 function animateBathers(list,look,s,shown){
  const {rings,stains,ringMat,glintGeo,gp,gc,glint,drip,local}=look
  rings.visible=stains.visible=glint.visible=drip.m.visible=shown
  if(!shown)return
  ringMat.uniforms.time.value=performance.now()*.001;ringMat.uniforms.density.value=scene.fog?.density??.014
  for(let i=0;i<9;i++){
   const b=list[i],p=b.m.position,c=cos(b.m.rotation.y),q=sin(b.m.rotation.y)
   b.look.open+=(b.look.want-b.look.open)*ease(14,s.dt)
   const open=b.look.open,t=b.look.tall
   b.look.lids.visible=open>.03;b.look.lids.scale.y=t*max(.02,open)
   // How much torch reaches the face; an open eye throws it back.
   const dx=p.x-cam.position.x,dy=p.y+1.643*t-cam.position.y,dz=p.z-cam.position.z,d=hypot(dx,dy,dz)
   const f=-dx*sy*cp-dz*cy*cp+dy*sp,cone=torch.visible?step(.86,.96,f/d)*clamp(1.25-d/34):0
   const e=(.17+.75*cone)*open*exp(-((d*.014)**2))*clamp((d-1.5)/5,.12,1)
   for(let k=0;k<2;k++){
    const n=i*6+k*3,lx=((k?.0315:-.0315)+b.look.x)*t,lz=(b.look.z+.012)*t
    gp[n]=p.x+lx*c+lz*q;gp[n+1]=p.y+1.644*t;gp[n+2]=p.z-lx*q+lz*c
    gc[n]=.74*e;gc[n+1]=.92*e;gc[n+2]=.8*e
   }
   const deep=step(-.12,-.4,p.y)
   dummy.position.set(p.x,0,p.z);dummy.rotation.set(0,b.m.rotation.y,0);dummy.scale.set(max(1e-3,deep),1,max(1e-3,deep));dummy.updateMatrix();rings.setMatrixAt(i,dummy.matrix)
   const g=lean(p.x,p.z,0),land=.5*(1-deep)+1e-3
   dummy.position.set(p.x,p.y+.03,p.z);dummy.rotation.set(-Math.atan(g.z),0,Math.atan(g.x));dummy.scale.set(land,1,land);dummy.updateMatrix();stains.setMatrixAt(i,dummy.matrix)
   for(let k=0;k<6;k++){
    const n=(i*6+k)*4,lx=local[n],lz=local[n+2]
    drip.from[n]=p.x+lx*c+lz*q;drip.from[n+1]=p.y+local[n+1];drip.from[n+2]=p.z-lx*q+lz*c;drip.from[n+3]=max(0,p.y)
   }
  }
  rings.instanceMatrix.needsUpdate=stains.instanceMatrix.needsUpdate=true
  glintGeo.attributes.position.needsUpdate=glintGeo.attributes.color.needsUpdate=true
  drip.run(s.elapsed)
 }
 const bathers=(()=>{
  const list=[],nine=burnMode?[]:buildBathers()
  nine.forEach((b,i)=>{ // west shore, walking out until waist deep
   const z=8.6+i*1.75+.5*sin(i*4.1),depth=-.72-.16*sin(i*2.7)
   let x=-20;while(x>-92&&ground(x,z)>depth)x-=.1
   list.push({m:b.m,face:b.face,look:b,hx:x,hz:z,lid:0,wake:0,d:99,seen:false})
  })
  let on=false,away=0,said=0,closeT=0,stepT=0,met=0,rest=0,visit=0,out=false,pulse=0
  const lid=(b,l)=>{if(b.lid!==l){b.lid=l;b.face(l)}}
  const stand=(b,x,z)=>{const p=b.m.position;p.set(x,ground(x,z),z);b.m.rotation.y=atan2(player.x-x,player.z-z)}
  function home(){out=false;for(const b of list){lid(b,0);b.wake=0;b.m.visible=true;stand(b,b.hx,b.hz)}}
  const done=t=>{on=false;away=said=met=stepT=closeT=0;rest=t;visit=max(visit,t)}
  // Unwatched: come and stand in an arc behind the player.
  function arrive(){
   const a0=atan2(sy,cy)
   for(let i=0;i<9;i++){
    const a=a0+(i-4)*.25,r=B.arc+(i*5%3)
    if(ground(player.x+sin(a)*r,player.z+cos(a)*r)<-1.2)return false
   }
   for(let i=0;i<9;i++){const a=a0+(i-4)*.25,r=B.arc+(i*5%3),b=list[i];lid(b,0);stand(b,player.x+sin(a)*r,player.z+cos(a)*r)}
   return true
  }
  // One pace nearer, for each one that is off screen and would stay so.
  function advance(){
   for(let i=0;i<9;i++){
    const b=list[i],p=b.m.position
    if(b.seen||b.d<=B.touch)continue
    const k=max(B.touch,b.d*B.pace)/b.d,x=player.x+(p.x-player.x)*k,z=player.z+(p.z-player.z)*k
    if(!aim(x,ground(x,z)+1.65,z).seen)stand(b,x,z)
   }
   out=true
  }
  return {
   reset(){done(0);visit=B.visit;home()},
   hide(){on=false;away=0;for(const b of list)b.m.visible=false;if(list.length)animateBathers(list,nine.look,null,false)},
   get on(){return on},get away(){return away},get out(){return out},get met(){return met},get nearest(){return min(...list.map(b=>b.d))},list,
   show(s){if(list.length)animateBathers(list,nine.look,s,true)},
   update(s,busy){
    if(!list.length)return
    const dt=s.dt;let nearest=99,held=false,awake=0,anySeen=false,pan=0
    for(let i=0;i<9;i++){
     const b=list[i],p=b.m.position
     aim(p.x,p.y+1.65,p.z);b.d=eye.d;b.seen=eye.seen
     if(eye.d<nearest){nearest=eye.d;pan=eye.pan}
     if(!eye.seen)b.m.rotation.y=atan2(player.x-p.x,player.z-p.z)
     else{anySeen=true
      if(b.lid&&eye.lit&&eye.d<28){if((b.wake+=dt)>B.wake){b.wake=0;lid(b,0);closeT=0}}else b.wake=0
     }
     if(b.lid<2){awake++;if(eye.seen)held=true}
    }
    rest-=dt;visit-=dt
    let came=false
    if(!on&&visit<=0&&armed&&!busy&&s.loc!==1&&!anySeen){
     if(arrive()){came=out=true;nearest=B.arc}else visit=3
    }
    const was=on;on=came||(s.loc!==1&&rest<=0&&nearest<(on?B.leave:B.enter))
    if(!on){
     if(was)done(B.rest)
     if(!anySeen&&(out||awake<9))home() // nobody is looking: they were never here
     set('surf',.05*clamp(1-(nearest-B.leave)/20),pan);set('thin',0);return
    }
    if(!was){
     away=came?-B.notice:0
     ctx.say(came?'The sea has stopped. Someone is standing behind me.':'Nine people in the water. All looking at me.')
     if(came)knock(52,.6,0)
    }

    // One pair of eyes closes at a time. The last one droops first.
    if(armed&&awake&&held&&(closeT+=dt)>B.close){
     let n=floor(random()*awake)
     for(let i=0;i<9;i++){const b=list[i];if(b.lid>1||n-->0)continue
      if(awake===1&&b.lid===0)lid(b,1);else lid(b,2)
      break
     }
     closeT=0;if(awake===1)ctx.say('Stay awake. The light. Look at the light.')
    }
    if(held||!armed){
     away=max(0,away-dt*B.recover);if(away<.2)said=0
     if(armed&&(met+=dt)>B.gaze){ctx.say('They have seen enough of me.');done(B.rest);return}
    }else{
     const a=away;away+=dt
     if(said<1&&away>B.warn){said=1;ctx.say(awake?'They come closer when I look away. LOOK AT THEM.':'They all closed their eyes. Light wakes them.')}
     if(said<2&&away>B.last){said=2;ctx.say(awake?'I can hear the water running off them. TURN ROUND.':'I cannot see my hands. LIGHT THEIR FACES.')}
     if(away>B.warn&&(a<=B.warn||(stepT+=dt)>B.every)){stepT=0;advance();hit('slap',.2+.35*clamp(away/B.kill),pan,.07)} // wet feet
     if(away>=B.kill){done(B.rest);ctx.kill(awake?'I looked away from them.':'I let them all fall asleep.');return}
    }
    // The surf loses a layer per closed pair, and stops when nobody is looking.
    const fear=clamp((away-B.warn)/(B.kill-B.warn))
    threat(held?.25:.35+.65*fear)
    set('surf',away>.5||away<0?0:.015+.1*awake/9,pan)
    if(set('thin',away>B.warn?.015+.07*fear:0,pan))au.thinF.setTargetAtTime(610+240*fear,au.c.currentTime,.2)
    if(away>B.warn){const b=floor(s.elapsed*(1.2+1.8*fear));if(b!==pulse){pulse=b;knock(58,.35+.35*fear,0)}}
   }
  }
 })()

 // ========================================================= 3. THE USHER
 // Chases from in front: it stands where your present path ends. Walk at it
 // and it counts your steps aloud. From the fifth knock, turn sharply: its
 // place was certain, yours was not, so it is erased. The seventh step is its.
 // Turn too early and it is already on the new path, nearer. Stop, and it comes
 // to you, slowly and then not slowly. Dodge early three times and it stops
 // waiting: it hunts, faster than you, and only the late turn still works.
 //
 // MESH (restyle here). Must return root (origin at the feet, front +Z, about
 // 2.6 tall) and arm, a group at the shoulder that carries the arm.
 function buildUsher(){
  const root=new T.Group();scene.add(root);root.visible=false
  const fall={value:0},drag={value:0},tilt={value:new T.Vector2()}
  // Rising, falling and trailing happen in the vertex shader: the cloth itself is still.
  const mat=skinOf(linen,{side:T.DoubleSide,inner:.03,scale:.6,roughness:.72,clearcoat:.21,clearcoatRoughness:.37,runs:.9,
   body:`float level=vRest.y+.16*tide+.06*film.b;
    diffuseColor.rgb*=mix(vec3(.13,.22,.24),vec3(.94,.97,1.),smoothstep(.22,1.08,level));
    diffuseColor.rgb+=vec3(.016,.019,.014)*salt*exp(-abs(level-.64)*49.);`,
   uniforms:{fall,drag,tilt},vertHead:'uniform float fall,drag;uniform vec2 tilt;',
   vert:`float up=clamp(position.y/2.6,0.,1.),low=1.-smoothstep(0.,.5,position.y);
    float heap=.05+.05*sin(position.x*23.)*sin(position.z*19.+position.y*7.);
    transformed.y=mix(position.y,min(position.y,heap+.12*up),smoothstep(0.,1.,fall*1.25-.25*up));
    transformed.xz*=1.+fall*(.35+.5*sin(up*21.+position.x*5.)*up);
    transformed.z-=drag*pow(1.-up,3.)*.5;
    transformed.y+=dot(tilt,transformed.xz)*low;`})
  // A wet sheet over something that is mostly height: small skull, no neck to speak of.
  const form=[[0,.6,.52],[.05,.47,.41],[.2,.395,.32],[.6,.335,.262],[1.2,.292,.215],[1.75,.272,.185],[2.0,.262,.165],[2.12,.225,.145],[2.22,.135,.112],[2.3,.092,.095],[2.4,.088,.104],[2.48,.082,.1],[2.545,.057,.07],[2.575,.02,.024]]
  const R=48,C=91,s=patches([{r:R,c:C,wrap:true}])
  const ridge=(a,n,q)=>{const v=abs(sin(a*n*.5+q));return v*v*(3-2*v)-.55}
  for(let i=0;i<R;i++)for(let j=0;j<C;j++){
   const t=max(0,i-1)/(R-2),a=j/(C-1)*PI*2,k=i*C+j,c=cos(a),q=sin(a)
   let y=2.575*(t<.12?t*t*2.9:lerp(.0418,1,((t-.12)/.88)**.93))
   const e=lerp(.84,1,step(2.1,2.35,y)),w=curve(form,y,1),d=curve(form,y,2)
   let x=w*Math.sign(q)*abs(q)**e,z=d*Math.sign(c)*abs(c)**e
   // Long folds from the shoulder points. They pair up as they rise and die on the skull.
   const p=clamp((2.16-y)/2.1),m=step(2.2,1.5,y),h=step(1.7,.4,y)
   const f=.034*m*ridge(a,9,.35*sin(y*1.3)+.2)+(.05*p+.016)*m*ridge(a,15,.5*sin(y*.9+1))*(.6+.4*sin(a*2+1))+.05*h*ridge(a,26,.3*sin(y*2+a))
    +.007*step(2.5,2.2,y)*step(1.9,2.2,y)*sin(a*11+y*30)
   const g=1+f/hypot(w*.7,d*.9)*(y>2.2?.3:1);x*=g;z*=g
   // The hem has soaked, dragged and scalloped; it runs out longer behind.
   const hem=step(.16,0,y);x*=1+hem*(.13*sin(a*5+1)+.07*sin(a*13));z*=1+hem*(.13*sin(a*5+1)+.06*sin(a*9)+(c<0?.75:0))
   if(y<.09)y=max(.012,y*.6+.016+.02*sin(a*17+t*50)*sin(a*6))
   if(!i)y=.0
   // Where a face would be the cloth has been breathed in, and has stayed in.
   if(c>0&&y>2.24){
    const u=x,b=(dx,dy,rx,ry)=>exp(-(((u-dx)/rx)**2+((y-dy)/ry)**2))
    z-=.021*b(-.032,2.432,.017,.016)+.021*b(.032,2.432,.017,.016)+.042*b(0,2.337,.017,.034)-.01*b(0,2.395,.011,.03)
   }
   z+=.05*step(1.7,2.5,y)                                        // it stoops a little, to look down
   s.pos[k*3]=x;s.pos[k*3+1]=y;s.pos[k*3+2]=z;s.uv[k*2]=a*.95;s.uv[k*2+1]=y*1.35
   const wetLine=step(.95,.12,y+.16*sin(a*4)+.07*sin(a*11)),valley=clamp(.6+f*13,.14,1.15),n=.8+.2*sin(a*3+y*2.2)
   let v=lerp(.082,.012,wetLine)*valley*n
   const stain2=clamp(1-abs(y-1.02-.16*sin(a*4)-.07*sin(a*11))/.03)*.02,rust=step(.3,.9,sin(a*2.5+4)*step(2.1,1.2,y))*.4
   const face=c>0&&y>2.24?1-clamp(.55*exp(-(((x)/.017)**2+((y-2.337)/.036)**2))+.28*exp(-(((abs(x)-.032)/.018)**2+((y-2.432)/.017)**2))):1
   v*=face;paint(s,k,v*(1+.12*rust)+stain2,v*(1.02-.18*rust)+stain2,v*(.9-.42*rust)+stain2*.9)
  }
  relight(s)
  const sheet=new T.Mesh(s.g,mat);sheet.frustumCulled=false;root.add(sheet)
  // The arm: seven bones where there should be two, and four long fingers.
  const B=7,K=5,CA=9,FR=8,FC=7
  const arm=new T.Group();arm.position.set(.2,2.03,.06);root.add(arm)
  const f=patches([{r:B*K+1,c:CA,wrap:true},...Array.from({length:4},()=>({r:FR,c:FC,wrap:true}))])
  for(let k=0;k<f.n;k++){
   const hand=k>=f.list[1].o,i=hand?floor((k-f.list[1].o)%(FR*FC)/FC):floor(k/CA),a=hand?k%FC:k%CA
   const joint=!hand&&(i%K===0||i%K===1)?.7:1,t=hand?1-.55*i/FR:.55+.45*i/(B*K),n=.8+.2*sin(k*1.7)
   paint(f,k,.085*t*joint*n,.082*t*joint*n,.07*t*joint*n);f.uv[k*2]=a*.09;f.uv[k*2+1]=i*.06
  }
  const limb=new T.Mesh(f.g,skinOf(hide,{scale:.7,roughness:.42,clearcoat:.8,clearcoatRoughness:.2,uniforms:{},runs:1.01}));limb.frustumCulled=false;arm.add(limb)
  const stain=add(root,stainGeo,stainMat.clone(),0,.05);stain.scale.set(.95,1,1.1)
  const drip=drips(root,8);for(let i=0;i<8;i++)drip.from.set([0,-9,0,0],i*4)
  return {root,arm,limb,f,B,K,CA,FR,FC,fall,drag,tilt,stain,drip,reach:0,curl:0,trail:0,wait:9}
 }
 // up: 1 standing, 0 a heap of wet cloth. steps: how many joints have opened.
 function animateUsher(o,s,up,steps,walking,pace,yaw,x,z){
  const dt=s.dt;o.fall.value=1-up;o.arm.visible=up>.45;o.drip.m.visible=up>.9
  const g=lean(x,z,yaw);o.tilt.value.set(g.x,g.z);o.stain.rotation.set(-Math.atan(g.z),0,Math.atan(g.x))
  o.stain.material.opacity=.85*clamp(up*1.6)
  o.trail+=((walking?clamp(.25+pace*.2):0)-o.trail)*ease(3,dt);o.drag.value=o.trail
  if(up<.5){o.reach=o.curl=0;o.wait=9;return}
  // Each knock lets one more joint go. Between knocks it does not move at all.
  const want=clamp((steps+1)/7),close=steps>4?1:0
  o.reach+=(want-o.reach)*ease(8,dt);o.curl+=(close-o.curl)*ease(3,dt);o.wait+=dt
  if(o.wait<.05||(abs(want-o.reach)<.002&&abs(close-o.curl)<.002&&o.wait<1))return
  o.wait=0;armOfUsher(o);o.drip.run(s.elapsed)
 }
 const bone=new Float32Array(8*3),stem=new Float32Array(36*3)
 function armOfUsher(o){
  const {f,B,K,CA,FR,FC}=o,Q=f.pos,len=.29
  let a=0,yaw=.85,x=0,y=0,z=0
  // Folded, the bones lie against each other like a rule. Open, they arch out over your path.
  const rest=[-.35,.62,-.12,-.34,-.3,-.22,-.02]
  for(let i=0;i<B;i++){
   const w=step(0,1,o.reach*B-i),shut=i?(i&1?2.86:-2.86):-1.25
   a+=lerp(shut,rest[i],w);yaw-=(.1+.42*o.curl*(i>2?1:0))*-w*(i?1:0)
   const l=len*(1+.12*sin(i*2.3))
   bone[i*3]=x;bone[i*3+1]=y;bone[i*3+2]=z
   const h=cos(a)*l;x+=h*cos(yaw);y+=sin(a)*l;z+=h*sin(yaw)
  }
  bone[B*3]=x;bone[B*3+1]=y;bone[B*3+2]=z
  const n=B*K+1
  for(let i=0;i<n;i++){
   const b=min(B-1,floor(i/K)),t=i===n-1?1:[0,.09,.35,.65,.91][i-b*K]
   for(let c=0;c<3;c++)stem[i*3+c]=lerp(bone[b*3+c],bone[b*3+3+c],t)
  }
  for(let i=0;i<n;i++){
   const p=max(0,i-1)*3,q=min(n-1,i+1)*3,k=i%K,t=i/(n-1)
   const r=(k===0?.04:k===1||k===4?.034:.022)*(1-.32*t)*(i===n-1?.75:1)
   tube(Q,(f.list[0].o+i*CA)*3,CA,stem[i*3],stem[i*3+1],stem[i*3+2],stem[q]-stem[p],stem[q+1]-stem[p+1],stem[q+2]-stem[p+2],r,1)
  }
  // Fingers carry on from the last bone, folded into the palm until the end.
  const l=len,dx=(x-bone[B*3-3])/l,dy=(y-bone[B*3-2])/l,dz=(z-bone[B*3-1])/l,h=hypot(dx,dz)||1,sx=-dz/h,sz=dx/h,grip=lerp(2.1,.35+.5*o.curl,step(.55,1,o.reach))
  for(let j=0;j<4;j++){
   const g=(j-1.5);let X=x-dx*.03+sx*g*.02,Y=y-dy*.03,Z=z-dz*.03+sz*g*.02,q=0
   for(let i=0;i<FR;i++){
    const spread=g*.16,c=cos(q),e=sin(q)
    // bend about the palm's own axis, toward the ground
    const ux=dx*c+sx*spread+dx/h*0,uy=dy*c-e*(h),uz=dz*c+sz*spread,vx=ux+dx/h*dy*e,vz=uz+dz/h*dy*e
    const r=(i%3===0&&i?.0125:.0095)*(1-.75*(i/(FR-1))**3)*(i?1:1.5)
    tube(Q,(f.list[1+j].o+i*FC)*3,FC,X,Y,Z,vx,uy,vz,r,1)
    const d=.062*(1-.1*abs(g-.3));X+=vx*d;Y+=uy*d;Z+=vz*d;q+=i%3===0?grip*.42:grip*.05
   }
  }
  relight(f)
  const P=o.arm.position
  for(let i=0;i<8;i++){const b=i*3,k=i*4;o.drip.from[k]=bone[b]+P.x;o.drip.from[k+1]=bone[b+1]+P.y-.03;o.drip.from[k+2]=bone[b+2]+P.z}
 }
 // One ring of a tube at (x,y,z), square to the direction (tx,ty,tz).
 function tube(Q,k,n,x,y,z,tx,ty,tz,r,flat){
  let l=hypot(tx,ty,tz)||1;tx/=l;ty/=l;tz/=l
  let nx=-tx*ty,ny=1-ty*ty,nz=-tz*ty;l=hypot(nx,ny,nz)
  if(l<.02){nx=0;ny=0;nz=1;l=1}
  nx/=l;ny/=l;nz/=l
  const bx=ty*nz-tz*ny,by=tz*nx-tx*nz,bz=tx*ny-ty*nx
  for(let j=0;j<n;j++){
   const a=j/(n-1)*PI*2,c=cos(a)*r,e=sin(a)*r*flat
   Q[k++]=x+nx*c+bx*e;Q[k++]=y+ny*c+by*e;Q[k++]=z+nz*c+bz*e
  }
 }
 const usher=(()=>{
  const look=buildUsher(),{root}=look
  let on=false,x=0,z=0,warn=0,steps=0,rise=0,off=0,idle=0,pace=0,turns=0,hunt=0,life=0,rest=U.first,steady=0,fade=0,said=0
  const gapNow=()=>U.touch+v*(U.warn-warn)
  function place(gap,known=0){
   const ux=vx/v,uz=vz/v
   for(let g=gap;g>=U.minGap;g-=1.5){
    const a=player.x+ux*g,b=player.z+uz*g
    if(open(a,b)){x=a;z=b;warn=known;steps=rise=off=idle=0;return true}
   }
   return false
  }
  const leave=t=>{on=false;rest=t;steady=0}
  return {
   reset(){leave(U.first);fade=said=0;root.visible=false},
   hide(){on=false;fade=0;root.visible=false},
   get on(){return on},get x(){return x},get z(){return z},get warn(){return warn},get steps(){return steps},
   update(s,blocked){
    const dt=s.dt,moving=v>.6*stroll
    if(!on){
     // Leaving: it folds down into its own hem.
     if(fade>0){fade=max(0,fade-dt*1.4);animateUsher(look,s,fade,0,false,0,root.rotation.y,x,z)}
     root.visible=fade>0;set('sub',0)
     rest-=dt;steady=moving&&!blocked?steady+dt:0
     if(rest<=0&&steady>1.2&&armed){
      if(place(U.gap)){on=true;life=U.life;fade=1;said=turns=hunt=0}else steady=.4
     }
     return
    }
    life-=dt
    if(blocked||(life<=0&&warn<1))return leave(U.rest)
    rise=min(1,rise+dt*1.6)
    let dx=x-player.x,dz=z-player.z,d=hypot(dx,dz)||.001
    const dot=moving?(vx*dx+vz*dz)/(v*d):0,sine=moving?abs(vx*dz-vz*dx)/(v*d):0
    const coming=moving&&dot>0&&sine*d<max(1.2,d*.12)
    idle=moving?0:idle+dt
    const walking=hunt>0||idle>U.idle

    // Escape: it was certain of you, and you turned.
    if(moving&&warn>1&&steps>=U.turnFrom&&d>U.touch&&((dot<0&&!hunt)||sine>U.turnSin)){
     knock(44,.5,0);ctx.say('It was certain of me. I turned.');return leave(U.erased)
    }
    if(coming||walking)warn+=dt
    // Give the player their full warning: a runner sees it recede.
    if(!hunt&&coming&&warn<U.warn&&d<gapNow()){
     const g=gapNow(),nx=player.x+dx/d*g,nz=player.z+dz/d*g
     if(dry(nx,nz)){x=nx;z=nz;d=g}
    }
    if(hunt&&(hunt+=dt)>U.huntTime)return leave(U.rest)
    pace=hunt?v+U.hunt:walking?min(U.rush,U.walk+U.accel*(idle-U.idle)):0
    if(walking&&d>(warn<U.warn?2.4:.9)){const k=pace*dt/d;x-=dx*k;z-=dz*k;d-=pace*dt}
    // Turned early, or walked off: it is already down the new path, closer.
    off=!hunt&&moving&&(dot<=0||sine*d>U.miss)?off+dt:0
    // It remembers the warning already given, so each early turn leaves less time.
    if(off>U.lost){
     const known=min(warn*.6,U.keep)
     if(!place(max(U.minGap,min(d*U.shrink,U.touch+v*(U.warn-known))),known))return leave(12)
     knock(70,.45,0)
     if(++turns>=U.patience){hunt=.01;warn=0;said=2;ctx.say('It is tired of waiting. It is coming. Turn on the last knock.')}
     else{said=max(said,1);ctx.say('It is already where I turned. Nearer.')}
     return
    }

    aim(x,ground(x,z)+2.2,z)
    if(said<1&&(coming||walking)){said=1;ctx.say('Someone is standing exactly where I am going.')}
    if(said<2&&steps>=1){said=2;ctx.say(walking?'I stopped, so it is coming to me.':'It is counting my steps. Turn on six.')}
    const n=floor((U.touch+U.step*7-d)/U.step)
    if(n>steps&&n<7){steps=n;knock(88+17*n,.26+.05*n,eye.pan)}
    if(d<=U.touch){
     if(warn>=U.warn&&armed){leave(U.rest);ctx.kill('I arrived where it expected me. Turn on the sixth knock.');return}
     if(warn<U.warn){if(moving)return leave(8);d=U.touch} // not warned enough: it waits, arm out
    }

    root.visible=true;fade=1
    root.position.set(x,ground(x,z)-.04,z);root.rotation.y=atan2(player.x-x,player.z-z)
    animateUsher(look,s,rise,steps,walking,pace,root.rotation.y,x,z)
    threat(.25+.75*clamp(1-d/16))
    set('sub',.07+.3*clamp(1-d/20),0)
   }
  }
 })()

 const all=[waver,bathers,usher]
 let hidden=false
 return {
  hunters:{waver,bathers,usher}, // for debugging and tests
  update(s){
   wet.value=s.elapsed
   if(s.take!==take){
    take=s.take;clock=0;px=player.x;pz=player.z;vx=vz=v=0;hidden=false
    setView(s);for(const h of all)h.reset()
   }
   const active=!(s.dead>0||s.top||s.won)
   masterLevel(active&&!s.muted)
   if(!active){
    px=player.x;pz=player.z;vx=vz=v=0
    if((s.top||s.won)&&!hidden){hidden=true;for(const h of all)h.hide()}
    return
   }
   if(hidden){hidden=false;for(const h of all)h.reset()}
   clock+=s.dt;armed=clock>TUNE.grace&&!burnMode&&!(s.elapsed<ctx.shared?.safeUntil)
   setView(s)
   // Real motion, not key presses or gaze. Ignore teleports.
   const mx=player.x-px,mz=player.z-pz,k=ease(16,s.dt)
   px=player.x;pz=player.z
   if(hypot(mx,mz)<2&&s.dt>0){vx+=(mx/s.dt-vx)*k;vz+=(mz/s.dt-vz)*k}else vx=vz=0
   v=hypot(vx,vz)
   // One hunter at a time: the others hold back rather than overlap unfairly.
   bathers.update(s,usher.on||waver.near<16);bathers.show(s)
   // Hiding works on the two that hunt. It cannot work on the Bathers: being seen is the point.
   const hid=sheltered()
   waver.update(s,bathers.on||usher.on||hid,hid)
   if(!burnMode)usher.update(s,bathers.on||waver.near<16||hid)
  }
 }
 function setView(s){
  sy=sin(s.yaw);cy=cos(s.yaw);sp=sin(s.pitch);cp=cos(s.pitch)
  tanV=Math.tan(cam.fov*PI/360);tanH=tanV*cam.aspect
 }
}
