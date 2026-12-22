// Rare events nobody explains. Each take rolls every event below on its own odds, keeps two at
// most, and plays them one at a time, far apart, only when the island is quiet. Whatever can change
// changes behind the player's back: they find the result, never the act. Nothing here kills, says
// anything, or stays: every event puts back exactly what it touched, also when the take ends.
//
// To test one: open index.html#weird=<name> (names are in EVENTS). It starts 5 s into every take.
//
// This module moves the player through `door`, and into `pit` (living.js carries them on from there).
// ctx.shared.seaGone (0..1) is written while `sea` runs: how silent the sea should be. The sound of
// the sea belongs to other modules; one that plays it can multiply its level by 1-seaGone.
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {salt} from './salt.js'
import * as sites from './places.js'
import * as laws from './zones.js'
import * as living from './living.js'
const {sin,cos,tan,atan,atan2,asin,acos,hypot,abs,min,max,floor,round,sqrt,sign,PI,random}=Math,TAU=2*PI

// Seconds and metres. An event's odds are one in `odds` per take.
export const EVENTS=[
 {name:'lighthouse',odds:10,line:'The tower is gone. Its door still stands, and its light still turns.'},
 {name:'twin',odds:12,line:'A second tower, dark, far out on the water, until you look away.'},
 {name:'trees',odds:9,line:'Every tree nearby is a step closer. Three times.'},
 {name:'sea',odds:12,line:'The sea lies down flat and stops.'},
 {name:'prints',odds:8,line:'Your own wet footprints end at your heels, from a way you never walked.'},
 {name:'horizon',odds:10,line:'The end of the world comes in to half the distance.'},
 {name:'facing',odds:9,line:'All the litter on the beach is turned toward you.'},
 {name:'door',odds:12,line:'An indoor door stands open on the sand. It leads to another one.'},
 {name:'sky',odds:13,line:'The rain stops where it is, and hangs.'},
 {name:'torch',odds:8,line:'A second torch, like yours, sweeps the ground from behind you.'},
 {name:'leaving',odds:10,line:'The litter goes down to the water, a little whenever you look away.'},
 {name:'pit',odds:14,line:'A clean round hole with a rope in it. It lets you out of another one.'},
 {name:'eye',odds:10,line:'Behind the cloud something enormous is watching you.'},
 {name:'knot',odds:8,line:'One tree has an eye.'}
]
export const TUNE={
 first:[90,210],gap:[90,200],most:2,       // start of the first event; quiet after it; events per take
 litter:42,
 calm:8,threat:.3,retry:1.5,patience:120,  // quiet needed; how long an event looks for a place before giving up
 force:5,                                  // #weird=<name>
 lighthouse:{stare:6,most:90},
 twin:{unseen:30,from:45,to:100,ring:86,most:150},
 trees:{reach:30,step:[1,2],every:20,steps:3,back:70,near:3.5},
 sea:{flat:40,ease:6,drop:.32},
 prints:{ago:60,stride:.7,most:90,relay:1.2,dry:25},
 horizon:{close:30,stay:60,open:12,thick:2,shell:55},
 facing:{time:80,within:35,fewest:4},
 door:{near:14,far:22,wide:.43,most:150,to:[28,75],lost:45},
 sky:{hang:12,resume:5,more:7},
 torch:{time:4,behind:3.4,bright:2.4},
 leaving:{step:.5,within:40,fewest:4,pause:.7,rush:70,look:4,most:170,gap:.85},
 pit:{near:12,far:20,r:[1.25,2],most:150,fall:1.5,dark:1.1,wake:2.6},
 eye:{rise:20,lag:3,stare:10,most:[120,180],fade:8,blink:2.6,up:.84,half:.38,far:195},
 knot:{near:12,far:25,high:1.58,shut:3,open:8,blink:5,most:[120,180]}
}
const clamp=(v,a=0,b=1)=>max(a,min(b,v)),mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const lcg=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const between=([a,b],r=random)=>a+(b-a)*r()
const wrap=a=>atan2(sin(a),cos(a))
const WOOD=0,IRON=1,STONE=2,PLAIN=3          // surfaces known to salt.js

export function create(ctx){
 if(ctx.burnMode)return {update(){}}
 const {T,scene,cam,ground,player,torch,blockers,relays,door,tower}=ctx
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),spawn={x:0,z:32}
 const rnd=lcg(60607),session=floor(random()*1e9)
 let now=0,dt=0,yaw=0,loc=0                  // copied from s each frame

 // ---------- The base island, found by what it is made of. Anything missing only rules out its events. ----------
 const kids=scene.children,hexed=h=>kids.filter(o=>o.isMesh&&!o.isInstancedMesh&&o.material?.color?.getHex()===h&&o.material.map)
 const biggest=list=>list.sort((a,b)=>b.geometry.attributes.position.count-a.geometry.attributes.position.count)[0]
 const sandMesh=kids.find(o=>o.isMesh&&o.material?.isMeshPhongMaterial&&o.material.vertexColors&&o.material.map&&o.geometry.attributes.position.count===377*377)
 const barkMesh=biggest(hexed(0xada69a)),rockMesh=biggest(hexed(0x585854))
 const sea=kids.find(o=>o.isMesh&&o.material?.uniforms?.bed&&o.material.uniforms.time)
 const rain=kids.find(o=>o.isLineSegments&&o.material.color?.getHex()===0xb1b6b5)
 const mouth=kids.find(o=>o.geometry?.attributes.aPit)   // the pits of living.js: their places and their shader
 const own=[]                                              // every mesh of ours. Hidden until an event wants it.
 const pits=[]                                            // they come and go, so look again before placing anything
 function findPits(){
  pits.length=0
  for(const o of kids){
   const a=o.visible&&!own.includes(o)&&o.geometry?.attributes.aPit;if(!a)continue
   for(let i=0;i<a.count;i++)if(!pits.some(p=>p[0]===a.getX(i)&&p[1]===a.getY(i)))pits.push([a.getX(i),a.getY(i),a.getZ(i)])
  }
 }

 // ---------- Ground ----------
 const grid=sandMesh?.geometry.attributes.position
 function land(x,z){                                       // the triangles that are drawn, not the ideal surface
  const a=188+x*2,b=188+z*2,i=floor(a),j=floor(b)
  if(!grid||i<0||j<0||i>=376||j>=376)return ground(x,z)
  const u=a-i,v=b-j,k=j*377+i
  return u+v<=1?grid.getY(k)*(1-u-v)+grid.getY(k+1)*u+grid.getY(k+377)*v:
   grid.getY(k+378)*(u+v-1)+grid.getY(k+1)*(1-v)+grid.getY(k+377)*(1-u)
 }
 const stony=new Set(),cell=(x,z)=>floor(x*2+400)*1000+floor(z*2+400)
 if(rockMesh){const p=rockMesh.geometry.attributes.position.array;for(let i=0;i<p.length;i+=3)if(p[i+1]>ground(p[i],p[i+2])+.1)stony.add(cell(p[i],p[i+2]))}
 // Open, dry, fairly level ground that belongs to nobody.
 function clear(x,z,pad,low=.6,level=.45){
  if(ground(x,z)<low)return false
  for(const b of blockers)if(hypot(x-b[0],z-b[1])<b[2]+pad)return false
  for(const p of sites.PLACES??[])if(hypot(x-p.x,z-p.z)<(p.r||3)+pad)return false
  for(const h of ctx.shared?.hides??[])if(hypot(x-h.x,z-h.z)<h.r+pad)return false
  for(const p of pits)if(hypot(x-p[0],z-p[1])<p[2]+pad+.6)return false
  for(const o of relays)if(hypot(x-o.x,z-o.z)<pad+4)return false
  if(hypot(x-door.x,z-door.z)<pad+5||hypot((x-1.25)/(5.6+pad),(z-23.5)/(9.4+pad))<1)return false   // the tide pool
  for(let a=x-pad;a<=x+pad+.01;a+=.5)for(let b=z-pad;b<=z+pad+.01;b+=.5)if(stony.has(cell(a,b)))return false
  let lo=99,hi=-99
  for(let i=0;i<8;i++){const y=land(x+pad*cos(i*PI/4),z+pad*sin(i*PI/4));lo=min(lo,y);hi=max(hi,y)}
  return hi-lo<level*max(1,pad)
 }

 // ---------- What the player can see ----------
 let sy=0,cy=1,sp=0,cp=1,tanV=.6,tanH=1,half=.9
 const lastSeen=new Float32Array(36)                       // when each 10 degrees of the compass was last on screen
 function aim(s){
  sy=sin(s.yaw);cy=cos(s.yaw);sp=sin(s.pitch);cp=cos(s.pitch)
  tanV=tan((cam.fov||61)*PI/360);tanH=tanV*(cam.aspect||1.8)
  const open=cp-tanV*abs(sp);half=open>.05?atan(tanH/open):PI    // looking up or down widens the view
  for(let i=0;i<36;i++)if(abs(wrap(i*PI/18-yaw))<half+.09)lastSeen[i]=now
 }
 function sees(x,y,z,r){                                   // a ball
  const dx=x-player.x,dy=y-player.y-1.61,dz=z-player.z,f=-dx*sy-dz*cy,depth=f*cp+dy*sp,k=r*1.35
  return depth>-r&&abs(dx*cy-dz*sy)<max(0,depth)*tanH+k&&abs(dy*cp-f*sp)<max(0,depth)*tanV+k
 }
 const bearing=(x,z)=>atan2(player.x-x,player.z-z)          // the yaw that faces (x,z)
 const off=(x,z)=>hypot(x-player.x,z-player.z)
 const seesTall=(x,z,r)=>abs(wrap(bearing(x,z)-yaw))<half+asin(min(1,r/max(.01,off(x,z))))+.06
 const looksAt=(x,z,within)=>abs(wrap(bearing(x,z)-yaw))<within

 // ---------- Where the player has been, twice a second for over a minute ----------
 const N=150,pastX=new Float32Array(N),pastZ=new Float32Array(N);let pastN=0,pastAt=0
 function remember(){if(now<pastAt)return;pastAt=now+.5;pastX[pastN%N]=player.x;pastZ[pastN%N]=player.z;pastN++}
 const past=ago=>(pastN-1-clamp(round(ago*2),0,min(N,pastN)-1)+N)%N
 // Where they are probably going: the way they have been walking, or else the next thing to do.
 function heading(){
  const i=past(8),dx=player.x-pastX[i],dz=player.z-pastZ[i]
  if(hypot(dx,dz)>4)return atan2(-dx,-dz)
  let to=door,d=99;for(const r of relays)if(!r.on&&off(r.x,r.z)<d){d=off(r.x,r.z);to=r}
  return bearing(to.x,to.z)
 }
 // A free, unseen spot, as nearly ahead of the player as can be had.
 function spot(near,far,pad,tall,ok){
  findPits();let best=null,least=PI;const h=heading()
  for(let i=0;i<70;i++){
   const a=h+(random()-.5)*TAU*min(1,.25+i/50),d=near+(far-near)*random(),x=player.x-sin(a)*d,z=player.z-cos(a)*d
   const w=abs(wrap(a-h))
   if(w<least&&!sees(x,ground(x,z)+tall/2,z,tall/2+pad)&&clear(x,z,pad)&&(!ok||ok(x,z))){least=w;best={x,z}}
  }
  return best
 }

 // ---------- Our own things, in the surfaces the art team gave the ruins ----------
 const grain=(()=>{
  const n=64,d=new Uint8Array(n*n*4),g=Float32Array.from({length:256},rnd),at=(i,j)=>g[(i&15)+(j&15)*16]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   let v=0;for(const [k,w] of [[4,.6],[2,.4]]){const x=i/k,y=j/k,a=floor(x),b=floor(y),u=x-a,t=y-b;v+=w*mix(mix(at(a,b),at(a+1,b),u),mix(at(a,b+1),at(a+1,b+1),u),t)}
   d.fill(255*(.45+.55*v),4*(i+j*n),4*(i+j*n)+3);d[4*(i+j*n)+3]=255
  }
  const t=new T.DataTexture(d,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t
 })()
 const worn=salt(T,grain,ctx.surfaces),bark=barkMesh?.material??worn,paint=new T.Color(),m4=new T.Matrix4(),turn=new T.Quaternion(),euler=new T.Euler(),one=V(1,1,1)
 // Give a geometry what salt.js wants: metres for uv, a surface, a colour, and height above the sand.
 function surface(geo,color,type,dry){
  const g=geo.index?geo.toNonIndexed():geo,p=g.attributes.position,n=g.attributes.normal,c=p.count
  const uv=new Float32Array(c*2),rgb=new Float32Array(c*3),fin=new Float32Array(c*2);paint.set(color)
  for(let i=0;i<c;i+=3){
   const ax=abs(n.getX(i)+n.getX(i+1)+n.getX(i+2)),ay=abs(n.getY(i)+n.getY(i+1)+n.getY(i+2)),az=abs(n.getZ(i)+n.getZ(i+1)+n.getZ(i+2))
   for(let k=i;k<i+3;k++){
    const x=p.getX(k),y=p.getY(k),z=p.getZ(k)
    uv[2*k]=ax>ay&&ax>az?z:x;uv[2*k+1]=ay>=ax&&ay>=az?z:y
    fin[2*k]=type;fin[2*k+1]=dry?1:y+.12;const f=dry?1:.55+.45*clamp(y/.5)
    rgb[3*k]=paint.r*f;rgb[3*k+1]=paint.g*f;rgb[3*k+2]=paint.b*f
   }
  }
  const out=new T.BufferGeometry()
  for(const [k,a,s] of [['position',p.array,3],['normal',n.array,3],['uv',uv,2],['color',rgb,3],['finish',fin,2]])out.setAttribute(k,new T.BufferAttribute(a.slice(0,c*s),s))
  return out
 }
 function kit(){
  const parts=[]
  return {put(geo,color,type,[x=0,y=0,z=0]=[],[a=0,b=0,c=0]=[],dry){
    geo.applyMatrix4(m4.compose(V(x,y,z),turn.setFromEuler(euler.set(a,b,c,'YXZ')),one));parts.push(surface(geo,color,type,dry));return this},
   geo:()=>mergeGeometries(parts)}
 }
 function mesh(g,m,o={}){const e=new T.Mesh(g,m);Object.assign(e,o);own.push(e);scene.add(e);return e}
 const box=(w,h,d)=>new T.BoxGeometry(w,h,d),rod=(r,h,b=r,n=10)=>new T.CylinderGeometry(r,b,h,n)

 // One black sheet over the picture, under the captions. Only `door` and `pit` use it, slowly.
 const sheet=document.createElement('div');let dark=0
 sheet.style.cssText='position:fixed;inset:0;pointer-events:none;background:#000;opacity:0'
 {const film=document.getElementById('film');film?.after?film.after(sheet):document.body.append(sheet)}
 const dim=v=>{v=clamp(v);if(abs(v-dark)>.003||v!==dark&&(v===0||v===1)){dark=v;sheet.style.opacity=v}}

 // ---------- Vegetation that island.js rewrites as the player moves (Fronds, Corollas) ----------
 // Corrected just before each draw, from a copy, so it can be put back as it was.
 let hole=null,wild=null,wildDirty=false
 const tips=new Map()                                      // crown position -> tree
 const tipKey=(x,z)=>round(x*20)*16384+round(z*20)
 function tipOf(x,z){
  for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const t=tips.get(tipKey(x+a*.05,z+b*.05));if(t)return t}
  return null
 }
 let wildOn=false
 function fixWild(){
  if(!wildOn)return
  wild??=kids.filter(o=>o.isInstancedMesh&&(o.name==='Fronds'||o.name==='Corollas')).map(o=>({o,copy:new Float32Array(o.instanceMatrix.array.length),v:-1,n:0}))
  for(const w of wild){
   const m=w.o.instanceMatrix,a=m.array
   if(m.version!==w.v){w.n=w.o.count;for(let i=0;i<w.n*16;i++)w.copy[i]=a[i]}
   else if(wildDirty)for(let i=0;i<w.n*16;i++)a[i]=w.copy[i]
   else continue
   for(let i=0;i<w.n*16;i+=16){
    const x=a[i+12],z=a[i+14]
    if(hole&&hypot(x-hole.x,z-hole.z)<hole.r+.35){for(let k=0;k<11;k++)a[i+k]=0;continue}
    if(moved){const t=tipOf(x,z);if(t&&(t.dx||t.dz)){a[i+12]+=t.dx;a[i+13]+=t.dy;a[i+14]+=t.dz}}
   }
   m.needsUpdate=true;w.v=m.version
  }
  wildDirty=false
 }
 function freeWild(){                                       // undo, unless island.js has rewritten it since
  if(wild)for(const w of wild){const m=w.o.instanceMatrix;if(m.version===w.v){m.array.set(w.copy.subarray(0,w.n*16));m.needsUpdate=true}w.v=-1}
  wildOn=false
 }
 const before=scene.onBeforeRender
 scene.onBeforeRender=function(...a){before.apply(this,a);fixWild()}

 // ============================================================ 1. THE LIGHTHOUSE IS GONE
 // Only .visible is touched. The walls stay solid, the door keeps working.
 function towerParts(){
  const out=[]
  for(const o of kids)if(o.isMesh&&!o.isInstancedMesh&&hypot(o.position.x-tower.x,o.position.z-tower.z)<4.5&&o.position.y>tower.h-1&&!own.includes(o))out.push(o)
  return out
 }
 const isBeam=o=>o.material?.blending===T.AdditiveBlending
 const isDoor=o=>o.position.z>tower.z+3&&abs(o.position.x-tower.x)<1.3&&o.position.y<tower.h+3.2&&!!(o.material.map||o.material.isMeshBasicMaterial)
 const lighthouse=(()=>{
  let gone=[],beam=null,sweep=null,looked=0
  return {
   start(s){
    if(s.top||off(tower.x,tower.z)<6||seesTall(tower.x,tower.z,6.5))return false
    const parts=towerParts();beam=parts.find(isBeam)
    if(parts.length<20||!parts.some(isDoor))return false
    gone=parts.filter(o=>o.visible&&!isBeam(o)&&!isDoor(o));for(const o of gone)o.visible=false
    if(beam){sweep??=mesh(beam.geometry,beam.material);sweep.visible=true}
    looked=0;return true
   },
   tick(s,t){
    if(s.top)return true
    if(sweep&&beam){sweep.position.copy(beam.position);sweep.rotation.y=now*.49;sweep.visible=!beam.visible}
    if(looksAt(tower.x,tower.z,.35)&&off(tower.x,tower.z)<75)looked+=dt
    return (looked>TUNE.lighthouse.stare||t>TUNE.lighthouse.most)&&!seesTall(tower.x,tower.z,6.5)
   },
   stop(){for(const o of gone)o.visible=true;gone=[];if(sweep)sweep.visible=false}
  }
 })()

 // ============================================================ 2. TWO LIGHTHOUSES
 const twin=(()=>{
  let copy=null,seen=false,x=0,z=0
  function build(){                                         // everything the real one is made of, in one mesh
   const parts=[],q=new T.Matrix4().makeTranslation(-tower.x,-tower.h,-tower.z)
   for(const o of towerParts()){
    o.updateMatrixWorld(true)
    if(!isBeam(o)&&(o.material.map||o.material.isMeshBasicMaterial))o.traverse(e=>{
     if(!e.isMesh||!e.geometry.attributes.normal)return
     const lit=e.material.isMeshBasicMaterial,c=lit?0x0b0c0d:e.material.color
     parts.push(surface((e.geometry.index?e.geometry.toNonIndexed():e.geometry.clone()).applyMatrix4(m4.multiplyMatrices(q,e.matrixWorld)),c,paint.set(c).r>.3?STONE:IRON,true))
    })
   }
   return parts.length>20?mergeGeometries(parts):null
  }
  return {
   start(){
    const C=TUNE.twin,first=floor(random()*36)
    for(let k=0;k<36;k++){
     const i=(first+k*7)%36,a=i*PI/18
     if(min(now-lastSeen[i],now-lastSeen[(i+1)%36],now-lastSeen[(i+35)%36])<C.unseen)continue
     for(let d=C.from;d<C.to;d+=4){
      x=player.x-sin(a)*d;z=player.z-cos(a)*d
      if(hypot(x,z)>C.ring)break
      if(ground(x,z)>-.8||seesTall(x,z,4))continue
      const g=build();if(!g)return false
      if(copy){copy.geometry.dispose();copy.geometry=g}else copy=mesh(g,worn)
      copy.position.set(x,-.7,z);copy.rotation.y=atan2(player.x-x,player.z-z)+.5;copy.visible=true
      seen=false;return true
     }
    }
    return false
   },
   tick(s,t){
    const v=seesTall(x,z,4);if(v&&!seesTall(x,z,-3))return false
    if(v){seen=true;return false}
    return seen||t>TUNE.twin.most
   },
   stop(){if(copy){copy.visible=false;copy.geometry.dispose()}}
  }
 })()

 // ============================================================ 3. THE TREES HAVE MOVED
 // island.js merges every tree into one mesh, limb after limb: 15 limbs and later 6 roots each.
 // Read them back, and a single tree can be shifted by moving its own vertices.
 let moved=false,woods
 function forest(){
  if(woods!==undefined)return woods
  woods=null
  const g=barkMesh?.geometry,uv=g?.attributes.uv,p=g?.attributes.position
  if(!uv||g.index)return null
  const limbs=[]
  for(let o=0;o<p.count;){const w=uv.getX(o+2)-uv.getX(o),n=abs(w-1/9)<.01?432:abs(w-.2)<.01?120:0;if(!n)return null;limbs.push([o,n]);o+=n}
  const count=limbs.length/21,posts=blockers.filter(b=>b[2]===.32)
  if(count%1||posts.length<count)return null
  const list=[]
  for(let i=0;i<count;i++){
   const run=limbs.slice(15*i,15*i+15),roots=limbs.slice(15*count+6*i,15*count+6*i+6),b=posts[i],end=a=>a[a.length-1][0]+a[a.length-1][1]
   if(hypot(p.getX(run[0][0])-b[0],p.getZ(run[0][0])-b[1])>.8)return null
   const t={x:b[0],z:b[1],b,runs:[[run[0][0],end(run)-run[0][0]],[roots[0][0],end(roots)-roots[0][0]]],trunk:run[0],dx:0,dy:0,dz:0,k:0,leaves:[],base:null}
   for(const [o,n] of run){
    let x=0,z=0,c=0;for(let j=o;j<o+n;j++)if(uv.getY(j)>.99){x+=p.getX(j);z+=p.getZ(j);c++}
    if(c)tips.set(tipKey(x/c,z/c),t)
   }
   list.push(t)
  }
  const a=ctx.scrub?.instanceMatrix.array
  if(a)for(let i=0;i<ctx.scrub.count;i++)tipOf(a[16*i+12],a[16*i+14])?.leaves.push([16*i+12,a[16*i+12],a[16*i+13],a[16*i+14]])
  return woods=list
 }
 function shift(t,dx,dz){                                   // from where it grew; (0,0) is exactly home
  const p=barkMesh.geometry.attributes.position,a=p.array
  t.base??=t.runs.map(([o,n])=>a.slice(3*o,3*(o+n)))
  t.dx=dx;t.dz=dz;t.dy=dx||dz?ground(t.x+dx,t.z+dz)-ground(t.x,t.z):0
  t.runs.forEach(([o,n],r)=>{
   const b=t.base[r];for(let i=0;i<b.length;i+=3){a[3*o+i]=b[i]+t.dx;a[3*o+i+1]=b[i+1]+t.dy;a[3*o+i+2]=b[i+2]+t.dz}
   p.addUpdateRange(3*o,3*n)
  })
  p.needsUpdate=true
  if(t.leaves.length){const l=ctx.scrub.instanceMatrix;for(const [i,x,y,z] of t.leaves){l.array[i]=x+t.dx;l.array[i+1]=y+t.dy;l.array[i+2]=z+t.dz}l.needsUpdate=true}
  t.b[0]=t.x+dx;t.b[1]=t.z+dz;wildDirty=true
 }
 const trees=(()=>{
  const C=TUNE.trees;let near=[]
  return {
   start(){
    if(!forest())return false
    near=woods.filter(t=>off(t.x,t.z)<C.reach&&off(t.x,t.z)>C.near+1&&hypot(t.x-door.x,t.z-door.z)>6&&relays.every(r=>hypot(t.x-r.x,t.z-r.z)>5))
    if(near.length<6)return false
    for(const t of near)t.k=0
    moved=wildOn=true;return true
   },
   tick(s,t){
    const stage=min(C.steps,1+floor(t/C.every));let out=0,work=2          // two trees a frame at most
    for(const q of near){
     const x=q.x+q.dx,z=q.z+q.dz
     if(t>C.back){
      if(!q.dx&&!q.dz)continue
      out++;if(work&&!seesTall(x,z,2.4)&&!seesTall(q.x,q.z,2.4)&&off(q.x,q.z)>1.4){work--;shift(q,0,0)}
     }else if(work&&q.k<stage&&!seesTall(x,z,2.4)){
      const d=off(x,z),go=min(between(C.step),d-C.near);q.k++
      if(go<.4)continue
      const a=x+(player.x-x)/d*go,b=z+(player.z-z)/d*go
      if(!seesTall(a,b,2.4)&&ground(a,b)>.3&&hypot(a-door.x,b-door.z)>4&&relays.every(r=>hypot(a-r.x,b-r.z)>3)){work--;shift(q,a-q.x,b-q.z)}
     }
    }
    return t>C.back&&!out
   },
   stop(){for(const q of near)if(q.dx||q.dz)shift(q,0,0);near=[];moved=false;freeWild()}
  }
 })()

 // ============================================================ 4. NO SEA, and the water for 6. THE HORIZON IS CLOSER
 // A second version of the sea's own shader: `still` lays it flat and lower, `thick` thickens its haze.
 const water=(()=>{
  const old=sea?.material;if(!old)return null
  const put=(src,pairs)=>{for(const [a,b] of pairs){if(!src?.includes(a))return null;src=src.replace(a,b)}return src}
  const still={value:0},thick={value:1}
  const vertexShader=put(old.vertexShader,[['uniform float time;','uniform float time,still;'],
   ['gl_Position=',`p.y=mix(p.y,-${TUNE.sea.drop.toFixed(2)},still);\n  gl_Position=`]])
  const fragmentShader=put(old.fragmentShader,[['uniform sampler2D bed;','uniform sampler2D bed;uniform float still,thick;'],
   ['vec3 v=normalize(p-cameraPosition)','tilt*=1.-.99*still;\n  vec3 v=normalize(p-cameraPosition)'],
   ['water=mix(water,vec3(.44','foam*=1.-.93*still;\n  water=mix(water,vec3(.44'],['distance(cameraPosition,p)*density','distance(cameraPosition,p)*density*thick']])
  if(!vertexShader||!fragmentShader)return null
  const m=new T.ShaderMaterial({uniforms:{...old.uniforms,still,thick},vertexShader,fragmentShader,side:old.side});let was=null
  return {still,thick,material:m,
   on(){if(was)return;was=sea.material;Object.assign(m.uniforms,was.uniforms);sea.material=m},   // looks the same until a value moves
   free(){still.value=0;thick.value=1;if(was){if(sea.material===m)sea.material=was;was=null}}}
 })()
 const calmSea={
  start(){if(!water)return false;water.on();return true},
  tick(s,t){
   const C=TUNE.sea,k=smooth(0,C.ease,t)*(1-smooth(C.ease+C.flat,2*C.ease+C.flat,t))
   water.still.value=ctx.shared.seaGone=k
   return t>2*C.ease+C.flat
  },
  stop(){water.free();ctx.shared.seaGone=0}
 }

 // ============================================================ 5. YOUR FOOTPRINTS
 const prints=(()=>{
  const C=TUNE.prints,MAX=90
  const cv=document.createElement('canvas');cv.width=64;cv.height=160
  const c=cv.getContext('2d');c.fillStyle='#fff';c.filter='blur(1.6px)'
  c.beginPath();c.ellipse(31,52,22,45,0,0,TAU);c.fill();c.beginPath();c.ellipse(33,128,17,24,0,0,TAU);c.fill()
  c.globalCompositeOperation='destination-out';c.globalAlpha=.55
  for(let y=14;y<150;y+=11){c.fillRect(6,y,52,3.4)}                       // tread
  const map=new T.CanvasTexture(cv)
  const m=new T.MeshPhongMaterial({color:0x070908,alphaMap:map,map,transparent:true,opacity:.86,depthWrite:false,specular:0x9fb0b0,shininess:70,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  // The mark is in the alpha channel; the paint is always dark.
  m.map=map;m.alphaMap=null
  const o=new T.InstancedMesh(new T.PlaneGeometry(.125,.31).rotateX(-PI/2),m,MAX);o.frustumCulled=false;own.push(o);scene.add(o)
  const q=new T.Object3D(),up=V(0,1,0),n=V(),spin=new T.Quaternion();let ex=0,ez=0,lx=0,lz=0,seen=0,since=0
  // A curve from where they stood a minute ago to their heels, arriving from a side they did not come from.
  function lay(){
   let i=past(C.ago),x0=pastX[i],z0=pastZ[i]
   const here={x:player.x+sy*.2,z:player.z+cy*.2};let best=null,most=.45
   for(let k=0;k<13;k++){
    const a=yaw+PI+(k-6)*.2;let near=PI                                   // a direction behind the player
    for(let j=0;j<min(N,pastN);j++){const dx=pastX[j]-here.x,dz=pastZ[j]-here.z,d=hypot(dx,dz);if(d>1.5&&d<14)near=min(near,abs(wrap(atan2(-dx,-dz)-a)))}
    if(near<=most)continue
    let fx=x0,fz=z0;if(hypot(x0-here.x,z0-here.z)<7){fx=here.x-sin(a)*15;fz=here.z-cos(a)*15}
    const len=hypot(fx-here.x,fz-here.z),mx=here.x-sin(a)*min(12,len*.6),mz=here.z-cos(a)*min(12,len*.6)
    let dry=true;for(let u=0;u<=1&&dry;u+=.05){const v=1-u,x=v*v*fx+2*u*v*mx+u*u*here.x,z=v*v*fz+2*u*v*mz+u*u*here.z;dry=land(x,z)>.12}
    if(dry){most=near;best=[fx,fz,mx,mz]}
   }
   if(!best)return false
   const [fx,fz,mx,mz]=best;let count=0,x1=here.x,z1=here.z,go=0
   for(let u=1;u>=0&&count<MAX;u-=.004){                                   // backwards from the heels
    const v=1-u,x=v*v*fx+2*u*v*mx+u*u*here.x,z=v*v*fz+2*u*v*mz+u*u*here.z
    go+=hypot(x-x1,z-z1);const dx=x1-x,dz=z1-z;x1=x;z1=z
    if(go<(count?C.stride:.02))continue
    go=0;const side=count%2?.1:-.1,l=hypot(dx,dz)||1,a=x-dz/l*side,b=z+dx/l*side,y=land(a,b)
    if(blockers.some(w=>hypot(a-w[0],b-w[1])<w[2])||stony.has(cell(a,b)))continue
    n.set(land(a-.12,b)-land(a+.12,b),.24,land(a,b-.12)-land(a,b+.12)).normalize()
    q.position.set(a,y+.014,b);q.quaternion.setFromUnitVectors(up,n).multiply(spin.setFromAxisAngle(up,atan2(-dx,-dz)+side*.9));q.scale.x=side>0?1:-1
    q.updateMatrix();o.setMatrixAt(count++,q.matrix)
   }
   if(count<12)return false
   o.count=count;o.instanceMatrix.needsUpdate=true;ex=here.x;ez=here.z;lx=player.x;lz=player.z;return true
  }
  const shown=()=>{const a=o.instanceMatrix.array;for(let i=0;i<o.count;i++)if(sees(a[16*i+12],a[16*i+13],a[16*i+14],.2)&&off(a[16*i+12],a[16*i+14])<30)return true;return false}
  return {
   start(){if(pastN<60||!lay()||shown()){o.visible=false;return false}m.opacity=.86;o.visible=true;seen=since=0;return true},
   tick(s,t){
    const v=shown()
    if(v)seen+=dt
    if(!v&&seen<.4&&off(lx,lz)>C.relay&&!lay())return true                // until found, they keep up
    if(seen>=.4)since+=dt
    m.opacity=.86*(1-smooth(C.dry,2*C.dry,since))                         // then they dry, as prints do
    return !v&&(t>C.most||since>C.dry)||since>2*C.dry
   },
   stop(){o.visible=false;m.opacity=.86}
  }
 })()

 // ============================================================ 6. THE HORIZON IS CLOSER
 // The fog itself thickens; a soft wall of the same haze stands where it ends, over the hills and the low sky.
 const horizon=(()=>{
  const C=TUNE.horizon,u={haze:{value:scene.fog?.color??new T.Color(0x53596b)},amount:{value:0}}
  const wall=mesh(new T.SphereGeometry(C.shell,48,24),new T.ShaderMaterial({uniforms:u,side:T.BackSide,transparent:true,depthWrite:false,
   vertexShader:'varying float up;void main(){up=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'uniform vec3 haze;uniform float amount;varying float up;void main(){gl_FragColor=vec4(haze,amount*(1.-smoothstep(.1,.72,up)));\n#include <colorspace_fragment>\n}'}),{renderOrder:-3,frustumCulled:false})
  let density=0
  return {
   start(){if(!scene.fog?.density)return false;density=scene.fog.density;u.haze.value=scene.fog.color;water?.on();wall.visible=true;return true},
   tick(s,t){
    const k=smooth(0,C.close,t)*(1-smooth(C.close+C.stay,C.close+C.stay+C.open,t)),f=1+(C.thick-1)*k
    scene.fog.density=density*f;if(water)water.thick.value=f
    u.amount.value=k;wall.position.copy(cam.position)
    return t>C.close+C.stay+C.open
   },
   stop(){scene.fog.density=density;water?.free();wall.visible=false}
  }
 })()

 // ============================================================ LITTER: twenty small things that are always there
 const litter=(()=>{
  const pebble=(r,sx,sy,sz,k)=>{const g=new T.IcosahedronGeometry(r,3),p=g.attributes.position
   for(let i=0;i<p.count;i++){const x=p.getX(i)/r,y=p.getY(i)/r,z=p.getZ(i)/r,w=r*(1+.1*sin(3*x+k)*cos(3*z)+.05*sin(7*y+k));p.setXYZ(i,x*w*sx,y*w*sy,z*w*sz)}
   g.computeVertexNormals();return g}
  // Each faces +z.
  const kinds={
   stone(){const k=kit(),r=.125,g=new T.TorusGeometry(r,.092,16,36),p=g.attributes.position   // a stone with a hole through it, on edge
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=atan2(y,x),d=hypot(x,y),w=1+smooth(.09,.2,d)*(.2*sin(a+2.1)+.13*sin(2*a+1)+.05*sin(3*a+.5))+.02*sin(19*x+23*y);p.setXYZ(i,x*w*1.12,y*w,z*(.72+.16*sin(a+.7))+.012*sin(17*y))}
    g.computeVertexNormals();return k.put(g,0x5b5a54,STONE,[0,.17,0],[-.1,0,0],true).geo()},
   boot(){const k=kit(),l=0x4a3b2c;k.put(rod(.055,.24,.062,14).scale(1,1,1.15),l,PLAIN,[0,.2,-.06],[],true)
    k.put(new T.TorusGeometry(.055,.009,6,18).rotateX(PI/2).scale(1,1,1.15),0x5e4c38,PLAIN,[0,.32,-.06],[],true)
    k.put(pebble(.075,.82,.72,1.75,1),l,PLAIN,[0,.062,.045],[],true);k.put(box(.105,.024,.3),0x1b1815,PLAIN,[0,.012,.02],[],true)
    for(let i=0;i<4;i++)k.put(rod(.0045,.07,.0045,5).rotateZ(PI/2),0xb9ab8c,PLAIN,[0,.12+.045*i,.026-.012*i],[0,(i%2-.5)*.5,0],true)
    return k.geo()},
   bottle(){const c=0x35503f,pts=[[0,0],[.042,.002],[.045,.02],[.045,.17],[.036,.2],[.016,.235],[.015,.285],[.02,.287],[.02,.3],[.012,.301]].map(p=>new T.Vector2(...p))
    return kit().put(new T.LatheGeometry(pts,18).rotateX(PI/2),c,IRON,[0,.043,-.15],[],true).put(new T.CircleGeometry(.0125,12),0x030404,PLAIN,[0,.043,.1515],[],true).geo()},
   buoy(){const k=kit(),c=0x9a4a33;k.put(new T.SphereGeometry(.2,24,16),c,PLAIN,[0,.19,0],[],true);k.put(new T.SphereGeometry(.2025,24,5,0,TAU,1.35,.42),0xcfc6b0,PLAIN,[0,.19,0],[],true)
    k.put(new T.TorusGeometry(.045,.016,8,16),0x3a332c,IRON,[0,.2,.225],[0,PI/2,0],true);k.put(rod(.035,.04).rotateX(PI/2),0x3a332c,IRON,[0,.2,.195],[],true)
    k.put(new T.CircleGeometry(.075,24),0x0e0f0f,PLAIN,[0,.3,.175],[-.55,0,0],true);return k.geo()},      // a black spot, like a pupil
   chair(){const k=kit(),w=0x8a7a63;for(const x of [-.18,.18]){k.put(rod(.017,.45,.014),w,WOOD,[x,.22,.17]);k.put(rod(.017,.95,.015),w,WOOD,[x,.46,-.18],[-.09,0,0],true)}
    k.put(box(.44,.03,.42),w,WOOD,[0,.45,0],[],true);for(const y of [.66,.78,.89])k.put(box(.37,.055,.016),w,WOOD,[0,y,-.2-.09*(y-.46)],[-.09,0,0],true)
    for(const y of [.16,.28])k.put(rod(.01,.35).rotateX(PI/2),w,WOOD,[-.18,y,0]).put(rod(.01,.35).rotateX(PI/2),w,WOOD,[.18,y,0]);return k.geo()},
   bucket(){const k=kit(),c=0x77807d;k.put(new T.CylinderGeometry(.15,.11,.27,28,1,true).rotateX(PI/2),c,IRON,[0,.145,0],[],true);k.put(new T.CircleGeometry(.11,28),0x050606,PLAIN,[0,.145,-.12],[],true)
    k.put(new T.TorusGeometry(.15,.008,6,30),c,IRON,[0,.145,.135],[],true);k.put(new T.TorusGeometry(.15,.005,5,20,PI),0x3b3b38,IRON,[0,.145,.13],[1.35,0,PI],true);return k.geo()}
  }
  const order=['stone','bottle','stone','boot','bucket','stone','chair','bottle','buoy','stone','boot','stone','bottle','buoy','stone','bucket','chair','bottle','stone','boot']
  findPits();const geos={},list=[],route=[spawn,relays[0],door,relays[1],spawn]
  const legs=route.slice(1).map((b,i)=>({a:route[i],b,l:hypot(b.x-route[i].x,b.z-route[i].z)})),total=legs.reduce((s,l)=>s+l.l,0)
  order.forEach((kind,i)=>{
   for(let k=0;k<80;k++){
    let d=(i+.2+.6*rnd())/order.length*total,leg=legs[0];for(leg of legs){if(d<leg.l)break;d-=leg.l}
    const u=min(1,d/leg.l),a=rnd()*TAU,w=2+rnd()*4.5,x=mix(leg.a.x,leg.b.x,u)+w*cos(a),z=mix(leg.a.z,leg.b.z,u)+w*sin(a)
    if(hypot(x-spawn.x,z-spawn.z)<3||!clear(x,z,.5,.6,.35)||list.some(p=>hypot(p.x-x,p.z-z)<3))continue
    const m=mesh(geos[kind]??=kinds[kind](),worn,{receiveShadow:true}),ry=rnd()*TAU;ctx.contact?.(x,z,kind==='chair'?.6:.36,.6)
    m.scale.setScalar(kind==='stone'?.75+.6*rnd():1)
    list.push({m,x,z,ry,hx:x,hz:z,hry:ry,tall:kind==='chair'?.9:.35,at:0});break
   }
  })
  function set(p,x,z,ry){p.x=x;p.z=z;p.ry=ry;p.m.position.set(x,land(x,z)-.015,z);p.m.rotation.y=ry}
  let due=0
  function cull(){if(now<due&&due-now<1)return;due=now+.5;for(const p of list)p.m.visible=off(p.x,p.z)<TUNE.litter}   // too small to see farther
  return {list,set,cull,home:p=>set(p,p.hx,p.hz,p.hry),seen:p=>sees(p.x,land(p.x,p.z)+p.tall/2,p.z,p.tall*.6),
   near:d=>list.reduce((n,p)=>n+(off(p.x,p.z)<d),0)}
 })()

 // ============================================================ 7. EVERYTHING FACES YOU
 const facing=(()=>{
  const C=TUNE.facing
  return {
   start:()=>litter.near(C.within)>=C.fewest,
   tick(s,t){
    let out=0
    for(const p of litter.list){
     const back=t>C.time,want=back?p.hry:atan2(player.x-p.x,player.z-p.z)
     if(p.ry===want)continue
     if(litter.seen(p))out++;else litter.set(p,p.x,p.z,want)
    }
    return t>C.time&&!out
   },
   stop(){litter.list.forEach(litter.home)}
  }
 })()

 // ============================================================ 8. A DOOR IN THE OPEN
 const portal=(()=>{
  const C=TUNE.door,k=kit(),W=.86,H=2.04,cream=0xb9b39f,edge=0xa39c88
  for(const x of [-1,1]){k.put(box(.09,H+.09,.14),cream,PLAIN,[x*(W/2+.045),H/2,0]);for(const z of [-1,1])k.put(box(.1,H+.14,.022),edge,PLAIN,[x*(W/2+.085),H/2+.02,z*.08])}
  k.put(box(W+.18,.09,.14),cream,PLAIN,[0,H+.045,0],[],true);for(const z of [-1,1])k.put(box(W+.3,.1,.022),edge,PLAIN,[0,H+.1,z*.08],[],true)
  k.put(box(W+.16,.03,.2),0x6d5f4c,WOOD,[0,.005,0])
  // The leaf, standing open on its hinges.
  const open=1.95,hinge=(x,y,z)=>[-W/2+x*cos(open)+z*sin(open),y,.06-x*sin(open)*-1+z*cos(open)],leaf=(w,h,d,x,y,z,c)=>k.put(box(w,h,d),c,PLAIN,hinge(x,y,z),[0,-open,0],y>.5)
  leaf(W-.02,H-.02,.036,W/2,H/2+.01,0,cream)
  for(const s of [-1,1])for(const [y,h] of [[.42,.52],[1.02,.4],[1.6,.6]])for(const x of [.25,.61]){leaf(.27,h,.006,x,y,s*.02,edge);leaf(.21,h-.06,.008,x,y,s*.022,cream)}
  for(const s of [-1,1])k.put(new T.SphereGeometry(.03,14,10),0x8b6d3a,IRON,hinge(W-.08,1,s*.066),[],true).put(rod(.011,.06).rotateX(PI/2),0x8b6d3a,IRON,hinge(W-.08,1,s*.035),[0,-open,0],true)
  const g=k.geo(),here=mesh(g,worn,{castShadow:true,receiveShadow:true}),there=mesh(g,worn,{castShadow:true,receiveShadow:true})
  let a=null,b=null,ry=0,side=0,through=0
  const stand=(m,p)=>{m.position.set(p.x,land(p.x,p.z)-.02,p.z);m.rotation.y=ry;m.visible=true}
  const seen=p=>sees(p.x,land(p.x,p.z)+1.05,p.z,1.2)
  function local(p){const x=player.x-p.x,z=player.z-p.z;return [x*cos(ry)-z*sin(ry),x*sin(ry)+z*cos(ry)]}
  return {
   start(){
    a=spot(C.near,C.far,1.1,2.2,(x,z)=>ctx.zone(x,z)===loc);if(!a)return false
    b=null
    // The far side: the same realm, so that no signal is rewritten, dry, and outside the zones that have laws.
    for(let i=0;i<400&&!b;i++){
     const r=TAU*random(),d=between(C.to),x=a.x+d*cos(r),z=a.z+d*sin(r)
     if(ctx.zone(x,z)===loc&&laws.zoneAt(x,z)<0&&!laws.ZONES.some(q=>hypot(x-q.x,z-q.z)<q.r+3&&laws.inside(q,x+(q.x>x?3:-3),z+(q.z>z?3:-3)))&&off(x,z)>18&&clear(x,z,1.3,.9))b={x,z}
    }
    if(!b)return false
    ry=atan2(player.x-a.x,player.z-a.z);stand(here,a);side=0;through=0;return true
   },
   tick(s,t){
    if(through){
     through+=dt;dim(.96*(1-smooth(0,.9,through)))
     const v=seen(b);if(v)side=1                                         // look back: a door. Look away: none.
     return through>1&&!v&&(side===1||through>25||off(b.x,b.z)>12)
    }
    const [x,z]=local(a),near=abs(x)<C.wide+.25?1-smooth(.05,.75,abs(z)):0
    dim(.96*near)                                                         // it is dark in the doorway
    if(abs(x)<C.wide&&abs(z)<.6&&side&&sign(z)!==side){
     // MOVES THE PLAYER: same step, same direction, out of the other door.
     player.x+=b.x-a.x;player.z+=b.z-a.z;player.y=land(player.x,player.z)
     here.visible=false;stand(there,b);through=.001;side=0;dim(.96);return false
    }
    side=abs(z)<1.5?sign(z):0
    return !seen(a)&&(t>C.most||off(a.x,a.z)>C.lost)
   },
   stop(){here.visible=there.visible=false;dim(0)}
  }
 })()

 // ============================================================ 9. THE SKY STOPS
 // Rain that hangs is not streaks but beads. They fill space endlessly, so one can walk among them.
 const sky=(()=>{
  const C=TUNE.sky;if(!rain||!sea)return null
  const n=rain.geometry.attributes.position.count/2,g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(n*3*C.more),3);g.setAttribute('position',pos)
  const u={eye:{value:V()},fall:{value:0},haze:{value:V()},beam:{value:0},tall:{value:720},density:{value:.015},show:{value:1}}
  const beads=new T.Points(g,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
   vertexShader:`uniform vec3 eye;uniform float fall,beam,tall,density;varying float lit,clear;
   void main(){
    vec3 box=vec3(24.,16.,24.),p=position;p.y-=fall;p=eye+mod(p-eye+box*.5,box)-box*.5;
    vec4 v=viewMatrix*vec4(p,1.);float d=length(v.xyz);
    lit=beam*smoothstep(.85,.955,-v.z/d)*min(1.,16./(d*d+4.));
    clear=(1.-smoothstep(8.,12.,d))*smoothstep(.12,.4,d);
    gl_Position=projectionMatrix*v;gl_PointSize=clamp(tall*.032/max(.1,-v.z),2.,tall*.026);
   }`,
   fragmentShader:`uniform vec3 haze;uniform float show;varying float lit,clear;
   void main(){
    vec2 q=gl_PointCoord*2.-1.;q.x*=1.25;float r=dot(q,q);if(r>1.)discard;
    float rim=smoothstep(.25,1.,r),glint=smoothstep(.12,.0,length(q-vec2(-.3,-.35))-.12);   // a drop shows the sky upside down
    vec3 c=haze*(.7+3.4*smoothstep(-.5,.9,q.y))+lit*vec3(1.,.95,.84)*(.5+1.1*rim)+glint*(haze*7.+lit*3.);
    gl_FragColor=vec4(c,show*clear*min(1.,.4+.4*rim+.6*glint));
    #include <colorspace_fragment>
   }`}));beads.frustumCulled=false;own.push(beads);scene.add(beads)
  let clocks=[],wind=null;const held={value:0}
  return {
   start(){
    wind=sea.material.uniforms.time;held.value=wind.value;clocks=[]
    const seen=new Set()
    scene.traverse(o=>{const q=o.material?.uniforms;if(q&&!seen.has(q)){seen.add(q);for(const k in q)if(q[k]===wind)clocks.push([q,k])}})
    if(!clocks.length)return false
    for(const [q,k] of clocks)q[k]=held                                   // clouds, waves and spray stop together
    const a=rain.geometry.attributes.position,b=rain.position
    for(let i=0;i<n*C.more;i++){const j=2*(i%n),k=floor(i/n);pos.setXYZ(i,a.getX(j)+b.x+k*7.3,a.getY(j)+b.y+k*4.1,a.getZ(j)+b.z+k*10.7)}
    pos.needsUpdate=true;rain.visible=false;beads.visible=true;u.fall.value=0;u.show.value=1;return true
   },
   tick(s,t){
    u.eye.value.copy(cam.position);u.beam.value=torch.visible?1:0;u.tall.value=innerHeight
    if(scene.fog)u.haze.value.set(scene.fog.color.r,scene.fog.color.g,scene.fog.color.b)
    if(t>C.hang){                                                          // then everything drops, and time catches up
     const f=t-C.hang;u.fall.value=4.9*f*f;u.show.value=1-smooth(.5,1,f)
     if(f>.55)rain.visible=true
     if(f>1)beads.visible=false
     held.value+=(wind.value-held.value)*smooth(0,C.resume,f)
    }
    return t>C.hang+C.resume
   },
   stop(){for(const [q,k] of clocks)if(q[k]===held)q[k]=wind;clocks=[];rain.visible=true;beads.visible=false}
  }
 })()

 // ============================================================ 10. SOMEONE ELSE'S TORCH
 // Another real light would rebuild every shader in the middle of the game, or slow every pixel if it were always
 // there. So: with your torch off it is a real light in place of yours, which costs nothing new. With your torch
 // on, it is a sheet laid on the sand that works out the same light by itself, for four seconds.
 const beam=(()=>{
  const C=TUNE.torch,lamp=new T.SpotLight(torch.color,0,torch.distance,torch.angle,torch.penumbra,torch.decay)
  lamp.visible=false;scene.add(lamp,lamp.target)
  const M=26,SIZE=11,u={soil:{value:sandMesh?.material.map??grain},at:{value:V()},to:{value:V(0,0,-1)},lum:{value:V()},cone:{value:new T.Vector4(.87,.99,24,1.6)},density:{value:0}}
  const pool=mesh(new T.PlaneGeometry(SIZE,SIZE,M,M).rotateX(-PI/2),new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
   vertexShader:'varying vec3 w,n;void main(){w=(modelMatrix*vec4(position,1.)).xyz;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
   fragmentShader:`uniform sampler2D soil;uniform vec3 at,to,lum;uniform vec4 cone;uniform float density;varying vec3 w,n;
   void main(){
    vec3 l=at-w;float d=length(l);l/=d;
    float f=smoothstep(cone.x,cone.y,dot(-l,to))*pow(max(d,.3),-cone.w)*pow(clamp(1.-pow(d/cone.z,4.),0.,1.),2.)*(.25+.75*max(0.,dot(normalize(n),l)));
    vec2 st=vec2(w.x/188.+.5,.5-w.z/188.)*39.;vec3 mud=texture2D(soil,st.yx*.316).rgb,c=texture2D(soil,st).rgb*.75*(.5+mud*1.6);
    float e=density*distance(cameraPosition,w);
    gl_FragColor=vec4(c*lum*f*.3183*exp(-e*e),1.);
    #include <colorspace_fragment>
   }`}),{frustumCulled:false})
  let x=0,z=0,a=0,way=1,gone=0,real=false
  function drape(cx,cz){
   const p=pool.geometry.attributes.position,n=pool.geometry.attributes.normal,h=SIZE/M;cx=round(cx/h)*h;cz=round(cz/h)*h;pool.position.set(cx,0,cz)
   for(let j=0,i=0;j<=M;j++)for(let k=0;k<=M;k++,i++){
    const a=cx+(k-M/2)*h,b=cz+(j-M/2)*h,y=land(a,b);p.setY(i,y+.03);n.setXYZ(i,(y-land(a+.4,b))/.4,1,(y-land(a,b+.4))/.4)
   }
   p.needsUpdate=n.needsUpdate=true
  }
  return {
   start(s){
    if(s.pitch<-1||s.pitch>.6)return false
    a=yaw;way=random()<.5?-1:1;gone=0
    x=player.x+sin(a)*C.behind+cos(a)*way*1.2;z=player.z+cos(a)*C.behind-sin(a)*way*1.2
    real=!torch.visible;lamp.visible=real;pool.visible=!real;lamp.intensity=0;lamp.color.copy(torch.color);lamp.distance=torch.distance;lamp.angle=torch.angle;lamp.penumbra=torch.penumbra;lamp.decay=torch.decay
    return true
   },
   tick(s,t){
    if(sees(x,land(x,z)+1.45,z,.3)||real===torch.visible)gone+=dt/.12                          // turn round, and nobody is there
    const h=a-way*mix(-.75,.62,smooth(0,1,t/C.time))+.03*sin(t*5.1),d=7+1.2*sin(t*1.7)
    lamp.position.set(x,land(x,z)+1.42+.02*sin(t*7),z)
    lamp.target.position.set(x-sin(h)*d,land(x-sin(h)*d,z-cos(h)*d)+.15*sin(t*3.3),z-cos(h)*d)
    lamp.intensity=C.bright*torch.intensity*smooth(0,.35,t)*(1-smooth(C.time-.4,C.time,t))*(1-min(1,gone))
    if(!real){
     const k=lamp.intensity,q=lamp.target.position;drape(q.x,q.z);u.at.value.copy(lamp.position);u.to.value.copy(q).sub(lamp.position).normalize()
     u.lum.value.set(lamp.color.r*k,lamp.color.g*k,lamp.color.b*k);u.cone.value.set(cos(lamp.angle),cos(lamp.angle*(1-lamp.penumbra)),lamp.distance||99,lamp.decay);u.density.value=scene.fog?.density??0
    }
    return t>C.time||gone>=1
   },
   stop(){lamp.intensity=0;lamp.visible=pool.visible=false}
  }
 })()

 // ============================================================ 11. THE SMALL THINGS LEAVE
 const leaving=(()=>{
  const C=TUNE.leaving;let going=[],row=0,back=false
  const seen=(x,z)=>sees(x,land(x,z)+.2,z,.5)
  function shore(x,z,a){for(let d=0;d<70;d+=.4){const u=x+cos(a)*d,v=z+sin(a)*d;if(land(u,v)<.27)return [u,v,d]}return null}
  return {
   start(){
    going=litter.list.filter(p=>off(p.x,p.z)<C.within);if(going.length<C.fewest)return false
    let best=null;for(let i=0;i<48;i++){const e=shore(player.x,player.z,i*TAU/48)   // the water nearest to the player: it has to be found
    ;if(e&&(!best||e[2]<best[2]))best=[...e,i*TAU/48]}
    if(!best)return false
    const [sx,sz,,a]=best,c=cos(a),d=sin(a)                               // a row along the edge of the water, all looking out
    going.sort((p,q)=>(q.x-p.x)*d-(q.z-p.z)*c)
    going.forEach((p,i)=>{
     const w=(i-(going.length-1)/2)*C.gap,e=shore(sx-c*7-d*w,sz-d*7+c*w,a)??[sx-d*w,sz+c*w]
     p.tx=e[0];p.tz=e[1];p.try=atan2(c,d);p.at=0;p.there=false
    })
    row=0;back=false;return true
   },
   tick(s,t){
    let left=0,shown=false
    if(!back){
     for(const p of going){
      const v=litter.seen(p);if(p.there){shown||=v;continue}
      left++;if(v){p.at=0;continue}
      if((p.at+=dt)<C.pause)continue                                      // half a metre each time nobody looks, then more
      p.at=0;const dx=p.tx-p.x,dz=p.tz-p.z,d=hypot(dx,dz),go=t>C.rush?d:C.step*(1+floor(t/14))
      const x=go>=d?p.tx:p.x+dx/d*go,z=go>=d?p.tz:p.z+dz/d*go
      if(seen(x,z))continue
      p.there=go>=d;litter.set(p,x,z,p.there?p.try:atan2(dx,dz))
     }
     if(!left&&shown)row+=dt
     back=row>C.look&&!shown||t>C.most
     return false
    }
    for(const p of going)if(p.x!==p.hx||p.z!==p.hz){if(litter.seen(p)||seen(p.hx,p.hz))left++;else litter.home(p)}
    return !left
   },
   stop(){going.forEach(litter.home);going=[]}
  }
 })()

 // ============================================================ 12. A RANDOM PIT
 // living.js draws a true hole on uncut ground; ours borrows its material, and its fall. Its pits are
 // torn open; this one is cut clean, has no spoil around it, and somebody has been down it on a rope.
 const pit=(()=>{
  const C=TUNE.pit,S=48,rings=[0,.3,.6,.85,1],shade=[.96,1,1.1,1.28,1.6]
  function polar(count){
   const g=new T.BufferGeometry(),n=count*(S+1),idx=[]
   for(let j=1;j<count;j++)for(let k=1;k<=S;k++){const a=j*(S+1)+k,b=a-S-1;idx.push(b-1,b,a-1,b,a,a-1)}
   g.setIndex(idx)
   for(const [k,w] of [['position',3],['normal',3],['uv',2],['color',4],['aPit',4],['aTilt',2]])g.setAttribute(k,new T.BufferAttribute(new Float32Array(n*w),w))
   return g
  }
  const well=mesh(polar(5),mouth?.material??new T.MeshBasicMaterial({color:0x020202,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),{frustumCulled:false,receiveShadow:true})
  const rim=mesh(polar(5),new T.MeshBasicMaterial({color:0,vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),{frustumCulled:false})
  // The rope is under the sand, so it is drawn where the line of sight enters the hole, and nowhere else.
  const ru={hole:{value:new T.Vector4(0,-60,0,1)},haze:{value:scene.fog?.color??new T.Color()},density:{value:0},lamp:{value:0}}
  const rope=mesh(new T.BufferGeometry(),new T.ShaderMaterial({uniforms:ru,
   vertexShader:'varying vec3 w,n;varying vec2 st;void main(){st=uv;n=normal;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
   fragmentShader:`uniform vec4 hole;uniform vec3 haze;uniform float density,lamp;uniform mat4 projectionMatrix;varying vec3 w,n;varying vec2 st;
   void main(){
    float z=gl_FragCoord.z,deep=max(0.,hole.y-w.y);
    if(w.y<hole.y+.02){
     vec3 d=w-cameraPosition;float t=(hole.y+.03-cameraPosition.y)/min(d.y,-1e-4);vec3 q=cameraPosition+d*t;
     if(t>1.||length(q.xz-hole.xz)>hole.w)discard;
     vec4 c=projectionMatrix*viewMatrix*vec4(q+(cameraPosition-q)*.02,1.);z=c.z/c.w*.5+.5;
    }
    gl_FragDepth=z;
    float lay=.62+.38*sin(st.x*900.+st.y*6.283*2.);
    vec3 v=normalize(cameraPosition-w);float d=distance(cameraPosition,w),face=.35+.65*max(0.,dot(normalize(n),v));
    vec3 c=vec3(.62,.52,.36)*lay*face*(.4*exp(-deep*1.1)+lamp*exp(-deep*.75)*min(1.,26./(d*d+6.)));
    gl_FragColor=vec4(mix(haze,c,exp(-density*density*d*d)),1.);
    #include <colorspace_fragment>
   }`}),{frustumCulled:false,renderOrder:3})
  rope.geometry=new T.TubeGeometry(new T.LineCurve3(V(),V(0,1,0)),1,.01,5)
  const peg=mesh(kit().put(rod(.03,.95,.02,8),0x7a5a44,IRON,[0,.3,0],[.22,0,0]).put(new T.TorusGeometry(.038,.011,6,14),0x8a744e,PLAIN,[0,.36,.03],[PI/2-.2,0,0],true).put(new T.TorusGeometry(.038,.011,6,14),0x8a744e,PLAIN,[0,.385,.036],[PI/2+.1,0,0],true).geo(),worn,{castShadow:true})
  const drop=new T.Group();scene.add(drop)
  let grass=[],fall=0,awake=0,taken=0
  function sink(d){                                                       // lower the camera, not the player: their height is the walker's
   drop.position.y=-d
   if(d>0){if(cam.parent!==drop)drop.add(cam)}else if(cam.parent===drop)scene.add(cam)
  }
  function dig(x,z,r){
   const p=well.geometry.attributes,q=rim.geometry.attributes,y=land(x,z)+.03,ax=(land(x+r,z)-land(x-r,z))/2/r,az=(land(x,z+r)-land(x,z-r))/2/r
   for(let j=0,i=0;j<5;j++)for(let k=0;k<=S;k++,i++){
    const a=k%S/S*TAU,c=cos(a),s=sin(a),d=max(.001,rings[j]*r),e=shade[j]*r
    p.position.setXYZ(i,x+d*c,land(x+d*c,z+d*s)+.03,z+d*s);p.normal.setXYZ(i,0,1,0);p.aPit.setXYZW(i,x,z,r,y);p.aTilt.setXY(i,ax,az);p.color.setXYZW(i,1,1,1,1)
    q.position.setXYZ(i,x+e*c,land(x+e*c,z+e*s)+.04,z+e*s);q.color.setXYZW(i,0,0,0,[0,.9,.55,.2,0][j])
   }
   for(const k in p)p[k].needsUpdate=true;q.position.needsUpdate=q.color.needsUpdate=true
   // The rope: from a peg on the near side, over the lip, and straight down.
   const a=atan2(player.z-z,player.x-x)-.3,c=cos(a),s=sin(a),at=(d,h)=>V(x+c*d,land(x+c*d,z+s*d)+h,z+s*d)
   peg.position.copy(at(r+1.15,-.05));peg.rotation.y=atan2(c,s);peg.visible=true
   const lip=at(r*.93,-.12),path=new T.CatmullRomCurve3([at(r+1.12,.33),at(r+.7,.1),at(r+.3,.035),at(r+.05,.05),lip,V(lip.x-c*.03,lip.y-1.2,lip.z-s*.03),V(lip.x-c*.05,lip.y-3,lip.z),V(lip.x,lip.y-6,lip.z)])
   rope.geometry.dispose();rope.geometry=new T.TubeGeometry(path,90,.027,7);ru.hole.value.set(x,y,z,r)
   // Grass cannot grow in a hole. Remember every blade.
   grass=[]
   const m=ctx.sedge?.instanceMatrix
   if(m){for(let i=0;i<m.array.length;i+=16)if(hypot(m.array[i+12]-x,m.array[i+14]-z)<r+.35){grass.push([i,m.array.slice(i,i+11)]);m.array.fill(0,i,i+11)}if(grass.length)m.needsUpdate=true}
   hole={x,z,r};wildOn=wildDirty=true
  }
  function close(){
   for(const [i,a] of grass)ctx.sedge.instanceMatrix.array.set(a,i)
   if(grass.length)ctx.sedge.instanceMatrix.needsUpdate=true
   grass=[];hole=null;freeWild();well.visible=rim.visible=rope.visible=peg.visible=false
  }
  return {
   start(){
    if(!living.fall&&loc!==0)return false                                 // our own way out leads to the strand only
    const r=between(C.r),p=spot(C.near,C.far,r+.5,.4,(x,z)=>ctx.zone(x,z)===loc&&laws.zoneAt(x,z)<0&&hypot(x-spawn.x,z-spawn.z)>r+4)
    if(!p)return false
    dig(p.x,p.z,r);well.visible=rim.visible=rope.visible=true;fall=awake=taken=0;return true
   },
   tick(s,t){
    ru.density.value=scene.fog?.density??0;ru.lamp.value=torch.visible?1:0
    if(taken)return (taken+=dt)>1.2&&(taken>12||off(hole.x,hole.z)>6)&&!sees(hole.x,land(hole.x,hole.z),hole.z,hole.r+1.3)
    if(awake){awake+=dt;dim(1-smooth(.2,C.wake,awake));return awake>C.wake}
    if(fall){
     // Without living.js. MOVES THE PLAYER: held over the shaft while the camera falls, then set down on the beach.
     fall+=dt;const k=1-Math.exp(-9*dt)
     if(hole){player.x+=(hole.x-player.x)*k;player.z+=(hole.z-player.z)*k}
     sink(min(1.5,4.9*fall*fall));dim(smooth(0,.5,fall))
     if(fall>C.fall+C.dark){
      sink(0);close();player.x=spawn.x;player.z=spawn.z;player.y=land(spawn.x,spawn.z);awake=.001
      ctx.shared.safeUntil=max(ctx.shared.safeUntil||0,now+12)
     }
     return false
    }
    if(off(hole.x,hole.z)<hole.r*.8&&player.y-land(player.x,player.z)<.4){
     // MOVES THE PLAYER, through living.js: down here, and out of some other open pit. The note is one blank line on the tape.
     if(living.fall?.(ctx,hole.x,hole.z,' ')){taken=.001;ctx.shared.safeUntil=max(ctx.shared.safeUntil||0,now+12)}
     else if(loc===0)fall=.001
     return false
    }
    return !sees(hole.x,land(hole.x,hole.z),hole.z,hole.r+1.3)&&(t>C.most||off(hole.x,hole.z)>32)
   },
   stop(){sink(0);if(hole)close();dim(0)}
  }
 })()

 // ============================================================ 13. THE EYE IN THE SKY
 const eye=(()=>{
  const C=TUNE.eye,map=sea?.material.uniforms.sky;if(!map)return null
  const u={sky:map,haze:{value:scene.fog?.color??new T.Color(0x53596b)},gaze:{value:new T.Vector2()},open:{value:1},show:{value:0},time:{value:0}}
  const o=mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
   vertexShader:'varying vec2 p;varying vec3 dir;void main(){p=position.xy;vec4 w=modelMatrix*vec4(position,1.);dir=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
   fragmentShader:`uniform sampler2D sky;uniform vec3 haze;uniform vec2 gaze;uniform float open,show,time;varying vec2 p;varying vec3 dir;
   float h(vec2 s){vec3 a=fract(s.xyx*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
   float n(vec2 s){vec2 i=floor(s),f=fract(s);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
   float f3(vec2 s){return .55*n(s)+.3*n(s*2.1+4.)+.15*n(s*4.3+9.);}
   void main(){
    // The same cloud the sky dome shows here: it lies in front.
    vec3 d=normalize(dir);
    float cloud=texture2D(sky,vec2(.5+atan(d.x,-d.z)/6.283185,.405+.379*asin(clamp(d.y,-1.,1.))),3.).g;
    vec2 q=p+(vec2(f3(p*2.6+time*.013),f3(p*2.6+7.-time*.011))-.5)*.2;                // seen through moving vapour
    float bow=1.-pow(min(1.,abs(q.x)*1.04),2.1),wisp=(f3(vec2(q.x*5.,time*.02))-.5)*.16;
    float lids=smoothstep(-.1,.13,bow*.56*open-.02*open+wisp-q.y)*smoothstep(-.1,.13,q.y+bow*.44*open+wisp*.7);
    vec2 g=q-gaze;g.x*=1.+.35*abs(gaze.x);float r=length(g),a=atan(g.y,g.x);
    float ray=n(vec2(a*7.,r*2.5))*.55+n(vec2(a*17.+3.,r*4.))*.45;
    float iris=1.-smoothstep(.335,.44,r),pupil=1.-smoothstep(.095,.205,r+.02*ray);
    float white=.92-.4*abs(q.x)-.18*smoothstep(.0,.5,q.y);
    float ring=smoothstep(.25,.37,r)*iris;
    float tone=mix(white,.22+.42*ray-.2*ring,iris);tone=mix(tone,.035,pupil);
    tone+=.95*(1.-smoothstep(.0,.085,length(q-gaze*.6-vec2(-.13,.15))));                // a wet light on it
    vec3 c=haze*tone*2.5*mix(vec3(1.),vec3(.86,1.04,1.02),iris);
    float edge=1.-smoothstep(.72,1.,length(p));
    float shut=1.-smoothstep(.0,.35,open);
    gl_FragColor=vec4(c,show*lids*edge*(1.-shut)*(.78-.5*smoothstep(.1,.8,cloud))*(.72+.4*f3(p*3.1+20.+time*.02)));
    #include <colorspace_fragment>
   }`}),{renderOrder:-5,frustumCulled:false})
  let azimuth=0,stared=0,shown=0,blink=-1,until=0,leave=0
  const inView=r=>{const e=cos(C.up),dx=-sin(azimuth)*e,dy=sin(C.up),dz=-cos(azimuth)*e;return acos(clamp(-dx*sy*cp+dy*sp-dz*cy*cp,-1,1))<r}
  const wide=()=>Math.hypot(atan(tanV),atan(tanH))*.92+C.half
  const place=()=>o.position.set(cam.position.x-sin(azimuth)*cos(C.up)*C.far,cam.position.y+sin(C.up)*C.far,cam.position.z-cos(azimuth)*cos(C.up)*C.far)
  return {
   start(){
    for(let i=0;i<20;i++){azimuth=yaw+PI+(random()-.5)*2.4;if(!inView(wide()))break;if(i===19)return false}
    o.scale.setScalar(tan(C.half)*C.far);u.gaze.value.set(0,-.1);u.open.value=1;u.show.value=stared=shown=leave=0;blink=-1;until=between(C.most);o.visible=true;return true
   },
   tick(s,t){
    place();o.lookAt(cam.position);u.time.value=now
    const v=inView(wide()),look=inView(.42)
    if(!v&&!leave)shown=min(1,shown+dt/C.rise)                            // it only arrives unwatched
    if(look&&shown>.3)stared+=dt
    if(stared>C.stare||t>until)leave=min(1,leave+dt/C.fade)
    u.show.value=smooth(0,1,shown)*(1-smooth(0,1,leave))
    // It keeps the player in the middle of its sight, late. Along its own right and up, from the island's centre.
    const k=1-Math.exp(-dt/C.lag),rx=cos(azimuth),rz=-sin(azimuth)
    const gx=clamp((player.x*rx+player.z*rz)/45,-1,1)*.36,gy=-.1-clamp((player.x*-sin(azimuth)+player.z*-cos(azimuth))/45,-1,1)*.13
    u.gaze.value.x+=(gx-u.gaze.value.x)*k;u.gaze.value.y+=(gy-u.gaze.value.y)*k
    if(blink<0&&(stared>3.5||t>until*.6))blink=0                          // once
    if(blink>=0&&blink<1){blink=min(1,blink+dt/C.blink);u.open.value=1-smooth(0,.45,blink)*(1-smooth(.55,1,blink))}
    return leave>=1
   },
   stop(){o.visible=false;u.show.value=0}
  }
 })()

 // ============================================================ 14. THE EYE IN THE TREE
 const knot=(()=>{
  const C=TUNE.knot,R=.055
  const u={lampAt:{value:V()},lampTo:{value:V(0,0,-1)},lampC:{value:V()},cone:{value:new T.Vector4(.87,.99,24,1.6)},amb:{value:.35},haze:{value:scene.fog?.color??new T.Color()},density:{value:0},wide:{value:.25}}
  const socket=new T.Group();scene.add(socket);own.push(socket);socket.name='Knot'
  const add=(g,m,p=socket)=>{const o=new T.Mesh(g,m);p.add(o);return o}
  const ball=add(new T.SphereGeometry(R,40,28),new T.ShaderMaterial({uniforms:u,
   vertexShader:'varying vec3 l,n,w;void main(){l=normalize(position);n=normalize(mat3(modelMatrix)*normal);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
   fragmentShader:`uniform vec3 lampAt,lampTo,lampC,haze;uniform vec4 cone;uniform float amb,density,wide;varying vec3 l,n,w;
   float h(vec2 s){return fract(sin(dot(s,vec2(127.1,311.7)))*43758.5);}
   float v2(vec2 s){vec2 i=floor(s),f=fract(s);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
   void main(){
    float r=acos(clamp(l.z,-1.,1.)),a=atan(l.y,l.x);
    float ray=.6*v2(vec2(a*11.,r*5.))+.4*v2(vec2(a*29.,r*9.));
    float vein=smoothstep(.42,.5,1.-abs(v2(vec2(a*6.+2.5*v2(l.xy*30.),r*7.))-.5)*1.1)*smoothstep(.62,1.15,r);
    vec3 c=mix(vec3(.74,.69,.58),vec3(.5,.16,.11),.6*vein+.35*smoothstep(.8,1.3,r));
    vec3 iris=mix(vec3(.10,.075,.035),vec3(.46,.35,.13),ray)*(1.-.75*smoothstep(.42,.56,r))+vec3(.2,.1,.02)*(1.-smoothstep(wide,wide+.13,r));
    c=mix(c,iris,1.-smoothstep(.53,.59,r));c*=.42*smoothstep(wide-.035,wide+.03,r);
    vec3 N=normalize(n),v=normalize(cameraPosition-w),t=lampAt-w;float d=length(t);t/=d;
    float spot=smoothstep(cone.x,cone.y,dot(-t,lampTo))*pow(max(d,.3),-cone.w)*pow(clamp(1.-pow(d/cone.z,4.),0.,1.),2.);
    vec3 o=c*(haze*amb*(1.6+N.y)+lampC*spot*(.1+.9*max(0.,dot(N,t)))*.3183);
    o+=lampC*spot*.09*pow(max(0.,dot(N,normalize(t+v))),240.)*3.+haze*.9*pow(max(0.,dot(reflect(-v,N),normalize(vec3(.2,.8,.45)+N*.3))),26.);
    o+=lampC*spot*vec3(.05,.01,.005)*(1.-smoothstep(wide-.03,wide,r));                   // red at the back, as in a photograph
    float e=distance(cameraPosition,w)*density;
    gl_FragColor=vec4(mix(haze,o,exp(-e*e)),1.);
    #include <colorspace_fragment>
   }`}))
  const rough=(g,k)=>{const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),w=1+k*(.5*sin(x*130+y*60)+.5*sin(y*170-z*90)+.6*sin(atan2(y,x)*5));p.setXYZ(i,x*w,y*w,z*w)}g.computeVertexNormals();return g}
  // island.js colours its bark by where it grows, and reads that from the vertex. Ours stands on a node, so ask the node.
  const skin=bark.clone();skin.onBeforeCompile=(q,gl)=>{bark.onBeforeCompile.call(skin,q,gl);q.vertexShader=q.vertexShader.replace('succession(position.xz)','succession((modelMatrix*vec4(position,1.)).xz)')}
  skin.customProgramCacheKey=()=>'weird-knot'
  const lid=()=>rough(new T.SphereGeometry(R*1.13,28,12,0,TAU,0,PI/2),.028),top=add(lid(),skin),low=add(lid(),skin)
  // The knot: one swollen lip of bark round the hole, and folds that the trunk grew around it.
  for(const [r,w,y,z,k] of [[.071,.023,0,0,1],[.108,.034,-.012,-.034,4]]){
   const g=new T.TorusGeometry(r,w,10,44),p=g.attributes.position
   for(let i=0;i<p.count;i++){const x=p.getX(i),v=p.getY(i),a=atan2(v,x),q=1+.13*sin(2*a+k)+.08*sin(3*a+2*k)+.05*sin(7*a+k);p.setXYZ(i,x*q*1.12,v*(q+.25*abs(sin(a))**3*(k>1?1:0)),p.getZ(i)*(.75+.35*sin(a*2+k*1.7)))}
   const o=add(rough(g,.045),skin);o.position.set(0,y,z)
  }
  socket.children.forEach(o=>o.receiveShadow=true)
  const to=V(),want=new T.Quaternion(),spin=new T.Quaternion(),front=V(0,0,1),q=V()
  let tree=null,open=0,shut=false,blinked=false,wink=1,until=0,flat=0
  function seat(){                                                         // set it in the bark, toward the player
   const p=barkMesh.geometry.attributes.position,y=ground(tree.x,tree.z)+C.high;let x=0,z=0,n=0
   for(let i=tree.trunk[0];i<tree.trunk[0]+tree.trunk[1];i++)if(abs(p.getY(i)-y)<.3){x+=p.getX(i);z+=p.getZ(i);n++}
   if(n<6)return false
   x/=n;z/=n;const a=atan2(player.x-x,player.z-z);let r=0                 // how far the bark reaches on that side
   for(let i=tree.trunk[0];i<tree.trunk[0]+tree.trunk[1];i++)if(abs(p.getY(i)-y)<.3)r=max(r,(p.getX(i)-x)*sin(a)+(p.getZ(i)-z)*cos(a))
   if(r<.085)return false
   socket.position.set(x+sin(a)*(r-.022),y,z+cos(a)*(r-.022));socket.rotation.y=flat=a;return true
  }
  function squelch(){                                                      // one soft wet blink
   const c=ctx.footAudio?.();if(!c||c.state!=='running'||mute)return
   const b=c.createBuffer(1,c.sampleRate*.09|0,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(random()*2-1)*(random()<.35?1:.25)
   for(const [at,f,v] of [[0,900,.05],[.17,1500,.035]]){
    const n=c.createBufferSource(),k=c.createBiquadFilter(),g=c.createGain(),t=c.currentTime+at
    n.buffer=b;k.type='bandpass';k.Q.value=3.5;k.frequency.setValueAtTime(f,t);k.frequency.exponentialRampToValueAtTime(f*.42,t+.08)
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.012);g.gain.exponentialRampToValueAtTime(.0004,t+.085)
    n.connect(k).connect(g).connect(c.destination);n.start(t)
   }
  }
  let mute=false
  const segment=(x,z,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,k=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz));return hypot(x-a.x-dx*k,z-a.z-dz*k)}
  const toRoute=(x,z)=>min(segment(x,z,spawn,relays[0]),segment(x,z,relays[0],door),segment(x,z,door,relays[1]),segment(x,z,relays[1],spawn))
  return {
   start(){
    if(!forest())return false
    const h=heading(),list=woods.filter(t=>{const d=off(t.x,t.z);return d>C.near&&d<C.far&&!seesTall(t.x,t.z,.6)})
    list.sort((a,b)=>toRoute(a.x,a.z)+4*abs(wrap(bearing(a.x,a.z)-h))-toRoute(b.x,b.z)-4*abs(wrap(bearing(b.x,b.z)-h)))
    for(tree of list)if(seat()){open=1;shut=blinked=false;wink=1;until=between(C.most);socket.visible=true;return true}
    return false
   },
   tick(s,t){
    mute=s.muted
    const p=socket.position,d=off(p.x,p.z),v=sees(p.x,p.y,p.z,.25)
    if(d<C.shut)shut=true
    else if(shut&&d>C.open&&!v){shut=false;seat()}                        // it opens behind your back, turned your way
    if(d<C.blink&&!shut&&!blinked){blinked=true;wink=0;squelch()}
    wink=min(1,wink+dt/.42)
    open+=((shut?0:1)-open)*(1-Math.exp(-dt*9));const lids=(open<.01?0:open)*(1-sin(PI*wink))
    top.rotation.x=-.5*lids;low.rotation.x=PI+.34*lids
    // Look exactly at them, as far as an eye can turn in its socket.
    to.set(player.x-p.x,player.y+1.61-p.y,player.z-p.z);const a=clamp(wrap(atan2(to.x,to.z)-flat),-.75,.75),b=clamp(atan2(to.y,hypot(to.x,to.z)),-.45,.45)
    want.setFromUnitVectors(front,q.set(sin(a)*cos(b),sin(b),cos(a)*cos(b)));ball.quaternion.slerp(want,1-Math.exp(-dt*22))
    // The torch, by hand: this material is not one of three's.
    torch.getWorldPosition(u.lampAt.value);torch.target.getWorldPosition(u.lampTo.value);u.lampTo.value.sub(u.lampAt.value).normalize()
    const k=torch.visible?torch.intensity:0;u.lampC.value.set(torch.color.r*k,torch.color.g*k,torch.color.b*k)
    u.cone.value.set(cos(torch.angle),cos(torch.angle*(1-torch.penumbra)),torch.distance||99,torch.decay);u.density.value=scene.fog?.density??0
    q.copy(p).sub(u.lampAt.value).normalize();const lit=torch.visible&&d<20&&q.dot(u.lampTo.value)>.93
    u.wide.value+=((lit?.1:.3)-u.wide.value)*(1-Math.exp(-dt*(lit?7:1.6)))
    return t>until&&!v
   },
   stop(){socket.visible=false}
  }
 })()

 // ============================================================ WHEN
 const plays={lighthouse,twin,trees,sea:calmSea,prints,horizon,facing,door:portal,sky,torch:beam,leaving,pit,eye,knot}
 const forced=/weird=(\w+)/.exec(globalThis.location?.hash??'')?.[1]
 let take=-1,plan=[],due=0,since=0,playing=null,name='',tries=0,loud=0,warm=true
 function roll(n){                                                        // the same take always rolls the same dice
  const r=lcg((session^Math.imul(n,2654435761))>>>0);r();r()
  const got=EVENTS.filter(e=>r()<1/e.odds).map(e=>e.name)
  while(got.length>TUNE.most)got.splice(floor(r()*got.length),1)
  if(r()<.5)got.reverse()
  due=now+between(TUNE.first,r);plan=got
  if(forced&&plays[forced]){plan=[forced];due=now+TUNE.force}
 }
 function end(){
  const p=playing;playing=null;name='';due=now+between(TUNE.gap)
  p?.stop()
 }
 function hide(){                                                         // everything was drawn once, out of sight, behind the menu
  warm=false
  for(const o of own){o.visible=false;o.position.y=0;if(o.isMesh)o.frustumCulled=o.userData.cull??o.frustumCulled}
  for(const p of litter.list){litter.home(p);p.m.visible=true}
  if(tester)tester.visible=false
 }
 // Compile our shaders while the menu is up: below the sea bed, never culled.
 let tester=null
 for(const o of own){o.userData.cull=o.frustumCulled;o.frustumCulled=false;o.position.y=-60}
 if(water){tester=new T.Mesh(new T.PlaneGeometry(.1,.1).rotateX(-PI/2),water.material);tester.frustumCulled=false;scene.add(tester)}

 function update(s){
  now=s.elapsed;dt=s.dt;yaw=s.yaw;loc=s.loc
  if(warm)hide()
  if(s.take!==take){if(playing)end();take=s.take;pastN=0;pastAt=0;lastSeen.fill(now);roll(take)}
  if(s.dead>0)return
  aim(s);remember();litter.cull()
  if(ctx.shared.threat>TUNE.threat||ctx.shared.onStage?.())loud=now
  if(playing){
   let done=true
   try{done=playing.tick(s,now-since)}catch(e){console.warn('horror/weird: '+name+' stopped',e)}
   if(done)end()
   return
  }
  if(!plan.length||now<due||s.top||s.won||!forced&&now-loud<TUNE.calm)return
  const p=plays[plan[0]];due=now+TUNE.retry
  if(p?.start(s)){playing=p;name=plan.shift();since=now;tries=0}
  else if(!p||++tries*TUNE.retry>TUNE.patience){plan.shift();tries=0}
 }
 return {update,get playing(){return name},get plan(){return plan},plays,forest,litter,roll}
}
