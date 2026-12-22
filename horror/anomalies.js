// Things that do not belong here, and the small ways they change between takes.
// Nothing in this file is dangerous. That is the point of it.
const {sin,cos,tan,atan,atan2,hypot,max,min,round,floor,PI}=Math
const pick=a=>a[floor(Math.random()*a.length)]
const between=(a,b)=>a+Math.random()*(b-a)

export function create(ctx){
 const {T,scene,cam,ground,player,blockers}=ctx
 // Placement is seeded so that the island is identical every run.
 let seed=1913
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)

 // ---------- making things ----------
 const paint=new T.MeshLambertMaterial({vertexColors:true})
 // Merge coloured boxes [colour,w,h,d,x,y,z,rx,ry,rz] into a single mesh.
 function solid(parts){
  const pos=[],nor=[],col=[],c=new T.Color(),m=new T.Matrix4(),e=new T.Euler()
  for(const [color,w,h,d,x,y,z,rx=0,ry=0,rz=0] of parts){
   const g=new T.BoxGeometry(w,h,d).toNonIndexed()
   g.applyMatrix4(m.makeRotationFromEuler(e.set(rx,ry,rz)).setPosition(x,y,z))
   c.set(color)
   for(const v of g.attributes.position.array)pos.push(v)
   for(const v of g.attributes.normal.array)nor.push(v)
   for(let i=0;i<g.attributes.position.count;i++)col.push(c.r,c.g,c.b)
   g.dispose()
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  return new T.Mesh(g,paint)
 }
 function board(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]}
 // Crude art: flat rectangles 'colour x y w h' on a tiny canvas, never filtered.
 function pixels(w,h,rects,under){
  const [c,g]=board(w,h)
  under?.(g)
  for(const r of rects){const [color,...q]=r.split(' ');g.fillStyle=color;g.fillRect(...q.map(Number))}
  return c
 }
 function crisp(c){
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace;t.magFilter=t.minFilter=T.NearestFilter;t.generateMipmaps=false
  return t
 }
 // Unlit on purpose: pixel art ignores the weather everything else stands in.
 function flat(w,h,map){
  const g=new T.PlaneGeometry(w,h).translate(0,h/2,0)
  return new T.Mesh(g,new T.MeshBasicMaterial({map,color:0xd8d8d8,alphaTest:.5,side:T.DoubleSide}))
 }

 // Stills load at runtime. Until they arrive, or if they never do (Chrome refuses
 // image textures on file://), the frame holds a crude pixel copy instead.
 const crude={
  shore:['#8d8a94 0 0 32 10','#d9b48c 0 8 14 2','#3f6f66 0 10 13 8','#a89a88 10 10 22 8','#ddd6c4 22 2 3 9','#28473f 22 1 3 1','#c9707c 28 3 3 4'],
  door:['#a59d8e 0 0 32 18','#8d8a94 0 0 8 18','#6d675c 15 2 9 16','#1f3a38 16 3 7 15','#0a0a0a 18 6 3 3','#c9707c 10 8 4 4','#c9707c 26 7 5 5'],
  lens:['#1c1a17 0 0 32 18','#d9b48c 1 1 4 11','#b9a468 12 6 9 8','#f2e2a4 15 8 3 3','#5a3d22 11 14 11 3','#0f1614 0 17 32 1'],
  visitor:['#16130f 0 0 32 18','#d9b48c 1 1 4 11','#cfc0c4 12 2 10 5','#5d1f33 8 7 18 2','#5d1f33 5 9 3 6','#5d1f33 12 9 2 6','#5d1f33 18 9 2 7','#5d1f33 25 9 3 6'],
  night:['#120008 0 0 32 18','#c8002c 12 5 8 7','#7a20c0 2 2 4 5','#7a20c0 26 10 4 5','#40000e 4 9 24 3']
 }
 const loader=new T.TextureLoader()
 function still(file,stand){
  const [c,g]=board(1024,576)
  g.imageSmoothingEnabled=false
  g.drawImage(pixels(32,18,crude[stand]),0,0,1024,576)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  loader.load('scenes/'+file+'.png',src=>{
   g.imageSmoothingEnabled=true;g.drawImage(src.image,0,0,1024,576);t.needsUpdate=true;src.dispose()
  },undefined,()=>{})
  return t
 }
 function gallery(file,w,{frame='#5d4524',lift=.5,roll=0}={}){
  const h=w*.5625,b=max(.07,w*.03),y=lift+h/2
  const parts=[
   [frame,w+2*b,b,.12,0,y+h/2+b/2,0],[frame,w+2*b,b,.12,0,y-h/2-b/2,0],
   [frame,b,h,.12,-w/2-b/2,y,0],[frame,b,h,.12,w/2+b/2,y,0],['#2a231b',w,h,.04,0,y,-.03]]
  for(const x of [-w*.38,w*.38])parts.push(['#33281c',b,lift+h*.7+.6,b,x,(lift+h*.7-.6)/2,-.11])
  const base=file.split('-')[0],map=still(file,base)
  const pic=new T.Mesh(new T.PlaneGeometry(w,h).translate(0,y,.01),
   new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0x5a5a5a}))
  const tilt=new T.Group();tilt.rotation.z=roll;tilt.add(solid(parts),pic)
  // The darker study is only fetched on the first take that needs it.
  return {parts:[tilt],pic,alts:[{make:()=>still(base==='shore'?'night':base+'-night','night'),text:'not the same picture'}]}
 }

 // ---------- pixel art ----------
 const disc=g=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++){
  const r=hypot(x-7.5,y-7.5)
  if(r<8){g.fillStyle=r<7?'#f4d21f':'#17130a';g.fillRect(x,y,1,1)}
 }}
 const ink='#17130a',eyes=[ink+' 4 4 2 3',ink+' 10 4 2 3']
 const face=rects=>crisp(pixels(16,16,rects,disc))
 const smile=[...eyes,ink+' 3 9 1 1',ink+' 12 9 1 1',ink+' 4 10 1 1',ink+' 11 10 1 1',ink+' 5 11 6 1']
 const limbs=['#26304a 3 6 6 9','#1a1d28 3 15 2 9','#1a1d28 7 15 2 9'],head=['#d9c3ac 4 1 4 5',ink+' 5 3 1 1',ink+' 7 3 1 1']
 const down=['#d9c3ac 1 7 2 12','#d9c3ac 9 7 2 12'],raised=['#d9c3ac 0 0 2 8','#d9c3ac 10 0 2 8']
 const figure=rects=>crisp(pixels(12,24,rects))
 const doorway=['#6b3a1e 0 0 16 30','#9a5a2c 2 2 12 28','#7a4422 4 4 8 9','#7a4422 4 16 8 11','#f0c838 11 14 2 2']
 const dog=['#8a5a34 3 1 3 4','#8a5a34 10 1 3 4','#b98550 4 3 8 7','#b98550 5 10 6 5','#8a5a34 5 14 2 2','#8a5a34 9 14 2 2',ink+' 5 5 1 2',ink+' 10 5 1 2',ink+' 7 7 2 1']
 function shelf(out){
  const r=['#e8f0e4 0 0 24 40','#c02a30 0 0 24 6','#f4f0e0 3 2 18 2',ink+' 4 34 16 4']
  for(let y=0;y<3;y++)for(let x=0;x<5;x++){
   const lone=x===3&&y===1
   r.push((out?lone?'#ff3030':'#0c1010':lone?'#d8c020':['#2c68b0','#b84428','#3c9050'][y])+' '+(2+x*4)+' '+(9+y*8)+' 3 5')
  }
  if(out)r[0]='#1b2220 0 0 24 40'
  return crisp(pixels(24,40,r))
 }

 // ---------- wrong objects ----------
 const steel='#6e7272',ply='#a57a45'
 function chair(){
  const p=[[ply,.44,.04,.42,0,.46,0],[ply,.44,.24,.03,0,.82,-.22,-.1]]
  for(const x of [-.19,.19])p.push([steel,.03,.92,.03,x,.46,-.2],[steel,.03,.46,.03,x,.23,.18],[steel,.03,.03,.4,x,.12,0])
  return {parts:[solid(p)]}
 }
 function vending(){
  const pic=flat(.86,1.5,shelf(false));pic.position.set(-.06,.3,.411);pic.material.color.set(0xffffff)
  return {pic,parts:[solid([['#8e2226',1.12,2,.8,0,1,0],['#202424',1.16,.1,.84,0,.05,0],['#202424',.12,.5,.03,.47,1.2,.405]]),pic],
   alts:[{make:()=>shelf(true),text:'one left'}]}
 }
 const frameOnly=()=>({parts:[solid([['#8d8774',.13,2.3,.16,-.62,1.05,0],['#8d8774',.13,2.3,.16,.62,1.05,0],['#8d8774',1.5,.14,.18,0,2.2,0],
  ['#77715f',1.1,.03,.2,0,.06,0]])]})
 function shoes(){
  const p=[],tones=['#241c18','#5b2f20','#ded6c6','#2b3550','#7c1f28','#3b3a36']
  for(let i=0;i<11;i++){
   const a=i*2*PI/11,tone=tones[floor(rand()*tones.length)],k=1.15+rand()*.4
   // Every pair is parked with its toes to the empty middle.
   for(const side of [-.09,.09]){
    const x=sin(a)*1.25+cos(a)*side,z=cos(a)*1.25-sin(a)*side
    p.push([tone,.1*k,.07*k,.27*k,x,.09,z,0,a],[tone,.095*k,.08*k,.12*k,x+sin(a)*.07*k,.09+.06*k,z+cos(a)*.07*k,0,a])
   }
  }
  return {parts:[solid(p)]}
 }
 function swing(){
  const red='#8d3a2c',p=[[red,2.7,.08,.08,0,2.3,0]]
  for(const x of [-1.3,1.3])for(const lean of [-.27,.27])p.push([red,.07,2.75,.07,x,1.05,-lean*4.63*.5+(lean>0?.01:-.01),lean])
  const seat=solid([[steel,.02,1.75,.02,-.24,-.875,0],[steel,.02,1.75,.02,.24,-.875,0],['#1c1c1c',.54,.04,.22,0,-1.76,0]])
  seat.position.y=2.27
  return {parts:[solid(p),seat],seat}
 }
 const [screen,sg]=board(64,48),snow=sg.createImageData(64,48)
 snow.data.fill(255)
 const glass=crisp(screen)
 function television(){
  const pic=new T.Mesh(new T.PlaneGeometry(.58,.43).translate(-.06,.36,.285),new T.MeshBasicMaterial({map:glass}))
  return {parts:[solid([['#33302c',.86,.62,.36,0,.33,.1],['#24221f',.62,.46,.3,0,.32,-.2],['#121212',.66,.5,.03,-.06,.35,.268],
   ['#8b8677',.06,.06,.03,.35,.5,.285],['#8b8677',.06,.06,.03,.35,.38,.285],[steel,.012,.6,.012,.16,.9,0,0,0,-.5],[steel,.012,.6,.012,-.16,.9,0,0,0,.5]]),pic]}
 }

 // ---------- the list ----------
 // x,z are anchors; the search below nudges each to clear ground. rad is visual
 // half-width, pads are solid circles [offset along local x, radius].
 const common=['moved','turned','copied','scaled','missing']
 const g2=w=>[[-w/3,w/6],[0,w/6],[w/3,w/6]]
 const plan=[
  {id:'shore',type:'gallery',name:'the buried billboard',x:-15,z:22,ry:2.3,rad:2.3,sink:.95,pads:g2(4.4),make:()=>gallery('shore',4.4,{frame:'#8c867a',lift:.2,roll:.17}),kinds:['swap','turned','missing']},
  {id:'visitor',type:'gallery',name:'the framed visitor',x:13,z:21,ry:-2.5,rad:1.4,pads:g2(2.4),make:()=>gallery('visitor',2.4),kinds:['swap','moved','turned','copied','missing']},
  {id:'door',type:'gallery',name:'the painted threshold',x:24,z:-12,ry:-1.9,rad:1.6,pads:g2(2.8),make:()=>gallery('door',2.8,{lift:.3}),kinds:['swap','moved','turned','missing']},
  {id:'lens',type:'gallery',name:'the enormous picture',x:-5,z:-38,ry:0,rad:5,pads:[[-4,.4],[-2,.4],[0,.4],[2,.4],[4,.4]],make:()=>gallery('lens',9.5,{frame:'#2e2a26',lift:1.6}),kinds:['swap','missing']},
  {id:'walker',type:'gallery',name:'the small picture',x:27,z:-26,ry:-2.6,rad:1.1,pads:[[0,.6]],make:()=>gallery('visitor-tape',1.7,{frame:'#b99a4a',lift:.75}),kinds:['swap','moved','turned','copied']},
  {id:'face',type:'pixel',name:'the smiling sign',x:9,z:26,ry:-2.4,rad:.6,pads:[[0,.3]],make:()=>{
   const pic=flat(1.1,1.1,face(smile));pic.position.set(0,1,.05)
   return {pic,parts:[solid([['#4d3a28',.08,1.9,.05,0,.7,0]]),pic],alts:[
    {make:()=>face([...eyes,ink+' 5 10 6 1']),text:'it has stopped smiling'},
    {make:()=>face([...eyes,ink+' 6 9 4 4','#7a1016 7 11 2 2']),text:'its mouth is open'},
    {make:()=>face(['#ffffff 3 3 4 4','#ffffff 9 3 4 4',ink+' 6 5 1 1',ink+' 9 5 1 1',...smile.slice(2)]),text:'it has different eyes'}]}
  },kinds:['swap','swap','turned','moved']},
  {id:'figure',type:'pixel',name:'the low figure',x:-19,z:-20,ry:0,rad:.5,facing:true,pads:[[0,.25]],make:()=>{
   const pic=flat(.95,1.9,figure([...head,...limbs,...down]))
   return {pic,parts:[pic],alts:[{make:()=>figure([...head,...limbs,...raised]),text:'its arms are up'},{make:()=>figure([...limbs,...down]),text:'some of it was not drawn'}]}
  },kinds:['swap','moved','copied','scaled','missing']},
  {id:'pdoor',type:'pixel',name:'the drawn door',x:30,z:-4,ry:1.1,rad:.6,pads:[[-.3,.2],[.3,.2]],make:()=>{
   const pic=flat(1.15,2.15,crisp(pixels(16,30,doorway)))
   return {pic,parts:[pic],alts:[{make:()=>crisp(pixels(16,30,[doorway[0],'#050505 2 2 12 28','#e8e8e8 5 9 1 1','#e8e8e8 9 9 1 1','#9a5a2c 12 2 2 28'])),text:'it is open'}]}
  },kinds:['swap','moved','turned','copied']},
  {id:'dog',type:'pixel',name:'the dog',x:-11,z:28,ry:0,rad:.5,facing:true,pads:[[0,.3]],make:()=>{
   const pic=flat(.9,.9,crisp(pixels(16,16,dog)))
   return {pic,parts:[pic],alts:[{make:()=>crisp(pixels(16,16,[...dog,'#ffffff 5 8 6 2',ink+' 6 8 1 2',ink+' 9 8 1 2'])),text:'it has teeth like yours'}]}
  },kinds:['swap','moved','copied','scaled','missing']},
  {id:'chair',type:'object',name:'the school chair',x:31,z:14,ry:PI/2,rad:.4,pads:[[0,.3]],make:chair,kinds:common},
  {id:'vending',type:'object',name:'the machine',x:13,z:-27,ry:-.9,rad:.7,pads:[[-.25,.45],[.25,.45]],make:vending,kinds:['swap','moved','turned','copied','scaled']},
  {id:'frame',type:'object',name:'the doorframe',x:-12,z:11,ry:2.3,rad:.8,pads:[[-.62,.1],[.62,.1]],make:frameOnly,kinds:common},
  {id:'shoes',type:'floor',name:'the ring of shoes',x:-15,z:-12,ry:0,rad:1.5,lay:true,pads:[],make:shoes,kinds:['moved','copied','scaled','missing']},
  {id:'swing',type:'object',name:'the swing',x:18,z:12,ry:.5,rad:1.5,pads:[[-1.3,.3],[1.3,.3]],make:swing,kinds:['moved','turned','copied','scaled','missing']},
  {id:'tv',type:'object',name:'the television',x:-7,z:17,ry:1.9,rad:.5,lay:true,pads:[[0,.4]],make:television,kinds:['screen','screen','moved','turned','copied']}
 ]
 // Clearances: spawn, relays, tower door, and the walked line between them.
 function nearPath(x,z){ // distance to the segment (0,32) - (6,-12)
  const t=max(0,min(1,(x*6-(z-32)*44)/1972))
  return hypot(x-6*t,z-32+44*t)
 }
 const own=new Set() // our own entries in ctx.blockers
 function clear(x,z,rad,self,gap=3){
  if(ground(x,z)<.3||nearPath(x,z)<4+rad||hypot(x,z-32)<5+rad||hypot(x+26,z+8)<4+rad)return false
  for(const r of ctx.relays)if(hypot(x-r.x,z-r.z)<4+rad)return false
  const body=min(rad,1.6)
  for(const b of blockers)if(!own.has(b)&&hypot(x-b[0],z-b[1])<b[2]+body+.15)return false
  for(const o of items)if(o!==self&&hypot(x-o.x,z-o.z)<rad+o.rad+gap)return false
  return true
 }
 const up=new T.Vector3(0,1,0),slope=new T.Vector3(),turn=new T.Quaternion()
 function settle(group,it,x,z,ry,k){ // stand a group on the sand
  let y=ground(x,z)
  for(const [o] of it.pads)y=min(y,ground(x+cos(ry)*o*k,z-sin(ry)*o*k))
  group.position.set(x,y-(it.sink??.04)*k,z);group.scale.setScalar(k)
  if(it.lay){
   slope.set(ground(x-.5,z)-ground(x+.5,z),1,ground(x,z-.5)-ground(x,z+.5)).normalize()
   group.quaternion.setFromUnitVectors(up,slope).multiply(turn.setFromAxisAngle(up,ry))
  }else group.rotation.set(0,ry,0)
 }
 function pose(it,x=it.home.x,z=it.home.z,ry=it.home.ry,k=1,firm=true){
  Object.assign(it,{x,z,ry,k});settle(it.group,it,x,z,ry,k)
  it.pads.forEach(([o,r],i)=>{
   const b=it.solids[i]
   b[0]=x+cos(ry)*o*k;b[1]=z-sin(ry)*o*k;b[2]=firm?r*k:-1 // -1 never blocks
  })
 }
 const items=[]
 for(const p of plan){
  let x=p.x,z=p.z,ok=false
  for(let i=0;i<160&&!ok;i++){
   const a=rand()*2*PI,r=i/160*8
   x=p.x+sin(a)*r;z=p.z+cos(a)*r;ok=clear(x,z,p.rad)
  }
  if(!ok)continue
  const it={...p,...p.make(),home:{x,z,ry:p.ry},seen:false,far:99,busy:false}
  it.group=new T.Group();it.group.add(...it.parts);scene.add(it.group)
  it.solids=p.pads.map(()=>[0,0,-1])
  for(const b of it.solids){blockers.push(b);own.add(b)}
  if(it.pic)it.normal=it.pic.material.map
  pose(it);items.push(it)
 }
 const byId=id=>items.find(i=>i.id===id),tv=byId('tv'),machine=byId('vending'),swinging=byId('swing')
 function picture(it,map){
  const m=it.pic.material;m.map=map;if(m.emissiveMap)m.emissiveMap=map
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
 let active=[],last=[],take=1,tvReads=false
 const words={moved:'not where it was',turned:'facing the landing now',copied:'there are two',scaled:'the wrong size',missing:'gone',screen:'it knows which way you are looking'}
 function nook(it,a,b,hidden){ // a nearby clear spot, or null
  for(let i=0;i<16;i++){
   const t=between(0,2*PI),r=between(a,b)+it.rad*.5,x=it.home.x+sin(t)*r,z=it.home.z+cos(t)*r
   if(clear(x,z,it.rad,it,1)&&reach(x,z)>it.rad+2.5&&!(hidden&&visible(x,z,it.rad)))return [x,z]
  }
  return null
 }
 function apply(a){
  const {it,kind}=a,h=it.home
  if(kind==='moved'){
   const p=nook(it,2.5,5,a.late);if(!p)return
   pose(it,p[0],p[1],h.ry+between(-.6,.6))
  }else if(kind==='copied'){
   // The copy is not solid. That is how you tell which one it is.
   const p=nook(it,1.4,2.8,a.late);if(!p)return
   a.copy=it.group.clone();a.cx=p[0];a.cz=p[1];settle(a.copy,it,p[0],p[1],h.ry,1);scene.add(a.copy)
  }else if(kind==='turned')pose(it,h.x,h.z,atan2(-h.x,32-h.z))
  else if(kind==='scaled')pose(it,h.x,h.z,h.ry,a.size)
  else if(kind==='missing'){pose(it,h.x,h.z,h.ry,1,false);it.group.visible=false}
  else if(kind==='swap')picture(it,a.alt.map??=a.alt.make())
  else tvReads=true
  a.on=true
 }
 function newTake(){
  endEvent()
  for(const a of active)if(a.copy)scene.remove(a.copy)
  for(const it of items){
   it.group.visible=true;it.busy=false;pose(it)
   if(it.pic&&it.normal)picture(it,it.normal)
  }
  tvReads=false;active=[];wait=between(35,70)
  if(take<2)return
  const pool=items.filter(i=>!last.includes(i.id)),used=new Set()
  for(let n=2+floor(Math.random()*3);n>0&&pool.length;n--){
   const it=pool.splice(floor(Math.random()*pool.length),1)[0]
   const kind=pick(it.kinds.some(k=>!used.has(k))?it.kinds.filter(k=>!used.has(k)):it.kinds)
   used.add(kind)
   const a={it,kind,alt:kind==='swap'?pick(it.alts):null,size:pick([.45,1.6]),late:Math.random()<.5,
    on:false,met:false,found:false,dwell:0,retry:0,copy:null,cx:0,cz:0}
   a.text='Anomaly / '+it.name+', '+(a.alt?.text??words[kind])
   it.busy=true;active.push(a)
   if(!a.late){apply(a);a.late=!a.on} // no room: try again later, out of sight
   else if(kind==='swap')a.alt.map??=a.alt.make() // fetch now, reveal later
  }
  last=active.map(a=>a.it.id)
 }
 function watchAnomalies(s){
  for(const a of active){
   const {it}=a
   if(!a.on){ // changes only once you have met the thing and then looked away
    if(it.seen&&it.far<26)a.met=true
    if(a.met&&!it.seen&&it.far>it.rad+2.5&&s.elapsed>a.retry){a.retry=s.elapsed+.5;apply(a)}
    continue
   }
   if(a.found||s.top)continue
   const close=3+it.rad*.4
   const here=(it.far<close&&angle(it.x,it.z)<.55)||(a.copy&&reach(a.cx,a.cz)<close&&angle(a.cx,a.cz)<.55)
   a.dwell=here?a.dwell+s.dt:0
   if(a.dwell>.35){a.found=true;ctx.record(a.text);chime(s.muted)}
  }
 }

 // ---------- ambient events, one at a time, far apart ----------
 let event=null,wait=60
 const stranger=flat(.95,1.9,crisp(pixels(12,24,[...head,...limbs,...down].map(r=>r.replace(/^#\w+/,c=>c===ink?'#e9e4d0':'#0b0c0f')))))
 stranger.visible=false;scene.add(stranger)
 function endEvent(){event=null;stranger.visible=false;wait=between(50,120)}
 // Is a figure standing at x,z visible from the knees up over the terrain?
 function overDunes(x,z){
  const a=player.y+1.6,b=ground(x,z)+.5
  for(let t=.1;t<.97;t+=.05)if(ground(player.x+(x-player.x)*t,player.z+(z-player.z)*t)>a+(b-a)*t)return false
  return true
 }
 const starts={
  // Every object of one kind has turned towards you.
  turn(){
   const type=pick(['gallery','object']),set=items.filter(i=>i.type===type&&!i.busy)
   return set.length>1&&{set,done:new Set(),age:0,until:between(30,50)}
  },
  // One picture is nearer each time you look back.
  closer(){
   const set=items.filter(i=>i.type==='gallery'&&!i.busy&&i.rad<2&&i.far>14)
   return set.length>0&&{set:[pick(set)],steps:0,age:0,met:false,until:75}
  },
  // Somebody low-resolution at the edge of the fog.
  edge(){
   const d=max(20,min(32,.6/(scene.fog?.density||.014)))
   for(let i=0;i<30;i++){
    const t=between(0,2*PI),x=player.x+sin(t)*d,z=player.z+cos(t)*d
    if(ground(x,z)<.3||visible(x,z,1)||blockers.some(b=>hypot(x-b[0],z-b[1])<b[2]+.6))continue
    const w=ctx.tower,tx=w.x-player.x,tz=w.z-player.z,on=tx*sin(t)+tz*cos(t)
    if(on>0&&Math.abs(tx*cos(t)-tz*sin(t))<5)continue // hidden behind the lighthouse
    if(!overDunes(x,z))continue
    stranger.position.set(x,ground(x,z)-.04,z);stranger.visible=true
    return {x,z,set:[],age:0,until:60}
   }
  }
 }
 const goHome=i=>{if(!i.seen&&!visible(i.home.x,i.home.z,i.rad)&&reach(i.home.x,i.home.z)>i.rad+2){pose(i);return true}}
 const runs={
  turn(e){
   for(const i of e.set)if(!e.done.has(i)&&!i.seen&&i.far>i.rad+2.5){
    pose(i,i.x,i.z,atan2(player.x-i.x,player.z-i.z));e.done.add(i)
   }
  },
  closer(e){
   const i=e.set[0]
   if(i.seen){e.met=true;return}
   if(!e.met||e.steps>5||i.far<8)return
   e.met=false
   for(let f=.28;f>.1;f-=.06){ // walk through nothing solid, stand on nothing wet
    const x=i.x+(player.x-i.x)*f,z=i.z+(player.z-i.z)*f
    if(ground(x,z)<.3||visible(x,z,i.rad)||blockers.some(b=>!own.has(b)&&hypot(x-b[0],z-b[1])<b[2]+.9))continue
    pose(i,x,z,atan2(player.x-x,player.z-z),1,false);e.steps++;break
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
   const kind=pick(['turn','closer','edge']),e=starts[kind]()
   if(e){event=e;event.kind=kind}else wait=8
   return
  }
  event.age+=s.dt
  // When it is over, everything slips back the same way: behind you.
  if(event.set.length&&event.age>event.until){
   event.set=event.set.filter(i=>!goHome(i))
   if(!event.set.length)endEvent()
  }else runs[event.kind](event)
 }

 // ---------- the television ----------
 const compass=['N','NE','E','SE','S','SW','W','NW']
 let shown=0
 function broadcast(s){
  if(!tv||tv.far>30||!tv.seen||s.elapsed-shown<.12)return
  shown=s.elapsed
  // Fine grain at constant average brightness, so it shimmers but never flashes.
  const d=snow.data,low=tvReads?14:58,span=tvReads?34:86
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

 // ---------- sound: a hum, a hiss, a small yes ----------
 let ac,hum,hiss
 function voice(){
  const gain=ac.createGain(),pan=ac.createStereoPanner()
  gain.gain.value=0;gain.connect(pan).connect(ac.destination)
  return {gain,pan}
 }
 function wake(){
  if(ac){if(ac.state==='suspended')ac.resume();return}
  ac=new AudioContext();hum=voice();hiss=voice()
  for(const [f,v] of [[60,.6],[120.4,.3],[241,.08]]){
   const o=ac.createOscillator(),g=ac.createGain()
   o.frequency.value=f;g.gain.value=v;o.connect(g).connect(hum.gain);o.start()
  }
  const buf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=buf.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  const n=ac.createBufferSource(),f=ac.createBiquadFilter()
  n.buffer=buf;n.loop=true;f.type='bandpass';f.frequency.value=3200;f.Q.value=.5
  n.connect(f).connect(hiss.gain);n.start()
 }
 addEventListener('pointerdown',wake);addEventListener('keydown',wake)
 function level(v,it,loud,s){
  const d=it?it.far:99,now=ac.currentTime,g=v.gain.gain
  const on=it&&it.group.visible&&!s.muted&&!(s.dead>0)
  g.cancelScheduledValues(now)
  g.setTargetAtTime(on&&d<22?loud/(1+d*d*.09):0,now,.09)
  g.setTargetAtTime(0,now+.4,.1) // update() stops while paused; so does this
  if(it&&d>.1)v.pan.pan.setTargetAtTime(.8*((it.x-player.x)*-fz+(it.z-player.z)*fx)/d,now,.06)
 }
 let mixed=0
 function mix(s){
  if(!ac||s.elapsed-mixed<.1)return
  mixed=s.elapsed
  level(hum,machine,.06,s);level(hiss,tv,.035,s)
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

 let sway=0
 return {update(s){
  mix(s)
  if(s.dead>0)return
  fx=-sin(s.yaw);fz=-cos(s.yaw);half=atan(tan(cam.fov*PI/360)*cam.aspect)
  if(s.take!==take){take=s.take;newTake()}
  for(const it of items){
   it.far=reach(it.x,it.z);it.seen=visible(it.x,it.z,it.rad*it.k)
   if(it.facing)it.group.rotation.y=atan2(player.x-it.x,player.z-it.z)
  }
  for(const a of active)if(a.copy&&a.it.facing)a.copy.rotation.y=atan2(player.x-a.cx,player.z-a.cz)
  // The swing only swings unwatched. You find it stopped, sometimes mid-arc.
  if(swinging&&!swinging.seen){sway+=s.dt;swinging.seat.rotation.x=.5*sin(sway*1.7)}
  watchAnomalies(s)
  ambient(s)
  broadcast(s)
 }}
}
