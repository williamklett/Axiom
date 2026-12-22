// Two hunters. One chases. One pointedly does not, until it does.
// Only the Runner is live: the base game has its own mirror figure (presence.js),
// so THE MIRROR is off unless TUNE.mirror.enabled is set before create().
//   THE RUNNER  stands far off, then runs. Faster than a walk, slower than a run.
//               It obeys the ground it is on: it cannot stop in the tower, and
//               in the fen it only lurches while you move.
//   THE MIRROR  copies you across a fixed line. Watch it too long and it starts
//               getting you wrong. Walk its reflection into a rock or the sea,
//               and stop there, before it takes a step you did not take.
// Looks live in buildRunner and buildMirror only; everything else is behaviour.
const {sin,cos,hypot,atan2,PI,max,min,abs,exp,random}=Math

// Every number. Metres, seconds, metres per second, radians.
export const TUNE={
 grace:45,            // nothing kills this early in a take
 rest:40,             // quiet between the end of one hunt and the start of the next
 warn:3,              // least time a pursuit must have lasted before it may kill
 touch:1.1,           // contact distance
 othersBusy:.35,      // hold back while another module's threat is above this
 player:{walk:3.9,run:7,moving:1,step:1.185},      // from island.js and laws.mjs
 body:{radius:.3,shore:.3,detour:.55,recall:2.5,swerve:1.25}, // steering, and the lowest ground it treads
 stretch:{near:15,min:.27},                        // long ground is long for hunters too
 runner:{
  first:60,firstSpread:15,near:40,far:56,view:.85,resolve:2, // appearing
  stand:4,noticed:2.5,standMax:9,                            // standing, seen or not
  speed:5.6,turn:6,                                          // strand
  towerTurn:1.7,spiral:.5,spiralFrom:7,pace:1.6,paceTurn:.9, // tower: wide turns, never still
  lurch:9,lurchFor:.5,lurchRest:.4,                          // fen: averages 5
  tire:14,tireNear:15,gaining:.5,huntMax:45,                 // giving up
  lose:3,search:1.2,                                         // hiding
  slump:2.5,fade:3,back:1.8,cool:40,coolSpread:30,
  gait:[.95,.95,2],hear:48,breath:6},                        // two quick steps and a gap
 mirror:{
  enabled:false, // presence.js already puts a double in the game
  // [x, z, heading of the line's normal]. One is chosen per take, then kept.
  lines:[[0,15,0],[-9,-6,PI/2],[9,-4,PI/2],[2,-30,0]],
  first:20,after:10,near:6,far:18,along:26,gone:26,appearMin:14,resolve:2,
  watchRange:45,ignored:25,cool:30,                          // unwatched, it wanders off
  exact:20,late:6,swap:2,early:4,lag:.45,lead:.35,lean:.3,leanAfter:.6,
  strain:.5,collapse:1.3,                                    // held in the impossible
  breakMin:9,step:.9,stepFor:.7,hold:2.3,                    // the step you did not take
  speed:2.6,gaze:.9,huntMax:60,escape:46,escapeFor:5,huntCool:70,
  tone:196,detune:1.045,drift:.05,hear:45},
 sight:{fov:.72,solid:1.2,cover:.3}, // screen cone; rocks that hide it from you; that hide you from it
 volume:.5
}
const {runner:R,mirror:M,player:P,body:B}=TUNE
const clamp=(x,a=0,b=1)=>max(a,min(x,b))
const ease=(k,dt)=>1-exp(-k*dt)
const wrap=a=>atan2(sin(a),cos(a))

// ---------------------------------------------------------------- LOOKS
// Contract for restyling: return a Group standing on y=0 and facing +z.
// Optional userData: legs and arms are pairs of pivots swung about x; lamp is shown when lit.
function limb(T,parent,mat,x,y,len,a,b){
 const m=new T.Mesh(new T.CylinderGeometry(a,b,len,7).translate(0,-len/2,0),mat)
 m.position.set(x,y,0);parent.add(m);return m
}
function buildRunner(T){
 const g=new T.Group(),torso=new T.Group(),dark=new T.MeshLambertMaterial({color:0x0c0e0f})
 torso.position.y=1.02;torso.rotation.x=.2;g.add(torso)
 const chest=new T.Mesh(new T.CylinderGeometry(.21,.13,.74,9).translate(0,.37,0),dark)
 chest.scale.z=.62;torso.add(chest)
 const head=new T.Mesh(new T.SphereGeometry(.115,10,8),dark)
 head.scale.set(.85,1.35,1);head.position.set(.03,.93,.07);head.rotation.z=.3;torso.add(head)
 g.userData.arms=[limb(T,torso,dark,-.24,.7,.98,.045,.025),limb(T,torso,dark,.24,.7,.98,.045,.025)]
 g.userData.legs=[limb(T,g,dark,-.1,1.04,1.04,.075,.04),limb(T,g,dark,.1,1.04,1.04,.075,.04)]
 return g
}
function buildMirror(T){ // 1.72 m tall, eyes near the player's 1.61
 const g=new T.Group(),coat=new T.MeshLambertMaterial({color:0x1d2322}),skin=new T.MeshLambertMaterial({color:0x4c4a45})
 const chest=new T.Mesh(new T.CylinderGeometry(.17,.29,.85,10).translate(0,1.05,0),coat)
 chest.scale.z=.7;g.add(chest)
 const hood=new T.Mesh(new T.SphereGeometry(.14,12,9),coat);hood.position.y=1.58;g.add(hood)
 const face=new T.Mesh(new T.SphereGeometry(.1,10,8),skin);face.position.set(0,1.57,.055);g.add(face)
 g.userData.arms=[limb(T,g,coat,-.23,1.42,.66,.055,.04),limb(T,g,coat,.23,1.42,.66,.055,.04)]
 g.userData.legs=[limb(T,g,coat,-.1,.72,.72,.075,.055),limb(T,g,coat,.1,.72,.72,.075,.055)]
 const lamp=new T.Mesh(new T.SphereGeometry(.07,10,8),new T.MeshBasicMaterial({color:0xfff0cc}))
 lamp.position.set(0,1.27,.17);lamp.visible=false;g.add(lamp);g.userData.lamp=lamp
 return g
}

// ---------------------------------------------------------------- SOUND
// Permanent nodes; playing something only moves gains.
function createSound(){
 let au=null
 function wake(){
  if(au){if(au.c.state==='suspended')au.c.resume();return}
  const AC=globalThis.AudioContext||globalThis.webkitAudioContext
  if(!AC)return
  const c=new AC(),master=c.createGain();master.gain.value=0;master.connect(c.destination)
  const buf=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=buf.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=random()*2-1
  const noise=c.createBufferSource();noise.buffer=buf;noise.loop=true;noise.start()
  const out=(src,o)=>{const g=c.createGain(),p=c.createStereoPanner();g.gain.value=0
   src.connect(g).connect(p).connect(master);return {g:g.gain,p:p.pan,f:o.frequency,at:-1}}
  const hiss=(f,q)=>{const n=c.createBiquadFilter();n.type='bandpass';n.frequency.value=f;n.Q.value=q;noise.connect(n);return out(n,n)}
  const osc=(type,f)=>{const o=c.createOscillator();o.type=type;o.frequency.value=f;o.start();return out(o,o)}
  au={c,master:master.gain,at:-1,on:false,
   slap:hiss(620,.8),air:hiss(900,1.6),thud:osc('sine',62),low:osc('sine',49),fall:osc('sine',150),
   mine:osc('triangle',M.tone),theirs:osc('triangle',M.tone)}
 }
 globalThis.addEventListener?.('keydown',wake);globalThis.addEventListener?.('pointerdown',wake)
 return {
  // One struck note: fast attack, exponential decay. f is optional.
  hit(n,vol,pan,decay,f){
   if(!au)return
   const t=au.c.currentTime,o=au[n]
   if(f)o.f.setValueAtTime(f,t)
   o.p.setTargetAtTime(pan,t,.01);o.g.cancelScheduledValues(t)
   o.g.setTargetAtTime(vol,t,.006);o.g.setTargetAtTime(0,t+.035,decay)
  },
  // A held sound, refreshed at most ten times a second.
  hold(n,vol,pan){
   if(!au)return
   const t=au.c.currentTime,o=au[n]
   if(t<o.at+.1)return
   o.at=t;o.g.setTargetAtTime(vol,t,.09);o.p.setTargetAtTime(pan,t,.05)
  },
  // Falls silent by itself if frames stop arriving, as they do when paused.
  master(on){
   if(!au)return
   const t=au.c.currentTime
   if(on===au.on&&t<au.at+.1)return
   au.on=on;au.at=t;au.master.cancelScheduledValues(t)
   au.master.setTargetAtTime(on?TUNE.volume:0,t,.04);au.master.setTargetAtTime(0,t+.4,.06)
  }
 }
}

export function create(ctx){
 if(ctx.burnMode)return {update(){}} // the Burn has its own visitor
 const {T,scene,ground,zone,player,torch,blockers}=ctx
 const sound=createSound()
 let take=null,t0=0,t=0,armed=false,done=false // t: seconds into this take
 let sy=0,cy=1,vx=0,vz=0,v=0,px=0,pz=0,still=0,lull=0,k=1
 let hunting=null,quietFrom=-1e9               // which hunter is on, and when the last hunt ended

 // Shift tells a run on long ground from a walk on ordinary ground.
 let shift=false
 const isShift=e=>e.code==='ShiftLeft'||e.code==='ShiftRight'
 globalThis.addEventListener?.('keydown',e=>{if(isShift(e))shift=true})
 globalThis.addEventListener?.('keyup',e=>{if(isShift(e))shift=false})
 globalThis.addEventListener?.('blur',()=>{shift=false})

 // ---- shared senses
 const dist=h=>hypot(h.x-player.x,h.z-player.z)
 const pan=h=>clamp(((h.x-player.x)*cy-(h.z-player.z)*sy)/(dist(h)+1),-1,1)
 const facing=h=>(-(h.x-player.x)*sy-(h.z-player.z)*cy)/(dist(h)+1e-3) // 1 = dead centre
 function blocked(x,z,pad){
  for(let i=0;i<blockers.length;i++){const b=blockers[i],dx=x-b[0],dz=z-b[1],r=b[2]+pad;if(dx*dx+dz*dz<r*r)return true}
  return false
 }
 // Does anything of at least radius `big` stand between h and the player?
 function hidden(h,big){
  const dx=h.x-player.x,dz=h.z-player.z,l2=dx*dx+dz*dz||1
  for(let i=0;i<blockers.length;i++){
   const b=blockers[i];if(b[2]<big)continue
   const q=clamp(((b[0]-player.x)*dx+(b[1]-player.z)*dz)/l2)
   const ex=player.x+dx*q-b[0],ez=player.z+dz*q-b[1]
   if(ex*ex+ez*ez<b[2]*b[2])return true
  }
  return false
 }
 const seen=h=>facing(h)>TUNE.sight.fov&&!hidden(h,TUNE.sight.solid)
 function sheltered(){
  const a=ctx.shared?.hides
  if(a)for(let i=0;i<a.length;i++)if(hypot(a[i].x-player.x,a[i].z-player.z)<a[i].r)return true
  return false
 }
 const threat=x=>{const c=ctx.shared;if(c)c.threat=max(c.threat||0,clamp(x))}
 const mayHunt=()=>!hunting&&t-quietFrom>=TUNE.rest&&!((ctx.shared?.threat||0)>TUNE.othersBusy)
 const begin=who=>{hunting=who}
 const end=()=>{hunting=null;quietFrom=t}
 function kill(clue){if(!armed||done)return;done=true;ctx.kill(clue)}

 // ---- shared body
 function body(group){
  scene.add(group);group.visible=false
  const mats=new Set()
  group.traverse(o=>{if(o.material)for(const m of [].concat(o.material)){m.transparent=true;mats.add(m)}})
  return {group,mats:[...mats],x:0,z:0,a:0,face:0,phase:0,moved:0,detour:0,side:1,alpha:0}
 }
 const open=(x,z)=>ground(x,z)>=B.shore&&!blocked(x,z,B.radius)
 // Crude on purpose: it only learns about a rock by hitting it, then veers off
 // to one side for a moment. That clumsiness is the player's escape.
 function go(h,want,speed,turn,dt){
  h.detour-=dt
  if(h.detour>0)want+=h.side*B.swerve
  h.a+=clamp(wrap(want-h.a),-turn*dt,turn*dt)
  const n=speed*dt>.3?3:1,step=speed*dt/n,ox=h.x,oz=h.z
  for(let i=0;i<n;i++){
   const nx=h.x+sin(h.a)*step,nz=h.z+cos(h.a)*step
   if(open(nx,h.z))h.x=nx
   if(open(h.x,nz))h.z=nz
  }
  h.moved=hypot(h.x-ox,h.z-oz);h.phase+=h.moved*2.65
  if(h.moved<speed*dt*.45){ // stopped by something: pick a side, or change sides
   const since=B.detour-h.detour
   if(since<.15)return             // give the last swerve a moment to work
   const aim=h.detour>0?want-h.side*B.swerve:want
   if(h.detour>0)h.side=-h.side    // this side is shut too
   else if(since>B.recall)h.side=random()<.5?-1:1 // a new rock; otherwise keep going round the same way
   h.detour=B.detour;h.a=aim+h.side*B.swerve
  }
 }
 const toPlayer=h=>atan2(player.x-h.x,player.z-h.z)
 function draw(h,dt,stride,alpha){
  const g=h.group,u=g.userData,q=ease(12,dt),swing=stride*sin(h.phase)
  g.visible=alpha>.01
  g.position.set(h.x,max(0,ground(h.x,h.z)),h.z);g.rotation.y=h.face
  for(let i=0;i<2;i++){
   const w=i?swing:-swing
   if(u.legs)u.legs[i].rotation.x+=(w-u.legs[i].rotation.x)*q
   if(u.arms)u.arms[i].rotation.x+=(-w*.6-u.arms[i].rotation.x)*q
  }
  for(let i=0;i<h.mats.length;i++)h.mats[i].opacity=alpha
 }

 // ================================================== 1. THE RUNNER
 const run=Object.assign(body(buildRunner(T)),{mode:'gone',timer:0,age:0,hunt:0,look:0,spent:0,lost:0,beat:0,rest:0,last:0,gap:0,lx:0,lz:0,foot:0,road:0,count:0})
 function runnerReset(){run.mode='gone';run.timer=R.first+random()*R.firstSpread;run.count=0;run.group.visible=false;sound.hold('air',0,0)}
 function runnerGone(){run.mode='gone';run.timer=t+R.cool+random()*R.coolSpread;run.group.visible=false;sound.hold('air',0,0);end()}
 // Far off, in front of the player if possible. It avoids starting in the fen
 // unless the player is there, since fen ground would hold it back from the off.
 function runnerPlace(){
  for(let i=0;i<24;i++){
   const wide=i<16?R.view:PI,a=atan2(-sy,-cy)+(random()*2-1)*wide,r=R.near+random()*(R.far-R.near)
   const x=player.x+sin(a)*r,z=player.z+cos(a)*r
   if(!open(x,z)||(i<20&&zone(x,z)===2&&zone(player.x,player.z)!==2))continue
   run.x=x;run.z=z;run.mode='stand';run.last=r;run.lx=player.x;run.lz=player.z;run.count++
   run.age=run.hunt=run.look=run.spent=run.lost=run.beat=run.rest=run.foot=run.road=run.detour=run.alpha=0
   run.face=run.a=toPlayer(run)
   sound.hit('low',.5,pan(run),1.1)
   return true
  }
  return false
 }
 // Tower ground erases whatever stands still, so waiting there means walking a ring.
 function wait(dt){if(zone(run.x,run.z)===1)go(run,run.a+run.side,R.pace,R.paceTurn,dt)}
 function runnerUpdate(s){
  const dt=s.dt
  if(run.mode==='gone'){
   if(t<run.timer||mir.mode!=='gone'||!mayHunt()||!runnerPlace())return
   begin(run)
  }
  const d=dist(run),side=pan(run)
  run.age+=dt;run.moved=0
  if(run.mode==='stand'){
   // Rule 1: it lets itself be noticed before it runs.
   run.alpha=min(1,run.age/R.resolve)
   if(run.alpha>.5&&seen(run))run.look+=dt
   run.face=toPlayer(run);wait(dt);threat(.12)
   if((run.age>R.stand&&run.look>R.noticed)||run.age>R.standMax){run.mode='run';run.last=dist(run);run.gap=-R.speed;sound.hit('low',.7,side,.7)}
  }else if(run.mode==='run'){
   run.hunt+=dt
   // Rule 2: in a hiding place and out of its sight for 3 s, you are lost to it.
   const cover=sheltered()&&hidden(run,TUNE.sight.cover)
   run.lost=max(0,run.lost+(cover?dt:-dt))
   if(!cover){run.lx=player.x;run.lz=player.z}
   const here=zone(run.x,run.z),there=zone(player.x,player.z),moving=s.speed>P.moving
   const want=atan2(run.lx-run.x,run.lz-run.z),far=hypot(run.lx-run.x,run.lz-run.z)
   const slow=d<TUNE.stretch.near?k:1
   if(here===1){
    // Rule 3: tower. It never stops. It curves in, turns wide and overshoots.
    if((there===2&&!moving)||(cover&&far<R.search))wait(dt)
    else go(run,want+(far>R.spiralFrom?R.spiral*run.side:0),R.speed*slow,R.towerTurn,dt)
   }else if(here===2||there===2){
    // Rule 4: fen. It lurches only while you move, and rests between lurches.
    if(run.beat<=0)run.rest-=dt
    if(moving&&run.beat<=0&&run.rest<=0){run.beat=R.lurchFor;run.rest=R.lurchRest}
    if(!moving)run.beat=0
    else if(run.beat>0){run.beat-=dt;go(run,want,R.lurch*slow,R.turn,dt)}
   }else if(far>.4)go(run,want,R.speed*slow,R.turn,dt) // Rule 5: strand. It runs.
   run.face=run.moved?run.a:want
   // Rule 6: it tires when close, or when it is not gaining.
   const now=dist(run)
   run.gap+=((now-run.last)/dt-run.gap)*ease(.7,dt);run.last=now // slow enough to see past a lurch or a rock
   if(d<R.tireNear||run.gap>-R.gaining)run.spent+=dt
   threat(.25+.75*(1-d/R.near))
   if(run.lost>=R.lose||run.spent>=R.tire||run.hunt>=R.huntMax){run.mode='tired';run.age=0}
   else if(now<TUNE.touch&&!cover&&run.hunt>=TUNE.warn)kill('It was faster than my walking.')
  }else if(run.mode==='tired'){
   // Rule 7: spent, it stands and looks. Harmless from here on.
   run.face=toPlayer(run);wait(dt)
   if(run.age>=R.slump){run.mode='fade';run.age=0}
  }else{
   run.alpha=max(0,1-run.age/R.fade);run.face=toPlayer(run)
   if(zone(run.x,run.z)!==2)go(run,run.face+PI,R.back,R.turn,dt)
   if(!run.alpha)return runnerGone()
  }
  // Two quick steps and a gap, timed by the ground it covers. Never your rhythm.
  run.road+=run.moved
  const loud=clamp(1-d/R.hear)**2*run.alpha
  if(run.road>=R.gait[run.foot]){
   run.road-=R.gait[run.foot];run.foot=(run.foot+1)%R.gait.length
   const heavy=run.foot?.7:1
   sound.hit('slap',.75*loud*heavy,side,.035);sound.hit('thud',.95*loud*heavy,side,.07,58+8*run.foot)
  }
  sound.hold('air',(run.mode==='run'?clamp(1.15-d/R.breath):0)*.5*max(0,sin(t*8.5)),side)
  draw(run,dt,run.moved?.95:0,run.alpha)
 }

 // ================================================== 2. THE MIRROR
 const mir=Object.assign(M.enabled?body(buildMirror(T)):{},{mode:'gone',line:null,timer:0,age:0,watched:0,ignored:0,strain:0,off:0,undone:false,mine:0,theirs:0,nx:0,nz:0})
 // A short memory of the player, for being late.
 const N=256,mt=new Float64Array(N),mx=new Float32Array(N),mz=new Float32Array(N),ma=new Float32Array(N),ml=new Uint8Array(N)
 let head=0,filled=0
 const at={x:0,z:0,yaw:0,lit:false}
 function remember(yaw){
  head=(head+1)%N;filled=min(N,filled+1)
  mt[head]=t;mx[head]=player.x;mz[head]=player.z;ma[head]=yaw;ml[head]=torch.visible?1:0
 }
 // Where the player was `late` seconds ago; negative means where they are about to be.
 function recall(late){
  let i=head
  for(let n=1;n<filled&&t-mt[i]<late;n++)i=(i+N-1)%N
  at.x=mx[i];at.z=mz[i];at.yaw=ma[i];at.lit=!!ml[i]
  if(late<0){
   // Moving: ahead of you by your own velocity. Still: already leaning into
   // the step you are most likely to take next, which is forward.
   const lean=M.lean*lull*late/-M.lead
   at.x-=vx*late-sy*lean;at.z-=vz*late-cy*lean
  }
 }
 function useLine(l){mir.line=l;mir.nx=sin(l[2]);mir.nz=cos(l[2])}
 // Put mir where `at` reflects to, facing the reflected way.
 function reflect(){
  const l=mir.line,q=2*((at.x-l[0])*mir.nx+(at.z-l[1])*mir.nz)
  mir.x=at.x-q*mir.nx;mir.z=at.z-q*mir.nz
  const fx=-sin(at.yaw),fz=-cos(at.yaw),f=2*(fx*mir.nx+fz*mir.nz)
  mir.face=atan2(fx-f*mir.nx,fz-f*mir.nz)
 }
 // Rule 1: exact, then late, then early. Only being watched moves this along.
 function lateness(w){
  if(w<M.exact)return 0
  w-=M.exact;if(w<M.late)return M.lag*w/M.late
  return M.lag-(M.lag+M.lead)*clamp((w-M.late)/M.swap)
 }
 function mirrorReset(){
  mir.mode='gone';mir.line=null;mir.undone=false;mir.group.visible=false;mir.group.scale.set(1,1,1);head=filled=0
  // The two take turns at being the first thing a take shows you.
  mir.timer=take%2===0?M.first:Infinity
 }
 function mirrorGone(cool){mir.mode='gone';mir.group.visible=false;mir.timer=t+cool;if(hunting===mir)end()}
 const impossible=()=>ground(mir.x,mir.z)<.04||blocked(mir.x,mir.z,0)
 function mirrorAppear(yaw){
  const kept=mir.line
  at.x=player.x;at.z=player.z;at.yaw=yaw
  for(let i=0;i<M.lines.length;i++){
   const l=kept||M.lines[i],dx=player.x-l[0],dz=player.z-l[1];useLine(l)
   const off=abs(dx*mir.nx+dz*mir.nz),along=abs(dx*mir.nz-dz*mir.nx)
   if(off>=M.near&&off<=M.far&&along<M.along){
    reflect()
    if(dist(mir)>=M.appearMin&&open(mir.x,mir.z)){
     mir.mode='copy';mir.age=mir.watched=mir.ignored=mir.strain=mir.mine=mir.theirs=mir.alpha=mir.detour=0
     return true
    }
   }
   if(kept)break
  }
  mir.line=kept;return false
 }
 function mirrorUpdate(s){
  const dt=s.dt
  if(mir.mode==='gone'){
   if(mir.timer===Infinity&&run.count&&run.mode==='gone')mir.timer=t+M.after
   if(mir.undone||t<mir.timer||hunting||!mirrorAppear(s.yaw))return
  }
  mir.age+=dt
  const ox=mir.x,oz=mir.z,side=pan(mir)
  let stride=0,ghost=1
  if(mir.mode==='copy'){
   recall(lateness(mir.watched));reflect()
   const d=dist(mir),watching=d<M.watchRange&&seen(mir),l=mir.line
   stride=clamp(v/P.walk)*.6
   mir.alpha=min(1,mir.age/M.resolve);ghost=clamp(d-.5) // at the line you pass through each other
   if(mir.alpha===1&&watching)mir.watched+=dt
   mir.ignored=watching?0:mir.ignored+dt
   if(mir.group.userData.lamp)mir.group.userData.lamp.visible=at.lit
   // Rule 2: held in a rock or the sea it has nowhere to stand, and is undone.
   mir.strain=max(0,mir.strain+(impossible()?dt:-dt))
   if(mir.strain>0)mir.face+=.06*sin(mir.age*21)
   if(mir.strain>=M.strain){
    mir.mode='fall';mir.age=0;mir.undone=true;sound.hit('fall',.5,side,.5)
    ctx.record('The reflection had nowhere to stand.')
   }else if(mir.ignored>M.ignored||abs((player.x-l[0])*mir.nx+(player.z-l[1])*mir.nz)>M.gone){
    mir.mode='fade';mir.age=0
   }else if(mir.watched>=M.exact+M.late+M.swap+M.early&&t>=TUNE.grace&&d>=M.breakMin&&mayHunt()&&open(mir.x,mir.z)){
    // Rule 3: it takes one step you did not take. The line no longer holds it.
    mir.mode='step';mir.age=0;mir.a=mir.face=toPlayer(mir);begin(mir)
    sound.hit('theirs',.6,side,.35,M.tone*.5);sound.hit('thud',.8,side,.12,70)
   }
  }else if(mir.mode==='step'){
   if(mir.age<M.stepFor){go(mir,toPlayer(mir),M.step/M.stepFor,6,dt);stride=.6}
   threat(.3)
   if(mir.age>=M.stepFor+M.hold){mir.mode='walk';mir.age=mir.off=0}
  }else if(mir.mode==='walk'){
   // Rule 4: it walks at you, never runs, and stops while you look straight at it.
   const d=dist(mir)
   if(facing(mir)<=M.gaze||hidden(mir,TUNE.sight.solid)){
    go(mir,toPlayer(mir),M.speed*(d<TUNE.stretch.near?k:1),5,dt);mir.face=mir.a;stride=.6
   }
   threat(.2+.8*(1-d/25))
   mir.off=d>M.escape?mir.off+dt:0
   if(mir.off>M.escapeFor||mir.age>M.huntMax){mir.mode='fade';mir.age=0}
   else if(dist(mir)<TUNE.touch)kill('It took a step I did not take.')
  }else if(mir.mode==='fall'){
   const q=clamp(mir.age/M.collapse)
   mir.group.scale.set(1+.5*q,1-.93*q*q,1+.5*q);ghost=clamp((1-q)/.4)
   if(q===1)return mirrorGone(Infinity)
  }else{
   mir.alpha=max(0,mir.alpha-dt/M.resolve)
   if(!mir.alpha)return mirrorGone(hunting===mir?M.huntCool:M.cool)
  }
  // Your footstep, and the same footstep slightly out of tune: together at
  // first, then late, then early, as the copy drifts.
  const loud=clamp(1-dist(mir)/M.hear)*mir.alpha,made=hypot(mir.x-ox,mir.z-oz),walked=made<1?made:0
  if(mir.mode==='copy')mir.phase+=walked*2.65
  mir.mine+=v*dt;mir.theirs+=walked
  if(mir.mine>=P.step){mir.mine%=P.step;if(mir.mode==='copy')sound.hit('mine',.07,0,.06,M.tone)}
  if(mir.theirs>=P.step){
   mir.theirs%=P.step
   const tune=M.detune-2*M.drift*clamp((mir.watched-M.exact)/12)
   sound.hit('theirs',(mir.mode==='walk'?.3:.14)*loud,side,.08,M.tone*tune)
  }
  draw(mir,dt,stride,mir.alpha*ghost)
 }

 return {
  hunters:{run,mir}, // for tests and debugging
  update(s){
   if(s.take!==take){
    take=s.take;t0=s.elapsed;t=0;done=false;hunting=null;quietFrom=-1e9
    px=player.x;pz=player.z;vx=vz=v=still=lull=0;k=1
    runnerReset();if(M.enabled)mirrorReset()
   }
   const live=!(s.dead>0||s.top||s.won)
   sound.master(live&&!s.muted)
   t=s.elapsed-t0
   if(!live){
    if(s.top||s.won){if(run.mode!=='gone')runnerGone();if(mir.mode!=='gone')mirrorGone(M.cool)}
    px=player.x;pz=player.z;vx=vz=v=0;return
   }
   if(done||!(s.dt>0))return
   armed=t>=TUNE.grace&&!(s.elapsed<ctx.shared?.safeUntil)
   sy=sin(s.yaw);cy=cos(s.yaw)
   const dx=(player.x-px)/s.dt,dz=(player.z-pz)/s.dt,q=ease(14,s.dt)
   px=player.x;pz=player.z
   if(hypot(dx,dz)<12){vx+=(dx-vx)*q;vz+=(dz-vz)*q}
   v=hypot(vx,vz);still=v<.3?still+s.dt:0
   lull+=((still>M.leanAfter?1:0)-lull)*ease(5,s.dt)
   // Where space.js has made your ground long, a close hunter's ground is long too.
   k+=((s.speed>P.moving?clamp(s.speed/(shift?P.run:P.walk),TUNE.stretch.min,1):1)-k)*ease(6,s.dt)
   remember(s.yaw)
   runnerUpdate(s);if(M.enabled)mirrorUpdate(s)
  }
 }
}
