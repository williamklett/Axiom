// The island is alive. Five systems, each with one rule you can learn.
//   1. THE LIGHTHOUSE  grows, but only while you are not looking at it.
//   2. TREES           lean over anyone who turns their back. Look, and they hold still.
//   3. PITS            come up somewhere else. Two are always there; the rest open and close behind your back.
//                      Now and then one has no bottom: its walls return no footsteps, and it draws the air down.
//   4. POCKETS         a few metres where one law of physics is different. The rain shows it first.
//   5. SHIFTING GROUND  patches of the outer island that turn to a river of sand and close a route.
// Only a tree or a bottomless pit can kill, never before ctx.shared.safeUntil, and rarely (TUNE.mercy):
// the first time in a take either one only drops you somewhere else with your light out.
// On the #burn level this module does nothing at all.
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as sites from './places.js'
const {sin,cos,hypot,atan,atan2,tan,asin,acos,PI,max,min,abs,floor,random,sqrt}=Math,TAU=2*PI,DEG=PI/180

// Everything worth tuning. Seconds, metres, metres per second, degrees where named so.
// The player walks 1.88 m/s and sprints 4.85; times and distances here are set against that.
export const TUNE={
 look:.15,                     // how often anything asks "is it being watched?"
 shadow:1.5,                   // least time between refreshes of the baked sun shadow
 mercy:{every:240,dark:8},     // least time between two attempts on your life; how long the torch stays out after a near one
 tower:{near:4.5,fewest:5,rate:.005,per:10,cap:.6,keep:.15,fixed:3.5,gallery:14,wide:6.5},
 trees:{count:12,byRoute:9,spacing:8,offRoute:1.7,route:10,
  near:7,far:9,patience:[7,12],step:4,every:1.2,max:36,turn:35,bend:1.7, // step, max, turn in degrees
  reach:2.2,warn:5,movers:2,moveAt:[50,170],moveFrom:30,moveBy:[3,7]},
 pits:{fixed:2,r:[.85,1.45],trip:.8,hop:.35,gap:14,reachX:50,reachZ:54,
  // roaming pits: how many, when the first opens, how long one lives, how long until the next, and what counts as unseen
  roam:3,first:[6,45],life:[60,180],rest:[20,75],unseen:20,from:9,sight:55,apart:10,
  deepOdds:.3,tell:4.5,draught:.13,                                     // tell: seconds beside a bottomless one before it can kill
  line:2.2,spawn:6,relay:6,door:6,
  fall:.6,dark:.3,deep:.95,rise:.7,toss:3,drop:-9,hear:9,echo:1.2,
  bowl:{x:36,z:44,r:1.55,within:9,hear:13,eyes:2.5,nerve:1.1}},         // the one in the crater: larger, and occupied
 pockets:{light:{g:3.6,fall:1.8,leap:4.25},slide:.28,sea:.3,drift:[2,4.5],drops:170,pebbles:7,see:16,
  // slide: share of walking speed. rain: how much of the island's own rain is left while you stand inside
  list:[{kind:'light',x:-13,z:13,r:5,rain:.12},{kind:'heavy',x:12,z:12,r:4.5,rain:1},{kind:'still',x:-17,z:-14,r:5.5,rain:0},
   {kind:'slide',x:22,z:32,r:6,rain:.12},{kind:'reverse',x:17,z:-22,r:5,rain:.25}]},
 shifting:{count:5,r:[4.2,6.8],from:35,to:56,apart:26,warn:6,active:[40,90],calm:[120,240],first:[60,200],settle:6,
  atOnce:2,carry:1.4,hurry:3,hear:16,rise:.34}, // hurry: calm runs out this much faster while something hunts you. carry: times walking speed
 prints:{keep:18,every:.72,pace:.3,fade:8,rest:2},
 // Things placed after us: the drowned and the coral of island.js, anomalies.js anchors, the tide pool. [x,z,r]
 keepOff:[[-17,6,1.6],[-21,-2,1.6],[16,3,1.2],[9.2,-10,1.4],[7.4,6,1],[14,1.4,1.5],[18,3.8,1.5],[22,-9,1.5],[31,13,1.5],
  [-15.2,7.9,1.5],[-19.8,-1.9,1.5],[-25,-5.1,1.5],[-21,15.5,1.5],[-10,31,1.5],[-4,-21,1.5],[14,-28,1.5],[9,36,1.5],[-27,20,1.5],[28,21,1.5],[-18,-17,1.5],[.4,39,1.5],[-1.8,10.1,1.5],
  [-14,14,2.6],[24,14,2.3],[16,43,1.2],[28,-34,1.5],[-34,16,1.6],[32,-10,2.6],[-5,53,3],[-10,1,1.2],[1.25,19,5.5],[1.25,27.5,5.5]]
}
const clamp=(x,a=0,b=1)=>max(a,min(x,b))
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const ease=(k,dt)=>1-Math.exp(-k*dt)
const lcg=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)

// Drop the player into the network from anywhere: fall(ctx,x,z,'Rope / it was not tied to anything').
// They sink at (x,z) and come out beside some other open pit. Never lethal. False if it cannot happen now.
const nets=new WeakMap()
export function fall(ctx,fromX,fromZ,note){return nets.get(ctx)?.(fromX,fromZ,note)??false}

export function create(ctx){
 if(ctx.burnMode)return {update(){}}
 const {T,scene,cam,ground,player,torch,blockers,relays,door,tower}=ctx
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),spawn={x:0,z:32}
 const rnd=lcg(7919)                                    // layout: the same island every visit
 const between=([a,b],r=random)=>a+(b-a)*r()
 const walk=ctx.speeds?.walk??1.88
 let armed=false                                        // this frame may hurt the player
 // An attempt on the player's life needs a near miss earlier in the take, and a long quiet since the last one.
 const mercy={now:0,last:-1e9,met:false,until:0,lit:false,
  may(){return armed&&this.met&&this.now-this.last>=TUNE.mercy.every},
  spend(){this.last=this.now},
  miss(){this.met=true;this.last=this.now;this.until=this.now+TUNE.mercy.dark},   // spared, and the light goes out for a while
  relight(){if(this.lit)torch.visible=true;this.lit=false;this.until=0},
  frame(live){
   if(!live||this.now>=this.until)return this.relight()
   if(torch.visible){torch.visible=false;this.lit=true}
  }}

 // ---------- Borrow the island's own materials so nothing looks pasted on ----------
 const phongs=scene.children.filter(o=>o.isMesh&&o.material?.isMeshPhongMaterial)
 const wears=hex=>phongs.find(o=>o.material.color.getHex()===hex&&o.material.map)
 const rockMesh=wears(0x585854),sandMesh=phongs.find(o=>o.material.vertexColors&&o.material.map)
 const lambert=(color,o)=>new T.MeshLambertMaterial({color,...o})
 const bark=wears(0xada69a)?.material||lambert(0x3d3730),rock=rockMesh?.material||lambert(0x3c3c39)
 const sand=sandMesh?.material||lambert(0x6d6455,{vertexColors:true})
 const {sedge,scrub}=ctx
 const hemi=scene.children.find(o=>o.isHemisphereLight),suns=scene.children.filter(o=>o.isDirectionalLight)
 const caster=suns.find(o=>o.castShadow),rain=scene.children.find(o=>o.isLineSegments&&o.material.color?.getHex()===0xb1b6b5)
 let shade=0,stale=false                                // the sun's shadow map is baked; ask for a new one sparingly
 function reshade(dt){shade-=dt;if(stale&&shade<=0&&caster){stale=false;shade=TUNE.shadow;caster.shadow.needsUpdate=true}}

 // ---------- Where there is room ----------
 // Most boulders are not in ctx.blockers, so read them off the merged rock mesh.
 // ground() is the ideal surface; what is drawn and walked on is its half-metre triangles, plus the rocks.
 const grid=sandMesh?.geometry.attributes.position,side=grid?sqrt(grid.count):0,tone=sandMesh?.geometry.attributes.color
 const half=grid?-grid.getX(0):0,per=grid?(side-1)/(2*half):0,gridded=per>0&&side%1===0
 function land(x,z){
  if(!gridded)return ground(x,z)
  const a=(x+half)*per,b=(z+half)*per,i=floor(a),j=floor(b)
  if(i<0||j<0||i>=side-1||j>=side-1)return ground(x,z)
  const u=a-i,v=b-j,k=j*side+i
  return u+v<=1?grid.getY(k)*(1-u-v)+grid.getY(k+1)*u+grid.getY(k+side)*v
   :grid.getY(k+side+1)*(u+v-1)+grid.getY(k+1)*(1-v)+grid.getY(k+side)*(1-u)
 }
 function tint3(x,z){                                   // the terrain's own vertex colour
  const i=floor((x+half)*per+.5),j=floor((z+half)*per+.5)
  if(!gridded||!tone||i<0||j<0||i>=side||j>=side){const k=clamp(ground(x,z)*.62,.34,1)*.88;return [k*.84,k*.86,k*.8]}
  const k=j*side+i;return [tone.getX(k),tone.getY(k),tone.getZ(k)]
 }
 const slabs=new Map(),slab=(x,z)=>floor(x)*256+floor(z)
 function floorAt(x,z){                                 // what the player's feet rest on
  let y=land(x,z);const list=slabs.get(slab(x,z))
  if(list){
   const p=rockMesh.geometry.attributes.position.array
   for(const i of list){
    const a=p[i],b=p[i+2],u=p[i+3]-a,v=p[i+5]-b,s=p[i+6]-a,t=p[i+8]-b,det=u*t-v*s
    const l=((x-a)*t-(z-b)*s)/det,m=((z-b)*u-(x-a)*v)/det
    if(l>=0&&m>=0&&l+m<=1)y=max(y,p[i+1]+l*(p[i+4]-p[i+1])+m*(p[i+7]-p[i+1]))
   }
  }
  return y
 }
 const stony=new Set(),cell=(x,z)=>floor(x*2+400)*1000+floor(z*2+400)
 if(rockMesh){
  const p=rockMesh.geometry.attributes.position.array
  for(let i=0;i<p.length;i+=3)if(p[i+1]>ground(p[i],p[i+2])+.13)stony.add(cell(p[i],p[i+2]))
  for(let i=0;i<p.length;i+=9){                         // upward faces, by the metre square they cover
   if((p[i+3]-p[i])*(p[i+8]-p[i+2])-(p[i+5]-p[i+2])*(p[i+6]-p[i])>=-1e-8||max(p[i+1],p[i+4],p[i+7])<ground(p[i],p[i+2])+.02)continue
   const x0=floor(min(p[i],p[i+3],p[i+6])),x1=floor(max(p[i],p[i+3],p[i+6])),z0=floor(min(p[i+2],p[i+5],p[i+8])),z1=floor(max(p[i+2],p[i+5],p[i+8]))
   for(let a=x0;a<=x1;a++)for(let b=z0;b<=z1;b++){const k=a*256+b;if(!slabs.has(k))slabs.set(k,[]);slabs.get(k).push(i)}
  }
 }
 function segment(x,z,a,b){                             // distance from (x,z) to the line a-b
  const dx=b.x-a.x,dz=b.z-a.z,k=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz))
  return hypot(x-a.x-dx*k,z-a.z-dz*k)
 }
 const path=(x,z)=>segment(x,z,spawn,tower)
 const routes=[[spawn,relays[0]],[relays[0],door],[door,relays[1]],[relays[1],spawn]]
 const toRoute=(x,z)=>min(...routes.map(([a,b])=>segment(x,z,a,b)))
 function solid(x,z,pad,skip){for(const b of blockers)if(b!==skip&&hypot(x-b[0],z-b[1])<b[2]+pad)return true;return false}
 function room(x,z,r,low=.9,skip){                      // open, level, dry, and nobody else's
  if(ground(x,z)<low||solid(x,z,r,skip))return false
  for(const [a,b,c] of TUNE.keepOff)if(hypot(x-a,z-b)<r+c)return false
  for(const q of sites.PLACES??[])if(hypot(x-q.x,z-q.z)<r+(q.r||3))return false
  for(const h of ctx.shared?.hides||[])if(hypot(x-h.x,z-h.z)<r+h.r)return false
  for(let a=x-r;a<=x+r;a+=.5)for(let b=z-r;b<=z+r;b+=.5)if(hypot(a-x,b-z)<=r&&stony.has(cell(a,b)))return false
  let lo=9,hi=-9
  for(let i=0;i<8;i++){const y=ground(x+r*cos(i*PI/4),z+r*sin(i*PI/4));lo=min(lo,y);hi=max(hi,y)}
  return lo>low-.2&&hi-lo<.26*r+.12
 }

 // ---------- What the camera can see ----------
 let sy=0,cy=1,sp=0,cp=1,tanV=.6,tanH=1
 function aim(s){
  sy=sin(s.yaw);cy=cos(s.yaw);sp=sin(s.pitch);cp=cos(s.pitch)
  tanV=tan((cam.fov||61)*DEG/2);tanH=tanV*(cam.aspect||1.8)
 }
 function sees(x,y,z,pad){
  const dx=x-player.x,dy=y-player.y-1.61,dz=z-player.z,f=-dx*sy-dz*cy,depth=f*cp+dy*sp
  return depth>.1&&abs(dx*cy-dz*sy)<depth*tanH+pad&&abs(dy*cp-f*sp)<depth*tanV+pad
 }
 const pan=(x,z)=>{const dx=x-player.x,dz=z-player.z;return clamp((dx*cy-dz*sy)/(hypot(dx,dz)+.5),-1,1)}
 // For something as tall as the tower only heading matters. Looking steeply up or down widens the view.
 function seesTower(){
  const dx=tower.x-player.x,dz=tower.z-player.z,d=max(.01,hypot(dx,dz)),open=cp-tanV*abs(sp)
  const half=open>.05?atan(tanH/open):PI,off=acos(clamp((-dx*sy-dz*cy)/d,-1,1))
  return off<half+asin(min(1,TUNE.tower.wide/d))+.06
 }

 // ---------- Sound: a creak, footsteps, and what the pits send back ----------
 let au=null
 function wake(){
  if(au){if(au.c.state==='suspended')au.c.resume();return}
  const AC=globalThis.AudioContext||globalThis.webkitAudioContext
  if(!AC)return
  const c=new AC(),gain=(v,to)=>{const g=c.createGain();g.gain.value=v;g.connect(to);return g}
  const filter=(type,f,q,to)=>{const n=c.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.connect(to);return n}
  const master=gain(0,c.destination)
  const buf=c.createBuffer(1,c.sampleRate*2,c.sampleRate),data=buf.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=random()*2-1
  // Wood: a slow sawtooth is a train of slips; the two resonances are the trunk.
  const creakPan=c.createStereoPanner();creakPan.connect(master)
  const creak=gain(0,creakPan),body=filter('bandpass',430,5,creak),grain=filter('bandpass',1150,7,creak)
  const saw=c.createOscillator();saw.type='sawtooth';saw.frequency.value=17;saw.connect(body);saw.connect(grain);saw.start()
  const wob=c.createOscillator();wob.frequency.value=2.3;wob.connect(gain(5,saw.frequency));wob.start()
  // A pit answers twice or more, later and hollower each time.
  const pitPan=c.createStereoPanner();pitPan.connect(master)
  const send=c.createGain(),delay=c.createDelay(1);delay.delayTime.value=.24
  send.connect(delay);delay.connect(filter('bandpass',260,2.2,pitPan));delay.connect(gain(.45,delay))
  const wind=gain(0,master),windF=filter('lowpass',300,1,wind),noise=c.createBufferSource()
  noise.buffer=buf;noise.loop=true;noise.connect(windF);noise.start()
  // Something large breathing at the bottom of a hole, and sand grinding on sand.
  const lungPan=c.createStereoPanner();lungPan.connect(master);const lung=gain(0,lungPan),throatF=filter('bandpass',240,1.6,lung);noise.connect(throatF)
  const millPan=c.createStereoPanner();millPan.connect(master);const mill=gain(0,millPan),gate=gain(.6,mill)
  noise.connect(filter('lowpass',130,3,gate));const grit=gain(.22,gate);noise.connect(filter('bandpass',780,.9,grit))
  const turn=c.createOscillator();turn.frequency.value=5.3;turn.connect(gain(.32,gate.gain));turn.start()
  au={c,buf,master:master.gain,creak:creak.gain,creakPan:creakPan.pan,saw:saw.frequency,body:body.frequency,send,pitPan:pitPan.pan,
   step:filter('lowpass',420,.8,master),wind:wind.gain,windF:windF.frequency,
   lung:lung.gain,lungF:throatF.frequency,lungPan:lungPan.pan,mill:mill.gain,millPan:millPan.pan,quiet:0,at:-1,on:null}
 }
 addEventListener('keydown',wake);addEventListener('pointerdown',wake)
 function loud(on){
  if(!au)return
  const t=au.c.currentTime
  if(on===au.on&&t<au.at+.1)return
  au.on=on;au.at=t;au.master.cancelScheduledValues(t)
  au.master.setTargetAtTime(on?.5:0,t,.05);au.master.setTargetAtTime(0,t+.4,.06) // if frames stop, so does the sound
 }
 function groan(level,pitch,side){
  if(!au)return
  const t=au.c.currentTime
  au.creak.cancelScheduledValues(t);au.creak.setTargetAtTime(level,t,.08);au.creak.setTargetAtTime(0,t+.45,.12)
  au.saw.setTargetAtTime(15+34*pitch,t,.1);au.body.setTargetAtTime(380+420*pitch,t,.1);au.creakPan.setTargetAtTime(side,t,.05)
 }
 function footfall(level,echo,side){
  if(!au)return
  const {c}=au,t=c.currentTime,n=c.createBufferSource(),g=c.createGain()
  n.buffer=au.buf;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.008);g.gain.exponentialRampToValueAtTime(.0005,t+.12)
  au.pitPan.setTargetAtTime(side,t,.02);au.send.gain.setValueAtTime(echo,t)
  n.connect(g);g.connect(au.step);g.connect(au.send);n.start(t,random()*1.7,.14)
 }
 function breathe(level,rising,side){if(au){const t=au.c.currentTime;au.lung.setTargetAtTime(level,t,.15);au.lungF.setTargetAtTime(rising?330:190,t,.3);au.lungPan.setTargetAtTime(side,t,.1)}}
 function grind(level,side){if(au){const t=au.c.currentTime;au.mill.setTargetAtTime(level,t,.25);au.millPan.setTargetAtTime(side,t,.1)}}
 function rush(level){if(au){const t=au.c.currentTime;au.wind.setTargetAtTime(level,t,.12);au.windF.setTargetAtTime(200+1500*level,t,.2)}}

 // ---------- Two plain sheets of dark over the picture, under the captions ----------
 function sheet(background){
  const e=document.createElement('div'),film=document.getElementById?.('film')
  e.style.cssText='position:fixed;inset:0;pointer-events:none;opacity:0;background:'+background
  if(film?.after)film.after(e);else document.body?.append(e)
  let shown=0
  return v=>{if(abs(v-shown)>.004||(v!==shown&&(v===0||v===1)))e.style.opacity=shown=v}
 }
 const black=sheet('#000'),weight=sheet('radial-gradient(ellipse at 50% 42%,#0000 18%,#0008 58%,#000e 100%)')

 // ============================================================ 1. THE LIGHTHOUSE
 // Taller by half a percent every ten unwatched seconds. A share of it survives each take.
 const lighthouse=(()=>{
  const C=TUNE.tower,H=tower.h,parts=[]
  for(const o of scene.children){
   if(o===cam||o.isLight||!(o.isMesh||o.isSprite)||o.isInstancedMesh)continue
   if(hypot(o.position.x-tower.x,o.position.z-tower.z)>C.near)continue
   let lo=0,hi=0
   if(o.isMesh){o.geometry.computeBoundingBox();lo=o.geometry.boundingBox.min.y;hi=o.geometry.boundingBox.max.y}
   const y=o.position.y-H
   parts.push({o,y0:o.position.y,s0:o.scale.y,lo:y+lo,hi:y+hi,y,job:'stay',at:0})
  }
  const top=max(1,...parts.filter(p=>p.o.isMesh&&p.hi-p.lo<8).map(p=>p.hi))
  const shaft=parts.find(p=>p.hi-p.lo>8&&p.lo<2)
  const off=parts.length<C.fewest||!shaft
  if(!off){
   // The base, door and frame stay. The shaft stretches from its foot. All above the wall-top rides up whole.
   shaft.job='stretch'
   for(const p of parts)if(p!==shaft)p.job=p.y>=C.gallery?'lift':p.y>C.fixed?'window':'stay'
   // Each window keeps its shape: its pieces travel by the height of their common middle.
   const w=parts.filter(p=>p.job==='window').sort((a,b)=>a.y-b.y)
   for(let i=0;i<w.length;){
    let j=i+1;while(j<w.length&&w[j].y-w[j-1].y<.9)j++
    const mid=w.slice(i,j).reduce((a,p)=>a+p.y,0)/(j-i);while(i<j)w[i++].at=mid
   }
   shaft.uv=shaft.o.geometry.attributes.uv;shaft.uv0=shaft.uv&&Float32Array.from(shaft.uv.array)
  }
  let growth=0,kept=0,set=0,shadowAt=0,climbed=false
  function pose(){
   if(off||abs(growth-set)<1e-6)return
   set=growth
   const lift=top*growth,k=1+lift/(shaft.hi-shaft.lo)
   for(const p of parts){
    if(p.job==='lift')p.o.position.y=p.y0+lift
    else if(p.job==='window')p.o.position.y=p.y0+(p.at-shaft.lo)*(k-1)
   }
   shaft.o.scale.y=shaft.s0*k;shaft.o.position.y=H+shaft.lo+(shaft.y-shaft.lo)*k
   if(shaft.uv){                                         // more masonry, not stretched masonry
    for(let i=0;i<shaft.uv.count;i++)shaft.uv.setY(i,shaft.uv0[2*i+1]*k)
    shaft.uv.needsUpdate=true
   }
   if(abs(growth-shadowAt)>.01){shadowAt=growth;stale=true}
  }
  return {off,parts,top,get growth(){return growth},get kept(){return kept},get lift(){return top*growth},
   reset(s){if(off||s.won||s.top)return;kept=min(C.cap,kept+C.keep*(growth-kept));growth=kept;pose()},
   tick(s,dt){
    if(off||s.top||s.won||s.dead>0||seesTower())return
    growth=min(C.cap,growth+C.rate*dt/C.per);pose()
   },
   // island.js puts the winner at the gallery's original height, which is now inside the wall.
   // This raises the player (y only) by however far the gallery has gone up. The tower itself stays frozen.
   frame(s){if(s.top&&!climbed&&!off)player.y+=top*growth;climbed=s.top}
  }
 })()

 // ---------- The dark that gathers under things, as island.js bakes into its sand ----------
 let dims=null                                          // one mesh of soft discs, built once everything has a place
 function dim(i,x,z,r,strength){
  if(!dims)return
  const p=dims.geometry.attributes.position,c=dims.geometry.attributes.color,S=24,R=6
  for(let j=0,n=i*(S+1)*(R+1);j<=R;j++)for(let k=0;k<=S;k++,n++){
   const q=j/R*r,a=k/S*TAU,u=x+q*cos(a),v=z+q*sin(a)
   p.setXYZ(n,u,land(u,v)+.025,v);c.setXYZW(n,0,0,0,strength*(1-(j/R)**2)**2)
  }
  p.needsUpdate=c.needsUpdate=true
 }

 // ============================================================ 2. TREES THAT WANT YOU
 // Same recursion and proportions as branch() and limb() in island.js, one mesh per tree.
 function limb(a,mid,b,r,end,out){
  const curve=new T.QuadraticBezierCurve3(a,mid,b),rings=r>.09?8:4,sides=r>.09?9:5
  const g=new T.TubeGeometry(curve,rings,1,sides,false),p=g.attributes.position,uv=g.attributes.uv,v=V()
  for(let j=0;j<=rings;j++){
   const t=j/rings,c=curve.getPointAt(t),radius=end+(r-end)*(1-t)**1.32
   for(let k=0;k<=sides;k++){
    const i=j*(sides+1)+k,u=k/sides,bump=1+.095*sin(3*u*TAU+2*t)+.065*cos(5*u*TAU+t*6)
    v.fromBufferAttribute(p,i).sub(c).multiplyScalar(radius*bump).add(c)
    p.setXYZ(i,v.x,v.y,v.z);uv.setXY(i,u,t)
   }
  }
  g.computeVertexNormals();out.push(g)
 }
 function branch(a,d,r,n,out,tips){
  const b=a.clone().add(d)
  if(n===2&&rnd()<.62)tips.push([b,1.1+rnd()*2])
  if(n<2)return
  const mid=a.clone().lerp(b,.5).add(V(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(d.length()*.21))
  limb(a.clone().addScaledVector(d,-.065),mid,b,r,n===2?.005:r*.67,out)
  for(let i=0;i<2;i++){
   const v=d.clone().normalize().add(V(rnd()*1.8-.9,rnd()-.45,rnd()*1.8-.9)).setLength(d.length()*(.58+.24*rnd()))
   branch(b,v,r*.62,n-1,out,tips)
  }
 }
 // Two long limbs, reaching along +x, 2.4 m to the fingertips. Hidden until the tree wants something.
 const arms=[1,-1].map(side=>{
  const out=[],a=V(-.12,-.1,0),b=V(1,.5,side*.34),c=V(1.85,.38,side*.42),d=V(2.12,.08,side*.3)
  limb(a,V(.45,.5,side*.12),b,.085,.052,out);limb(b,V(1.5,.62,side*.5),c,.053,.03,out);limb(c,V(2.05,.3,side*.38),d,.031,.018,out)
  for(let i=0;i<4;i++){const w=side*(.3+(i-1.5)*.13);limb(d,V(2.3,.09-.04*i,w),V(2.4-.07*abs(i-1.5),-.26-.05*(i%2),w*1.05),.017,.003,out)}
  limb(b,V(1.2,.75,side*.6),V(1.5,.85,side*.95),.03,.004,out);limb(c,V(1.9,.55,side*.62),V(2.2,.5,side*.86),.02,.003,out)
  return mergeGeometries(out)
 })
 const forest=(()=>{
  const C=TUNE.trees,trees=[],sites=[],full=C.max*DEG,TUFTS=8
  // Stand among the island's own trees, mostly where a route passes.
  const trunks=blockers.filter(b=>b[2]===.32),tries=[]
  for(const [x,z] of trunks)for(let i=0;i<5;i++){const a=rnd()*TAU,d=2.2+rnd()*3.4;tries.push([x+d*cos(a),z+d*sin(a)])}
  for(let i=0;i<500;i++)tries.push([rnd()*84-42,rnd()*92-46])
  const fits=(x,z,skip)=>room(x,z,.8,.8,skip)&&toRoute(x,z)>C.offRoute&&path(x,z)>2.6&&
   hypot(x-spawn.x,z-spawn.z)>8&&hypot(x-door.x,z-door.z)>6&&relays.every(r=>hypot(x-r.x,z-r.z)>4)
  for(const near of [true,false])for(const [x,z] of tries){
   if(sites.length>=(near?C.byRoute:C.count))break
   if(near&&toRoute(x,z)>C.route||!fits(x,z)||sites.some(q=>hypot(x-q[0],z-q[1])<C.spacing))continue
   sites.push([x,z])
  }
  for(const [x,z] of sites){
   const out=[],tips=[],h=ground(x,z)
   branch(V(0,-.25,0),V((rnd()-.75)*.8,2.1+rnd()*.85,(rnd()-.5)*.8),.17+rnd()*.13,5,out,tips)
   for(let i=0;i<6;i++){                                // root flare
    const a=i*2.4,c=cos(a),d=sin(a)
    limb(V(0,.61,0),V(.1*c,-.04,.1*d),V(.74*c,ground(x+.74*c,z+.74*d)-h-.06,.74*d),.17,.008,out)
   }
   const g=mergeGeometries(out),mesh=new T.Mesh(g,bark)
   mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
   const hands=arms.map(a=>{const m=new T.Mesh(a,bark);m.visible=false;m.castShadow=m.receiveShadow=true;mesh.add(m);return m})
   const leaves=tips.flatMap(([p,w])=>[0,1].map(i=>({p,w,h:w*(.47+.21*rnd()),e:new T.Euler((rnd()-.5)*.35,i*PI/2+rnd(),rnd()-.5,'YXZ')})))
   const stop=[x,z,.32];blockers.push(stop)
   trees.push({mesh,hands,leaves,stop,pos:Float32Array.from(g.attributes.position.array),nor:Float32Array.from(g.attributes.normal.array),
    home:[x,z],x,z,y:h,ux:1,uz:0,lean:0,near:0,wait:0,hang:0,patience:4,seen:false,moveAt:1e9,first:0,dim:trees.length})
  }
  // One draw call for all their leaves, one for the grass at their feet.
  const total=trees.reduce((n,t)=>(t.first=n,n+t.leaves.length),0),tint=new T.Color()
  function foliage(src,n){
   if(!src||!n)return null
   const m=new T.InstancedMesh(src.geometry,src.material,n)
   m.frustumCulled=false;m.receiveShadow=true;scene.add(m)
   for(let i=0;i<n;i++)m.setColorAt(i,tint.setScalar(.59+.41*rnd()))
   return m
  }
  const crowns=foliage(scrub,total),feet=foliage(sedge,trees.length*TUFTS)
  const q=new T.Quaternion(),q2=new T.Quaternion(),axis=V(),at=V(),size=V(),mat=new T.Matrix4(),tuft=new T.Euler()
  // Bend the trunk along an arc for its first metres, then carry the rest over rigidly. Returns the local angle.
  function bend(x,y,z,t,to){
   if(y<=0||t.lean<1e-4){to.set(x,y,z);return 0}
   const along=x*t.ux+z*t.uz,f=t.lean*min(1,y/C.bend),R=C.bend/t.lean,up=max(0,y-C.bend)
   const A=R*(1-cos(f))+up*sin(f)+along*cos(f),Y=R*sin(f)+up*cos(f)-along*sin(f)
   to.set(x+(A-along)*t.ux,Y,z+(A-along)*t.uz);return f
  }
  function pose(t){
   const p=t.mesh.geometry.attributes.position,n=t.mesh.geometry.attributes.normal
   for(let i=0;i<p.count;i++){
    const j=3*i,f=bend(t.pos[j],t.pos[j+1],t.pos[j+2],t,at);p.setXYZ(i,at.x,at.y,at.z)
    const nx=t.nor[j],ny=t.nor[j+1],nz=t.nor[j+2],a=nx*t.ux+nz*t.uz,b=a*cos(f)+ny*sin(f)
    n.setXYZ(i,nx+(b-a)*t.ux,ny*cos(f)-a*sin(f),nz+(b-a)*t.uz)
   }
   p.needsUpdate=n.needsUpdate=true;t.mesh.geometry.computeBoundingSphere()
   t.mesh.position.set(t.x,t.y,t.z)
   if(crowns){
    q.setFromAxisAngle(axis.set(t.uz,0,-t.ux),t.lean)
    t.leaves.forEach((l,i)=>{
     bend(l.p.x,l.p.y,l.p.z,t,at);at.x+=t.x;at.y+=t.y;at.z+=t.z
     crowns.setMatrixAt(t.first+i,mat.compose(at,q2.setFromEuler(l.e).premultiply(q),size.set(l.w,l.h,1)))
    })
    crowns.instanceMatrix.needsUpdate=true
   }
   // The arms stretch just far enough to end behind the player's head.
   const k=smooth(0,1,t.lean/full),d=hypot(player.x-t.x,player.z-t.z)
   bend(0,2.05,0,t,at);const root=hypot(at.x,at.z)
   t.hands.forEach((m,i)=>{
    m.visible=t.lean>.02;m.position.copy(at)
    m.rotation.y=atan2(-t.uz,t.ux)+(i?.2:-.2)
    m.scale.set(max(.12,k*clamp((d-.4-root)/2.4,.3,1)),.35+.65*k,.35+.65*k)
   })
   stale=true
  }
  function seat(t,x,z){
   t.x=t.stop[0]=x;t.z=t.stop[1]=z;t.y=ground(x,z)
   if(feet){
    for(let i=0;i<TUFTS;i++){
     const a=i*.79+t.first,b=x+cos(a)*.48,c=z+sin(a)*.48,h=.32+.5*abs(sin(i*7.1+t.first))
     feet.setMatrixAt(t.dim*TUFTS+i,mat.compose(at.set(b,ground(b,c)-.14,c),q2.setFromEuler(tuft.set(0,a*3.7,.2*sin(i*5))),size.set(h*1.5,h,1)))
    }
    feet.instanceMatrix.needsUpdate=true
   }
   dim(t.dim,x,z,1.7,.72);pose(t)
  }
  function watched(t){                                  // four points up the bent trunk, with some width
   for(let i=0;i<4;i++){bend(0,.4+i*1.25,0,t,at);if(sees(t.x+at.x,t.y+at.y,t.z+at.z,.35+.2*i))return true}
   return false
  }
  let said=-9
  return {trees,sites,
   seatAll(){for(const t of trees)seat(t,t.x,t.z)},
   reset(s){
    const free=[...trees]
    for(const t of trees){
     t.near=t.wait=t.hang=0;t.patience=between(C.patience);t.moveAt=1e9
     if(t.lean||t.x!==t.home[0]||t.z!==t.home[1]){t.lean=0;seat(t,...t.home)}
    }
    for(let i=0;i<C.movers&&free.length;i++)free.splice(floor(random()*free.length),1)[0].moveAt=s.elapsed+between(C.moveAt)
   },
   tick(s,dt){
    for(const t of trees){
     const dx=player.x-t.x,dz=player.z-t.z,d=hypot(dx,dz)||.01,seen=t.seen=watched(t)
     // Patience runs while you stand near with your back turned. Walking off restores it.
     if(d<C.near&&!seen)t.near+=dt;else if(d>C.far)t.near=0
     t.wait-=dt
     if(!seen&&t.wait<=0){
      if(d<C.near&&t.near>t.patience){                  // a few degrees nearer, and turned your way
       const was=atan2(t.uz,t.ux),want=atan2(dz,dx),gap=atan2(sin(want-was),cos(want-was))
       if(t.lean<full-.001||abs(gap)>.12){
        const a=t.lean?was+clamp(gap,-C.turn*DEG,C.turn*DEG):want
        t.ux=cos(a);t.uz=sin(a);t.lean=min(full,t.lean+C.step*DEG);t.wait=C.every;pose(t)
        groan(.05+.05*t.lean/full,.1*random(),pan(t.x,t.z))
       }
      }else if(d>C.far&&t.lean>0){t.lean=max(0,t.lean-C.step*DEG);t.wait=C.every;pose(t)}
      // Twice a take, far away and behind you, one of them is somewhere else.
      if(s.elapsed>t.moveAt&&d>C.moveFrom&&!t.lean){
       for(let i=0;i<30;i++){
        const a=random()*TAU,r=between(C.moveBy),x=t.x+r*cos(a),z=t.z+r*sin(a)
        if(hypot(x-player.x,z-player.z)<C.moveFrom||sees(x,ground(x,z)+2,z,2)||!fits(x,z,t.stop)||pits.near(x,z)<1.5)continue
        seat(t,x,z);t.moveAt=1e9;break
       }
      }
     }
     // Fully over you, in reach, unwatched: five seconds of wood complaining, then it has you.
     const over=t.lean>=full-.001&&d<C.reach&&(dx*t.ux+dz*t.uz)/d>.5
     if(over&&!seen&&armed){
      if(!t.hang&&abs(s.elapsed-said)>4){said=s.elapsed;ctx.say('Something is over me.')}
      if(!t.hang&&(t.lethal=mercy.may()))mercy.spend()       // decided when the warning starts; stepping out uses it up
      t.hang+=dt
      if(t.hang>=C.warn){
       t.hang=t.near=0
       if(t.lethal)ctx.kill('I stood under it with my back turned.')
       else if(pits.swallow(player.x,player.z,'Tree / it put me in the ground'))mercy.miss() // Moves the player: into the pits.
       return
      }
     }else t.hang=0
     if(t.lean>.3*full&&d<4){
      const k=t.hang/C.warn
      ctx.shared.threat=max(ctx.shared.threat,.3*t.lean/full+.6*k)
      if(t.hang)groan(.16+.3*k,.15+.85*k,pan(t.x,t.z))
     }
    }
   }
  }
 })()

 // ============================================================ 3. PITS
 // The terrain cannot be cut, so each hole is a flat disc whose shader follows the
 // eye's ray down a real cylinder: true parallax, lit by the torch, black where light gives out.
 const turns=[0,.9,-.9,1.7,-1.7,0]
 const pits=(()=>{
  const C=TUNE.pits,list=[],N=48,open=[]
  const fits=(x,z,r)=>room(x,z,r+.8,.95)&&path(x,z)>r+C.line&&hypot(x-spawn.x,z-spawn.z)>C.spawn+r&&
   hypot(x-door.x,z-door.z)>C.door+r&&hypot(x-tower.x,z-tower.z)>12&&relays.every(q=>hypot(x-q.x,z-q.z)>C.relay+r)
  for(let i=0;i<9000&&open.length<420;i++){
   const x=(rnd()*2-1)*C.reachX,z=(rnd()*2-1)*C.reachZ,r=between(C.r,rnd)
   if(fits(x,z,r))open.push([x,z,r])
  }
  // Two are landmarks. The crater gets one: the largest, on the floor of the Bowl, where the floor is flattest.
  {
   const B=C.bowl,wide=(x,z)=>{let lo=99,hi=-99;for(let i=0;i<12;i++){const y=land(x+B.r*1.3*cos(i*PI/6),z+B.r*1.3*sin(i*PI/6));lo=min(lo,y);hi=max(hi,y)}return lo>.3?hi-lo:9}
   const stone=(x,z)=>{for(let a=-B.r;a<=B.r;a+=.5)for(let b=-B.r;b<=B.r;b+=.5)if(stony.has(cell(x+a,z+b)))return true;return false}
   let best=null,flat=1.9
   for(let i=0;i<600;i++){
    const a=i*2.39996,d=B.within*sqrt(i/600),x=B.x+d*cos(a),z=B.z+d*sin(a)
    if(solid(x,z,B.r+.7)||stone(x,z)||list.some(p=>hypot(x-p.x,z-p.z)<8)||(sites.PLACES??[]).some(p=>hypot(x-p.x,z-p.z)<B.r+p.r)||
     (ctx.shared?.hides||[]).some(h=>hypot(x-h.x,z-h.z)<B.r+h.r))continue
    const w=wide(x,z);if(w<flat){flat=w;best={x,z,r:B.r,bowl:true}}
   }
   if(best)list.push(best)
  }
  while(list.length<C.fixed){                            // the other: wide, and near somewhere people walk
   let best=null,most=0
   for(const [x,z,r] of open){
    const gap=min(26,...list.map(p=>hypot(x-p.x,z-p.z))),v=gap-.75*max(0,toRoute(x,z)-5)+14*r+20
    if(gap>=C.gap&&v>most){most=v;best={x,z,r}}
   }
   if(!best)break
   list.push(best)
  }
  // The modules created after this one look for clear ground in ctx.blockers. Hold the mouths there
  // until the first frame, so nobody stands a prop over a hole; after that a pit blocks nothing.
  const holds=list.map(p=>[p.x,p.z,p.r+1])
  function settle(p){
   p.y=land(p.x,p.z);p.R=p.r*1.11
   const k=p.R;p.tilt=[(land(p.x+k,p.z)-land(p.x-k,p.z))/2/k,(land(p.x,p.z+k)-land(p.x,p.z-k))/2/k]  // slope the mouth lies on
   // Where it lets you out: beside its mouth, on dry open ground.
   p.out=[p.x+p.r+.75,p.z]
   for(let i=0;i<24;i++){
    const a=i*2.4,d=p.r+.75+.02*i,x=p.x+d*cos(a),z=p.z+d*sin(a)
    if(land(x,z)>.5&&!solid(x,z,.4)&&floorAt(x,z)<land(x,z)+.05){p.out=[x,z];break}
   }
  }
  list.forEach(settle)
  const bowl=list.find(p=>p.bowl)
  blockers.push(...holds)
  // Clear pebbles and grass (whichever module planted them) from the openings. `undo` gets what puts them back.
  const weeded=new Set()
  function pebbles(ps,undo){
   if(!rockMesh)return
   const a=rockMesh.geometry.attributes.position,b=a.array;let hit=false
   for(let i=0;i<b.length;i+=3)for(const p of ps){
    const x=b[i]-p.x,z=b[i+2]-p.z
    if(x*x+z*z<(p.r+.35)**2){undo?.push([a,i+1,[b[i+1]]]);b[i+1]-=6;hit=true}
   }
   if(hit)a.needsUpdate=true
  }
  function weed(ps,undo){
   for(const g of scene.children){
    if(!g.isInstancedMesh||g.material.transparent||!undo&&weeded.has(g))continue    // transparent: fog banks, decals
    if(!undo)weeded.add(g)
    const a=g.instanceMatrix.array;let hit=false
    for(let i=0;i<g.count*16;i+=16)for(const p of ps){
     const x=a[i+12]-p.x,z=a[i+14]-p.z,q=p.r+.45
     if(x*x+z*z<q*q&&abs(a[i+13]-land(a[i+12],a[i+14]))<.6){undo?.push([g.instanceMatrix,i,Array.from(a.subarray(i,i+11))]);a.fill(0,i,i+11);hit=true}
    }
    if(hit)g.instanceMatrix.needsUpdate=true
   }
  }
  pebbles(list);weed(list)
  // The mouth.
  const blank=()=>{const t=new T.DataTexture(new Uint8Array([140,128,112,255]),1,1);t.needsUpdate=true;return t}
  const L={uTorch:{value:V()},uAim:{value:V(0,0,-1)},uBeam:{value:new T.Color()},uCone:{value:new T.Vector4()},
   uAmb:{value:new T.Color()},uSun:{value:V(0,1,0)},uSunC:{value:new T.Color()},uHaze:{value:scene.fog?.color||new T.Color(0)},uFog:{value:0},
   uTex:{value:rock.map||blank()},uEyeA:{value:V()},uEyeB:{value:V()},uEye:{value:0}}
  const shaftMat=o=>new T.ShaderMaterial({...o,uniforms:{...L,uSolo:{value:new T.Vector4()}},
   vertexShader:`attribute vec4 aPit;attribute vec2 aTilt;uniform vec4 uSolo;varying vec4 pit;varying vec2 tilt;varying vec3 P;
   void main(){bool solo=uSolo.z>0.;pit=solo?uSolo:aPit;tilt=solo?vec2(0.):aTilt;P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
   fragmentShader:`varying vec4 pit;varying vec2 tilt;varying vec3 P;
   uniform vec3 uTorch,uAim,uBeam,uAmb,uSun,uSunC,uHaze;uniform vec3 uEyeA,uEyeB;uniform vec4 uCone;uniform float uFog,uEye;uniform sampler2D uTex;
   float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
   float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
     mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
   // Torn earth, with stones pushing through it.
   float rubble(vec3 q){return smoothstep(.66,.92,n3(q*6.7+7.)+.14*n3(q*19.));}
   float relief(vec3 q){return .6*n3(q*vec3(2.6,3.4,2.6))+.34*n3(q*vec3(8.,9.5,8.))+.5*rubble(q)+.17*n3(q*27.)+.09*n3(q*61.);}
   void main(){
    vec3 d=normalize(P-cameraPosition);
    vec2 o=P.xz-pit.xy;float a=max(dot(d.xz,d.xz),1e-6),b=dot(o,d.xz),c=dot(o,o)-pit.z*pit.z;
    float t=(-b+sqrt(max(0.,b*b-a*c)))/a;
    vec3 q=P+d*t;
    float top=pit.w+dot(tilt,q.xz-pit.xy);                                   // height of the rim above this bit of wall
    if(q.y>max(top,P.y)+.08)discard;
    float deep=max(0.,top-q.y);
    vec3 n=vec3(-(q.xz-pit.xy)/pit.z,0.).xzy;
    float e=.02,r0=relief(q);
    vec3 grad=vec3(relief(q+vec3(e,0,0))-r0,relief(q+vec3(0,e,0))-r0,relief(q+vec3(0,0,e))-r0)/e;
    grad-=n*dot(grad,n);n=normalize(n-grad*.13);
    vec3 w=abs(n)+.001;w/=w.x+w.z;
    vec3 tex=texture2D(uTex,q.zy*.62).rgb*w.x+texture2D(uTex,q.xy*.62).rgb*w.z;
    // Sand, then a black band of old roots, then wet clay.
    float line=deep+.16*n3(q*vec3(2.5,0.,2.5))-.08;
    vec3 earth=mix(vec3(.12,.11,.092),vec3(.034,.028,.022),smoothstep(.1,.34,line));
    earth=mix(earth,vec3(.125,.098,.074),smoothstep(.42,.95,line));
    earth=mix(earth,vec3(.075,.07,.068),smoothstep(1.3,2.6,line));
    earth=mix(earth,vec3(.12,.12,.112),.6*rubble(q));
    // Thin roots hang out of the dark band.
    float root=1.-smoothstep(.0,.05,abs(n3(q*vec3(4.2,.9,4.2)+3.)-.5));
    earth=mix(earth,vec3(.15,.11,.075),root*smoothstep(.15,.3,line)*smoothstep(1.7,.8,line)*.7);
    vec3 col=earth*(.3+1.6*tex)*smoothstep(-.1,1.15,r0)*(.55+.9*n3(q*vec3(1.3,1.1,1.3)+5.));
    col*=.45+.55*smoothstep(0.,.16,deep);                                   // the lip shades itself
    // Light: sky fading with depth, sun where it clears the mouth, and the torch.
    vec3 lit=uAmb*exp(-deep*2.6)*(.55+.45*n.y);
    vec2 up=q.xz+uSun.xz*(deep/max(uSun.y,.05))-pit.xy;
    lit+=uSunC*exp(-deep*.9)*max(0.,dot(n,uSun))*(1.-smoothstep(pit.z*.8,pit.z,length(up)));
    vec3 l=uTorch-q;float far=length(l);l/=far;
    float fall=pow(max(far,.3),-uCone.w)*pow(clamp(1.-pow(far/uCone.z,4.),0.,1.),2.)*smoothstep(uCone.x,uCone.y,dot(-l,uAim));
    vec3 beam=uBeam*fall*(.06+.94*exp(-deep*deep*1.5-deep*1.5));            // darker with depth than it should be: that is what reads as a hole
    lit+=beam*max(0.,dot(n,l));
    float wet=smoothstep(.6,1.6,deep)*(.4+.6*n3(q*vec3(5.,.8,5.)));
    float shine=pow(max(0.,dot(n,normalize(l-d))),46.);
    vec3 outc=col*lit*.3183+beam*shine*wet*.035;
    outc*=smoothstep(4.5,1.2,deep);
    // Two wet points, low down. They need light to be seen by, and do not like it.
    if(uEye>.001){
     vec3 g=uEyeA-cameraPosition,k=uEyeB-cameraPosition;
     float m=min(length(g-d*dot(g,d)),length(k-d*dot(k,d)));
     outc+=vec3(.5,.46,.34)*uEye*(smoothstep(.034,.012,m)+.05*smoothstep(.13,.0,m));
    }
    float f=1.-exp(-uFog*uFog*dot(P-cameraPosition,P-cameraPosition));
    gl_FragColor=vec4(mix(outc,uHaze,f),1.);
    #include <colorspace_fragment>
   }`})
  // One polar patch per pit laid on the terrain. rings: [[radius(angle), lift(angle)], ...]
  function patch(p,rings,color,extra){
   const pos=[],col=[],uv=[],ex=[],idx=[]
   rings.forEach(([rad,lift],j)=>{
    for(let k=0;k<=N;k++){
     const a=k%N/N*TAU,r=rad(a),x=p.x+r*cos(a),z=p.z+r*sin(a)
     pos.push(x,land(x,z)+lift(a),z);uv.push(x/188+.5,.5-z/188);col.push(...color(j,a,x,z));if(extra)ex.push(...extra)
     if(j&&k){const n=pos.length/3-1,m=n-N-1;idx.push(m-1,m,n-1,m,n,n-1)}
    }
   })
   const g=new T.BufferGeometry();g.setIndex(idx)
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setAttribute('color',new T.Float32BufferAttribute(col,3));if(extra)g.setAttribute('aPit',new T.Float32BufferAttribute(ex,4))
   g.computeVertexNormals();return g
  }
  const edge=(p,a)=>p.r*(1+.05*sin(3*a+p.x)+.035*sin(7*a+p.z)+.02*sin(13*a+p.r*9))
  const lips=[[0,.032,.10],[.05,.07,.26],[.14,.125,.5],[.28,.12,.66],[.5,.055,.78],[.8,.012,.9],[1.15,-.04,1]] // out, up, light
  function dig(p,rnd){                                   // [mouth, rim, stones]
   const stones=[],m=patch(p,[0,.3,.6,.85,1].map(k=>[()=>max(.001,k*p.R),()=>.03]),()=>[1,1,1],[p.x,p.z,p.R,p.y+.03])
   const n=m.attributes.position.count,tl=new Float32Array(n*2)
   for(let i=0;i<n;i++)tl.set(p.tilt,2*i)
   m.setAttribute('aTilt',new T.BufferAttribute(tl,2))
   const lump=a=>.65+.35*sin(4*a+p.z)+.25*sin(9*a+p.x)
   const rim=patch(p,lips.map(([d,h])=>[a=>edge(p,a)+d*(1+.25*sin(5*a+p.r*7)),a=>h>.04?.035+(h-.03)*lump(a):h]),
    (j,a,x,z)=>{const k=lips[j][2]*(.94+.16*sin(17*a+j*3));return tint3(x,z).map(v=>v*k)})
   for(let i=0,n=9+floor(p.r*5);i<n;i++){                // stones turned out of the hole
    const r=.045+rnd()**2.2*.2,a=rnd()*TAU,d=edge(p,a)+.02+r*.55+rnd()**2*.9,x=p.x+d*cos(a),z=p.z+d*sin(a)
    const g=new T.IcosahedronGeometry(r,2),v=g.attributes.position
    for(let k=0;k<v.count;k++){
     const X=v.getX(k),Y=v.getY(k),Z=v.getZ(k),w=1+.13*sin(4*X/r+z)*cos(4*Z/r+x)+.055*sin(10*Y/r+x)
     v.setXYZ(k,w*X,w*Y*.67,w*Z*.86)
    }
    g.computeVertexNormals();                              // then soften the facets by a third
    const nm=g.attributes.normal,q=V(),f=V()
    for(let k=0;k<v.count;k++){q.fromBufferAttribute(v,k).normalize();f.fromBufferAttribute(nm,k).lerp(q,.35).normalize();nm.setXYZ(k,f.x,f.y,f.z)}
    g.rotateX((rnd()-.5)*.8).rotateY(rnd()*6).translate(x,ground(x,z)+.03+r*.2,z);stones.push(g)
   }
   return [m,rim,mergeGeometries(stones)]
  }
  const mats=[shaftMat({polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),sand,rock]
  if(list.length){
   const dug=list.map(p=>dig(p,rnd))
   mats.forEach((m,i)=>{const o=new T.Mesh(mergeGeometries(dug.map(d=>d[i])),m);o.receiveShadow=true;o.castShadow=i===2;scene.add(o)})
  }
  // ----- The ones that come and go. Each opens and closes only while nobody is looking.
  const slots=Array.from({length:C.roam},(_,i)=>({i,pit:null,at:1e9,spot:null,hid:0,undo:[],meshes:null}))
  const ball=V()
  function crowded(x,z,r){                               // props that never registered a blocker
   for(const o of scene.children){
    if(!o.visible||o.isInstancedMesh||o.isLight||o.isCamera)continue
    let R=0
    if(o.geometry){const b=o.geometry.boundingSphere||(o.geometry.computeBoundingSphere(),o.geometry.boundingSphere);if(!b)continue;ball.copy(b.center).applyMatrix4(o.matrixWorld);R=b.radius*max(o.scale.x,o.scale.z)}
    else if(o.children.length&&(o.position.x||o.position.z)){ball.copy(o.position);R=1}
    else continue
    if(R<6&&ball.y<land(x,z)+6&&hypot(ball.x-x,ball.z-z)<r+R*.8)return true
   }
   return false
  }
  function clear(x,z,r){
   if(solid(x,z,r+1.2)||hypot(x-player.x,z-player.z)<C.from+r||list.some(p=>hypot(x-p.x,z-p.z)<C.apart))return false
   if(shifting.list.some(p=>hypot(x-p.x,z-p.z)<p.r+r+1.5)||(ctx.shared?.hides||[]).some(h=>hypot(x-h.x,z-h.z)<h.r+r+1))return false
   for(let i=0;i<14;i++){const u=x+(r+1.1)*cos(i*TAU/14),v=z+(r+1.1)*sin(i*TAU/14);if(land(u,v)<.5||solid(u,v,.3))return false} // always a way round: it can close no route
   return !crowded(x,z,r)
  }
  const inView=(x,z,r)=>hypot(x-player.x,z-player.z)<C.sight&&(sees(x,land(x,z)+.2,z,r+1)||hypot(x-player.x,z-player.z)<r+3)
  const plot=i=>forest.trees.length+C.fixed+i            // its row in the shade mesh
  function openUp(q,s){
   const [x,z,r]=q.spot,p={x,z,r,roam:true,deep:!list.some(p=>p.deep)&&random()<C.deepOdds,near:0,told:false}
   settle(p);pebbles([p],q.undo);weed([p],q.undo)
   const g=dig(p,random)
   if(!q.meshes)q.meshes=mats.map(m=>{const o=new T.Mesh(g[0],m);o.receiveShadow=true;scene.add(o);return o})
   q.meshes.forEach((o,i)=>{o.geometry=g[i];o.visible=true})
   list.push(p);q.pit=p;q.spot=null;q.at=s.elapsed+between(C.life);dim(plot(q.i),x,z,r+1.5,.5)
  }
  function close(q){
   if(!q.pit)return
   list.splice(list.indexOf(q.pit),1);q.pit=null
   q.meshes.forEach(o=>{o.visible=false;o.geometry.dispose()})
   for(const [a,i,v] of q.undo){a.array.set(v,i);a.needsUpdate=true}
   q.undo.length=0;dim(plot(q.i),0,0,1,0)
  }
  function roam(s,dt){
   for(const q of slots){
    if(q.pit){
     if(s.elapsed>q.at&&!mode&&!inView(q.pit.x,q.pit.z,q.pit.r)){close(q);q.at=s.elapsed+between(C.rest)}
     continue
    }
    if(s.elapsed<q.at-C.unseen||!open.length)continue
    // Choose a place, and wait until it has gone unseen for long enough. If it is seen, choose again.
    if(!q.spot){const o=open[floor(random()*open.length)];if(inView(...o)||!clear(...o))continue;q.spot=o;q.hid=0}
    if(inView(...q.spot)){q.spot=null;continue}
    if((q.hid+=dt)<C.unseen||s.elapsed<q.at)continue
    if(clear(...q.spot)){openUp(q,s);break}               // one a tick
    q.spot=null
   }
  }
  // Seen only from inside, on the way down.
  const throat=new T.Mesh(new T.CylinderGeometry(1,1,1,32,1,true),shaftMat({side:T.BackSide,depthTest:false,depthWrite:false}))
  throat.visible=false;throat.frustumCulled=false;throat.renderOrder=2;scene.add(throat)

  let live=false,mode='',t=0,here=null,fade=0,walked=0,px=player.x,pz=player.z,heard=-1,stare=0,eyes=0,lung=0,due=0,draught=0
  const calm=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  // The camera falls by hanging it from a node that sinks. The player's own height is the walker's business.
  const well=new T.Group();scene.add(well)
  function sink(d){
   if(d>0){well.position.y=-d;if(cam.parent!==well)well.add(cam)}
   else if(cam.parent===well)scene.add(cam)
  }
  // Whatever lives in the crater: it breathes, it looks up at you, and it goes down when the torch finds it.
  function tenant(s){
   if(!bowl)return
   const B=C.bowl,dx=bowl.x-player.x,dz=bowl.z-player.z,d=hypot(dx,dz)||1
   if(d>B.hear){if(eyes||lung){eyes=lung=0;L.uEye.value=0;breathe(0,false,0)}return}
   lung+=s.dt;const w=sin(lung*TAU/5.2)
   if((due-=s.dt)<0){due=.12;breathe(.5*abs(w)**1.5*(1-d/B.hear)**1.3*(w>0?1:.75),w>0,pan(bowl.x,bowl.z))}
   const sunk=B.eyes+2.2*smooth(0,1,stare),far=bowl.R*.5,ax=dx/d,az=dz/d
   const lit=d<bowl.r+3&&torch.visible&&sees(bowl.x+ax*far,bowl.y-B.eyes,bowl.z+az*far,-.4)
   stare=clamp(stare+(lit?s.dt/B.nerve:-s.dt/9),0,1)
   eyes+=((lit&&stare<1?1-stare**4:0)-eyes)*ease(9,s.dt)
   L.uEye.value=eyes<.004?0:eyes
   L.uEyeA.value.set(bowl.x+ax*far-az*.075,bowl.y-sunk,bowl.z+az*far+ax*.075)
   L.uEyeB.value.set(bowl.x+ax*far+az*.075,bowl.y-sunk+.012,bowl.z+az*far-ax*.075)
  }
  function light(){
   torch.getWorldPosition(L.uTorch.value);torch.target.getWorldPosition(L.uAim.value);L.uAim.value.sub(L.uTorch.value).normalize()
   L.uBeam.value.copy(torch.color).multiplyScalar(torch.visible?torch.intensity:0)
   L.uCone.value.set(cos(torch.angle),cos(torch.angle*(1-torch.penumbra)),torch.distance||99,torch.decay)
   if(hemi)L.uAmb.value.copy(hemi.color).add(hemi.groundColor).multiplyScalar(.5*hemi.intensity)
   if(suns[0]){L.uSun.value.copy(suns[0].position).normalize();L.uSunC.value.copy(suns[0].color).multiplyScalar(suns[0].intensity)}
   if(scene.fog){L.uHaze.value=scene.fog.color;L.uFog.value=scene.fog.density||0}
  }
  // Where a pit leads: somewhere else, and the same place for as long as both stay open.
  function exit(p){
   if(p&&list.includes(p.to))return p.to
   const x=p?p.x:player.x,z=p?p.z:player.z,l=list.filter(q=>q!==p&&!q.deep),far=l.filter(q=>hypot(q.x-x,q.z-z)>8),m=far.length?far:l
   const q=m[floor(random()*m.length)]||null;if(p)p.to=q;return q
  }
  function begin(x,z,R,p,kill,note){
   mode='fall';t=0;const y=land(x,z)
   here={x,z,p,kill,note}
   throat.material.uniforms.uSolo.value.set(x,z,R,y);throat.position.set(x,y-9,z);throat.scale.set(R*.98,18,R*.98)
   ctx.lift(C.drop);return true
  }
  const swallow=(x,z,note)=>live&&!mode&&list.some(p=>!p.deep)&&begin(x,z,1.2,null,false,note)
  nets.set(ctx,swallow)
  return {list,slots,open,swallow,roam,exit,get mode(){return mode},get fade(){return fade},get heard(){return heard},
   release(){weed(list);for(const h of holds.splice(0)){const i=blockers.indexOf(h);if(i>=0)blockers.splice(i,1)}},
   near(x,z){let d=99;for(const p of list)d=min(d,hypot(x-p.x,z-p.z)-p.r);return d},
   reset(s){                                             // a new take: the landmarks stay, the rest are somewhere else
    sink(0);slots.forEach((q,i)=>{close(q);q.spot=null;q.at=s.elapsed+between(C.first)+i*12})
    mode='';throat.visible=false;rush(0);walked=0;px=player.x;pz=player.z;draught=0
   },
   frame(s,on){
    const dt=s.dt
    live=on;light()
    if(!live){                                          // dead, or safe on the gallery
     if(mode){mode='';throat.visible=false;rush(0);sink(0)}
     if(fade&&!(s.dead>0&&fade>.99)){fade=max(0,fade-dt/C.rise);black(fade)}
     px=player.x;pz=player.z;return
    }
    if(mode==='fall'){
     // Moves the player: held over the shaft (x,z) while the camera falls down it.
     t+=dt
     const k=ease(10,dt),down=calm?.matches||t>=C.fall?0:3*t+7*t*t
     player.x+=(here.x-player.x)*k;player.z+=(here.z-player.z)*k
     sink(down);throat.visible=down>1.6
     fade=min(1,t/C.fall);black(fade);rush(.05+.3*fade)
     if(t>=C.fall+(here.kill?C.deep:C.dark)){
      throat.visible=false;rush(0);mode='';sink(0)
      if(here.kill)ctx.kill('That one had no bottom.')
      else{
       // Moves the player: out at the mouth of a different pit.
       const p=exit(here.p)
       if(p){player.x=p.out[0];player.z=p.out[1];player.y=floorAt(player.x,player.z);ctx.lift(C.toss)}
       ctx.record(here.note||'Pit / it let me out somewhere else')
      }
     }
     px=player.x;pz=player.z;return
    }
    if(fade){fade=max(0,fade-dt/C.rise);black(fade)}
    tenant(s)
    let d=99,p=null
    for(const q of list){const e=hypot(player.x-q.x,player.z-q.z)-q.r;if(e<d){d=e;p=q}}
    const step=hypot(player.x-px,player.z-pz);px=player.x;pz=player.z
    if(!p)return
    const low=player.y-floorAt(player.x,player.z)
    if(d<p.r*(C.trip-1)&&low<C.hop){                     // you can jump one, if you clear it
     // Bottomless, and you have had fair warning of it: that can be the end. Otherwise it costs you your light.
     const kill=!!p.deep&&p.near>=C.tell&&mercy.may()
     if(kill)mercy.spend();else if(p.deep)mercy.miss()
     begin(p.x,p.z,p.R,p,kill,p.deep?'Pit / I fell for longer than the island is tall':'');return
    }
    // A bottomless one pulls the air down past you, and says so once.
    const by=p.deep&&d<C.hear?1-max(0,d)/C.hear:0
    if(by){p.near+=dt;if(!p.told){p.told=true;ctx.say('The air is going down into that one.')}}
    if(by||draught){draught=by;rush(C.draught*by**.6)}
    // Near a pit you hear your own feet. An honest one says them back. A bottomless one keeps them.
    if(step<1.5&&low<.06)walked+=step
    if(walked>clamp(.5+.145*step/max(dt,.001),.55,1.52)){  // the walker's own step length
     walked=0
     if(d<C.hear){const k=1-max(0,d)/C.hear;heard=p.deep?0:C.echo*k;footfall(.1+.16*k,heard,pan(p.x,p.z))}
    }
   }}
 })()
 // Everything has its place now: lay the shade, then seat the trees in it.
 {
  const S=24,R=6,n=forest.trees.length+TUNE.pits.fixed+TUNE.pits.roam,per=(S+1)*(R+1),idx=[]
  for(let i=0;i<n;i++)for(let j=0;j<R;j++)for(let k=0;k<S;k++){const a=i*per+j*(S+1)+k,b=a+S+1;idx.push(a,a+1,b,a+1,b+1,b)}
  const g=new T.BufferGeometry();g.setIndex(idx)
  g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(n*per*3),3))
  g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(n*per*4),4))
  dims=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
  dims.frustumCulled=false;dims.renderOrder=-1;scene.add(dims)
  forest.seatAll()
  pits.list.forEach((p,i)=>dim(forest.trees.length+i,p.x,p.z,p.r+1.5,.5))
 }

 // ============================================================ 4. POCKETS
 // A few metres where one law differs. Nothing marks them but how rain and pebbles behave.
 const pockets=(()=>{
  const C=TUNE.pockets,K={light:0,heavy:1,still:2,slide:3,reverse:4},list=[]
  const dry=(x,z,r,low)=>{for(let i=0;i<12;i++)if(ground(x+r*cos(i*PI/6),z+r*sin(i*PI/6))<low)return false;return ground(x,z)>low}
  const fits=(x,z,r,me)=>dry(x,z,r+1,.55)&&pits.near(x,z)>r+.8&&hypot(x-spawn.x,z-spawn.z)>r+6&&hypot(x-door.x,z-door.z)>r+4&&
   relays.every(q=>hypot(x-q.x,z-q.z)>r+3)&&!solid(x,z,.6)&&!list.some(p=>p!==me&&hypot(x-p.x,z-p.z)<r+p.r+3)
  for(const {kind,x,z,r,rain} of C.list)for(let i=0;i<700;i++){ // nearest good ground to where it was asked for
   const a=i*2.39996,d=.75*sqrt(i),u=x+d*cos(a),v=z+d*sin(a)
   if(!fits(u,v,r))continue
   list.push({kind,k:K[kind],r,rain,hx:u,hz:v,x:u,z:v,y:land(u,v),dx:1,dz:0});break
  }
  const M=list.length,slots=max(1,M)
  // Rain, five ways, in one draw call. All motion is in the vertex shader.
  const base=[],id=[]
  for(let i=0;i<M;i++)for(let j=0;j<C.drops;j++){
   const a=rnd()*TAU,q=sqrt(rnd()),h=rnd()
   for(const e of [0,1]){base.push(q*cos(a),h,q*sin(a));id.push(i,e)}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(base,3));g.setAttribute('aId',new T.Float32BufferAttribute(id,2))
  const place=Array.from({length:slots},()=>new T.Vector4()),law=Array.from({length:slots},()=>V())
  const u={time:{value:0},place:{value:place},law:{value:law},haze:{value:scene.fog?.color||new T.Color(0)},beam:{value:V(0,0,-1)},lit:{value:1}}
  const drops=new T.LineSegments(g,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
   vertexShader:`attribute vec2 aId;uniform float time,lit;uniform vec4 place[${slots}];uniform vec3 law[${slots}],beam;varying float fade;
   void main(){
    int i=int(aId.x+.5);vec4 c=place[i];float k=law[i].x,e=aId.y,s=fract(position.y*17.3),y=position.y;
    vec3 p=vec3(position.x*c.w,0.,position.z*c.w),tail=vec3(0.);
    if(k<.5){y=fract(y+time*(.13+.05*s));tail.y=-.13;}                        // light: it goes back up
    else if(k<1.5){y=1.-fract(y+time*(3.+s));tail.y=.75;}                    // heavy: it is driven down
    else if(k<2.5){tail.y=.075;}                                             // still: it waits
    else if(k<3.5){                                                          // slide: it falls sideways
     vec2 a=law[i].yz,b=vec2(-a.y,a.x);float w=sqrt(max(0.,1.-position.x*position.x));
     float f=fract(position.z*.5+.5+time*(.16+.08*s))*2.-1.;p.xz=(a*f*w+b*position.x)*c.w;tail.xz=-a*.34;}
    else{y=fract(y+.32*sin(time*.55));tail.y=.1*cos(time*.55)+.02;}          // reverse: down, then not
    p.y=y*4.6+.05;p+=tail*e;
    float r=length(p.xz)/c.w,far=distance(cameraPosition.xz,c.xz);
    vec3 world=p+c.xyz,v=world-cameraPosition;float near=length(v);
    fade=(1.-smoothstep(.72,1.,r))*smoothstep(0.,.05,y)*(1.-smoothstep(.85,1.,y))*(1.-smoothstep(c.w+4.,c.w+${C.see.toFixed(1)},far));
    fade*=smoothstep(.25,.9,near)*(k>1.5&&k<2.5?.62:k>.5&&k<1.5?.24:.4)*mix(1.,.45,smoothstep(c.w-.5,c.w+2.,far))*(1.+lit*1.3*smoothstep(.85,.97,dot(v/near,beam)));
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
   fragmentShader:`uniform vec3 haze;varying float fade;void main(){gl_FragColor=vec4(mix(vec3(.47,.5,.5),haze,.25),min(fade,.9));
   #include <colorspace_fragment>
   }`}))
  drops.frustumCulled=false;if(M)scene.add(drops)
  // Pebbles that have stopped agreeing with the ground.
  const P=C.pebbles,bits=M?new T.InstancedMesh(new T.IcosahedronGeometry(1,1).scale(1,.62,.84),rock,M*P):null
  if(bits){bits.frustumCulled=false;bits.receiveShadow=true;scene.add(bits)}
  const seeds=Array.from({length:M*P},()=>[rnd()*TAU,.25+.6*sqrt(rnd()),rnd(),.03+.07*rnd()**2])
  const m4=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),at=V(),size=V()
  function scatter(i,t){
   const p=list[i]
   for(let j=0;j<P;j++){
    const [a,d,s,r]=seeds[i*P+j];let x=p.r*d*cos(a),z=p.r*d*sin(a),y=.35+1.5*s,w=t
    if(p.k===0)y+=.14*sin(t*.5+a)
    else if(p.k===1){y=-r*.25;w=0}                       // pressed into the sand
    else if(p.k===2)w=0
    else if(p.k===3){const f=((s*2+t*.8/p.r)%2-1)*.85;x=p.r*(p.dx*f-p.dz*(d-.55)*1.6);z=p.r*(p.dz*f+p.dx*(d-.55)*1.6);y=.12+.5*s}
    else{y=.1+1.1*abs(sin(t*.45+a));w=-t}
    x+=p.x;z+=p.z
    bits.setMatrixAt(i*P+j,m4.compose(at.set(x,land(x,z)+y,z),q.setFromEuler(e.set(a+w*.21,a*3+w*.33,s*5)),size.setScalar(r)))
   }
   bits.instanceMatrix.needsUpdate=true
  }
  // The trail: where you have just been, left foot and right. Wet, so they catch what sky there is.
  const F=TUNE.prints,trail=Array.from({length:F.keep},()=>({x:0,z:0}))
  const inks=new Float32Array(F.keep),sole=new T.PlaneGeometry(.19,.4).rotateX(-PI/2);sole.setAttribute('ink',new T.InstancedBufferAttribute(inks,1))
  const feet=new T.InstancedMesh(sole,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,
   vertexShader:`attribute float ink;varying float v;varying vec2 st;
   void main(){v=ink;st=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
   fragmentShader:`varying float v;varying vec2 st;void main(){
    float ball=length((st-vec2(.06,.34))/vec2(.62,.6)),heel=length((st-vec2(0.,-.62))/vec2(.46,.34));
    gl_FragColor=vec4(mix(vec3(.16,.2,.195),vec3(.004,.005,.005),smoothstep(.45,.75,min(ball,heel))),v*(1.-smoothstep(.85,1.05,min(ball,heel))));}`}),F.keep)
  feet.frustumCulled=false;feet.visible=false;scene.add(feet)
  const UP=V(0,1,0),nrm=V(),turn=new T.Quaternion()
  let head=0,count=0,left=1,lx=player.x,lz=player.z,clock=0,inside=null,ly=player.y,air=false,rate=1,heavy=0
  function print(){                                     // remember one footfall
   const dx=player.x-lx,dz=player.z-lz,d=hypot(dx,dz)
   if(d>3){lx=player.x;lz=player.z;count=0;return}        // thrown somewhere else: the trail is broken
   if(d<F.every)return
   const a=atan2(-dx,-dz),i=head,p=trail[i];left=-left
   p.x=player.x+cos(a)*.11*left;p.z=player.z-sin(a)*.11*left
   head=(head+1)%F.keep;count=min(F.keep,count+1);lx=player.x;lz=player.z
   const h=floorAt(p.x,p.z);nrm.set(land(p.x-.2,p.z)-land(p.x+.2,p.z),.4,land(p.x,p.z-.2)-land(p.x,p.z+.2)).normalize()
   q.setFromUnitVectors(UP,nrm).multiply(turn.setFromAxisAngle(UP,a))
   feet.setMatrixAt(i,m4.compose(at.set(p.x,h+.035,p.z),q,size.set(left,1,1)));feet.instanceMatrix.needsUpdate=true
  }
  function replay(dt){                                  // oldest first, so they walk up behind you
   clock+=dt;if(clock>count*F.pace+F.fade+F.rest)clock=0
   for(let i=0;i<F.keep;i++){
    const order=(i-head+count+F.keep)%F.keep,since=clock-order*F.pace
    inks[i]=order<count&&since>0?.85*smooth(0,.12,since)*(1-smooth(.45*F.fade,F.fade,since)):0
   }
   sole.attributes.ink.needsUpdate=true
  }
  const wet=rain?.material.opacity
  return {list,trail,inks,get inside(){return inside},get quiet(){return inside?.kind==='still'},
   reset(s){
    list.forEach((p,i)=>{                               // a few metres from where it was last time
     p.x=p.hx;p.z=p.hz
     if(s.take>1)for(let j=0;j<24;j++){const a=random()*TAU,d=between(C.drift),x=p.hx+d*cos(a),z=p.hz+d*sin(a);if(fits(x,z,p.r,p)){p.x=x;p.z=z;break}}
     p.y=land(p.x,p.z)
     const a=atan2(-p.z,-p.x)+between([-.7,.7]);p.dx=cos(a);p.dz=sin(a) // slide inland, never at the water
     place[i].set(p.x,p.y,p.z,p.r);law[i].set(p.k,p.dx,p.dz);scatter(i,s.elapsed)
    })
    inside=null;count=0;lx=player.x;lz=player.z;ly=player.y;air=false
   },
   frame(s,live,falling){
    const dt=s.dt,now=s.elapsed%3600
    u.time.value=now;u.lit.value=torch.visible?1:0;cam.getWorldDirection(u.beam.value);if(scene.fog)u.haze.value=scene.fog.color
    inside=null
    for(let i=0;i<M;i++){
     const p=list[i],d=hypot(player.x-p.x,player.z-p.z)
     if(d<p.r&&live&&!falling)inside=p
     if(d<p.r+C.see&&p.k!==1&&p.k!==2)scatter(i,now)
    }
    const kind=inside?.kind
    // The island's own rain gives way to the pocket's.
    if(rain){const w=inside?inside.rain:1;if(rate!==w){rate=abs(w-rate)<.01?w:rate+(w-rate)*ease(4,dt);rain.material.opacity=wet*rate}}
    const press=kind==='heavy'?1:0;if(heavy!==press)heavy=abs(press-heavy)<.01?press:heavy+(press-heavy)*ease(2.2,dt)
    weight(heavy)
    const flew=air;air=player.y>floorAt(player.x,player.z)+.05
    if(live&&!falling&&dt>0){
     // island.js applies gravity in four sub-steps; undo that to recover the speed it ended on.
     const g=ctx.regions?.[s.loc]?.g??16,vy=(player.y-ly)/dt-.375*g*dt
     if(air&&abs(player.y-ly)<2){
      // On the frame you leave the ground part of the step was still standing, so take the walker's own jump speed.
      if(kind==='light')ctx.lift(!flew&&player.y>ly?C.light.leap:max(-C.light.fall,vy+max(0,g-C.light.g)*dt)) // floats up, drifts down
      else if(kind==='heavy'&&vy>0)ctx.lift(0)                                  // no jumping here
     }
     if(kind==='slide'){
      // Moves the player: carried sideways, but never into the sea, a trunk or a pit.
      const x=player.x+inside.dx*C.slide*walk*dt,z=player.z+inside.dz*C.slide*walk*dt
      if(ground(x,z)>C.sea&&!solid(x,z,.26)&&pits.near(x,z)>.3){player.x=x;player.z=z}
     }
     if(!air)print()
    }
    ly=player.y
    const show=kind==='reverse'&&count>2
    if(show)replay(dt);else clock=0
    feet.visible=show
   }}
 })()

 // ============================================================ 5. SHIFTING GROUND
 // Now and then a patch of the outer island starts to run like a river and will not be crossed.
 // It crawls and grinds for a few seconds first. It never kills: it only closes a way, for a while.
 const shifting=(()=>{
  const C=TUNE.shifting,list=[],SEG=84,RINGS=30,places=sites.PLACES??[]
  // Walking room, by the metre. Even with every patch running at once the island must stay in one piece.
  const W=140,HALF=70,at2=(i,j)=>j*W+i,free=new Uint8Array(W*W),seen=new Uint8Array(W*W),queue=new Int32Array(W*W)
  for(let j=0;j<W;j++)for(let i=0;i<W;i++){const x=i-HALF+.5,z=j-HALF+.5;free[at2(i,j)]=land(x,z)>.3&&!solid(x,z,.3)?1:0}
  function reach(patches){                              // cells you can walk to from the spawn, around the patches
   seen.fill(0);let n=0,head=0;const s0=at2(floor(spawn.x+HALF),floor(spawn.z+HALF));queue[n++]=s0;seen[s0]=1
   while(head<n){
    const k=queue[head++],i=k%W,j=(k-i)/W
    for(let q=0;q<4;q++){
     const a=i+(q===0)-(q===1),b=j+(q===2)-(q===3),m=at2(a,b)
     if(a<0||b<0||a>=W||b>=W||seen[m]||!free[m])continue
     const x=a-HALF+.5,z=b-HALF+.5;let shut=false
     for(const p of patches)if((x-p.x)**2+(z-p.z)**2<(p.r+.3)**2)shut=true
     if(!shut){seen[m]=1;queue[n++]=m}
    }
   }
   return n
  }
  const whole=reach([])
  function fits(x,z,r){
   if(hypot(x-spawn.x,z-spawn.z)<r+15||hypot(x-door.x,z-door.z)<r+12||relays.some(q=>hypot(x-q.x,z-q.z)<r+9))return false
   if(pits.near(x,z)<r+1.8||places.some(p=>hypot(x-p.x,z-p.z)<r+(p.r||3)+.5)||(ctx.shared?.hides||[]).some(h=>hypot(x-h.x,z-h.z)<r+h.r+1)||list.some(p=>hypot(x-p.x,z-p.z)<C.apart))return false
   let trunks=0;for(const b of blockers)if(hypot(x-b[0],z-b[1])<r+b[2]&&++trunks>3)return false
   for(let i=0;i<16;i++)if(land(x+(r+1)*cos(i*PI/8),z+(r+1)*sin(i*PI/8))<.45)return false
   return land(x,z)>.8
  }
  const areaOf=ps=>ps.reduce((n,p)=>{for(let j=0;j<W;j++)for(let i=0;i<W;i++)if(free[at2(i,j)]&&hypot(i-HALF+.5-p.x,j-HALF+.5-p.z)<p.r+.3)n++;return n},0)
  for(let i=0,bfs=0;i<6000&&list.length<C.count&&bfs<60;i++){
   const a=rnd()*TAU,d=C.from+(C.to-C.from)*rnd(),x=d*cos(a),z=d*sin(a),r=between(C.r,rnd)
   if(!fits(x,z,r))continue
   bfs++;const p={x,z,r},all=[...list,p]
   if(whole-reach(all)-areaOf(all)>25)continue           // it would wall something off
   const h=.8;let gx=land(x+h,z)-land(x-h,z),gz=land(x,z+h)-land(x,z-h),g=hypot(gx,gz)
   if(g<.05){gx=-z;gz=x;g=d}                            // downhill, or along the shore where it is flat
   Object.assign(p,{dx:-gx/g,dz:-gz/g,amp:0,mode:'calm',left:0,stop:[x,z,r-.35],shut:false,told:false});list.push(p)
  }
  list.sort((a,b)=>atan2(a.z,a.x)-atan2(b.z,b.x))        // neighbours in the list are neighbours round the shore
  const N=list.length,amps=Array.from({length:max(1,N)},()=>0),runs=amps.map(()=>0)

  // The surface: the island's own sand, draped just under the terrain. As it wakes, ridges break through and travel.
  const pos=[],nor=[],uv=[],col=[],flow=[],idx=[]
  list.forEach((p,n)=>{
   const first=pos.length/3
   for(let j=0;j<=RINGS;j++)for(let k=0;k<=SEG;k++){
    const q=j/RINGS*(p.r+.5),a=k%SEG/SEG*TAU,x=p.x+q*cos(a),z=p.z+q*sin(a)
    pos.push(x,land(x,z),z);uv.push(x/188+.5,.5-z/188);col.push(...tint3(x,z));flow.push(p.dx,p.dz,j/RINGS,n)
    const gx=land(x-.25,z)-land(x+.25,z),gz=land(x,z-.25)-land(x,z+.25),l=hypot(gx,.5,gz);nor.push(gx/l,.5/l,gz/l)
    if(j&&k){const c=first+j*(SEG+1)+k,b=c-SEG-1;idx.push(b-1,b,c-1,b,c,c-1)}
   }
  })
  const u={uAmp:{value:amps},uRun:{value:runs}},K=max(1,N)
  const skin=sand.clone()
  skin.onBeforeCompile=(sh,gl)=>{
   if(sand.onBeforeCompile)sand.onBeforeCompile(sh,gl)
   Object.assign(sh.uniforms,u)
   sh.vertexShader=`attribute vec4 aFlow;uniform float uAmp[${K}],uRun[${K}];varying vec2 vStill;varying float vLow;
    float hs(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
    float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
    // Ridges ride down the flow; between them the sand slumps into hollows that open and close.
    float heave(vec2 w,float amp,float run,float rim){
     vec2 d=aFlow.xy;float a=dot(w,d),b=dot(w,vec2(-d.y,d.x));
     a+=1.1*ns(vec2(b*.45,a*.3-run*.1))+.35*ns(w*1.3);
     float ridge=1.-abs(2.*fract(a*.74-run*.74)-1.);ridge=ridge*ridge*(3.-2.*ridge);
     float slump=ns(vec2(a*.38-run*.3,b*.5)+9.),grain=ns(vec2(a*2.6-run*2.,b*2.9));
     float edge=1.-smoothstep(.62,1.,rim+.16*(ns(w*.9)-.5));
     return edge*amp*${C.rise.toFixed(2)}*(.30+.72*ridge-.62*smoothstep(.5,.8,slump)+.13*grain+.10*abs(fract(a*2.7-run*2.7+.6*ns(w*.8))*2.-1.))-.07*(1.-amp*edge);
    }
   `+sh.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
    int patchId=int(aFlow.w+.5);float am=uAmp[patchId],rn=uRun[patchId];vec2 w0=position.xz;
    float h0=heave(w0,am,rn,aFlow.z),hx=heave(w0+vec2(.14,0.),am,rn,aFlow.z),hz=heave(w0+vec2(0.,.14),am,rn,aFlow.z);
    objectNormal=normalize(objectNormal+vec3(h0-hx,0.,h0-hz)/.14);`)
    .replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.y+=h0;vLow=h0;')
    .replace('#include <uv_vertex>',`#include <uv_vertex>
    #ifdef USE_MAP
     vStill=vMapUv;
     vMapUv+=(mapTransform*vec3(-aFlow.x,aFlow.y,0.)).xy*uRun[int(aFlow.w+.5)]/188.;
    #endif
    #ifdef USE_BUMPMAP
     vBumpMapUv+=(bumpMapTransform*vec3(-aFlow.x,aFlow.y,0.)).xy*uRun[int(aFlow.w+.5)]/188.;
    #endif`)
   sh.fragmentShader='varying vec2 vStill;varying float vLow;\n'+sh.fragmentShader
    .replace('contactMap,vMapUv','contactMap,vStill')        // contact shade stays put while the sand moves
    .replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=mix(.32,1.12,smoothstep(-.02,.26,vLow));')
  }
  skin.customProgramCacheKey=()=>'living-shifting-'+K
  let sheetMesh=null
  if(N){
   const g=new T.BufferGeometry();g.setIndex(idx)
   for(const [name,a,n] of [['position',pos,3],['normal',nor,3],['uv',uv,2],['color',col,3],['aFlow',flow,4]])g.setAttribute(name,new T.Float32BufferAttribute(a,n))
   sheetMesh=new T.Mesh(g,skin);sheetMesh.receiveShadow=true;sheetMesh.visible=false;sheetMesh.frustumCulled=false;scene.add(sheetMesh)
  }
  function shut(p,on){                                  // closed to everyone, hunters included
   if(p.shut===on)return
   p.shut=on
   if(on)blockers.push(p.stop);else{const i=blockers.indexOf(p.stop);if(i>=0)blockers.splice(i,1)}
  }
  // Not beside one that is already running, and never more than a couple.
  const mayWake=n=>list.filter(p=>p.mode!=='calm').length<C.atOnce&&
   (N<3||list[(n+1)%N].mode==='calm'&&list[(n+N-1)%N].mode==='calm')
  let due=0
  return {list,
   reset(){for(const p of list){shut(p,false);p.mode='calm';p.amp=0;p.left=between(C.first)}},
   wake(n){list[n].left=0},                             // for tests
   frame(s,live,falling){
    const dt=s.dt;let any=false,loudest=0,side=0
    for(let n=0;n<N;n++){
     const p=list[n],dx=player.x-p.x,dz=player.z-p.z,d=hypot(dx,dz)||.01
     p.left-=dt*(p.mode==='calm'&&ctx.shared.threat>.4?C.hurry:1)
     if(p.mode==='calm'){
      if(p.left<=0){if(live&&mayWake(n)){p.mode='warn';p.left=C.warn;p.told=false}else p.left=4+6*random()}
     }else if(p.mode==='warn'){
      p.amp=.5*smooth(C.warn,0,p.left)
      if(!p.told&&live&&d<p.r+4){p.told=true;ctx.say('The ground is moving.')}
      if(p.left<=0){p.mode='run';p.left=between(C.active)}
     }else if(p.mode==='run'){
      p.amp+=(1-p.amp)*ease(1.2,dt)
      // Nobody is ever sealed in: the way only shuts once the player is off it.
      if(d>p.r+.1)shut(p,true)
      else if(!p.shut&&live&&!falling){
       // Moves the player: carried out along the flow and toward the nearer edge, round any trunk, never into the sea.
       const push=C.carry*walk*dt,ax=dx/d*.75+p.dx*.5,az=dz/d*.75+p.dz*.5,l=hypot(ax,az)||1
       for(let i=0;i<6;i++){                               // last try ignores trunks: the walker's own collision slides you round
        const t=turns[i]
        const x=player.x+(ax*cos(t)-az*sin(t))/l*push,z=player.z+(az*cos(t)+ax*sin(t))/l*push
        if(land(x,z)>.3&&(i>4||!solid(x,z,.27))&&pits.near(x,z)>.3){player.x=x;player.z=z;break}
       }
      }
      if(p.left<=0){p.mode='settle';p.left=C.settle;shut(p,false)}
     }else{p.amp=smooth(0,C.settle,p.left);if(p.left<=0){p.mode='calm';p.amp=0;p.left=between(C.calm)}}
     amps[n]=p.amp
     if(p.amp){
      any=true;runs[n]=(runs[n]+dt*1.15*p.amp)%4800
      // Heard before it is seen: full voice from the first second of the warning.
      const k=(p.mode==='warn'?smooth(C.warn,C.warn-1.2,p.left):p.amp)*clamp(1-max(0,d-p.r)/C.hear)**1.5
      if(k>loudest){loudest=k;side=d<p.r?0:pan(p.x,p.z)}
     }
    }
    if(sheetMesh)sheetMesh.visible=any
    if((due-=dt)<0){due=.12;grind(live?.75*loudest:0,side)}
   }}
 })()

 // ============================================================ every frame
 let take=null,since=0
 return {
  parts:{lighthouse,forest,pits,pockets,shifting,sees,seesTower,land,floorAt}, // for debugging and tests
  update(s){
   aim(s)
   if(take===null)pits.release()
   if(s.take!==take){
    take=s.take;since=0;mercy.relight();mercy.met=false
    lighthouse.reset(s);forest.reset(s);pits.reset(s);pockets.reset(s);shifting.reset(s)
   }
   const live=!(s.dead>0||s.top)
   armed=live&&s.elapsed>=(ctx.shared.safeUntil??60)
   mercy.now=s.elapsed;mercy.frame(live)
   lighthouse.frame(s)
   loud(live&&!s.muted&&!pockets.quiet)
   pits.frame(s,live)
   const falling=pits.mode==='fall'
   pockets.frame(s,live,falling)
   shifting.frame(s,live,falling)
   if((since+=s.dt)>=TUNE.look){
    lighthouse.tick(s,since)
    if(live&&!falling){pits.roam(s,since);forest.tick(s,since)}
    since=0
   }
   reshade(s.dt)
  }
 }
}
