// Horror layer. Lives beside island.js so the two can change independently.
// island.js builds one context object and calls update() once per frame.
//
// ctx (stable for the page's life):
//   T, scene, cam            three.js namespace, scene, camera
//   ground(x,z) -> y         terrain height; below ~0.04 is sea
//   zone(x,z) -> 0|1|2       0 strand, 1 tower, 2 fen
//   regions                  from laws.mjs
//   player                   THREE.Vector3 at the player's feet (read only)
//   torch                    THREE.SpotLight on the camera; torch.visible = on
//   blockers                 [[x,z,r],...] solid circles
//   tower                    {x,z,h} lighthouse base
//   relays, door             objects with x,z
//   say(text)                show a line of prompt text for 3 s
//   record(text)             add a line to the Tab recordings
//   kill(clue)               end the take; clue is shown and kept as a discovery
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

export function initHorror(ctx){
 const live=[]
 for(const [name,mod] of Object.entries({entities,anomalies,tape})){
  try{live.push({name,inst:mod.create(ctx)})}
  catch(e){console.warn('horror/'+name+' failed to start',e)}
 }
 return {update(s){
  for(const m of live){
   if(m.off)continue
   try{m.inst.update(s)}catch(e){m.off=true;console.warn('horror/'+m.name+' switched off',e)}
  }
 }}
}
