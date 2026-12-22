// Stretched space. The island looks its size but does not walk its size.
// pace() is a direction-dependent speed multiplier: 1 is ordinary ground,
// below 1 the ground is longer than it looks, above 1 it is shorter.
// Each field gives a factor 1+(strength-1)*weight(place)*alignment(heading)^2;
// every weight and alignment is smooth, so the product never snaps.
const DEG=Math.PI/180
const TUNE={
 // The tower law (laws.mjs) harms anyone slower than 1 m/s, and walking is
 // 3.9 m/s, so .27 is the slowest space may get without becoming lethal.
 min:.27,max:1.25,
 spawn:{x:0,z:32,inner:6,outer:11},          // no stretch inside inner
 breath:{period:40,depth:.12},               // strength relaxes by up to depth
 approach:{outer:22,near:13,core:4.5,knee:.92,slow:.27,around:1.08},
 // Bearings are degrees from south (+z) turning toward east (+x), seen from the tower.
 // The layout is seeded elsewhere, so create() picks the clearest wedge between
 // lo and hi, nearest to prefer; each take sways it by up to sway.
 truth:{prefer:120,lo:95,hi:200,sway:8,clear:12,edge:38},
 fen:{x:-9,z:7,soft:4.5,eastWest:.4,northSouth:1.12},
 shortcut:{x:-12,z:19,ax:-16,az:-18,half:8,fadeLong:4,core:1.3,edge:3.6,fast:1.25},
 lens:{wide:16,tight:7,lo:60,hi:84,ease:1.1,release:2.2},
 stakes:{count:7,from:6.5,to:21},
 pegs:{every:3,max:70,minGround:.3}
}
const {sin,cos,max,min,sqrt,hypot,exp,abs,PI}=Math
// 0 at a, 1 at b; a may be larger than b
const smooth=(a,b,v)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}

export function create(ctx){
 if(ctx.burnMode)return {update(){},pace(){return 1}}
 const {T,scene,cam,ground,player,tower}=ctx
 const {approach:A,truth:R,fen:F,shortcut:C,spawn:S,lens:L}=TUNE
 const cl=hypot(C.ax,C.az),cax=C.ax/cl,caz=C.az/cl
 const cosClear=cos(R.clear*DEG),cosEdge=cos(R.edge*DEG)
 // Precomputed by update(): the true bearing and how deep each field breathes.
 let tx=0,tz=1,b0=1,b1=1,b2=1

 function pace(x,z,dx,dz){
  if(!dx&&!dz)return 1
  const sx=x-S.x,sz=z-S.z,free=smooth(S.inner,S.outer,sqrt(sx*sx+sz*sz))
  if(!free)return 1
  let k=1
  // a. The long approach: heading in is long, going round is brisk, leaving is normal.
  const rx=x-tower.x,rz=z-tower.z,r=max(.5,sqrt(rx*rx+rz*rz))
  if(r<A.outer){
   const w=A.knee*smooth(A.outer,A.near,r)+(1-A.knee)*smooth(A.near,A.core,r)
   const inward=-(dx*rx+dz*rz)/r,toward=max(0,inward)
   const shut=1-smooth(cosEdge,cosClear,(rx*tx+rz*tz)/r)
   k*=1+(A.slow-1)*w*b0*shut*toward*toward
   k*=1+(A.around-1)*w*(1-inward*inward)
  }
  // b. The fen drag: long east to west, short north to south.
  if(x<F.x&&z<F.z){
   const w=smooth(F.x,F.x-F.soft,x)*smooth(F.z,F.z-F.soft,z)*b1
   k*=1+w*((F.eastWest-1)*dx*dx+(F.northSouth-1)*dz*dz)
  }
  // c. The shortcut: a narrow strip of beach, short along its own axis.
  const px=x-C.x,pz=z-C.z,along=abs(px*cax+pz*caz),off=abs(px*caz-pz*cax)
  if(off<C.edge&&along<C.half+C.fadeLong){
   const w=smooth(C.half+C.fadeLong,C.half,along)*smooth(C.edge,C.core,off)*b2,d=dx*cax+dz*caz
   k*=1+(C.fast-1)*w*d*d
  }
  k=1+(k-1)*free
  return max(TUNE.min,min(TUNE.max,k))
 }

 // d. Breathing. Each field only ever relaxes from full strength, so TUNE.min holds.
 function breathe(t){
  const a=t*2*PI/TUNE.breath.period,h=TUNE.breath.depth/2
  b0=1-h+h*cos(a);b1=1-h+h*cos(a+2.1);b2=1-h+h*cos(a+4.2)
 }
 const solid=(x,z)=>ground(x,z)<.3||ctx.blockers.some(([a,b,r])=>hypot(x-a,z-b)<r+.3)
 function openWedge(){
  let best=R.prefer,least=Infinity
  for(let b=R.lo;b<=R.hi;b++){
   let cost=abs(b-R.prefer)*.02
   for(let d=-R.sway;d<=R.sway;d+=2)for(let r=4.2;r<=A.outer;r+=.4)
    if(solid(tower.x+sin((b+d)*DEG)*r,tower.z+cos((b+d)*DEG)*r))cost++
   if(cost<least){least=cost;best=b}
  }
  return best
 }
 const trueBearing=openWedge()
 const bearing=take=>(trueBearing+R.sway*sin((take-1)*1.9))*DEG

 // Marks. Neither kind blocks movement.
 const clear=(x,z,pad)=>ground(x,z)>=TUNE.pegs.minGround&&
  !ctx.blockers.some(([a,b,r])=>hypot(x-a,z-b)<r+pad)
 // Leaning stakes stand beside the true approach and all lean toward the tower.
 const stakeGeo=new T.CylinderGeometry(.03,.065,1.5,6).translate(0,.6,0)
 const stakeMat=new T.MeshLambertMaterial({color:0xb9ab92})
 const stakes=Array.from({length:TUNE.stakes.count},()=>{
  const m=new T.Mesh(stakeGeo,stakeMat);scene.add(m);return m
 })
 const up=new T.Vector3(0,1,0),lean=new T.Vector3()
 function plant(take){
  const a=bearing(take);tx=sin(a);tz=cos(a)
  stakes.forEach((m,i)=>{
   const r=TUNE.stakes.from+(TUNE.stakes.to-TUNE.stakes.from)*i/(stakes.length-1)
   // Try each side of the line so a boulder or tree does not swallow the stake.
   m.visible=false
   for(const side of [.8,-.8,1.5,-1.5]){
    const x=tower.x+tx*r+tz*side,z=tower.z+tz*r-tx*side
    if(!clear(x,z,.15))continue
    m.position.set(x,ground(x,z),z)
    m.quaternion.setFromUnitVectors(up,lean.set(-tx*.34+.09*sin(i*2.7),1,-tz*.34+.09*cos(i*3.1)).normalize())
    m.scale.setScalar(.85+.2*sin(i*1.7)**2)
    m.visible=true;break
   }
  })
 }
 // Survey pegs: equal steps of walked distance, so they crowd where space is long.
 const pegs=new T.InstancedMesh(new T.BoxGeometry(.09,.55,.09).translate(0,.2,0),
  new T.MeshLambertMaterial({color:0xc9c2b2}),TUNE.pegs.max)
 function survey(){
  const o=new T.Object3D();let n=0
  function line(x0,z0,x1,z1,side){
   const len=hypot(x1-x0,z1-z0),dx=(x1-x0)/len,dz=(z1-z0)/len,h=.05
   let walked=TUNE.pegs.every
   for(let q=0;q<len&&n<TUNE.pegs.max;q+=h){
    const x=x0+dx*q,z=z0+dz*q
    if(walked>=TUNE.pegs.every){
     walked-=TUNE.pegs.every
     const a=x+dz*side,b=z-dx*side
     if(clear(a,b,.1)){
      o.position.set(a,ground(a,b),b);o.rotation.set(.12*sin(n*2.3),n*.9,.12*cos(n*1.7))
      o.updateMatrix();pegs.setMatrixAt(n++,o.matrix)
     }
    }
    walked+=h/pace(x,z,dx,dz)
   }
  }
  const {x,z}=tower,fen=ctx.relays[0]
  line(x,z+22,x,z+5,1.2)                                       // the obvious path to the door
  line(x-20,z+9.3,x-4.6,z+2.1,1)                                // the line in from the fen
  line(F.x-1,fen.z,fen.x+1.5,fen.z,1)                           // fen, long axis
  line(fen.x,F.z-1,fen.x,fen.z+1.5,1)                           // fen, short axis
  line(C.x-cax*11,C.z-caz*11,C.x+cax*11,C.z+caz*11,1.2)         // the shortcut
  pegs.count=n;pegs.instanceMatrix.needsUpdate=true;pegs.computeBoundingSphere()
  scene.add(pegs)
 }

 let planted=1
 plant(1);survey();breathe(0)

 // The lens. island.js never writes cam.fov, so it can be eased here: wider as
 // the player walks into long ground (the tower recedes), tighter in short ground.
 const base=cam.fov,still=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
 let fov=base,lx=player.x,lz=player.z
 function update(s){
  if(s.take!==planted){planted=s.take;plant(s.take)}
  breathe(s.elapsed)
  const mx=player.x-lx,mz=player.z-lz,m=hypot(mx,mz)
  lx=player.x;lz=player.z
  let want=base
  // m<1.5 ignores respawns and the climb to the gallery
  if(!s.dead&&!s.top&&!still?.matches&&m>.3*s.dt&&m<1.5){
   const k=pace(player.x,player.z,mx/m,mz/m)
   want+=k<1?L.wide*(1-k)/(1-TUNE.min):-L.tight*(k-1)/(TUNE.max-1)
  }
  want=max(L.lo,min(L.hi,want))
  fov+=(want-fov)*(1-exp(-s.dt/(want===base?L.release:L.ease)))
  if(abs(fov-cam.fov)>.05){cam.fov=fov;cam.updateProjectionMatrix()}
 }
 return {update,pace,trueBearing}
}
