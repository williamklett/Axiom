// Three hunters from design/07-enemies.md. None of them hates you: each obeys
// one law, and the law that explains it also beats it.
//   THE WAVER    takes the dark. Keep away, or hold the torch on it until it stops.
//   THE BATHERS  keep you here by looking. Unwatched, they come nearer.
//   THE USHER    stands where you are certain to go. Turn aside at the last moment.
const {sin,cos,hypot,atan2,PI,max,min,abs,exp,floor,random}=Math

// Everything worth tuning. Seconds, metres, metres per second.
export const TUNE={
 grace:45,
 waver:{wake:60,wakeNear:28,slow:2.5,fast:3.3,stand:2.4,near:5.5,ash:5,cool:.7,minSpawn:28,chase:35,tire:25,back:80,
  reach:12,wind:1.6,accel:5,charge:9,grab:1.5,warning:3,chargeTime:7,     // dark: wind-up, then the charge
  beamRange:14,hold:3,holdStep:.5,holdMax:4.5,point:1.1,lunge:.4,burst:1.6}, // light: stopped, then finished
 bathers:{enter:22,leave:25,visit:95,rest:70,arc:14,notice:1,warn:1,last:3.2,kill:6,recover:2,
  every:.9,pace:.64,touch:1.7,gaze:12,close:1.6,wake:.7},
 usher:{first:75,gap:24,minGap:8,warn:3.3,touch:1.1,step:1.5,turnFrom:5,turnSin:.42,shrink:.85,
  lost:.45,miss:2.6,idle:1,walk:1.6,accel:1.1,rush:5.5,keep:1.3,
  patience:3,hunt:2.5,huntTime:14,life:45,rest:55,erased:100}
}

const clamp=(x,a=0,b=1)=>max(a,min(x,b))
const ease=(k,dt)=>1-exp(-k*dt)

export function create(ctx){
 const {T,scene,cam,ground,player,torch,blockers,burnMode}=ctx
 const W=TUNE.waver,B=TUNE.bathers,U=TUNE.usher
 const lambert=(color,o)=>new T.MeshLambertMaterial({color,...o})
 const add=(parent,geo,mat,x=0,y=0,z=0)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m}
 let take=-1,clock=0,armed=false          // armed: this frame may hurt the player
 let px=player.x,pz=player.z,vx=0,vz=0,v=0 // measured motion, smoothed

 // --- What the camera and torch can see. Results land in `eye`, no allocation.
 const eye={d:0,seen:false,lit:false,pan:0}
 let sy=0,cy=1,sp=0,cp=1,tanV=.69,tanH=1.2
 function aim(x,y,z){
  const dx=x-player.x,dy=y-player.y-1.61,dz=z-player.z
  const f=-dx*sy-dz*cy,side=dx*cy-dz*sy,depth=f*cp+dy*sp,up=dy*cp-f*sp
  eye.d=hypot(dx,dz);eye.pan=clamp(side/(eye.d+.5),-1,1)
  eye.seen=depth>.1&&abs(side)<depth*tanH+.2&&abs(up)<depth*tanV+.5
  eye.lit=torch.visible&&depth>.1&&hypot(side,up)<depth*.25+.35
  return eye
 }
 // Optional shared channel from horror/index.js: hiding places and a threat level.
 const threat=k=>{const h=ctx.shared;if(h)h.threat=max(h.threat||0,clamp(k))}
 function sheltered(){
  const h=ctx.shared?.hides
  if(h)for(let i=0;i<h.length;i++)if(hypot(h[i].x-player.x,h[i].z-player.z)<h[i].r)return true
  return false
 }
 const dry=(x,z)=>ground(x,z)>.04
 // True when a person could walk straight from the player to (x,z).
 function open(x,z){
  if(!dry(x,z))return false
  const dx=x-player.x,dz=z-player.z,l2=dx*dx+dz*dz||1
  for(let i=0;i<blockers.length;i++){
   const b=blockers[i],k=clamp(((b[0]-player.x)*dx+(b[1]-player.z)*dz)/l2)
   if(hypot(player.x+dx*k-b[0],player.z+dz*k-b[1])<b[2]+.3)return false
  }
  return true
 }

 // --- Sound. Everything is a few permanent nodes whose gains we move.
 let au=null
 function wakeAudio(){
  if(au){if(au.c.state==='suspended')au.c.resume();return}
  const AC=globalThis.AudioContext||globalThis.webkitAudioContext
  if(!AC)return
  const c=new AC(),master=c.createGain();master.gain.value=0;master.connect(c.destination)
  const buf=c.createBuffer(1,c.sampleRate*3,c.sampleRate),data=buf.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=random()*2-1
  const noise=c.createBufferSource();noise.buffer=buf;noise.loop=true;noise.start()
  const voice=(src,type,freq,q)=>{ // source -> filter -> gain -> pan -> master
   const g=c.createGain(),p=c.createStereoPanner();g.gain.value=0
   if(type){const f=c.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;src.connect(f).connect(g)}
   else src.connect(g)
   g.connect(p).connect(master);return {g:g.gain,p:p.pan,t:-1}
  }
  const osc=(type,freq)=>{const o=c.createOscillator();o.type=type;o.frequency.value=freq;o.start();return o}
  const knockO=osc('sine',120),thinO=osc('triangle',610),subO=osc('sine',46)
  au={c,master:master.gain,slap:voice(noise,'bandpass',850,1.1),surf:voice(noise,'lowpass',430,.4),
   hiss:voice(noise,'highpass',2600,.5),roar:voice(noise,'lowpass',210,5),knock:voice(knockO),thin:voice(thinO),sub:voice(subO),
   on:false,at:-1,knockF:knockO.frequency,thinF:thinO.frequency}
 }
 addEventListener('keydown',wakeAudio);addEventListener('pointerdown',wakeAudio)
 // Ten updates a second is plenty, and keeps the browser's event lists short.
 function set(n,val,pan=0){
  if(!au)return false
  const t=au.c.currentTime,o=au[n]
  if(t<o.t+.1)return false
  o.t=t;o.g.setTargetAtTime(val,t,.09);o.p.setTargetAtTime(pan,t,.05);return true
 }
 function hit(n,val,pan,decay){
  if(!au)return
  const t=au.c.currentTime,g=au[n].g
  au[n].p.setTargetAtTime(pan,t,.01)
  g.cancelScheduledValues(t);g.setTargetAtTime(val,t,.006);g.setTargetAtTime(0,t+.04,decay)
 }
 function knock(freq,val,pan){if(au)au.knockF.setValueAtTime(freq,au.c.currentTime);hit('knock',val,pan,.09)}
 function masterLevel(on){
  if(!au)return
  // The second call is a dead man's switch: if frames stop (pause), so do we.
  const t=au.c.currentTime
  if(on===au.on&&t<au.at+.1)return
  au.on=on;au.at=t
  au.master.cancelScheduledValues(t)
  au.master.setTargetAtTime(on?.55:0,t,.04);au.master.setTargetAtTime(0,t+.4,.06)
 }

 // ======================================================== 1. THE WAVER
 // Far off: someone waving for help. Near: a raincoat full of arms. It takes
 // the dark. Within reach and with the torch off, it goes still, roars, and
 // charges faster than you can run. The beam stops it dead; hold the beam and
 // it is finished. Torch on but pointed elsewhere, standing near it burns you.
 //
 // MESH (restyle here). Must return: root; body (hidden when it bursts); legs[2]
 // pivoting at the hip; arms[] of {sh,el,side,p,w} hanging down -Y, front is +Z;
 // steam/puff/puffGeo/steamMat, a point cloud of N.
 function buildWaver(){
  const root=new T.Group(),body=new T.Group();scene.add(root);root.add(body)
  const coat=lambert(0x6f5c1c,{side:T.DoubleSide}),dark=lambert(0x090a0a),skin=lambert(0x8d8478)
  add(body,new T.CylinderGeometry(.21,.43,1.12,12,3,true),coat,0,1.02)
  add(body,new T.SphereGeometry(.2,14,10,0,PI*2,0,PI*.72),coat,0,1.68).rotation.x=-.25
  add(body,new T.SphereGeometry(.16,10,8),dark,0,1.67,.05)
  const legGeo=new T.CylinderGeometry(.075,.06,.62,6).translate(0,-.31,0)
  const legs=[-.13,.13].map(x=>add(body,legGeo,dark,x,.62))
  const upGeo=new T.CylinderGeometry(.075,.055,.46,6).translate(0,-.23,0)
  const loGeo=new T.CylinderGeometry(.042,.03,.52,6).translate(0,-.26,0)
  const arms=[]
  for(let i=0;i<8;i++){ // 0 and 1 are the ones you see from far away
   const side=i%2?1:-1,sh=new T.Group(),el=new T.Group()
   sh.position.set(side*(.2+.012*i),1.42-.1*(i>>1),i>1?.07:0)
   el.position.y=-.45;add(sh,upGeo,coat);add(el,loGeo,skin);sh.add(el);body.add(sh)
   arms.push({sh,el,side,p:i*2.399,w:5.6+1.17*i})
  }
  const N=36,puff=new Float32Array(N*3),puffGeo=new T.BufferGeometry()
  puffGeo.setAttribute('position',new T.BufferAttribute(puff,3))
  const dot=document.createElement('canvas');dot.width=dot.height=32
  const dg=dot.getContext('2d'),soft=dg.createRadialGradient(16,16,0,16,16,16)
  soft.addColorStop(0,'#fff');soft.addColorStop(1,'#fff0');dg.fillStyle=soft;dg.fillRect(0,0,32,32)
  const steamMat=new T.PointsMaterial({color:0xc9d2d0,size:.42,map:new T.CanvasTexture(dot),transparent:true,opacity:.34,depthWrite:false})
  const steam=new T.Points(puffGeo,steamMat);steam.frustumCulled=false;root.add(steam)
  return {root,body,legs,arms,N,puff,puffGeo,steamMat}
 }
 const waver=(()=>{
  const {root,body,legs,arms,N,puff,puffGeo,steamMat}=buildWaver()
  const spots=[[28,-2],[24,-8],[30,8],[27,20],[-10,-2],[25,-18],[-4,43],[8,8],[-30,18],[40,24],[-26,-20],[12,50],[-18,38]]
  // wave -> wind -> charge -> (wave), or in the beam: -> point -> lunge -> ash -> gone
  let mode='gone',x=0,z=0,held=0,heat=0,timer=0,tell=0,phase=0,lastBeat=0,erased=0,said=0,hush=0,chased=0,woke=false,near=99
  function place(hidden){
   // Prefer a spot with a clear view; mid-take, never appear on screen.
   for(let pass=0;pass<2;pass++)for(let i=0;i<spots.length;i++){
    const [a,b]=spots[hidden?(i*3+erased)%spots.length:i]
    if(!dry(a,b)||hypot(a-player.x,b-player.z)<W.minSpawn)continue
    if(aim(a,ground(a,b)+1.5,b).seen===hidden&&(hidden||!pass)||(!pass&&!hidden&&!open(a,b)))continue
    x=a;z=b;mode='wave';held=heat=said=chased=tell=0;woke=false;return true
   }
   return false
  }
  function go(speed,dt){
   const k=speed*dt/near,nx=x+(player.x-x)*k,nz=z+(player.z-z)*k
   if(!dry(nx,nz))return 0
   x=nx;z=nz
   for(let i=0;i<blockers.length;i++){
    const b=blockers[i],ox=x-b[0],oz=z-b[1],d=hypot(ox,oz),r=b[2]+.35
    if(d<r&&d>.001){ // slide round it, always the same way
     x=b[0]+ox/d*r-oz/d*speed*dt*.8;z=b[1]+oz/d*r+ox/d*speed*dt*.8
    }
   }
   return speed
  }
  function pose(dt,energy){
   phase+=dt*energy
   const crowd=clamp((24-near)/10),k=ease(12,dt),thrash=mode==='wave'
   for(let i=0;i<arms.length;i++){
    const a=arms[i],s=sin(phase*a.w+a.p),c=cos(phase*a.w*.83+a.p)
    a.sh.visible=i<2||!thrash||crowd>i*.1
    let rx,rz,e
    if(mode==='point'){rx=-PI/2;rz=a.side*.03*i;e=0}                          // every arm, at you
    else if(mode==='wind'){rx=-.35;rz=a.side*(1.25+.24*i);e=a.side*.5}         // spread wide, dead still
    else if(!thrash){rx=-1.5+.45*c;rz=a.side*(.25+.35*s);e=.4*s}               // reaching
    else if(i<2){rx=.25*c*crowd;rz=a.side*(2.45+.5*sin(phase*5.6));e=a.side*.45*sin(phase*5.6-.7)}
    else{rx=-.6+1.2*c;rz=a.side*(1.5+1.2*s);e=1.1*c}
    const q=thrash?1:k
    a.sh.rotation.x+=(rx-a.sh.rotation.x)*q;a.sh.rotation.z+=(rz-a.sh.rotation.z)*q
    a.el.rotation.z+=(e-a.el.rotation.z)*q
   }
  }
  const calm=()=>{mode='wave';tell=0;chased=W.chase} // gives up; only waves for a while
  return {
   reset(){mode='gone';timer=erased=held=heat=hush=0;body.visible=true;root.visible=false;near=99;place(false)},
   hide(){root.visible=false;near=99},
   get near(){return near},get heat(){return heat},get mode(){return mode},get x(){return x},get z(){return z},
   update(s,quiet,hid){
    const dt=s.dt
    if(mode==='gone'){
     near=99;root.visible=false;set('hiss',0);set('roar',0)
     if((timer-=dt)<=0&&!place(clock>1))timer=2
     return
    }
    aim(x,ground(x,z)+1.45,z);near=max(.01,eye.d)
    const pan=eye.pan,hunting=mode==='wind'||mode==='charge'
    const lit=eye.lit&&near<W.beamRange&&!burnMode
    root.visible=!burnMode||near>26 // in the Burn it is only ever a distant figure
    let going=0,energy=1,roar=0

    if(mode==='wave'||hunting){
     // In the beam it must stop, and stopping is what ends it.
     if(lit){held+=dt;energy=max(.12,1-held/W.hold);if(hunting)threat(.6)}else held=max(0,held-dt*1.5)
     if(held>=min(W.holdMax,W.hold+erased*W.holdStep)){mode='point';timer=W.point;heat=0}
    }
    if(mode==='wave'){
     if(!burnMode&&clock>TUNE.grace&&(clock>W.wake||near<W.wakeNear))woke=true
     // It jogs to whoever came to help, in bouts: a chase, then a while of only waving.
     if(woke&&(chased+=dt)>W.chase+W.tire)chased=0
     if(woke&&chased<W.chase&&!lit&&!quiet&&near>W.stand){
      const top=W.slow+(W.fast-W.slow)*clamp((clock-W.wake)/90)
      going=go(v>1?min(top,v*.85):top,dt) // at a jog, walking away always works
     }
     // Dark, and close enough: it comes for you.
     if(armed&&!quiet&&!torch.visible&&near<W.reach){
      mode='wind';tell=heat=0;ctx.say('It has stopped waving. LIGHT. PUT THE LIGHT ON IT.')
     }
     // Torch on but elsewhere: standing near it still burns.
     hush-=dt
     if(armed&&torch.visible&&!lit&&!hid&&near<W.near){
      heat+=dt;threat(.35+.65*heat/W.ash)
      if(said<1){said=1;if(hush<=0)ctx.say('Too warm. It burns brighter than I do.')}
      if(said<2&&heat>W.ash*.35){said=2;hush=20;ctx.say('My sleeves are ash. Back away, or light its face.')}
      if(heat>=W.ash){heat=0;ctx.kill('I let it stand near me. The light would have stopped it.');return}
     }else{heat=max(0,heat-dt*W.cool);if(!heat)said=0}
    }else if(hunting){
     if(hid||quiet||tell>W.wind+W.chargeTime)calm()
     else if(!lit){
      tell+=dt;threat(.6+.4*clamp(tell/W.wind))
      if(mode==='wind'){roar=tell<.35?0:.25+.4*clamp(tell/W.wind);if(tell>=W.wind)mode='charge'}
      else{
       roar=.8;energy=2
       const speed=min(W.charge,3+W.accel*(tell-W.wind))
       if(near>W.grab*.85)going=go(speed,dt)
       // Contact kills, but never sooner than the full warning.
       if(near<W.grab&&tell>=W.warning&&armed){calm();ctx.kill('It takes whatever is dark. The torch would have stopped it.');return}
      }
     }
    }else{
     timer-=dt
     if(mode==='point'&&timer<=0){mode='lunge';timer=W.lunge;ctx.say('It thought I had come to help.')}
     else if(mode==='lunge'){ // one last stride, and it stops short
      if(near>1.8)going=go(min(26,(near-1.7)/max(dt,.05)),dt)
      roar=.9;energy=2;threat(1)
      if(timer<=0){mode='ash';timer=W.burst;body.visible=false;hit('slap',.7,pan,.12);knock(38,.8,pan)}
     }else if(mode==='ash'&&timer<=0){mode='gone';timer=W.back;erased++;body.visible=true;root.visible=false;return}
    }

    pose(dt,energy)
    const fast=mode==='charge'||mode==='lunge',run=going?sin(phase*(fast?7:9)):0
    legs[0].rotation.x=run*(fast?1.1:.7);legs[1].rotation.x=-run*(fast?1.1:.7)
    root.position.set(x,ground(x,z)+abs(run)*(fast?.13:.06),z)
    root.rotation.y=atan2(player.x-x,player.z-z)
    body.rotation.z=mode==='wave'?.07*sin(phase*5.6):fast?.12*run:0
    body.rotation.x+=((fast?.38:0)-body.rotation.x)*ease(8,dt)
    if(mode==='ash'){ // it bursts; nothing is left standing
     const t=1-timer/W.burst,r=1-(1-t)**3
     steamMat.color.setHex(0x14120f);steamMat.opacity=1-t*t;steamMat.size=.75
     for(let i=0;i<N;i++){
      const a=i*2.399,h=(i%9)/8
      puff[i*3]=cos(a)*r*(.6+2.2*(i%4)/3);puff[i*3+1]=max(.05,.5+1.3*h+r*(1.6*h-.2)-1.1*t*t);puff[i*3+2]=sin(a)*r*(.6+2.2*(i%4)/3)
     }
    }else{
     steamMat.color.setHex(0xc9d2d0);steamMat.size=.42;steamMat.opacity=(fast?.45:.26*energy)*clamp((40-near)/20)
     for(let i=0;i<N;i++){
      const t=(s.elapsed*.55+i*.381966)%1,a=i*i*2.4+t*1.3,r=.06+(.25+.35*(i%5)/4)*t
      puff[i*3]=cos(a)*r;puff[i*3+1]=1.6+1.5*t;puff[i*3+2]=sin(a)*r
     }
    }
    puffGeo.attributes.position.needsUpdate=true
    // Wet cloth slapping; then none, which is the warning; then heavy feet.
    const beat=floor(phase*(fast?2.2:near<14?5.2:1.8))
    if(beat!==lastBeat&&root.visible){
     if(mode==='wave')hit('slap',(near<14?.2:.12)*clamp(1-near/60)**1.6*(.7+.3*random()),pan,.045)
     else if(going&&mode==='charge')knock(46,.85*clamp(1.1-near/22),pan)
    }
    lastBeat=beat
    set('hiss',mode!=='wave'||burnMode?0:.012*clamp(1-near/14)+.09*heat/W.ash,pan*.6)
    set('roar',roar,pan*.7)
   }
  }
 })()

 // ======================================================= 2. THE BATHERS
 // Nine cut-outs. They wait in the western surf, and later they come and stand
 // behind you. Keep one open-eyed Bather in frame. They never move while
 // watched; every moment that none of them is, all nine are nearer. Eyes close
 // one at a time and the torch opens them. Meet their gaze long enough and
 // they are satisfied; or back out of range without looking away.
 //
 // MESH (restyle here). Must return nine {m,face(lid)}: m is an Object3D with
 // its origin at the feet and its front toward +Z; lid is 0 open, 1 half, 2 shut.
 function buildBathers(){
  const mats=[]
  function paint(kind,lid){
   const mk=()=>{const c=document.createElement('canvas');c.width=128;c.height=256;return c}
   const c=mk(),e=mk(),g=c.getContext('2d'),h=e.getContext('2d')
   const wide=[0,7,-3][kind],oval=(q,x,y,a,b)=>{q.beginPath();q.ellipse(x,y,a,b,0,0,PI*2);q.fill()}
   const line=(col,w,...p)=>{g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.stroke()}
   const flesh=['#777c7c','#6d7374','#80827e'][kind],suit=['#25323a','#3b2a2c','#2b3029'][kind]
   line(flesh,15+wide*.4,54,150,53,248);line(flesh,15+wide*.4,74,150,75,248)       // legs
   line(flesh,11+wide*.3,42-wide,68,35-wide,108,37-wide,146);line(flesh,11+wide*.3,86+wide,68,93+wide,108,91+wide,146)
   g.fillStyle=flesh;g.fillRect(57,42,14,18)
   g.beginPath();g.moveTo(40-wide,64);g.quadraticCurveTo(64,50,88+wide,64);g.lineTo(82+wide,146);g.lineTo(46-wide,146);g.fill()
   g.fillStyle=suit;g.fillRect(44-wide,kind===1?84:122,40+2*wide,44+(kind===1?0:0))   // old-fashioned suit or trunks
   if(kind===1){g.fillRect(44-wide,122,40+2*wide,40);line(suit,7,50,62,49,90);line(suit,7,78,62,79,90)}
   g.fillStyle=flesh;oval(g,64,29,14,19)
   g.fillStyle=kind===2?'#b9b6a4':'#1c2021';g.beginPath();g.ellipse(64,20,15,12,0,PI,0);g.fill()  // cap or wet hair
   line('#4a4f50',2,59,41,69,41)
   h.fillStyle='#000';h.fillRect(0,0,128,256)
   for(const x of [57.5,70.5]){
    g.fillStyle='#16191a';oval(g,x,28,5,4.6)
    if(lid===2)line('#5d6262',3,x-4,29,x+4,29)
    else for(const [q,col] of [[g,'#e9ece6'],[h,'#aeb9b6']]){
     q.fillStyle=col;oval(q,x,28.5,3.7,3.7)
     if(lid===1){q.fillStyle=q===g?flesh:'#000';q.fillRect(x-5,23,10,6)}
    }
   }
   const tex=k=>{const t=new T.CanvasTexture(k);t.colorSpace=T.SRGBColorSpace;return t}
   return lambert(0xffffff,{map:tex(c),emissive:0xffffff,emissiveMap:tex(e),alphaTest:.5,side:T.DoubleSide})
  }
  const geo=new T.PlaneGeometry(.96,1.92).translate(0,.96,0),out=[]
  for(let k=0;k<3;k++)mats.push([0,1,2].map(l=>paint(k,l)))
  for(let i=0;i<9;i++){
   const m=add(scene,geo,mats[i%3][0]);m.scale.set(i%2?1:-1,.93+.035*(i*5%4),1)
   out.push({m,face:l=>{m.material=mats[i%3][l]}})
  }
  return out
 }
 const bathers=(()=>{
  const list=[]
  if(!burnMode)buildBathers().forEach((b,i)=>{ // west shore, walking out until waist deep
   const z=8.6+i*1.75+.5*sin(i*4.1),depth=-.72-.16*sin(i*2.7)
   let x=-20;while(x>-92&&ground(x,z)>depth)x-=.1
   list.push({...b,hx:x,hz:z,lid:0,wake:0,d:99,seen:false})
  })
  let on=false,away=0,said=0,closeT=0,stepT=0,met=0,rest=0,visit=0,out=false,pulse=0
  const lid=(b,l)=>{if(b.lid!==l){b.lid=l;b.face(l)}}
  const stand=(b,x,z)=>{const p=b.m.position;p.set(x,ground(x,z),z);b.m.rotation.y=atan2(player.x-x,player.z-z)}
  function home(){out=false;for(const b of list){lid(b,0);b.wake=0;b.m.visible=true;stand(b,b.hx,b.hz)}}
  const done=t=>{on=false;away=said=met=stepT=closeT=0;rest=t;visit=max(visit,t)}
  // Unwatched: come and stand in an arc behind the player.
  function arrive(){
   const a0=atan2(sy,cy)
   for(let i=0;i<9;i++){
    const a=a0+(i-4)*.25,r=B.arc+(i*5%3)
    if(ground(player.x+sin(a)*r,player.z+cos(a)*r)<-1.2)return false
   }
   for(let i=0;i<9;i++){const a=a0+(i-4)*.25,r=B.arc+(i*5%3),b=list[i];lid(b,0);stand(b,player.x+sin(a)*r,player.z+cos(a)*r)}
   return true
  }
  // One pace nearer, for each one that is off screen and would stay so.
  function advance(){
   for(let i=0;i<9;i++){
    const b=list[i],p=b.m.position
    if(b.seen||b.d<=B.touch)continue
    const k=max(B.touch,b.d*B.pace)/b.d,x=player.x+(p.x-player.x)*k,z=player.z+(p.z-player.z)*k
    if(!aim(x,ground(x,z)+1.65,z).seen)stand(b,x,z)
   }
   out=true
  }
  return {
   reset(){done(0);visit=B.visit;home()},
   hide(){on=false;away=0;for(const b of list)b.m.visible=false},
   get on(){return on},get away(){return away},get out(){return out},get met(){return met},get nearest(){return min(...list.map(b=>b.d))},list,
   update(s,busy){
    if(!list.length)return
    const dt=s.dt;let nearest=99,held=false,awake=0,anySeen=false,pan=0
    for(let i=0;i<9;i++){
     const b=list[i],p=b.m.position
     aim(p.x,p.y+1.65,p.z);b.d=eye.d;b.seen=eye.seen
     if(eye.d<nearest){nearest=eye.d;pan=eye.pan}
     if(!eye.seen)b.m.rotation.y=atan2(player.x-p.x,player.z-p.z)
     else{anySeen=true
      if(b.lid&&eye.lit&&eye.d<28){if((b.wake+=dt)>B.wake){b.wake=0;lid(b,0);closeT=0}}else b.wake=0
     }
     if(b.lid<2){awake++;if(eye.seen)held=true}
    }
    rest-=dt;visit-=dt
    let came=false
    if(!on&&visit<=0&&armed&&!busy&&s.loc!==1&&!anySeen){
     if(arrive()){came=out=true;nearest=B.arc}else visit=3
    }
    const was=on;on=came||(s.loc!==1&&rest<=0&&nearest<(on?B.leave:B.enter))
    if(!on){
     if(was)done(B.rest)
     if(!anySeen&&(out||awake<9))home() // nobody is looking: they were never here
     set('surf',.05*clamp(1-(nearest-B.leave)/20),pan);set('thin',0);return
    }
    if(!was){
     away=came?-B.notice:0
     ctx.say(came?'The sea has stopped. Someone is standing behind me.':'Nine people in the water. All looking at me.')
     if(came)knock(52,.6,0)
    }

    // One pair of eyes closes at a time. The last one droops first.
    if(armed&&awake&&held&&(closeT+=dt)>B.close){
     let n=floor(random()*awake)
     for(let i=0;i<9;i++){const b=list[i];if(b.lid>1||n-->0)continue
      if(awake===1&&b.lid===0)lid(b,1);else lid(b,2)
      break
     }
     closeT=0;if(awake===1)ctx.say('Stay awake. The light. Look at the light.')
    }
    if(held||!armed){
     away=max(0,away-dt*B.recover);if(away<.2)said=0
     if(armed&&(met+=dt)>B.gaze){ctx.say('They have seen enough of me.');done(B.rest);return}
    }else{
     const a=away;away+=dt
     if(said<1&&away>B.warn){said=1;ctx.say(awake?'They come closer when I look away. LOOK AT THEM.':'They all closed their eyes. Light wakes them.')}
     if(said<2&&away>B.last){said=2;ctx.say(awake?'I can hear the water running off them. TURN ROUND.':'I cannot see my hands. LIGHT THEIR FACES.')}
     if(away>B.warn&&(a<=B.warn||(stepT+=dt)>B.every)){stepT=0;advance();hit('slap',.2+.35*clamp(away/B.kill),pan,.07)} // wet feet
     if(away>=B.kill){done(B.rest);ctx.kill(awake?'I looked away from them.':'I let them all fall asleep.');return}
    }
    // The surf loses a layer per closed pair, and stops when nobody is looking.
    const fear=clamp((away-B.warn)/(B.kill-B.warn))
    threat(held?.25:.35+.65*fear)
    set('surf',away>.5||away<0?0:.015+.1*awake/9,pan)
    if(set('thin',away>B.warn?.015+.07*fear:0,pan))au.thinF.setTargetAtTime(610+240*fear,au.c.currentTime,.2)
    if(away>B.warn){const b=floor(s.elapsed*(1.2+1.8*fear));if(b!==pulse){pulse=b;knock(58,.35+.35*fear,0)}}
   }
  }
 })()

 // ========================================================= 3. THE USHER
 // Chases from in front: it stands where your present path ends. Walk at it
 // and it counts your steps aloud. From the fifth knock, turn sharply: its
 // place was certain, yours was not, so it is erased. The seventh step is its.
 // Turn too early and it is already on the new path, nearer. Stop, and it comes
 // to you, slowly and then not slowly. Dodge early three times and it stops
 // waiting: it hunts, faster than you, and only the late turn still works.
 //
 // MESH (restyle here). Must return root (origin at the feet, front +Z, about
 // 2.6 tall) and arm, a group at the shoulder whose arm points along +X.
 function buildUsher(){
  const root=new T.Group();scene.add(root);root.visible=false
  const cloth=lambert(0x8f9a96,{side:T.DoubleSide}),pale=lambert(0xa9aca2)
  const prof=[[.02,2.62],[.13,2.58],[.19,2.44],[.17,2.27],[.2,2.14],[.36,2.0],[.37,1.6],[.34,1.1],[.42,.5],[.56,.02]]
  const sheet=new T.LatheGeometry(prof.map(p=>new T.Vector2(p[0],p[1])),40)
  const pos=sheet.attributes.position
  for(let i=0;i<pos.count;i++){ // hanging folds, deeper toward the hem
   const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),a=atan2(z,x)
   const k=1+.2*clamp((2.1-y)/2)*sin(a*9+y*.8)+.05*sin(a*4+y*3)
   pos.setX(i,x*k);pos.setZ(i,z*k*.8)
  }
  sheet.computeVertexNormals();add(root,sheet,cloth)
  const arm=new T.Group();arm.position.set(.3,1.92,.05);root.add(arm)
  const v3=(x,y,z)=>new T.Vector3(x,y,z)
  add(arm,new T.TubeGeometry(new T.CatmullRomCurve3([v3(-.1,0,0),v3(.5,-.1,.1),v3(1.05,-.02,.28),v3(1.55,.05,.34)]),20,.045,7),pale)
  const finger=new T.ConeGeometry(.018,.34,5).rotateZ(-PI/2).translate(.16,0,0)
  for(let i=0;i<4;i++)add(arm,finger,pale,1.53,.05-.012*i,.3+.03*i).rotation.y=.35-.24*i
  return {root,arm}
 }
 const usher=(()=>{
  const {root,arm}=buildUsher()
  let on=false,x=0,z=0,warn=0,steps=0,rise=0,off=0,idle=0,pace=0,turns=0,hunt=0,life=0,rest=U.first,steady=0,fade=0,said=0
  const gapNow=()=>U.touch+v*(U.warn-warn)
  function place(gap,known=0){
   const ux=vx/v,uz=vz/v
   for(let g=gap;g>=U.minGap;g-=1.5){
    const a=player.x+ux*g,b=player.z+uz*g
    if(open(a,b)){x=a;z=b;warn=known;steps=rise=off=idle=0;return true}
   }
   return false
  }
  const leave=t=>{on=false;rest=t;steady=0}
  return {
   reset(){leave(U.first);fade=said=0;root.visible=false},
   hide(){on=false;fade=0;root.visible=false},
   get on(){return on},get x(){return x},get z(){return z},get warn(){return warn},get steps(){return steps},
   update(s,blocked){
    const dt=s.dt,moving=v>.6
    if(!on){
     // Leaving: it folds down into its own hem.
     if(fade>0){fade=max(0,fade-dt*1.4);root.scale.set(1+.5*(1-fade),max(.02,fade),1+.5*(1-fade))}
     root.visible=fade>0;set('sub',0)
     rest-=dt;steady=moving&&!blocked?steady+dt:0
     if(rest<=0&&steady>1.2&&armed){
      if(place(U.gap)){on=true;life=U.life;fade=1;said=turns=hunt=0}else steady=.4
     }
     return
    }
    life-=dt
    if(blocked||(life<=0&&warn<1))return leave(U.rest)
    rise=min(1,rise+dt*1.6)
    let dx=x-player.x,dz=z-player.z,d=hypot(dx,dz)||.001
    const dot=moving?(vx*dx+vz*dz)/(v*d):0,sine=moving?abs(vx*dz-vz*dx)/(v*d):0
    const coming=moving&&dot>0&&sine*d<max(1.2,d*.12)
    idle=moving?0:idle+dt
    const walking=hunt>0||idle>U.idle

    // Escape: it was certain of you, and you turned.
    if(moving&&warn>1&&steps>=U.turnFrom&&d>U.touch&&((dot<0&&!hunt)||sine>U.turnSin)){
     knock(44,.5,0);ctx.say('It was certain of me. I turned.');return leave(U.erased)
    }
    if(coming||walking)warn+=dt
    // Give the player their full warning: a runner sees it recede.
    if(!hunt&&coming&&warn<U.warn&&d<gapNow()){
     const g=gapNow(),nx=player.x+dx/d*g,nz=player.z+dz/d*g
     if(dry(nx,nz)){x=nx;z=nz;d=g}
    }
    if(hunt&&(hunt+=dt)>U.huntTime)return leave(U.rest)
    pace=hunt?v+U.hunt:walking?min(U.rush,U.walk+U.accel*(idle-U.idle)):0
    if(walking&&d>(warn<U.warn?2.4:.9)){const k=pace*dt/d;x-=dx*k;z-=dz*k;d-=pace*dt}
    // Turned early, or walked off: it is already down the new path, closer.
    off=!hunt&&moving&&(dot<=0||sine*d>U.miss)?off+dt:0
    // It remembers the warning already given, so each early turn leaves less time.
    if(off>U.lost){
     const known=min(warn*.6,U.keep)
     if(!place(max(U.minGap,min(d*U.shrink,U.touch+v*(U.warn-known))),known))return leave(12)
     knock(70,.45,0)
     if(++turns>=U.patience){hunt=.01;warn=0;said=2;ctx.say('It is tired of waiting. It is coming. Turn on the last knock.')}
     else{said=max(said,1);ctx.say('It is already where I turned. Nearer.')}
     return
    }

    aim(x,ground(x,z)+2.2,z)
    if(said<1&&(coming||walking)){said=1;ctx.say('Someone is standing exactly where I am going.')}
    if(said<2&&steps>=1){said=2;ctx.say(walking?'I stopped, so it is coming to me.':'It is counting my steps. Turn on six.')}
    const n=floor((U.touch+U.step*7-d)/U.step)
    if(n>steps&&n<7){steps=n;knock(88+17*n,.26+.05*n,eye.pan)}
    if(d<=U.touch){
     if(warn>=U.warn&&armed){leave(U.rest);ctx.kill('I arrived where it expected me. Turn on the sixth knock.');return}
     if(warn<U.warn){if(moving)return leave(8);d=U.touch} // not warned enough: it waits, arm out
    }

    root.visible=true;fade=1
    root.position.set(x,ground(x,z)-.04,z);root.rotation.y=atan2(player.x-x,player.z-z)
    root.scale.set(2-rise,max(.02,rise),2-rise)
    const k=ease(3,dt)
    arm.rotation.z+=((walking?-1.35:0)-arm.rotation.z)*k
    arm.rotation.y+=((steps>4?-1:0)-arm.rotation.y)*k // at the end the arm swings in to fold round you
    root.rotation.z=walking?.045*sin(s.elapsed*(2.2+pace)):0
    threat(.25+.75*clamp(1-d/16))
    set('sub',.07+.3*clamp(1-d/20),0)
   }
  }
 })()

 const all=[waver,bathers,usher]
 let hidden=false
 return {
  hunters:{waver,bathers,usher}, // for debugging and tests
  update(s){
   if(s.take!==take){
    take=s.take;clock=0;px=player.x;pz=player.z;vx=vz=v=0;hidden=false
    setView(s);for(const h of all)h.reset()
   }
   const active=!(s.dead>0||s.top||s.won)
   masterLevel(active&&!s.muted)
   if(!active){
    px=player.x;pz=player.z;vx=vz=v=0
    if((s.top||s.won)&&!hidden){hidden=true;for(const h of all)h.hide()}
    return
   }
   if(hidden){hidden=false;for(const h of all)h.reset()}
   clock+=s.dt;armed=clock>TUNE.grace&&!burnMode&&!(s.elapsed<ctx.shared?.safeUntil)
   setView(s)
   // Real motion, not key presses or gaze. Ignore teleports.
   const mx=player.x-px,mz=player.z-pz,k=ease(16,s.dt)
   px=player.x;pz=player.z
   if(hypot(mx,mz)<2&&s.dt>0){vx+=(mx/s.dt-vx)*k;vz+=(mz/s.dt-vz)*k}else vx=vz=0
   v=hypot(vx,vz)
   // One hunter at a time: the others hold back rather than overlap unfairly.
   bathers.update(s,usher.on||waver.near<16)
   // Hiding works on the two that hunt. It cannot work on the Bathers: being seen is the point.
   const hid=sheltered()
   waver.update(s,bathers.on||usher.on||hid,hid)
   if(!burnMode)usher.update(s,bathers.on||waver.near<16||hid)
  }
 }
 function setView(s){
  sy=sin(s.yaw);cy=cos(s.yaw);sp=sin(s.pitch);cp=cos(s.pitch)
  tanV=Math.tan(cam.fov*PI/360);tanH=tanV*cam.aspect
 }
}
