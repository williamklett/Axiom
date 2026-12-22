// Twenty things written down by whoever was here before. Look at one from close by
// and it is read. Nothing here kills, blocks, moves the player or makes a sound.
//
//   localStorage 'axiom.lore'        JSON array of the ids found
//   localStorage 'axiom.lore.gates'  JSON array of the conditions already met
//
// Six are only there once you have earned them (when: below), and they arrive unseen.
// The three in the shack found: every take after that begins with TUNE.quiet more seconds of peace.
// The logic behind the words is design/21-lore-bible.md. The game never states it.
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as sites from './places.js'
import * as laws from './zones.js'
import {salt} from './salt.js'

export const TUNE={
 reach:2,               // metres, along the ground
 aim:.93,settle:.2,     // cosine of the angle to it, seconds of looking before it counts
 linger:1.2,fade:1,     // seconds the words stay after you look away, and take to come or go
 tally:3,               // seconds of "n / 20"
 unseen:9,              // a new one arrives no nearer than this, or behind you
 deaths:2,takes:4,      // conditions
 scare:.6,calm:.05,over:8, // threat that counts as hunted, as gone, and seconds alive after it
 quiet:20               // the shack's gift, on top of the usual 60 s
}

// at: metres east and south of the place. inside: the shack's own frame, height above the ground there, or above the ground at a second point (the table).
export const FRAGMENTS=[
 {id:'path',place:'shack',kind:'page',inside:[-1,-.35,.075],text:'Lamp out from 02.10. By 02.40 there were trees on the path. Nobody saw one move.'},
 {id:'tallies',place:'shack',kind:'plank',inside:[-.95,1.72,.06],text:'I cut one mark. I have the knife, and I cut one mark.'},
 {id:'oil',place:'shack',kind:'jar',inside:[1.74,-.7,.777,1.95,-1.02],text:'LAMP OIL. Not to be opened this side of the rim. Ask the lanterns.'},
 {id:'without',place:'The Bowl',kind:'tape',at:[-5,-7],when:'bowl',text:'We went down for him with lanterns. The last of us forgot hers, and walked out the other side.'},
 {id:'gulls',place:'slipway',kind:'page',at:[-3,-5],text:'Gulls all facing one patch of water, 19.40. Left the nets there and walked uphill.'},
 {id:'shone',place:'slipway',kind:'board',at:[3.5,-5],text:'Shone the lamp on the water to see what it was. It came to see what we were.'},
 {id:'rang',place:'slipway',kind:'tape',at:[-4,0],when:'bell',text:'Rang for the boat. They came from inland.'},
 {id:'hold',place:'trawler',kind:'tape',at:[5,-3],text:'HOLD, 11 MIN. It walks the deck. It stops at the hatch. It walks the deck.'},
 {id:'ran',place:'tower',kind:'page',at:[4,5],when:'hunted',text:'It ran exactly as well as the ground let it. Up here it could not stop. Neither could I.'},
 {id:'nails',place:'well',kind:'tape',at:[2.2,1.2],text:'Dropped a bag of nails in. Heard them land outside, a long way behind me.'},
 {id:'answer',place:'well',kind:'page',at:[-2,1.8],when:'lamp',text:'With the light gone, lower something that listens. It comes up having heard.'},
 {id:'fuse',place:'mast',kind:'jar',at:[2.4,3.2],text:'FUSES. Tried it with one. Tried it with three. It wants what neither side has.'},
 {id:'chair',place:'causeway',kind:'page',at:[2,-2],text:'The chair out there is closer. That is the second time I have been lost.'},
 {id:'cairn',place:'cairns',kind:'board',at:[2,1.6],when:'takes',text:'One heap for each of us. I built none of them and I recognise my hands.'},
 {id:'coats',place:'washing',kind:'page',at:[-2.4,2.4],text:'Five coats on the other line at noon. Four now. Whoever is waving, do not wave.'},
 {id:'post',place:'stakes',kind:'board',at:[-2,1.4],text:'Drove the last post Tuesday. There is one past it, still pale.'},
 {id:'white',place:'walls',kind:'page',at:[-2,-3],text:'The white stone has moved again. I watched it all night and it did not. It waits until I am new.'},
 {id:'faces',place:'The Head',kind:'page',at:[-4,2],text:'The stones up here have faces. Not one looks at the lighthouse. We thought that was rude, at first.'},
 {id:'height',place:'The Long Dune',kind:'board',at:[5.8,-5.5],when:'dune',text:'Every post on the ridge is cut to one height. I measured it against myself.'},
 {id:'mind',place:'The East Knolls',kind:'tape',at:[-2,-4],text:'Sat, and it came. Walked, and it came. The one who crossed could never settle on either.'}
]

const {sin,cos,hypot,PI,min,max,abs}=Math
const FOUND='axiom.lore',GATES='axiom.lore.gates'
const load=key=>{try{const a=JSON.parse(localStorage.getItem(key));return new Set(Array.isArray(a)?a:[])}catch{return new Set()}}
const save=(key,set)=>{try{localStorage.setItem(key,JSON.stringify([...set]))}catch{}}

export function create(ctx){
 const idle={update(){},items:[]}
 if(ctx.burnMode)return idle
 const {T,scene,ground,player,blockers=[],shared={}}=ctx
 const found=load(FOUND),gates=load(GATES)

 // ---------- where ----------
 const home=name=>name==='tower'?ctx.tower:
  (sites.PLACES??[]).find(p=>p?.name===name)??(laws.ZONES??[]).find(z=>z?.name===name)
 const pits=[] // living.js publishes its holes only as an attribute: x, z, radius
 scene.traverse(o=>{const p=o.geometry?.attributes?.aPit;if(p)for(let i=0;i<p.count;i++)pits.push([p.getX(i),p.getY(i),p.getZ(i)+.5])})
 const items=[]
 function clear(x,z){
  const y=ground(x,z)
  if(y<.5||max(abs(ground(x+.3,z)-y),abs(ground(x-.3,z)-y),abs(ground(x,z+.3)-y),abs(ground(x,z-.3)-y))>.17)return false
  for(const [a,b,r] of blockers)if(hypot(x-a,z-b)<r+.4)return false
  for(const [a,b,r] of pits)if(hypot(x-a,z-b)<r+.4)return false
  return !items.some(i=>hypot(x-i.x,z-i.z)<1)
 }
 for(const f of FRAGMENTS){
  const h=home(f.place)
  if(!h)continue
  let x,z,gx,gz,up=0,yaw=items.length*2.4
  if(f.inside){ // the shack stands turned by 1.1
   const [a,b,c,ta=a,tb=b]=f.inside,q=1.1
   x=h.x+a*cos(q)+b*sin(q);z=h.z-a*sin(q)+b*cos(q);up=c
   gx=h.x+ta*cos(q)+tb*sin(q);gz=h.z-ta*sin(q)+tb*cos(q)
   yaw=f.kind==='plank'?q+PI:q-PI/2
  }else{
   const x0=x=h.x+f.at[0],z0=z=h.z+f.at[1]
   for(let i=0;i<240&&!clear(x,z);i++){const r=.4*(1+(i/12|0)),a=i*PI/6;x=x0+r*cos(a);z=z0+r*sin(a)}
   if(!clear(x,z)){x=x0;z=z0}
   if(f.kind==='board')yaw=Math.atan2(h.x-x,h.z-z)+PI // read on the way in
  }
  items.push({f,x,z,gx:gx??x,gz:gz??z,y:0,floor:0,up,yaw,eye:f.kind==='board'?.52:.06,out:!f.when||gates.has(f.when)||found.has(f.id),mesh:null,slot:0})
 }

 // ---------- what: five small things, one draw each ----------
 // dark on purpose: they are read by torch at arm's length, and pale things burn out there
 const IVORY=0x857c67,WOOD=0x463e34,STONE=0x5c5c57,RUST=0x5a3423,DARK=0x1d2022,INK=0x16171c,CUT=0xa08e6c
 const paint=new T.Color(),turn=new T.Euler(),m4=new T.Matrix4()
 // type: 0 wood, 1 metal, 2 stone, 3 plain (see salt.js)
 function part(geo,color,type,x=0,y=0,z=0,rx=0,ry=0,rz=0){
  const g=geo.index?geo.toNonIndexed():geo
  g.applyMatrix4(m4.makeRotationFromEuler(turn.set(rx,ry,rz,'YXZ')).setPosition(x,y,z))
  const a=g.attributes.position,n=g.attributes.normal,c=paint.set(color)
  const uv=new Float32Array(a.count*2),rgb=new Float32Array(a.count*3),fin=new Float32Array(a.count*2)
  for(let i=0;i<a.count;i++){
   const flat=abs(n.getY(i))>.6
   uv[2*i]=flat?a.getZ(i):a.getY(i);uv[2*i+1]=a.getX(i)
   const k=.86+.14*sin(a.getX(i)*31+a.getZ(i)*23) // handled at one end more than the other
   rgb[3*i]=c.r*k;rgb[3*i+1]=c.g*k;rgb[3*i+2]=c.b*k
   fin[2*i]=type;fin[2*i+1]=.34
  }
  const out=new T.BufferGeometry()
  out.setAttribute('position',a);out.setAttribute('normal',n)
  out.setAttribute('uv',new T.BufferAttribute(uv,2));out.setAttribute('color',new T.BufferAttribute(rgb,3))
  out.setAttribute('finish',new T.BufferAttribute(fin,2))
  return out
 }
 const box=(w,h,d,...rest)=>part(new T.BoxGeometry(w,h,d),...rest)
 function pebble(w,h,d,...rest){
  const g=new T.IcosahedronGeometry(1,1),a=g.attributes.position
  for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),k=1+.13*sin(x*5+z*3)+.09*sin(y*7+x*2);a.setXYZ(i,x*k*w,y*k*h,z*k*d)}
  g.computeVertexNormals();return part(g,STONE,2,...rest)
 }
 // A sheet that has been wet and dried: corners up, middle down.
 const curl=(x,z)=>.007+.32*(x*x)+.22*max(0,z)*max(0,z)+.004*sin(x*38+z*21)
 function sheet(w,d,color,x0=0,z0=0,lift=0,nx=5,nz=7){
  const g=new T.PlaneGeometry(w,d,nx,nz).rotateX(-PI/2),a=g.attributes.position
  for(let i=0;i<a.count;i++){const x=a.getX(i)+x0,z=a.getZ(i)+z0;a.setXYZ(i,x,curl(x,z)+lift,z)}
  g.computeVertexNormals();return part(g,color,3)
 }
 const strokes=(n,make)=>Array.from({length:n},(_,i)=>make(i,.5+.5*sin(i*7.3+1)))
 const plank=(y,tilt)=>[
  box(.5,.17,.024,WOOD,0,0,y,0,tilt),
  ...strokes(3,(r,k)=>strokes(6,(i,q)=>{ // three cut lines, in the plank's own plane
   const u=-.19+i*.072+.008*k,v=.048-r*.046
   return box(.012+.03*q,.0045,.004,CUT,3,u,y+v*cos(tilt)-.013*sin(tilt),.013*cos(tilt)+v*sin(tilt),tilt,0,.3*(q-.5))
  })).flat()]
 const kinds={
  page:()=>[sheet(.22,.3,IVORY),...strokes(9,(i,k)=>sheet(.09+.075*k,.0045,INK,-.04+.037*k,-.075+i*.022,.0016,5,1)),
   pebble(.062,.034,.046,.035,.035,-.122,0,.7)],
  tape:()=>[pebble(.19,.05,.15,0,.012,0),
   box(.128,.018,.081,DARK,3,0,.07,0,.05,.35),box(.108,.002,.05,IVORY,3,0,.08,-.006,.05,.35),
   ...[-1,1].map(e=>part(new T.CylinderGeometry(.0085,.0085,.004,8),DARK,3,.024*e*cos(.35),.081,-.024*e*sin(.35))),
   ...strokes(2,(i,k)=>box(.05+.03*k,.0015,.004,INK,3,-.01,.0818,-.024+i*.007,.05,.35)),
   // a little of it has come out
   ...strokes(9,(i,k)=>box(.034,.004,.0012,0x33241d,3,.07+.026*i,.052-.0048*i,.05+.035*sin(i*.9),0,-cos(i*.9)*.85,.1*k))],
  board:()=>[box(.052,1,.045,WOOD,0,0,.18,-.036,-.05,0,.03),...plank(.52,-.14),
   ...[-.03,.03].map(y=>box(.012,.012,.008,RUST,1,0,.52+y,.018))],
  plank:()=>plank(.09,-.2),
  jar:()=>[part(new T.CylinderGeometry(.043,.04,.115,12),0x38443f,1,0,.058),part(new T.CylinderGeometry(.045,.045,.018,12),0x3b3029,1,0,.123),
   part(new T.CylinderGeometry(.0445,.0425,.062,8,1,true,-1.15,2.3),IVORY,3,0,.057),
   ...strokes(4,(i,k)=>part(new T.CylinderGeometry(.0455,.0455,.003,5,1,true,-.8+.2*k,1.2+.3*k),INK,3,0,.078-i*.012))]
 }
 const grain=ctx.surfaces?.lime,meshes=[]
 const material=grain?salt(T,grain,ctx.surfaces):new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide})
 const at=new T.Vector3(),spin=new T.Quaternion(),lean=new T.Quaternion(),size=new T.Vector3(),normal=new T.Vector3()
 const UP=new T.Vector3(0,1,0),SIDE=new T.Vector3(1,0,0),pose=new T.Matrix4()
 function put(i){
  const y=ground(i.gx,i.gz);i.y=y+i.up;i.floor=y
  spin.setFromAxisAngle(UP,i.yaw)
  if(i.f.kind==='page'||!i.f.inside&&i.f.kind!=='board'){ // lie with the slope
   normal.set(ground(i.x-.2,i.z)-ground(i.x+.2,i.z),.4,ground(i.x,i.z-.2)-ground(i.x,i.z+.2)).normalize()
   spin.premultiply(lean.setFromUnitVectors(UP,normal))
  }
  if(i.f.kind==='jar'&&!i.f.inside){spin.multiply(lean.setFromAxisAngle(SIDE,-PI/2));i.y+=.038} // fallen over, label up
  i.mesh.setMatrixAt(i.slot,pose.compose(at.set(i.x,i.y,i.z),spin,size.setScalar(i.out?1:1e-4)))
  i.mesh.instanceMatrix.needsUpdate=true
 }
 for(const kind in kinds){
  const mine=items.filter(i=>i.f.kind===kind)
  if(!mine.length)continue
  const mesh=new T.InstancedMesh(mergeGeometries(kinds[kind]()),material,mine.length)
  mesh.name='lore '+kind;mesh.receiveShadow=true;mesh.frustumCulled=false
  mine.forEach((i,n)=>{i.mesh=mesh;i.slot=n;put(i)})
  scene.add(mesh);meshes.push(mesh)
 }
 for(const i of items)if(i.out&&!i.f.inside)ctx.contact?.(i.x,i.z,.42,.45)
 { // no grass through the paper
  const g=ctx.sedge?.instanceMatrix
  if(g){
   const a=g.array
   for(let n=0;n<ctx.sedge.count;n++)if(items.some(i=>hypot(a[16*n+12]-i.x,a[16*n+14]-i.z)<.42))a.fill(0,16*n,16*n+11)
   g.needsUpdate=true
  }
 }

 // ---------- the words ----------
 const style=document.createElement('style')
 style.textContent=`#lore,#lore-count{position:fixed;pointer-events:none;opacity:0;transition:opacity ${TUNE.fade}s ease;font-family:monospace}
#lore{left:50%;bottom:24%;width:min(54ch,92vw);transform:translateX(-50%);padding:1.1em 2.6em;text-align:center;font-size:14px;line-height:1.7;color:#ece5cf;text-shadow:0 0 5px #000,0 1px 2px #000;background:radial-gradient(closest-side,#000a,#0006 60%,#0000)}
#lore-count{left:0;width:100%;bottom:calc(25% - 2.4em);text-align:center;font-size:11px;letter-spacing:.18em;color:#e2dcc8;text-shadow:0 0 4px #000,0 0 4px #000}
body:is(.clean,.islet-eye) :is(#lore,#lore-count),body:has(dialog[open]) :is(#lore,#lore-count){display:none}`
 const words=document.createElement('div'),count=document.createElement('div')
 words.id='lore';count.id='lore-count'
 document.head.append(style);document.body.append(words,count)
 let shown=null,lit=false,until=0,free=0,tally=0,counting=false
 function light(on,now){if(on===lit)return;lit=on;words.style.opacity=on?'1':'0';if(!on)free=now+TUNE.fade}
 function read(item,now,done){
  if(done||(item&&item!==shown&&lit))return light(false,now) // let the last one go first
  if(item){
   if(item!==shown){if(now<free)return;shown=item;words.textContent=item.f.text}
   until=now+TUNE.linger;light(true,now)
  }else if(now>until)light(false,now)
 }

 // ---------- what has been earned ----------
 let take=null,wasDead=false,gaze=0,looked=null,walk=0,scared=false,calm=0
 const died=[0,0,0,0],WHERE={bowl:1,dune:2}
 function earn(name){
  if(gates.has(name))return
  gates.add(name);save(GATES,gates)
 }
 function watch(s,dead){
  if(dead&&!wasDead){
   const z=laws.zoneAt?.(player.x,player.z)??-1
   if(z>=0)died[z]++
   if(died[WHERE.bowl]>=TUNE.deaths)earn('bowl')
   if(died[WHERE.dune]>=TUNE.deaths)earn('dune')
  }
  wasDead=dead
  if(dead){scared=false;calm=0}
  else if(shared.threat>=TUNE.scare){scared=true;calm=0}
  else if(scared&&shared.threat<=TUNE.calm&&(calm+=s.dt)>TUNE.over){scared=false;earn('hunted')}
  if(shared.lampFailed)earn('lamp')
  if(shared.bell)earn('bell')
  if(s.take>=TUNE.takes)earn('takes')
 }
 const shack=items.filter(i=>i.f.place==='shack')

 return {items,meshes, // for tests
  update(s){
   const dead=s.dead>0,now=s.elapsed,away=dead||s.top||!!ctx.inStack?.() // inStack: in the other city, not here
   watch(s,dead)
   if(s.take!==take){
    take=s.take
    // index.js has just set the usual truce. Whoever has read the shack gets a little more of it.
    if(shack.length&&shack.every(i=>found.has(i.f.id)))shared.safeUntil=max(shared.safeUntil||0,now+60+TUNE.quiet)
   }
   // The ground can shift, so look at one of them each frame.
   const one=items[walk=(walk+1)%items.length]
   if(one&&abs(ground(one.gx,one.gz)-one.floor)>.015)put(one)

   const cp=cos(s.pitch),fx=-sin(s.yaw)*cp,fy=sin(s.pitch),fz=-cos(s.yaw)*cp
   let best=null,most=TUNE.aim
   for(const i of items){
    const dx=i.x-player.x,dz=i.z-player.z,d=hypot(dx,dz)
    if(!i.out){
     if(gates.has(i.f.when)&&(dead||d>TUNE.unseen&&dx*fx+dz*fz<0||d>45)){i.out=true;put(i)}
     continue
    }
    if(d>TUNE.reach||i.f.inside&&shared.indoors&&!shared.indoors(player.x,player.z))continue
    const dy=i.y+i.eye-player.y-1.61,k=(dx*fx+dy*fy+dz*fz)/(hypot(d,dy)||1)
    if(k>most){most=k;best=i}
   }
   if(away)best=null
   gaze=best&&best===looked?gaze+s.dt:0;looked=best
   const reading=gaze>=TUNE.settle?best:null
   read(reading,now,away)
   if(reading&&reading===shown&&lit&&!found.has(reading.f.id)){
    found.add(reading.f.id);save(FOUND,found)
    count.textContent=min(found.size,FRAGMENTS.length)+' / '+FRAGMENTS.length
    count.style.opacity='1';counting=true;tally=now+TUNE.tally
   }
   if(counting&&(now>tally||dead)){counting=false;count.style.opacity='0'}
  }}
}
