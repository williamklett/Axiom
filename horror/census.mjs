import {observation} from './ward.mjs'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {cut,wetFabric} from './wardrobe.mjs'

const {PI,sin,cos,atan2,max,min,hypot}=Math
const ease=t=>{t=min(1,max(0,t));return t*t*(3-2*t)}
const cuts=[3.2,7.8,10.9,13.6,15.7]
export function censusFrame(age){
 const stage=cuts.filter(t=>t<=age).length
 const distance=min(...cuts.map(t=>Math.abs(age-t)))
 const lid=1-ease((distance-.09)/.32)
 const power=ease(age/3)*(1-ease((age-15.5)/2.8))
 return {stage,lid,power}
}

// One empty garment, with cable tendons pulling it taut from above.
// Independent head pivots let attention pass through a stationary crowd.
function patients(map){
 const group=new T.Group()
 group.name='Census'
 const cloth=wetFabric(0x928e88,map,.26)
 const hide=wetFabric(0x94877d,map,.43)
 // Keep the cloth below clipping range in the near field of the torch.
 for(const m of [cloth,hide]){
  const compile=m.onBeforeCompile
  m.onBeforeCompile=shader=>{
   compile(shader)
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    outgoingLight*=mix(.018,1.,smoothstep(.96,4.9,length(vViewPosition)));
    #include <opaque_fragment>`)
  }
 }
 const joint=new T.MeshPhongMaterial({color:0x100d0b,specular:0x181412,shininess:54})
 const merge=gs=>mergeGeometries(gs.map(g=>g.index?g.toNonIndexed():g))
 const cord=(points,r)=>new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),12,r,5)
 const coat=[cut([[1.64,.065],[1.53,.101],[1.44,.234,.133],[1.31,.214,.135],[1.14,.155,.106],[.92,.14,.108],[.77,.171,.11],[.51,.16,.12],[.25,.193,.15],[.08,.22,.12],[.02,.212,.136]],.084,3)]
 const wires=[]
 for(const s of [-1,1]){
  coat.push(cut([[1.456,.009],[1.39,.069],[1.19,.057,.07,-.025,.03*s],[.98,.043,.055,-.09,.061*s],[.83,.037,.053,-.065,.069*s],[.53,.032,.032,.04,.021*s],[.405,.014,.034,.1,.013*s]],.05,s,12).translate(.202*s,0,0))
  wires.push(cord([[.22*s,.4,.1],[.29*s,1.1,-.12],[.24*s,1.42,0],[.74*s,6,.3],[2*s,31,2]],.005))
  wires.push(cord([[.04*s,1.56,0],[.17*s,1.21,.06],[.19*s,.88,.1],[.14*s,.52,-.03]],.009))
 }
 const skull=cut([[.247,.005],[.241,.04,.057],[.229,.071,.091],[.207,.09,.116],[.181,.104,.128],[.14,.112,.131],[.107,.109,.126],[.087,.109,.118],[.058,.109,.122],[.018,.095,.123,.009],[-.048,.075,.107,.017],[-.072,.057,.079,.034],[-.089,.012,.032,.063]],.012,4,40)
 const cage=[]
 // A single band of porcelain over the lower face. The empty sockets
 // catch the light, but there is no opening below them.
 for(const s of [-1,1]){
  cage.push(new T.SphereGeometry(1,16,8).scale(.032,.019,.013).translate(.044*s,.092,.119))

  for(let i=0;i<3;i++){
   const x=s*(.037+.009*i)
   cage.push(cord([[x,.081,.12],[x-.004,.056,.129],[x,.02-i*.021,.121-i*.003]],.0018))
  }
 }
 for(let i=0;i<8;i++){
  const x=sin(2.4*i)*.11
  cage.push(cord([[x,.14,-.02],[x*1.4,.05,-.12],[x*1.5,-.12,-.15],[x*1.6,-.31+.099*cos(i),-.124]],.005))
 }
 const batch=(g,m)=>{
  const mesh=new T.InstancedMesh(g,m,96)
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(mesh);return mesh
 }
 const bodies=batch(merge(coat),cloth),lines=batch(merge(wires),joint)
 const heads=batch(skull,hide),straps=batch(merge(cage),joint)
 const glint=batch(merge([-1,1].map(s=>new T.SphereGeometry(.0048,8,5).translate(s*.043,.094,.133))),
  new T.MeshBasicMaterial({color:0xffdfbd}))
 const pose=new T.Object3D(),head=new T.Object3D()
 const list=[]
 function arrange(ctx,stage,yaw){
  list.length=0
  const {player,ground,blockers}=ctx
  const count=[0,39,96,25,1,0][stage],near=[0,13,5.6,2.15,1.14,0][stage]
  for(let i=0;i<count;i++){
   const a=yaw+2.399963*i
   const r=near+(i?(.5+.5*sin(19*i))*[0,18,15,4,0][stage]:0)
   const x=player.x-r*sin(a),z=player.z-r*cos(a)
   if(stage!==4&&blockers.some(([bx,bz,br])=>hypot(bx-x,bz-z)<br+.22))continue
   const y=max(-.45,ground(x,z))
   const size=stage===4?1.32:.97+.18*sin(2.73*i)+.055*cos(i*17)
   list.push({x,z,y,size,angle:a,i})
  }
  for(const mesh of group.children)mesh.count=list.length
  group.visible=!!list.length
 }
 function animate(player,age,stage,reduced){
  const last=stage===4
  let j=0
  for(const {x,y,z,angle,size,i} of list){
   const dx=player.x-x,dz=player.z-z,d=hypot(dx,dz)
   const face=atan2(dx,dz),delta=face-angle
   const turn=atan2(sin(delta),cos(delta))
   const nod=ease((age-3.6-.043*i)/.53)
   const sway=reduced?0:.016*sin(age*1.96+i)
   const scale=size*ease((d-.32)/.5)
   pose.scale.setScalar(scale)
   pose.position.set(x,y+.05+.03*sin(age+i),z)
   pose.rotation.set(.04,angle,.016*cos(i)+sway,'YXZ')
   if(last){
    // The last cable was wound the wrong way. Its occupant hangs inverted.
    pose.rotation.z=PI+.07+sway
    pose.position.y=player.y+1.79+1.57*scale+(reduced?0:1.65*(1-ease((age-13.71)/.42)))
   }
   pose.updateMatrix()
   bodies.setMatrixAt(j,pose.matrix)
   lines.setMatrixAt(j,pose.matrix)
   head.position.set(0,1.56,.026)
   const cry=last||reduced?0:ease((age-11.36-.023*i)/1.12)
   head.rotation.set((1-nod)*.96-.71*cry+(last?-.13:.06),last?-turn:turn,.23*sin(i*1.76)+sway*3,'YXZ')
   head.updateMatrix();head.matrix.premultiply(pose.matrix)
   heads.setMatrixAt(j,head.matrix);straps.setMatrixAt(j,head.matrix);glint.setMatrixAt(j,head.matrix)
   j++
  }
  for(const mesh of group.children)mesh.instanceMatrix.needsUpdate=true
 }
 group.visible=false
 return {group,arrange,animate}
}

// Synthetic voices. Each breath has a slightly different pitch and pan.
// Envelopes renew on running game frames, so pausing never leaves a drone.
function choir(audio){
 const master=audio.createGain(),now=audio.currentTime,voices=[]
 master.gain.value=0;master.connect(audio.destination)
 for(let i=0;i<8;i++){
  const o=audio.createOscillator(),vowel=audio.createBiquadFilter(),pan=audio.createStereoPanner()
  o.type=i<2?'sine':'sawtooth'
  vowel.type=i<2?'lowpass':'bandpass'
  vowel.Q.value=i<2?.7:6
  pan.pan.value=.84*sin(i*3.7)
  o.connect(vowel).connect(pan).connect(master)
  o.start(now);voices.push({o,vowel})
 }
 return {
  tick(age,lid,power){
   const t=audio.currentTime
   master.gain.cancelScheduledValues(t)
   const breath=ease((age-5)/7)*(1-ease((age-12.94)/.31))
   const shut=1-ease((age-13.08)/.21)
   master.gain.setTargetAtTime((.024+.026*lid+.029*breath)*power*shut,t,.056)
   master.gain.setTargetAtTime(0,t+.21,.1)
   voices.forEach(({o,vowel},i)=>{
    const pitch=[55,55.8,110,111,165,164,220,233][i]
    o.frequency.setTargetAtTime(pitch*(1+.009*sin(i+age*2.8)-.27*lid+.17*ease((age-9)/5)),t,.058)
    vowel.frequency.setTargetAtTime(i<2?164:420+174*sin(age*1.33+i)+360*lid+530*breath,t,.09)
   })
  },
  stop(){
   const t=audio.currentTime
   master.gain.cancelScheduledValues(t);master.gain.setTargetAtTime(0,t,.035)
   for(const {o} of voices)o.stop(t+.24)
   voices[0].o.onended=()=>master.disconnect()
  }
 }
}

export function create(ctx){
 if(ctx.burnMode)return {update(){}}
 const {scene,shared,player,aperture}=ctx
 const crowd=patients(ctx.surfaces.lime)
 scene.add(crowd.group)
 const ward=observation(ctx)
 const machine=scene.getObjectByName('Sounder')
 let start=null,next=0,take=-1,stage=0,voices=null,stored=0
 function stop(){
  voices?.stop();voices=null;start=null;stage=0
  crowd.group.visible=false;aperture.z=0;shared.lid=0
 }
 return {update(s){
  const t=s.elapsed
  if(take!==s.take){stop();ward.hide();take=s.take;next=t+18}
  const busy=s.dead||s.won||s.top||shared.onStage()||machine?.visible||shared.indoors?.(player.x,player.z)
  if(busy){
   ward.hide()
   if(start!==null)stop()
   next=max(next,t+1.6)
   return
  }
  ward.update(s)
  if(t<next)return
  if(start===null){
   start=t;stored=0
   aperture.set(-sin(s.yaw),-cos(s.yaw),0,0)
  }
  const age=t-start
  if(age>18.3){stop();next=t+144+Math.random()*75;return}
  const f=censusFrame(age)
  shared.lid=s.reduced?0:f.lid
  aperture.z=f.power
  aperture.w=age
  if(f.stage!==stage){
   stage=f.stage
   crowd.arrange(ctx,stage,s.yaw)
   if(stage===5)ward.show(t,s.yaw)
   if(stage===5)ctx.record('Every window went dark at once. I was on the outside of the glass.')
  }
  if(stage>0&&stage<4&&stage!==stored&&age>cuts[stage-1]+.69){
   ctx.archive.capture=stage-1
   stored=stage
  }
  if(crowd.group.visible)crowd.animate(player,age,stage,s.reduced)
  if(s.muted){voices?.stop();voices=null}
  else{
   const audio=ctx.footAudio()
   if(!voices&&audio?.state==='running')voices=choir(audio)
   voices?.tick(age,f.lid,f.power)
  }
 }}
}
