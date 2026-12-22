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
 return {lid:()=>ctx.shared.lid||0,sheltered:(x,z)=>ctx.shared.indoors?.(x,z),pace(x,z,dx,dz){
  if(!warp||warp.off||!warp.inst.pace)return 1
  try{const k=warp.inst.pace(x,z,dx,dz);return k>.05&&k<4?k:1}catch(e){warp.off=true;return 1}
 },update(s){
  ctx.shared.lid=0;ctx.aperture.z=0
  // After the first lighting the lamp fails and the errands begin: the island is dangerous again.
  if(ctx.shared.lampFailed)s={...s,won:false}
  if(s.take!==take){take=s.take;ctx.shared.safeUntil=s.elapsed+60}
  ctx.shared.threat=Math.max(0,ctx.shared.threat-s.dt*.5)
  for(const m of live){
   if(m.off)continue
   try{m.inst.update(s)}catch(e){m.off=true;console.warn('horror/'+m.name+' switched off',e)}
  }
 }}
}
