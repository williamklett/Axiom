// Things that do not belong here, and the small ways they change between takes.
// Nothing in this file is dangerous. That is the point of it.
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import * as sites from './places.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
const {sin,cos,tan,abs,atan,atan2,hypot,max,min,round,floor,sqrt,sign,PI}=Math
const pick=a=>a[floor(Math.random()*a.length)]
const between=(a,b)=>a+Math.random()*(b-a)
const smooth=(a,b,v)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)}

export function create(ctx){
 const {T,scene,cam,ground,player,blockers}=ctx
 // Placement is seeded so that the island is identical every run.
 let seed=1913
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const V=(x,y,z)=>new T.Vector3(x,y,z)

 // ---------- materials ----------
 function board(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]}
 function printed(c){const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
 // One small sheet of stains, runs and chips dirties everything here.
 const [stain,dirt]=board(256,256)
 dirt.fillStyle='#dcd8d0';dirt.fillRect(0,0,256,256)
 for(let i=0;i<900;i++){
  dirt.fillStyle=(rand()<.6?'rgba(40,30,20,':'rgba(255,252,240,')+(.03+rand()*.09)+')'
  const r=1+rand()**3*22,x=rand()*256,y=rand()*256
  dirt.beginPath();dirt.ellipse(x,y,r,r*(.5+rand()),rand()*3,0,2*PI);dirt.fill()
 }
 for(let i=0;i<150;i++){dirt.fillStyle='rgba(36,24,14,'+(.04+rand()*.12)+')';dirt.fillRect(rand()*256,rand()*200,1+rand()*2,20+rand()*90)}
 for(let i=0;i<420;i++){dirt.fillStyle=rand()<.7?'rgba(24,16,10,.5)':'rgba(255,250,235,.5)';dirt.fillRect(rand()*256,rand()*256,1+rand()*2,1+rand()*2)}
 const grime=printed(stain);grime.wrapS=grime.wrapT=T.RepeatWrapping
 // Fourth colour channel carries gloss, so one material does cloth, rust and wet leather.
 const paint=new T.MeshPhongMaterial({vertexColors:true,map:grime,bumpMap:grime,bumpScale:.02,specular:0x474d4d,shininess:38})
 paint.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <specularmap_fragment>','#include <specularmap_fragment>\n specularStrength*=vColor.a;')}
 // Draws nothing but still throws a shadow.
 const ghost=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false})

 // ---------- modelling ----------
 const wear=(x,y,z)=>.5+.25*sin(7.3*x+3.1*y+1.7*z)+.25*sin(17*z-11*y+5*x+2)
 const rusty=new T.Color('#6a3519')
 // Collects shapes into one mesh: colour, wear and gloss live on the vertices.
 function kit(damp=.22){
  const pos=[],nor=[],col=[],uv=[],c=new T.Color(),m=new T.Matrix4(),e=new T.Euler(),base=new T.Matrix4(),v=V(0,0,0),n=V(0,0,0),nm=new T.Matrix3()
  const k={
   at(x=0,y=0,z=0,ry=0,rx=0,rz=0){base.makeRotationFromEuler(e.set(rx,ry,rz,'YXZ')).setPosition(x,y,z);e.order='XYZ';return k},
   put(shape,color,[x=0,y=0,z=0,rx=0,ry=0,rz=0]=[],gloss=.25,rust=0){
    const g=shape.index?shape.toNonIndexed():shape,p=g.attributes.position,q=g.attributes.normal,tone=g.attributes.tone
    m.makeRotationFromEuler(e.set(rx,ry,rz)).setPosition(x,y,z).premultiply(base);nm.getNormalMatrix(m)
    for(let i=0;i<p.count;i++){
     v.fromBufferAttribute(p,i).applyMatrix4(m);n.fromBufferAttribute(q,i).applyMatrix3(nm).normalize()
     pos.push(v.x,v.y,v.z);nor.push(n.x,n.y,n.z)
     const w=wear(v.x,v.y,v.z),r=min(1,rust*smooth(.35,.9,w+.35*(1-smooth(0,.5,v.y))))
     c.set(color).lerp(rusty,r).multiplyScalar((tone?tone.getX(i):1)*(.76+.3*w)*(damp?.5+.5*smooth(-.02,damp,v.y):1))
     // Holes do not shine.
     col.push(c.r,c.g,c.b,gloss*(1-.8*r)*(tone?smooth(.05,.6,tone.getX(i)):1))
     // Box-projected stains, so nothing is stretched.
     const a=abs(n.x),b=abs(n.y),d=abs(n.z)
     if(b>a&&b>d)uv.push(v.x*1.3,v.z*1.3);else if(a>d)uv.push(v.z*1.3,v.y*.9);else uv.push(v.x*1.3,v.y*.9)
    }
    if(g!==shape)g.dispose()
    shape.dispose();return k
   },
   geometry(){
    const g=new T.BufferGeometry()
    for(const [name,a,size] of [['position',pos,3],['normal',nor,3],['color',col,4],['uv',uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(a,size))
    return g
   },
   mesh(){return solid(k.geometry())}
  }
  return k
 }
 function solid(g){const o=new T.Mesh(g,paint);o.castShadow=o.receiveShadow=true;return o}
 const box=(w,h,d,r=.008)=>new RoundedBoxGeometry(w,h,d,1,min(r,w*.45,h*.45,d*.45))
 const rod=(a,h,b=a,sides=10)=>new T.CylinderGeometry(a,b,h,sides)
 const pipe=(points,r,steps=16,sides=6)=>new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p)),false,'centripetal'),steps,r,sides)
 const turned=(points,sides=14)=>new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),sides)
 // Skin a grid of points. f(row,column) gives [x,y,z,shade].
 // Outside is (column direction) x (row direction).
 function loft(rows,cols,f,closed=false){
  const pos=[],tone=[],ix=[],g=new T.BufferGeometry()
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const [x,y,z,s=1]=f(i,j);pos.push(x,y,z);tone.push(s)}
  for(let i=0;i<rows-1;i++)for(let j=0;j<(closed?cols:cols-1);j++){
   const a=i*cols+j,b=i*cols+(j+1)%cols
   ix.push(a,b,a+cols,b,b+cols,a+cols)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('tone',new T.Float32BufferAttribute(tone,1))
  g.setIndex(ix);g.computeVertexNormals();return g
 }

 // ---------- shoes ----------
 // Heel at -z, toe at +z. Each shoe is one skin whose top is pushed in and
 // blackened to make the opening, over a separate sole and heel.
 const along=[0,.012,.04,.07,.078,.16,.26,.36,.42,.43,.49,.56,.65,.74,.82,.89,.94,.975,.993,1]
 const mouth=[[1,0],[1.04,.28],[1,.62],[.92,.93],[.8,1],[.7,.94,.3],[.6,.3,.06],[0,.16,.04]]
 const vamp=[[1,0],[1.04,.28],[.98,.55],[.86,.77],[.68,.9],[.5,.96],[.25,.99],[0,1]]
 function shoe(k,side,{type='shoe',color,L=.29,sole='#1a1613',lace},gloss){
  const boot=type==='boot',heel=type==='heel',lift=heel?.055:boot?.03:.022,slim=heel?.82:1
  const mx=t=>side*L*.035*sin(t*PI*.9)-side*L*.05*smooth(.55,1,t)
  const wide=t=>L*slim*(.115+.055*smooth(.38,.72,t))*(t<.13?sqrt(max(0,1-((.13-t)/.13)**2)):t>.76?sqrt(max(0,1-((t-.76)/.24)**2)):1)
  const under=t=>lift*smooth(.6,.3,t)+.012*smooth(.85,1,t)
  const top=t=>L*(boot?.86-.56*smooth(.41,.52,t)-.14*smooth(.55,.9,t):heel?.2-.05*smooth(0,.4,t)-.06*smooth(.6,.9,t):.3-.05*smooth(0,.42,t)-.09*smooth(.45,.85,t))*(1-.5*smooth(.9,1,t))
  const open=t=>t>.075&&t<(heel?.66:.425)
  const cols=mouth.length*2-1
  k.put(loft(along.length,cols,(i,j)=>{
   const t=along[i],a=j<mouth.length?j:cols-1-j,s=j<mouth.length?1:-1
   const [x,y,shade=1]=(open(t)?mouth:vamp)[a]
   const crease=1+.05*sin(t*60)*smooth(.45,.56,t)*smooth(.72,.62,t)
   return [mx(t)+s*x*wide(t),under(t)+.012+y*top(t)*crease,(t-.5)*L,shade*(1-.35*smooth(.35,0,y))]
  }),color,[],gloss)
  const welt=[[1.09,0],[1.12,.6],[1.06,1],[-1.06,1],[-1.12,.6],[-1.09,0]]
  k.put(loft(along.length,6,(i,j)=>{const t=along[i],[x,y]=welt[j];return [mx(t)+x*wide(t),under(t)+y*.016,(t-.5)*L*1.03]},true),sole,[],gloss*.6)
  const hw=L*(heel?.1:.22),hl=L*(heel?.1:.25)
  k.put(rod(.5,lift+.004,heel?.32:.48,12).scale(hw,1,hl),sole,[mx(.1),lift/2,-L*.5+hl*.56],gloss*.6)
  if(lace){
   for(const t of [.46,.52,.58])k.put(box(L*.2,.006,.009,.002),lace,[mx(t),under(t)+.016+top(t),(t-.5)*L,.2],.1)
   const y=under(.46)+.018+top(.46),z=-.04*L
   k.put(pipe([[mx(.4),y,z],[side*.05,y+.004,z+.02],[side*.075,.03,z+.045],[side*.09,.004,z+.09]],.0028,10,4),lace,[],.1)
  }
 }
 const styles=[
  {color:'#3a2a20',lace:'#17110d'},{color:'#7a4426',lace:'#c9b591'},{type:'boot',color:'#3f4536',L:.31},{type:'heel',color:'#7d2029',L:.25},
  {color:'#c9c0ae',sole:'#8d8676',lace:'#e4dfd2',L:.28},{color:'#c03a30',type:'boot',L:.165,sole:'#dcd2bd'},{color:'#2d3b57',lace:'#d6d2c4',sole:'#b9b3a3'},
  {type:'heel',color:'#1c1a1c',L:.255},{type:'boot',color:'#4b2f1e',L:.32},{color:'#5a4a3e',L:.27},{color:'#1d1b1c',lace:'#0e0d0d',L:.31}]
 function pair(style){
  const k=kit(0),wet=.65+rand()*.35
  for(const side of [-1,1]){
   k.at(side*(.068+rand()*.022)*(style.L<.2?.72:1),0,(rand()-.5)*.045,side*(.02+rand()*.13))
   shoe(k,side,{...style,L:(style.L??.29)*1.08},wet)
  }
  // Tide marks: dark and wet at the welt, salt-pale above it.
  const geo=k.geometry(),p=geo.attributes.position,c=geo.attributes.color
  for(let i=0;i<p.count;i++){
   const y=p.getY(i),f=(.62+.38*smooth(.012,.06,y))*(1+.55*smooth(.035,.05,y)*smooth(.075,.055,y)*wear(p.getX(i)*9,1,p.getZ(i)*9))
   c.setXYZ(i,c.getX(i)*f,c.getY(i)*f,c.getZ(i)*f)
  }
  return solid(geo)
 }
 // Flattened, wetter sand that follows the ground.
 const grit=grime.clone();grit.repeat.set(5,5)
 function trodden(cx,cz,R,places){
  const [c,g]=board(256,256),px=v=>128+v/R*128
  const a=g.createRadialGradient(128,128,20,128,128,128)
  a.addColorStop(0,'rgba(66,57,48,.95)');a.addColorStop(.62,'rgba(58,50,42,.92)');a.addColorStop(.85,'rgba(52,45,38,.5)');a.addColorStop(1,'rgba(48,42,36,0)')
  g.fillStyle=a;g.fillRect(0,0,256,256)
  g.globalCompositeOperation='source-atop'
  for(let i=0;i<700;i++){g.fillStyle=rand()<.5?'rgba(20,16,13,.16)':'rgba(150,134,112,.13)';g.beginPath();g.arc(rand()*256,rand()*256,1+rand()*5,0,7);g.fill()}
  // Everyone walked the same way round before they stopped.
  for(let i=0;i<26;i++){g.strokeStyle='rgba('+(rand()<.5?'22,17,14':'140,124,104')+',.22)';g.lineWidth=1+rand()*2.5;const t=rand()*7;g.beginPath();g.arc(128,128,(.25+rand()*.62)*128,t,t+.5+rand()*1.6);g.stroke()}
  for(const [x,z] of places){g.fillStyle='rgba(8,6,5,.5)';for(const r of [13,9,6]){g.beginPath();g.arc(px(x),px(z),r,0,7);g.fill()}}
  const n=22,geo=new T.PlaneGeometry(2*R,2*R,n,n).rotateX(-PI/2),p=geo.attributes.position
  for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+cx,ground(p.getX(i)+cx,p.getZ(i)+cz)+.022,p.getZ(i)+cz)
  geo.computeVertexNormals()
  const o=new T.Mesh(geo,new T.MeshPhongMaterial({map:printed(c),transparent:true,depthWrite:false,bumpMap:grit,bumpScale:.12,specular:0x2f3535,shininess:46,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))
  o.receiveShadow=true;o.renderOrder=1;scene.add(o)
 }
 const radius=1.32
 function ring(count,gap){
  const pairs=styles.slice(0,count).map(pair)
  const spare=pair({color:'#0f1011',lace:'#0b0b0b',L:.3});spare.visible=false
  return {parts:[...pairs,spare],pairs,spare,gap,mode:'',odd:0,jitter:Array.from({length:14},()=>[(rand()-.5)*.17,(rand()-.5)*.09,(rand()-.5)*.3])}
 }

 // ---------- wrong objects ----------
 const chrome='#8b9191',ply='#a8743f'
 function chair(){
  const k=kit()
  for(const s of [-1,1]){
   k.put(pipe([[s*.2,.01,.21],[s*.195,.4,.17],[s*.185,.435,.12],[s*.185,.43,-.14],[s*.185,.47,-.185],[s*.18,.8,-.25]],.0125,26,7),chrome,[],.9,.75)
   k.put(pipe([[s*.215,.01,-.24],[s*.2,.25,-.1],[s*.19,.42,.02]],.0125,12,7),chrome,[],.9,.8)
   for(const [x,z] of [[.2,.21],[.215,-.24]])k.put(rod(.018,.03,.02,8),'#141414',[s*x,.015,z])
   for(const y of [.68,.77])k.put(rod(.009,.012,.009,6),chrome,[s*.155,y,-.205,PI/2-.2],.9,.5)
  }
  k.put(rod(.009,.4,.009,6),chrome,[0,.2,.185,0,0,PI/2],.8,.8)
  // Pressed plywood: dished seat with a rolled front, curved back.
  const sheet=(h,f)=>{for(const d of [0,h])k.put(loft(9,9,(i,j)=>f((d?8-j:j)/4-1,i/8,d)),ply,[],.35)}
  sheet(.013,(x,t,d)=>[x*.2*(1-.12*(2*t-1)**6),.452+d-.012*(1-x*x)*sin(PI*t)-.03*smooth(.75,1,t),-.19+t*.4,.9+.1*sin(t*40+x*3)])
  sheet(.012,(x,t,d)=>[-x*.205*(1-.15*(2*t-1)**6),.62+t*.2,-.215-.05*t-.035*(1-x*x)+d,.9+.1*sin(x*30+t*4)])
  k.put(box(.36,.012,.36,.004),'#6d4925',[0,.44,0],.2)
  return {parts:[k.mesh()]}
 }
 function shopfront(kind){
  const [c,g]=board(176,288)
  g.fillStyle=kind==='lone'?'#20251f':'#aab19a';g.fillRect(0,0,176,288)
  const goods=['#7c2a24','#2f4c66','#8a7136','#3f5c40','#6c6a64']
  for(let y=0;y<5;y++){
   const base=52+y*56
   if(kind!=='lone'){const l=g.createLinearGradient(0,base-50,0,base);l.addColorStop(0,'#d8dcc6');l.addColorStop(1,'#59604f');g.fillStyle=l;g.fillRect(4,base-50,168,50)}
   for(let x=0;x<5;x++){
    const u=10+x*33,lone=x===3&&y===2
    if(kind==='lone'&&!lone||kind==='full'&&(x*7+y*3)%11===0)continue
    if(kind==='shoes'){
     g.fillStyle='#16120f';g.beginPath();g.ellipse(u+12,base-7,13,6,0,0,7);g.fill();g.fillRect(u,base-20,11,16);g.fillStyle='#7a6a55';g.fillRect(u,base-3,25,2)
    }else{
     g.fillStyle=lone?'#b0a03a':goods[y];g.beginPath();g.roundRect(u+2,base-32,20,31,4);g.fill();g.fillRect(u+8,base-42,8,12)
     g.fillStyle='#ffffff30';g.fillRect(u+4,base-30,3,27);g.fillStyle='#00000055';g.fillRect(u+17,base-32,5,31)
     g.fillStyle='#ddd6bf';g.fillRect(u+2,base-20,20,9);g.fillStyle='#4a453a';g.fillRect(u+5,base-17,12,1);g.fillRect(u+5,base-14,8,1)
    }
   }
   g.fillStyle='#23261f';g.fillRect(0,base,176,5);g.fillStyle='#c9c4a8'
   for(let x=0;x<5;x++)g.fillRect(12+x*33,base+1,12,3)
  }
  // Salt, fingerprints and one long clean wipe across the glass.
  for(let i=0;i<260;i++){g.fillStyle='rgba(210,214,200,'+Math.random()*.09+')';g.beginPath();g.arc(Math.random()*176,Math.random()**.5*288,1+Math.random()*9,0,7);g.fill()}
  g.strokeStyle='rgba(12,14,12,.22)';g.lineWidth=9;g.beginPath();g.moveTo(24,150);g.quadraticCurveTo(90,108,150,146);g.stroke()
  return printed(c)
 }
 function vending(){
  const k=kit(.5),red='#7b2024',trim='#8d908c'
  k.put(box(.98,1.8,.05,.02),red,[0,.96,-.36],.5,.5)
  for(const s of [-1,1])k.put(box(.05,1.8,.74,.02),red,[s*.465,.96,0],.5,.55)
  k.put(box(.98,.06,.76,.02),red,[0,1.85,0],.5,.6);k.put(box(.94,.13,.68),'#17191a',[0,.07,0],.2,.4)
  k.put(box(.25,1.72,.06,.012),'#9a968a',[.325,.96,.345],.5,.3);k.put(box(.66,.34,.06,.012),red,[-.12,.3,.345],.5,.5);k.put(box(.66,.17,.06,.012),'#c7bfa9',[-.12,1.74,.345],.5,.2)
  k.put(box(.44,.15,.03),'#0b0c0c',[-.12,.31,.37],.8);k.put(box(.42,.11,.012),'#34373a',[-.12,.33,.385,-.25],.9,.2)
  for(const x of [-.455,.205])k.put(box(.02,1.18,.03),trim,[x,1.06,.372],.9,.3)
  for(const y of [.475,1.645])k.put(box(.68,.02,.03),trim,[-.125,y,.372],.9,.3)
  k.put(box(.17,.1,.02),'#101312',[.325,1.5,.375],.9);k.put(box(.15,.21,.02),'#3a3c3a',[.325,1.29,.375],.4)
  for(let i=0;i<12;i++)k.put(box(.034,.034,.018,.005),i===9?'#8c2b24':'#cfc8b4',[.28+i%3*.045,1.365-floor(i/3)*.05,.388],.4)
  k.put(rod(.034,.02),'#b1b1a6',[.325,1.1,.38,PI/2],1);k.put(box(.005,.036,.024,.001),'#050505',[.325,1.1,.384]);k.put(box(.11,.075,.02),'#141515',[.325,.72,.376],.8)
  k.put(pipe([[-.3,.09,-.36],[-.42,.05,-.5],[-.38,.06,-.72],[-.62,-.06,-.95]],.012,14,5),'#0f0f0f')
  const map=shopfront('full')
  const pic=new T.Mesh(new T.PlaneGeometry(.64,1.16),new T.MeshPhongMaterial({map,emissiveMap:map,emissive:0xb9c2a4,emissiveIntensity:.34,color:0x5e5e5e,specular:0x222828,shininess:70}))
  pic.position.set(-.125,1.06,.362)
  return {pic,parts:[k.mesh(),pic],alts:[{make:()=>shopfront('lone'),text:'one left'},{make:()=>shopfront('shoes'),text:'it is only selling shoes'}]}
 }
 function threshold(){
  const k=kit(.5),old='#a59d86'
  for(const s of [-1,1]){
   k.put(box(.045,2.06,.13),old,[s*.435,1.03,0],.2);k.put(box(.02,2.06,.05),old,[s*.405,1.03,-.02],.2)
   for(const z of [-.075,.075]){k.put(box(.085,2.12,.022),old,[s*.495,1.06,z],.2);k.put(box(.02,2.12,.036),old,[s*.545,1.06,z],.2);k.put(box(.1,.18,.032),old,[s*.495,.09,z],.2)}
  }
  k.put(box(.915,.045,.13),old,[0,2.08,0],.2)
  for(const z of [-.075,.075]){k.put(box(1.1,.085,.022),old,[0,2.14,z],.2);k.put(box(1.14,.022,.045),old,[0,2.19,z],.2)}
  k.put(box(.86,.03,.17),'#574330',[0,.03,0],.3)
  for(const y of [.28,1.8])k.put(box(.006,.1,.07,.002),'#77603a',[-.411,y,.03],.8,.7)
  k.put(box(.005,.16,.03,.002),'#8d7a4a',[.411,1.02,.03],.9,.4)
  // A torn piece of the room it came from still hangs off one side.
  for(const f of [0,1])k.put(loft(24,13,(i,j)=>{
   const v=i/23,edge=.2+.1*sin(v*7+1)+.035*sin(v*23)+.02*sin(v*61),u=(f?j:12-j)/12
   return [.55+u*edge,.06+v*1.98,f?.055:-.05,1-.3*(floor(u*edge*30)%2)-(u===1?.35:0)]
  }),f?'#7d8066':'#8a8378',[],.05)
  k.put(box(.075,.115,.014),'#d2c9ae',[.63,1.12,.064],.5);k.put(box(.02,.032,.02,.003),'#b9ae90',[.63,1.12,.073,.3],.5)
  const d=kit(.5),coatOf='#6f7a6b'
  d.put(box(.84,2.02,.036),coatOf,[0,1.05,0],.35)
  for(const z of [-.02,.02])for(const [x,y,h] of [[-.2,1.5,.82],[.2,1.5,.82],[-.2,.55,.72],[.2,.55,.72]]){d.put(box(.3,h,.012),'#5b6858',[x,y,z],.35);d.put(box(.22,h-.08,.02),coatOf,[x,y,z],.35)}
  for(const z of [-1,1])d.put(new T.SphereGeometry(.03,12,8),'#8d7a4a',[.36,1.03,z*.06],1,.2)
  d.put(box(.07,.14,.05),'#2a2622',[.36,1,0],.4)
  const door=d.mesh();door.visible=false
  return {parts:[k.mesh(),door],alts:[{set:on=>{door.visible=on},text:'there is a door in it, and it is shut',wall:true}]}
 }
 function swing(){
  const red='#7e3327',link='#73716a',k=kit(.4),t=.036
  k.put(rod(t,2.62,t,12),red,[0,2.28,0,0,0,PI/2],.6,.8)
  for(const x of [-1.24,1.24]){
   for(const s of [-1,1]){k.put(pipe([[x,2.3,0],[x*1.02,1.2,s*.37],[x*1.05,-.15,s*.79]],t*.9,8,10),red,[],.6,.95);k.put(rod(.1,.07,.13,9),'#6f6c63',[x*1.045,.02,s*.745],.1)}
   k.put(rod(.018,.86,.018,8),red,[x*1.024,1.13,0,PI/2],.6,1);k.put(new T.SphereGeometry(.052,10,8),red,[x,2.29,0],.6,.6)
  }
  const s=kit(0)
  for(const x of [-.23,.23]){
   for(let i=0;i<36;i++)s.put(new T.TorusGeometry(.021,.0052,4,7).scale(.62,1,1),link,[x,-.045-i*.0465,0,0,i%2*PI/2],.9,1)
   k.put(new T.TorusGeometry(.03,.009,5,10),link,[x,2.235,0,0,PI/2],.9,.8)
  }
  for(const d of [0,.02])s.put(loft(13,5,(i,j)=>{const x=i/6-1;return [x*.25,-1.74+d-.075*(1-x*x),((d?j:4-j)/2-1)*.085*(1-.2*x**6)]}),'#191817',[],.7)
  for(const x of [-.25,.25])s.put(box(.03,.03,.1),link,[x,-1.73,0],.8,.7)
  const seat=s.mesh();seat.position.y=2.25
  return {parts:[k.mesh(),seat],seat}
 }
 const [screen,sg]=board(64,48),snow=sg.createImageData(64,48)
 snow.data.fill(255)
 const glass=new T.CanvasTexture(screen)
 glass.colorSpace=T.SRGBColorSpace;glass.magFilter=glass.minFilter=T.NearestFilter;glass.generateMipmaps=false
 function television(){
  const k=kit(.16),wood='#59391f',dark='#191614'
  for(const y of [.055,.545])k.put(box(.78,.03,.42),wood,[0,y,.03],.55)
  for(const x of [-.375,.375])k.put(box(.03,.5,.42),wood,[x,.3,.03],.55)
  k.put(loft(5,4,(i,j)=>{const s=[1,.97,.72,.55,0][i],z=[-.17,-.24,-.34,-.4,-.4][i];return [(j===0||j===3?-1:1)*.355*s,.3+(j<2?1:-1)*.23*s,z]},true),dark,[],.2)
  for(let i=0;i<9;i++)k.put(box(.3,.008,.02,.002),'#060505',[0,.4-i*.024,-.3,.5])
  k.put(box(.72,.47,.03),'#36312b',[0,.3,.18],.5)
  // Deep bezel round a bulging tube.
  for(const [w,h,x,y] of [[.55,.034,-.085,.51],[.55,.034,-.085,.096],[.034,.44,-.35,.303],[.034,.44,.18,.303]])k.put(box(w,h,.07,.014),'#a29a86',[x,y,.225],.6)
  k.put(box(.14,.45,.03),'#8d8571',[.28,.3,.215],.45)
  for(const y of [.46,.36]){k.put(rod(.036,.025,.04,14),dark,[.28,y,.24,PI/2],.7);k.put(box(.008,.055,.03,.002),'#c9c2ab',[.28,y,.25,0,0,y*9],.7)}
  for(let i=0;i<8;i++)k.put(box(.1,.007,.012,.002),dark,[.28,.27-i*.02,.232])
  for(const x of [-.3,.3])for(const z of [-.1,.16])k.put(rod(.016,.06,.012,8),dark,[x,.02,z])
  k.put(rod(.045,.025,.06,12),dark,[.05,.57,0],.5)
  for(const s of [-1,1]){
   const x=.05+s*(s>0?.33:.24),y=s>0?.93:1.08 // one of them is bent
   k.put(pipe([[.05,.58,0],[.05+s*.14,.8,-.03],[x,y,-.06]],.0035,8,5),chrome,[],1,.5);k.put(new T.SphereGeometry(.008,6,5),chrome,[x,y,-.06],1)
  }
  k.put(pipe([[.2,.12,-.36],[.3,.03,-.5],[.15,.02,-.7],[.35,-.05,-.95]],.007,14,5),'#0c0c0c')
  const g=new T.PlaneGeometry(.5,.385,10,8),p=g.attributes.position
  for(let i=0;i<p.count;i++)p.setZ(i,.05*(1-(p.getX(i)/.25)**2*.5-(p.getY(i)/.19)**2*.5))
  const pic=new T.Mesh(g.translate(-.085,.303,.2),new T.MeshBasicMaterial({map:glass,color:0xa4b0b4}))
  return {parts:[k.mesh(),pic]}
 }

 // One raincoat, worn by its own shape. The hood hangs from y=0.
 const coatColor='#8f6d17'
 const coat=(()=>{
  const k=kit(0),n=26
  const prof=[[-1.24,.3,.19],[-1.2,.305,.195],[-1,.275,.175],[-.78,.245,.15],[-.6,.235,.14],[-.48,.235,.13],[-.41,.21,.115],[-.365,.13,.1],[-.34,.085,.085]]
  k.put(loft(prof.length,n,(i,j)=>{
   const [y,a,b]=prof[i],t=j/n*2*PI,f=1+(.02+.075*smooth(-.45,-1.2,y))*sin(t*7+y*2)
   return [sin(t)*a*f,y+(i<2?.018*sin(t*3):0),cos(t)*b*f,.82+.18*sin(t*7+y*2+1.2)]
  },true),coatColor,[],.42)
  const hood=[[-.37,.09,.09],[-.34,.115,.115],[-.28,.128,.138],[-.2,.13,.148],[-.12,.118,.14],[-.055,.085,.108],[-.015,.04,.055],[0,.004,.004]]
  k.put(loft(hood.length,n,(i,j)=>{
   const [y,a,b]=hood[i],t=j/n*2*PI,front=min(t,2*PI-t),face=i>1&&i<6
   if(face&&front<.86)return [sin(t)*a*.72,y,-.05,.012] // nobody in it
   const brim=face&&front<1.2
   return [sin(t)*a*(brim?1.12:1),y,cos(t)*b-.012+(brim?.055:0),.92]
  },true),coatColor,[],.42)
  for(const s of [-1,1]){
   k.put(pipe([[s*.18,-.43,0],[s*.265,-.55,.005],[s*.3,-.8,.02],[s*.295,-1.06,.055]],.062,12,9),coatColor,[],.42)
   k.put(rod(.054,.012,.054,10),'#040403',[s*.295,-1.063,.055]);k.put(box(.13,.055,.012),'#6f5512',[s*.13,-.86,.163,.12,s*.4],.7)
  }
  k.put(box(.045,.8,.012),'#6f5512',[0,-.8,.163,-.09],.7)
  for(let i=0;i<5;i++)k.put(rod(.012,.01,.012,8),'#14120e',[0,-.52-i*.15,.151+i*.0135,PI/2],.9)
  k.put(rod(.003,.05,.003,5),'#2a2a28',[0,.02,-.01],.6)
  return k.geometry()
 })()
 const boots=(()=>{const k=kit(0);for(const s of [-1,1]){k.at(s*.1,0,0,s*.12);shoe(k,s,{type:'boot',color:'#141513',L:.32},.9)}return k.geometry()})()
 function washing(){
  const k=kit(.4),coats=[],post='#5d5142'
  for(const s of [-1,1]){k.put(rod(.036,2.3,.045,9),post,[s*2.02,1,0,0,0,-s*.05],.15);k.put(box(.05,.05,.5),post,[s*2.075,2.06,0],.15);k.put(pipe([[s*2.07,2.05,0],[s*2.5,1,0],[s*2.85,-.1,0]],.006,6,4),'#8b8672')}
  const sag=x=>2.03-.13*(1-(x/2.07)**2)
  k.put(pipe(Array.from({length:11},(_,i)=>{const x=(i-5)*.414;return [x,sag(x),0]}),.007,24,5),'#a39c84')
  for(let i=0;i<6;i++){
   const o=solid(coat),x=-1.5+i*.6;o.position.set(x,sag(x)-.045,0);coats.push(o)
   if(i<5)for(const d of [-.018,.018])k.put(box(.012,.075,.02,.003),'#9c7d55',[x+d,sag(x)-.01,0])
  }
  const feet=solid(boots),hung=coats[2].position.y;feet.visible=coats[5].visible=false;feet.position.set(coats[2].position.x,0,.02)
  return {coats,feet,parts:[k.mesh(),...coats,feet],alts:[
   {set:on=>{coats[5].visible=on},text:'there were five of them'},
   {set:on=>{feet.visible=on;coats[2].position.y=on?1.47:hung},text:'one of them is wearing boots'}]}
 }
 function supper(){
  const k=kit(.5),oak='#5b3d26',silver='#9b9d98',wax='#cfc3a2'
  for(let i=0;i<5;i++)k.put(box(1.96,.036,.168),oak,[0,.735+.002*(i%2),(i-2)*.172],.4)
  for(const z of [-.34,.34])k.put(box(1.7,.09,.024),oak,[0,.67,z],.3)
  for(const x of [-.85,.85]){k.put(box(.024,.09,.68),oak,[x,.67,0],.3);for(const z of [-.34,.34])k.put(turned([[0,0],[.022,0],[.03,.1],[.024,.3],[.034,.5],[.036,.58],[.026,.62],[.042,.64],[.042,.72]],10),oak,[x,0,z],.35)}
  // Runner, stained in the middle and hanging over both ends.
  k.put(loft(26,6,(i,j)=>{const u=i/12.5-1,x=u*1.16,o=max(0,abs(x)-.99);return [o?sign(x)*1.005:x,.757-o*1.5+.003*sin(i*2+j),(j/2.5-1)*.17,1-.62*smooth(.5,.1,abs(u-.1))*wear(i,j,1)]}),'#b7ad98',[],.05)
  const places=[[-.62,1],[0,1],[.62,1],[-.62,-1],[0,-1],[.62,-1]]
  for(const [x,s] of places){
   k.at(x,.755,s*.285,s>0?0:PI)
   k.put(turned([[0,.006],[.07,.006],[.085,.012],[.125,.02],[.128,.024],[.085,.017],[0,.011]],20),'#cfcabb',[],.95)
   k.put(turned([[.03,.012],[.05,.02],[.07,.055],[.066,.055],[.045,.026],[0,.022]],16),'#c4beac',[],.95);k.put(rod(.055,.002,.055,14),'#15100c',[0,.042,0],1)
   k.put(turned([[0,0],[.03,.002],[.004,.008],[.004,.07],[.03,.1],[.034,.16],[.031,.16],[.027,.102],[0,.085]],12),'#7e8a88',[.15,0,-.12],1)
   for(const [u,w] of [[-.165,.02],[.15,.012],[.175,.018]]){k.put(box(.007,.004,.15,.001),silver,[u,.006,.02],1,.35);k.put(box(w,.004,.055,.001),silver,[u,.006,-.07],1,.3)}
  }
  k.at()
  for(const [x,h] of [[-.32,.05],[.34,.11]]){k.put(turned([[0,0],[.05,0],[.045,.015],[.012,.03],[.012,.13],[.028,.15],[0,.152]],12),'#77684a',[x,.757,0],.9,.3);k.put(rod(.011,h,.013,8),wax,[x,.905+h/2,0],.5);k.put(turned([[0,-.05],[.014,-.03],[.02,0],[0,0]],7),wax,[x+.014,.9,0],.5)}
  // The main course is sand.
  k.put(turned([[0,.004],[.16,.006],[.2,.026],[.196,.03],[0,.016]],22).scale(1.15,1,.72),'#a9a69a',[.01,.757,0],1,.2);k.put(new T.ConeGeometry(.15,.075,18,3).scale(1.05,1,.6),'#8f8069',[.01,.81,0],.1)
  function seats(out){
   const c=kit(.4)
   places.forEach(([x,s],i)=>{
    const wob=(out?[.35,-.2,.5,-.42,.15,.6]:[.03,-.05,.02,.04,-.02,-.06])[i]
    c.at(x+(out?wob*.2:0),0,s*(out?.98+.12*(i%3):.56),(s>0?PI:0)+wob)
    c.put(box(.4,.028,.38,.01),oak,[0,.45,0],.35)
    for(const u of [-.17,.17]){c.put(box(.032,.45,.032),oak,[u,.225,.16],.3);c.put(box(.032,.98,.032),oak,[u,.485,-.175,-.06],.3);c.put(box(.018,.018,.32),oak,[u,.2,0],.3)}
    for(const [y,h] of [[.93,.09],[.8,.035],[.68,.035]])c.put(box(.35,h,.018),oak,[0,y,-.175-(y-.485)*.06],.35)
   })
   return c.mesh()
  }
  const tucked=seats(false),away=seats(true);away.visible=false
  return {parts:[k.mesh(),tucked,away],alts:[{set:on=>{away.visible=on;tucked.visible=!on},text:'they have all just stood up'}]}
 }
 function telephone(){
  const k=kit(.5),old='#5a4c3b',black='#121211',bone='#c4bca0'
  k.put(box(.115,1.75,.115,.012),old,[0,.75,-.03,0,.04],.15);k.put(box(.36,.52,.03),old,[0,1.36,.045],.2)
  for(const s of [-1,1]){k.put(box(.018,.52,.18),old,[s*.18,1.36,.12],.2);k.put(box(.25,.02,.29),'#3b342b',[s*.105,1.69,.11,0,0,-s*.42],.3)}
  k.put(box(.36,.02,.19),old,[0,1.11,.125],.2);k.put(box(.2,.03,.14),'#8c8364',[-.02,1.137,.13,0,.12],.1)
  const q=c=>sign(c)*abs(c)**.4
  k.at(0,1.41,0);k.put(loft(4,16,(i,j)=>{const t=j/16*2*PI;return [[.1,.1,.088,.075][i]*q(cos(t)),[.13,.13,.115,.1][i]*q(sin(t)),[.06,.12,.155,.162][i]]},true),black,[],1);k.put(box(.15,.2,.02,.01),black,[0,0,.152],1)
  k.put(rod(.066,.014,.07,22),'#b9b195',[0,-.025,.168,PI/2],.7);k.put(rod(.062,.012,.062,22),'#1d1d1b',[0,-.025,.176,PI/2],1)
  for(let i=0;i<10;i++){const a=.5+i*.52;k.put(rod(.0095,.006,.0095,8),bone,[.045*cos(a),-.025+.045*sin(a),.181,PI/2],.4)}
  k.put(rod(.022,.008,.022,12),bone,[0,-.025,.182,PI/2],.4)
  for(const s of [-1,1])k.put(box(.02,.05,.05),black,[s*.055,.13,.13],1)
  const on=kit(0),off=kit(0)
  for(const o of [on,off]){
   if(o===on)o.at(0,1.565,.135);else o.at(-.17,.62,.17,.5,0,PI/2)
   o.put(pipe([[-.085,0,0],[-.05,.024,0],[.05,.024,0],[.085,0,0]],.0125,12,8),black,[],1)
   for(const s of [-1,1])o.put(turned([[0,-.03],[.03,-.028],[.027,-.008],[.012,.006],[0,.008]],12),black,[s*.088,0,0],1)
   o.at()
  }
  const coil=(n,f)=>pipe(Array.from({length:n},(_,i)=>{const [x,y,z]=f(i/(n-1));return [x+.01*cos(i*1.6),y,z+.01*sin(i*1.6)]}),.0032,n*2.5,4)
  on.put(coil(60,t=>[-.09-.05*sin(t*PI),1.54-.24*sin(t*PI*.62)-.02*t,.13]),black,[],.8)
  off.put(coil(70,t=>[-.1-.07*t,1.34-.62*t,.13+.04*t]),black,[],.8)
  const a=on.mesh(),b=off.mesh();b.visible=false
  return {parts:[k.mesh(),a,b],alts:[{set:v=>{a.visible=!v;b.visible=v},text:'off the hook, and somebody is still on the line',hook:true}]}
 }
 function bicycle(){
  const lean=new T.Group(),k=kit(0),pink='#8d3f45',R=.2
  lean.rotation.x=.3 // it is resting against something
  function wheel(o,x,y){
   o.put(new T.TorusGeometry(R-.016,.017,8,30),'#151413',[x,y,0],.3);o.put(new T.TorusGeometry(R-.036,.007,5,30),chrome,[x,y,0],1,.9)
   for(let i=0;i<14;i++){const a=i*PI/7,r=(R-.04)/2;o.put(rod(.0016,2*r,.0016,3),chrome,[x+cos(a)*r,y+sin(a)*r,(i%2-.5)*.02,0,0,a+PI/2],1,.6)}
   o.put(rod(.018,.05,.018,9),chrome,[x,y,0,PI/2],1,.7)
  }
  wheel(k,-.31,R)
  const tube=(a,b,r=.012,c=pink)=>k.put(pipe([a,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],b],r,2,8),c,[],.8,.6)
  tube([-.09,.2,0],[-.16,.5,0]);tube([-.09,.2,0],[.2,.47,0],.015);tube([-.145,.42,0],[.195,.52,0]);tube([.19,.55,0],[.215,.42,0],.016)
  for(const s of [-1,1]){
   tube([-.31,R,s*.032],[-.09,.2,s*.02],.007);tube([-.31,R,s*.032],[-.145,.43,s*.014],.007);tube([.215,.43,s*.03],[.31,R,s*.032],.009)
   k.put(pipe([[.19,.6,0],[.17,.66,s*.08],[.15,.665,s*.17],[.07,.65,s*.21]],.009,12,7),chrome,[],1,.7);tube([.145,.664,s*.175],[.06,.647,s*.213],.014,'#d9d2c0')
   // Streamers.
   for(let i=0;i<5;i++)k.put(pipe([[.06,.647,s*.213],[.02+i*.006,.62,s*(.235+i*.006)],[i*.014,.52-i*.012,s*(.24+i*.012)]],.0022,6,3),i%2?'#c7bfae':pink,[],.3)
   tube([-.09,.2,s*.04],[-.09,.2+s*.085,s*.052],.006,chrome);k.put(box(.06,.016,.075),'#1a1918',[-.09,.2+s*.085,s*.092],.3)
  }
  tube([.19,.53,0],[.185,.61,0],.01,chrome);tube([-.16,.5,0],[-.172,.56,0],.01,chrome);k.put(rod(.048,.006,.048,18),chrome,[-.09,.2,.034,PI/2],1,.8)
  k.put(loft(8,9,(i,j)=>{const t=i/7,a=j/8*PI,w=(.062-.042*smooth(.25,.8,t))*sin(PI*min(1,.12+t*2.2)*.5)*(1-.6*smooth(.9,1,t));return [-.27+t*.2,.565+.03*sin(a),-cos(a)*w]}),'#e0d8c4',[],.5);k.put(box(.15,.012,.05),'#26221e',[-.19,.566,0])
  k.put(pipe([[-.52,.26,0],[-.44,.39,0],[-.31,.43,0],[-.17,.37,0]],.011,12,5).scale(1,1,2.4),chrome,[],.9,.7)
  // Wicker basket, with sand in it.
  k.put(turned([[0,0],[.07,0],[.085,.05],[.098,.12],[.104,.125],[.094,.12],[.075,.02]],12).scale(.75,1,1.1),'#8a7350',[.33,.48,0],.1);k.put(rod(.085,.01,.08,12).scale(.75,1,1.1),'#7d705c',[.33,.565,0],.05)
  const w=kit(0);wheel(w,0,0);const front=w.mesh();front.position.set(.31,R,0)
  lean.add(k.mesh(),front)
  return {parts:[lean],front,alts:[{spin:true,text:'the wheel is still turning'}]}
 }
 // The looking glass is real, except that it leaves something out.
 let omitted=null,extra=false
 const hiddenBefore=[]
 function mirror(){
  const k=kit(.4),gilt='#7b6233',worn='#91743d',w=.64,h=1.72
  for(const s of [-1,1]){
   k.put(box(.075,h+.14,.05,.014),gilt,[s*(w/2+.025),h/2+.12,0],.8);k.put(box(.03,h+.02,.066,.012),worn,[s*(w/2+.045),h/2+.12,0],.8)
   for(let i=0;i<16;i++)k.put(new T.SphereGeometry(.011,6,5),worn,[s*(w/2+.002),.2+i*.106,.03],.8)
  }
  for(const y of [.08,h+.16]){k.put(box(w+.14,.08,.05,.014),gilt,[0,y,0],.8);k.put(box(w+.03,.03,.066,.012),worn,[0,y,0],.8)}
  for(let i=0;i<9;i++){const a=(i-4)*.3;k.put(new T.SphereGeometry(.05,8,6).scale(1,1.7,.5),gilt,[.17*sin(a),h+.2+.1*cos(a),0,0,0,-a],.8)}
  k.put(box(w+.04,h+.04,.02),'#2b231a',[0,h/2+.12,-.022],.1)
  const pane=new Reflector(new T.PlaneGeometry(w,h),{textureWidth:384,textureHeight:512,multisample:0,shader:{
   uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},haze:{value:null},grime:{value:null},density:{value:.014},live:{value:0}},
   vertexShader:`uniform mat4 textureMatrix;varying vec4 at;varying vec2 st;varying float deep;
    void main(){st=uv;at=textureMatrix*vec4(position,1.);vec4 p=modelViewMatrix*vec4(position,1.);deep=-p.z;gl_Position=projectionMatrix*p;}`,
   fragmentShader:`uniform sampler2D tDiffuse,grime;uniform vec3 haze;uniform float density,live;
    varying vec4 at;varying vec2 st;varying float deep;
    void main(){
     vec3 dirt=texture2D(grime,st*vec2(.8,1.7)).rgb;
     // Silvering has gone at the edges and along the bottom.
     vec2 e=min(st,1.-st)*vec2(.64,1.72);
     float bad=1.-smoothstep(0.,.13,min(e.x,e.y)+.22*(dirt.g-.62))+.55*(1.-smoothstep(0.,.2,st.y));
     vec2 bend=(dirt.rg-.7)*.012;
     vec3 c=mix(haze*.34,texture2D(tDiffuse,at.xy/at.w+bend).rgb*vec3(.78,.84,.8),live);
     c=mix(c,vec3(.028,.024,.019),clamp(bad,0.,.93))*(.72+.36*dirt.g);
     float f=density*deep;
     gl_FragColor=vec4(mix(haze,c,exp(-f*f)),1.);
     #include <colorspace_fragment>
    }`}})
  pane.position.set(0,h/2+.12,.004)
  const reflect=pane.onBeforeRender,u=pane.material.uniforms
  u.haze.value=scene.fog?.color??new T.Color(0x647475);u.grime.value=grime
  pane.onBeforeRender=function(gl,world,camera){
   if(camera!==cam||u.live.value<=0)return // never from inside another reflection
   if(!omitted){ // the lighthouse, and any other mirror
    omitted=world.children.filter(o=>o!==pane&&(o.isReflector||(o.isMesh||o.isSprite)&&hypot(o.position.x-ctx.tower.x,o.position.z-ctx.tower.z)<4.4))
   }
   for(let i=0;i<omitted.length;i++){hiddenBefore[i]=omitted[i].visible;omitted[i].visible=false}
   const {x,y,z}=stranger.position,ry=stranger.rotation.y,stood=stranger.visible
   if(extra){ // someone stands behind you, but only in here
    const it=byId('mirror'),dx=player.x-it.x,dz=player.z-it.z,d=hypot(dx,dz)||1,px=player.x+dx/d*1.5-dz/d*.62,pz=player.z+dz/d*1.5+dx/d*.62
    stranger.visible=true;stranger.position.set(px,ground(px,pz)-.04,pz);stranger.rotation.y=atan2(-dx,-dz);stranger.updateMatrixWorld()
   }
   reflect.call(this,gl,world,camera)
   if(extra){stranger.visible=stood;stranger.position.set(x,y,z);stranger.rotation.y=ry;stranger.updateMatrixWorld()}
   for(let i=0;i<omitted.length;i++)omitted[i].visible=hiddenBefore[i]
  }
  // Tipped back, so that it takes in the skyline.
  const stance=new T.Group();stance.rotation.x=-.13;stance.add(k.mesh(),pane)
  return {parts:[stance],pane,alts:[{set:on=>{extra=on},text:'somebody is standing behind you in it',near:true}]}
 }
 function wardrobe(){
  const k=kit(.6),wood='#4a2f1d',W=1.06,H=1.86,D=.52
  k.put(box(W,.03,D),wood,[0,.13,0],.5);k.put(box(W,.03,D),wood,[0,H,0],.5);k.put(box(W,H-.1,.02),'#2b1b11',[0,.99,-D/2+.01],.1)
  for(const s of [-1,1]){k.put(box(.03,H-.12,D),wood,[s*(W/2-.015),1,0],.5);k.put(box(.014,H-.5,D-.16),'#553722',[s*(W/2+.002),1.02,0],.5);for(const z of [-.2,.2])k.put(turned([[0,0],[.022,0],[.038,.03],[.03,.07],[.045,.1],[0,.12]],10),wood,[s*.46,0,z],.5)}
  for(const [w,h,y] of [[.05,.035,.03],[.09,.03,.06],[.13,.025,.088]])k.put(box(W+w,h,D+w),wood,[0,H+y,0],.6)
  k.put(box(W+.04,.07,D+.03),wood,[0,.14,0],.5)
  for(const s of [1,-1])k.put(loft(2,15,(i,j)=>{const x=s*(j/7-1);return [x*.46,H+.1+i*(.13*(1-x*x)+.012),D/2-.02+s*.01]}),wood,[],.6)
  k.put(rod(.012,W-.06,.012,8),'#8a7a52',[0,1.72,0,0,0,PI/2],.9,.4)
  for(const [x,r] of [[-.3,.1],[-.12,-.15],[.26,.25]]){k.put(pipe([[x,1.73,.012],[x+.012,1.755,0],[x,1.735,-.014],[x,1.68,0]],.003,8,4),chrome,[],.9,.6);k.put(pipe([[x-r*.3,1.6,-.19],[x,1.675,0],[x+r*.3,1.6,.19]],.008,8,5),'#7a5a37',[],.3)}
  // Sand has drifted in across the floor.
  k.put(loft(6,9,(i,j)=>[(1-j/4)*(W/2-.03),.15+.09*sin(i*.55)*(.6+.4*wear(j,i,0)),-D/2+.03+i*.092]),'#857660',[],.05)
  const doors=[-1,1].map(s=>{
   const d=kit(.6),w=W/2-.012,c=-s*w/2,y=1,h=H-.2
   d.put(box(w,h,.018),wood,[c,y,-.004],.5)
   for(const x of [c-w/2+.035,c+w/2-.035])d.put(box(.07,h,.03),wood,[x,y,0],.6)
   for(const v of [y-h/2+.05,y-.18,y+h/2-.05])d.put(box(w,.09,.03),wood,[c,v,0],.6)
   for(const [v,t] of [[y+.34,.78],[y-.47,.38]])d.put(box(w-.2,t,.024,.012),'#583822',[c,v,.002],.35)
   d.put(new T.SphereGeometry(.018,10,8),'#9a8650',[-s*(w-.035),1,.036],1,.2)
   const o=d.mesh();o.position.set(s*(W/2-.004),0,D/2+.012);return o
  })
  const worn=solid(coat);worn.position.set(.02,1.66,0);worn.scale.set(.86,1,.82);worn.visible=false
  return {parts:[k.mesh(),...doors,worn],doors,ajar:.12,alts:[{set:on=>{worn.visible=on},wide:true,text:'the sixth coat was in there'}]}
 }

 // ---------- pixel art: rare, small, where you would not look ----------
 function pixels(w,h,rects){
  const [c,g]=board(w,h)
  for(const r of rects){const [color,...q]=r.split(' ');g.fillStyle=color;g.fillRect(...q.map(Number))}
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace;t.magFilter=t.minFilter=T.NearestFilter;t.generateMipmaps=false
  return t
 }
 function flat(w,h,map){return new T.Mesh(new T.PlaneGeometry(w,h).translate(0,h/2,0),new T.MeshLambertMaterial({map,alphaTest:.5,side:T.DoubleSide}))}
 const ink='#17130a',skin='#6e5b4c'
 // A face with no edge, drawn in something that dried brown.
 const brown='#1d0f0c',stare=['3 4 3 1','2 5 1 3','6 5 1 3','3 8 3 1','10 4 3 1','9 5 1 3','13 5 1 3','10 8 3 1'].map(r=>brown+' '+r)
 const grin=['1 11 1 2','14 11 1 2','2 13 12 1','2 11 12 1','4 12 1 1','6 12 1 1','8 12 1 1','10 12 1 1','12 12 1 1'].map(r=>brown+' '+r)
 const pupils=(a,b)=>[brown+' '+a+' 6 1 1',brown+' '+b+' 6 1 1']
 const body=['#2a2f3c 3 7 6 17',skin+' 4 1 4 6',ink+' 4 1 4 1',ink+' 5 3 1 2',ink+' 7 3 1 2',ink+' 5 6 3 1']
 const armsUp=[skin+' 1 0 2 9',skin+' 9 0 2 9','#2a2f3c 1 6 2 3','#2a2f3c 9 6 2 3'],armsDown=[skin+' 1 13 2 5',skin+' 9 13 2 5','#2a2f3c 1 7 2 6','#2a2f3c 9 7 2 6']
 const hatch=['#33241b 0 0 14 24','#5c3a28 2 2 10 22','#432a1d 3 4 8 7','#432a1d 3 13 8 9','#a58b45 10 12 1 2']

 // ---------- the list ----------
 // x,z are anchors; the search below nudges each to clear ground. rad is visual
 // half-width, pads are solid circles [offset along local x, radius], shade is the
 // contact shadow's half-size, set names the things that may all turn together.
 const common=['moved','turned','copied','missing']
 const plan=[
  {id:'shoes',type:'ring',name:'the ring of shoes',x:-14,z:14,rad:1.8,make:()=>ring(11,false),kinds:['outward','extra','shift','middle']},
  {id:'gap',type:'ring',name:'the ring with a gap',x:45,z:27,rad:1.8,make:()=>ring(8,true),kinds:['prints','prints','filled','outward','middle']},
  {id:'chair',set:'seats',name:'the school chair',x:2,z:-58,ry:PI,rad:.4,sink:.03,shade:[.42,.42],pads:[[0,.26]],make:chair,kinds:[...common,'scaled','shadow']},
  {id:'swing',set:'seats',name:'the swing',x:24,z:14,ry:.5,rad:1.5,pads:[[-1.28,.3],[1.28,.3]],shade:[1.6,1.1],make:swing,kinds:['moved','turned','missing']},
  {id:'bicycle',set:'seats',name:'the bicycle',x:16,z:43,ry:.9,rad:.6,sink:.015,shade:[.62,.35],pads:[[0,.3]],make:bicycle,kinds:['swap','swap','moved','turned','shadow','copied']},
  {id:'vending',set:'machines',name:'the machine',x:28,z:-34,ry:-.7,rad:.7,shade:[.85,.75],pads:[[-.22,.42],[.22,.42]],make:vending,kinds:['swap','swap','moved','turned','copied']},
  {id:'tv',set:'machines',name:'the television',x:-34,z:-30,ry:1.1,rad:.5,lay:true,shade:[.62,.5],pads:[[0,.36]],make:television,kinds:['screen','screen','moved','turned','copied']},
  {id:'telephone',set:'machines',name:'the telephone',x:-20,z:-54,ry:.3,rad:.3,sink:.02,shade:[.35,.35],pads:[[0,.14]],make:telephone,kinds:['swap','swap','moved','turned']},
  {id:'frame',set:'rooms',name:'the doorframe',x:-34,z:16,ry:1.9,rad:.8,shade:[.85,.3],pads:[[-.48,.1],[.55,.13]],make:threshold,kinds:['swap','swap','moved','copied','missing']},
  {id:'wardrobe',set:'rooms',name:'the wardrobe',x:-47,z:-14,ry:-PI/2,rad:.75,sink:.09,shade:[.85,.6],pads:[[-.27,.32],[.27,.32]],make:wardrobe,kinds:['swap','swap','turned','scaled','moved']},
  {id:'table',set:'rooms',name:'the table laid for six',x:32,z:-10,ry:.4,rad:1.8,shade:[1.5,1.1],pads:[[-.68,.7],[0,.75],[.68,.7]],make:supper,kinds:['swap','swap','missing']},
  {id:'raincoats',set:'cloth',name:'the raincoats',x:-5,z:53,ry:2.9,rad:2.4,shade:[1.9,.35],pads:[[-2.05,.12],[2.05,.12]],make:washing,kinds:['swap','swap','turned']},
  {id:'mirror',set:'rooms',name:'the mirror',x:-10,z:1,ry:2.4,rad:.45,sink:.1,shade:[.5,.28],pads:[[-.2,.14],[.2,.14]],make:mirror,kinds:['swap','swap','swap','missing']},
  {id:'face',type:'stuck',name:'the drawing on the rock',x:26,z:4,high:.82,make:()=>{
   const pic=flat(.36,.36,pixels(16,16,[...stare,...pupils(4,11),...grin]))
   return {pic,parts:[pic],alts:[{make:()=>pixels(16,16,[...stare,...pupils(3,10),...grin]),text:'it has looked away'},{make:()=>pixels(16,16,stare),text:'it has shut its mouth and gone blind'}]}
  },kinds:['swap']},
  {id:'sunk',type:'pixel',name:'the figure in the sand',x:-38,z:29,rad:.35,steep:.8,facing:true,shade:[.3,.2],pads:[[0,.16]],make:()=>{
   const pic=flat(.62,1.24,pixels(12,24,[...body,...armsDown]));pic.position.y=-.86
   return {pic,parts:[pic],alts:[{make:()=>pixels(12,24,[...body,...armsUp]),text:'it has got its arms free'}]}
  },kinds:['swap','swap','moved','missing']},
  {id:'hatch',type:'stuck',name:'the very small door',x:-22,z:-46,high:.12,upright:true,make:()=>{
   const pic=flat(.2,.34,pixels(14,24,hatch))
   return {pic,parts:[pic],alts:[{make:()=>pixels(14,24,[hatch[0],'#030303 2 2 10 22','#8d877a 4 9 1 1','#8d877a 7 9 1 1','#5c3a28 11 2 1 22']),text:'it is open, and occupied'}]}
  },kinds:['swap']}
 ]
 // Clearances: spawn, relays, tower door, and the walked line between them.
 function nearPath(x,z){ // distance to the segment (0,32) - (6,-12)
  const t=max(0,min(1,(x*6-(z-32)*44)/1972))
  return hypot(x-6*t,z-32+44*t)
 }
 // Coral, the flooded path, the jar and the drowned have no blockers of their own.
 const reserved=[[-17,6,1.2],[-21,-2,1.6],[16,3,1.2],[9.2,-10,1.4],[7.4,6,1],[-26,-8,4],[1.25,23.5,8],
  ...[[14,1.4],[18,3.8],[22,-9],[31,13],[-15.2,7.9],[-19.8,-1.9],[-25,-5.1],[-21,15.5],[-10,31],[-4,-21],[14,-28],[9,36],[-27,20],[28,21],[-18,-17],[.4,39]].map(p=>[...p,1.5]),
  ...(sites.PLACES??[]).map(p=>[p.x,p.z,p.r])]
 // living.js digs holes and tells nobody; their mouths are an attribute (x,z,radius).
 scene.traverse(o=>{const p=o.geometry?.attributes?.aPit;if(p)for(let i=0;i<p.count;i++)reserved.push([p.getX(i),p.getY(i),p.getZ(i)+.8])})
 const own=new Set() // our own entries in ctx.blockers
 function clear(x,z,rad,self,gap=3,steep=self?.steep??.34){
  const d=max(.5,rad)
  if(max(abs(ground(x+d,z)-ground(x-d,z)),abs(ground(x,z+d)-ground(x,z-d)),abs(ground(x+d,z)+ground(x-d,z)-2*ground(x,z)))>2*d*steep)return false
  if(ground(x,z)<.42||nearPath(x,z)<4+rad||hypot(x,z-32)<5+rad)return false
  for(const r of ctx.relays)if(hypot(x-r.x,z-r.z)<4+rad)return false
  for(const r of reserved)if(hypot(x-r[0],z-r[1])<r[2]+rad)return false
  for(const h of ctx.shared?.hides??[])if(hypot(x-h.x,z-h.z)<h.r+rad+.6)return false
  for(const b of blockers)if(!own.has(b)&&hypot(x-b[0],z-b[1])<b[2]+rad+.15)return false
  for(const o of items)if(o!==self&&hypot(x-o.x,z-o.z)<rad+o.rad+gap)return false
  return true
 }

 // Contact shadows: one mesh, one small quilt of ground per item.
 const cells=6,slots=22,quilt=new Float32Array(slots*(cells+1)**2*3),qix=[],quv=[]
 for(let s=0;s<slots;s++)for(let i=0;i<=cells;i++)for(let j=0;j<=cells;j++){
  quv.push(j/cells,i/cells)
  const a=s*(cells+1)**2+i*(cells+1)+j,b=a+cells+1
  if(i<cells&&j<cells)qix.push(a,b,a+1,a+1,b,b+1)
 }
 const quiltGeo=new T.BufferGeometry()
 quiltGeo.setAttribute('position',new T.BufferAttribute(quilt,3));quiltGeo.setAttribute('uv',new T.Float32BufferAttribute(quv,2));quiltGeo.setIndex(qix)
 {
  const [c,g]=board(64,64),a=g.createRadialGradient(32,32,2,32,32,32)
  a.addColorStop(0,'rgba(5,6,6,.8)');a.addColorStop(.55,'rgba(5,6,6,.5)');a.addColorStop(1,'rgba(5,6,6,0)');g.fillStyle=a;g.fillRect(0,0,64,64)
  const o=new T.Mesh(quiltGeo,new T.MeshBasicMaterial({map:printed(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))
  o.frustumCulled=false;o.renderOrder=1;scene.add(o)
 }
 function contact(slot,x,z,ry,w,d){
  let k=slot*(cells+1)**2*3
  for(let i=0;i<=cells;i++)for(let j=0;j<=cells;j++){
   const u=(2*j/cells-1)*w,v=(2*i/cells-1)*d,a=x+cos(ry)*u+sin(ry)*v,b=z-sin(ry)*u+cos(ry)*v
   quilt[k++]=a;quilt[k++]=ground(a,b)+.024;quilt[k++]=b
  }
  quiltGeo.attributes.position.needsUpdate=true
 }
 // The island bakes its sun shadows once; ask again when something has moved.
 let sunlight=null
 scene.traverse(o=>{if(o.isDirectionalLight&&o.castShadow)sunlight=o})
 const reshade=()=>{if(sunlight)sunlight.shadow.needsUpdate=true}

 const up=V(0,1,0),slope=V(0,0,0),spin=new T.Quaternion()
 function tilt(o,x,z,ry){ // lie along the ground
  slope.set(ground(x-.2,z)-ground(x+.2,z),.4,ground(x,z-.2)-ground(x,z+.2)).normalize()
  o.quaternion.setFromUnitVectors(up,slope).multiply(spin.setFromAxisAngle(up,ry))
 }
 function settle(group,it,x,z,ry,k){ // stand a group on the sand
  let y=ground(x,z)
  for(const [o] of it.pads)y=min(y,ground(x+cos(ry)*o*k,z-sin(ry)*o*k))
  group.position.set(x,y-it.sink*k,z);group.scale.setScalar(k)
  if(it.lay)tilt(group,x,z,ry);else group.rotation.set(0,ry,0)
 }
 // Pairs stand on the ground round the ring's centre, toes to the middle.
 function stand(it,o,a,r,ry){
  const x=it.x+sin(a)*r,z=it.z+cos(a)*r
  o.position.set(x-it.x,ground(x,z)+.018,z-it.z);tilt(o,x,z,ry);o.userData.a=a
 }
 function arrange(it,mode=''){
  it.mode=mode
  const n=it.pairs.length,crowd=mode==='extra'?n+1:n+(it.gap?1:0),step=2*PI/crowd
  it.spare.visible=mode==='extra'||mode==='filled'||mode==='middle'
  for(let k=0;k<=n;k++){
   const spare=k===n,o=spare?it.spare:it.pairs[k]
   if(spare&&mode==='middle'){stand(it,o,0,0,atan2(-it.x,32-it.z));continue}
   const slot=!spare&&mode==='shift'?(k+1)%n:k,j=it.jitter[slot],a=it.turned+slot*step+j[0]*.55
   stand(it,o,a,radius+j[1],a+PI+j[2])
  }
  if(mode==='outward'){ // the pair nearest you has turned round
   let best=1e9
   for(let k=0;k<n;k++){const p=it.pairs[k].position,d=hypot(it.x+p.x-player.x,it.z+p.z-player.z);if(d<best){best=d;it.odd=k}}
   follow(it)
  }
 }
 function follow(it){
  const o=it.pairs[it.odd],x=it.x+o.position.x,z=it.z+o.position.z
  // Never back across the ring, or it would only look untidy.
  const a=o.userData.a,want=atan2(player.x-x,player.z-z),d=atan2(sin(want-a),cos(want-a))
  tilt(o,x,z,a+max(-1.1,min(1.1,d)))
 }
 function pose(it,x=it.home.x,z=it.home.z,ry=it.home.ry,k=1,firm=true){
  it.x=x;it.z=z;it.ry=ry;it.k=k
  if(it.type==='stuck')return
  if(it.type==='ring'){it.group.position.set(x,0,z);arrange(it);return}
  settle(it.group,it,x,z,ry,k)
  if(it.shade)contact(it.slot,x,z,ry,it.shade[0]*k,it.shade[1]*k)
  it.pads.forEach(([o,r],i)=>{
   const b=it.solids[i]
   b[0]=x+cos(ry)*o*k;b[1]=z-sin(ry)*o*k;b[2]=firm?r*k:-1 // -1 never blocks
  })
 }
 // Find a face of a real boulder, on its lighthouse side, to put a drawing on.
 scene.updateMatrixWorld()
 const ray=new T.Raycaster(),land=scene.children.filter(o=>o.isMesh&&!o.isInstancedMesh&&o.material?.isMeshPhongMaterial&&o.material!==paint)
 function stick(it){
  const tall=it.high>.5
  const stones=blockers.filter(b=>b[2]>(tall?1:.6)&&b[2]<1.4&&!own.has(b)&&hypot(b[0]-ctx.tower.x,b[1]-ctx.tower.z)>9&&ground(b[0],b[1])>.5&&nearPath(b[0],b[1])>5)
   .sort((a,b)=>hypot(a[0]-it.x,a[1]-it.z)-hypot(b[0]-it.x,b[1]-it.z)).slice(0,24)
  for(const [x,z,r] of stones){
   let dx=ctx.tower.x-x,dz=ctx.tower.z-z
   const d=hypot(dx,dz),R=r/.83,y=ground(x,z)+(tall?.36*R:it.high)
   dx/=d;dz/=d
   ray.set(V(x+dx*(R+1),y,z+dz*(R+1)),V(-dx,0,-dz));ray.far=R+1
   const hit=ray.intersectObjects(land,false)[0]
   if(!hit)continue
   const p=hit.point,n=hit.face.normal.clone(),out=hypot(p.x-x,p.z-z),o=it.group
   if(n.x*dx+n.z*dz<.45||n.y>.8||out>R*1.25||out<R*.3)continue
   if(it.upright){p.y=ground(p.x+dx*.05,p.z+dz*.05)-.02;n.y=0;n.normalize()}
   o.position.copy(p).addScaledVector(n,it.upright?.05:.03)
   o.rotation.set(-Math.asin(n.y),atan2(n.x,n.z),it.upright?.05:-.12,'YXZ')
   if(!it.upright)o.translateY(-.18)
   it.x=o.position.x;it.z=o.position.z
   return true
  }
 }
 const items=[]
 for(const p of plan){
  const it={sink:.04,pads:[],rad:.3,ry:0,...p,k:1,seen:false,far:99,busy:false}
  it.group=new T.Group()
  if(p.type==='stuck'){if(!stick(it))continue}
  else{
   let ok=false
   for(let i=0;i<260&&!ok;i++){
    const a=rand()*2*PI,r=i/260*13
    it.x=p.x+sin(a)*r;it.z=p.z+cos(a)*r;ok=clear(it.x,it.z,it.rad,it)
   }
   if(!ok)continue
  }
  Object.assign(it,p.make())
  if(p.id==='mirror')it.ry=atan2(ctx.tower.x-it.x,ctx.tower.z-it.z)
  it.home={x:it.x,z:it.z,ry:it.ry}
  if(p.type==='ring'){ // the gap opens towards the sea
   let a=0,far=99
   for(let t=0;t<2*PI;t+=.2)for(let r=2;r<far;r+=.5)if(ground(it.x+sin(t)*r,it.z+cos(t)*r)<.02){far=r;a=t}
   it.shore=a;it.reach=far;it.turned=it.gap?a+2*PI/(it.pairs.length+1):0
  }
  it.group.add(...it.parts);scene.add(it.group)
  it.solids=it.pads.map(()=>[0,0,-1])
  for(const b of it.solids){blockers.push(b);own.add(b)}
  if(it.pic)it.normal=it.pic.material.map
  it.slot=items.length;pose(it);items.push(it)
  if(p.type==='ring')trodden(it.x,it.z,2.15,it.pairs.map(o=>[o.position.x,o.position.z]))
 }
 const byId=id=>items.find(i=>i.id===id)
 const tv=byId('tv'),machine=byId('vending'),swinging=byId('swing'),line=byId('raincoats'),phone=byId('telephone'),bike=byId('bicycle'),pane=byId('mirror'),robe=byId('wardrobe'),sunk=byId('sunk')
 const rings=items.filter(i=>i.type==='ring')
 // Nothing grows where these stand.
 scene.traverse(o=>{
  if(!o.isInstancedMesh)return
  const m=o.instanceMatrix.array;let cut=false
  for(let i=0;i<m.length;i+=16){
   if(m[i+13]>ground(m[i+12],m[i+14])+.25)continue
   for(const it of items)if(hypot(m[i+12]-it.x,m[i+14]-it.z)<(it.type==='ring'?2.2:it.rad+.25)){for(let j=0;j<12;j++)m[i+j]=0;cut=true;break}
  }
  if(cut)o.instanceMatrix.needsUpdate=true
 })

 // Bare, wet, and only ever going one way.
 const strides=72,trail=new Float32Array(strides*12),trailGeo=new T.BufferGeometry(),tix=[],tuv=[]
 for(let i=0;i<strides;i++){const a=i*4,f=i%2;tix.push(a,a+1,a+2,a+1,a+3,a+2);tuv.push(f,0,1-f,0,f,1,1-f,1)}
 trailGeo.setAttribute('position',new T.BufferAttribute(trail,3));trailGeo.setAttribute('uv',new T.Float32BufferAttribute(tuv,2));trailGeo.setIndex(tix)
 trailGeo.setAttribute('normal',new T.Float32BufferAttribute(Array.from({length:strides*12},(_,i)=>i%3===1?1:0),3))
 const [foot,fg]=board(32,64)
 fg.fillStyle='rgba(12,14,14,.86)'
 for(const [x,y,a,b] of [[15,51,7,9],[12,36,4.5,12],[15,22,9,9],[8,8,3.6,4.6],[15,7,2.4,3],[20,9,2.2,2.7],[24,12,2,2.4],[27,16,1.7,2]]){fg.beginPath();fg.ellipse(x,y,a,b,0,0,7);fg.fill()}
 const prints=new T.Mesh(trailGeo,new T.MeshPhongMaterial({map:printed(foot),transparent:true,depthWrite:false,side:T.DoubleSide,specular:0xb5c2c4,shininess:80,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}))
 prints.frustumCulled=false;prints.visible=false;prints.renderOrder=2;scene.add(prints)
 function walkIn(it){
  const a=it.shore,dx=sin(a),dz=cos(a);let n=0
  trail.fill(0)
  for(let r=min(it.reach,strides*.36);r>radius-.1&&n<strides;r-=.36,n++){
   const s=n%2?-1:1,w=.35*sin(r*.55)*smooth(radius,5,r)+s*.095,x=it.x+dx*r+dz*w,z=it.z+dz*r-dx*w,yaw=a+PI-s*.12
   const fx=sin(yaw),fz=cos(yaw)
   for(let c=0;c<4;c++){
    const u=c%2?.062:-.062,v=c>1?.145:-.145,px=x+fx*v+fz*u,pz=z+fz*v-fx*u,q=(n*4+c)*3
    trail[q]=px;trail[q+1]=ground(px,pz)+.026;trail[q+2]=pz
   }
  }
  trailGeo.attributes.position.needsUpdate=true;prints.visible=true
 }

 // ---------- looking ----------
 let fx=0,fz=-1,half=.9
 const reach=(x,z)=>hypot(x-player.x,z-player.z)
 function angle(x,z){ // radians off the centre of view, ignoring pitch
  const dx=x-player.x,dz=z-player.z,d=hypot(dx,dz)||1
  return Math.acos(max(-1,min(1,(dx*fx+dz*fz)/d)))
 }
 const visible=(x,z,rad)=>angle(x,z)<half+.12+atan(rad/max(.5,reach(x,z)))

 // ---------- anomalies ----------
 let active=[],last=[],take=1,tvReads=false,spinning=false,offHook=false,wide=false,chorus=null
 const words={moved:'not where it was',turned:'facing the landing now',copied:'there are two',scaled:'the wrong size',missing:'gone',screen:'it knows which way you are looking',
  shadow:'gone, but not its shadow',outward:'one pair has turned to face you',extra:'one more pair than before',shift:'everyone has moved one place round',
  middle:'somebody is standing in the middle',filled:'nobody is missing now',prints:'someone has come out of the sea to join it'}
 function nook(it,a,b,hidden){ // a nearby clear spot, or null
  for(let i=0;i<24;i++){
   const t=between(0,2*PI),r=between(a,b)+it.rad*.5,x=it.home.x+sin(t)*r,z=it.home.z+cos(t)*r
   if(clear(x,z,it.rad,it,.6)&&reach(x,z)>it.rad+2.5&&!(hidden&&visible(x,z,it.rad)))return [x,z]
  }
  return null
 }
 function apply(a){
  const {it,kind}=a,h=it.home
  if(kind==='moved'){
   const p=nook(it,2.5,6,a.late);if(!p)return
   pose(it,p[0],p[1],h.ry+between(-.6,.6))
  }else if(kind==='copied'){
   // The copy is not solid. That is how you tell which one it is.
   const p=nook(it,1.4,3.4,a.late);if(!p)return
   a.copy=it.group.clone();a.cx=p[0];a.cz=p[1];settle(a.copy,it,p[0],p[1],h.ry,1);scene.add(a.copy)
   if(it.shade&&items.length+a.slot<slots)contact(items.length+a.slot,p[0],p[1],h.ry,...it.shade)
  }else if(kind==='turned')pose(it,h.x,h.z,atan2(-h.x,32-h.z))
  else if(kind==='scaled')pose(it,h.x,h.z,h.ry,a.size)
  else if(kind==='missing'){pose(it,h.x,h.z,h.ry,1,false);it.group.visible=false;if(it.shade)contact(it.slot,h.x,h.z,0,0,0)}
  else if(kind==='shadow'){pose(it,h.x,h.z,h.ry,1,false);it.group.traverse(o=>{if(o.isMesh)o.material=ghost})}
  else if(kind==='screen')tvReads=true
  else if(kind==='prints'){arrange(it,'filled');walkIn(it)}
  else if(it.type==='ring')arrange(it,kind)
  else{
   const o=a.alt
   if(o.make){const m=it.pic.material;m.map=o.map??=o.make();if(m.emissiveMap)m.emissiveMap=o.map}
   o.set?.(true)
   if(o.spin)spinning=true
   if(o.hook)offHook=true
   if(o.wide)wide=true
   if(o.wall){const b=it.solids[0];b[0]=h.x;b[1]=h.z;b[2]=.5}
  }
  a.on=true;reshade()
 }
 function restore(it){
  it.group.visible=true;it.busy=false
  if(it.normal){const m=it.pic.material;m.map=it.normal;if(m.emissiveMap)m.emissiveMap=it.normal}
  for(const o of it.alts??[])o.set?.(false)
  if(it.kinds.includes('shadow'))it.group.traverse(o=>{if(o.isMesh)o.material=paint})
  pose(it)
 }
 function newTake(){
  endEvent()
  for(const a of active)if(a.copy)scene.remove(a.copy)
  for(let i=items.length;i<slots;i++)contact(i,0,0,0,0,0)
  for(const it of items)restore(it)
  prints.visible=false;tvReads=spinning=offHook=wide=false;chorus=null;active=[];wait=between(35,70)
  if(robe)robe.ajar=.12
  hangUp()
  // Every take it has climbed a little further out.
  if(sunk)sunk.pic.position.y=min(-.3,-.86+.07*(take-1))
  if(take>1){
   const pool=items.filter(i=>!last.includes(i.id)),used=new Set()
   for(let n=3+floor(Math.random()*3);n>0&&pool.length;n--){
    const it=pool.splice(floor(Math.random()*pool.length),1)[0]
    const kind=pick(it.kinds.some(k=>!used.has(k))?it.kinds.filter(k=>!used.has(k)):it.kinds)
    if(kind!=='swap')used.add(kind)
    const a={it,kind,slot:active.length,alt:kind==='swap'?pick(it.alts):null,size:pick([.45,1.5]),late:Math.random()<.5,
     on:false,met:false,found:false,dwell:0,retry:0,copy:null,cx:0,cz:0}
    a.text='Anomaly / '+it.name+', '+(a.alt?.text??words[kind])
    it.busy=true;active.push(a)
    if(!a.late){apply(a);a.late=!a.on} // no room: try again later, out of sight
   }
   if(Math.random()<.3)assemble()
  }
  last=active.map(a=>a.it.id)
  reshade()
 }
 // Some takes begin with every thing of one kind already facing the same way.
 function assemble(){
  const kind=pick(['seats','machines','rooms']),set=items.filter(i=>i.set===kind&&!i.busy&&i.id!=='mirror')
  if(set.length<2)return
  const hut=ctx.shared?.hides?.[0],toSea=!hut||Math.random()<.5
  for(const i of set){pose(i,i.home.x,i.home.z,toSea?atan2(i.home.x,i.home.z):atan2(hut.x-i.home.x,hut.z-i.home.z));i.busy=true}
  chorus={set,dwell:0,found:false,text:'Anomaly / '+{seats:'every empty seat',machines:'every machine',rooms:'all the furniture'}[kind]+' has turned to face '+(toSea?'the sea':'the shelter')}
 }
 const gazing=it=>it.far<3.4+it.rad*.5&&angle(it.x,it.z)<.55
 function noticed(text,s){ctx.record(text);chime(s.muted)}
 function watchAnomalies(s){
  for(const a of active){
   const {it}=a
   if(!a.on){ // changes only once you have met the thing and then looked away
    if(it.seen&&it.far<26)a.met=true
    if(a.met&&!it.seen&&it.far>it.rad+2.5&&s.elapsed>a.retry){a.retry=s.elapsed+.5;apply(a)}
    continue
   }
   if(a.found||s.top)continue
   const front=!a.alt?.near||(player.x-it.x)*sin(it.ry)+(player.z-it.z)*cos(it.ry)>.4
   const here=(front&&gazing(it))||(a.copy&&reach(a.cx,a.cz)<4&&angle(a.cx,a.cz)<.55)
   a.dwell=here?a.dwell+s.dt:0
   if(a.dwell>.4){a.found=true;noticed(a.text,s)}
  }
  if(chorus&&!chorus.found&&!s.top){
   let here=false
   for(const i of chorus.set)if(gazing(i))here=true
   chorus.dwell=here?chorus.dwell+s.dt:0
   if(chorus.dwell>.6){chorus.found=true;noticed(chorus.text,s)}
  }
 }

 // ---------- ambient events, one at a time, far apart ----------
 let event=null,wait=60
 // Whoever it is, they are wearing one of the raincoats off the line.
 const stranger=new T.Group()
 {const c=new T.Mesh(coat,paint),b=new T.Mesh(boots,paint);c.position.y=1.55;stranger.add(c,b)}
 stranger.visible=false;scene.add(stranger)
 function endEvent(){event=null;stranger.visible=false;wait=between(50,120)}
 // Is a figure standing at x,z visible from the knees up over the terrain?
 function overDunes(x,z){
  const a=player.y+1.6,b=ground(x,z)+.5
  for(let t=.1;t<.97;t+=.05)if(ground(player.x+(x-player.x)*t,player.z+(z-player.z)*t)>a+(b-a)*t)return false
  return true
 }
 const starts={
  // Everything of one kind has turned towards you.
  turn(){
   const kind=pick(['seats','machines','rooms']),set=items.filter(i=>i.set===kind&&!i.busy&&i.id!=='mirror')
   return set.length>1&&{set,done:new Set(),age:0,until:between(30,50)}
  },
  // One raincoat has left the line and is standing at the edge of the fog.
  edge(){
   if(line&&(line.seen||line.busy))return
   const d=max(20,min(32,.6/(scene.fog?.density||.014)))
   for(let i=0;i<30;i++){
    const t=between(0,2*PI),x=player.x+sin(t)*d,z=player.z+cos(t)*d
    if(ground(x,z)<.3||visible(x,z,1)||blockers.some(b=>hypot(x-b[0],z-b[1])<b[2]+.6))continue
    const w=ctx.tower,tx=w.x-player.x,tz=w.z-player.z,on=tx*sin(t)+tz*cos(t)
    if(on>0&&abs(tx*cos(t)-tz*sin(t))<5)continue // hidden behind the lighthouse
    if(!overDunes(x,z))continue
    stranger.position.set(x,ground(x,z)-.03,z);stranger.visible=true
    return {x,z,set:[],age:0,until:60}
   }
  }
 }
 const goHome=i=>{if(!i.seen&&!visible(i.home.x,i.home.z,i.rad)&&reach(i.home.x,i.home.z)>i.rad+2){pose(i);reshade();return true}}
 const runs={
  turn(e){
   for(const i of e.set)if(!e.done.has(i)&&!i.seen&&i.far>i.rad+2.5){
    pose(i,i.x,i.z,atan2(player.x-i.x,player.z-i.z));e.done.add(i);reshade()
   }
  },
  edge(e){
   stranger.rotation.y=atan2(player.x-e.x,player.z-e.z)
   if(reach(e.x,e.z)<15||(e.age>e.until&&!visible(e.x,e.z,1)))endEvent()
  }
 }
 function ambient(s){
  if(!event){
   if((wait-=s.dt)>0)return
   const kind=pick(['turn','edge']),e=starts[kind]()
   if(e){event=e;event.kind=kind}else wait=8
   return
  }
  event.age+=s.dt
  // When it is over, everything slips back the same way: behind you.
  if(event.set.length&&event.age>event.until){
   for(let i=event.set.length-1;i>=0;i--)if(goHome(event.set[i]))event.set.splice(i,1)
   if(!event.set.length)endEvent()
  }else runs[event.kind](event)
 }

 // ---------- the telephone ----------
 // It rings once you have been near it and left, and now and then to be found.
 let ringing=0,known=false,quiet=40
 function hangUp(){ringing=0;known=false;quiet=-1}
 function exchange(s){
  if(!phone)return
  if(quiet<0)quiet=s.elapsed+between(20,45)
  const here=phone.group.visible&&!offHook
  if(ringing){
   if(!here||phone.far<2.6||s.elapsed-ringing>26){ringing=0;known=false;quiet=s.elapsed+(phone.far<2.6?between(25,50):between(70,130))}
   return
  }
  if(phone.far<7)known=true
  if(!here||s.top)return
  if(known?phone.far>11&&!phone.seen:s.elapsed>quiet&&phone.far>14&&phone.far<48)ringing=s.elapsed
 }

 // ---------- the television ----------
 const compass=['N','NE','E','SE','S','SW','W','NW']
 let shown=0
 function broadcast(s){
  if(!tv||tv.far>30||!tv.seen||s.elapsed-shown<.12)return
  shown=s.elapsed
  // Fine grain at constant average brightness, so it shimmers but never flashes.
  const d=snow.data,low=tvReads?14:52,span=tvReads?34:86
  for(let i=0;i<d.length;i+=4)d[i]=d[i+1]=d[i+2]=low+Math.random()*span
  sg.putImageData(snow,0,0)
  if(tvReads){
   const deg=((round(-s.yaw*180/PI)%360)+360)%360
   sg.fillStyle='#d6e6d2';sg.textAlign='center'
   sg.font='9px monospace';sg.fillText('LOOKING',32,16)
   sg.font='bold 14px monospace';sg.fillText(compass[round(deg/45)%8]+' '+String(deg).padStart(3,'0'),32,33)
  }
  glass.needsUpdate=true
 }

 // ---------- sound: a hum, a hiss, a bell, a small yes ----------
 let ac,hum,hiss,bell,tone
 function voice(){
  const gain=ac.createGain(),pan=ac.createStereoPanner()
  gain.gain.value=0;gain.connect(pan).connect(ac.destination)
  return {gain,pan}
 }
 function tones(list,out){for(const [f,v] of list){const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.value=v;o.connect(g).connect(out);o.start()}}
 function wake(){
  if(ac){if(ac.state==='suspended')ac.resume();return}
  ac=new AudioContext();hum=voice();hiss=voice();bell=voice();tone=voice()
  tones([[60,.6],[120.4,.3],[241,.08]],hum.gain)
  tones([[349,.4],[440.6,.4]],tone.gain)
  // Two small gongs and a clapper that beats them twenty times a second.
  const clapper=ac.createGain(),beat=ac.createOscillator(),deep=ac.createGain()
  clapper.gain.value=.55;beat.type='triangle';beat.frequency.value=19;deep.gain.value=.45
  beat.connect(deep).connect(clapper.gain);beat.start();clapper.connect(bell.gain)
  tones([[1046,.3],[1318,.26],[2790,.1],[3510,.06]],clapper)
  const buf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=buf.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  const n=ac.createBufferSource(),f=ac.createBiquadFilter()
  n.buffer=buf;n.loop=true;f.type='bandpass';f.frequency.value=3200;f.Q.value=.5
  n.connect(f).connect(hiss.gain);n.start()
 }
 addEventListener('pointerdown',wake);addEventListener('keydown',wake)
 function level(v,it,loud,s,range=22,fall=.09,ease=.09){
  const d=it?it.far:99,now=ac.currentTime,g=v.gain.gain
  const on=it&&it.group.visible&&!s.muted&&!(s.dead>0)
  g.cancelScheduledValues(now)
  g.setTargetAtTime(on&&d<range?loud/(1+d*d*fall):0,now,ease)
  g.setTargetAtTime(0,now+.4,.1) // update() stops while paused; so does this
  if(it&&d>.1)v.pan.pan.setTargetAtTime(.8*((it.x-player.x)*-fz+(it.z-player.z)*fx)/d,now,.06)
 }
 let mixed=0
 function mix(s){
  if(!ac||s.elapsed-mixed<.05)return
  mixed=s.elapsed
  level(hum,machine,.06,s);level(hiss,tv,.035,s)
  const t=(s.elapsed-ringing)%3,struck=ringing&&(t<.42||t>.62&&t<1.04)
  level(bell,phone,struck?.075:0,s,60,.0045,struck?.012:.11)
  level(tone,phone,offHook?.02:0,s,9,.3)
 }
 function chime(muted){
  if(!ac||muted)return
  const now=ac.currentTime
  for(const [f,t] of [[523.3,0],[392.4,.22]]){
   const o=ac.createOscillator(),g=ac.createGain()
   o.frequency.value=f;g.gain.setValueAtTime(0,now+t)
   g.gain.linearRampToValueAtTime(.045,now+t+.05);g.gain.setTargetAtTime(0,now+t+.12,.32)
   o.connect(g).connect(ac.destination);o.start(now+t);o.stop(now+t+2.2)
  }
 }

 // ---------- small movements ----------
 let sway=0
 function stir(s){
  // The swing only swings unwatched. You find it stopped, sometimes mid-arc.
  if(swinging&&!swinging.seen){sway+=s.dt;swinging.seat.rotation.x=.5*sin(sway*1.7)}
  // The wardrobe opens a little more whenever you are not looking.
  if(robe){
   if(!robe.seen)robe.ajar=min(1.25,robe.ajar+s.dt*.006)
   const a=wide?1.75:robe.ajar
   robe.doors[0].rotation.y=-a;robe.doors[1].rotation.y=wide?a:a*.35
  }
  if(bike&&spinning)bike.front.rotation.z-=s.dt*2.2
  if(line){
   if(line.far<45)for(let i=0;i<line.coats.length;i++){
    const r=line.coats[i].rotation
    r.x=.05*sin(s.elapsed*1.1+i*.7);r.y=.09*sin(s.elapsed*.6+i*1.9)
   }
   if(!line.seen)line.coats[4].visible=event?.kind!=='edge'
  }
  for(const r of rings)if(r.mode==='outward'&&!r.seen)follow(r)
  if(pane){
   const u=pane.pane.material.uniforms
   u.live.value=1-smooth(9,13,pane.far);u.density.value=scene.fog?.density??0
  }
 }
 reshade()

 return {update(s){
  mix(s)
  if(s.dead>0)return
  fx=-sin(s.yaw);fz=-cos(s.yaw);half=atan(tan(cam.fov*PI/360)*cam.aspect)
  if(s.take!==take){take=s.take;newTake()}
  for(const it of items){
   it.far=reach(it.x,it.z);it.seen=visible(it.x,it.z,it.rad*it.k)
   if(it.facing)it.group.rotation.y=atan2(player.x-it.x,player.z-it.z)
  }
  watchAnomalies(s)
  ambient(s)
  exchange(s)
  stir(s)
  broadcast(s)
 }}
}
