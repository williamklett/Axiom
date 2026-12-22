// The errands. Act 1 is the base game: two relays, one beacon. Here the beacon
// fails, and four long walks open up. Any three of them bring the light back.
//   BELL  shack     take it, ring it at three places far from each other
//   MAST  mast      stand at its base with a signal of exactly 2
//   LENS  trawler   carry it to the tower door without running
//   TAPE  well      lower the camcorder, then play it back at the shack or door
// Nothing here kills. Death puts carried things back; finished errands stay done.
//
// Written to ctx.shared, for other modules:
//   lampFailed  true from the failure of the beacon until the ending. s.won stays
//               true all that time, so test this before standing down on s.won.
//   bell        {x,z,until}: the last ring and when it dies away. threat only
//               says that something is near; this says where the noise was.
import * as places from './places.js'

const TUNE={
 failAfter:7,dimFor:5,listAfter:5,     // s from the win to the failure, length of the dimming, then the list
 hintAfter:240,hintFor:20,             // Act 1: one hint if no relay is tuned by then
 need:3,                               // errands that bring the light back
 reach:2.6,door:3.5,mast:3,still:.5,   // m to an object, the door, the mast; m/s that counts as still
 rings:3,ringApart:40,ringShack:12,    // m between any two rings, and from the shack
 ringThreat:.5,ringDraw:5,ringFade:9,  // threat after a ring, seconds held, seconds until it can ring again
 goal:2,                               // signal the mast wants
 runSpeed:2.8,crackAfter:1.5,warnAt:.6,// lens: speed that hurts it (footing.mjs: walk 1.88, run 4.85), total s, first warning
 lower:5,line:3.6,endStill:3,          // camcorder hold, seconds per played line, stillness before the ending
 hud:.25,volume:.2,
 cell:.25,minGround:.4,                // search grid for places a player can really stand
 // Used when places.js has no such place. Same spots as places.js.
 sites:{shack:[37,40],mast:[36,-46],trawler:[-33,-40],well:[-4,-57]},
 // Inside those places, metres from the centre: the free end of the shack table, the
 // dry end of the hold. Move these if places.js turns or refits either one.
 inside:{shack:[-.39,-2.33],trawler:[2.83,-1.9]},table:[-.02,-2.2,.775]
}
const FOUND=[
 'Rang it three times. Walked the glass home. Same as you.',
 'Only one of them walks at a time. I have counted.',
 'When it goes quiet, they are changing places.',
 'There is a light at the top of the well. It is holding the camera.'
]
const {hypot,min,max,round,floor,sin,PI}=Math
const two=n=>String(floor(n)).padStart(2,'0'),clock=t=>two(t/60)+':'+two(t%60)

const CSS=`
#errands,#errand-prompt,#errand-tint,#errand-fringe,#errand-tape,#errand-end{position:fixed;pointer-events:none}
#errands{right:3vw;top:max(22vh,calc(4vh + 6.4em));text-align:right;white-space:pre-line}
#errand-prompt{bottom:calc(16% + 1.8em);width:100%;text-align:center}
.errand-e #prompt{visibility:hidden}
#errand-tint,#errand-fringe,#errand-tape,#errand-end{inset:0;opacity:0}
#errand-tint{background:radial-gradient(ellipse,#0a0603aa,#050302);transition:opacity 2.4s}
#errand-fringe{mix-blend-mode:screen;transition:opacity 1.6s;background:
 radial-gradient(ellipse 34% 46% at 60% 56%,#0000 55%,#ff3b2a30 68%,#ffd24a2c 76%,#49ff9a28 84%,#3a7dff30 92%,#0000 100%),
 radial-gradient(ellipse 13% 19% at 72% 40%,#cfe4ff24,#9db8ff10 60%,#0000)}
#errand-tape{display:grid;place-content:center;gap:1.1em;padding:0 8vw;background:#040606c4;transition:opacity 1.4s;letter-spacing:.06em}
#errand-tape p{margin:0;opacity:0;transition:opacity 1.2s}
#errand-end{display:grid;place-content:center;background:#000;transition:opacity 5s;white-space:pre;line-height:2;letter-spacing:.08em}
body.clean :is(#errands,#errand-prompt),body:has(dialog[open]) :is(#errands,#errand-prompt,#errand-tape,#errand-end){display:none}`

// ---------------------------------------------------------------- places

// Put each object where the player can stand, as near its place as walking allows:
// flood the open ground from the beach once, then take the closest reached cell.
function findSites(ctx){
 const c=TUNE.cell,x0=-72,z0=-78,w=round(144/c),h=round(156/c)
 const open=new Uint8Array(w*h),queue=new Int32Array(w*h)
 for(let j=0,n=0;j<h;j++)for(let i=0;i<w;i++,n++)open[n]=ctx.ground(x0+i*c,z0+j*c)>.04?1:0
 for(const [x,z,r] of ctx.blockers){
  const q=r+.26
  for(let j=max(0,floor((z-q-z0)/c));j<=min(h-1,(z+q-z0)/c);j++)
   for(let i=max(0,floor((x-q-x0)/c));i<=min(w-1,(x+q-x0)/c);i++)
    if(hypot(x0+i*c-x,z0+j*c-z)<q)open[j*w+i]=0
 }
 let head=0,tail=0
 const push=n=>{if(open[n]===1){open[n]=2;queue[tail++]=n}}
 push(round((32-z0)/c)*w+round(-x0/c))
 while(head<tail){
  const n=queue[head++],i=n%w
  if(i>0)push(n-1);if(i<w-1)push(n+1);if(n>=w)push(n-w);if(n<w*(h-1))push(n+w)
 }
 const list=places.PLACES??[],site={}
 for(const [name,[fx,fz]] of Object.entries(TUNE.sites)){
  const p=list.find(o=>new RegExp('\\b'+name+'\\b','i').test(o.name)&&isFinite(o.x+o.z))
  const [ox,oz]=p&&TUNE.inside[name]||[0,0],cx=p?p.x+ox:fx,cz=p?p.z+oz:fz
  let best=Infinity,x=cx,z=cz
  for(let k=0;k<tail;k++){
   const a=x0+queue[k]%w*c,b=z0+floor(queue[k]/w)*c,d=hypot(a-cx,b-cz)
   if(d<best&&ctx.ground(a,b)>=TUNE.minGround){best=d;x=a;z=b}
  }
  site[name]={x,z,y:ctx.ground(x,z),cx,cz,place:p}
 }
 return site
}

// ---------------------------------------------------------------- objects (14 meshes, 21 without places.js)

function buildProps({T,scene,ground},site){
 const mat=(color,o)=>new T.MeshStandardMaterial({color,roughness:.7,...o})
 const wood=mat(0x6b5a48,{roughness:.95}),iron=mat(0x4a4540,{metalness:.5,roughness:.6}),rope=mat(0x8d8066,{roughness:1})
 const brass=mat(0xb98a3e,{metalness:.75,roughness:.32,emissive:0x2a1a06})
 const glass=mat(0x7c9cc4,{roughness:.12,metalness:.1,transparent:true,opacity:.5,emissive:0x1c2c40})
 const lamp=new T.MeshBasicMaterial({color:0x2a1605})
 const group=(s,parent=scene)=>{const g=new T.Group();if(s)g.position.set(s.x,s.y,s.z);parent.add(g);return g}
 const part=(g,geo,m,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{
  const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);g.add(o);return o
 }
 const cyl=(r,h,n=12,b=r)=>new T.CylinderGeometry(r,b,h,n),box=(...a)=>new T.BoxGeometry(...a)

 // Bell, on the shack's table, or on a stand of its own if there is no shack.
 const k=site.shack,hut=k.place,[tx,tz,high]=TUNE.table
 const bell=group(hut?{x:k.cx,z:k.cz,y:ground(hut.x+tx,hut.z+tz)+high}:{x:k.x,z:k.z,y:k.y+.625})
 if(!hut){
  const stand=group(k)
  part(stand,box(.5,.05,.38),wood,0,.6);part(stand,box(.4,.6,.06),wood,0,.29)
 }
 part(bell,new T.LatheGeometry([[.001,.17],[.035,.168],[.06,.14],[.068,.08],[.085,.03],[.112,0],[.1,.004]].map(p=>new T.Vector2(...p)),28),brass)
 part(bell,new T.TorusGeometry(.108,.008,6,28),brass,0,.005,0,PI/2)
 part(bell,cyl(.017,.15,10,.022),wood,0,.24)
 part(bell,new T.SphereGeometry(.024,10,8),iron,0,.32)

 // Lens prism in two brass caps, lying in the hold.
 const lens=group(site.trawler)
 lens.rotation.y=.7
 part(lens,cyl(.15,.42,3),glass,0,.16,0,0,0,PI/2)
 for(const x of [-.225,.225])part(lens,cyl(.165,.03,3),brass,x,.16,0,0,0,PI/2)
 part(lens,new T.TorusGeometry(.17,.012,6,24),brass,0,.16,0,0,PI/2)

 // The well in places.js has its own winch. Without it, one marks the spot.
 const w=site.well,tape=group(w)
 if(!w.place){
  const winch=group(w)
  for(const x of [-.42,.42])part(winch,box(.09,1.15,.09),wood,x,.5)
  part(winch,cyl(.085,.8),rope,0,.95,0,0,0,PI/2)
  part(winch,cyl(.018,.3,8),iron,.56,.83);part(winch,cyl(.012,.95,6),rope,0,.5,.085)
 }
 part(tape,box(.2,.035,.12),iron,-.1,.07,0,0,.4)
 part(tape,box(.13,.004,.06),mat(0xd8d2bd,{emissive:0x26231c}),-.1,.09,0,0,.4)

 // Mast lamp: breathes amber while it waits, steady green once tuned.
 const mast=group(site.mast)
 part(mast,cyl(.04,1.3,10,.06),iron,0,.6)
 part(mast,cyl(.12,.05,16),iron,0,1.26)
 part(mast,cyl(.085,.2,16),lamp,0,1.38)
 part(mast,cyl(.02,.07,16,.12),iron,0,1.51)

 bell.visible=lens.visible=tape.visible=false
 return {bell,lens,tape,lamp,amber:new T.Color(0xff8a22),green:new T.Color(0x62ffb4),dark:new T.Color(0x2a1605)}
}

// ---------------------------------------------------------------- sound

function sounds(isMuted){
 const AC=globalThis.AudioContext||globalThis.webkitAudioContext
 let ac
 const wake=()=>{
  if(!AC)return
  try{ac??=new AC();if(ac.state==='suspended')ac.resume()?.catch?.(()=>{})}catch{}
 }
 addEventListener('keydown',wake,true);addEventListener('pointerdown',wake,true)
 function tone(hz,at,length,level,type='sine',to=hz){
  if(!ac||isMuted())return
  const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain()
  o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(to,t+length)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level*TUNE.volume,t+.012)
  g.gain.exponentialRampToValueAtTime(.0001,t+length)
  o.connect(g).connect(ac.destination);o.start(t);o.stop(t+length+.05)
 }
 return {
  bell(){for(const [r,l,v] of [[1,7,.5],[2.01,5,.32],[2.76,3.4,.3],[5.4,1.3,.18],[8.9,.5,.1]])tone(587*r,0,l,v)},
  mast(){[392,466.2,587.3].forEach((hz,i)=>{tone(hz,i*.55,1.9,.4,'triangle');tone(hz*2,i*.55,.8,.08)})},
  fail(){tone(196,0,5,.5,'sine',38);tone(98,.1,5.5,.4,'triangle',31)},
  crack(){for(let i=0;i<5;i++)tone(2300+i*710,i*.035,.35-i*.03,.22,'triangle',1500+i*400)},
  sing(){tone(2637,0,1.4,.09)},
  click(){tone(170,0,.09,.4,'square',70)},
  done(){tone(130.8,0,3.2,.35);tone(196,.3,3,.22)}
 }
}

// ---------------------------------------------------------------- the errands

export function create(ctx){
 if(ctx.burnMode)return {update(){}}
 const {player,door,shared}=ctx,menu=document.querySelector('dialog'),basePrompt=document.getElementById('prompt')
 const site=findSites(ctx),prop=buildProps(ctx,site)
 let s=null
 const sound=sounds(()=>s?.muted)

 const add=(tag,id,parent=document.body)=>{const e=document.createElement(tag);if(id)e.id=id;parent.append(e);return e}
 add('style','',document.head).textContent=CSS
 const tint=add('div','errand-tint'),fringe=add('div','errand-fringe')
 document.getElementById('film')?.before(tint,fringe)            // over the picture, under the HUD
 const list=add('div','errands'),prompt=add('div','errand-prompt')
 const film=add('div','errand-tape'),lines=FOUND.map(t=>{const p=add('p','',film);p.textContent=t;return p})
 const card=add('div','errand-end')

 // Write to the page only on change.
 const shown=new Map()
 const put=(e,v)=>{if(shown.get(e)!==v){shown.set(e,v);e.textContent=v}}
 const fade=(e,v)=>{if(shown.get(e)!==v){shown.set(e,v);e.style.opacity=v}}

 let act=1,t=0                          // act: 1 base game, 2 lamp failing, 3 errands, 4 ending, 5 after
 let take=0,deaths=0,wasDead=false,hintLeft=TUNE.hintFor,hudAt=0,covered=false
 let holding=false,lowered=0,ending=0,playing=0,cardUp=false,ringEnds=0,drawUntil=0
 const bell={held:false,rings:[],done:false},mast={done:false}
 const lens={held:false,strain:0,done:false},tape={made:false,held:false,done:false}
 const count=()=>bell.done+mast.done+lens.done+tape.done

 const far=o=>hypot(o.x-player.x,o.z-player.z)
 const at=(o,r=TUNE.reach)=>far(o)<r
 function bearing(o){
  const a=Math.atan2(o.x-player.x,player.z-o.z)+s.yaw
  return '↑↗→↘↓↙←↖'[(round(a*4/PI)%8+8)%8]+' '+round(far(o))+'m'
 }

 // Lines in the order they fall due, each left up long enough to read.
 const queue=[];let quietUntil=0
 function say(text,after=0){
  if(queue.some(q=>q[1]===text))return
  queue.push([s.elapsed+after,text]);queue.sort((a,b)=>a[0]-b[0])
 }
 function speak(){
  if(!queue.length||s.dead>0||s.elapsed<max(quietUntil,queue[0][0]))return
  ctx.say(queue.shift()[1]);quietUntil=s.elapsed+1.6
 }
 function finish(errand,line){
  errand.done=true;ctx.record(line);say(line)
  sound.done()
  const n=count()
  if(n===TUNE.need)say('Go back to the light.',3.2)
  else if(n<TUNE.need)say(n===1?'Two more.':'One more.',3.2)
 }

 // How much further the bell must be carried before it may ring. 0 = here.
 function ringShort(){
  let need=max(0,TUNE.ringShack-far(site.shack))
  for(const r of bell.rings)need=max(need,TUNE.ringApart-far(r))
  return need
 }
 function ring(){
  if(s.elapsed<ringEnds)return say('It is still sounding.')
  if(ringShort()>0)return say(bell.rings.length&&!at(site.shack,TUNE.ringShack)?'They have heard it from here already.':'Not in here. Take it out.')
  bell.rings.push({x:player.x,z:player.z})
  ringEnds=s.elapsed+TUNE.ringFade;drawUntil=s.elapsed+TUNE.ringDraw
  shared.bell={x:player.x,z:player.z,until:ringEnds}
  sound.bell()
  if(bell.rings.length<TUNE.rings)return say(bell.rings.length===1?'It carries. Something turned round.':'Once more. Somewhere else.')
  bell.held=false;finish(bell,'The bell / Three times. Nothing rang back.')
 }
 function tune(){
  if(s.value!==TUNE.goal){
   sound.click()
   return say(s.value<2?'The mast hears '+s.value+'. Nothing up here can make a 2. Bring one in.':'The mast hears '+s.value+'. It wants 2.')
  }
  sound.mast();finish(mast,'The mast / It is repeating what you brought.')
 }
 const playHere=()=>at(site.shack)||at(door,TUNE.door)

 // What E does, first match wins. Only these swallow the key; otherwise island.js gets it.
 const ACTIONS=[
  {when:()=>at(door,TUNE.door)&&lens.held,text:'E  /  Set the lens',
   run(){lens.held=false;finish(lens,'The lens / Whole. It is warm already.')}},
  {when:()=>tape.held&&!playing&&playHere(),text:'E  /  Play the tape',
   run(){playing=.001;sound.click()}},
  {when:()=>at(door,TUNE.door)&&count()>=TUNE.need,text:'E  /  Go in to the light',
   run(){ending=ending||.001}},
  {when:()=>!bell.done&&!bell.held&&at(site.shack),text:'E  /  Take the bell',
   run(){bell.held=true;sound.click();say('Ring it in '+(TUNE.rings-bell.rings.length)+' places, far apart.')}},
  {when:()=>!lens.done&&!lens.held&&at(site.trawler),text:'E  /  Take the lens',
   run(){lens.held=true;lens.strain=0;say('Do not run with it.')}},
  {when:()=>!mast.done&&at(site.mast,TUNE.mast),text:'E  /  Offer the signal',run:tune},
  {when:()=>tape.made&&!tape.held&&!tape.done&&at(site.well),text:'E  /  Take the tape',
   run(){tape.held=true;sound.click()}},
  {when:()=>!tape.made&&at(site.well),text:'Hold E  /  Lower the camcorder',run(){holding=true}},
  {when:()=>bell.held&&!at(door,TUNE.door)&&!ctx.relays.some(r=>at(r,3.3)),text:'',run:ring}
 ]
 const ready=()=>act===3&&s&&!s.dead&&!s.top&&!playing
 const action=()=>{if(ready())for(const a of ACTIONS)if(a.when())return a;return null}

 // Capture phase: island.js also uses E at the tower door, and must not see a key spent here.
 addEventListener('keydown',e=>{
  if(ctx.inStack?.()||!s||menu?.open||e.ctrlKey||e.altKey||e.metaKey)return
  if(act===4){
   if(e.code==='Escape'||e.code==='KeyM')return
   e.preventDefault();e.stopPropagation()
   if(e.code==='Enter'&&cardUp){act=5;fade(card,'0');shared.lampFailed=false}
   return
  }
  if(e.code!=='KeyE'||e.repeat)return
  const a=action()
  if(a){e.stopPropagation();a.run()}
  else if(act===3&&playing)e.stopPropagation()   // or E at the door would climb the tower mid-tape
 },true)
 addEventListener('keyup',e=>{if(e.code==='KeyE')holding=false},true)
 addEventListener('blur',()=>{holding=false})

 function putBack(){
  if(bell.held||lens.held||tape.held)say('What you carried is back where it was.',3.2)
  bell.held=lens.held=tape.held=holding=false
  lens.strain=lowered=playing=ending=0
 }
 function carry(){
  // Lens: the seconds of running add up over the whole walk.
  if(!lens.held||s.dead||s.top||s.speed<=TUNE.runSpeed)return
  const before=lens.strain;lens.strain+=s.dt
  if(before<TUNE.warnAt&&lens.strain>=TUNE.warnAt){sound.sing();say('It is starting to sing. Walk.')}
  if(lens.strain>TUNE.crackAfter){
   lens.held=false;lens.strain=0;sound.crack()
   say('It cracked.');say('There was another in the hold.',3.2)
  }
 }
 function lower(){
  if(tape.made||!holding||s.dead||s.speed>TUNE.still||!at(site.well)){lowered=0;return}
  lowered+=s.dt
  if(lowered>=TUNE.lower){
   tape.made=tape.held=true;holding=false;lowered=0;sound.click()
   say('It touched something, and came up lighter.');say('Play it at the shack, or at the tower door.',3.2)
  }
 }
 function playback(){
  if(!playing)return
  playing+=s.dt
  if(playing>TUNE.line*(FOUND.length+1)){
   playing=0;tape.held=false;finish(tape,'The tape / It was your voice.')
  }
 }
 function goIn(){
  if(!ending)return
  if(!at(door,TUNE.door)||(s.speed>TUNE.still&&ending>.7)){ending=0;return say('Stay still.')}
  if(s.speed>TUNE.still&&ending>.4)return void(ending+=s.dt)   // let the last footstep settle
  if((ending+=s.dt)<TUNE.endStill)return
  act=4;t=0;ending=0;cardUp=false
  bell.held=lens.held=tape.held=false
  let best=0
  try{best=Number(localStorage.getItem('axiom.best'))||0}catch{}
  const time=s.elapsed,first=!(best>0&&best<=time)
  if(first)try{localStorage.setItem('axiom.best',time.toFixed(1))}catch{}
  put(card,'The lamp holds.\nNobody is at the door.\nThe camera is at the tideline, still recording.\n\n'+
   'TAPE  '+two(s.take)+'     TIME  '+clock(time)+(first?'     BEST YET':'     BEST  '+clock(best))+
   '\nERRANDS  '+count()+' / 4     DEATHS  '+deaths+'\n\nEnter to continue walking')
  fade(card,'1');sound.fail()
 }

 function hudText(){
  if(act===1)return s.elapsed>TUNE.hintAfter&&hintLeft>0&&!s.won&&!ctx.relays.some(r=>r.on)?
   'Make the signal on the sand.\nIt changes when you cross.':''
  if(act!==3)return ''
  const n=count(),out=n>=TUNE.need?['The light   '+bearing(door)]:['ERRANDS   '+n+' / '+TUNE.need]
  const short=bell.held?ringShort():0
  out.push('Bell   '+(bell.done?'DONE':!bell.held?bearing(site.shack):
   'ring '+(bell.rings.length+1)+' / '+TUNE.rings+'   '+(s.elapsed<ringEnds?'sounding':short>0?Math.ceil(short)+'m further':'E here')))
  out.push('Mast ['+TUNE.goal+']   '+(mast.done?'DONE':bearing(site.mast)))
  out.push('Lens   '+(lens.done?'DONE':lens.held?'walk   '+bearing(door):bearing(site.trawler)))
  out.push('Tape   '+(tape.done?'DONE':playing?'PLAY':tape.held?bearing(far(site.shack)<far(door)?site.shack:door):bearing(site.well)))
  const bag=(bell.held?'   ♪ bell':'')+(lens.held?'   ◇ lens':'')+(tape.held?'   ▭ tape':'')
  if(bag)out.push('',bag.trim())
  return out.join('\n')
 }
 function drawPrompt(){
  const a=action()
  const text=ending?'Hold still  /  '+Math.ceil(TUNE.endStill-ending)+' s':
   lowered?'Lowering  /  '+Math.ceil(TUNE.lower-lowered)+' s':a?a.text:''
  put(prompt,text)
  // The base prompt offers its own E at the door. Hide only that, never its notices.
  const hide=!!(text||playing)&&basePrompt?.textContent.startsWith('E  /')
  if(hide!==covered){covered=hide;document.body.classList.toggle('errand-e',hide)}
 }

 return {
  update(state){
   s=state
   const died=s.dead>0
   if(died&&!wasDead){deaths++;putBack()}
   if(s.take!==take){if(take&&!wasDead){deaths++;putBack()}take=s.take}
   wasDead=died

   if(act===1){
    if(s.won){act=2;t=0}
    else if(s.elapsed>TUNE.hintAfter)hintLeft-=s.dt
   }else if(act===2){
    const before=t;t+=s.dt
    if(before<TUNE.failAfter&&t>=TUNE.failAfter){shared.lampFailed=true;say('The lamp is failing.');sound.fail()}
    if(t>=TUNE.failAfter+TUNE.listAfter){
     act=3;say('Four things were left undone. Three would be enough.')
     ctx.record('The beacon / Caught, turned once, failed.')
    }
   }else if(act===3){
    carry();lower();playback();goIn()
    if(s.elapsed<drawUntil)shared.threat=max(shared.threat,TUNE.ringThreat)
   }else if(act===4){
    t+=s.dt;cardUp=t>5
    shared.safeUntil=max(shared.safeUntil||0,s.elapsed+5)   // nobody can fight behind a black card
   }
   speak()

   const live=act===3
   prop.bell.visible=live&&!bell.held&&!bell.done
   prop.lens.visible=live&&!lens.held&&!lens.done
   prop.tape.visible=live&&tape.made&&!tape.held&&!tape.done
   if(mast.done)prop.lamp.color.copy(prop.green)
   else if(live)prop.lamp.color.lerpColors(prop.dark,prop.amber,.55+.4*sin(s.elapsed*1.3))
   fade(tint,act===2&&t>=TUNE.failAfter&&t<TUNE.failAfter+TUNE.dimFor?'.8':lowered>1?'.5':'0')
   fade(fringe,!lens.held?'0':ctx.torch?.visible===false?'.25':'1')
   fade(film,playing&&playing<TUNE.line*(FOUND.length+.6)?'1':'0')
   for(let i=0;i<lines.length;i++)fade(lines[i],playing>.8+i*TUNE.line?'1':'0')
   drawPrompt()
   if((hudAt-=s.dt)<=0){hudAt=TUNE.hud;put(list,hudText())}
  }
 }
}
