// The recording itself: nightfall, camcorder overlay, tape damage, dread audio.
// Damage follows danger, which is read from the opacity hud() gives #loss.
// Nothing here kills the player and nothing strobes: every brightness change eases.

const TUNE={
 nightfall:90,       // seconds from grey afternoon to deep dusk, per take
 lights:.16,         // hemisphere/directional light left at full night
 fogDark:.9,         // how far the fog colour moves to black
 fogThick:1.1,       // extra fog density at full night (1.1 = 2.1x)
 grain:.08,          // grain opacity
 grainEvery:.16,     // seconds between grain frames
 tearFrom:.1,        // danger at which the picture starts to tear
 heartFrom:.35,      // #loss opacity at which the heartbeat starts
 firstRare:[35,60],  // seconds of play before the first rare event
 rareGap:[28,75],    // seconds between rare events
 hush:1.6,           // silence before each one
 deathsToAddress:3,  // deaths before the tape speaks to the viewer
 addressGap:[45,110],
 master:.5           // overall audio level
}
const LINES=[
 'you have watched this before',
 'this part was not on the tape',
 'please stop rewinding',
 'you looked away first',
 'it knows which take this is',
 'who is holding the camera'
]
const {min,max,random,sin}=Math
const clamp=(v,a=0,b=1)=>min(b,max(a,v))
const between=([a,b])=>a+random()*(b-a)
const two=n=>String(Math.floor(n)).padStart(2,'0')
// Move v toward target by at most rate per second.
const slew=(v,target,rate,dt)=>v+clamp(target-v,-rate*dt,rate*dt)

const store={
 get(key){try{const n=Number(localStorage.getItem('axiom.'+key));return n>0&&isFinite(n)?n:0}catch{return 0}},
 set(key,n){try{localStorage.setItem('axiom.'+key,n)}catch{}}
}

// ---------------------------------------------------------------- audio

let sound=null

function buildSound(){
 const c=new AudioContext()
 const gain=(v,to)=>{const g=c.createGain();g.gain.value=v;g.connect(to);return g}
 const master=gain(0,c.destination)
 const drop=gain(1,master)       // tape dropouts, bed only
 const bed=gain(1,drop)          // goes silent before a rare event
 const cue=gain(1,master)        // knocks, voices, stingers

 const noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate),data=noise.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=random()*2-1

 // Two near-unison lows beat slowly; the filtered saw keeps it audible on small speakers.
 const drone=gain(0,bed),tone=c.createBiquadFilter()
 tone.frequency.value=90;tone.connect(drone)
 for(const [type,hz,level] of [['sine',37,1],['sine',38.3,.8],['sawtooth',55.4,.3]]){
  const o=c.createOscillator();o.type=type;o.frequency.value=hz;o.connect(gain(level,tone));o.start()
 }

 // One enveloped source. attack/hold/release in seconds, optional pitch glide.
 function voice({type='sine',hz=60,to=hz,at=0,attack=.01,length=.3,level=.3,out=cue,q=1}){
  const t=c.currentTime+at,end=t+attack+length,g=gain(0,out)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+attack);g.gain.setTargetAtTime(0,t+attack,length/4)
  let src
  if(type==='noise'){
   src=c.createBufferSource();src.buffer=noise;src.loop=true
   const f=c.createBiquadFilter();f.type='bandpass';f.Q.value=q
   f.frequency.setValueAtTime(hz,t);f.frequency.exponentialRampToValueAtTime(to,end)
   src.connect(f).connect(g)
  }else{
   src=c.createOscillator();src.type=type
   src.frequency.setValueAtTime(hz,t);src.frequency.exponentialRampToValueAtTime(to,end)
   src.connect(g)
  }
  src.start(t);src.stop(end+.3)
  src.onended=()=>g.disconnect()
  return src
 }

 // A place far away: dull, off to one side, with one late echo.
 function distant(cutoff,seconds){
  const f=c.createBiquadFilter(),p=c.createStereoPanner(),d=c.createDelay(1),e=gain(.35,p)
  f.frequency.value=cutoff;p.pan.value=(random()<.5?-1:1)*(.4+.5*random());d.delayTime.value=.31
  f.connect(p).connect(cue);f.connect(d).connect(e)
  setTimeout(()=>p.disconnect(),seconds*1000)
  return f
 }

 return {
  c,
  // Called a few times a second. Without the next call the sound fades by itself,
  // so it cannot be left droning if the page stalls or this module is switched off.
  level(on,danger){
   const t=c.currentTime
   master.gain.cancelScheduledValues(t)
   master.gain.setTargetAtTime(on?TUNE.master:0,t,on?.25:.05)
   if(on)master.gain.setTargetAtTime(0,t+.8,.15)
   drone.gain.setTargetAtTime(.1+.3*danger,t,.6)
   tone.frequency.setTargetAtTime(90+150*danger,t,.8)
  },
  hush(quiet){bed.gain.setTargetAtTime(quiet?0:1,c.currentTime,quiet?.09:1.2)},
  dropout(length){
   const t=c.currentTime
   drop.gain.setTargetAtTime(.02,t,.012);drop.gain.setTargetAtTime(1,t+length,.03)
  },
  beat(danger){
   const level=.3+.4*danger
   voice({hz:82,to:40,length:.2,level,out:bed})
   voice({hz:70,to:36,length:.24,level:level*.7,out:bed,at:.24})
  },
  knock(){
   const far=distant(420,6),gap=.42+random()*.25
   for(let i=0;i<3;i++){
    const at=i*gap+(i===2?.18:0)          // the last one hesitates
    voice({hz:130,to:78,length:.17,level:.5,out:far,at})
    voice({type:'noise',hz:260,to:190,length:.07,level:.5,out:far,at})
   }
  },
  call(){
   // A throat and two formants; the vowel closes as the pitch falls.
   const far=distant(1100,8),hz=112+random()*50
   for(const [from,to,level] of [[620,360,.6],[1080,780,.3]]){
    const f=c.createBiquadFilter(),t=c.currentTime
    f.type='bandpass';f.Q.value=9;f.connect(gain(level,far))
    f.frequency.setValueAtTime(from,t);f.frequency.linearRampToValueAtTime(to,t+2.6)
    voice({type:'sawtooth',hz,to:hz*.8,attack:.9,length:2.2,level:.85,out:f})
   }
  },
  stinger(kind){
   if(kind==='near'){
    voice({hz:46,to:61,attack:.9,length:.5,level:.4})
    voice({type:'noise',hz:180,to:520,attack:.9,length:.25,level:.22})
   }else if(kind==='seen'){
    for(const hz of [622,659,933])voice({hz,to:hz*.985,attack:.05,length:1.5,level:.06})
    voice({hz:58,to:41,length:.8,level:.4})
   }else if(kind==='gone'){
    voice({type:'triangle',hz:210,to:48,attack:.04,length:1.1,level:.16})
    voice({type:'noise',hz:900,to:160,attack:.04,length:.6,level:.12,q:2})
   }
  }
 }
}

/** Short cue for other modules: 'near', 'seen' or 'gone'. Does nothing until audio is running. */
export function stinger(kind){
 if(sound?.c.state==='running')sound.stinger(kind)
}

// ---------------------------------------------------------------- picture

const CSS=`
#tape-dark,#tape-dark i,#tape-tear,#tape{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}
#tape-dark{mix-blend-mode:multiply;opacity:0}
#tape-dark i{background:radial-gradient(ellipse at 50% 50%,#6e7a8c 0,#4d5767 45%,#141922 100%)}
#tape-dark i+i{background:radial-gradient(ellipse at 51% 54%,#fffaf0 0,#cfccc4 18%,#566070 42%,#141922 100%);opacity:0}
#tape{overflow:hidden}
#tape canvas{position:absolute;opacity:${TUNE.grain}}
#tape .fringe{position:absolute;inset:0;background:linear-gradient(90deg,#ff2a4d22,#ff2a4d00 4%,#25e6ff00 96%,#25e6ff22)}
#tape .bar{position:absolute;left:0;right:0;top:-12vh;height:11vh;opacity:.25;animation:tape-roll 19s linear infinite;
 background:linear-gradient(#cfd8d500,#cfd8d51c 30%,#0000 34%,#cfd8d512 70%,#cfd8d500),repeating-linear-gradient(#0000 0 2px,#0002 2px 4px)}
@keyframes tape-roll{to{transform:translateY(125vh)}}
#tape.hold .bar{animation-play-state:paused}
#tape .stamp{position:absolute;right:3vw;bottom:4vh;text-align:right;white-space:pre-line;color:#e6e8dc}
#tape .lamp{display:inline-block;width:.6em;height:.6em;margin-right:.7em;border-radius:50%;background:#d8392f;transition:opacity .7s}
#tape .note{position:absolute;left:3vw;top:calc(4vh + 2.6em);letter-spacing:.15em;color:#e6e8dc;opacity:0;transition:opacity .35s}
body:has(dialog[open]) :is(#tape,#tape-tear){display:none}
@media(prefers-reduced-motion:reduce){#tape .bar{display:none}}`

function add(tag,parent,cls){
 const e=document.createElement(tag);if(cls)e.className=cls
 parent.append(e);return e
}

export function create(ctx){
 const {T,scene,torch,burnMode}=ctx
 const loss=document.getElementById('loss'),menu=document.querySelector('dialog')
 const calm=matchMedia('(prefers-reduced-motion: reduce)')
 add('style',document.head).textContent=CSS

 // Tear and darkness go straight above the game canvas, so the HUD stays legible.
 const film=document.getElementById('film')
 const tear=document.createElement('canvas'),dark=document.createElement('div')
 tear.id='tape-tear';dark.id='tape-dark';add('i',dark);const beamHole=add('i',dark)
 film.before(tear,dark)

 const root=add('div',document.body);root.id='tape';root.ariaHidden='true'
 const grain=add('canvas',root),bar=add('div',root,'bar')
 const fringe=add('div',root,'fringe'),note=add('div',root,'note')
 const stamp=add('div',root,'stamp'),date=add('div',stamp),count=add('div',stamp)
 const lamp=add('span',count,'lamp'),digits=add('span',count)

 // ---- grain: one noise tile, redrawn at random offsets
 grain.width=960;grain.height=540
 const tile=document.createElement('canvas');tile.width=tile.height=256
 {
  const g=tile.getContext('2d'),img=g.createImageData(256,256)
  for(let i=0;i<img.data.length;i+=4){
   img.data[i]=img.data[i+1]=img.data[i+2]=random()*255;img.data[i+3]=255
  }
  g.putImageData(img,0,0)
 }
 const gg=grain.getContext('2d')
 function drawGrain(){
  const ox=-(random()*256|0),oy=-(random()*256|0)
  for(let x=ox;x<960;x+=256)for(let y=oy;y<540;y+=256)gg.drawImage(tile,x,y)
 }
 drawGrain()

 // ---- tracking tear: bottom of the real picture, re-drawn in sideways slices
 const TW=480,TH=270,copy=document.createElement('canvas')
 tear.width=copy.width=TW;tear.height=copy.height=TH
 const tg=tear.getContext('2d'),cg=copy.getContext('2d')
 let danger=0,clock=0,tearAt=0,torn=false,hold=0
 function drawTear(source){
  const k=calm.matches?0:clamp((danger-TUNE.tearFrom)/(1-TUNE.tearFrom))
  if(!k){if(torn)tg.clearRect(0,0,TW,TH);torn=false;return}
  if(hold>0||clock<tearAt)return
  tearAt=clock+.07;torn=true
  cg.drawImage(source,0,0,TW,TH)
  tg.clearRect(0,0,TW,TH)
  const height=TH*(.06+.5*k)
  for(let y=TH-3;y>TH-height;y-=3){
   const depth=1-(TH-y)/height                                   // worst at the bottom edge
   const wave=sin(y*.13+clock*1.7)+.6*sin(y*.41-clock*2.3)
   tg.globalAlpha=min(1,.25+depth*2)
   tg.drawImage(copy,0,y,TW,3,wave*depth*(5+34*k),y,TW,3)
  }
  tg.globalAlpha=1
 }

 // ---- nightfall
 // island.js sets the light levels after horror.update(), so dim inside the render
 // call and restore straight afterwards. Nothing accumulates, nobody else sees it.
 let night=0,takeTime=0,beam=0,lights=[],lightsAt=0,depth=0,saved=null
 const ink=new T.Color(0x05080c),fogColor=new T.Color()
 function findLights(){
  lights=[]
  scene.traverse(o=>{if(o.isHemisphereLight||o.isDirectionalLight)lights.push(o)})
 }
 const before=scene.onBeforeRender,after=scene.onAfterRender
 scene.onBeforeRender=function(...a){
  before.apply(this,a)
  if(depth++||!night)return
  const k=1-night*(1-TUNE.lights),fog=scene.fog
  saved={levels:lights.map(l=>l.intensity),fog,density:fog?.density}
  lights.forEach(l=>l.intensity*=k)
  if(fog){
   fogColor.copy(fog.color);fog.color.lerp(ink,night*TUNE.fogDark)
   if(fog.density)fog.density*=1+TUNE.fogThick*night
  }
 }
 scene.onAfterRender=function(...a){
  if(!--depth){
   if(saved){
    lights.forEach((l,i)=>l.intensity=saved.levels[i])
    if(saved.fog){saved.fog.color.copy(fogColor);if(saved.density)saved.fog.density=saved.density}
    saved=null
   }
   if(!menu?.open)drawTear(a[0].domElement)                       // buffer is still readable here
  }
  after.apply(this,a)
 }

 // ---- sound starts on the first gesture and stops with the menu
 function wake(){
  try{
   sound??=buildSound()
   if(!menu?.open)sound.c.resume().catch(()=>{})
  }catch(e){console.warn('horror/tape has no audio',e);unlisten()}
  if(sound?.c.state==='running')unlisten()
 }
 const unlisten=()=>['keydown','pointerdown'].forEach(n=>removeEventListener(n,wake,true))
 for(const n of ['keydown','pointerdown'])addEventListener(n,wake,true)

 let total=store.get('tapeSeconds'),deaths=store.get('tapeDeaths')
 const save=()=>{store.set('tapeSeconds',Math.floor(total));store.set('tapeDeaths',deaths)}
 addEventListener('pagehide',save)
 // update() stops while the menu is open, so watch the dialog directly.
 if(menu)new MutationObserver(()=>{
  if(menu.open){sound?.c.suspend();save()}
  else sound?.c.resume().catch(()=>{})
 }).observe(menu,{attributes:true,attributeFilter:['open']})

 // ---- rare events: one queue, so they never overlap; silence first, then the thing
 let take=null,wasDead=false,rareIn=between(TUNE.firstRare),hushed=false,lastRare=''
 let noteFor=0,recOut=0,lineFor=0,lineIn=between(TUNE.addressGap),lineNo=random()*LINES.length|0
 let beatIn=0,dropIn=1,slowIn=0,grainIn=0,saveIn=5
 const rare={
  knock:()=>sound?.knock(),
  call:()=>sound?.call(),
  hold(){hold=1.2;show('❚❚ PAUSE',1.2);root.classList.add('hold')},
  rec(){recOut=3+random()*3}
 }
 function show(text,seconds){note.textContent=text;note.style.opacity=1;noteFor=seconds}
 function runRare(dt){
  rareIn-=dt
  if(rareIn<TUNE.hush&&!hushed){hushed=true;sound?.hush(true)}
  if(rareIn>0)return
  const kinds=Object.keys(rare).filter(k=>k!==lastRare)
  lastRare=kinds[random()*kinds.length|0];rare[lastRare]()
  rareIn=between(TUNE.rareGap);hushed=false;sound?.hush(false)
 }

 function texts(){
  if(hold>0)return                                               // counter sticks, then jumps
  const d=new Date(Date.UTC(1998,11,21,16,41)+total*1000),h=d.getUTCHours()
  const day=two(d.getUTCDate())+' '+['JAN','DEC'][+(d.getUTCMonth()===11)]+' '+d.getUTCFullYear()
  const line=lineFor>0?LINES[lineNo]:day+'   '+(h<12?'AM ':'PM ')+(h%12||12)+':'+two(d.getUTCMinutes())
  const run=Math.floor(total/3600)+':'+two(total/60%60)+':'+two(total%60)
  if(date.textContent!==line)date.textContent=line
  if(digits.textContent!==run)digits.textContent=run
  lamp.style.opacity=recOut>0?0:1
 }

 return {update(s){
  const {dt}=s,raw=Number(loss?.style.opacity)||0,dead=s.dead>0
  clock+=dt;total+=dt
  danger=slew(danger,dead?0:clamp(raw/.86),1.6,dt)

  if(take===null)take=s.take
  if(dead&&!wasDead){deaths++;save()}
  wasDead=dead
  if(s.take!==take){
   take=s.take;takeTime=0
   show('TAKE '+two(take)+' (recovered)',3.2)
  }

  // Night lifts behind the death card and falls again over the next take.
  takeTime=dead?0:takeTime+dt
  const n=clamp(takeTime/TUNE.nightfall)
  night=burnMode?0:slew(night,n*n*(3-2*n),.45,dt)
  beam=slew(beam,torch.visible?1:0,3,dt)
  if((lightsAt-=dt)<=0){lightsAt=4;findLights()}

  if(noteFor>0&&(noteFor-=dt)<=0)note.style.opacity=0
  if(recOut>0)recOut-=dt
  if(hold>0&&(hold-=dt)<=0)root.classList.remove('hold')
  if(!dead)runRare(dt)

  if(deaths>=TUNE.deathsToAddress){
   if(lineFor>0)lineFor-=dt
   else if((lineIn-=dt)<=0){lineIn=between(TUNE.addressGap);lineFor=4;lineNo=(lineNo+1)%LINES.length}
  }

  if((grainIn-=dt)<=0&&hold<=0&&!calm.matches){grainIn=TUNE.grainEvery;drawGrain()}

  if(sound&&!dead&&!hushed){
   beatIn-=dt
   if(raw>TUNE.heartFrom&&beatIn<=0){beatIn=1.1-.55*danger;sound.beat(danger)}
   if((dropIn-=dt)<=0){
    dropIn=.5+random()*2.5
    if(random()<danger*.9)sound.dropout(.05+.22*danger*random())
   }
  }

  // Darkness follows every frame only while it is moving fast (torch switched).
  const moving=Math.abs(beam-(torch.visible?1:0))>.001
  slowIn-=dt
  if(moving||slowIn<=0){
   dark.style.opacity=night.toFixed(3)
   beamHole.style.opacity=beam.toFixed(3)
  }
  if(slowIn<=0){
   slowIn=.2
   bar.style.opacity=(.25+.7*danger).toFixed(2)
   fringe.style.opacity=((.5+.5*danger)*(1-.45*night)).toFixed(2)
   texts()
   sound?.level(!s.muted&&!dead,danger)
  }
  if((saveIn-=dt)<=0){saveIn=5;save()}
 }}
}
