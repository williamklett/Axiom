// Things that do not belong here, and the small ways they change between takes.
// Nothing in this file is dangerous. That is the point of it. Each does one small thing:
//  ring of shoes   one more pair every take. Stand still in the middle for 5 s: every changed thing is marked, from there only
//  ring with a gap the gap points at the nearest sea
//  school chairs   one more every take, all facing the way the Head wants you to face
//  swing           moves by itself; its creak quickens when something is hunting; near it threat fades (ctx.shared.masked)
//  bicycle         closer to the lighthouse every take; it points at the next thing you need
//  raincoats       five hooks. One is empty while the Waver is out; its coat comes back wet when the Waver is destroyed
//  telephone       rings when left. Answer it and it plays your own footsteps back, late
//  machine         loses power while something is hunting
//  television      one stroke on the screen for each change not yet noticed
//  doorframe       walk through it and it shuts behind you
//  table for six   one candle lit for each relay
//  wardrobe        opens while unwatched; once wide, standing in front of it hides you
//  bed             warm. The first time you stand by it in a take, nothing may kill you for 10 s
//  refrigerator    no power, but its light shows what is behind you
//  mirror          shows what is behind you too, and leaves things out
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import * as sites from './places.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
const {sin,cos,tan,abs,ceil,atan,atan2,hypot,max,min,round,floor,sqrt,sign,PI}=Math
const pick=a=>a[floor(Math.random()*a.length)]
const between=(a,b)=>a+Math.random()*(b-a)
const exp2=x=>Math.exp(-x*x)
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
 // The same salt and rain as salt.js puts on the buildings, but finer: these are small things, seen close.
 const mineral=ctx.surfaces?.lime??grime
 paint.onBeforeCompile=s=>{
  s.uniforms.mineral={value:mineral}
  s.fragmentShader='uniform sampler2D mineral;float crust;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   {float grain=texture2D(mineral,vMapUv*1.9).r,runs=texture2D(mineral,vMapUv*vec2(1.3,.11)+.44).r;
    crust=smoothstep(.2,.62,grain*.7+runs*.5);
    diffuseColor.rgb*=(.66+.62*grain)*mix(vec3(.74,.83,.72),vec3(1.08,1.07,1.03),crust);}`)
   .replace('#include <specularmap_fragment>','#include <specularmap_fragment>\n specularStrength*=vColor.a*(1.1-.45*crust);')
 }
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
 const mine=(()=>{let g=null;return ()=>solid(g??=pair({type:'boot',color:'#20242a',L:.3,sole:'#0c0c0c'}).geometry)})() // the player's own, again and again
 function ring(kinds,most,gap){
  const pairs=kinds.map(pair),spare=pair({color:'#0f1011',lace:'#0b0b0b',L:.3})
  while(pairs.length<most)pairs.push(mine())
  spare.visible=false
  return {parts:[...pairs,spare],pairs,spare,gap,own:kinds.length,count:kinds.length,mode:'',odd:0,flip:0,stood:0,jitter:Array.from({length:20},()=>[(rand()-.5)*.17,(rand()-.5)*.09,(rand()-.5)*.3])}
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
  const row=new T.InstancedMesh(k.geometry(),paint,14)
  row.castShadow=row.receiveShadow=true;row.count=0
  return {parts:[row],row,odd:-1}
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
  return {parts:[k.mesh(),door],door,alts:[{set:on=>{door.visible=on},text:'there is a door in it, and it is shut',wall:true}]}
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
  const girl=sitter();girl.visible=false;seat.add(girl)
  return {parts:[k.mesh(),seat],seat,girl}
 }
 // A child, sitting, seen from behind. Front is +z; the seat is at y=-1.72.
 function sitter(){
  const k=kit(0),dress='#75706a',hair='#15100d',pale='#8d7f74',shoe_='#0d0c0c'
  const body=[[-1.71,.15,.12],[-1.62,.155,.12],[-1.5,.11,.085],[-1.4,.105,.08],[-1.3,.125,.078],[-1.24,.11,.066],[-1.21,.045,.045]]
  k.put(loft(body.length,18,(i,j)=>{const [y,a,b]=body[i],t=j/18*2*PI,f=1+(i<2?.06*sin(t*6):0);return [sin(t)*a*f,y,cos(t)*b*f,.8+.2*sin(t*6)]},true),dress,[],.1)
  // Skirt over the knees, falling at the front.
  k.put(loft(7,14,(i,j)=>{const t=i/6,a=j/14*2*PI,w=.14+.035*t,h=.075-.01*t,drop=.16*max(0,t-.72)/.28;return [cos(a)*w*(1+.05*sin(a*5)*t),-1.655+sin(a)*h-drop+.012*sin(a*4)*t,-.02+.3*t-.03*max(0,t-.8),.8+.2*sin(a*5)]},true),dress,[],.1)
  for(const s of [-1,1]){
   k.put(pipe([[s*.065,-1.68,.24],[s*.068,-1.72,.285],[s*.07,-1.9,.27],[s*.068,-2.0,.235]],.029,10,7),pale,[],.15)
   k.put(rod(.034,.07,.031,9),'#b5b0a4',[s*.068,-1.99,.238],.1)
   k.put(new T.SphereGeometry(.05,12,8).scale(.72,.62,1.35),shoe_,[s*.069,-2.04,.268,.25],.9);k.put(box(.075,.014,.014,.005),shoe_,[s*.069,-2.0,.262],.9)
   // Puffed sleeve, thin arm, a hand round the chain.
   k.put(new T.SphereGeometry(.052,10,8),dress,[s*.135,-1.285,0],.1);k.put(pipe([[s*.14,-1.3,0],[s*.215,-1.37,.05],[s*.235,-1.24,.05],[s*.232,-1.13,.012]],.019,12,6),pale,[],.15);k.put(new T.SphereGeometry(.027,8,6),pale,[s*.23,-1.115,.006],.15)
  }
  k.put(rod(.034,.08,.038,9),pale,[0,-1.19,0],.15);k.put(new T.SphereGeometry(.09,16,12).scale(.92,1.08,1),pale,[0,-1.075,.012],.15)
  // Long wet hair, parted, down to the small of the back.
  k.put(new T.SphereGeometry(.102,18,12,0,2*PI,0,PI*.62).scale(.97,1.08,1.03),hair,[0,-1.068,-.008,-.32],.5)
  for(const d of [0,1])k.put(loft(9,11,(i,j)=>{const t=i/8,u=(d?j:10-j)/5-1,w=.094+.022*sin(PI*t)-.035*smooth(.75,1,t);return [u*w,-1.44+.02*abs(sin(j*2.1))*(1-t)+(1-(1-t))*0+t*.42-.0,-.075-.04*(1-u*u)-.012*sin(j*2.4)*(1-t)+(d?0:.014),.65+.35*sin(j*2.4+1)]}),hair,[],.5)
  k.put(box(.075,.03,.02,.008),'#5d2226',[0,-1.02,-.112,.2],.3)
  return k.mesh()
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
  for(let i=0;i<5;i++){
   const o=solid(coat),x=-1.5+i*.75;o.position.set(x,sag(x)-.045,0);coats.push(o)
   for(const d of [-.018,.018])k.put(box(.012,.075,.02,.003),'#9c7d55',[x+d,sag(x)-.01,0])
  }
  const feet=solid(boots),hung=coats[2].position.y;feet.visible=false;feet.position.set(coats[2].position.x,0,.02)
  // Water off the hem of the one that has been out.
  const drops=new T.Mesh(new T.OctahedronGeometry(.012,0).scale(.7,1.8,.7),new T.MeshPhongMaterial({color:0x4d5a5c,specular:0xaababa,shininess:90}));drops.visible=false
  return {coats,feet,drops,hem:coats[4].position.y-1.24,dripX:coats[4].position.x,parts:[k.mesh(),...coats,feet,drops],alts:[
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
  const flames=[[-.32,.05],[.34,.11]].map(([x,h])=>{const o=new T.Mesh(new T.SphereGeometry(.011,8,8).scale(1,2.3,1),new T.MeshBasicMaterial({color:0xd98a3c}));o.position.set(x,.93+h,0);o.visible=false;return o})
  return {flames,parts:[k.mesh(),tucked,away,...flames],alts:[{set:on=>{away.visible=on;tucked.visible=!on},text:'they have all just stood up'}]}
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
 // Real reflections. The mirror's leaves something out; the refrigerator's does not.
 let extra=false
 function looking(w,h,lies,tint){
  const hidden=[],before=[]
  let listed=false
  const pane=new Reflector(new T.PlaneGeometry(w,h),{textureWidth:384,textureHeight:512,multisample:0,shader:{
   uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},haze:{value:null},grime:{value:null},tint:{value:null},size:{value:null},density:{value:.014},live:{value:0},lamp:{value:0}},
   vertexShader:`uniform mat4 textureMatrix;varying vec4 at;varying vec2 st;varying float deep;
    void main(){st=uv;at=textureMatrix*vec4(position,1.);vec4 p=modelViewMatrix*vec4(position,1.);deep=-p.z;gl_Position=projectionMatrix*p;}`,
   fragmentShader:`uniform sampler2D tDiffuse,grime;uniform vec3 haze,tint;uniform vec2 size;uniform float density,live,lamp;
    varying vec4 at;varying vec2 st;varying float deep;
    void main(){
     vec3 dirt=texture2D(grime,st*vec2(.8,1.7)).rgb;
     // Silvering has gone at the edges and along the bottom.
     vec2 e=min(st,1.-st)*size;
     float bad=1.-smoothstep(0.,.13,min(e.x,e.y)+.22*(dirt.g-.62))+.55*(1.-smoothstep(0.,.2,st.y));
     vec2 bend=(dirt.rg-.7)*.004;
     vec3 c=mix(haze*.34,texture2D(tDiffuse,at.xy/at.w+bend).rgb*tint,live);
     c=mix(c,vec3(.028,.024,.019),clamp(bad,0.,.93)*(1.-lamp))*(.72+.36*dirt.g);
     c=c*(1.+lamp*1.6)+lamp*vec3(.05,.062,.05)*(.35+.65*st.y)*dirt.g;
     float f=density*deep;
     gl_FragColor=vec4(mix(haze,c,exp(-f*f)),1.);
     #include <colorspace_fragment>
    }`}})
  const reflect=pane.onBeforeRender,u=pane.material.uniforms
  u.haze.value=scene.fog?.color??new T.Color(0x647475);u.grime.value=grime;u.tint.value=tint;u.size.value=new T.Vector2(w,h)
  pane.onBeforeRender=function(gl,world,camera){
   if(camera!==cam||u.live.value<=0)return // never from inside another reflection
   if(!listed){ // other mirrors, drifting specks (they smear), and here the lighthouse
    listed=true
    world.traverse(o=>{if(o!==pane&&(o.isReflector||o.isPoints))hidden.push(o)})
    if(lies)for(const o of world.children)if((o.isMesh||o.isSprite)&&hypot(o.position.x-ctx.tower.x,o.position.z-ctx.tower.z)<4.4)hidden.push(o)
   }
   for(let i=0;i<hidden.length;i++){before[i]=hidden[i].visible;hidden[i].visible=false}
   const seen=lies&&extra
   if(seen){ // someone stands behind you, but only in here
    const it=byId('mirror'),dx=player.x-it.x,dz=player.z-it.z,d=hypot(dx,dz)||1,px=player.x+dx/d*1.3-dz/d*.42,pz=player.z+dz/d*1.3+dx/d*.42
    stranger.visible=true;stranger.position.set(px,ground(px,pz)-.04,pz);stranger.rotation.y=atan2(-dx,-dz)
   }
   reflect.call(this,gl,world,camera)
   if(seen)stranger.visible=false
   for(let i=0;i<hidden.length;i++)hidden[i].visible=before[i]
  }
  return pane
 }
 function mirror(){
  const k=kit(.4),gilt='#7b6233',worn='#91743d',w=.64,h=1.72
  for(const s of [-1,1]){
   k.put(box(.075,h+.14,.05,.014),gilt,[s*(w/2+.025),h/2+.12,0],.8);k.put(box(.03,h+.02,.066,.012),worn,[s*(w/2+.045),h/2+.12,0],.8)
   for(let i=0;i<16;i++)k.put(new T.SphereGeometry(.011,6,5),worn,[s*(w/2+.002),.2+i*.106,.03],.8)
  }
  for(const y of [.08,h+.16]){k.put(box(w+.14,.08,.05,.014),gilt,[0,y,0],.8);k.put(box(w+.03,.03,.066,.012),worn,[0,y,0],.8)}
  for(let i=0;i<9;i++){const a=(i-4)*.3;k.put(new T.SphereGeometry(.05,8,6).scale(1,1.7,.5),gilt,[.17*sin(a),h+.2+.1*cos(a),0,0,0,-a],.8)}
  k.put(box(w+.04,h+.04,.02),'#2b231a',[0,h/2+.12,-.022],.1)
  const pane=looking(w,h,true,V(.78,.84,.8));pane.position.set(0,h/2+.12,.004)
  // Tipped back, so that it takes in the skyline.
  const stance=new T.Group();stance.rotation.x=-.13;stance.add(k.mesh(),pane)
  return {parts:[stance],pane,alts:[{set:on=>{extra=on},text:'somebody is standing behind you in it',near:true}]}
 }
 // Round-shouldered, enamel, its flex lying in the sand. The back wall is not a wall.
 function refrigerator(){
  const k=kit(.5),enamel='#b9b7a6',W=.66,H=1.5,D=.6,wall=.055
  for(const s of [-1,1])k.put(box(wall,H,D,.03),enamel,[s*(W-wall)/2,H/2+.08,0],.7,.4)
  k.put(box(W,wall+.02,D,.03),enamel,[0,H+.055,0],.7,.4);k.put(box(W,.2,D,.03),enamel,[0,.18,0],.7,.7);k.put(box(W,H,.03,.01),'#4e4d46',[0,H/2+.08,-D/2],.2,.6)
  for(const x of [-.25,.25])for(const z of [-.2,.2])k.put(rod(.025,.09,.02,8),'#1b1b1a',[x,.04,z])
  for(const s of [-1,1])k.put(box(.012,H-.36,D-.12,.004),'#c9cabb',[s*(W/2-wall-.004),H/2+.14,.02],.7)
  for(const y of [.62,.98]){for(let i=0;i<9;i++)k.put(rod(.003,D-.2,.003,5),chrome,[(i-4)*.062,y,.06,PI/2],1,.5);k.put(rod(.004,W-.12,.004,5),chrome,[0,y,.24,0,0,PI/2],1,.5)}
  k.put(turned([[0,0],[.034,0],[.036,.12],[.016,.17],[.015,.21],[0,.21]],12),'#c5c4b4',[.15,.625,.12],.9) // one bottle of milk
  k.put(pipe([[.2,.12,-.3],[.3,.03,-.42],[.15,.03,-.62],[.42,.015,-.8]],.009,16,5),'#10100f');k.put(box(.045,.03,.05),'#10100f',[.43,.02,-.83,0,.6])
  const d=kit(.5)
  d.put(box(W-.01,H-.22,.07,.035),enamel,[(W-.01)/2,H/2+.17,.035],.75,.45);d.put(box(W-.12,H-.34,.02,.01),'#c9cabb',[(W-.01)/2,H/2+.17,-.004],.6)
  d.put(pipe([[W-.09,.95,.07],[W-.085,.97,.115],[W-.085,1.13,.115],[W-.09,1.15,.07]],.011,12,7),chrome,[],1,.5);d.put(box(.13,.03,.01,.004),chrome,[.17,1.33,.073],1,.4)
  const leaf=d.mesh();leaf.position.set(-W/2+.005,0,D/2)
  const pane=looking(W-.13,H-.32,false,V(.95,1,.9));pane.position.set(0,H/2+.15,-D/2+.03)
  return {parts:[k.mesh(),leaf,pane],leaf,pane,open:0,alts:[{set:()=>{},gape:true,text:'someone left it open'}]}
 }
 // Made with hospital corners. There is a shape in it.
 function bed(){
  const k=kit(.35),iron='#4e4a43',linen='#aaa596',wool='#56605f',W=.92,L=1.95
  for(const z of [-L/2,L/2]){
   const top=z<0?1.02:.76
   for(const s of [-1,1]){k.put(rod(.019,top,.019,9),iron,[s*W/2,top/2,z],.6,.8);k.put(new T.SphereGeometry(.032,10,8),'#8d7a4a',[s*W/2,top+.02,z],1,.3)}
   for(const y of [.42,top-.06])k.put(rod(.012,W,.012,8),iron,[0,y,z,0,0,PI/2],.6,.8)
   for(let i=1;i<7;i++)k.put(rod(.007,top-.5,.007,6),iron,[(i/7-.5)*W,(top+.36)/2,z],.6,.8)
  }
  for(const s of [-1,1])k.put(box(.03,.05,L),iron,[s*W/2,.36,0],.5,.8)
  k.put(box(W-.04,.17,L-.06,.05),linen,[0,.46,0],.05)
  // A pillow with the dent of a head.
  k.put(loft(9,13,(i,j)=>{const u=j/6-1,v=i/4-1,b=(1-u**4)*(1-v**4);return [-u*.33,.55+.115*sqrt(max(0,b))-.06*exp2(u*2.6)*exp2(v*2.4),-.72+v*.19]}),linen,[],.05)
  k.put(loft(4,12,(i,j)=>{const u=1-j/5.5;return [u*(W/2+.012),.565+.012*(1-u*u)+(i%3?.012:0),-.47+i*.055]}),linen,[],.05)
  const cover=f=>{const c=kit(.35);c.put(loft(30,27,(i,j)=>{
    const u=1-j/13,v=i/29,x=u*(W/2+.03),side=max(0,abs(u)-.86)/.14
    return [x-sign(u)*side*.02,f(u*1.15,v)-side*.3-(v>.96?(v-.96)*5:0),-.34+v*1.31,1-.25*side]
   }),wool,[],.04);return c.mesh()}
  // Somebody on their back, knees a little up.
  const lying=cover((u,v)=>.575+.17*exp2(u*2.1)*smooth(-.1,.12,v)*(1-.45*smooth(.3,.55,v))+.1*exp2((abs(u)-.25)*5)*smooth(.4,.6,v)*smooth(.86,.66,v)+.13*exp2((abs(u)-.2)*6)*exp2((v-.91)*16))
  const risen=cover((u,v)=>.565+.016*sin(u*9+v*20)+.012*sin(v*47)+(u>.1?.13*smooth(.1,.6,u)*smooth(.95,.2,v):0));risen.visible=false
  return {parts:[k.mesh(),lying,risen],lying,risen,alts:[{set:()=>{},shoes:true,text:'there is someone in it now, and they are breathing'}]}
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
  return {parts:[k.mesh(),...doors,worn],doors,ajar:.12,alts:[{set:on=>{worn.visible=on},wide:true,text:'there is a coat in there, and it is wet'}]}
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
 const plan=[
  {id:'shoes',type:'ring',name:'the ring of shoes',x:-14,z:14,rad:1.8,make:()=>ring(styles.slice(0,8),16,false),kinds:['outward','shift','middle']},
  {id:'gap',type:'ring',name:'the ring with a gap',x:45,z:27,rad:1.8,make:()=>ring([1,9,5,3,10,8].map(i=>styles[i]),6,true),kinds:['prints','prints','filled','outward','middle']},
  {id:'chairs',type:'row',name:'the school chairs',x:3,z:-54,ry:PI,rad:2,steep:.75,make:chair,kinds:['about','gone']},
  {id:'swing',name:'the swing',x:24,z:14,ry:.5,rad:1.5,pads:[[-1.28,.3],[1.28,.3]],shade:[1.6,1.1],make:swing,kinds:['moved','missing']},
  {id:'bicycle',name:'the bicycle',x:16,z:43,ry:.9,rad:.6,sink:.015,shade:[.62,.35],pads:[[0,.3]],make:bicycle,kinds:['swap','swap','shadow','copied']},
  {id:'vending',set:'machines',name:'the machine',x:28,z:-34,ry:-.7,rad:.7,shade:[.85,.75],pads:[[-.22,.42],[.22,.42]],make:vending,kinds:['swap','swap','moved','turned','copied']},
  {id:'tv',set:'machines',name:'the television',x:-34,z:-30,ry:1.1,rad:.5,lay:true,shade:[.62,.5],pads:[[0,.36]],make:television,kinds:['screen','screen','moved','turned','copied']},
  {id:'telephone',set:'machines',name:'the telephone',x:-20,z:-54,ry:.3,rad:.3,sink:.02,shade:[.35,.35],pads:[[0,.14]],make:telephone,kinds:['swap','swap','moved','turned']},
  {id:'frame',set:'rooms',name:'the doorframe',x:-34,z:16,ry:1.9,rad:.8,shade:[.85,.3],pads:[[-.48,.1],[.55,.13]],make:threshold,kinds:['swap','swap','moved','copied','missing']},
  {id:'wardrobe',set:'rooms',name:'the wardrobe',x:-47,z:-14,ry:-PI/2,rad:.75,sink:.09,shade:[.85,.6],pads:[[-.27,.32],[.27,.32]],make:wardrobe,kinds:['swap','swap','turned','scaled','moved']},
  {id:'table',set:'rooms',name:'the table laid for six',x:32,z:-10,ry:.4,rad:1.8,shade:[1.5,1.1],pads:[[-.68,.7],[0,.75],[.68,.7]],make:supper,kinds:['swap','swap','missing']},
  {id:'raincoats',set:'cloth',name:'the raincoats',x:-5,z:53,ry:2.9,rad:2.4,shade:[1.9,.35],pads:[[-2.05,.12],[2.05,.12]],make:washing,kinds:['swap','swap','turned']},
  {id:'bed',set:'rooms',name:'the made bed',x:-24,z:26,ry:2.2,rad:1.1,sink:.06,shade:[.75,1.2],pads:[[0,.5]],long:.62,make:bed,kinds:['swap','swap','turned','moved']},
  {id:'fridge',set:'machines',name:'the refrigerator',x:20,z:-47,ry:-.4,rad:.5,sink:.07,shade:[.55,.5],pads:[[0,.36]],make:refrigerator,kinds:['swap','turned','moved','scaled']},
  {id:'mirror',set:'rooms',name:'the mirror',x:-10,z:1,ry:2.4,rad:.45,sink:.1,shade:[.5,.28],pads:[[-.2,.14],[.2,.14]],make:mirror,kinds:['swap','swap','swap','missing']},
  {id:'face',type:'stuck',name:'the drawing on the rock',x:26,z:4,high:.82,make:()=>{
   const pic=flat(.36,.36,pixels(16,16,[...stare,...pupils(4,11),...grin]))
   return {pic,parts:[pic],alts:[{make:()=>pixels(16,16,[...stare,...pupils(3,10),...grin]),text:'it has looked away'},{make:()=>pixels(16,16,stare),text:'it has shut its mouth and gone blind'}]}
  },kinds:['swap']},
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
 // Pebbles, roots and low rocks: cells of half a metre that hold something.
 const stony=new Set(),cell=(x,z)=>floor(x*2)*1024+floor(z*2)
 for(const o of scene.children){
  const p=o.isMesh&&!o.isInstancedMesh&&o.material?.isMeshPhongMaterial&&!o.geometry.index&&o.geometry.attributes.position
  if(!p||p.count<20000||o.position.lengthSq())continue
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),up=p.getY(i)-ground(x,z);if(up>.13&&up<1.5)stony.add(cell(x,z))}
 }
 const own=new Set() // our own entries in ctx.blockers
 function clear(x,z,rad,self,gap=3,steep=self?.steep??.34){
  const d=max(.5,rad)
  if(max(abs(ground(x+d,z)-ground(x-d,z)),abs(ground(x,z+d)-ground(x,z-d)),abs(ground(x+d,z)+ground(x-d,z)-2*ground(x,z)))>2*d*steep)return false
  if(ground(x,z)<.42||nearPath(x,z)<4+rad||hypot(x,z-32)<5+rad)return false
  for(const r of ctx.relays)if(hypot(x-r.x,z-r.z)<4+rad)return false
  const near=min(rad,1.9)+.1
  for(let a=x-near;a<=x+near;a+=.4)for(let b=z-near;b<=z+near;b+=.4)if(stony.has(cell(a,b)))return false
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
  o.position.set(x-it.x,ground(x,z)+.018,z-it.z);tilt(o,x,z,ry);o.userData.a=a;o.userData.ry=ry
 }
 function arrange(it,mode=''){
  it.mode=mode
  const n=it.count,step=2*PI/(n+(it.gap?1:0))
  it.spare.visible=mode==='filled'||mode==='middle'
  for(let k=n;k<it.pairs.length;k++)it.pairs[k].visible=false
  for(let k=0;k<=n;k++){
   const spare=k===n,o=spare?it.spare:it.pairs[k]
   if(!spare)o.visible=true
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
 const prop=new T.Object3D()
 function line_up(it,mode=''){ // shoulder to shoulder along the ridge, looking out
  const n=it.count,row=it.row
  it.group.position.set(it.x,0,it.z);it.odd=mode?floor(Math.random()*n):-1
  for(let i=0;i<14;i++){
   const u=(i%2?1:-1)*ceil(i/2)*.64,x=it.x+cos(it.ry)*u,z=it.z-sin(it.ry)*u+.05*sin(i*7),b=it.solids[i],off=i>=n||mode==='gone'&&i===it.odd
   prop.position.set(x-it.x,ground(x,z)-.02,z-it.z);tilt(prop,x,z,it.ry+.06*sin(i*5)+(mode==='about'&&i===it.odd?PI:0));prop.scale.setScalar(off?0:1);prop.updateMatrix();row.setMatrixAt(i,prop.matrix)
   b[0]=x;b[1]=z;b[2]=off?-1:.23
  }
  row.count=n;row.instanceMatrix.needsUpdate=true;row.computeBoundingSphere()
 }
 function pose(it,x=it.home.x,z=it.home.z,ry=it.home.ry,k=1,firm=true){
  it.x=x;it.z=z;it.ry=ry;it.k=k
  if(it.type==='stuck')return
  if(it.type==='ring'){it.group.position.set(x,0,z);arrange(it);return}
  if(it.type==='row'){line_up(it);return}
  settle(it.group,it,x,z,ry,k)
  if(it.shade)contact(it.slot,x,z,ry,it.shade[0]*k,it.shade[1]*k)
  it.pads.forEach(([o,r,v=0],i)=>{
   const b=it.solids[i]
   b[0]=x+(cos(ry)*o+sin(ry)*v)*k;b[1]=z+(cos(ry)*v-sin(ry)*o)*k;b[2]=firm?r*k:-1 // -1 never blocks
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
  if(p.long)it.pads=[[0,p.pads[0][1]],[0,p.pads[0][1],p.long],[0,p.pads[0][1],-p.long]]
  it.solids=(it.type==='row'?Array(14).fill(0):it.pads).map(()=>[0,0,-1])
  if(it.type==='row')it.count=4
  for(const b of it.solids){blockers.push(b);own.add(b)}
  if(it.pic)it.normal=it.pic.material.map
  it.slot=items.length;pose(it);items.push(it)
  // The ground keeps the stain of whatever stands here, even in a take when it does not. (Not the bicycle: it travels.)
  if(p.id!=='bicycle'&&p.type!=='stuck')ctx.contact?.(it.x,it.z,(p.type==='ring'?1.9:it.rad+.55),p.type==='ring'?.3:.48)
  if(p.type==='ring')trodden(it.x,it.z,2.15,it.pairs.map(o=>[o.position.x,o.position.z]))
 }
 const byId=id=>items.find(i=>i.id===id)
 const tv=byId('tv'),machine=byId('vending'),swinging=byId('swing'),line=byId('raincoats'),phone=byId('telephone'),bike=byId('bicycle'),pane=byId('mirror'),robe=byId('wardrobe')
 const rings=items.filter(i=>i.type==='ring'),shoes=byId('shoes'),chairs=byId('chairs'),fridge=byId('fridge'),cot=byId('bed'),table=byId('table'),doorway=byId('frame')
 if(bike){bike.start={...bike.home};bike.home.ry=bearing(bike.home);bike.goal=goal();pose(bike)}
 // Wide open, the wardrobe hides whoever stands before it.
 const nookOf=robe&&ctx.shared?.hides?{x:robe.x,z:robe.z,r:0}:null
 if(nookOf)ctx.shared.hides.push(nookOf)
 // Nothing grows where these stand. (The island plants after this module starts, so: first frame.)
 let mown=false
 const mow=()=>scene.traverse(o=>{
  if(!o.isInstancedMesh||!(o.material.alphaTest>0))return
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
 let active=[],counted=[],last=[],take=1,begun=0,tvReads=false,spinning=false,offHook=false,wide=false,gape=false,chorus=null
 const words={moved:'not where it was',turned:'facing the landing now',copied:'there are two',scaled:'the wrong size',missing:'gone',screen:'it knows which way you are looking',
  shadow:'gone, but not its shadow',outward:'one pair has turned to face you',shift:'everyone has moved one place round',
  middle:'somebody is standing in the middle',filled:'nobody is missing now',prints:'someone has come out of the sea to join it',
  about:'one of them has turned round',gone:'somebody has taken a place away'}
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
  else if(it.type==='row')line_up(it,kind)
  else{
   const o=a.alt
   if(o.make){const m=it.pic.material;m.map=o.map??=o.make();if(m.emissiveMap)m.emissiveMap=o.map}
   o.set?.(true)
   if(o.spin)spinning=true
   if(o.hook)offHook=true
   if(o.wide)wide=true
   if(o.gape)gape=true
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
 // What a death adds: a pair of shoes, a chair, and the bicycle comes on.
 function grow(){
  counted=[]
  if(shoes){const n=shoes.count;shoes.count=min(shoes.pairs.length,shoes.own+take-1);if(shoes.count>n)counted.push({it:shoes,text:'Anomaly / the ring of shoes, one more pair than before. They are mine',dwell:0,found:false})}
  if(chairs){const n=chairs.count;chairs.count=min(14,3+take);if(chairs.count>n)counted.push({it:chairs,text:'Anomaly / the school chairs, one more than before',dwell:0,found:false})}
  if(bike){
   const a=bike.start,k=min(.74,.13*(take-1)),x=a.x+(ctx.tower.x-a.x)*k,z=a.z+(ctx.tower.z-a.z)*k
   for(let i=0;i<120;i++){const t=i*2.4,r=i*.055,u=x+cos(t)*r,v=z+sin(t)*r;if(clear(u,v,bike.rad,bike,.6)){bike.home.x=u;bike.home.z=v;break}}
   bike.home.ry=bearing(bike.home);bike.goal=goal()
  }
 }
 // The front wheel points at whatever still has to be done.
 function goal(){let best=ctx.door,far=1e9;for(const r of ctx.relays)if(!r.on){const d=hypot(r.x-bike.home.x,r.z-bike.home.z);if(d<far){far=d;best=r}}return best}
 function bearing(p){const g=goal();return atan2(-(g.z-p.z),g.x-p.x)}
 function newTake(){
  endEvent()
  for(const a of active)if(a.copy)scene.remove(a.copy)
  for(let i=items.length;i<slots;i++)contact(i,0,0,0,0,0)
  grow()
  for(const it of items)restore(it)
  prints.visible=false;tvReads=spinning=offHook=wide=gape=false;chorus=null;active=[];wait=between(35,70)
  if(robe)robe.ajar=.12
  hangUp()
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
  const kind=pick(['machines','rooms']),set=items.filter(i=>i.set===kind&&!i.busy&&i.id!=='mirror')
  if(set.length<2)return
  const hut=ctx.shared?.hides?.[0],toSea=!hut||Math.random()<.5
  for(const i of set){pose(i,i.home.x,i.home.z,toSea?atan2(i.home.x,i.home.z):atan2(hut.x-i.home.x,hut.z-i.home.z));i.busy=true}
  chorus={set,dwell:0,found:false,text:'Anomaly / '+{machines:'every machine',rooms:'all the furniture'}[kind]+' has turned to face '+(toSea?'the sea':'the shelter')}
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
  for(const c of counted)if(!c.found&&!s.top){c.dwell=gazing(c.it)?c.dwell+s.dt:0;if(c.dwell>.8){c.found=true;noticed(c.text,s)}}
  if(chorus&&!chorus.found&&!s.top){
   let here=false
   for(const i of chorus.set)if(gazing(i))here=true
   chorus.dwell=here?chorus.dwell+s.dt:0
   if(chorus.dwell>.6){chorus.found=true;noticed(chorus.text,s)}
  }
 }

 // ---------- ambient events, one at a time, far apart ----------
 let event=null,wait=60
 // Only ever seen in the mirror.
 const stranger=new T.Group()
 { // your torch points away from it, so it has a little light of its own
  const pale=paint.clone();pale.onBeforeCompile=paint.onBeforeCompile;pale.emissive.set(0x2c2410)
  const c=new T.Mesh(coat,pale),b=new T.Mesh(boots,pale);c.position.y=1.55;stranger.add(c,b)
 }
 stranger.visible=false;scene.add(stranger)
 function endEvent(){event=null;wait=between(50,120)}
 const goHome=i=>{if(!i.seen&&!visible(i.home.x,i.home.z,i.rad)&&reach(i.home.x,i.home.z)>i.rad+2){pose(i);reshade();return true}}
 // Everything of one kind turns towards you, each while you are not looking at it.
 function ambient(s){
  if(!event){
   if((wait-=s.dt)>0)return
   const kind=pick(['machines','rooms']),set=items.filter(i=>i.set===kind&&!i.busy&&i.id!=='mirror')
   if(set.length>1)event={kind,set,done:new Set(),age:0,until:between(30,50)};else wait=8
   return
  }
  event.age+=s.dt
  if(event.age>event.until){ // it all slips back the same way: behind you
   for(let i=event.set.length-1;i>=0;i--)if(goHome(event.set[i]))event.set.splice(i,1)
   if(!event.set.length)endEvent()
  }else for(const i of event.set)if(!event.done.has(i)&&!i.seen&&i.far>i.rad+2.5){
   pose(i,i.x,i.z,atan2(player.x-i.x,player.z-i.z));event.done.add(i);reshade()
  }
 }

 // How hunted the island is, 0..1, smoothed. Several things here give it away.
 let hunted=0
 function listen(s){
  const h=ctx.shared,now=max(h?.threat||0,h?.onStage?.()?.5:0)
  hunted+=(min(1,now)-hunted)*min(1,s.dt*(now>hunted?1.6:.5))
 }

 // ---------- the swing ----------
 const rock={phase:0,amp:0,want:0,until:0,next:30,stopping:false,gone:0,unseen:0}
 function stillSwing(s){rock.amp=0;rock.stopping=false;rock.next=s.elapsed+between(35,100);swinging.seat.rotation.x=0;swinging.girl.visible=false}
 function push(s,girl=false){
  rock.want=between(.3,.5);rock.until=s.elapsed+between(15,34);rock.stopping=false;rock.gone=0;rock.unseen=0;rock.amp=max(rock.amp,.02)
  if(!girl)return
  // Whichever way you came, she has her back to you.
  const side=(player.x-swinging.x)*sin(swinging.ry)+(player.z-swinging.z)*cos(swinging.ry)
  swinging.girl.rotation.y=side>0?PI:0;swinging.girl.userData.side=sign(side)||1
  swinging.girl.visible=true;rock.amp=rock.want;rock.until=s.elapsed+55
 }
 function swingSet(s){
  if(!swinging)return
  const it=swinging,sh=ctx.shared,g=it.girl
  if(rock.amp<=0){
   if(s.elapsed>rock.next&&it.group.visible)push(s,s.elapsed-begun>120&&Math.random()<.2&&it.far>12&&(!it.seen||it.far>24))
   if(sh)sh.masked=false
   return
  }
  const before=sin(rock.phase)
  rock.phase+=s.dt*1.95*(1+.75*hunted)
  rock.amp+=(rock.want-rock.amp)*min(1,s.dt*.45)
  const now=sin(rock.phase)
  it.seat.rotation.x=rock.amp*now
  if(g.visible){
   rock.unseen=it.seen?0:rock.unseen+s.dt
   const side=(player.x-it.x)*sin(it.ry)+(player.z-it.z)*cos(it.ry)
   if(it.far<9||rock.unseen>2||side*g.userData.side<.2){g.visible=false;rock.gone=s.elapsed;rock.until=s.elapsed+between(3.5,6)}
  }
  if(s.elapsed>rock.until)rock.stopping=true
  // Not a slowing down. It stops.
  if(rock.stopping&&before*now<=0){stillSwing(s);return}
  // Under the creak you cannot be heard.
  if(sh){sh.masked=it.far<15;if(sh.masked)sh.threat=max(0,(sh.threat||0)-s.dt*.4)}
 }

 // ---------- the raincoat line ----------
 // Read only: the Waver is the one figure in the scene that carries both steam and a cloud of
 // scraps. It is abroad while it is drawn; the scraps show only while it bursts.
 let waver=null,sought=false,abroad=false,soaked=false
 const wet=paint.clone();wet.onBeforeCompile=paint.onBeforeCompile;wet.color.set(0x7c8079);wet.specular.set(0x9fb0b2)
 function coats(s){
  if(!line)return
  if(!sought){
   sought=true
   for(const o of scene.children)if(o.isGroup&&o.children.some(m=>m.isPoints)){const scraps=o.children.find(m=>m.isInstancedMesh);if(scraps)waver={root:o,scraps}}
   if(!waver)console.warn('anomalies: no Waver found, so its coat stays on the line')
  }
  if(waver){
   if(waver.root.visible&&waver.scraps.visible)soaked=true
   abroad=waver.root.visible&&!waver.scraps.visible
  }
  const c=line.coats[4]
  if(!line.seen){
   if(c.visible===abroad){c.visible=!abroad;reshade()}
   if(abroad)soaked=false
   c.material=soaked?wet:paint
  }
  line.drops.visible=soaked&&c.visible
  if(line.drops.visible){const t=s.elapsed*.9%1,bottom=ground(line.x+cos(line.ry)*line.dripX,line.z-sin(line.ry)*line.dripX)-line.group.position.y;line.drops.position.set(line.dripX+.09*sin(floor(s.elapsed*.9)*2.4),line.hem+(bottom-line.hem)*t*t,.1)}
  if(line.far<45)for(let i=0;i<5;i++){
   const r=line.coats[i].rotation
   r.x=.05*sin(s.elapsed*1.1+i*.7);r.y=.09*sin(s.elapsed*.6+i*1.9)
  }
 }

 // ---------- the telephone ----------
 // It rings once you have been near it and left, and now and then to be found.
 // Answer it, by standing there, and your own footsteps come out of it, late. There is one too many.
 let ringing=0,known=false,quiet=40,answered=0,heardAt=0,walked=0,lastX=0,lastZ=0,stepHead=0,stepTail=0,still=0,owed=false
 const steps=new Float64Array(32),delay=2.6
 function hangUp(){ringing=0;known=false;quiet=-1;answered=0;stepHead=stepTail=0;owed=false}
 function exchange(s){
  if(!phone)return
  if(quiet<0)quiet=s.elapsed+between(20,45)
  const moved=hypot(player.x-lastX,player.z-lastZ);lastX=player.x;lastZ=player.z
  if(answered){
   if(moved<2)walked+=moved
   still=moved>.004?0:still+s.dt
   if(walked>.78){walked=0;steps[stepHead++%32]=s.elapsed+delay;owed=true}
   if(still>1.5&&owed&&stepTail===stepHead){owed=false;steps[stepHead++%32]=s.elapsed+1.3}
   while(stepTail<stepHead&&steps[stepTail%32]<=s.elapsed){if(stepHead-stepTail<32)tread(s);stepTail++}
   if(s.elapsed-answered>45||phone.far>34)answered=0
  }
  const here=phone.group.visible&&!offHook
  if(ringing){
   if(phone.far<2.6&&here){answered=s.elapsed;walked=still=0;stepHead=stepTail=0;owed=false}
   if(!here||phone.far<2.6||s.elapsed-ringing>26){ringing=0;known=false;quiet=s.elapsed+(phone.far<2.6?between(60,90):between(70,130))}
   return
  }
  if(phone.far<7&&!answered)known=true
  if(!here||answered||s.top)return
  if(known?phone.far>11&&!phone.seen:s.elapsed>quiet&&phone.far>14&&phone.far<48)ringing=s.elapsed
 }

 // ---------- the television ----------
 const compass=['N','NE','E','SE','S','SW','W','NW']
 let shown=0
 function broadcast(s){
  if(!tv||tv.far>30||!tv.seen||s.elapsed-shown<.12)return
  shown=s.elapsed
  // Fine grain at constant average brightness, so it shimmers but never flashes.
  const d=snow.data,low=tvReads?14:46,span=tvReads?34:80
  for(let i=0;i<d.length;i+=4)d[i]=d[i+1]=d[i+2]=low+Math.random()*span
  sg.putImageData(snow,0,0)
  if(tvReads){
   const deg=((round(-s.yaw*180/PI)%360)+360)%360
   sg.fillStyle='#d6e6d2';sg.textAlign='center'
   sg.font='9px monospace';sg.fillText('LOOKING',32,16)
   sg.font='bold 14px monospace';sg.fillText(compass[round(deg/45)%8]+' '+String(deg).padStart(3,'0'),32,33)
  }else{ // a scratch on the tube for each change nobody has noticed
   let n=0;for(const a of active)if(a.on&&!a.found)n++
   sg.fillStyle='#d9e2da';for(let i=0;i<n;i++)sg.fillRect(12+i*8,15+i%2,2,18)
  }
  glass.needsUpdate=true
 }

 // ---------- standing in the ring ----------
 // From the middle, and from nowhere else, a thread of light stands on every changed thing.
 const threads=new T.InstancedMesh((()=>{
  const g=new T.CylinderGeometry(.05,.16,46,7,6,true).translate(0,22.6,0),p=g.attributes.position,c=[]
  for(let i=0;i<p.count;i++){const v=(1-p.getY(i)/46)**1.6;c.push(v,v,v)}
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));return g
 })(),new T.MeshBasicMaterial({color:0xbfd8cf,vertexColors:true,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,fog:false}),12)
 threads.frustumCulled=false;threads.visible=false;scene.add(threads)
 function hang(){
  let n=0
  const at=(x,z)=>{if(n>=12)return;prop.position.set(x,ground(x,z),z);prop.quaternion.identity();prop.scale.setScalar(1);prop.updateMatrix();threads.setMatrixAt(n++,prop.matrix)}
  for(const a of active)if(a.on&&!a.found){at(a.it.x,a.it.z);if(a.copy)at(a.cx,a.cz)}
  if(chorus&&!chorus.found)for(const i of chorus.set)at(i.x,i.z)
  threads.count=n;threads.instanceMatrix.needsUpdate=true
 }
 function vigil(s){
  if(!shoes)return
  const inside=hypot(player.x-shoes.x,player.z-shoes.z)<.85&&!s.top
  if(inside&&s.speed<1){if(shoes.stood<5&&(shoes.stood+=s.dt)>=5)hang()}
  else if(!inside)shoes.stood=0
  const open=inside&&shoes.stood>=5?1:0,flip=shoes.flip+max(-s.dt*.8,min(s.dt*.45,open-shoes.flip)),m=threads.material
  if(flip!==shoes.flip){ // every pair turns its back on you
   shoes.flip=flip
   const turn=smooth(0,1,flip)*PI
   for(let k=0;k<=shoes.count;k++){
    const o=k<shoes.count?shoes.pairs[k]:shoes.spare
    if(!o.visible||k===shoes.count||shoes.mode==='outward'&&k===shoes.odd)continue
    tilt(o,shoes.x+o.position.x,shoes.z+o.position.z,o.userData.ry+(k%2?turn:-turn))
   }
  }
  m.opacity+=(open*.34-m.opacity)*min(1,s.dt*(open?.9:3));threads.visible=m.opacity>.004
 }

 // ---------- the photographer ----------
 // Once in a while something takes your picture. That is all that is known about it.
 const lens='#0a0d10'
 function eyepiece(k,z){ // a small old camera lens looking along +z
  k.put(rod(.06,.05,.066,18),'#7a683c',[0,0,z,PI/2],1,.2);k.put(new T.TorusGeometry(.05,.009,8,20),'#a08a52',[0,0,z+.027],1);k.put(new T.SphereGeometry(.05,16,8,0,2*PI,0,PI*.5).scale(1,.45,1),lens,[0,0,z+.012,PI/2],1)
 }
 const models=(()=>{
  const list={}
  { // a knot in a trunk
   const shut=kit(0),open=kit(0)
   for(const k of [shut,open]){for(const [a,b] of [[.1,.026],[.072,.016]])k.put(new T.TorusGeometry(a,b,7,14).scale(.86,1.15,1),'#4a4037',[0,0,.02],.05);k.put(new T.CircleGeometry(.075,14),'#060505',[0,0,.018],0)}
   eyepiece(open,.03);list.tree={open:open.mesh(),shut:shut.mesh(),h:0}
  }
  { // sitting against a rock in everything they own
   const cloth='#3d3a33',other='#4a3f34',heap=kit(.3),k=kit(.3)
   const blanket=(q,tall)=>q.put(loft(9,22,(i,j)=>{const v=i/8,t=j/22*2*PI,w=(1-v**2.2)*(1+.09*sin(t*5+v*4)+.05*sin(t*9));return [sin(t)*(.46*w+.05),tall*v-.05,cos(t)*(.44*w+.04)-.04,.75+.25*sin(t*5+v*4+1)]},true),cloth,[],.05)
   blanket(heap,.42);heap.put(pipe([[-.3,.16,.1],[-.05,.38,.16],[.24,.2,.22],[.38,.05,.3]],.085,14,8),other,[],.05);heap.put(new T.SphereGeometry(.13,12,8).scale(1.2,.5,1),'#2b2a28',[.05,.42,.02,.3],.05)
   blanket(k,.86)
   for(const s of [-1,1]){
    k.put(pipe([[s*.13,.2,.1],[s*.2,.47,.36],[s*.17,.1,.55]],.088,12,8),other,[],.05);k.put(new T.SphereGeometry(.075,10,8).scale(.8,.7,1.5),'#1c1a18',[s*.17,.045,.6],.2)
    k.put(pipe([[s*.22,.74,.02],[s*.33,.56,.2],[s*.12,.87,.3]],.055,12,8),cloth,[],.05);k.put(new T.SphereGeometry(.042,9,7),'#6d5c4e',[s*.095,.9,.31],.1)
   }
   k.put(new T.SphereGeometry(.115,14,12).scale(.9,1.12,1),'#6d5c4e',[0,.95,.08],.1);k.put(loft(6,16,(i,j)=>{const v=i/5,t=j/16*2*PI,w=1-.55*v*v;return [sin(t)*.13*w,.98+v*.15,.07+cos(t)*.135*w,.8+.2*sin(t*8)]},true),'#2b2d2f',[],.05)
   k.put(new T.SphereGeometry(.1,12,9).scale(.85,1,.7),'#4b463f',[0,.86,.12],.05)
   k.put(box(.17,.11,.07,.012),'#151515',[0,.93,.29],.6);k.put(box(.15,.022,.072,.005),'#8b8d88',[0,.99,.29],1);k.at(0,.925,.3);eyepiece(k,.045);k.at()
   k.put(rod(.055,.02,.035,14),'#a9aaa4',[.14,1.02,.29,PI/2],1)
   list.man={open:k.mesh(),shut:heap.mesh(),h:.95}
  }
  { // a flower, taller than you
   const bloom=k=>{k.put(pipe([[0,-.1,0],[.05,.5,.03],[-.03,1.1,-.02],[0,1.52,.05]],.013,18,6),'#3d4a35',[],.3);for(const [y,s] of [[.35,1],[.62,-1],[.9,1]])k.put(loft(7,5,(i,j)=>{const v=i/6,u=j/2-1;return [s*(.02+v*.34),y+.16*sin(v*2.4)-.02*u*u,-s*u*.045*sin(PI*min(1,v*1.02))]}),'#43523a',[],.3)}
   const petal=(k,a,openness)=>{const c=cos(a),n=sin(a);for(const d of [0,1])k.put(loft(8,5,(i,j)=>{const v=i/7,u=((d?j:4-j)/2-1)*.048*sin(PI*(.12+.86*v)),out=openness?.04+.2*v:.035+.03*sin(PI*v),fwd=openness?.03*sin(PI*v)-.05*v*v:.22*v;return [c*out-n*u,1.54+n*out+c*u,.07+fwd+(d?.003:0),.7+.3*v]}),'#c9c1ae',[],.2)}
   const open=kit(.4),shut=kit(.4);bloom(open);bloom(shut)
   for(let i=0;i<11;i++){petal(open,i*2*PI/11,1);petal(shut,i*2*PI/11,0)}
   open.at(0,1.54,.05);eyepiece(open,.02);list.flower={open:open.mesh(),shut:shut.mesh(),h:1.54}
  }
  for(const m of Object.values(list)){m.group=new T.Group();m.group.add(m.open,m.shut);m.group.visible=m.open.castShadow=m.shut.castShadow=false;scene.add(m.group)}
  return list
 })()
 const [glowC,gg]=board(64,64),soft=gg.createRadialGradient(32,32,0,32,32,32)
 for(let i=0;i<=12;i++){const v=i/12;soft.addColorStop(v,'rgba(248,251,255,'+((1-v)**2*Math.exp(-4.5*v)).toFixed(4)+')')};gg.fillStyle=soft;gg.fillRect(0,0,64,64)
 const bloom=new T.Sprite(new T.SpriteMaterial({map:printed(glowC),transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,fog:false}));bloom.visible=false;scene.add(bloom)
 const trunks=blockers.filter(b=>b[2]===.32&&!own.has(b)),boulders=blockers.filter(b=>b[2]>.5&&b[2]<1.6&&!own.has(b))
 const shot={calm:0,next:0,taken:false,kind:null,at:0,looked:false,frames:0,shownFrames:0}
 function unobstructed(x,z){
  const dx=x-player.x,dz=z-player.z,l=dx*dx+dz*dz,eye=player.y+1.6,end=ground(x,z)+1.1
  for(const b of blockers){const t=((b[0]-player.x)*dx+(b[1]-player.z)*dz)/l;if(t>0&&t<.93&&hypot(player.x+dx*t-b[0],player.z+dz*t-b[1])<b[2]+.1)return false}
  for(let t=.1;t<.95;t+=.07)if(ground(player.x+dx*t,player.z+dz*t)>eye+(end-eye)*t-.15)return false
  return true
 }
 function edgeOfView(x,z){const d=reach(x,z),a=angle(x,z);return d>12&&d<25&&a>half*.66&&a<half*.94}
 function findPost(kind){ // {x,y,z} for the thing itself, or null
  if(kind==='tree'){
   for(let i=0,n=trunks.length,o=floor(Math.random()*n);i<n;i++){
    const [x,z]=trunks[(i+o)%n]
    if(!edgeOfView(x,z)||!unobstructed(x,z))continue
    const y=ground(x,z)+1.25,from=V(player.x,player.y+1.6,player.z),aim=V(x,y,z).sub(from),d=aim.length()
    ray.set(from,aim.normalize());ray.far=d+1
    const hit=ray.intersectObjects(land,false)[0]
    if(hit&&hit.distance>d-1.1)return hit.point.addScaledVector(aim,-.02)
    return null // one careful look is enough for this try
   }
   return null
  }
  for(let i=0;i<40;i++){
   let x,z
   if(kind==='man'){
    if(!boulders.length)return null
    const b=boulders[floor(Math.random()*boulders.length)],d=reach(b[0],b[1])||1
    x=b[0]+(player.x-b[0])/d*(b[2]+.42);z=b[1]+(player.z-b[1])/d*(b[2]+.42)
   }else{
    const t=atan2(fx,fz)+(Math.random()<.5?-1:1)*half*between(.68,.92),d=between(12,20)
    x=player.x+sin(t)*d;z=player.z+cos(t)*d
   }
   if(edgeOfView(x,z)&&ground(x,z)>.45&&!(kind==='flower'&&stony.has(cell(x,z)))&&!items.some(o=>hypot(o.x-x,o.z-z)<o.rad+1)&&unobstructed(x,z))return V(x,ground(x,z)-.03,z)
  }
  return null
 }
 function expose(s,kind){
  const p=findPost(kind);if(!p)return false
  const m=models[kind],g=m.group
  g.position.copy(p);g.rotation.y=atan2(player.x-p.x,player.z-p.z);g.visible=m.open.visible=true;m.shut.visible=false
  bloom.position.set(p.x+sin(g.rotation.y)*.45,p.y+m.h,p.z+cos(g.rotation.y)*.45);bloom.scale.setScalar(6);bloom.visible=true;bloom.material.opacity=.85
  shot.kind=kind;shot.at=s.elapsed;shot.taken=true;shot.looked=false;shot.frames++
  shutter(s,p);return true
 }
 function photographer(s){
  if(shot.kind){
   const m=models[shot.kind],g=m.group,t=s.elapsed-shot.at
   if(bloom.visible){const k=1-t/.4;if(k<=0)bloom.visible=false;else bloom.material.opacity=.85*k*k} // once, and it only fades
   // By the time you have turned your head there is nothing to see.
   if(!shot.looked&&t>.25&&(t>1.1||angle(g.position.x,g.position.z)<half*.6)){
    shot.looked=true;m.open.visible=false;m.shut.visible=shot.kind!=='man'||Math.random()<.5
   }
  }
  develop()
  if(ctx.burnMode||shot.taken||s.top||s.elapsed-begun<180)return
  shot.calm=(ctx.shared?.threat||0)<.15&&s.speed<2?shot.calm+s.dt:0
  if(shot.calm<4||s.elapsed<shot.next)return
  shot.next=s.elapsed+6
  if(Math.random()<.22)expose(s,pick(['tree','man','flower']))
 }
 function packUp(){for(const m of Object.values(models))m.group.visible=false;bloom.visible=false;shot.kind=null;shot.taken=Math.random()<.35;shot.calm=0;shot.next=0} // some takes, nobody comes
 // The prints. Your back, from where there was nothing, nearer each time.
 function print(i){
  const [c,g]=board(140,166),W=116,H=112,t=i/5
  g.fillStyle='#cdc7b4';g.fillRect(0,0,140,166);for(let k=0;k<90;k++){g.fillStyle='rgba(90,70,40,'+Math.random()*.09+')';g.beginPath();g.arc(Math.random()*140,Math.random()*166,1+Math.random()*7,0,7);g.fill()}
  g.save();g.beginPath();g.rect(12,12,W,H);g.clip();g.translate(12,12)
  const sky=g.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#1b2329');sky.addColorStop(.56,'#59666a');sky.addColorStop(.6,'#3b4442');sky.addColorStop(1,'#141715');g.fillStyle=sky;g.fillRect(0,0,W,H)
  g.fillStyle='rgba(30,38,40,.55)';g.fillRect(80-i*2,18,7+i,48);g.fillRect(78-i*2,14,11+i,6) // the lighthouse, just
  for(let k=0;k<6;k++){const x=(k*37+i*13)%W;g.strokeStyle='rgba(20,26,28,.5)';g.lineWidth=1.5;g.beginPath();g.moveTo(x,68);g.lineTo(x+3,40+k*3);g.lineTo(x+10,32+k*3);g.moveTo(x+3,46+k*2);g.lineTo(x-6,36+k*3);g.stroke()}
  const h=17+t*t*84+t*12,x=W*.47,y=67+h*.36+t*12,u=h/100 // feet at y
  const beam=g.createRadialGradient(x+8*u,y-60*u,1,x+8*u,y-64*u,26+h*.55);beam.addColorStop(0,'rgba(240,240,214,.85)');beam.addColorStop(.35,'rgba(214,220,200,.32)');beam.addColorStop(1,'rgba(200,210,200,0)');g.fillStyle=beam;g.fillRect(0,0,W,H)
  g.fillStyle='#0b0d0e';g.strokeStyle='#0b0d0e';g.lineCap='round'
  g.beginPath();g.ellipse(x,y-90*u,7.5*u,9.5*u,0,0,7);g.fill();g.fillRect(x-3.4*u,y-84*u,6.8*u,8*u)
  g.beginPath();g.moveTo(x-16*u,y-74*u);g.quadraticCurveTo(x,y-82*u,x+16*u,y-74*u);g.lineTo(x+13*u,y-38*u);g.lineTo(x-13*u,y-38*u);g.fill()
  g.lineWidth=8*u;g.beginPath();g.moveTo(x-7*u,y-40*u);g.lineTo(x-8*u,y-2*u);g.moveTo(x+7*u,y-40*u);g.lineTo(x+9*u,y-3*u);g.stroke()
  g.lineWidth=6*u;g.beginPath();g.moveTo(x-15*u,y-71*u);g.lineTo(x-19*u,y-44*u);g.moveTo(x+15*u,y-71*u);g.lineTo(x+19*u,y-55*u);g.lineTo(x+12*u,y-58*u);g.stroke()
  g.strokeStyle='rgba(225,230,210,.35)';g.lineWidth=max(.6,1.4*u);g.beginPath();g.ellipse(x,y-90*u,7.8*u,9.8*u,0,-1.2,.9);g.stroke() // torchlight round the edge of your head
  for(let k=0;k<1500;k++){g.fillStyle=Math.random()<.5?'rgba(255,255,240,.06)':'rgba(0,0,0,.09)';g.fillRect(Math.random()*W,Math.random()*H,1.4,1.4)}
  const v=g.createRadialGradient(W/2,H/2,30,W/2,H/2,86);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(4,6,6,.8)');g.fillStyle=v;g.fillRect(0,0,W,H)
  g.restore();return printed(c)
 }
 const hut=(sites.PLACES??[]).find(p=>p.name==='shack'),prints_=[]
 for(let i=0;i<6;i++){
  const m=new T.Mesh(new T.PlaneGeometry(.15,.178).rotateX(-PI/2),new T.MeshLambertMaterial({color:0xd0d0d0,side:T.DoubleSide}))
  if(hut){ // the keeper's table: places.js stands it at (1.95,-1.02) in the shack's own frame, turned 1.1
   const a=[1.9,1.76,2.12,2.1,1.77,2.0][i],b=[-1.4,-.74,-.8,-1.2,-1.24,-1.02][i],c=cos(1.1),n=sin(1.1),tx=hut.x+1.95*c-1.02*n,tz=hut.z-1.95*n-1.02*c
   m.position.set(hut.x+a*c+b*n,ground(tx,tz)+.7795+i*.0012,hut.z-a*n+b*c);m.rotation.y=1.1-PI/2+[.2,-.35,.5,-.15,.8,.1][i]
  }else{
   const x=ctx.door.x+1.9+(i%3)*.2,z=ctx.door.z+1.4+floor(i/3)*.24
   m.position.set(x,ground(x,z)+.025,z);tilt(m,x,z,i*1.3)
  }
  m.visible=false;scene.add(m);prints_.push(m)
 }
 function develop(){ // it is simply there the next time you pass
  if(shot.shownFrames>=min(6,shot.frames))return
  const m=prints_[shot.shownFrames],x=m.position.x,z=m.position.z
  if(reach(x,z)<7||visible(x,z,.5)&&reach(x,z)<30)return
  m.material.map=print(shot.shownFrames++);m.material.needsUpdate=true;m.visible=true
 }

 // ---------- sound: a hum, a hiss, a bell, a creak, a small yes ----------
 let ac,hum,cold,hiss,bell,tone,creak,far_,noise
 function voice(){
  const gain=ac.createGain(),pan=ac.createStereoPanner()
  gain.gain.value=0;gain.connect(pan).connect(ac.destination)
  return {gain,pan}
 }
 function tones(list,out){for(const [f,v] of list){const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.value=v;o.connect(g).connect(out);o.start()}}
 function band(f,q,out,v=1){const b=ac.createBiquadFilter(),g=ac.createGain();b.type='bandpass';b.frequency.value=f;b.Q.value=q;g.gain.value=v;b.connect(g).connect(out);return b}
 function wake(){
  if(ac){if(ac.state==='suspended')ac.resume();return}
  ac=new AudioContext();hum=voice();cold=voice();hiss=voice();bell=voice();tone=voice();creak=voice();far_=voice()
  tones([[60,.6],[120.4,.3],[241,.08]],hum.gain)
  tones([[49.6,.6],[99,.34],[149.2,.12],[298,.04]],cold.gain)
  tones([[349,.4],[440.6,.4]],tone.gain)
  // Two small gongs and a clapper that beats them twenty times a second.
  const clapper=ac.createGain(),beat=ac.createOscillator(),deep=ac.createGain()
  clapper.gain.value=.55;beat.type='triangle';beat.frequency.value=19;deep.gain.value=.45
  beat.connect(deep).connect(clapper.gain);beat.start();clapper.connect(bell.gain)
  tones([[1046,.3],[1318,.26],[2790,.1],[3510,.06]],clapper)
  noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noise.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  const n=ac.createBufferSource();n.buffer=noise;n.loop=true;n.connect(band(3200,.5,hiss.gain));n.start()
  // Dry iron: a hook sticking and slipping, heard through three hollow places.
  const slip=ac.createOscillator();slip.type='sawtooth';slip.frequency.value=40;creak.slip=slip.frequency;creak.tune=[]
  for(const [f,q,v] of [[760,9,1.3],[1430,12,1],[2650,8,.5]]){const b=band(f,q,creak.gain,v);slip.connect(b);creak.tune.push([b.frequency,f])}
  slip.start()
 }
 addEventListener('pointerdown',wake);addEventListener('keydown',wake)
 const side=(x,z)=>{const d=reach(x,z);return d>.1?max(-1,min(1,.85*((x-player.x)*-fz+(z-player.z)*fx)/d)):0}
 const able=s=>ac&&ac.state==='running'&&!s.muted&&!(s.dead>0)
 function level(v,it,loud,s,range=22,fall=.09,ease=.09){
  const d=it?it.far:99,now=ac.currentTime,g=v.gain.gain
  const on=it&&it.group.visible&&!s.muted&&!(s.dead>0)
  g.cancelScheduledValues(now)
  g.setTargetAtTime(on&&d<range?loud/(1+d*d*fall):0,now,ease)
  g.setTargetAtTime(0,now+.3,.08) // update() stops while the menu is open; so does this
  if(it)v.pan.pan.setTargetAtTime(side(it.x,it.z),now,.06)
 }
 let mixed=0
 function mix(s){
  if(!ac||s.elapsed-mixed<.05)return
  mixed=s.elapsed
  level(hum,machine,.06*(1-.9*dimmed),s);level(cold,fridge,.045+.05*(fridge?.open||0),s,18,.12);level(hiss,tv,.035,s)
  const t=(s.elapsed-ringing)%3,struck=ringing&&(t<.42||t>.62&&t<1.04)
  level(bell,phone,struck?.075:0,s,60,.0045,struck?.012:.11)
  level(tone,phone,offHook?.02:answered?.004:0,s,9,.3)
  // Loudest as the seat passes underneath, silent at each end, and the pitch bends with it.
  const speed=rock.amp>0?abs(cos(rock.phase))*min(1,rock.amp/.32):0,rising=cos(rock.phase)>0,now=ac.currentTime
  const grip=speed>.12?speed**1.4*(rising?1:.62):0
  level(creak,swinging,.085*grip,s,34,.022,.025)
  creak.slip.setTargetAtTime((rising?31:23)+26*speed*(1+.5*hunted),now,.03)
  for(const [p,f] of creak.tune)p.setTargetAtTime(f*(.86+.2*speed+(rising?.06:0)),now,.04)
 }
 function hiss_(at,length,f,q,loud,pan){ // one short burst of filtered noise
  const n=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain(),p=ac.createStereoPanner()
  n.buffer=noise;b.type='bandpass';b.frequency.value=f;b.Q.value=q;p.pan.value=pan
  g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(loud,at+.003);g.gain.setTargetAtTime(0,at+.006,length/3)
  n.connect(b).connect(g).connect(p).connect(ac.destination);n.start(at,Math.random());n.stop(at+length*2+.05)
 }
 function tread(s){ // a boot in wet sand, out of a small speaker
  if(!able(s)||!phone.group.visible)return
  const loud=.55/(1+phone.far**2*.012),now=ac.currentTime,p=side(phone.x,phone.z)
  hiss_(now,.09,420,1.1,loud*.5,p);hiss_(now+.045,.14,1500,.8,loud*.16,p)
 }
 function shutter(s,at){
  if(!able(s))return
  const now=ac.currentTime,p=side(at.x,at.z),l=.5
  hiss_(now,.018,3400,2.4,l*.6,p);hiss_(now+.055,.03,2100,2,l*.5,p)
  for(let i=0;i<15;i++)hiss_(now+.17+i*.031,.014,1500+i*26,5,l*.17*(1-i/22),p) // winding on
  hiss_(now+.66,.03,1300,3,l*.28,p)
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

 // ---------- small rules ----------
 let dimmed=0,passed=false,lastSide=0,warmed=false,bedUp=false
 function resetRules(){
  passed=warmed=bedUp=false;lastSide=0
  if(cot){cot.lying.visible=true;cot.risen.visible=false}
  if(fridge){fridge.open=0}
  if(swinging){rock.next=begun+between(20,50);rock.amp=0;swinging.seat.rotation.x=0;swinging.girl.visible=false}
  if(shoes)shoes.stood=shoes.flip=0
  threads.visible=false;threads.material.opacity=0
  packUp()
 }
 function stir(s){
  // The wardrobe opens a little more whenever you are not looking.
  if(robe){
   if(!robe.seen)robe.ajar=min(1.35,robe.ajar+s.dt*.009)
   const a=wide?1.75:robe.ajar
   robe.doors[0].rotation.y=-a;robe.doors[1].rotation.y=wide?a:a*.55
   if(nookOf){nookOf.x=robe.x+sin(robe.ry)*.6;nookOf.z=robe.z+cos(robe.ry)*.6;nookOf.r=a>1&&robe.k===1?1.25:0}
  }
  if(bike){
   if(spinning)bike.front.rotation.z-=s.dt*2.2
   else if(!bike.seen&&!bike.busy&&bike.goal!==goal()){bike.goal=goal();bike.home.ry=bearing(bike.home);pose(bike);reshade()}
  }
  // Power leaves the machine while something is about.
  dimmed+=((hunted>.22?1:0)-dimmed)*min(1,s.dt*1.2)
  if(machine)machine.pic.material.emissiveIntensity=.34*(1-.95*dimmed)
  if(table)for(let i=0;i<2;i++){const o=table.flames[i];o.visible=!!ctx.relays[i]?.on;if(o.visible)o.scale.set(1,1+.12*sin(s.elapsed*7+i)+.08*sin(s.elapsed*11.3),1)}
  // The door closes behind whoever goes through.
  if(doorway&&doorway.group.visible&&!doorway.busy){
   const dx=player.x-doorway.x,dz=player.z-doorway.z,u=dx*cos(doorway.ry)-dz*sin(doorway.ry),v=dx*sin(doorway.ry)+dz*cos(doorway.ry)
   if(!passed&&abs(u)<.42&&abs(v)<.7&&lastSide*v<0)passed=true
   lastSide=v
   if(passed&&!doorway.door.visible&&!doorway.seen&&doorway.far>1.8){doorway.door.visible=true;const b=doorway.solids[0];b[0]=doorway.x;b[1]=doorway.z;b[2]=.5;reshade();knock(s,doorway)}
  }
  if(cot){
   const shape=active.find(a=>a.it===cot&&a.alt&&a.on)
   if(cot.lying.visible)cot.lying.scale.y=1+(shape?.02:.004)*sin(s.elapsed*1.5)
   if(!warmed&&cot.far<1.75){
    warmed=true;ctx.say('It is still warm.')
    if(ctx.shared)ctx.shared.safeUntil=max(ctx.shared.safeUntil||0,s.elapsed+10)
   }
   if(warmed&&!bedUp&&!cot.seen&&cot.far>2.5){bedUp=true;cot.lying.visible=false;cot.risen.visible=true;reshade()}
  }
  if(fridge){
   const front=(player.x-fridge.x)*sin(fridge.ry)+(player.z-fridge.z)*cos(fridge.ry)>.3
   fridge.open+=((gape||fridge.far<3.4&&front?1:0)-fridge.open)*min(1,s.dt*1.7)
   fridge.leaf.rotation.y=-1.95*fridge.open
   const u=fridge.pane.material.uniforms
   u.lamp.value=.5*fridge.open;u.live.value=fridge.open>.03?1-smooth(7,10,fridge.far):0;u.density.value=scene.fog?.density??0
  }
  if(pane){
   const u=pane.pane.material.uniforms
   u.live.value=1-smooth(9,13,pane.far);u.density.value=scene.fog?.density??0
  }
  for(const r of rings)if(r.mode==='outward'&&!r.seen&&!r.flip)follow(r)
 }
 function knock(s,it){if(able(s)){hiss_(ac.currentTime,.16,170,.8,.5/(1+it.far**2*.03),side(it.x,it.z));hiss_(ac.currentTime+.02,.03,1900,3,.12/(1+it.far**2*.03),side(it.x,it.z))}}
 reshade()

 return {update(s){
  mix(s)
  if(!mown){mown=true;mow();lastX=player.x;lastZ=player.z}
  if(s.dead>0)return
  fx=-sin(s.yaw);fz=-cos(s.yaw);half=atan(tan(cam.fov*PI/360)*cam.aspect)
  if(s.take!==take){take=s.take;newTake();begun=s.elapsed;resetRules()}
  for(const it of items){
   it.far=reach(it.x,it.z);it.seen=visible(it.x,it.z,it.rad*it.k)
  }
  listen(s)
  watchAnomalies(s)
  ambient(s)
  exchange(s)
  swingSet(s)
  coats(s)
  vigil(s)
  stir(s)
  photographer(s)
  broadcast(s)
 }}
}
