// Two hunters. One chases. One almost never does.
//   THE RUNNER  stands far off, then runs. Faster than a walk, slower than a run.
//               It obeys the ground it is on: it cannot stop in the tower, and
//               in the fen it only lurches while you move.
//   THE MIRROR  a far, dark, featureless figure that now and then glides along the
//               horizon, keeping pace with you. It never steps and never comes
//               near. Look away and it was never there. (TUNE.mirror.sprint, off,
//               lets about one in six stop copying you and come.)
// Looks live in buildRunner and buildMirror only; everything else is behaviour.
const {sin,cos,hypot,atan2,PI,max,min,abs,exp,random}=Math

// Every number. Metres, seconds, metres per second, radians.
export const TUNE={
 grace:45,            // nothing kills this early in a take
 warn:3,              // least time a pursuit must have lasted before it may kill
 touch:1.1,           // contact distance
 edge:72,             // farthest from the centre either may stand: beyond are only sea stacks
 player:{run:4.85,moving:1}, // used only if ctx.speeds is missing; moving is the survival law's threshold
 body:{radius:.3,shore:.3,detour:.55,recall:2.5,swerve:1.25}, // steering, and the lowest ground it treads
 stretch:{near:15,min:.27},                        // long ground is long for hunters too
 // Speeds marked x are shares of the player's running speed, ctx.speeds.run.
 runner:{
  first:60,firstSpread:15,near:40,far:56,view:.85,resolve:2, // appearing
  stand:4,noticed:2.5,standMax:9,                            // standing, seen or not
  speed:.8,turn:6,                                           // x, strand: a walk is .39, a run is 1
  towerTurn:1.7,spiral:.5,spiralFrom:7,pace:1.6,paceTurn:.9, // tower: wide turns, never still
  pinned:.6,loopFor:1.2,loopTurn:2.4,
  lurch:1.3,lurchFor:.5,lurchRest:.4,                        // x, fen: averages .72
  tire:14,tireNear:15,gaining:.5,huntMax:45,                 // giving up
  lose:3,search:1.2,                                         // hiding
  slump:2.5,fade:3,back:.37,cool:40,coolSpread:30,
  bellAt:2,bellNotice:8,bellMax:25,listen:1.5,               // called by a bell: how near it goes, and what distracts it
  gait:[.7,.7,1.45],hear:48,breath:6},                        // two quick steps and a gap
 mirror:{
  enabled:true,
  first:120,firstSpread:60,every:90,everySpread:150,         // seconds between glimpses
  sprint:false,                                              // the rare attack; everything from chance to backMax belongs to it
  light:true,                                                // a pinprick when your torch is on
  glide:2.2,slack:3,settleY:4,cliff:1,                      // how loosely it follows you, and the ground; too steep and it is gone
  near:55,far:80,viewFrom:.12,viewTo:.6,low:.6,              // where it may stand; the highest spot found wins
  min:8,max:20,fade:.3,away:1.5,cone:.68,        // how a glimpse ends
  chance:1/6,notBefore:3,settle:3,                           // when it may stop copying; counted per session
  tell:2,tellMax:10,speed:1.5,turn:5,soonest:6,sprintMax:20,// the tell, then the sprint (speed x); soonest: tell to contact
  hear:15,stride:1.55,                                       // silent until this close
  hide:2,rock:.55,behind:6,                                  // unseen this long and it is gone; cover is a rock this big, this near you
  still:.3,face:.8,stop:3,hold:3,holdFrom:15,                // standing it down
  back:.35,backMax:14},
 sight:{fov:.72,solid:1.2,cover:.3,samples:10}, // screen cone; rocks that hide it from you; that hide you from it; hill checks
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
function buildMirror(T){ // 1.72 m; one flat dark shape, read only as an outline
 const g=new T.Group(),dark=new T.MeshLambertMaterial({color:0x07090a})
 const trunk=new T.Mesh(new T.CylinderGeometry(.19,.25,.86,10).translate(0,1.03,0),dark)
 trunk.scale.z=.62;g.add(trunk)
 const head=new T.Mesh(new T.SphereGeometry(.125,12,9),dark);head.scale.y=1.2;head.position.y=1.57;g.add(head)
 g.userData.arms=[limb(T,g,dark,-.24,1.42,.7,.05,.035),limb(T,g,dark,.24,1.42,.7,.05,.035)]
 g.userData.legs=[limb(T,g,dark,-.095,.72,.72,.085,.055),limb(T,g,dark,.095,.72,.72,.085,.055)]
 const lamp=new T.Mesh(new T.SphereGeometry(.09,10,8),new T.MeshBasicMaterial({color:0xfff0cc,fog:false}))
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
   slap:hiss(620,.8),air:hiss(900,1.6),thud:osc('sine',62),low:osc('sine',49)}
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
 const sound=createSound(),top=ctx.speeds?.run??P.run
 const chase=R.speed*top,lurch=R.lurch*top,retreat=R.back*top,sprint=M.speed*top,stepBack=M.back*top
 let take=null,t0=0,t=0,armed=false,done=false // t: seconds into this take
 let sy=0,cy=1,now=0,px=0,pz=0,mx=0,mz=0,k=1  // mx,mz: the player's movement this frame

 // ---- shared senses
 const dist=h=>hypot(h.x-player.x,h.z-player.z)
 const pan=h=>clamp(((h.x-player.x)*cy-(h.z-player.z)*sy)/(dist(h)+1),-1,1)
 const facing=h=>(-(h.x-player.x)*sy-(h.z-player.z)*cy)/(dist(h)+1e-3) // 1 = dead centre
 function blocked(x,z,pad){
  for(let i=0;i<blockers.length;i++){const b=blockers[i],dx=x-b[0],dz=z-b[1],r=b[2]+pad;if(dx*dx+dz*dz<r*r)return true}
  return false
 }
 // Does anything of at least radius `big` stand between h and the player?
 // With `reach`, only within that distance of the player: cover you are behind.
 function hidden(h,big,reach=1e9){
  const dx=h.x-player.x,dz=h.z-player.z,l2=dx*dx+dz*dz||1
  for(let i=0;i<blockers.length;i++){
   const b=blockers[i];if(b[2]<big)continue
   const q=clamp(((b[0]-player.x)*dx+(b[1]-player.z)*dz)/l2)
   if(q*q*l2>reach*reach)continue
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
 // One hunter on the island at a time, and quiet after each: horror/index.js keeps the stage.
 const claim=name=>ctx.shared?.claim?ctx.shared.claim(name,now):true
 const release=name=>ctx.shared?.release?.(name,now)
 // Can the player see a standing figure at (x,z) over the hills?
 function clearView(x,z){
  const n=TUNE.sight.samples,a=ground(player.x,player.z)+1.61,b=ground(x,z)+1.2
  for(let i=1;i<n;i++){const q=i/n;if(ground(player.x+(x-player.x)*q,player.z+(z-player.z)*q)>a+(b-a)*q)return false}
  return true
 }
 function kill(clue,name){if(!armed||done)return;done=true;release(name);ctx.kill(clue)}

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
 const run=Object.assign(body(buildRunner(T)),{mode:'gone',timer:0,age:0,hunt:0,look:0,spent:0,lost:0,beat:0,rest:0,last:0,gap:0,lx:0,lz:0,foot:0,road:0,pinned:0,loop:0,called:false,bx:0,bz:0,listen:0})
 function runnerReset(){run.mode='gone';run.timer=R.first+random()*R.firstSpread;run.group.visible=false;sound.hold('air',0,0)}
 function runnerGone(){run.mode='gone';run.timer=t+R.cool+random()*R.coolSpread;run.group.visible=false;sound.hold('air',0,0);release('runner')}
 // Far off, in front of the player if possible. It avoids starting in the fen
 // unless the player is there, since fen ground would hold it back from the off.
 function runnerPlace(){
  for(let i=0;i<24;i++){
   const wide=i<16?R.view:PI,a=atan2(-sy,-cy)+(random()*2-1)*wide,r=R.near+random()*(R.far-R.near)
   const x=player.x+sin(a)*r,z=player.z+cos(a)*r
   if(hypot(x,z)>TUNE.edge||!open(x,z)||(i<20&&zone(x,z)===2&&zone(player.x,player.z)!==2))continue
   run.x=x;run.z=z;run.mode='stand';run.last=r;run.lx=player.x;run.lz=player.z;run.called=false
   run.age=run.hunt=run.look=run.spent=run.lost=run.beat=run.rest=run.pinned=run.loop=run.foot=run.road=run.listen=run.detour=run.alpha=0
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
   // A ringing bell calls it early, though never before its first minute.
   const bell=ctx.shared?.bell,rung=!!bell&&now<bell.until&&t>=R.first
   if(!rung&&t<run.timer)return
   if(mir.mode!=='gone'){if(rung&&mir.mode==='copy')vanish();return}
   if(!claim('runner')||!runnerPlace())return
   if(rung){run.called=true;run.bx=bell.x;run.bz=bell.z}
  }else claim('runner')
  const d=dist(run),side=pan(run)
  run.age+=dt;run.moved=0
  if(run.mode==='stand'){
   // Rule 1: it lets itself be noticed before it runs.
   run.alpha=min(1,run.age/R.resolve)
   if(run.alpha>.5&&seen(run))run.look+=dt
   run.face=toPlayer(run);wait(dt);threat(.12)
   if((run.age>R.stand&&run.look>R.noticed)||run.age>R.standMax){run.mode='run';run.last=dist(run);run.gap=-chase;sound.hit('low',.7,side,.7)}
  }else if(run.mode==='run'){
   run.hunt+=dt
   // Rule 2: in a hiding place and out of its sight for 3 s, you are lost to it.
   const cover=sheltered()&&hidden(run,TUNE.sight.cover)
   if(!cover){run.lx=player.x;run.lz=player.z}
   // Called by a bell, it goes to the bell first, unless you are close and in
   // the open. There it listens for a moment, then comes for you.
   if(run.called){
    const there=hypot(run.bx-run.x,run.bz-run.z)<R.bellAt
    if(there||(!cover&&d<R.bellNotice)||run.hunt>R.bellMax){
     run.called=false;run.hunt=max(TUNE.warn,run.hunt-R.bellMax);run.gap=-chase
     if(there)run.listen=R.listen
     if(cover){run.lx=run.bx;run.lz=run.bz}
    }
   }
   run.listen-=dt
   run.lost=run.called?0:max(0,run.lost+(cover?dt:-dt))
   const gx=run.called?run.bx:run.lx,gz=run.called?run.bz:run.lz
   const here=zone(run.x,run.z),there=zone(player.x,player.z),moving=s.speed>P.moving
   const want=atan2(gx-run.x,gz-run.z),far=hypot(gx-run.x,gz-run.z)
   const slow=d<TUNE.stretch.near?k:1
   if(run.listen>0)wait(dt)
   else if(here===1){
    // Rule 3: tower. It never stops. It curves in, turns wide and overshoots.
    // Pinned against rock or shore, it breaks off in a loop rather than stand.
    run.loop-=dt
    if(run.loop>0)go(run,want+run.side*R.loopTurn,chase*slow,R.turn,dt)
    else if((there===2&&!moving)||(cover&&far<R.search))wait(dt)
    else go(run,want+(far>R.spiralFrom?R.spiral*run.side:0),chase*slow,R.towerTurn,dt)
   }else if(here===2||there===2){
    // Rule 4: fen. It lurches only while you move, and rests between lurches.
    if(run.beat<=0)run.rest-=dt
    if(moving&&run.beat<=0&&run.rest<=0){run.beat=R.lurchFor;run.rest=R.lurchRest}
    if(!moving)run.beat=0
    else if(run.beat>0){run.beat-=dt;go(run,want,lurch*slow,R.turn,dt)}
   }else if(far>.4)go(run,want,chase*slow,R.turn,dt) // Rule 5: strand. It runs.
   run.pinned=here===1&&run.moved<P.moving*dt?run.pinned+dt:max(0,run.pinned-dt)
   if(run.pinned>R.pinned){run.pinned=0;run.loop=R.loopFor;run.detour=0}
   run.face=run.moved?run.a:want
   // Rule 6: it tires when close, or when it is not gaining.
   const close=dist(run)
   run.gap+=((close-run.last)/dt-run.gap)*ease(.7,dt);run.last=close // slow enough to see past a lurch or a rock
   if(!run.called&&run.listen<=0&&(d<R.tireNear||run.gap>-R.gaining))run.spent+=dt
   threat(.25+.75*(1-d/R.near))
   if(run.lost>=R.lose||run.spent>=R.tire||run.hunt>=R.huntMax){run.mode='tired';run.age=0}
   else if(close<TUNE.touch&&!cover&&run.hunt>=TUNE.warn)kill('It was faster than my walking.','runner')
  }else if(run.mode==='tired'){
   // Rule 7: spent, it stands and looks. Harmless from here on.
   run.face=toPlayer(run);wait(dt)
   if(run.age>=R.slump){run.mode='fade';run.age=0}
  }else{
   run.alpha=max(0,1-run.age/R.fade);run.face=toPlayer(run)
   if(zone(run.x,run.z)!==2)go(run,run.face+PI,retreat,R.turn,dt)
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
 // nx,nz: across the line halfway between you and it, fixed when it appears.
 // tx,tz: where your exact reflection is; the figure drifts after it.
 const mir=Object.assign(M.enabled?body(buildMirror(T)):{},{mode:'gone',timer:0,age:0,life:0,away:0,tx:0,tz:0,y:0,nx:0,nz:0,
  since:0,moving:0,lost:0,held:0,lx:0,lz:0,road:0,turns:false,sightings:0})
 function mirrorReset(){mir.mode='gone';mir.timer=M.first+random()*M.firstSpread;mir.group.visible=false}
 function mirrorGone(){mir.mode='gone';mir.timer=t+M.every+random()*M.everySpread;mir.group.visible=false;release('mirror')}
 // It is simply not there any more.
 function vanish(){mir.mode='fade';mir.age=0}
 // The highest visible spot of a handful, far out in the view and off its centre.
 function mirrorPlace(){
  let best=-1
  for(let i=0;i<20;i++){
   const off=(M.viewFrom+random()*(M.viewTo-M.viewFrom))*(random()<.5?-1:1)
   const a=atan2(-sy,-cy)+off,r=M.near+M.slack+random()*(M.far-M.near-2*M.slack),x=player.x+sin(a)*r,z=player.z+cos(a)*r
   if(hypot(x,z)>TUNE.edge||ground(x,z)<max(M.low,best)||!open(x,z)||!clearView(x,z))continue
   best=ground(x,z);mir.x=x;mir.z=z
  }
  if(best<0||hidden(mir,TUNE.sight.solid))return false
  const d=dist(mir)
  mir.tx=mir.x;mir.tz=mir.z;mir.y=best;mir.nx=(mir.x-player.x)/d;mir.nz=(mir.z-player.z)/d
  mir.mode='copy';mir.age=mir.away=mir.alpha=mir.since=mir.moving=mir.lost=mir.held=mir.road=mir.detour=0
  mir.life=M.min+random()*(M.max-M.min)
  mir.face=toPlayer(mir);mir.sightings++;mir.turns=M.sprint&&mir.sightings>=M.notBefore&&random()<M.chance
  return true
 }
 // Rule 1: it keeps pace with you in reflection, sliding, and always far off:
 // walk at it and it recedes, walk away and it follows no closer.
 function glide(yaw,dt){
  const m=2*(mx*mir.nx+mz*mir.nz)
  mir.tx+=mx-m*mir.nx;mir.tz+=mz-m*mir.nz
  let dx=mir.tx-player.x,dz=mir.tz-player.z,d=hypot(dx,dz),r=clamp(d,M.near+M.slack,M.far-M.slack)/d
  mir.tx=player.x+dx*r;mir.tz=player.z+dz*r
  const q=ease(M.glide,dt)
  mir.x+=(mir.tx-mir.x)*q;mir.z+=(mir.tz-mir.z)*q
  dx=mir.x-player.x;dz=mir.z-player.z;d=hypot(dx,dz);r=clamp(d,M.near,M.far)/d
  mir.x=player.x+dx*r;mir.z=player.z+dz*r
  const fx=-sin(yaw),fz=-cos(yaw),f=2*(fx*mir.nx+fz*mir.nz)
  mir.face+=wrap(atan2(fx-f*mir.nx,fz-f*mir.nz)-mir.face)*q
 }
 function mirrorUpdate(s){
  const dt=s.dt
  if(mir.mode==='gone'){
   // A glimpse is for an empty island: nothing else hunting, nothing near.
   if(t<mir.timer||run.mode!=='gone'||ctx.shared?.onStage?.()||!mirrorPlace())return
  }
  mir.age+=dt
  const lamp=mir.group.userData.lamp,moving=s.speed>P.moving
  let stride=0
  if(mir.mode==='copy'||mir.mode==='tell'){
   const looking=facing(mir)>M.cone&&clearView(mir.x,mir.z)
   mir.away=looking?0:mir.away+dt
   mir.alpha=min(1,mir.alpha+dt/M.fade)
   if(mir.mode==='copy'){
    glide(s.yaw,dt);if(lamp)lamp.visible=M.light&&torch.visible
    // Rule 2: a glimpse. Out of time, unwatched, or out of land: gone.
    if(mir.age>mir.life||mir.away>M.away||ground(mir.x,mir.z)<.04||hypot(mir.x,mir.z)>TUNE.edge||abs(ground(mir.x,mir.z)-mir.y)>M.cliff)vanish()
    // Rule 3: rarely, it stops copying. It does so only while you are moving and watching.
    else if(mir.turns&&mir.age>M.settle&&moving&&looking&&open(mir.x,mir.z)&&claim('mirror')){
     mir.mode='tell';mir.since=0;mir.moving=0;mir.face=toPlayer(mir)
    }
   }else{
    // Rule 4: the tell. You move and it does not, for two seconds.
    claim('mirror');mir.since+=dt;if(moving)mir.moving+=dt
    if(mir.away>M.away||mir.since>M.tellMax)vanish()
    else if(mir.moving>=M.tell){mir.mode='sprint';mir.age=0;mir.a=toPlayer(mir);mir.lx=player.x;mir.lz=player.z}
   }
  }else if(mir.mode==='sprint'){
   claim('mirror');mir.since+=dt;mir.moved=0
   const d=dist(mir),cover=sheltered()||hidden(mir,M.rock,M.behind)
   if(!cover){mir.lx=player.x;mir.lz=player.z}
   // Rule 5: it still can only do what you do. Still, facing it, dark: it stops short.
   const obeys=!cover&&s.speed<M.still&&!torch.visible&&facing(mir)>M.face
   mir.held=obeys&&d<M.holdFrom?mir.held+dt:0
   if(!(obeys&&d<=M.stop)&&hypot(mir.lx-mir.x,mir.lz-mir.z)>.4){
    // Never sooner than `soonest` from the tell: it paces itself if you run to meet it.
    const left=M.soonest-mir.since,cap=left>0?max(0,d-TUNE.touch)/left:sprint
    const reach=obeys?(d-M.stop)/dt:sprint
    go(mir,atan2(mir.lx-mir.x,mir.lz-mir.z),min(sprint,cap,reach)*(d<TUNE.stretch.near?k:1),M.turn,dt)
   }
   mir.face=mir.moved?mir.a:toPlayer(mir);stride=mir.moved?1.1:0
   // Rule 6: silent until it is close, then only footfalls.
   mir.road+=mir.moved
   if(mir.road>=M.stride){
    mir.road%=M.stride
    if(d<M.hear){const n=clamp(1.15-d/M.hear),side=pan(mir);sound.hit('slap',.8*n,side,.03);sound.hit('thud',n,side,.06,74)}
   }
   if(d<M.hear)threat(1-d/M.hear*.5)
   // Rule 7: out of its sight for 2 s and it is gone.
   mir.lost=cover?mir.lost+dt:0
   if(mir.lost>=M.hide||mir.age>M.sprintMax)vanish()
   else if(mir.held>=M.hold){mir.mode='back';mir.age=mir.away=0}
   else if(!cover&&!obeys&&mir.since>=M.soonest&&dist(mir)<TUNE.touch)kill('It stopped copying you.','mirror')
  }else if(mir.mode==='back'){
   // Rule 8: stood down, it walks backwards, facing you. Harmless.
   claim('mirror');mir.face=toPlayer(mir)
   go(mir,mir.face+PI,stepBack,6,dt);stride=mir.moved?.5:0
   mir.away=facing(mir)>M.cone&&!hidden(mir,TUNE.sight.solid)&&clearView(mir.x,mir.z)?0:mir.away+dt
   if(mir.away>.5||mir.age>M.backMax)vanish()
  }else{
   mir.alpha=max(0,mir.alpha-dt/M.fade)
   if(!mir.alpha)return mirrorGone()
  }
  draw(mir,dt,stride,mir.alpha)
  // Height drifts too, so rough ground never makes it bob.
  if(mir.mode==='copy')mir.y+=(ground(mir.x,mir.z)-mir.y)*ease(M.settleY,dt)
  if(mir.mode==='copy'||mir.mode==='fade'&&!M.sprint)mir.group.position.y=mir.y
 }

 return {
  hunters:{run,mir}, // for tests and debugging
  update(s){
   now=s.elapsed
   if(s.take!==take){
    take=s.take;t0=now;done=false;k=1;px=player.x;pz=player.z
    runnerReset();if(M.enabled)mirrorReset()
   }
   t=now-t0
   const live=!(s.dead>0||s.top||s.won)
   sound.master(live&&!s.muted)
   if(!live){
    release('runner');release('mirror')
    if(s.top||s.won){if(run.mode!=='gone')runnerGone();if(mir.mode!=='gone')mirrorGone()}
    px=player.x;pz=player.z;return
   }
   if(done||!(s.dt>0))return
   armed=t>=TUNE.grace&&!(now<ctx.shared?.safeUntil)
   sy=sin(s.yaw);cy=cos(s.yaw)
   mx=player.x-px;mz=player.z-pz;px=player.x;pz=player.z
   if(hypot(mx,mz)>1.5)mx=mz=0 // moved by a respawn or a pit, not by walking
   // Where space.js has made your ground long, a close hunter's ground is long
   // too: compare the ground covered with the speed your legs were making.
   k+=((s.speed>P.moving?clamp(hypot(mx,mz)/(s.speed*s.dt),TUNE.stretch.min,1):1)-k)*ease(6,s.dt)
   runnerUpdate(s);if(M.enabled)mirrorUpdate(s)
  }
 }
}
