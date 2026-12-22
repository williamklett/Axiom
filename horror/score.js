// The score: an audio director. Mostly emptiness, sometimes somebody behind you.
//
// Four moods crossfade under the player's own footsteps and breath. On top sit
// the creep (a second set of footsteps, audio only), stingers, one shock per
// take, and a far-off radio when the player has been alone for a long time.
// Nothing here can kill, and nothing here is evidence of anything.
//
// Everything is synthesised. The graph is built once: update() only schedules
// changes on permanent nodes. The master fades by itself if update() stops.

const TUNE={
 volume:.62,                   // master, after a limiter whose ceiling is `ceiling`
 ceiling:.95,                  // so no sample can pass volume*ceiling = .59
 smooth:{up:.5,down:1.4},      // seconds for the felt threat to follow the real one
 unease:{enter:.15,leave:.1},
 stalked:{enter:.45,leave:.36},
 relief:{below:.1,after:6,drop:1.2,chord:8,length:15},
 // Share of the game's music that survives in each mood, and level of each layer.
 moods:{
  ALONE:  {music:.35,wind:1,  surf:1, pair:0, glide:0},
  UNEASE: {music:.2, wind:.8, surf:.7,pair:1, glide:0},
  STALKED:{music:0,  wind:.4, surf:.2,pair:.3,glide:1},
  RELIEF: {music:.6, wind:.7, surf:1, pair:0, glide:0}
 },
 musicFade:{down:2,up:6},      // seconds
 hearth:{near:12,far:30,music:.5}, // the lighthouse gives a little of the music back
 wind:.05,surf:.075,pair:.022,glide:.03,
 bell:{gap:[20,50],level:.045,notes:[293.66,349.23,440,466.16,587.33],afterScare:40},
 pulse:{slow:1.05,fast:.36,level:.2},
 chord:{level:.036,notes:[146.83,220,293.66,369.99,440]},
 breath:{rest:4.4,hard:1.5,still:.05,walking:.012,effort:.11},
 step:{
  perMetre:2.65,               // same phase rate as the camera bob in island.js
  level:.3,run:1.45,
  // by s.loc: thump Hz, detail Hz, detail level, detail length
  ground:[
   {thump:210,grit:1500,mix:.32,length:.11},   // strand: wet sand
   {thump:300,grit:2700,mix:.42,length:.05},   // tower: shingle and stone
   {thump:140,grit:640, mix:.75,length:.2}     // fen: mud that lets go late
  ]
 },
 creep:{
  first:[70,110],gap:[60,150],after:[120,200],rest:40, // rest: none this soon after a scare; `after` = gap once caught early
  distance:3.6,lag:.17,extra:.46,level:1.2,hush:.35, // hush: how much of the bed stays while it walks
  facing:.64,                  // cosine: within 50 degrees counts as looking at it
  early:4,patience:12,leaves:25, // seconds: looked early, walked on, stood still
  close:2.6,threat:.4
 },
 sting:{gap:25,jump:.35,within:1},
 shock:{from:120,window:[0,180],alone:40,below:.3,silence:1.5,after:10,again:.4},
 lonely:{after:90,far:38,thin:.22,over:15,radio:.1,flat:14,flattest:95}
}
const {min,max,random,sin,cos,PI,hypot,floor}=Math
const clamp=(v,a=0,b=1)=>min(b,max(a,v))
const lerp=(a,b,k)=>a+(b-a)*k
const between=([a,b])=>a+random()*(b-a)
const slew=(v,to,rate,dt)=>v+clamp(to-v,-rate*dt,rate*dt)

// ---------------------------------------------------------------- the graph

function buildSound(){
 const c=new (globalThis.AudioContext||globalThis.webkitAudioContext)()
 const gain=(v,to)=>{const g=c.createGain();g.gain.value=v;g.connect(to);return g}
 const filter=(type,hz,q,to)=>{
  const f=c.createBiquadFilter();f.type=type;f.frequency.value=hz;f.Q.value=q;f.connect(to);return f
 }
 const pan=(v,to)=>{const p=c.createStereoPanner();p.pan.value=v;p.connect(to);return p}
 const osc=(type,hz,to)=>{const o=c.createOscillator();o.type=type;o.frequency.value=hz;o.connect(to);o.start();return o}

 // buses -> compressor -> hard ceiling -> fader. The fader is last, so 0 means 0.
 const fader=gain(0,c.destination),ceiling=c.createWaveShaper(),squash=c.createDynamicsCompressor()
 ceiling.curve=Float32Array.from({length:2049},(_,i)=>{
  const x=i/1024-1,a=Math.abs(x),k=.5,top=TUNE.ceiling
  return a<k?x:Math.sign(x)*(k+(top-k)*Math.tanh((a-k)/(top-k)))
 })
 ceiling.connect(fader);squash.connect(ceiling)
 squash.threshold.value=-14;squash.knee.value=10;squash.ratio.value=5
 squash.attack.value=.004;squash.release.value=.2
 const bus={bed:gain(1,squash),steps:gain(1,squash),cue:gain(1,squash)}

 const buffer=c.createBuffer(1,c.sampleRate*5,c.sampleRate),data=buffer.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=random()*2-1
 const noise=rate=>{
  const n=c.createBufferSource();n.buffer=buffer;n.loop=true;n.playbackRate.value=rate;n.start();return n
 }
 const hiss=noise(1),low=noise(.61)

 // Held layers: each is a gain that mix() moves.
 const layer={wind:gain(0,bus.bed),surf:gain(0,bus.bed),pair:gain(0,bus.bed),glide:gain(0,bus.bed)}
 const windPan=pan(0,layer.wind),windTone=filter('bandpass',340,.8,windPan);low.connect(windTone)
 const surfSwell=gain(.5,layer.surf),surfTone=filter('lowpass',420,.3,surfSwell);hiss.connect(surfTone)
 // Two tones a minor second apart; each has a twin a fraction of a hertz off, so it breathes.
 const dull=filter('lowpass',620,.4,layer.pair)
 for(const hz of [164.81,165.13,174.61,174.4])osc('triangle',hz,dull)
 // Shepard glide: five octaves, each fading in at the bottom and out at the top.
 const glide=Array.from({length:5},()=>{const g=gain(0,layer.glide);return {g:g.gain,f:osc('sine',110,g).frequency}})

 // The radio: one narrow, slightly broken voice a long way off.
 const radio=gain(0,pan(-.45,bus.bed)),radioTone=filter('bandpass',900,1.4,radio)
 const radioA=osc('triangle',440,radioTone),radioB=osc('triangle',440,radioTone)

 // Pools of permanent voices. A busy pool gives up its oldest note, which also caps polyphony.
 function pool(to,tones,noises){
  const make=isNoise=>{
   const p=pan(0,to),g=gain(0,p),f=filter('lowpass',800,.5,g)
   const o=isNoise?null:osc('sine',110,f);if(isNoise)hiss.connect(f)
   return {o,f,g:g.gain,p:p.pan,until:0}
  }
  const T=Array.from({length:tones},()=>make(false)),N=Array.from({length:noises},()=>make(true))
  // One enveloped note. Times in seconds; hz->to and cut->cutTo glide over the note.
  function play(isNoise,{type,hz=110,to=hz,cut=1200,cutTo=cut,q=.5,at=0,attack=.008,hold=0,decay=.2,level=.2,side=0,snap=false}){
   const v=(isNoise?N:T).reduce((a,b)=>b.until<a.until?b:a),now=c.currentTime,g=v.g
   const params=[g,v.f.frequency,v.p];if(v.o)params.push(v.o.frequency)
   for(const p of params)p.cancelScheduledValues(now)
   if(v.until>now){g.setTargetAtTime(0,now,.004);at=max(at,.02)}
   const t=now+at,peak=t+attack,end=peak+hold+(snap?.02:decay*2)
   v.until=end
   g.setValueAtTime(0,t);g.linearRampToValueAtTime(level,peak)
   if(hold)g.setValueAtTime(level,peak+hold)
   if(snap)g.linearRampToValueAtTime(0,end)
   else{g.setTargetAtTime(0,peak+hold,decay/4);g.setValueAtTime(0,end)}
   v.p.setValueAtTime(clamp(side,-1,1),t)
   v.f.type=isNoise?type||'bandpass':'lowpass';v.f.Q.value=q
   v.f.frequency.setValueAtTime(cut,t);v.f.frequency.exponentialRampToValueAtTime(cutTo,peak+hold+decay)
   if(v.o){
    v.o.type=type||'sine'
    v.o.frequency.setValueAtTime(hz,t);v.o.frequency.exponentialRampToValueAtTime(to,peak+hold+decay)
   }
  }
  return {
   tone:o=>play(false,o),noise:o=>play(true,o),
   cut(){
    const t=c.currentTime
    for(const v of [...T,...N])if(v.until>t){v.g.cancelScheduledValues(t);v.g.setTargetAtTime(0,t,.02);v.g.setValueAtTime(0,t+.2);v.until=t+.2}
   }
  }
 }
 const bed=pool(bus.bed,10,3),steps=pool(bus.steps,3,6),cue=pool(bus.cue,6,6)

 let open=false,openAt=-1
 const levels={bed:1,steps:1,cue:1}
 return {
  c,bed,steps,cue,
  // Master. While open it must be renewed; otherwise it reaches 0 within half a second.
  master(on){
   const t=c.currentTime,g=fader.gain
   if(on===open&&(!on||t<openAt+.08))return
   open=on;openAt=t;g.cancelScheduledValues(t)
   if(on)g.setTargetAtTime(TUNE.volume,t,.06)
   g.setTargetAtTime(0,on?t+.25:t,.03);g.setValueAtTime(0,on?t+.48:t+.3)
  },
  // Open or close a bus. Closing is quick and ends at a true zero.
  bus(name,v,tau){
   if(levels[name]===v)return
   levels[name]=v
   const t=c.currentTime,g=bus[name].gain
   g.cancelScheduledValues(t);g.setTargetAtTime(v,t,tau)
   if(!v)g.setValueAtTime(0,t+tau*7)
  },
  mix(name,v,tau){layer[name].gain.setTargetAtTime(v,c.currentTime,tau)},
  weather(hz,side,swell){
   const t=c.currentTime
   windTone.frequency.setTargetAtTime(hz,t,.8);windPan.pan.setTargetAtTime(side,t,1)
   surfSwell.gain.setTargetAtTime(swell,t,.4)
  },
  shepard(phase){
   const t=c.currentTime
   glide.forEach((v,i)=>{
    const x=(i+phase)%5
    v.f.setTargetAtTime(58*2**x,t,.03);v.g.setTargetAtTime(sin(PI*x/5)**2,t,.05)
   })
  },
  // Always the same three notes. `cents` is how far the battery has run down.
  phrase(cents,level){
   const t=c.currentTime,g=radio.gain
   g.cancelScheduledValues(t);g.setValueAtTime(0,t)
   for(const [o,off] of [[radioA,0],[radioB,-.35]]){
    o.frequency.cancelScheduledValues(t)
    ;[440,349.23,392].forEach((hz,i)=>{
     const at=t+i*2.1,f=hz*2**((cents*(off?1.35:1)*-1+off*9)/1200)
     o.frequency.setValueAtTime(f,at);o.frequency.linearRampToValueAtTime(f*2**(-cents/4800),at+2)
    })
   }
   for(let i=0;i<3;i++){
    const at=t+i*2.1
    g.linearRampToValueAtTime(level,at+.25);g.linearRampToValueAtTime(level*.55,at+1.7);g.linearRampToValueAtTime(i<2?level*.12:0,at+(i<2?2.1:3.6))
   }
  },
  cutAll(){
   bed.cut();steps.cut();cue.cut()
   const t=c.currentTime;radio.gain.cancelScheduledValues(t);radio.gain.setTargetAtTime(0,t,.05);radio.gain.setValueAtTime(0,t+.5)
  }
 }
}

// ---------------------------------------------------------------- stingers

let sound=null,active=false,burning=false // active: update() is running and audible
let clock=0,lastSting=-1e9,lastScare=-1e9

const STINGS={
 // A creature seen: low brass, opening slowly.
 reveal({cue}){
  for(const [hz,level,side] of [[65.41,.2,-.2],[69.3,.15,.2],[98,.12,0],[138.6,.06,.3]])
   cue.tone({type:'sawtooth',hz:hz*.97,to:hz,cut:140,cutTo:900,attack:.75,hold:.5,decay:1.9,level,side})
 },
 // Within reach: a hit, and the floor going.
 close({cue}){
  cue.noise({cut:2100,cutTo:500,q:.7,attack:.002,decay:.14,level:.6})
  cue.noise({type:'lowpass',cut:420,cutTo:120,attack:.002,decay:.3,level:.6})
  cue.tone({type:'triangle',hz:190,to:70,cut:900,attack:.002,decay:.2,level:.45})
  cue.tone({hz:112,to:31,cut:400,attack:.004,hold:.1,decay:1,level:.55})
 },
 // Something removed: breath drawn in, then cut off.
 gone({cue}){
  cue.noise({cut:380,cutTo:2600,q:1.1,attack:1,decay:.05,level:.34,snap:true})
  cue.tone({hz:98,to:147,cut:500,attack:1,decay:.05,level:.1,snap:true})
  hush.bed=clock+2.6
 }
}
const hush={bed:0,steps:0,music:0}   // clock times until which each is held silent

/** Play 'reveal', 'close' or 'gone'. Returns false if refused: at most one stinger per 25 s, whoever asks. */
export function sting(kind){
 if(!active||burning||!STINGS[kind]||clock-lastSting<TUNE.sting.gap)return false
 lastSting=lastScare=clock
 STINGS[kind](sound)
 return true
}

// ---------------------------------------------------------------- the director

export function create(ctx){
 const {player,tower,ground}=ctx,shared=ctx.shared||{threat:0},menu=document.querySelector('dialog')
 burning=!!ctx.burnMode

 // ---- waking, and stopping with the menu
 const events=['keydown','pointerdown']
 const wake=()=>{
  try{sound??=buildSound();if(!menu?.open)sound.c.resume().catch(()=>{})}
  catch(e){console.warn('horror/score has no audio',e);unlisten()}
  if(sound?.c.state==='running')unlisten()
 }
 const unlisten=()=>events.forEach(n=>removeEventListener(n,wake,true))
 for(const n of events)addEventListener(n,wake,true)
 let gameVolume=null           // what the game last asked of the music
 function silence(){
  if(!active)return
  active=false;creep=null;shock=null;sound.master(false);sound.cutAll()
 }
 if(menu)new MutationObserver(()=>{
  if(menu.open){
   silence()
   if(gameVolume!==null)ctx.music.volume=gameVolume
   gameVolume=null
   setTimeout(()=>{if(menu.open)sound?.c.suspend()},180)
  }else sound?.c.resume().catch(()=>{})
 }).observe(menu,{attributes:true,attributeFilter:['open']})

 // ---- per-take state
 let take=null,mood,moodAt,felt,owed,calmFor,aloneFor,history,creep,creepIn,shock,shockAt,bellIn,thin,phrased
 let musicK=1,shocks=0
 let stride=0,wasMoving=false,airborne=false,foot=1,effort=0,breathIn=1,inhale=true
 let tickAt=0,pulseIn=0,phase=0,gust=random()*99,creeps=0,extras=0
 function reset(s){
  take=s.take;mood='ALONE';moodAt=clock;felt=0;owed=false;calmFor=aloneFor=0;history=[]
  creep=null;creepIn=between(TUNE.creep.first);shock=null;thin=0;phrased=false
  bellIn=between(TUNE.bell.gap)
  // One a take at most, and after the first it often does not come at all.
  shockAt=shocks&&random()>TUNE.shock.again?Infinity:clock+TUNE.shock.from+between(TUNE.shock.window)
  hush.bed=hush.steps=hush.music=0;wasMoving=false;musicK=1
 }

 // ---- one footfall. near: 0 far .. 1 at the shoulder; front: 0 behind .. 1 ahead
 function footfall(out,loc,level,{side=0,front=1,at=0}={}){
  const g=TUNE.step.ground[loc]||TUNE.step.ground[0],open=lerp(.42,1,front),vary=.9+.2*random()
  out.noise({type:'lowpass',cut:g.thump*vary*lerp(.8,1,front)*1.6,cutTo:g.thump*.6,q:1.2,attack:.006,decay:.13,level,side,at})
  out.tone({hz:g.thump*.5*vary,to:g.thump*.27,cut:500,attack:.006,decay:.11,level:level*.9,side,at})
  out.noise({cut:g.grit*vary*open,cutTo:g.grit*(loc===2?1.5:.6)*open,q:.8,attack:.012,decay:g.length,
   level:level*g.mix*lerp(.35,1,front),side,at:at+.02+(loc===2?.05:0)})
 }

 function walk(s,speed){
  // Off the ground (jump, pit, lift): no steps, then a landing.
  const up=player.y-ground(player.x,player.z)>.12
  const running=clamp((speed-3.9)/3.1)
  const level=TUNE.step.level*lerp(1,TUNE.step.run,running)
  if(airborne&&!up)footfall(sound.steps,s.loc,level*1.5)
  airborne=up
  if(up||speed<.4)return false
  const before=floor((stride-4.71)/(2*PI))
  stride+=min(speed,9)*s.dt*TUNE.step.perMetre                 // cap: a teleport is not a sprint
  if(floor((stride-4.71)/(2*PI))===before)return false
  foot=-foot;footfall(sound.steps,s.loc,level*(.88+.24*random()),{side:foot*.09})
  return true
 }

 // ---- the creep
 // The follower is a point on a slack rope behind the player: it stays put when
 // the player stands or turns, and is dragged along when they walk.
 function startCreep(s){
  const d=TUNE.creep.distance
  creeps++
  creep={x:player.x+sin(s.yaw)*d,z:player.z+cos(s.yaw)*d,rope:d,age:0,walked:0,stood:0,extraIn:0,closing:0,nextIn:0,breathed:false}
 }
 function endCreep(gap,quiet){
  creep=null;creepIn=between(gap)
  if(quiet){sound.cue.cut();hush.bed=max(hush.bed,clock+quiet);hush.music=max(hush.music,clock+quiet)}
 }
 function theirStep(s,o,at=0,gain=1){
  const near=1-creep.rope/TUNE.creep.distance
  footfall(sound.cue,s.loc,TUNE.step.level*TUNE.creep.level*lerp(1,1.7,near)*gain,{side:o.side,front:max(o.front,near*.5),at})
 }
 function runCreep(s,moving,stepped){
  const C=TUNE.creep,k=creep
  let dx=k.x-player.x,dz=k.z-player.z,d=hypot(dx,dz)||1
  if(d>k.rope){k.x=player.x+dx/d*k.rope;k.z=player.z+dz/d*k.rope}
  dx/=d;dz/=d
  const ahead=-sin(s.yaw)*dx-cos(s.yaw)*dz,right=cos(s.yaw)*dx-sin(s.yaw)*dz
  const o={side:right*.8,front:(1+ahead)/2}
  k.age+=s.dt
  // They looked. There is nobody, and for a moment no sound at all.
  if(ahead>C.facing)return endCreep(k.age<C.early?C.after:C.gap,2.5)
  shared.threat=max(shared.threat,min(C.threat,.12+.28*k.walked/C.patience))

  if(k.closing){
   k.closing+=s.dt
   const q=clamp(k.closing/C.close);k.rope=lerp(C.distance,.6,q)
   if((k.nextIn-=s.dt)<=0&&q<.86){k.nextIn=lerp(.44,.17,q);theirStep(s,o)}
   if(q>.68&&!k.breathed){
    k.breathed=true                                            // at the ear, on the side they are on
    const side=(right<0?-1:1)*.55
    sound.cue.noise({cut:900,cutTo:1500,q:1.3,attack:.3,decay:.35,level:.75,side})
    sound.cue.noise({type:'lowpass',cut:480,cutTo:300,attack:.25,decay:.4,level:.4,side})
   }
   if(q>=1){endCreep(C.gap,3);sting('close')}                   // endCreep cuts the pool, so it goes first
   return
  }
  if(moving){
   k.walked+=s.dt;k.stood=0;k.extraIn=0
   if(stepped)theirStep(s,o,C.lag+random()*.04)
   // Commit only if the stinger at the end will be allowed.
   if(k.walked>=C.patience&&clock+C.close-lastSting>=TUNE.sting.gap)k.closing=.001
  }else{
   if(wasMoving)k.extraIn=C.extra                              // one more than you took
   k.stood+=s.dt
   if(k.extraIn>0&&(k.extraIn-=s.dt)<=0){extras++;theirStep(s,o,0,1.4)}
   if(k.stood>C.leaves)endCreep(C.gap,0)
  }
 }

 // ---- the shock: silence, one wet sound at your back, nothing
 function runShock(s,threat){
  shock.t+=s.dt
  if(!shock.done&&threat>TUNE.shock.below){shock=null;hush.bed=hush.steps=hush.music=clock;return}
  if(!shock.done&&shock.t>=TUNE.shock.silence+.2){             // .2 = time the fade itself takes
   shock.done=true;shocks++;lastScare=lastSting=clock
   const {cue}=sound
   cue.noise({cut:1500,cutTo:260,q:.6,attack:.002,decay:.13,level:.75})
   cue.noise({type:'lowpass',cut:600,cutTo:150,attack:.002,decay:.2,level:.7})
   cue.tone({hz:150,to:52,cut:700,attack:.002,decay:.2,level:.5})
   cue.noise({cut:820,cutTo:380,q:1.2,at:.3,attack:.07,decay:.6,level:1.1,side:.12})
   hush.steps=clock+.8                                         // their own feet come back first
   hush.bed=hush.music=clock+TUNE.shock.after
   creepIn=max(creepIn,45)
  }
  if(shock.t>TUNE.shock.silence+TUNE.shock.after)shock=null
 }

 // ---- mood
 function enter(next){
  if(next===mood)return
  mood=next;moodAt=clock
  if(next==='STALKED'){owed=true;pulseIn=0}
  if(next==='RELIEF'){
   owed=false
   const R=TUNE.relief,rise=R.chord*.4
   sound.bed.cut()
   TUNE.chord.notes.forEach((hz,i)=>sound.bed.tone({type:'triangle',hz,cut:380,cutTo:1100,at:R.drop+i*.12,
    attack:rise,hold:.4,decay:R.chord*.56,level:TUNE.chord.level*(i?1:1.5),side:(i-2)*.22}))
  }
 }
 function chooseMood(dt,threat){
  const U=TUNE.unease,S=TUNE.stalked,R=TUNE.relief
  felt+=(threat-felt)*(1-Math.exp(-dt/(threat>felt?TUNE.smooth.up:TUNE.smooth.down)))
  calmFor=threat<R.below?calmFor+dt:0
  if(felt>(mood==='STALKED'?S.leave:S.enter))enter('STALKED')
  else if(owed)enter(calmFor>=R.after?'RELIEF':'UNEASE')       // still braced until truly let go
  else if(mood==='RELIEF'&&felt<U.enter){if(clock-moodAt>R.length)enter('ALONE')}
  else enter(felt>(mood==='UNEASE'?U.leave:U.enter)?'UNEASE':'ALONE')
  aloneFor=mood==='ALONE'?aloneFor+dt:0
 }
 function noticeJump(threat){
  history.push(clock,threat)
  while(history[0]<clock-TUNE.sting.within)history.splice(0,2)
  let least=1;for(let i=1;i<history.length;i+=2)least=min(least,history[i])
  if(threat-least>TUNE.sting.jump){history.length=0;sting('reveal')}
 }

 // ---- slow layers, ten times a second
 function tick(s,speed,far){
  const M=TUNE.moods[mood],since=clock-moodAt,t=clock+gust
  const dropped=mood==='RELIEF'&&since<TUNE.relief.chord*.6    // the chord stands alone first
  const tau=mood==='STALKED'?.8:dropped?.25:2.2
  const lull=lerp(1,TUNE.lonely.thin,thin)*(speed<.4?.8:1)*(creep?TUNE.creep.hush:1)
  sound.mix('wind',dropped?0:TUNE.wind*M.wind*lull*(1+.45*sin(t*.31)+.3*sin(t*.83)),tau)
  sound.mix('surf',dropped?0:TUNE.surf*M.surf*lerp(1,.4,thin)*(creep?TUNE.creep.hush:1)*(s.loc===0?1:.65),tau)
  sound.mix('pair',TUNE.pair*M.pair*clamp(.35+felt*1.8)*(creep?TUNE.creep.hush:1),tau)
  sound.mix('glide',TUNE.glide*M.glide*clamp(felt*1.3),mood==='STALKED'?2.5:tau)
  // Uneven swells: two periods that never line up.
  sound.weather(330+110*sin(t*.23)+60*sin(t*.71),.5*sin(t*.11),.42+.33*sin(t*.67)+.2*sin(t*.41))
  if(mood==='STALKED')sound.shepard(phase)
 }

 function breathe(dt,speed){
  const B=TUNE.breath,want=mood==='STALKED'?max(.45,clamp((speed-3.9)/3)):clamp((speed-4.2)/2.6)
  effort=slew(effort,want,want>effort?.2:.11,dt)
  if((breathIn-=dt)>0)return
  const period=lerp(B.rest,B.hard,effort),length=period*(inhale?.3:.4)
  const level=max(speed<.4?B.still:B.walking,B.effort*effort)*(.85+.3*random())
  sound.bed.noise(inhale?{cut:1250,cutTo:1700,q:1.1,attack:length*.6,decay:length*.5,level:level*.8}
   :{cut:980,cutTo:560,q:.9,attack:length*.25,decay:length*.9,level})
  breathIn=period*(inhale?.42:.58);inhale=!inhale
 }

 function music(dt,far,s){
  const mute=clock<hush.music
  let to=TUNE.moods[mood].music,F=TUNE.musicFade
  if(mood==='ALONE'){to=lerp(TUNE.hearth.music,to,clamp((far-TUNE.hearth.near)/(TUNE.hearth.far-TUNE.hearth.near)));to*=1-.6*thin}
  if(mood==='RELIEF'&&clock-moodAt<TUNE.relief.chord*.6)to=0
  if(s.top&&s.won)to=1
  if(mute)to=0
  musicK=slew(musicK,to,mute?10:to<musicK?1/F.down:1/F.up,dt)
  // hud() has just written this frame's volume. Scale that, never the last result.
  gameVolume=ctx.music.volume
  ctx.music.volume=gameVolume*clamp(musicK)
 }

 return {
  peek:()=>({mood,felt,musicK,clock,aloneFor,thin,creep:creep&&{...creep},shock:shock&&{...shock},creeps,extras,lastSting,shockAt,creepIn}),
  update(s){
   if(!sound)return
   if(s.muted||s.dead>0||menu?.open||sound.c.state!=='running'){silence();gameVolume=null;return}
   const {dt}=s;clock+=dt
   if(s.take!==take)reset(s)
   active=true;sound.master(true)
   const speed=s.top?0:s.speed,moving=speed>=.4,stepped=walk(s,speed)
   if(ctx.burnMode)return                                       // that level is timed to its music

   const threat=clamp(shared.threat||0),far=hypot(player.x-tower.x,player.z-tower.z),safe=s.top||s.won
   noticeJump(threat);chooseMood(dt,threat)

   // Something real outranks the pretence.
   if(creep&&(safe||mood==='STALKED'))endCreep(TUNE.creep.gap,0)
   if(mood==='STALKED')lastScare=clock
   if(creep)runCreep(s,moving,stepped)
   else if(!safe&&!shock&&!owed&&clock-lastScare>TUNE.creep.rest&&(mood==='ALONE'||mood==='UNEASE')){
    creepIn=max(0,creepIn-dt)
    if(!creepIn&&moving&&threat<.3&&stepped)startCreep(s)
   }
   if(shock)runShock(s,threat)
   else if(!creep&&!safe&&clock>shockAt&&aloneFor>=TUNE.shock.alone&&threat<TUNE.shock.below&&clock-lastSting>=TUNE.sting.gap){
    shockAt=Infinity;shock={t:0,done:false}
    hush.bed=hush.steps=hush.music=clock+TUNE.shock.silence+1
    sound.cue.cut()
   }

   // Lonely long enough and even the weather leaves.
   const L=TUNE.lonely
   thin=slew(thin,aloneFor>L.after&&far>L.far?1:0,1/L.over,dt)
   if(!aloneFor)phrased=false
   if(thin>.95&&!phrased&&!shock&&!creep){
    phrased=true;creepIn=max(creepIn,14)
    sound.phrase(min(L.flattest,L.flat*(s.take-1)),L.radio)
   }

   if(mood==='ALONE'&&!shock&&(bellIn-=dt)<=0){
    bellIn=between(TUNE.bell.gap)
    if(clock-lastScare>TUNE.bell.afterScare){
     const B=TUNE.bell,hz=B.notes[random()*B.notes.length|0],side=random()*1.2-.6
     sound.bed.tone({hz,cut:2400,attack:.015,decay:5,level:B.level,side})
     sound.bed.tone({hz:hz*2.756,cut:3000,attack:.008,decay:1.8,level:B.level*.22,side})
    }
   }
   if(mood==='STALKED'){
    const P=TUNE.pulse,k=clamp((felt-.4)/.55)
    phase=(phase+dt*lerp(.05,.13,k))%5
    if((pulseIn-=dt)<=0){
     pulseIn=lerp(P.slow,P.fast,k)
     sound.bed.tone({type:'triangle',hz:92,to:61,cut:260,attack:.03,decay:.26,level:P.level*lerp(.7,1,k)})
    }
   }
   breathe(dt,speed)

   for(const name of ['bed','steps'])sound.bus(name,clock<hush[name]?0:1,clock<hush[name]?.025:name==='bed'?1.4:.1)
   if(clock>=tickAt){tickAt=clock+.1;tick(s,speed,far)}
   music(dt,far,s)
   wasMoving=moving
  }
 }
}
