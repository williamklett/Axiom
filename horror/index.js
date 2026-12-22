import * as census from './census.mjs'
// Horror layer. Lives beside island.js so the two can change independently.
// island.js builds one context object and calls update() once per frame.
//
// ctx (stable for the page's life):
//   T, scene, cam            three.js namespace, scene, camera
//   surfaces, sedge, scrub  shared texture maps and instanced island vegetation
//   contact(x,z,r,amount)   darken the terrain directly beneath a prop
//   ground(x,z) -> y         terrain height; below ~0.04 is sea
//   zone(x,z) -> 0|1|2       0 strand, 1 tower, 2 fen
//   regions                  from laws.mjs
//   player                   THREE.Vector3 at the player's feet. Read it freely; a module may set
//                            x/z to move the player (pits, folds in space) but must say so in a comment
//   torch                    THREE.SpotLight on the camera; torch.visible = on
//   blockers                 [[x,z,r],...] solid circles
//   tower                    {x,z,h} lighthouse base
//   relays, door             objects with x,z
//   say(text)                show a line of prompt text for 3 s
//   record(text)             add a line to the Tab recordings
//   lift(v)                  set the player's vertical speed (m/s); gravity then acts as usual
//   kill(clue)               end the take; clue is shown and kept as a discovery
//   music                    the game's HTMLAudioElement (looping score). Only score.js may change its volume
//   burnMode                 true on the #burn level
//
// s (fresh each frame):
//   dt, elapsed, yaw, pitch, loc, speed, value, take, dead, top, won, foreign, muted
//   (yaw: camera heading in radians, forward is (-sin yaw, 0, -cos yaw); dead>0 while the death cut plays;
//    take increments on every respawn; top = standing on the lighthouse gallery)
//
// Each module exports create(ctx) and returns {update(s)}. A module that
// throws is switched off so it cannot take the game down with it.
import * as entities from './entities.js'
import * as anomalies from './anomalies.js'
import * as tape from './tape.js'
import * as space from './space.js'
import * as chase from './chase.js'
import * as sounder from './sounder.mjs'
import * as sea from './sea.js'
import * as places from './places.js'
import * as living from './living.js'
import * as missions from './missions.js'
import * as score from './score.js'
import * as zones from './zones.js'
import * as weird from './weird.js'
import * as lore from './lore.js'
import * as links from './links.js'
import * as islet from './islet.js'
import * as voices from './voices.js'
import * as ambience from './ambience.js'

export function initHorror(ctx){
 // PERFORMANCE (both parts are off with #full in the address, for comparison or if they misbehave).
 const lean=typeof location==='undefined'||!location.hash.includes('full')
 // 1. One audio engine. Every module used to open its own AudioContext (a dozen of them, each with its
 //    own audio thread callback): that is what made the music stutter. They now all receive the same one.
 //    Modules may still call suspend()/close() on it; those are ignored, and the layer itself pauses it with the menu.
 const Real=globalThis.AudioContext||globalThis.webkitAudioContext
 let one=null,halt=null
 if(lean&&Real&&!Real.__axiomShared){
  const Shared=function(opts){
   if(!one){one=new Real({latencyHint:'playback',...opts});halt=one.suspend.bind(one)
    one.suspend=()=>Promise.resolve();one.close=()=>Promise.resolve()}
   return one
  }
  Shared.prototype=Real.prototype;Shared.__axiomShared=true
  globalThis.AudioContext=Shared;if(globalThis.webkitAudioContext)globalThis.webkitAudioContext=Shared
  const menu=document.querySelector('dialog')
  setInterval(()=>{if(!one)return
   const stop=menu?.open||document.hidden
   if(stop&&one.state==='running')halt();else if(!stop&&one.state==='suspended')one.resume().catch(()=>{})},250)
 }
 // 2. Resolution governor. If frames run long, render fewer pixels (never below 60% of the game's own
 //    setting); when there is headroom, climb back. Nothing else about the picture changes.
 const gov={k:1,acc:0,n:0,cool:0}
 function govern(dt){
  const gl=ctx.gl;if(!lean||!gl||!(dt>0))return
  gov.acc+=Math.min(dt,.25);gov.n++
  if(gov.acc<1.5)return
  const ms=1000*gov.acc/gov.n;gov.acc=gov.n=0
  if(gov.cool>0){gov.cool--;return}
  let k=gov.k
  if(ms>24)k=Math.max(.6,k*(ms>40?.8:.9));else if(ms<15&&k<1)k=Math.min(1,k*1.06)
  gov.k=k
  // Same base the game uses in its own resize handler; reapply if a resize put it back.
  const base=Math.min(devicePixelRatio,1.35,Math.sqrt(2450000/(innerWidth*innerHeight))),want=base*k
  if(Math.abs(gl.getPixelRatio()-want)>.01){gl.setPixelRatio(want);gl.setSize(innerWidth,innerHeight);gov.cool=1}
 }
 // ctx.shared: the only channel between horror modules.
 //   hides   [{x,z,r}]  places where a hunter loses sight of the player (places.js fills it)
 //   threat  0..1       any hunter may raise it each frame with Math.max; index.js decays it
 //   safeUntil          elapsed time before which nothing may kill (set on each new take)
 //   claim(name,now)    ask for the stage. Only one hunter may be actively hunting at a time,
 //                      and after one leaves, the island is quiet for a rest before the next.
 //                      Returns true if granted (or already held by name). Call each frame while hunting.
 //   release(name,now)  leave the stage; starts the rest. Unrenewed claims lapse after 3 s.
 // The base game's walker (footing.mjs): walk 1.88 m/s, sprint 4.85 m/s. Hunters tuned for the old 3.9/7 scale by speeds.k.
 ctx.speeds={walk:1.88,run:4.85,k:4.85/7}
 const stage={by:null,seen:0,restUntil:0}
 ctx.shared={hides:[],threat:0,safeUntil:60,
  claim(name,now){
   if(stage.by&&now-stage.seen>3){stage.by=null;stage.restUntil=now+50}
   if(stage.by===name){stage.seen=now;return true}
   // A ringing bell (missions.js) cuts the rest short: every ring should be able to bring something.
   const bell=ctx.shared.bell,rung=bell&&now<bell.until
   if(stage.by||(now<stage.restUntil&&!rung))return false
   stage.by=name;stage.seen=now;return true
  },
  release(name,now){if(stage.by===name){stage.by=null;stage.restUntil=now+90+Math.random()*60}},
  onStage:()=>stage.by}
 const live=[]
 let take=0
 for(const [name,mod] of Object.entries({places,entities,chase,sea,sounder,census,living,zones,weird,anomalies,missions,islet,lore,links,voices,ambience,tape,score,space})){
  try{live.push({name,inst:mod.create(ctx)})}
  catch(e){console.warn('horror/'+name+' failed to start',e)}
 }
 // pace(): speed multiplier for a step from (x,z) in unit direction (dx,dz).
 // island.js multiplies the player's step by it, so space can stretch.
 const warp=live.find(m=>m.name==='space')
 const perf=typeof location!=='undefined'&&location.hash.includes('perf')?(window.__horrorPerf={}):null
 return {lid:()=>ctx.shared.lid||0,sheltered:(x,z)=>ctx.shared.indoors?.(x,z),pace(x,z,dx,dz){
  if(!warp||warp.off||!warp.inst.pace)return 1
  try{const k=warp.inst.pace(x,z,dx,dz);return k>.05&&k<4?k:1}catch(e){warp.off=true;return 1}
 },update(s){
  ctx.shared.lid=0;ctx.aperture.z=0
  govern(s.dt)
  // Profiling: open the game with #perf in the address to fill window.__horrorPerf (ms per module, summed).
  if(perf)perf._frames=(perf._frames||0)+1
  // After the first lighting the lamp fails and the errands begin: the island is dangerous again.
  if(ctx.shared.lampFailed)s={...s,won:false}
  if(s.take!==take){take=s.take;ctx.shared.safeUntil=s.elapsed+60}
  ctx.shared.threat=Math.max(0,ctx.shared.threat-s.dt*.5)
  for(const m of live){
   if(m.off)continue
   if(perf){const t=performance.now();try{m.inst.update(s)}catch(e){m.off=true;console.warn('horror/'+m.name+' switched off',e)};perf[m.name]=(perf[m.name]||0)+performance.now()-t;continue}
   try{m.inst.update(s)}catch(e){m.off=true;console.warn('horror/'+m.name+' switched off',e)}
  }
 }}
}
