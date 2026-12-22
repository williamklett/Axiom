// Four places on the outer island, each with one law nobody tells you.
//   THE HEAD      face the sea.                     Everything loose on it already does.
//   THE BOWL      carry no light.                   The floor is littered with dead lanterns.
//   THE LONG DUNE do not stand on the skyline.      Every post is snapped off at the same level.
//   THE KNOLLS    never do one thing for too long.  Light walks through the grass, in time.
// Breaking a law fills that zone's own meter; obeying drains it. Only ctx.kill() ends a take.
// This module also moves the player: a wind along the dune's crest carries whoever runs west with it.
import * as sites from './places.js'
const {sin,cos,hypot,atan2,PI,max,min,abs,floor}=Math,TAU=2*PI

// Seconds, metres, metres per second, degrees where named so.
export const TUNE={
 grace:45,settle:2.5,drain:2,          // quiet start of a take; time inside before a law bites; recovery rate
 moving:.5,                            // slower than this is resting (backing uphill is only .9)
 deaths:2,learned:30,                  // deaths that earn a clearer tell; seconds survived that end it for good
 head:{kill:4.5,back:100,stones:15,gap:3.3,tufts:150,rags:16},
 bowl:{kill:4,lanterns:34,gutter:2.6,relight:22,refuge:2.5},
 dune:{kill:4.5,below:.5,from:41,to:53,row:3.3,step:1.7,wind:4}, // a run is 4.85 m/s; the wind is added to it
 // The ground pulses every 3 s, not 4: the north knolls lie under the tower's law, which
 // kills after 3.6 s of rest, so a 4 s beat would have taught players to die there.
 knolls:{kill:3.5,hold:4,flip:.6,beat:3,wave:26,tufts:170},
 seam:{perMetre:8,tall:2.6,opacity:.55},
 veil:.88,tone:.05,low:.42
}
// Ellipses {x,z,rx,rz}; the dune is a piece of a ring about the origin {from,to (metres),mid,half (radians)}.
export const ZONES=[
 {name:'The Head',x:8,z:-57,r:20,rx:20,rz:13,rule:'Face the sea (north). Your back to it erases you.'},
 {name:'The Bowl',x:36,z:44,r:12.5,rx:12.5,rz:12.5,rule:'No light. The torch must be off, except inside the shack.'},
 {name:'The Long Dune',x:-35,z:32.8,r:21,from:36,to:61,mid:2.39,half:.34,rule:'Stay below the skyline. The crest erases you.'},
 {name:'The East Knolls',x:51,z:2,r:19,rx:13,rz:19,rule:'Alternate. Never move or rest for more than 4 s.'}
]
const HEAD=0,BOWL=1,DUNE=2,KNOLLS=3
export function inside(z,x,y){                   // z: a ZONES entry; x,y: world x and z
 if(z.rx)return ((x-z.x)/z.rx)**2+((y-z.z)/z.rz)**2<1
 const r=hypot(x,y);return r>z.from&&r<z.to&&abs(atan2(y,x)-z.mid)<z.half
}
export function zoneAt(x,z){for(let i=0;i<4;i++)if(inside(ZONES[i],x,z))return i;return -1}

const CLUES=['I turned my back on the water.','It put out the lanterns, then mine.',
 'Nothing is left standing on that ridge.','I kept on too long without changing.']
const KILL=[TUNE.head.kill,TUNE.bowl.kill,TUNE.dune.kill,TUNE.knolls.kill]
const PITCH=[98,65,131,82]
const SCAN='repeating-linear-gradient(0deg,#0000 0 2px,#0004 2px 4px)'
const VEILS=[
 `linear-gradient(0deg,#dfe8ea 0%,#b9c8cd99 26%,#5a6a7033 60%,#10181c99 100%),${SCAN}`,                 // spray, from behind and below
 `radial-gradient(ellipse at 50% 52%,#000 0%,#050302f2 24%,#1a0d0599 58%,#3a200a66 100%),${SCAN}`,      // the dark starts where the beam was
 `linear-gradient(0deg,#1a140c 0%,#6d5a3a88 44%,#e6d3a4cc 51%,#7d6a4a77 60%,#1c160ecc 100%),${SCAN}`,   // a skyline closing on you
 `radial-gradient(ellipse at 50% 50%,#0000 12%,#1b2a1799 52%,#071007f5 100%),${SCAN}`                  // grass, from all sides
]
const clamp=(v,a=0,b=1)=>max(a,min(b,v)),smooth=t=>{t=clamp(t);return t*t*(3-2*t)}

export function create(ctx){
 if(ctx.burnMode)return {update(){}}
 const {T,scene,ground,player,torch,blockers}=ctx
 let seed=5150
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const menu=document.querySelector?.('dialog')

 // ---------- Where things may stand ----------
 const small=(sites.PLACES??[]).filter(p=>p.r<=6)              // other people's buildings; big ruins are covered by blockers
 function clear(x,z,pad,low=.4){
  if(ground(x,z)<low)return false
  for(const [a,b,r] of blockers)if(hypot(x-a,z-b)<r+pad)return false
  for(const p of small)if(hypot(x-p.x,z-p.z)<p.r+pad)return false
  return true
 }
 function scatter(i,n,pad,gap,low){                // up to n clear spots inside zone i
  const Z=ZONES[i],out=[]
  for(let k=0;k<n*30&&out.length<n;k++){
   const x=Z.x+(rand()*2-1)*Z.r,z=Z.z+(rand()*2-1)*Z.r
   if(inside(Z,x,z)&&clear(x,z,pad,low)&&!out.some(p=>hypot(p[0]-x,p[1]-z)<gap))out.push([x,z])
  }
  return out
 }
 const helped=[[],[],[],[]]                        // materials that brighten when a player needs the hint
 const lambert=(i,color,glow=0,help=0,o)=>{
  const m=new T.MeshLambertMaterial({color,emissive:color,emissiveIntensity:glow,...o})
  if(help)helped[i].push({m,glow,help})
  return m
 }
 const O=new T.Object3D();O.rotation.order='YXZ'
 function props(geo,mat,list,put){                 // one draw call per kind of thing
  if(!list.length)return null
  const m=new T.InstancedMesh(geo,mat,list.length)
  list.forEach((p,i)=>{O.rotation.set(0,0,0);O.scale.set(1,1,1);put(p,i);O.updateMatrix();m.setMatrixAt(i,O.matrix)})
  m.computeBoundingSphere();m.receiveShadow=true;scene.add(m);return m
 }
 // A tuft of thin blades, 1 m tall, all leaning by `lean` toward -z (north).
 function tuft(lean){
  const v=[],n=[]
  for(let i=0;i<9;i++){
   const a=i*2.4,r=.03+.012*i,x=r*cos(a),z=r*sin(a),h=.6+.4*sin(i*3.7)**2,w=.022
   const c=cos(a),s=sin(a),mx=x*2.2,mz=z*2.2-lean*.3*h,tx=x*3.4,tz=z*3.4-lean*h
   v.push(x-w*s,0,z+w*c,x+w*s,0,z-w*c,mx,h*.6,mz, mx-w*s*.7,h*.55,mz+w*c*.7,mx+w*s*.7,h*.55,mz-w*c*.7,tx,h*(1-.25*lean),tz)
   for(let k=0;k<6;k++)n.push(0,1,0)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  return g
 }
 // A torn strip of cloth, 1 m long toward -z, hung from its near edge.
 const cloth=(()=>{
  const g=new T.PlaneGeometry(1,.34,6,2).rotateY(PI/2).translate(0,0,-.5),p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const l=-p.getZ(i),y=p.getY(i)
   p.setXYZ(i,.09*sin(l*7)*l,y*(1-.45*l)-.22*l*l+(l>.95?.06*sin(i*5):0),-l)
  }
  g.computeVertexNormals();return g
 })()
 const stake=new T.CylinderGeometry(.03,.05,1,6).translate(0,.5,0)
 const wood=lambert(0,0xb4a78e,0,0,{map:ctx.surfaces.bark}),ragged={side:T.DoubleSide}

 // ============================================================ THE HEAD
 // Walking up from inland you only ever see backs. Turn round, and every face looks past you.
 {
  const C=TUNE.head,spots=[]
  for(let x=ZONES[HEAD].x-18;x<ZONES[HEAD].x+18&&spots.length<C.stones;x+=C.gap*.5){
   const z=-53.5+1.6*sin(x*.35)
   if(inside(ZONES[HEAD],x,z)&&clear(x,z,.75)&&!spots.some(p=>hypot(p[0]-x,p[1]-z)<C.gap))spots.push([x,z])
  }
  for(const p of scatter(HEAD,C.stones-spots.length+4,1,4))if(spots.every(q=>hypot(p[0]-q[0],p[1]-q[1])>C.gap))spots.push(p)
  const shape=spots.map(([x,z])=>({x,z,y:ground(x,z)-.25,h:1.45+rand()*.6,w:.55+rand()*.2,turn:(rand()-.5)*.16,tip:-.05-rand()*.07}))
  const slab=new T.CylinderGeometry(.36,.5,1,7,4).scale(1,1,.55).translate(0,.5,0),p=slab.attributes.position
  for(let i=0;i<p.count;i++){const y=p.getY(i),k=1+.09*sin(y*11+p.getX(i)*6);p.setX(i,p.getX(i)*k*(y>.95?.72:1));p.setZ(i,min(.3,max(-.2,p.getZ(i))))}
  slab.computeVertexNormals()
  const put=q=>{O.position.set(q.x,q.y,q.z);O.rotation.set(q.tip,q.turn,0);O.scale.set(q.w/.5,q.h,1)}
  props(slab,lambert(HEAD,0x797a71,0,0,{map:ctx.surfaces.lime}),shape,put)
  for(const q of shape)ctx.contact(q.x,q.z,.89,.73)
  // The pale side: a smooth oval, no features.
  props(new T.SphereGeometry(1,18,16).scale(.22,.174,.079).translate(0,.66,-.188),lambert(HEAD,0xd9d2c4,.1,.5,{map:ctx.surfaces.lime}),shape,put)
  for(const q of shape)blockers.push([q.x,q.z,.34])
  props(tuft(.95),lambert(HEAD,0x8d8f6c,.02,.12,ragged),scatter(HEAD,C.tufts,.1,.5),([x,z])=>{
   O.position.set(x,ground(x,z)-.03,z);O.rotation.y=(rand()-.5)*.3;O.scale.setScalar(.45+rand()*.5)})
  const flags=scatter(HEAD,C.rags,.4,3.4).map(([x,z])=>({x,z,y:ground(x,z)-.1,h:1.3+rand()*.7,l:.7+rand()*.6}))
  props(stake,wood,flags,q=>{O.position.set(q.x,q.y,q.z);O.rotation.x=-.12;O.scale.set(1,q.h,1)})
  props(cloth,lambert(HEAD,0xb7a98f,.03,.3,ragged),flags,(q,i)=>{
   O.position.set(q.x,q.y+q.h*.9,q.z-q.h*.11);O.rotation.y=.12*sin(i*4);O.scale.set(1,1,q.l)})
 }

 // ============================================================ THE BOWL
 const glow=(()=>{                                 // a soft round dot, for the seams and the last flame
  const n=32,d=new Uint8Array(n*n*4)
  for(let i=0;i<n*n;i++){const r=hypot(i%n-15.5,floor(i/n)-15.5)/16;d.fill(255,i*4,i*4+3);d[i*4+3]=255*max(0,1-r)**2}
  const t=new T.DataTexture(d,n,n);t.magFilter=T.LinearFilter;t.needsUpdate=true;return t
 })()
 const lamp={x:0,z:0,y:0,out:0,wait:0,mat:null,halo:null}
 {
  const frame=[0,.3].map(y=>new T.CylinderGeometry(.085,.1,.05,8).translate(0,y+.02,0))
  const bars=new T.TorusGeometry(.094,.006,5,18).rotateX(PI/2).translate(0,.17,0)
  const hood=new T.ConeGeometry(.085,.1,8).translate(0,.39,0)
  const iron=lambert(BOWL,0x3b3230,0,0,ragged),dead=lambert(BOWL,0x9aa39b,.015,.35),cage=lambert(BOWL,0x332b29)
  const all=scatter(BOWL,TUNE.bowl.lanterns,.25,.9)
  const lie=([x,z],i)=>{                           // most have fallen over
   const flat=i%4!==0
   O.position.set(x,ground(x,z)+(flat?.07:-.01),z);O.rotation.set(flat?PI/2-.1:.08*sin(i),i*2.4,0);O.scale.setScalar(.9+.35*sin(i*1.7)**2)
  }
  for(const g of [...frame,hood])props(g,iron,all,lie)
  props(bars,cage,all,lie)
  for(let i=0;i<4;i++)props(new T.CylinderGeometry(.006,.006,.26,5).translate(.09*cos(i*PI/2),.17,.09*sin(i*PI/2)),cage,all,lie)
  props(new T.CylinderGeometry(.065,.075,.24,8).translate(0,.17,0),dead,all,lie)
  // The last one, on a post, on the open floor.
  const Z=ZONES[BOWL];lamp.x=Z.x;lamp.z=Z.z-6
  for(let k=0,best=1e9;k<90;k++){
   const a=k*2.4,r=4.7+(k%5)*.5,x=Z.x+r*cos(a),z=Z.z+r*sin(a),cost=abs(r-5.2)+hypot(x,z)*.03  // near the inland side
   if(cost<best&&clear(x,z,.45)){best=cost;lamp.x=x;lamp.z=z}
  }
  const y=ground(lamp.x,lamp.z);lamp.y=y+1.35
  const add=(g,m,h,sy=1)=>{const o=new T.Mesh(g,m);o.position.set(lamp.x,h,lamp.z);o.scale.y=sy;scene.add(o);return o}
  add(stake,wood,y-.1,1.36);for(const g of [...frame,hood])add(g,iron,lamp.y-.1)
  lamp.mat=new T.MeshBasicMaterial({color:0xffb45a});lamp.on=new T.Color(0xffb45a);lamp.off=new T.Color(0x14100c)
  add(new T.CylinderGeometry(.065,.075,.24,8).translate(0,.17,0),lamp.mat,lamp.y-.1)
  lamp.halo=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xff9a3c,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  lamp.halo.position.set(lamp.x,lamp.y+.07,lamp.z);lamp.halo.scale.setScalar(2.6);scene.add(lamp.halo)
 }
 // With the torch off, the whole bowl is a hiding place. r is 0 until then.
 const dark={x:ZONES[BOWL].x,z:ZONES[BOWL].z,r:0};ctx.shared?.hides?.push(dark)
 // The shack on the floor is under a roof, and exempt: the one place down here where a light is allowed.
 const shack=(sites.PLACES??[]).find(p=>p?.name==='shack')
 const roofed=()=>!!shack&&hypot(player.x-shack.x,player.z-shack.z)<TUNE.bowl.refuge
 let flame=1
 function gutter(s){
  const d=hypot(player.x-lamp.x,player.z-lamp.z),Z=ZONES[BOWL]
  if(d>TUNE.bowl.relight)lamp.out=lamp.wait=0      // it is burning again whenever you come back
  else if(!lamp.out&&hypot(player.x-Z.x,player.z-Z.z)<10.5){
   lamp.wait+=s.dt                                 // over the rim: wait to be looked at, but not for ever
   const f=(-sin(s.yaw)*(lamp.x-player.x)-cos(s.yaw)*(lamp.z-player.z))/(d||1)
   if(f>.8||lamp.wait>4)lamp.out=.001
  }
  if(lamp.out)lamp.out=min(1,lamp.out+s.dt/TUNE.bowl.gutter)
  // Two slow sags, then nothing. Alive, it only breathes.
  const want=lamp.out?(1-smooth(lamp.out))*(1-.45*sin(lamp.out*PI*2.5)**2):.92+.08*sin(s.elapsed*2.1)
  if(abs(want-flame)<.002&&want!==0)return
  flame=want;lamp.mat.color.lerpColors(lamp.off,lamp.on,flame);lamp.halo.material.opacity=.75*flame
 }

 // ============================================================ THE LONG DUNE
 // Crest height by bearing. Posts are cut level half a metre below it: where a post cannot stand, nor can you.
 const D=ZONES[DUNE],N=128,crest=new Float32Array(N+1)
 for(let i=0;i<=N;i++){
  const a=D.mid-D.half+2*D.half*i/N;crest[i]=-9
  for(let r=TUNE.dune.from;r<=TUNE.dune.to;r+=.25)crest[i]=max(crest[i],ground(r*cos(a),r*sin(a)))
 }
 function skyline(x,z){                            // feet above this height are on the skyline
  const u=clamp((atan2(z,x)-D.mid+D.half)/(2*D.half))*N,i=min(N-1,floor(u))
  return crest[i]+(crest[i+1]-crest[i])*(u-i)-TUNE.dune.below
 }
 {
  const C=TUNE.dune,posts=[],shards=[]
  for(let a=D.mid-D.half+.04;a<D.mid+D.half;a+=C.row/47)for(let r=C.from-2;r<=C.to+1;r+=C.step){
   const b=a+(rand()-.5)*.012,x=r*cos(b),z=r*sin(b)
   if(!clear(x,z,.2))continue
   const y=ground(x,z),h=skyline(x,z)-y
   if(h>.12&&h<2.9)posts.push({x,z,y:y-.2,h:h+.2,a:b})
   else if(h<=.12&&rand()<.6)shards.push({x,z,y,a:rand()*TAU})   // what is left of the ones on top
  }
  const post=new T.CylinderGeometry(.075,.085,1,7).translate(0,.5,0)
  props(post,wood,posts,q=>{O.position.set(q.x,q.y,q.z);O.scale.set(1,q.h,1)})
  // Fresh wood at the break, so the cuts read as one level line.
  props(new T.CylinderGeometry(.045,.078,.07,7),lambert(DUNE,0xd8bd8a,.06,.55),posts,q=>O.position.set(q.x,q.y+q.h,q.z))
  props(new T.CylinderGeometry(.03,.07,.8,5).rotateZ(PI/2),lambert(DUNE,0x9b8767,.02,.2),shards,q=>{
   O.position.set(q.x,q.y+.04,q.z);O.rotation.y=q.a;O.scale.setScalar(.5+.6*abs(sin(q.a)))})
  // Rags stream west: the wind up there goes one way.
  props(cloth,lambert(DUNE,0xb7a98f,.03,.1,ragged),posts.filter((q,i)=>i%4===1&&q.h>.7),q=>{
   O.position.set(q.x,q.y+q.h-.2,q.z);O.rotation.y=atan2(sin(q.a),-cos(q.a));O.scale.set(1,1,.8)})
 }
 let lx=player.x,lz=player.z
 // Moves the player: running west along the crest, the wind adds its own speed.
 function wind(dt){
  const dx=player.x-lx,dz=player.z-lz,m=hypot(dx,dz),r=hypot(player.x,player.z)
  if(m<1e-4||m>1.5)return
  const wx=-player.z/r,wz=player.x/r,along=(dx*wx+dz*wz)/m
  if(along<.5)return
  const k=TUNE.dune.wind*along*dt,x=player.x+wx*k,z=player.z+wz*k,h=ground(x,z)
  if(h<.1)return
  for(let i=0;i<blockers.length;i++)if(hypot(x-blockers[i][0],z-blockers[i][1])<blockers[i][2]+.26)return
  player.x=x;player.z=z;if(player.y<h)player.y=h
 }

 // ============================================================ THE KNOLLS
 // Rings of faint light leave wherever you stand, one every beat. They ride with you, so the beat holds as you walk.
 const pulse={uFrom:{value:new T.Vector2()},uBeat:{value:0},uGain:{value:1},uFog:{value:.015}}
 const RING=`uniform vec2 uFrom;uniform float uBeat,uGain;varying vec2 vAt;
 float ring(){float d=distance(vAt,uFrom),q=fract(uBeat-d/${TUNE.knolls.wave.toFixed(1)});
  return uGain*pow(.5+.5*cos(6.2832*(q-.5)),3.)*exp(-d*.045);}\n`
 {
  const Z=ZONES[KNOLLS],w=2*Z.rx,h=2*Z.rz
  // Same half-metre grid as the island's own terrain, so the sheet lies exactly on it.
  const g=new T.PlaneGeometry(w,h,w*2,h*2).rotateX(-PI/2).translate(Z.x,0,Z.z),p=g.attributes.position
  for(let i=0;i<p.count;i++)p.setY(i,ground(p.getX(i),p.getZ(i))+.035)
  g.computeBoundingSphere()
  const sheet=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,uniforms:pulse,
   vertexShader:`varying vec2 vAt;varying float vDepth,vDry;
   void main(){vAt=position.xz;vDry=smoothstep(.1,.5,position.y);vec4 e=modelViewMatrix*vec4(position,1.);vDepth=-e.z;gl_Position=projectionMatrix*e;}`,
   fragmentShader:RING+`varying float vDepth,vDry;uniform float uFog;
   void main(){vec2 k=(vAt-vec2(${Z.x.toFixed(1)},${Z.z.toFixed(1)}))/vec2(${Z.rx.toFixed(1)},${Z.rz.toFixed(1)});
    float edge=1.-smoothstep(.7,1.,length(k)),f=vDepth*uFog;
    float mottle=.82+.18*sin(vAt.x*5.1+sin(vAt.y*3.7)*2.)*sin(vAt.y*4.3);
    gl_FragColor=vec4(vec3(.62,.8,.6)*.17*ring()*edge*vDry*mottle*exp(-f*f),1.);}`}))
  sheet.renderOrder=1;scene.add(sheet)
  const grass=lambert(KNOLLS,0x7f8a62,.01,0,ragged)
  grass.customProgramCacheKey=()=>'zones-pulse'
  grass.onBeforeCompile=q=>{
   Object.assign(q.uniforms,pulse)
   q.vertexShader='varying vec2 vAt;varying float vTip;\n'+q.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n vTip=position.y;vAt=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xz;')
   q.fragmentShader='varying float vTip;\n'+RING+q.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(.62,.8,.6)*.5*ring()*vTip;')
  }
  props(tuft(.3),grass,scatter(KNOLLS,TUNE.knolls.tufts,.1,.6),([x,z])=>{
   O.position.set(x,ground(x,z)-.03,z);O.rotation.y=rand()*TAU;O.scale.setScalar(.5+rand()*.55)})
 }
 // One streak at a time. Changing for less than `flip` seconds does not count as changing.
 const beat={moving:false,held:0,other:0}
 function rhythm(moving,dt){
  beat.held+=dt;beat.other=moving===beat.moving?0:beat.other+dt
  if(beat.other>TUNE.knolls.flip){beat.moving=moving;beat.held=beat.other;beat.other=0}
  return beat.held>TUNE.knolls.hold
 }

 // ============================================================ SEAMS
 // The base game marks a change of law with floating spray. So does this, thinner.
 const spray=(()=>{
  const v=[],c=[],tint=new T.Color(),hues=[0xcfe9f2,0xe8c79a,0xf0dfb0,0xbfe0b4]
  const speck=(i,x,z)=>{
   x+=(rand()-.5)*.35;z+=(rand()-.5)*.35
   const y=ground(x,z);if(y<.04)return
   v.push(x,y+rand()**3*TUNE.seam.tall,z);tint.set(hues[i]).multiplyScalar(.6+.4*rand());c.push(tint.r,tint.g,tint.b)
  }
  ZONES.forEach((Z,i)=>{
   if(Z.rx){
    for(let a=0;a<TAU;){const x=Z.rx*cos(a),z=Z.rz*sin(a);speck(i,Z.x+x,Z.z+z);a+=1/TUNE.seam.perMetre/hypot(Z.rx*sin(a),Z.rz*cos(a))}
    return
   }
   for(const r of [Z.from,Z.to])for(let a=Z.mid-Z.half;a<Z.mid+Z.half;a+=1/TUNE.seam.perMetre/r)speck(i,r*cos(a),r*sin(a))
   for(const a of [Z.mid-Z.half,Z.mid+Z.half])for(let r=Z.from;r<Z.to;r+=1/TUNE.seam.perMetre)speck(i,r*cos(a),r*sin(a))
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  const m=new T.Points(g,new T.PointsMaterial({size:.11,map:glow,vertexColors:true,transparent:true,depthWrite:false,opacity:TUNE.seam.opacity}))
  scene.add(m);return m
 })()

 // ============================================================ WHAT IT DOES TO THE TAPE
 const veil=document.createElement('div'),film=document.getElementById?.('film')
 veil.id='zone-loss';veil.style.cssText='position:fixed;inset:0;pointer-events:none;opacity:0'
 if(film?.after)film.after(veil);else document.body?.append(veil)
 let shown=0,worn=-1
 function cover(i,v){
  if(i>=0&&i!==worn){worn=i;veil.style.background=VEILS[i]}
  if(abs(v-shown)>.004||(v===0&&shown!==0)){shown=v;veil.style.opacity=v}
 }
 let au=null,toneAt=-1
 function wake(){
  if(au){if(au.c.state==='suspended')au.c.resume();return}
  const AC=globalThis.AudioContext||globalThis.webkitAudioContext
  if(!AC)return
  const c=new AC(),out=c.createGain(),soft=c.createBiquadFilter()
  out.gain.value=0;soft.type='lowpass';soft.frequency.value=900;soft.connect(out);out.connect(c.destination)
  const [a,b]=[0,1].map(()=>{const o=c.createOscillator();o.type='triangle';o.connect(soft);o.start();return o.frequency})
  au={c,gain:out.gain,a,b}
 }
 addEventListener('keydown',wake);addEventListener('pointerdown',wake)
 function tone(i,k){                               // rises a little over an octave as the meter fills
  if(!au)return
  const t=au.c.currentTime
  if(k>0&&t<toneAt+.08||k===0&&toneAt<0)return
  au.gain.cancelScheduledValues(t);au.gain.setTargetAtTime(TUNE.tone*k,t,.12)
  if(k>0){
   const f=PITCH[i]*(1+1.2*k);au.a.setTargetAtTime(f,t,.15);au.b.setTargetAtTime(f*(1.012+.03*k),t,.15)
   au.gain.setTargetAtTime(0,t+.4,.1)              // if frames stop (menu, tab), so does the sound
   toneAt=t
  }else toneAt=-1
 }

 // ============================================================ THE LAWS
 const back=cos(TUNE.head.back*PI/180)
 function breaks(i,s){
  if(i===HEAD)return cos(s.yaw)<back               // forward is (-sin yaw, -cos yaw), so cos yaw is how much you face north
  if(i===BOWL)return !!torch.visible&&!roofed()
  if(i===DUNE)return player.y>skyline(player.x,player.z)
  return rhythm(s.speed>TUNE.moving,s.dt)
 }
 const zones=ZONES.map(()=>({meter:0,dwell:0,time:0,deaths:0,learned:false,help:0}))
 let take=null,quiet=0,since=0,at=-1
 function reset(s){
  // TUNE.grace covers the ordinary truce at the start of a take; later extensions (missions' black cards) are honoured too.
  take=s.take;since=s.elapsed;quiet=ctx.shared?.safeUntil??0
  for(const z of zones)z.meter=z.dwell=z.time=0
  beat.held=beat.other=0;lamp.out=lamp.wait=0
 }
 function update(s){
  const dt=s.dt
  if(s.take!==take)reset(s)
  const alive=!(s.dead>0)&&!s.top,truce=ctx.shared?.safeUntil??0
  const lawful=alive&&s.elapsed-since>=TUNE.grace&&(truce<=quiet||s.elapsed>=truce)
  const now=alive?zoneAt(player.x,player.z):-1
  if(now!==at){at=now;if(now===KNOLLS){beat.moving=s.speed>TUNE.moving;beat.held=beat.other=0}}
  let worst=-1,k=0
  for(let i=0;i<4;i++){
   const z=zones[i]
   if(i===at){
    const broken=breaks(i,s)
    if(broken&&i===DUNE)wind(dt)
    z.dwell=min(TUNE.settle,z.dwell+dt)
    if(lawful&&z.dwell>=TUNE.settle){
     if(!z.learned&&(z.time+=dt)>=TUNE.learned)z.learned=true
     z.meter=max(0,z.meter+dt*(broken?1:-TUNE.drain))
     if(z.meter>=KILL[i]){z.meter=0;z.deaths++;ctx.kill(CLUES[i])}
    }else z.meter=max(0,z.meter-dt*TUNE.drain)
   }else{z.dwell=max(0,z.dwell-dt);z.meter=alive?max(0,z.meter-dt*TUNE.drain):0}
   if(z.meter/KILL[i]>k){k=z.meter/KILL[i];worst=i}
   const want=z.deaths>=TUNE.deaths&&!z.learned?1:0
   if(z.help!==want){
    z.help=want>z.help?min(1,z.help+dt/2):max(0,z.help-dt/2)
    for(const h of helped[i])h.m.emissiveIntensity=h.glow+h.help*z.help
    if(i===KNOLLS)pulse.uGain.value=1+1.3*z.help
   }
  }
  lx=player.x;lz=player.z
  cover(worst,TUNE.veil*k**1.3)
  tone(worst,s.muted||!alive||menu?.open?0:k)
  dark.r=at===BOWL&&!torch.visible?ZONES[BOWL].r:0
  // Tells that move, only while someone is near enough to see them.
  if(hypot(player.x-lamp.x,player.z-lamp.z)<60)gutter(s)
  pulse.uFrom.value.set(player.x,player.z);pulse.uBeat.value=s.elapsed/TUNE.knolls.beat%1
  if(scene.fog)pulse.uFog.value=scene.fog.density
  spray.position.y=.05*sin(s.elapsed*1.7);spray.material.opacity=TUNE.seam.opacity*(1+.16*sin(s.elapsed*.9))
 }
 return {update,zones,skyline,lamp,dark}          // the rest is for tests
}
