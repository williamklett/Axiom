// How the island's separate ideas act on each other. Nothing here kills; every link is something
// a watching player can see and then use. The rules are in design/22-interactions.md.
//
//  1 the mast lamp    blinks while nothing hunts, burns steady while something does. The vending machine and the swing agree
//  2 one at a time    whatever hunts holds the stage; while the Runner is out the Waver and the Usher stand off
//  3 the telephone    rings, far off, some seconds before the Runner appears
//  4 the ground's law binds hunters too: one that breaks it frays, and lets you go
//  5 cover            the dark Bowl and the swing's creak hide you from the Runner as well
//  6 silent places    a bell rung in the Bowl or among the cairns calls nothing (and still counts)
//  7 the lit window   with the shack lantern lit, the sea will not strike along that shore. Nor while it lies flat
//  8 pits             take the Runner too
//  9 the sea          takes a Runner that chases you along its edge while it is awake
// 10 the birds        settle on whatever is about to move, and leave the moment it does
// 11 the fog          closes in as the lighthouse grows; each tuned relay pushes it back and lights a green lamp on the mast
// 12 where you died   a white stone stands. Beside it no hunter can find you, once
//
// Writes ctx.shared.hunters: one {name,x,z,active,state,hunting} for each hunter in the world now, nine for the
// Bathers. active: it is there to be seen or heard. hunting: it is after you. voices.js and islet.js read this list.
// Also ctx.shared.quiet (nothing hunts), .pits [{x,z,r}], one entry in .hides and one in ctx.blockers (both parked
// far away when idle). It wraps ctx.shared.claim: index.js still decides, this only refuses or delays. Hunters are found in the scene; a missing one skips its links.
import * as sites from './places.js'
import * as laws from './zones.js'
const {sin,cos,atan2,hypot,min,max,abs,exp,random,PI}=Math

// Seconds, metres, metres per second.
export const TUNE={
 rescan:.5,threat:.26,                                // .26: UNEASE in score.js, dark in the vending machine, below everything lethal
 waver:{reach:12,near:16},bathers:22,running:2.2,
 phone:{lead:7,x:-20,z:-54,level:.05,ring:[0,3]},     // where anomalies.js stands it
 law:{knolls:4,back:100,crest:.5,from:41,to:53,still:1, // the same numbers the player lives by (zones.js, laws.mjs)
  ground:2.5,knoll:.8,region:3.6,drain:1,             // seconds of breaking a zone's law, the Knolls' (after its 4), a region's
  held:20,near:30},                                   // how long the Waver and Usher then stand off; farther away than this it does not count
 lose:4.6,bowl:17,                                    // the Runner needs 3 s without sight of you; how near the Bowl's centre it is lost
 fade:5.5,                                            // how long missions.js holds the threat after a ring
 lantern:{reach:36,glow:.3,flare:.85,size:3.4},
 pit:{within:.85,fall:.7,depth:4},
 sea:{awake:.45,reach:24,low:.75,drag:1.5},
 birds:{count:3,see:60,speed:17,high:12,stand:2.2},
 fog:{grown:.5,relay:.1,ease:.4},
 stone:{keep:3,reach:1.9,lasts:6,near:32}
}
const clamp=(v,a=0,b=1)=>max(a,min(b,v)),ease=(k,dt)=>1-exp(-k*dt),wrap=a=>atan2(sin(a),cos(a))
const AWAY=999

export function create(ctx){
 const sh=ctx.shared
 if(ctx.burnMode||!sh)return {update(){}}
 const {T,scene,ground,player,torch,blockers}=ctx,Z=laws.ZONES??[],zoneAt=laws.zoneAt??(()=>-1),halo=ctx.surfaces?.halo??null
 const HEAD=0,BOWL=1,DUNE=2,KNOLLS=3
 const dist=o=>hypot(o.x-player.x,o.z-player.z)
 const inBowl=()=>!!Z[BOWL]&&zoneAt(player.x,player.z)===BOWL
 let now=0,yaw=0,muted=false,take=null,died=false,scanAt=0,held=0

 // ---------- Finding things. All of it is reading. ----------
 const kids=scene.children,near=(o,p,r)=>p&&hypot(o.position.x-p.x,o.position.z-p.z)<r
 const place=n=>(sites.PLACES??[]).find(p=>p.name===n)
 const find=f=>{try{return kids.find(f)}catch{return undefined}}
 const hex=(o,h)=>o.material?.color?.getHex?.()===h
 const nine=[]                                          // the Bathers: nine meshes in a row that share a skin, each with one child
 for(const o of kids){
  if(nine.length===9)break
  if(o.isMesh&&o.children.length===1&&o.children[0].isMesh&&(!nine.length||o.material===nine[0].material))nine.push(o)
  else if(nine.length)nine.length=0
 }
 if(nine.length<9)nine.length=0
 const coat=find(o=>o.isGroup&&o.children.some(m=>m.isPoints)&&o.children.some(m=>m.isInstancedMesh))   // steam and scraps: as anomalies.js finds it
 const tall=nine.length?kids.slice(kids.indexOf(nine[8])+1).find(o=>o.isGroup&&!o.name):null
 const runner=scene.getObjectByName('Runner'),wake=find(o=>o.userData?.uniforms?.strength&&o.userData.uniforms.moving)
 const visitor=scene.getObjectByName('Sounder'),far_=scene.getObjectByName('Reflection')
 const mastLamp=find(o=>o.isSprite&&hex(o,0xff2a18)),hut=place('shack'),mast=place('mast'),cairns=place('cairns')
 const lantern=find(o=>o.isPointLight&&o.color.getHex()===0xff9d45&&near(o,hut,5))
 const birds=kids.filter(o=>o.userData?.left&&o.userData?.right).slice(1,1+TUNE.birds.count)   // the first one mirrors the player
 const shaft=ctx.tower&&find(o=>{
  if(!o.isMesh||!near(o,ctx.tower,1)||!o.geometry)return false
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
  const b=o.geometry.boundingBox;return b.max.y-b.min.y>12&&b.max.x-b.min.x<8&&b.max.x-b.min.x>3
 }),shaft0=shaft?.scale.y||1
 let skin=null;runner?.traverse(o=>{skin??=o.material})

 // Shifting ground: centres from the sheet's own geometry; how far each has risen, from its live uniform.
 const patches=[];let rise=null
 try{
  const sheet=find(o=>o.geometry?.attributes.aFlow),f=sheet?.geometry.attributes.aFlow,p=sheet?.geometry.attributes.position
  for(let i=0;f&&i<f.count;i++){
   const q=patches[f.getW(i)]??={x:p.getX(i),z:p.getZ(i),r:0,was:0}
   q.r=max(q.r,hypot(p.getX(i)-q.x,p.getZ(i)-q.z)-.5)
  }
  const peek={uniforms:{},vertexShader:'',fragmentShader:''};sheet?.material.onBeforeCompile(peek);rise=peek.uniforms.uAmp?.value??null
 }catch{rise=null}

 // Open pits: every mouth carries its own x, z and radius. Roaming ones swap their geometry.
 const mouths=[],pits=[];let known=0
 function findPits(){
  if(kids.length!==known){known=kids.length;mouths.length=0;for(const o of kids)if(o.isMesh&&o.geometry?.attributes.aPit)mouths.push(o)}
  let n=0
  for(const o of mouths){
   const a=o.visible&&o.geometry.attributes.aPit
   for(let i=0,x=NaN;a&&i<a.count;i++)if(a.getX(i)!==x){x=a.getX(i);const p=pits[n]??={x:0,z:0,r:0};p.x=x;p.z=a.getY(i);p.r=a.getZ(i);n++}
  }
  pits.length=n
 }

 // ---------- The registry ----------
 const hunters=sh.hunters??=[],own=[]
 sh.pits??=pits
 const entry=name=>{const h={name,x:0,z:0,active:false,state:'gone',hunting:false,px:0,pz:0,v:0,streak:0,moving:false,fray:0,full:false};own.push(h);return h}
 const H={}
 if(runner)H.runner=entry('runner')
 if(coat)H.waver=entry('waver')
 if(nine.length)H.bathers=entry('bathers')
 if(tall)H.usher=entry('usher')
 if(far_)H.mirror=entry('mirror')
 if(wake)H.sea=entry('sea')
 if(visitor)H.sounder=entry('sounder')
 const crowd=nine.map(()=>({name:'bather',x:0,z:0,active:false,state:'home',hunting:false})),arm=tall?.children.find(o=>o.isGroup)
 sh.quiet??=true
 function track(h,o,dt){                                // position and smoothed speed; a jump is a new arrival, not a step
  h.x=o.position.x;h.z=o.position.z
  const m=hypot(h.x-h.px,h.z-h.pz);h.px=h.x;h.pz=h.z
  h.v=m>3||!(dt>0)?0:h.v+(m/dt-h.v)*ease(9,dt)
  const moving=h.v>.5;h.streak=moving===h.moving?h.streak+dt:0;h.moving=moving
 }
 const gone=h=>{h.active=h.hunting=h.moving=h.full=false;h.state='gone';h.v=h.streak=h.fray=0}
 function sense(s){
  const dt=s.dt,W=TUNE.waver,armed=now>=(sh.safeUntil??0),stage=sh.onStage?.()??null;let h
  if(h=H.runner){
   if(!runner.visible){gone(h);if(call.at&&stage==='runner')h.state='coming'}
   else{
    track(h,runner,dt)
    const a=skin?.opacity??1;if(a>.99)h.full=true
    if(h.full&&a<.98)h.state='leaving'
    else if(h.v>TUNE.running&&h.full)h.state='run'
    else if(h.state!=='run')h.state='stand'
   }
   h.active=runner.visible;h.hunting=h.state!=='gone'&&h.state!=='leaving'
  }
  if(h=H.waver){
   if(!coat.visible)gone(h)
   else{
    track(h,coat,dt);const b=coat.children[0]           // its pose says what it means to do; voices.js reads it the same way
    h.state=coat.children.find(isScraps).visible?'ash':b.position.x?'point':b.rotation.x>.12?'charge':b.rotation.x<-.025?'wind':h.v>.4?'follow':'wave'
    h.active=true;h.hunting=armed&&(h.state==='wind'||h.state==='charge'||held<=0&&h.state!=='ash'&&h.state!=='point'&&dist(h)<W.reach)
   }
  }
  if(h=H.usher){if(!tall.visible||arm&&!arm.visible)gone(h);else{track(h,tall,dt);h.state=h.moving?'walk':'wait';h.active=true;h.hunting=armed}}
  if(h=H.bathers){
   let d=99,b=null;for(const o of nine){const e=o.visible?hypot(o.position.x-player.x,o.position.z-player.z):99;if(e<d){d=e;b=o}}
   if(b){h.x=b.position.x;h.z=b.position.z}
   h.state=!b?'gone':d<TUNE.bathers?'near':'home';h.active=!!b;h.hunting=armed&&d<TUNE.bathers&&s.loc!==1
   crowd.forEach((c,i)=>{const o=nine[i];c.x=o.position.x;c.z=o.position.z;c.active=o.visible;c.state=h.state;c.hunting=h.hunting})
  }
  if(h=H.mirror){if(!far_.visible)gone(h);else{track(h,far_,dt);h.state='glide';h.active=true}h.hunting=stage==='mirror'}
  if(h=H.sea){
   const pull=wake.userData.uniforms.strength.value
   h.x=wake.position.x;h.z=wake.position.z;h.hunting=stage==='sea';h.active=h.hunting||wake.visible&&pull>.02
   h.state=h.hunting?'strike':pull>TUNE.sea.awake?'awake':'calm'
  }
  if(h=H.sounder){h.x=visitor.position.x;h.z=visitor.position.z;h.active=visitor.visible;h.state=visitor.visible?'visit':'gone'}
  hunters.length=0;for(const h of own)if(h.active)h===H.bathers?hunters.push(...crowd):hunters.push(h)
 }
 const isScraps=o=>o.isInstancedMesh
 const anyHunting=()=>{for(const h of own)if(h.hunting)return true;return false}
 const calmAll=()=>{for(const h of own)h.hunting=false;hunters.length=0;sh.quiet=true}

 // ---------- The stage: index.js keeps it, this stands at the door ----------
 const inner=sh.claim,call={at:0};let mine=null,asked=0,lid=0,pressed=-9,bellSeen=sh.bell,hushed=0
 // 3. The Runner is granted the stage, and then the telephone rings before it may use it.
 function announce(t){
  if(runner?.visible||sh.bell&&t<sh.bell.until)return true
  if(!call.at){call.at=t;call.rings=0}
  return t-call.at>=TUNE.phone.lead
 }
 function refused(name,t){
  if(name==='sea'){
   if(sh.seaGone>.1)return true                        // 7. there is nothing in a sea that has stopped
   if(lit()&&hypot(lantern.position.x-player.x,lantern.position.z-player.z)<TUNE.lantern.reach){pressed=t;return true}
  }
  return name==='runner'&&(!!visitor?.visible||lid>0)   // 2. never on top of the thing on the wires, or the ward
 }
 if(inner)sh.claim=(name,t)=>{
  swallow(t)
  const by=sh.onStage?.()
  if(by!==name&&refused(name,t))return false
  if(!inner(name,t))return false
  if(name==='runner'){asked=t;return announce(t)}
  return true
 }
 // 2. entities.js never asks for the stage, so ask on behalf of whichever of its three is hunting.
 function hold(){
  if(!inner)return
  const who=H.usher?.hunting?'usher':H.bathers?.hunting?'bathers':H.waver?.state==='charge'||H.waver?.state==='wind'?'waver':null
  if(mine&&who!==mine){sh.release?.(mine,now);mine=null}
  if(who&&inner(who,now))mine=who
  // A claim whose owner stopped asking would sit there for ever. Any call lets index.js notice.
  if(sh.onStage?.()==='runner'&&now-asked>3.3&&inner('links',now))sh.release?.('links',now)
 }

 // 6. A bell rung where nothing carries: it is over before anything can hear it.
 function swallow(t){
  const b=sh.bell;if(!b||b===bellSeen)return
  bellSeen=b
  const where=hypot(b.x-(Z[BOWL]?.x??AWAY),b.z-(Z[BOWL]?.z??AWAY))<(Z[BOWL]?.r??0)?'The bowl kept it.':cairns&&hypot(b.x-cairns.x,b.z-cairns.z)<cairns.r?'The stones kept it.':''
  if(where){b.until=t;hushed=t;note(where,.35)}
 }
 let line='',lineAt=0
 const note=(text,after=0)=>{line=text;lineAt=now+after}

 // ---------- Making a hunter lose you, with the rules it already has ----------
 // chase.js gives up after 3 s if you are sheltered and a rock stands between: so shelter you, and stand the rock on it.
 const cover={x:AWAY,z:AWAY,r:0},rock=[AWAY,AWAY,0],lost={t:0,why:'',x:0,z:0,tx:0,tz:0}
 sh.hides?.push(cover);blockers.push(rock)
 function lose(why){
  const h=H.runner;if(lost.t>0||h?.state!=='run')return false
  lost.t=.001;lost.why=why;lost.x=h.x;lost.z=h.z;return true
 }
 function losing(dt){
  const h=H.runner
  if(!lost.t){rock[0]=rock[1]=AWAY;rock[2]=0;return}
  lost.t+=dt
  const taken=lost.why==='pit'||lost.why==='sea'
  if(h.state==='gone'||!taken&&(h.state==='leaving'||lost.t>TUNE.lose)||lost.t>14){lost.t=0;rock[0]=rock[1]=AWAY;rock[2]=0;return}
  rock[0]=h.x;rock[1]=h.z;rock[2]=h.state==='leaving'?0:.35
  if(!taken)return
  // 8, 9. Only its picture goes under: chase.js puts the body back every frame until it has faded.
  const P=TUNE.pit,S=TUNE.sea,k=clamp(lost.t/(lost.why==='pit'?P.fall:S.drag))
  const g=runner.position
  if(lost.why==='sea'){g.x=lost.x+(lost.tx-lost.x)*k*k*.3;g.z=lost.z+(lost.tz-lost.z)*k*k*.3}
  g.y-=(lost.why==='pit'?P.depth:2.4)*k*k
  if(k>=1){runner.visible=false;const i=hunters.indexOf(h);if(i>=0)hunters.splice(i,1)}
 }

 // ---------- 4. The ground's law ----------
 let crest=0,crestAt=-1
 function skyline(x,z){                                 // zones.js: the dune's height along this bearing
  if(now-crestAt>.25){
   crestAt=now;crest=-9;const d=hypot(x,z)||1
   for(let r=TUNE.law.from;r<=TUNE.law.to;r+=.75)crest=max(crest,ground(x/d*r,z/d*r))
  }
  return ground(x,z)>crest-TUNE.law.crest
 }
 const back=-cos(TUNE.law.back*PI/180)
 function breaks(h,o){                                  // seconds it may go on breaking this, or 0
  const L=TUNE.law,i=zoneAt(h.x,h.z)
  if(i===KNOLLS&&h.streak>L.knolls)return L.knoll
  if(i===DUNE&&skyline(h.x,h.z)||i===HEAD&&cos(o.rotation.y)>back)return L.ground
  if(h===H.runner)return 0                              // chase.js already holds it to the tower and the fen
  const a=ctx.zone(h.x,h.z);return a===1&&h.v<L.still||a===2&&h.v>L.still?L.region:0
 }
 const COLORS=[0xcfe9f2,0xe8c79a,0xf0dfb0,0xbfe0b4],N=42
 const frayed=[[H.runner,runner],[H.waver,coat],[H.usher,tall]].filter(q=>q[0]).map(([h,o])=>{   // the same spray that marks a border
  const g=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(N*3),3);g.setAttribute('position',p)
  const m=new T.Points(g,new T.PointsMaterial({color:0xc5fff6,size:.11,map:halo,transparent:true,depthWrite:false,opacity:0}))
  m.frustumCulled=false;m.visible=false;scene.add(m);return {h,o,m,p}
 })
 function bind(dt){
  const L=TUNE.law
  for(const {h,o,m,p} of frayed){
   const live=(h===H.runner||dist(h)<L.near)&&h.state!=='gone'&&h.state!=='leaving'&&!(h!==H.runner&&held>0)&&!(h===H.runner&&(lost.t||h.state!=='run'))
   const limit=live?breaks(h,o):0
   if(live)h.fray=limit?h.fray+dt/limit:max(0,h.fray-dt*L.drain/L.ground)
   else if(h.fray)h.fray=max(0,h.fray-dt/2)
   if(live&&h.fray>=1){
    if(h!==H.runner)held=L.held;else lose('law')
    if(dist(h)<45)sound('fray',h)
   }
   m.visible=h.fray>.05;if(!m.visible)continue
   const i=zoneAt(h.x,h.z),out=.25+1.5*h.fray*h.fray,y=o.position.y;m.material.color.setHex(COLORS[i]??0xc5fff6);m.material.opacity=min(.9,h.fray*1.3)
   for(let k=0;k<N;k++){const a=k*2.4+now*(.6+k%3*.5),r=out*(.5+.5*sin(k*7.3));p.setXYZ(k,h.x+r*cos(a),y+.15+1.8*((k*.618+now*.22)%1),h.z+r*sin(a))}
   p.needsUpdate=true
  }
 }

 // ---------- 7. The lit window ----------
 const glow=(color,size,x,y,z,fog=false)=>{const o=new T.Sprite(new T.SpriteMaterial({map:halo,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog,opacity:0}));o.position.set(x,y,z);o.scale.setScalar(size);o.visible=false;scene.add(o);return o}
 const lit=()=>!!lantern&&lantern.intensity>.5
 const pane=lantern&&glow(0xffa851,TUNE.lantern.size,lantern.position.x,lantern.position.y+1.4,lantern.position.z)
 const show=(o,to,dt,k=2)=>{const m=o.material;m.opacity+=(to-m.opacity)*ease(k,dt);o.visible=m.opacity>.004}

 // ---------- 11. The mast's green lamps ----------
 const greens=mastLamp&&mast?(ctx.relays??[]).map((r,i)=>glow(0x62ffb4,5,mastLamp.position.x,mastLamp.position.y-7-6*i,mastLamp.position.z)):[]
 let thick=1,wrote=scene.fog?.density??0;const clear=wrote
 function fog(dt){
  const F=TUNE.fog,f=scene.fog;if(!f?.density||abs(f.density-wrote)>1e-7)return   // someone else (the horizon event) has it
  let want=1+F.grown*clamp((shaft?shaft.scale.y/shaft0:1)-1);for(const r of ctx.relays??[])if(r.on)want-=F.relay
  thick+=(want-thick)*ease(F.ease,dt);f.density=wrote=clear*thick
 }

 // ---------- 10. The birds ----------
 const job={on:false,kind:'',x:0,z:0,r:1,n:-1},perch=birds.map(()=>({x:0,y:0,z:0}))
 function omen(){                                       // what is about to move, near enough to be worth saying
  if(rise)for(let i=0;i<patches.length;i++){
   const p=patches[i],a=rise[i]??0,up=a>p.was;p.was=a
   if(p&&a>.002&&a<.5&&(up||job.n===i)&&dist(p)<TUNE.birds.see){job.x=p.x;job.z=p.z;job.r=p.r*.45;job.n=i;return true}
  }
  job.n=-1
  const h=H.runner;if(h?.state==='stand'){job.x=h.x;job.z=h.z;job.r=TUNE.birds.stand;return true}
  return false
 }
 function flock(dt){
  if(!birds.length)return
  const on=omen()
  if(on&&!job.on){
   for(const b of birds)if(b.position.y<TUNE.birds.high)return    // already down at the water, on the sea's business
   birds.forEach((b,i)=>{const p=perch[i];p.x=b.position.x;p.y=b.position.y;p.z=b.position.z})
  }
  if(job.on&&!on)for(const b of birds)if(dist(b.position)<40){sound('wings',b.position);break}
  job.on=on;if(!on)return                               // let go: sea.js flies them home
  birds.forEach((b,i)=>{
   const p=perch[i],a=i*2.1+.6,gx=job.x+job.r*cos(a)-p.x,gz=job.z+job.r*sin(a)-p.z,gy=max(0,ground(p.x+gx,p.z+gz))+.1-p.y
   const l=hypot(gx,gy,gz),k=l>.05?min(1,min(TUNE.birds.speed,1.5+l*2.2)*dt/l):1,u=b.userData
   p.x+=gx*k;p.y+=gy*k;p.z+=gz*k;b.position.set(p.x,p.y,p.z)
   if(l>.3){b.rotation.set(0,atan2(-gx,-gz),0);const w=.2+.6*sin(now*13+i);u.left.rotation.set(0,0,-w);u.right.rotation.set(0,0,w);return}
   b.rotation.set(0,atan2(job.x-p.x,job.z-p.z),0)       // tails to it, facing out
   u.left.rotation.set(0,1.38,-.1);u.right.rotation.set(0,-1.38,.1);u.left.scale.set(.5,1,.4);u.right.scale.set(.5,1,.4)
  })
 }

 // ---------- 12. Where you died ----------
 const stones=[]
 {
  const dull=new T.MeshPhongMaterial({color:0x5c5c57,map:ctx.surfaces?.lime??null}),white=new T.MeshPhongMaterial({color:0xefe9df,emissive:0x59564e})
  for(let i=0;i<TUNE.stone.keep;i++){
   const g=new T.Group();g.name='Stone'
   for(const [r,y] of [[.27,.1],[.2,.29],[.14,.44]]){const m=new T.Mesh(new T.IcosahedronGeometry(r,1).scale(1.25,.62,1),dull);m.position.y=y;m.rotation.y=y*9;g.add(m)}
   const top=new T.Mesh(new T.IcosahedronGeometry(.085,1).scale(1.2,.8,1),white);top.position.y=.575;g.add(top)
   g.visible=false;scene.add(g);stones.push({g,top,x:AWAY,z:AWAY,left:0,due:false})
  }
 }
 let nextStone=0
 function fell(){                                       // remembered now, raised at the next take
  if(ground(player.x,player.z)<.3||hypot(player.x,player.z-32)<7)return
  const q=stones[nextStone++%stones.length];q.x=player.x;q.z=player.z;q.due=true
 }
 function raise(){
  for(const q of stones){
   if(!q.due)continue
   q.due=false
   for(let i=0;i<60;i++){                               // the nearest clear ground
    const a=i*2.4,d=.07*i,x=q.x+d*cos(a),z=q.z+d*sin(a)
    if(ground(x,z)<.3||blockers.some(b=>hypot(b[0]-x,b[1]-z)<b[2]+.35)||pits.some(p=>hypot(p.x-x,p.z-z)<p.r+.4))continue
    q.x=x;q.z=z;break
   }
   q.g.position.set(q.x,ground(q.x,q.z)-.03,q.z);q.g.visible=q.top.visible=true;q.left=TUNE.stone.lasts
  }
 }
 function beside(dt){                                   // true while a stone is hiding you
  for(const q of stones){
   if(!(q.left>0)||!q.g.visible||dist(q)>TUNE.stone.reach)continue
   for(const h of own)if(h.hunting&&h!==H.sea&&h!==H.bathers&&dist(h)<TUNE.stone.near){
    q.left-=dt;q.top.position.y=.575+.012*sin(now*31)   // it trembles while it works
    if(q.left<=0){q.top.visible=false;sound('stone',q)}
    return true
   }
  }
  return false
 }

 // ---------- Sound: four short things, on the game's own audio clock ----------
 function sound(kind,at){
  const c=ctx.footAudio?.();if(!c||muted||c.state!=='running')return
  const t=c.currentTime,dx=at.x-player.x,dz=at.z-player.z,d=hypot(dx,dz)||1,pan=c.createStereoPanner()
  pan.pan.value=clamp((dx*cos(yaw)-dz*sin(yaw))/d*.8,-1,1);pan.connect(c.destination)
  const tone=(hz,to,when,length,level,type='sine')=>{
   const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(hz,t+when);o.frequency.exponentialRampToValueAtTime(to,t+when+length)
   g.gain.setValueAtTime(0,t+when);g.gain.linearRampToValueAtTime(level,t+when+.012);g.gain.exponentialRampToValueAtTime(.0001,t+when+length)
   o.connect(g).connect(pan);o.start(t+when);o.stop(t+when+length+.03)
  }
  const near=1/(1+d*.06)
  if(kind==='phone')for(const w of [0,.62])for(let i=0;i<8;i++)tone(i%2?1318:1046,i%2?1300:1040,w+i*.052,.11,TUNE.phone.level)   // two short bursts
  else if(kind==='fray')for(let i=0;i<9;i++)tone(2600-i*190,900-i*60,i*.045,.16,.05*near,'triangle')
  else if(kind==='wings')for(let i=0;i<7;i++)tone(190,70,i*.075,.06,.16*near,'triangle')
  else if(kind==='stone'){tone(410,120,0,.13,.2);tone(260,90,.16,.2,.16)}
  else if(kind==='pit')tone(120,31,0,1.5,.32*near,'triangle')
  setTimeout(()=>pan.disconnect(),2600)
 }

 // ---------- Every frame ----------
 let alarm=0
 function park(){cover.x=cover.z=AWAY;cover.r=0;rock[0]=rock[1]=AWAY;rock[2]=0;if(mine){sh.release?.(mine,now);mine=null}}
 function reset(){
  park();held=lost.t=call.at=0;job.on=false;job.n=-1;hushed=0;pressed=-9;asked=now;line='';bellSeen=sh.bell
  for(const h of own)gone(h)
  findPits();raise()
 }
 return {
  parts:{H,lost,job,stones,patches,pits,cover,rock,call,greens,pane,birds,get rise(){return rise},get held(){return held},get mine(){return mine},get thick(){return thick},found:{runner,coat,tall,nine,wake,visitor,mastLamp,lantern,shaft}}, // for tests
  update(s){
   now=s.elapsed;yaw=s.yaw;muted=!!s.muted;const dt=s.dt
   if(s.take!==take){take=s.take;died=false;reset()}
   if(s.dead>0){if(!died){died=true;fell();park();calmAll()}return}
   if(s.top||s.won){park();calmAll();if(pane)show(pane,0,dt);return}
   lid=max(sh.lid||0,ctx.aperture?.z||0)
   sense(s);swallow(now)
   if((scanAt-=dt)<=0){scanAt=TUNE.rescan;findPits();hold()}
   held=max(0,held-dt)
   const stage=sh.onStage?.()??null,run=H.runner

   // 1. One answer to "is anything hunting?", on the mast for the whole island to see.
   const busy=anyHunting()||!!stage;sh.quiet=!busy
   if(busy&&!sh.masked&&sh.threat<TUNE.threat)sh.threat=TUNE.threat
   alarm+=((busy?1:0)-alarm)*ease(4,dt)
   if(mastLamp&&alarm>.02)mastLamp.material.opacity=max(mastLamp.material.opacity,.92*alarm)
   if(hushed&&now-hushed<TUNE.fade&&!busy)sh.threat=min(sh.threat,.1)
   if(now-pressed<.5&&!busy)sh.threat=min(sh.threat,.3)

   // 3. The rings themselves.
   if(call.at){
    const r=TUNE.phone.ring
    if(call.rings<r.length&&now-call.at>=r[call.rings]){call.rings++;sound('phone',TUNE.phone);if(call.rings===1&&!call.told){call.told=true;note('A telephone, a long way off.')}}
    if(run?.state==='leaving'||now-asked>4&&run?.state==='coming'||run?.state==='gone'&&stage!=='runner')call.at=0
   }

   bind(dt)
   const marked=beside(dt)
   if(run?.state==='run'&&!lost.t){
    // 5, 12. Places that hide you, for the one hunter that needed a rock as well.
    if(marked)lose('stone')
    else if(!torch.visible&&inBowl()&&hypot(run.x-Z[BOWL].x,run.z-Z[BOWL].z)<TUNE.bowl)lose('dark')
    else if(sh.masked)lose('creak')
    // 8. It runs straight at you, and does not look down.
    else for(const p of pits)if(hypot(run.x-p.x,run.z-p.z)<p.r*TUNE.pit.within){if(lose('pit')){lost.x=p.x;lost.z=p.z;sound('pit',p)}break}
    // 9. The sea is not particular.
    if(!lost.t&&H.sea?.state==='awake'&&!(sh.seaGone>.1)&&wake.visible&&ground(run.x,run.z)<TUNE.sea.low&&hypot(run.x-H.sea.x,run.z-H.sea.z)<TUNE.sea.reach&&lose('sea')){
     lost.tx=H.sea.x;lost.tz=H.sea.z;sound('pit',run)
    }
   }
   losing(dt)
   // 2, 4, 5, 12. Shelter that travels with the player. Never against the sea, unless a stone is giving it.
   // While the Runner is running it stays off unless another is close: under it, any rock would hide you.
   const other=H.usher?.active||H.waver?.active&&dist(H.waver)<TUNE.waver.near
   const safe=marked||stage!=='sea'&&(stage==='mirror'||stage==='runner'&&(run?.state!=='run'||other)||held>0||lost.t>0||!!sh.masked)
   cover.r=safe?2:0;cover.x=safe?player.x:AWAY;cover.z=safe?player.z:AWAY

   flock(dt);fog(dt)
   greens.forEach((g,i)=>show(g,ctx.relays[i].on?.85:0,dt,.8))
   if(pane)show(pane,!lit()?0:now-pressed<.5?TUNE.lantern.flare:TUNE.lantern.glow+.03*sin(now*7),dt,3)
   if(line&&now>=lineAt){ctx.say(line);line=''}
  }
 }
}
