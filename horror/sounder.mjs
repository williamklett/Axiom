// A cable salvage grab fitted with a ship's speaking trumpet.
// A nonlethal visit. Never takes a turn away from the island's hunters.
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const {sin,cos,PI,max,min,atan2,hypot}=Math
const V=(...a)=>new T.Vector3(...a)
function ease(t){
 t=min(1,max(0,t))
 return t*t*(3-2*t)
}

// Capture actual heel strikes, including changes in stride. The final
// strike has no counterpart on the player's tape.
export function echo(times){
 if(times.length<2)return []
 const steps=times.slice(-5),first=steps[0]
 const offsets=steps.map(t=>t-first),end=offsets.length-1
 offsets.push(offsets[end]+max(.36,offsets[end]-offsets[end-1])+.32)
 return offsets
}

function rig({plate,lime,halo}){
 const iron=0x544c43,edge=0xc3ae89,tar=0x201f20,rust=0xa85028
 const skin=new T.MeshPhongMaterial({map:plate,bumpMap:lime,bumpScale:.038,vertexColors:true,
  specular:0x706356,shininess:21,side:T.DoubleSide})
 // Batch the rivets, stays and flanges by moving part.
 function part(build){
  const pieces=[]
  function add(geo,c,x=0,y=0,z=0){
   const g=geo.index?geo.toNonIndexed():geo
   const rgb=new T.Color(c),n=g.attributes.position.count,col=new Float32Array(n*3)
   for(let i=0;i<n;i++)rgb.toArray(col,i*3)
   g.setAttribute('color',new T.BufferAttribute(col,3))
   pieces.push(g.translate(x,y,z))
  }
  const rod=(a,b,r,c,r2=r)=>{
   const v=b.clone().sub(a)
   const geo=new T.CylinderGeometry(r2,r,v.length(),10)
   geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()))
   add(geo,c,...a.clone().lerp(b,.5).toArray())
  }
  const ring=(x,y,z,r,w,c)=>add(new T.TorusGeometry(r,w,8,44),c,x,y,z)
  build(add,rod,ring)
  return new T.Mesh(mergeGeometries(pieces),skin)
 }
 const shell=part((add,rod,ring)=>{
  add(new T.SphereGeometry(1,40,24).scale(1.2,1.41,1),iron)
  for(const y of [-.85,0,.83]){
   add(new T.TorusGeometry(y?1:1.2,.073,8,48).rotateX(PI/2),rust,0,y)
  }
  for(let i=0;i<14;i++){
   const a=i*PI/7
   rod(V(.94*cos(a),-.87,.94*sin(a)),V(1.24*cos(a),.03,1.24*sin(a)),.035,edge)
   rod(V(1.24*cos(a),.03,1.24*sin(a)),V(.94*cos(a),.92,.94*sin(a)),.043,iron)
  }
  for(const s of [-1,1]){
   const x=s*.56,y=s<0?1.72:.88
   rod(V(0,.6,-.18),V(x,y,-.18),.21,iron)
   ring(x,y,0,.46,.13,iron)
   ring(x,y,.13,.32,.046,edge)
   rod(V(x,y,-.33),V(x,y,.25),.11,rust)
   for(let i=0;i<4;i++){
    const a=i*PI/2+.45
    rod(V(x,y,0),V(x+.43*cos(a),y+.43*sin(a),0),.04,iron)
   }
  }
  for(let i=-3;i<=3;i++){
   const x=i*.105
   rod(V(x,-.42,1.56),V(x+.05,.42,1.56),.022,tar)
  }
  // A torn fan of spring steel caught in the winch.
  for(let i=0;i<15;i++){
   const x=.6+.08*i,y=2.1+.42*sin(7*i)-i*.062
   rod(V(.61,.2,.14),V(x,y,-.32),.045,i%2?iron:rust,.012)
  }
  // Curled lip, blackened throat, exposed bolt circle.
  add(new T.LatheGeometry([[.22,1.02],[.34,1.42],[.55,1.68],[.88,1.82],[.95,1.87],[.97,1.8],[.78,1.65],[.56,1.33],[.5,.67]].map(v=>new T.Vector2(...v)),48).rotateX(PI/2),rust)
  ring(0,0,1.84,.944,.043,edge)
  ring(0,0,1.43,.61,.074,iron)
  for(let i=0;i<18;i++){
   const a=2*PI*i/18
   add(new T.CylinderGeometry(.04,.04,.065,6).rotateX(PI/2),iron,.86*cos(a),.86*sin(a),1.84)
  }
  for(let i=0;i<11;i++){
   const x=.82*cos(i*2.4),z=-.4+.56*sin(i*2.4)
   const pts=[V(x,0,z),V(x*1.66,-1.22,z),V(x*1.32,-2.3+.51*sin(i*7),z+.26),V(x*.7,-.63,z-.35)]
   add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,i%3?.019:.042,6),i%2?tar:rust)
  }
 })
 const cables=part((add,rod)=>{
  for(const x of [-1,-.12,.12,1])rod(V(x,x<0?1.72:.88,0),V(x*2,84,-2),.036,tar)
 })
 shell.add(cables)
 const upper=part((add,rod,ring)=>{
  rod(V(),V(1.63,.26,0),.224,iron,.119)
  rod(V(.1,-.39,0),V(1.32,.06,0),.114,rust)
  rod(V(1.32,.06,0),V(1.65,.26,0),.062,edge)
  for(const x of [0,1.64]){
   const y=x?.26:0
   ring(x,y,0,.25,.068,edge)
   rod(V(x,y,-.22),V(x,y,.22),.164,tar)
  }
 })
 const claw=part((add,rod,ring)=>{
  for(const z of [-.14,.14]){
   rod(V(0,0,z),V(.36,-1.45,z),.115,rust,.082)
   rod(V(.36,-1.45,z),V(.04,-2.16,z),.082,edge,.018)
  }
  rod(V(-.15,-.08,0),V(.1,-1.18,0),.066,iron)
  for(let i=0;i<7;i++){
   const y=-1.43-.09*i,x=.34-.039*i
   rod(V(x,y,0),V(x-.26,y-.16,.17),.059,edge,.006)
  }
  for(let i=1;i<=6;i++)rod(V(.05*i,-.21*i,-.16),V(.05*i,-.21*i,.16),.036,iron)
 })
 const arms=[]
 for(const s of [-1,1]){
  const shoulder=upper.clone(),finger=claw.clone()
  shoulder.scale.x=s<0?-1.23:.81
  finger.scale.y=s<0?1.52:.89
  shoulder.position.set(.97*s,-.12,0)
  finger.position.set(1.64,.26,0)
  shoulder.add(finger);shell.add(shoulder);arms.push({shoulder,finger,s})
 }
 const lamp=new T.Mesh(new T.SphereGeometry(.265,24,16),new T.MeshBasicMaterial())
 lamp.position.z=1.19
 const flare=new T.Sprite(new T.SpriteMaterial({map:halo,color:0xff8432,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 flare.position.z=1.94
 shell.add(lamp,flare)
 return {shell,cables,arms,lamp,flare}
}

function knock(audio,pan,weight){
 if(audio?.state!=='running')return
 const t=audio.currentTime,out=audio.createStereoPanner()
 out.pan.value=pan;out.connect(audio.destination)
 // Short iron contact above a pitched-down, resonating casing.
 for(const [hz,level,life] of [[85,.085,.82],[267,.039,.55],[611,.019,.33],[1760,.025,.07]]){
  const o=audio.createOscillator(),g=audio.createGain()
  o.frequency.setValueAtTime(hz*1.24,t)
  o.frequency.exponentialRampToValueAtTime(hz/weight,t+.054)
  g.gain.setValueAtTime(0,t)
  g.gain.linearRampToValueAtTime(level*weight,t+.005)
  g.gain.exponentialRampToValueAtTime(.00001,t+life)
  o.connect(g).connect(out);o.start(t);o.stop(t+life+.01)
  if(hz===85)o.onended=()=>out.disconnect()
 }
}

export function create(ctx){
 if(ctx.burnMode)return {update(){}}
 const {scene,player,ground,shared,blockers}=ctx
 const {shell,cables,arms,lamp,flare}=rig(ctx.surfaces)
 shell.visible=false; shell.name='Sounder';scene.add(shell)
 let take=-1,next=0,start=0,floor=0,angle=0,lastHeel=0,beat=0,extra=0,leave=0
 let steps=[],queue=[],answered=false
 function find(s){
  for(const dist of [12,15,10])for(const turn of [.17,-.24,.39,-.45,0]){
   const a=s.yaw+turn,x=player.x-dist*sin(a),z=player.z-dist*cos(a)
   if(hypot(x,z)>72||blockers.some(([u,v,r])=>hypot(u-x,v-z)<r+2.6))continue
   floor=max(0,ground(x,z))+3.68
   shell.position.set(x,floor+27,z)
   angle=a;return true
  }
  return false
 }
 return {update(s){
  const t=s.elapsed
  if(take!==s.take){
   take=s.take;next=t+4.5;shell.visible=false
  }
  const blocked=s.top||s.won||s.dead||shared.onStage()||shared.indoors?.(player.x,player.z)
  if(!shell.visible){
   if(t<next||blocked)return
   if(!find(s)){next=t+1.2;return}
   shell.visible=true;start=t;leave=t+23;answered=false
   queue=[];steps=[];lastHeel=s.heel;extra=beat=-100
  }
  const age=t-start,p=shell.position,dx=player.x-p.x,dz=player.z-p.z,d=hypot(dx,dz)
  if(blocked||d>33)leave=min(leave,t)
  if(t>=leave+3.4){shell.visible=false;next=t+99+Math.random()*65;return}
  const pan=-sin(atan2(dx,dz)-s.yaw)
  const hit=w=>{
   if(!s.muted&&!blocked)knock(ctx.footAudio(),pan,w)
   beat=t
  }
  if(t<leave){
   if(age>=1.3&&age-s.dt<1.3)hit(1.4)
   if(age>=3.2&&age-s.dt<3.2)hit(1.18)
   if(!answered&&s.heel!==lastHeel){
    lastHeel=s.heel
    if(t-steps.at(-1)>1.1)steps=[]
    steps.push(t)
    if(steps.length>5)steps.shift()
   }
   if(!answered&&age>3.5&&steps.length>=2&&(t-steps.at(-1)>.66||age>16)){
    queue=echo(steps).map(v=>t+v);answered=true
    leave=queue.at(-1)+2.8
   }
   if(queue.length&&t>=queue[0]){
    queue.shift();hit(queue.length?1:1.8)
    if(!queue.length){
     extra=t;ctx.record('I stopped walking. The thing on the wires counted one step too many.')
    }
   }
  }
  const strike=Math.exp(-max(0,t-beat)*6),snap=ease((t-extra)/.16)*(1-ease((t-extra-.75)/1.5))
  const target=atan2(dx,dz)
  angle+=atan2(sin(target-angle),cos(target-angle))*(1-Math.exp(-s.dt*2.8))
  p.y=floor+27*(1-ease(age/3.3)+ease((t-leave)/3.4))+.12*sin(age*2)-.18*strike-.53*snap
  shell.rotation.set(min(.46,atan2(p.y-player.y-1.55,max(2,d))),angle,.038*sin(age*2.4)+.055*strike,'YXZ')
  // Keep the hoist vertical as the sounding head tips towards the player.
  cables.rotation.set(-shell.rotation.x,0,-shell.rotation.z,'ZXY')
  for(const {shoulder,finger,s:side} of arms){
   shoulder.rotation.z=side*(.17+.24*side+.085*sin(age*1.6+side)-.11*strike-.28*snap)
   finger.rotation.z=-.26+.13*sin(age*1.7+side)-.27*strike-.54*snap
  }
  lamp.material.color.setRGB(1,.23+.49*strike,.036+.26*strike)
  flare.scale.setScalar(1.2+2*strike+1.1*snap)
  flare.material.opacity=.26+.43*strike
 }}
}
