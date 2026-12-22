// Ten fixed places on the outer island. Same layout every run; a few details change per take.
//
//  name          x      z      r    where        what                             slightly wrong
//  shack        35.5   43.5    4    south-east   hut to walk into, lantern, HIDE  the cot is made; one more tally mark each take
//  trawler     -33.5  -40      8    north-west   hull on its side, HIDE           the anchor chain runs taut inland, into the sand
//  mast         40.5  -40      7    north-east   36 m lattice, slow red lamp      its power cable is cut; every seventh blink is missed
//  walls       -19     43     14    south-west   four broken drystone runs        one clean white stone, somewhere else each take
//  causeway    -47     20.5    4    west shore   stones out to an islet           a chair on the islet comes closer each take
//  slipway      10     65      8    south        rails, winch, raised boat, HIDE  three oars, one far too long
//  stakes       50    -15     12    east         old fence line, runs into sea    one pale new post, somewhere else each take
//  well        -10    -47      3    north        ring of stone, deep shaft        the lid is scratched on its underside
//  washing      42      5      6    east         a line of washing                dry, over a patch of dry sand, in the rain
//  cairns      -35    -12.5    8    west         stacked stones                   a small new cairn for every take you lost
//
// Hides (ctx.shared.hides): the shack, the trawler's hold, under the raised boat.
// The sites were picked to miss the boulders and trees that island.js scatters. If
// the terrain changes the scatter, create() shifts a building up to 3 m to stay clear
// (and updates PLACES), and always clears the grass inside. Nothing here kills.
import {salt} from './salt.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const PLACES=[
 {name:'shack',x:35.5,z:43.5,r:4},{name:'trawler',x:-33.5,z:-40,r:8},{name:'mast',x:40.5,z:-40,r:7},
 {name:'walls',x:-19,z:43,r:14},{name:'causeway',x:-47,z:20.5,r:4},{name:'slipway',x:10,z:65,r:8},
 {name:'stakes',x:50,z:-15,r:12},{name:'well',x:-10,z:-47,r:3},{name:'washing',x:42,z:5,r:6},
 {name:'cairns',x:-35,z:-12.5,r:8}
]
const {sin,cos,hypot,PI,abs,max,min,floor,sqrt,sign}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v)), mix=(a,b,t)=>a+(b-a)*t

// Colours of the one shared material, carried as vertex colours.
const IRON=0x514941,RUST=0x774630,IVORY=0xe4ddd5,WOOD=0x7d6f5d,PALE=0xb3a48a,STONE=0x5c5c57,DARK=0x23282a,CLOTH=0xf3efe6

export function create(ctx){
 const {T,scene,ground,player,torch,blockers}=ctx,hides=ctx.shared.hides
 let seed=90210
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const V=(x,y,z)=>new T.Vector3(x,y,z),UP=V(0,1,0)
 const old=blockers.slice() // island.js's own rocks and trees
 const free=(x,z,pad)=>ground(x,z)>.42&&!old.some(b=>hypot(x-b[0],z-b[1])<b[2]+pad)

 // --- One weathered material: tiling value noise with rain streaks, as map and bump.
 function grain(){
  const n=128,data=new Uint8Array(n*n*4),grids=[8,16,64].map(k=>[k,Float32Array.from({length:k*k},rand)])
  const streak=Float32Array.from({length:32},rand),ease=t=>t*t*(3-2*t)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   let v=0
   grids.forEach(([k,g],o)=>{
    const x=i/n*k,y=j/n*k,a=floor(x),b=floor(y),u=ease(x-a),w=ease(y-b),at=(p,q)=>g[p%k+q%k*k]
    v+=mix(mix(at(a,b),at(a+1,b),u),mix(at(a,b+1),at(a+1,b+1),u),w)*[.45,.3,.25][o]
   })
   const s=i/4,c=floor(s);v=.74*v+.26*mix(streak[c],streak[(c+1)%32],s-c)
   const p=(i+j*n)*4;data[p]=data[p+1]=data[p+2]=255*clamp(.42+.72*v);data[p+3]=255
  }
  const t=new T.DataTexture(data,n,n,T.RGBAFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4
  t.needsUpdate=true;return t
 }
 const map=grain()
 const worn=salt(T,map,ctx.surfaces)

 // --- A place gathers primitives in its own frame (x along, z out, y from the
 // ground at its centre) and becomes a single mesh.
 const paint=new T.Color(),p=V(0,0,0),q=V(0,0,0),matrix=new T.Matrix4(),e=new T.Euler(),turn=new T.Quaternion(),one=V(1,1,1)
 // Local (x,z) of a world point in a frame at o turned by ry.
 const within=(o,ry,x,z,hx,hz)=>{const a=x-o.x,b=z-o.z;return abs(a*cos(ry)-b*sin(ry))<hx&&abs(a*sin(ry)+b*cos(ry))<hz}
 const mown=[]
 ctx.shared.indoors=(x,z)=>mown.some(m=>within(m.o,m.ry,x,z,m.hx+.62,m.hz+.62))
 function mow(){ // flatten island.js's grass inside buildings
  scene.traverse(o=>{
   if(!o.isInstancedMesh||!(o.material.alphaTest>0))return
   const a=o.instanceMatrix.array
   for(let i=0;i<o.count;i++)if(mown.some(m=>within(m.o,m.ry,a[16*i+12],a[16*i+14],m.hx,m.hz)))a.fill(0,16*i,16*i+11)
   o.instanceMatrix.needsUpdate=true
  })
 }
 // hx,hz: half size of a footprint to keep free of rocks, trees and grass.
 function place(name,ry=0,hx=0,hz=0,o=PLACES.find(o=>o.name===name)){
  if(hx){
   const ox=o.x,oz=o.z,ok=()=>!old.some(b=>within(o,ry,b[0],b[1],hx+b[2],hz+b[2]))
   for(let i=0;i<72&&!ok();i++){const r=.5*(1+floor(i/12));o.x=ox+r*cos(i*PI/6);o.z=oz+r*sin(i*PI/6)}
   mown.push({o,ry,hx,hz})
  }
  const {x:X,z:Z}=o,Y=ground(X,Z),s=sin(ry),c=cos(ry),parts=[]
  const wx=(x,z)=>X+x*c+z*s,wz=(x,z)=>Z-x*s+z*c
  const P={o,X,Y,Z,wx,wz,
   at:(x,z)=>ground(wx(x,z),wz(x,z))-Y, // terrain height in this frame
   block(x,z,r){ctx.contact(wx(x,z),wz(x,z),r+.58,.56);const b=[wx(x,z),wz(x,z),r];blockers.push(b);return b},
   // A row of circles closer together than the player is wide.
   fence(x0,z0,x1,z1,r=.2){
    const n=Math.ceil(hypot(x1-x0,z1-z0)/max(.42,r*1.5))||1
    for(let i=0;i<=n;i++)P.block(mix(x0,x1,i/n),mix(z0,z1,i/n),r)
   },
   hide(x,z,r){hides.push({x:wx(x,z),z:wz(x,z),r})},
   // o.shade(p,n) scales the colour; grime darkens what is near the sand unless o.clean; o.plain has no stains.
   bake(geo,color,o={}){
    const g=geo.index?geo.toNonIndexed():geo,a=g.attributes.position,n=g.attributes.normal
    const finish=new Float32Array(a.count*2)
    const type=o.stone?2:o.plain?3:color===WOOD||color===PALE?0:color===STONE||color===0x9a8d72?2:1
    const uv=new Float32Array(a.count*2),rgb=new Float32Array(a.count*3)
    paint.set(color).multiplyScalar(o.clean?1:.78+.4*rand())
    for(let i=0;i<a.count;i+=3){
     // project the texture along each face's main axis
     p.fromBufferAttribute(n,i).add(q.fromBufferAttribute(n,i+1)).add(q.fromBufferAttribute(n,i+2))
     const ax=abs(p.x),ay=abs(p.y),az=abs(p.z),k0=o.plain?.36:1
     for(let k=i;k<i+3;k++){
      p.fromBufferAttribute(a,k);q.fromBufferAttribute(n,k)
      uv[2*k]=(ax>ay&&ax>az?p.z:p.x)*k0;uv[2*k+1]=(ay>=ax&&ay>=az?p.z:p.y)*k0
      if(o.horizontal){const t=uv[2*k];uv[2*k]=uv[2*k+1];uv[2*k+1]=t}
      finish[k*2]=type;finish[k*2+1]=o.clean?1:p.y-P.at(p.x,p.z)
      const f=(o.clean?1:.45+.55*clamp((p.y-P.at(p.x,p.z))/.8))*(o.shade?o.shade(p,q):1)
      rgb[3*k]=paint.r*f;rgb[3*k+1]=paint.g*f;rgb[3*k+2]=paint.b*f
     }
    }
    const out=new T.BufferGeometry()
    out.setAttribute('finish',new T.BufferAttribute(finish,2));out.setAttribute('position',a);out.setAttribute('normal',n)
    out.setAttribute('uv',new T.BufferAttribute(uv,2));out.setAttribute('color',new T.BufferAttribute(rgb,3))
    return out
   },
   add(geo,color,x=0,y=0,z=0,o={}){
    geo.applyMatrix4(matrix.compose(p.set(x,y,z),turn.setFromEuler(e.set(o.rx||0,o.ry||0,o.rz||0,'YXZ')),one))
    parts.push(P.bake(geo,color,o))
   },
   box(x,y,z,w,h,d,color,o){
    const edge=min(w,h,d)
    const g=edge>.024&&max(w,h,d)>.25?new RoundedBoxGeometry(w,h,d,1,min(edge*.22,.017)):new T.BoxGeometry(w,h,d)
    P.add(g,color,x,y,z,{horizontal:w>h&&w>d,...o})
   },
   rod(a,b,r,color,o={}){
    const d=q.subVectors(b,a),len=d.length(),g=new T.CylinderGeometry(o.end??r,r,len,o.sides||6)
    g.applyQuaternion(turn.setFromUnitVectors(UP,d.divideScalar(len)))
    P.add(g,color,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,o)
   },
   rock(x,y,z,r,color=STONE,flat=.68){
    const g=new T.IcosahedronGeometry(r,2).rotateX(rand()*6).rotateZ(rand()*6)
    const vertices=g.attributes.position
    for(let j=0;j<vertices.count;j++){
     const u=vertices.getX(j)/r,v=vertices.getY(j)/r,w=vertices.getZ(j)/r
     const scale=r*(1+.117*sin(6*u+z)*cos(v*3+x)+.111*sin(w*4+y)+.045*cos(12*u+9*v))
     vertices.setXYZ(j,1.24*u*scale,flat*scale*Math.tanh(v*1.65),w*scale)
    }
    // Preserve interpolated normals across the chipped edges.
    const normal=g.attributes.normal
    for(let j=0;j<vertices.count;j++){
     p.set(vertices.getX(j)/1.44+.022*cos(vertices.getY(j)*27),vertices.getY(j)/(flat*flat),vertices.getZ(j)+.028*sin(vertices.getX(j)*28)).normalize()
     normal.setXYZ(j,p.x,p.y,p.z)
    }
    P.add(g,color,x,y,z,{ry:rand()*6,stone:true})
   },
   put(m){m.position.set(X,Y,Z);m.rotation.y=ry;scene.add(m);return m},
   done(){
    const m=new T.Mesh(mergeGeometries(parts),worn)
    m.name=name;m.castShadow=m.receiveShadow=true;return P.put(m)
   }}
  return P
 }
 // A boat's skin between girth u0 and u1 (-1 one gunwale, 0 keel, 1 the other). Keel at y=0, bow at +x.
 function skin(L,beam,depth,u0,u1,inset=0){
  const g=new T.PlaneGeometry(1,1,24,8),a=g.attributes.position
  for(let i=0;i<a.count;i++){
   const t=a.getX(i)+.5,u=mix(u0,u1,a.getY(i)+.5),v=u*PI/2
   const w=(beam/2-inset)*(t<.55?.78+.22*sin(t/.55*PI/2):cos(((t-.55)/.45)**1.7*PI/2))
   const keel=depth*.55*max(0,(t-.72)/.28)**2+inset,top=depth*(1+.2*(2*t-1)**2)
   a.setXYZ(i,(t-.5)*L,mix(top,keel,cos(v)**.7),w*sign(v)*abs(sin(v))**.75)
  }
  g.computeVertexNormals();return g
 }
 const stern=(L,beam,depth)=>{ // flat transom closing the hull
  const s=new T.Shape();s.moveTo(-.39*beam,1.2*depth)
  for(let i=-6;i<=6;i++){const v=i/6*PI/2;s.lineTo(.39*beam*sign(v)*abs(sin(v))**.75,mix(1.2*depth,0,max(0,cos(v))**.7))}
  return new T.ShapeGeometry(s).rotateY(-PI/2).translate(-L/2,0,0)
 }
 const ticks=[] // run when a take begins: f(take)

 // --- 1. The keeper's shack. Door on the seaward side, window looking inland.
 const lantern={x:0,y:0,z:0,heat:0,lit:false}
 {
  const P=place('shack',1.1,2.7,2.2),{at,box,rod}=P,A=2.4,B=1.9
  let high=-9
  for(let x=-A;x<=A;x+=.6)for(let z=-B;z<=B+.01;z+=.475)high=max(high,at(x,z))
  const roof=z=>high+2.32-.09*z // underside, falling toward the sea
  const inside={shade:(a,n)=>abs(a.x+n.x*.1)<A&&abs(a.z+n.z*.1)<B&&a.y+n.y*.1<roof(a.z)?.36:1}
  const door=1.15,W=.62,win=[-.1,1]
  function wall(x0,z0,x1,z1,cut){ // upright boards; cut(along) gives [from,to] open heights
   const len=hypot(x1-x0,z1-z0),n=Math.round(len/.2)
   for(let i=0;i<n;i++){
    const t=(i+.5)/n,x=mix(x0,x1,t),z=mix(z0,z1,t),g=at(x,z),o={...inside,ry:x0===x1?PI/2:0}
    const board=(a,b)=>b>a&&box(x+rand()*.012,(a+b)/2,z+rand()*.012,len/n-.012,b-a,.05,WOOD,o)
    const gap=cut?.(x),top=roof(z)+.03
    if(gap){board(g-.4,g+gap[0]);board(g+gap[1],top)}else board(g-.4,top-rand()*.03)
   }
  }
  wall(-A,B,A,B,x=>abs(x-door)<W&&[-.4,2.02])
  wall(-A,-B,A,-B,x=>x>win[0]&&x<win[1]&&[1.2,1.95])
  wall(-A,-B,-A,B);wall(A,-B,A,B)
  for(const x of [-A,A])for(const z of [-B,B])box(x,at(x,z)+1.1,z,.14,3,.14,IRON,inside)
  for(const s of [-1,1])box(door+s*(W+.06),at(door,B)+1,B,.1,2.2,.16,PALE,inside)
  box(door,at(door,B)+2.06,B,1.5,.12,.16,PALE,inside)
  const wy=at(.45,-B)
  for(const y of [1.17,1.98])box(.45,wy+y,-B,1.36,.07,.2,PALE,inside)
  for(const x of [win[0]-.09,win[1]+.09])box(x,wy+1.57,-B,.08,.86,.18,PALE,inside)
  box(.45,wy+1.57,-B,.035,.8,.04,IRON,inside)
  // The door stands folded back against the wall, off its latch.
  box(door-1.32,at(door-1.3,B)+1,B+.09,1.2,1.98,.05,RUST);box(door-1.32,at(door-1.3,B)+1.5,B+.13,1.1,.12,.03,IRON)
  // Copper straps, nail heads, salt-stained battens and a slack power lead.
  const trim={clean:true}
  const threshold=at(door-1.3,B)
  for(const y of [.22,1.77]){
   box(door-1.32,threshold+y,B+.13,1.15,.071,.035,DARK,trim)
   for(let j=0;j<5;j++)rod(V(-.61+j*.22,threshold+y,B+.14),V(-.61+j*.22,threshold+y,B+.158),.013,IRON,trim)
  }
  rod(V(-.62,threshold+.91,B+.14),V(-.62,threshold+1.18,B+.14),.028,PALE,trim)
  for(let j=0;j<6;j++)box(-.18,threshold+1.71-.052*j,B+.142,.57,.032,.06,IRON,{rx:-.37,clean:true})
  for(const edge of [-B,B]){
   box(0,roof(edge)-.07,edge*1.024,5.21,.16,.126,WOOD,trim)
   for(let j=0;j<24;j++){
    const x=-2.3+j*.2
    for(const y of [.23,.31])rod(V(x,roof(edge)-y,edge),V(x,roof(edge)-y,edge*1.026),.014,RUST,trim)
   }
  }
  for(let i=0;i<4;i++)box(-1.59,roof(B)-.41-i*.105,B+.045,.81,.076,.095,IRON,{clean:true,rx:-.43})
  for(const x of [-2.1,-1.08])box(x,roof(B)-.56,B+.056,.075,.55,.12,WOOD,trim)
  const wire=(u)=>V(-2.69+u*4.71,roof(B)+.15-.46*sin(PI*u),B+.31+.08*sin(2*PI*u))
  for(let i=0;i<32;i++)rod(wire(i/32),wire((i+1)/32),.012,DARK,trim)
  // Caged hurricane light under the eave, separate from the mission lantern.
  const l=V(.13,roof(B)-.51,B+.23)
  rod(V(l.x,roof(B),l.z),l,.014,DARK,trim)
  rod(l.clone().add(V(0,.075,0)),l.clone().add(V(0,.18,0)),.18,RUST,{end:.05,clean:true,sides:20})
  for(let i=0;i<6;i++){
   const a=l.clone().add(V(.08*sin(i*PI/3),.08,.08*cos(i*PI/3)))
   rod(a,a.clone().add(V(0,-.21,0)),.006,IRON,trim)
  }
  P.put(new T.Mesh(new T.SphereGeometry(.065,14,9).scale(1,1.46,1).translate(...l),new T.MeshBasicMaterial({color:0xffb86a})))
  const spill=new T.PointLight(0xff8944,2.1,3.8,1.65)
  spill.position.set(P.wx(l.x,l.z+.18),P.Y+l.y,P.wz(l.x,l.z+.18));scene.add(spill)
  const bloom=new T.Sprite(new T.SpriteMaterial({map:ctx.surfaces.halo,color:0xff7e39,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:.59}))
  bloom.position.copy(spill.position);bloom.scale.setScalar(1.58);scene.add(bloom)
  // Tin roof on rafters; one sheet has slipped.
  for(let i=0;i<9;i++){
   const x=-2.48+i*.62,z=i===6?.55:0
   const sheet=new T.BoxGeometry(.66,.027,4.5,48,1,3),v=sheet.attributes.position
   for(let j=0;j<v.count;j++)v.setY(j,v.getY(j)+.022*cos(v.getX(j)*PI*18/.66)+.014*sin(v.getZ(j)*3+i))
   sheet.computeVertexNormals()
   P.add(sheet,i%3?RUST:IRON,x,roof(z)+.09+(i%2)*.025,z,{rx:.09,shade:(a,n)=>n.y<0?.3:1})
  }
  for(const x of [-1.6,0,1.6])box(x,roof(0)+.01,0,.09,.12,3.9,WOOD,{rx:.09,shade:()=>.4})
  rod(V(-1.9,roof(-1.2),-1.2),V(-1.9,roof(-1.2)+1.1,-1.2),.1,IRON)
  // Floorboards follow the ground, since the player's feet do.
  for(let i=0;i<18;i++){
   const g=new T.BoxGeometry(.255,.03,2*B-.06,1,1,8),a=g.attributes.position,x=-A+.14+i*.267
   for(let k=0;k<a.count;k++)a.setY(k,a.getY(k)+at(x+a.getX(k),a.getZ(k))+.035)
   P.add(g,WOOD,x,0,0,{clean:true,shade:()=>.34+.1*(i%3)})
  }
  // The cot: tight clean linen in a rotten room.
  const cx=-1.88,cz=-.62,cy=at(cx,cz)
  for(const x of [-.36,.36])for(const z of [-.92,.92])box(cx+x,cy+.3,cz+z,.05,z<0?1:.75,.05,IRON)
  box(cx,cy+.36,cz,.74,.06,1.86,IRON)
  box(cx,cy+.47,cz,.72,.16,1.84,CLOTH,{clean:true,plain:true,shade:()=>.55});box(cx,cy+.53,cz+.3,.77,.1,1.2,0x59656b,{clean:true,plain:true,shade:()=>.6})
  box(cx,cy+.585,cz-.26,.77,.012,.2,CLOTH,{clean:true,plain:true,shade:()=>.62});box(cx,cy+.59,cz-.68,.52,.1,.3,CLOTH,{clean:true,plain:true,shade:()=>.62})
  // Table, tin cup, and the lantern that can be woken.
  const tx=1.95,tz=-1.02,ty=at(tx,tz)
  box(tx,ty+.75,tz,.66,.05,1.1,WOOD,{shade:()=>.6})
  for(const x of [-.27,.27])for(const z of [-.47,.47])box(tx+x,ty+.36,tz+z,.06,.76,.06,WOOD,{shade:()=>.6})
  rod(V(tx+.12,ty+.77,tz+.36),V(tx+.12,ty+.86,tz+.36),.04,IVORY,{shade:()=>.35})
  const lx=tx-.08,ly=ty+.78,lz=tz-.05
  rod(V(lx,ly,lz),V(lx,ly+.07,lz),.1,IRON);rod(V(lx,ly+.27,lz),V(lx,ly+.35,lz),.09,IRON,{end:.04})
  for(let i=0;i<4;i++)rod(V(lx+.08*cos(i*PI/2),ly+.05,lz+.08*sin(i*PI/2)),V(lx+.08*cos(i*PI/2),ly+.29,lz+.08*sin(i*PI/2)),.007,IRON)
  // A dead electric lamp on its flex.
  rod(V(-.2,roof(.1),.1),V(-.2,roof(.1)-.32,.1),.008,DARK);rod(V(-.2,roof(.1)-.42,.1),V(-.2,roof(.1)-.3,.1),.17,IRON,{end:.03})
  P.done()

  const glass=P.put(new T.Mesh(new T.CylinderGeometry(.062,.062,.2,10).translate(lx,ly+.17,lz),new T.MeshBasicMaterial({color:0x1c1a15})))
  // One light, always present: switching its visibility would recompile every shader.
  const glow=new T.PointLight(0xff9d45,0,7,1.7)
  Object.assign(lantern,{x:P.wx(lx,lz),y:P.Y+ly+.17,z:P.wz(lx,lz),glass,glow,cold:new T.Color(0x1c1a15),hot:new T.Color(0xffc06a),
   within:()=>within(P.o,1.1,player.x,player.z,A,B)})
  glow.position.set(P.wx(lx-.1,lz),lantern.y+.25,P.wz(lx-.1,lz));scene.add(glow)
  ticks.push(()=>{lantern.heat=0;lantern.lit=false;glow.intensity=0;glass.material.color.copy(lantern.cold)})

  // Tally marks scratched beside the door, in fives. One more every take.
  const marks=P.put(new T.InstancedMesh(new T.BoxGeometry(.014,.15,.01),new T.MeshLambertMaterial({color:0xb8ae9a}),240))
  const base=max(at(-2.2,B),at(.2,B))+1.86
  for(let i=0;i<240;i++){
   const five=floor(i/5),k=i%5,x=-2.16+five%8*.3,y=base-floor(five/8)*.23
   e.set(0,0,k===4?1.15:rand()*.16-.08)
   matrix.compose(p.set(k===4?x+.07:x+k*.047,y+rand()*.012,B-.045),turn.setFromEuler(e),q.set(1,k===4?1.5:.9+rand()*.2,1))
   marks.setMatrixAt(i,matrix)
  }
  marks.computeBoundingSphere()
  ticks.push(take=>marks.count=min(240,112+take))

  P.fence(-A,-B,A,-B);P.fence(-A,-B,-A,B);P.fence(A,-B,A,B)
  P.fence(-A,B,door-.86,B);P.fence(door+.86,B,A,B) // 1.32 m between the jamb circles
  for(const z of [-1.25,-.62,0])P.block(cx-.02,z,.36)
  P.block(tx,-1.35,.33);P.block(tx,-.75,.33)
  P.hide(0,0,2)
 }

 // --- 2. The trawler, on its side with the open deck toward the sea. Bow at +x.
 {
  const P=place('trawler',-2.58,6.6,1.9),{at,box,rod}=P,L=13,D=2.9,roll=1.7
  const tilt=clamp((at(5,0)-at(-5,0))/10,-.12,.12),lie=g=>g.rotateX(roll).translate(0,1.55,-1.45).rotateZ(tilt)
  const h=(x,y)=>y+x*tilt
  for(const [a,b,color] of [[-1,-.86,IVORY],[-.86,-.34,DARK],[-.34,.34,RUST],[.34,.86,DARK],[.86,1,IVORY]]){
   P.add(lie(skin(L,4.4,D,a,b)),color)
   P.add(lie(skin(L,4.4,D,a,b,.07)),WOOD,0,0,0,{shade:()=>.3})
  }
  P.add(lie(stern(L,4.4,D)),DARK)
  for(const y of [-.66,-.34,0,.34,.66])P.add(lie(skin(L,4.4,D,y-.012,y+.012,-.025)),y?RUST:IRON,0,0,0,{shade:()=>.6}) // plate seams
  P.add(lie(new T.BoxGeometry(10.2,.34,.12).translate(-1.2,-.12,0)),IRON) // keel
  for(let i=0;i<7;i++){ // ribs
   const x=-4.8+i*1.35,w=2.2*(x<.65?1:cos(((x/L-.05)/.45)**1.7*PI/2))-.1
   let last=null
   for(let k=-6;k<=6;k++){
    const v=k/6*PI/2,g=new T.BoxGeometry(.01,.01,.01).translate(x,mix(D*1.02,.12,max(0,cos(v))**.7),w*sign(v)*abs(sin(v))**.75)
    lie(g).computeBoundingBox();const c=g.boundingBox.getCenter(V(0,0,0))
    if(last)rod(last,c,.06,WOOD,{sides:4,shade:()=>.45});last=c
   }
  }
  // What is left of the deck, now a wall, with the hold open between.
  for(const [x0,x1] of [[-6.4,-3.3],[2.7,4.6]])for(let y=-.5;y<3.1;y+=.24)
   if(rand()>.08){const x=(x0+x1)/2,w=x1-x0-rand()*.35;if(x1<0||y<2.7)box(x,h(x,y),1.42+.06*y,w,.21,.06,WOOD,{rz:tilt})}
  // Wheelhouse lying on its flank, windows full of sand.
  const hy=h(-4.9,1.15)
  box(-4.9,hy,2.45,2,2.1,1.9,IVORY,{rz:tilt});box(-4.9,hy,3.46,2.3,2.4,.12,RUST,{rz:tilt})
  for(const y of [-.62,.02,.66])box(-3.89,hy+y,2.75,.05,.48,.7,DARK,{rz:tilt,clean:true})
  box(-4.9,hy+1.06,2.7,1.3,.04,.6,DARK,{rz:tilt,clean:true})
  // Rub strips and an old net slung between the ribs. Leave the hold open.
  const clean={clean:true}
  for(const x of [-5.83,-4.02])for(let i=0;i<8;i++)rod(V(x,hy-.96+i*.28,3.5),V(x,hy-.96+i*.28,3.56),.028,IRON,clean)
  for(let i=0;i<3;i++){
   const x=-5.55+i*.65
   box(x,hy+.24,3.54,.52,.86,.038,DARK,clean)
   for(const d of [-.27,.27])box(x+d,hy+.24,3.58,.055,.99,.066,PALE,clean)
   for(const y of [-.22,.7])box(x,hy+y,3.59,.61,.055,.08,IRON,clean)
  }
  const net=(u,v)=>V(-4.1+u*4.95+.18*v*sin(u*5),h(4.95*u-4.1,3.54-.48*sin(PI*u)-v*(.38+1.48*(1-u)**2)),1.75+.13*sin(u*9+v*1.7))
  for(let i=0;i<28;i++)for(let j=0;j<7;j++){
   const u=i/28,v=j/7
   rod(net(u,v),net(u+1/28,v),j===0?.022:.005,j===0?PALE:IRON,clean)
   if(i%7!==4)rod(net(u,v),net(u,v+1/7),.006,WOOD,clean)
   if(!j&&i%4===0)P.add(new T.SphereGeometry(.076,10,6).scale(1.46,1,1),i%8?IVORY:RUST,...net(u,0),clean)
  }
  for(const x of [-4.1,2.98]){
   const y=h(x,1.53)
   P.add(new T.TorusGeometry(.38,.112,10,32),DARK,x,y,1.83,clean)
   rod(V(x,y+.4,1.86),V(x+.09,y+1.62,1.59),.021,PALE,clean)
  }
  // Fallen mast and boom.
  rod(V(3.5,h(3.5,1.1),1.4),V(4.3,at(4.3,5.2)+.12,5.2),.11,WOOD,{end:.07});rod(V(3.7,h(3.7,.8),2.4),V(2.9,at(2.9,4.6)+.06,4.6),.05,IRON)
  // Rudder and screw.
  box(-6.95,h(-6.9,1.5),-1.2,.7,.1,1.1,RUST);rod(V(-6.9,h(-6.9,1.5),-.6),V(-6.4,h(-6.4,1.5),-.6),.07,IRON)
  for(let i=0;i<3;i++)box(-6.75,h(-6.8,1.5)+.3*sin(i*2.1+.4),-.6+.3*cos(i*2.1+.4),.05,.26,.5,IRON,{rx:-(i*2.1+.4),ry:.4})
  // The anchor chain: taut, inland, down into dry sand.
  const from=V(5.9,h(5.9,1.75),-.5),to=V(8.6,at(8.6,-6.2)-.1,-6.2),links=44
  for(let i=0;i<links;i++){
   const g=new T.TorusGeometry(.085,.024,4,7).scale(1.45,1,1).rotateX(i%2*PI/2)
   g.applyQuaternion(turn.setFromUnitVectors(V(1,0,0),V(0,0,0).subVectors(to,from).normalize()))
   const c=V(0,0,0).lerpVectors(from,to,i/links);P.add(g,RUST,c.x,c.y,c.z)
  }
  P.done()
  P.fence(-6.4,-1.2,4,-1.2,.3);P.fence(-6.4,-1.2,-6.4,1.4,.3)
  P.fence(-6.4,1.45,-3.4,1.45,.2);P.fence(2.9,1.45,4.2,1.45,.2)
  P.fence(4.2,-1,4.2,1.2,.3);P.fence(4.9,-.7,6,-.5,.65)
  for(const x of [-5.5,-4.9,-4.3])for(const z of [2.1,2.8])P.block(x,z,.5)
  P.fence(3.65,2,4.25,5,.15)
  P.hide(-3.4,.1,1.5)
 }

 // --- 3. The radio mast.
 const lamp={mat:null}
 {
  const P=place('mast',2.37,1.3,1.3),{at,box,rod}=P,top=36,N=15
  const leg=(k,y)=>{const r=mix(.95,.2,y/top),a=k*2*PI/3+PI/6;return V(r*cos(a),y,r*sin(a))}
  for(let k=0;k<3;k++){
   const f=leg(k,0);rod(V(f.x,at(f.x,f.z)-.3,f.z),leg(k,top),.055,IRON,{end:.03,sides:5})
   box(f.x,at(f.x,f.z)+.08,f.z,.5,.4,.5,STONE)
   for(let i=0;i<N;i++){
    const y=.6+i*2.35;rod(leg(k,y),leg(k+1,y),.022,i%4?IRON:RUST,{sides:4});rod(leg(k,y),leg(k+1,y+2.35),.017,IRON,{sides:4})
   }
  }
  rod(V(0,top-.4,0),V(0,top+2.6,0),.03,IRON);rod(V(-.9,top-2,0),V(.9,top-2,0),.03,IRON)
  rod(V(0,top-.2,0),V(0,top+.25,0),.14,DARK)
  for(const [a,r] of [[PI,6.5],[PI+1.75,5.5],[PI-1.75,5.5]]){ // guys, inland and to both sides
   const x=r*sin(a),z=r*cos(a),y=at(x,z)
   rod(V(x,y+.3,z),V(0,25,0),.014,IRON,{sides:4});box(x,y+.12,z,.62,.5,.62,STONE);P.block(x,z,.42)
  }
  // The switch cabinet. Its supply cable is cut a pace away and neatly coiled.
  const cy=at(0,-1.5);box(0,cy+.55,-1.5,.7,1.3,.45,IRON);box(0,cy+.62,-1.74,.56,.95,.03,RUST);P.block(0,-1.5,.42)
  let last=V(.3,cy+.1,-1.5)
  for(let i=0;i<26;i++){
   const a=i*.62,r=i<5?0:.28+.004*i,x=i<5?.3+i*.26:1.75+r*cos(a),z=i<5?-1.5-.07*i:-1.8+r*sin(a),n=V(x,at(x,z)+.03+i*.004,z)
   rod(last,n,.02,DARK,{sides:4,clean:true});last=n
  }
  P.done();P.block(0,0,1.02)
  const n=32,data=new Uint8Array(n*n*4).fill(255)
  for(let i=0;i<n*n;i++){const d=hypot(i%n-15.5,floor(i/n)-15.5)/15.5;data[4*i+3]=255*clamp(max(0,1-d)**2.4*.75+clamp((.2-d)*12))}
  const dot=new T.DataTexture(data,n,n);dot.magFilter=dot.minFilter=T.LinearFilter;dot.needsUpdate=true
  // Outside the fog, so it can be steered by from anywhere.
  lamp.mat=new T.SpriteMaterial({map:dot,color:0xff2a18,transparent:true,depthWrite:false,fog:false,opacity:.05})
  const s=new T.Sprite(lamp.mat);s.scale.setScalar(9);s.position.set(P.X,P.Y+top+.2,P.Z);scene.add(s)
 }

 // --- 4. Drystone walls: chest to head high, a way through every few metres.
 {
  const P=place('walls'),tops=[]
  for(const line of [[[-31,48],[-22,43.5],[-9,38]],[[-12,44.5],[-7,52],[-4.5,57]],[[-34,38],[-28,33],[-21,29.5]],[[18,42],[21,48],[25,55]]]){
   let s=0
   for(let i=1;i<line.length;i++){
    const [ax,az]=line[i-1],[bx,bz]=line[i],len=hypot(bx-ax,bz-az)
    for(let d=0;d<len;d+=.45,s+=.45){
     const x=mix(ax,bx,d/len),z=mix(az,bz,d/len),lx=x-P.X,lz=z-P.Z,k=s%7.2,g=P.at(lx,lz)
     if(!free(x,z,.3))continue
     if(k>5){if(rand()<.5)P.rock(lx+rand()*1.4-.7,g+.05,lz+rand()*1.4-.7,.1+rand()*.12);continue} // 1.6 m clear
     const h=mix(.85,1.4+.45*sin(s*.5),clamp(min(k,5-k)/1.1))
     for(let y=.05;y<h;y+=.25)P.rock(lx+rand()*.1-.05,g+y,lz+rand()*.1-.05,.25+rand()*.07)
     P.block(lx,lz,.31);if(k>1&&k<4)tops.push(V(x,P.Y+g+h+.09,z))
    }
   }
  }
  P.done()
  const egg=new T.Mesh(P.bake(new T.IcosahedronGeometry(.17,2).scale(1.3,.8,1),0xffffff,{clean:true}),worn)
  scene.add(egg);ticks.push(take=>egg.position.copy(tops[take*37%tops.length]))
 }

 // --- 5. The tidal causeway. Scenery only: the sea stays unwalkable.
 {
  const P=place('causeway'),steps=[]
  for(let i=0;i<19;i++){
   const x=-46-i*1.42,z=20.4+.012*i*i+.5*sin(i*.7),g=ground(x,z),y=max(g+.05,.27+.05*sin(i*2.3)),r=.5+.14*rand()
   const c=new T.CylinderGeometry(r,r*1.25,.7,12,3).scale(1.15,1,.9)
   const v=c.attributes.position
   for(let j=0;j<v.count;j++){
    const a=v.getX(j),b=v.getZ(j),k=1+.127*sin(7*a+11*b+i)+.073*sin(17*b)
    v.setXYZ(j,a*k,v.getY(j)+.048*sin(b*8+a*3+i),b*k)
   }
   c.computeVertexNormals()
   P.add(c,STONE,x-P.X,y-.35-P.Y,z-P.Z,{ry:rand()*6,rx:rand()*.08-.04,clean:true,shade:a=>.5+.4*clamp((a.y+P.Y)*2)})
   if(g<.4)steps.push(V(x,y,z)) // .4: the crossing in terrain.js lifts the seabed to .27 here
  }
  const ix=-76,iz=25,islet=new T.IcosahedronGeometry(4.4,2),a=islet.attributes.position
  for(let i=0;i<a.count;i++){const u=a.getX(i),v=a.getZ(i),w=1+.12*sin(u*1.3+v)+.08*cos(v*2.1);a.setXYZ(i,u*w,a.getY(i)*.27*w,v*w*.8)}
  islet.computeVertexNormals();P.add(islet,STONE,ix-P.X,.1-P.Y,iz-P.Z,{clean:true})
  P.rod(V(ix-1.4-P.X,.9-P.Y,iz-.8-P.Z),V(ix-1.7-P.X,4-P.Y,iz-.6-P.Z),.08,WOOD,{clean:true});P.box(ix-1.7-P.X,4-P.Y,iz-.6-P.Z,.5,.4,.4,RUST,{clean:true})
  P.done()
  // An ordinary chair, facing the shore (+x). It uses the stones.
  const C=[];const bit=(x,y,z,w,h,d)=>C.push(P.bake(new T.BoxGeometry(w,h,d).translate(x,y,z),PALE,{clean:true}))
  for(const x of [-.2,.2])for(const z of [-.2,.2])bit(x,x<0?.47:.23,z,.045,x<0?.94:.46,.045)
  bit(0,.46,0,.46,.04,.46);bit(-.2,.72,0,.03,.09,.4);bit(-.2,.88,0,.03,.12,.4)
  const chair=new T.Mesh(mergeGeometries(C),worn);scene.add(chair)
  ticks.push(take=>{
   const i=steps.length+1-2*take
   if(i>=steps.length-1)chair.position.set(ix+2.2,1.0,iz);else chair.position.copy(steps[min(steps.length-1,max(1,i))]??V(ix+2.2,1.0,iz))
   chair.rotation.y=.06*sin(take*2)
  })
 }

 // --- 6. The slipway, and a rowing boat upturned on posts beside it.
 {
  const P=place('slipway'),{at,box,rod}=P,sx=4.4-P.X
  let last=null
  for(let i=0;i<14;i++){
   const z=61+i-P.Z,y=at(sx,z)+.07
   box(sx,y,z,1.9,.14,.24,WOOD,{ry:rand()*.06-.03})
   if(last!=null)for(const s of [-.6,.6])rod(V(sx+s,last+.11,z-1),V(sx+s,y+.11,z),.045,RUST,{sides:5})
   last=y
  }
  const wz=59.7-P.Z,wy=at(sx,wz)
  for(const s of [-.55,.55])box(sx+s,wy+.45,wz,.09,1.1,.6,IRON)
  rod(V(sx-.6,wy+.68,wz),V(sx+.6,wy+.68,wz),.2,RUST,{sides:9});rod(V(sx+.6,wy+.68,wz),V(sx+.85,wy+.68,wz),.03,IRON);rod(V(sx+.85,wy+.68,wz),V(sx+.85,wy+1.05,wz),.03,IRON)
  P.done()
  P.fence(sx-.45,wz,sx+.45,wz,.32)

  const B=place('boat',.89,2.4,1.3,{x:15,z:68})
  let high=-9
  for(let x=-2;x<=2;x+=.5)for(const z of [-.8,0,.8])high=max(high,B.at(x,z))
  const rim=high+1.86,flip=g=>g.rotateX(PI).translate(0,rim+.8,0),under={shade:()=>.32}
  B.add(flip(skin(4.7,2.2,.8,-1,1)),IVORY);B.add(flip(skin(4.7,2.2,.8,-1,1,.04)),WOOD,0,0,0,under);B.add(flip(stern(4.7,2.2,.8)),IVORY)
  B.box(0,rim+.84,0,3.6,.1,.06,RUST)
  for(const x of [-.9,.6])B.box(x,rim+.2,0,.24,.04,1.9,WOOD,under)
  for(const x of [-1.75,0,1.75])for(const z of x?[-.88,.88]:[-.96]){
   const g=B.at(x,z);B.rod(V(x,g-.3,z),V(x,rim+.05,z),.07,WOOD);if(x)B.block(x,z,.12)
  }
  for(let y=.15;y<1.8;y+=.27)if(y<1.2||y>1.4)B.box(0,mix(B.at(-1.7,-1),B.at(1.7,-1),.5)+y,-1,3.7+rand()*.2,.23,.04,WOOD,{rz:rand()*.03-.015})
  B.fence(-1.4,-.95,1.4,-.95,.17)
  // Three oars for a boat with two rowlocks.
  for(const [x,len] of [[-.75,2.3],[-.3,2.3],[.25,4.9]]){
   const z=-1.95,g=B.at(x,z),a=V(x,g,z),d=V(.03,1,.36).normalize(),end=V(0,0,0).addScaledVector(d,len).add(a)
   B.rod(a,end,.03,PALE);B.box((a.x+end.x)/2+d.x*(len/2-.3),(a.y+end.y)/2+d.y*(len/2-.3),(a.z+end.z)/2+d.z*(len/2-.3),.17,.65,.025,PALE,{rx:.345})
  }
  B.done();B.hide(0,0,.9)
 }

 // --- 7. The fence line. It does not stop at the water.
 {
  const P=place('stakes'),dx=.965,dz=.262,spots=[]
  const post=(x,z,h,lean)=>{const lx=x-P.X,lz=z-P.Z,g=P.at(lx,lz);P.rod(V(lx,g-.4,lz),V(lx+lean,g+h,lz+lean*.6),.085,WOOD,{end:.06,sides:5})}
  for(const [row,first,count] of [[-5.2,2,8],[-2.6,0,9],[0,0,18],[2.6,1,9],[5.2,3,7]])for(let i=first;i<first+count;i++){
   const x=42+i*2*dx-row*dz+(row?rand()*.4-.2:0),z=-17+i*2*dz+row*dx+(row?rand()*.4-.2:0),y=ground(x,z)
   if(y<.42){ // drowned posts: tops only, no collision
    if(!row&&y>-4.6)post(x,z,.75-y+.2*sin(i),.12)
    continue
   }
   if(!free(x,z,.7))continue
   post(x,z,1.25+rand()*.55,rand()*.3-.15);P.block(x-P.X,z-P.Z,.13)
   // slack wire trailing off some of the posts
   if(!row&&i%3&&free(x+2*dx,z+2*dz,.7)){
    const m=V(x+dx-P.X,P.at(x+dx-P.X,z+dz-P.Z)+.02,z+dz-P.Z);P.rod(V(x-P.X,P.at(x-P.X,z-P.Z)+1,z-P.Z),m,.008,RUST,{sides:3})
   }
   const px=x+dx-1.3*dz,pz=z+dz+1.3*dx;if(free(px,pz,1.1)&&row<5)spots.push([px,pz])
  }
  P.done()
  // Freshly cut, square, upright, and never where it was.
  const pale=new T.Mesh(P.bake(new T.BoxGeometry(.13,1.9,.13).translate(0,.6,0),0xe6cf9f,{clean:true}),worn),solid=[0,0,.13]
  blockers.push(solid);scene.add(pale);pale.castShadow=true
  ticks.push(take=>{const [x,z]=spots[take*11%spots.length];pale.position.set(solid[0]=x,ground(x,z),solid[1]=z)})
 }

 // --- 8. The well.
 const shaft={lit:{value:0}}
 {
  const P=place('well',.4,1.5,1.7),{at,box,rod}=P
  let high=-9
  for(let i=0;i<8;i++)high=max(high,at(cos(i*PI/4),sin(i*PI/4)))
  const beforeFooting=seed
  for(let c=-3;c<4;c++)for(let i=0;i<13;i++){
   if(!c&&!i)seed=beforeFooting // Extra footing must not move the later landmarks.
   const a=(i+c%2*.5)*2*PI/13;P.rock(.98*cos(a),high-.12+c*.24,.98*sin(a),.235)
  }
  P.add(new T.CylinderGeometry(.91,.94,2.3,32,1,true),STONE,0,high-.52,0,{shade:()=>.35})
  for(let i=0;i<8;i++)P.block(.92*cos(i*PI/4),.92*sin(i*PI/4),.32)
  P.block(0,0,.6)
  for(const x of [-1.12,1.12])rod(V(x,min(at(x,0)-.15,high-.4),0),V(x*.96,high+2.05,0),.072,WOOD,{sides:13})
  rod(V(-1.15,high+1.75,0),V(1.15,high+1.75,0),.05,WOOD);rod(V(-.35,high+1.75,0),V(.35,high+1.75,0),.12,PALE,{sides:8})
  rod(V(.1,high+1.7,.1),V(.1,high+.25,.1),.013,PALE,{sides:4})
  for(let j=0;j<23;j++)P.add(new T.TorusGeometry(.128+.008*sin(j),.014,5,16),WOOD,-.33+j*.029,high+1.75,0,{ry:PI/2,clean:true})
  for(const side of [-1,1]){
   rod(V(side*.44,high+1.75,0),V(side*.39,high+1.75,0),.19,RUST,{sides:20,clean:true})
   rod(V(side*1.04,high+1.65,0),V(side*1.04,high+1.87,0),.094,IRON,{clean:true})
  }
  box(1.19,high+1.57,0,.04,.44,.06,RUST,{clean:true})
  rod(V(1.16,high+1.36,0),V(1.43,high+1.36,0),.034,WOOD,{clean:true})
  // The lid leans on the kerb, inside face out: hasps, and scratches.
  const o={rx:-.38,ry:0},Lz=1.52,gy=at(0,Lz)
  const on=(x,y,z)=>V(x,gy+.72+y*cos(.38)+z*sin(.38),Lz-y*sin(.38)+z*cos(.38))
  for(let i=0;i<6;i++){const x=-.7+i*.28,c=on(x,0,0);box(c.x,c.y,c.z,.265,1.6-.35*abs(x)**2,.05,WOOD,o)}
  for(const y of [-.45,.45]){const c=on(0,y,.045);box(c.x,c.y,c.z,1.5,.09,.05,RUST,o)}
  for(let i=0;i<26;i++){const c=on((i%2?-.3:.28)+floor(i/2)%4*.045+rand()*.12,.22-floor(i/8)*.16+rand()*.08,.028);box(c.x,c.y,c.z,.01,.16+rand()*.22,.004,CLOTH,{...o,rz:rand()*.3-.15,clean:true})}
  P.fence(-.55,1.55,.55,1.55,.3)
  P.done()
  // A flat disc that traces the view ray down an imaginary shaft, since the terrain has no hole.
  const disc=P.put(new T.Mesh(new T.CircleGeometry(.92,40).rotateX(-PI/2),new T.ShaderMaterial({uniforms:shaft,
   vertexShader:'varying vec3 w,o;void main(){o=position;w=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(w+cameraPosition,1.);}',
   fragmentShader:`uniform float lit;varying vec3 w,o;
    void main(){
     vec2 p=(vec4(w+cameraPosition,1.)).xz-vec2(${P.X.toFixed(3)},${P.Z.toFixed(3)});vec3 d=normalize(w);
     float a=max(dot(d.xz,d.xz),1e-5),b=dot(p,d.xz),t=(-b+sqrt(max(0.,b*b-a*(dot(p,p)-.85))))/a;
     float deep=-t*d.y;vec2 h=p+d.xz*t;
     float course=smoothstep(.0,.12,abs(fract(deep*3.6)-.5))*(.7+.3*sin(floor(deep*3.6)*7.+floor(atan(h.y,h.x)*3.)*5.));
     float joint=smoothstep(.0,.05,abs(fract(atan(h.y,h.x)*3.+.5*floor(deep*3.6+.5))-.5));
     vec3 c=vec3(.075,.08,.072)*course*(.4+.6*joint)*exp(-deep*1.05)*(.2+lit);
     c=deep>7.?vec3(0.):c+vec3(.0035,.0045,.005);
     gl_FragColor=vec4(c,1.);
     #include <colorspace_fragment>
    }`})))
  disc.position.y+=high+.57
 }

 // --- 9. The washing.
 {
  const P=place('washing',2.42,5.2,1.1),{at,box,rod}=P,xs=[-4.8,0,4.8],topAt=x=>at(x,0)+2.15
  for(const x of xs){rod(V(x,at(x,0)-.4,0),V(x,topAt(x)+.12,0),.07,WOOD);rod(V(x,topAt(x),-.45),V(x,topAt(x),.45),.035,WOOD);P.block(x,0,.14)}
  const line=(x,s)=>{const i=x<0?0:1,t=(x-xs[i])/4.8;return mix(topAt(xs[i]),topAt(xs[i+1]),t)-.22*4*t*(1-t)}
  for(const s of [-.4,.4])for(let x=-4.8;x<4.79;x+=.6)rod(V(x,line(x),s),V(x+.6,line(x+.6),s),.01,DARK,{sides:3})
  const hang=(x,s,w,h,color,cut)=>{
   const g=new T.PlaneGeometry(w,h,42,18),a=g.attributes.position
   for(let i=0;i<a.count;i++){
    const u=a.getX(i),d=(h/2-a.getY(i))/h,X=x+u*(cut?cut(d):1)
    a.setXYZ(i,X,line(clamp(X,-4.79,4.79))-d*h,s+d*(.1*sin(u*5+x*3)+.09*d)+(.026+.024*d)*sin(29*u+2*d+x)+.016*sin(53*u-3*d))
   }
   g.computeVertexNormals();P.add(g,color,0,0,0,{clean:true,plain:true})
   for(const k of [-.42,.42])box(x+k*w,line(x+k*w)+.015,s,.03,.1,.03,PALE)
  }
  hang(-3.7,.4,1.7,1.45,CLOTH);hang(-1.6,.4,1.8,1.5,CLOTH);hang(1.5,.4,1.7,1.4,CLOTH);hang(3.5,.4,1.6,1.5,0xe9dfcb)
  hang(-2.7,-.4,1.1,1,0xd9d2c0);hang(3,-.4,.8,.7,CLOTH)
  // a nightshirt, arms and all
  hang(1.6,-.4,.75,1.25,0xe7e3da,d=>.8+.45*d);for(const s of [-1,1])box(1.6+s*.5,line(1.6)-.32,-.4,.18,.62,.04,0xe7e3da,{rz:s*.45,clean:true,plain:true})
  // the dry patch underneath
  const g=new T.PlaneGeometry(10.4,2.3,26,8).rotateX(-PI/2),a=g.attributes.position
  for(let i=0;i<a.count;i++){
   const edge=max(abs(a.getX(i))/5.2,abs(a.getZ(i))/1.15)>.99
   if(edge){a.setX(i,a.getX(i)*(1+rand()*.05));a.setZ(i,a.getZ(i)*(1+rand()*.25))}
   a.setY(i,at(a.getX(i),a.getZ(i))+(edge?-.03:.035))
  }
  g.computeVertexNormals();P.add(g,0x9a8d72,0,0,0,{clean:true,shade:a=>.35+.65*clamp(3*(1-max(abs(a.x)/5.2,abs(a.z)/1.15)))})
  P.done()
 }

 // --- 10. The cairns.
 {
  const P=place('cairns'),made=[],room=(x,z,gap)=>free(x,z,1.45)&&made.every(o=>hypot(o[0]-x,o[1]-z)>gap)
  const spot=(gap,reach)=>{
   for(let i=0;i<200;i++){const a=rand()*2*PI,r=reach*sqrt(rand()),x=P.X+r*cos(a),z=P.Z+r*sin(a);if(room(x,z,gap)){made.push([x,z]);return made.at(-1)}}
  }
  for(let i=0;i<11;i++){
   const at=spot(2.7,8.5);if(!at)break
   const x=at[0]-P.X,z=at[1]-P.Z,r=.34+rand()*.16;let y=P.at(x,z),k=r
   P.block(x,z,r+.06)
   for(let n=4+floor(rand()*4);n--;k*=.84){P.rock(x+rand()*.06-.03,y+k*.3,z+rand()*.06-.03,k,STONE,.5);y+=k*.72}
   P.rock(x,y+.03,z,.08,IVORY) // always the same white stone on top
  }
  P.done()
  const stack=mergeGeometries([[.17,.05],[.13,.17],[.08,.26]].map(([r,y])=>P.bake(new T.IcosahedronGeometry(r,0).rotateX(r*40).scale(1.2,.6,1).translate(0,y,0),r<.1?IVORY:STONE,{clean:true})))
  const fresh=new T.InstancedMesh(stack,worn,9);let n=0
  for(;n<9;n++){const s=spot(1.2,7);if(!s)break;fresh.setMatrixAt(n,matrix.makeRotationY(n*2).setPosition(s[0],ground(s[0],s[1]),s[1]))}
  fresh.count=n;fresh.computeBoundingSphere();scene.add(fresh)
  ticks.push(take=>{fresh.count=clamp(take-1,0,n);fresh.visible=take>1})
 }

 mow()

 // --- Per frame: the lantern, the mast lamp, the torch down the well.
 let take=-1
 function update(s){
  if(s.take!==take){take=s.take;for(let i=0;i<ticks.length;i++)ticks[i](take)}
  // 4.4 s between blinks; one in seven never comes.
  const beat=s.elapsed/4.4,phase=beat%1
  lamp.mat.opacity=.05+(floor(beat)%7===6?0:.95*clamp(phase/.12)*clamp((.42-phase)/.2))
  shaft.lit.value=torch.visible?1:0
  const L=lantern
  if(!L.lit){
   const dx=L.x-player.x,dy=L.y-player.y-1.61,dz=L.z-player.z,d=hypot(dx,dy,dz)||1,c=cos(s.pitch)
   const aimed=(-sin(s.yaw)*c*dx+sin(s.pitch)*dy-cos(s.yaw)*c*dz)/d>.95
   L.heat=torch.visible&&!s.dead&&d<3&&aimed&&L.within()?L.heat+s.dt:0
   if(L.heat>=1)L.lit=true
  }else if(L.heat<2){
   L.heat=min(2,L.heat+s.dt*.8);L.glass.material.color.lerpColors(L.cold,L.hot,L.heat-1)
  }
  if(L.lit)L.glow.intensity=7*(L.heat-1)*(1+.07*sin(s.elapsed*9)+.05*sin(s.elapsed*23.7))
 }
 return {update}
}
