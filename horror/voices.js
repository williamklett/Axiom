// The voices of the things that hunt you.
//   VOICES     a library of synthesised sounds, no files. Each is
//              (ac, dest, opts) => stop. It works on any BaseAudioContext, schedules
//              everything up front, ends by itself and disconnects itself. stop() fades in .1 s.
//              VOICES.x.params is {name:[default,least,most]}; .about says what it is.
//              Every voice also takes level (1), wait (seconds), seed (repeatable) and ended (a callback).
//   spatial    the distance and direction filter the game and soundboard.html both use
//   create     the director: finds the hunters in the scene and gives each its voice
//   play       play('deathRattle',{x,z,gain,...opts}) from any other module
//
// Tune by ear at /soundboard.html, then paste its JSON into the params below.
// Nothing here can kill, nothing here moves anything, and no other module's sound is touched.
const {sin,cos,PI,min,max,exp,tanh,hypot,floor,round,random}=Math
const TAU=2*PI
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
const lerp=(a,b,k)=>a+(b-a)*k

export const TUNE={
 volume:.5,             // everything here, after the compressor
 cap:12,                // sounds at once
 heads:12,              // metres within which a voice gets the full (costly) head model; past it, a plain pan
 reach:5,fall:1.6,      // loudness is half at `reach` metres
 far:30,close:6,        // the approach layer runs between these
 scan:.5,               // seconds between looks at the scene
 duck:.3,duckFor:2.6,   // under a stinger from score.js
 air:.012,airDip:.12,   // your own clothes and breath; what is left of them while the far figure is up
 sea:{from:.5,gap:[26,11]}
}

// ================================================================ THE KIT

const stores=new WeakMap() // per context: noise and rooms, made once
function store(ac,key,make){
 let s=stores.get(ac);if(!s)stores.set(ac,s=new Map())
 if(!s.has(key))s.set(key,make())
 return s.get(key)
}
const buffer=(ac,seconds,fill,channels=1)=>{
 const b=ac.createBuffer(channels,Math.ceil(seconds*ac.sampleRate),ac.sampleRate)
 for(let c=0;c<channels;c++)fill(b.getChannelData(c),ac.sampleRate,c)
 return b
}
const noiseOf=(ac,colour)=>store(ac,colour,()=>buffer(ac,4,d=>{
 let a=0,b=0,c=0
 for(let i=0;i<d.length;i++){
  const w=random()*2-1
  if(colour==='white')d[i]=w
  else if(colour==='pink'){a=.99765*a+w*.099;b=.963*b+w*.2965;c=.57*c+w*1.0527;d[i]=(a+b+c+w*.1848)*.22}
  else d[i]=(a=.996*a+w*.06)*1.6
 }
 // Close the loop: the last moments fade into what comes just before the first.
 const n=2000,m=d.length-n
 for(let i=0;i<n;i++){const k=i/n;d[m+i]=d[m+i]*Math.sqrt(1-k)+d[i]*Math.sqrt(k)}
 d.copyWithin(0,n) // so playback runs on from d[n]; the spare end is outside the loop
}))
const LOOP=ac=>4-2000/ac.sampleRate
// A synthesised space: noise that dies away and darkens as it dies. back: reversed.
const roomOf=(ac,seconds,dark,back)=>store(ac,`room ${seconds} ${dark} ${back}`,()=>buffer(ac,seconds,(d,sr)=>{
 let y=0;const n=d.length
 for(let i=0;i<n;i++){const u=i/n,k=lerp(.75,dark,Math.sqrt(u));y+=(random()*2-1-y)*k;d[i]=y*exp(-6.2*u)*min(1,i/(sr*.004))/Math.sqrt(k)*(1-u)}
 if(back)d.reverse()
},2))
// Filling a convolver costs the main thread several milliseconds, so they are kept and lent out.
const shelf=(ac,key)=>store(ac,'shelf '+key,()=>[])
function borrow(ac,seconds,dark,back){
 const spare=shelf(ac,`${seconds} ${dark} ${back}`).pop();if(spare)return spare
 const c=ac.createConvolver();c.buffer=roomOf(ac,seconds,dark,back);return c
}
function giveBack(ac,c,key,seconds){ // let what is left in it die away unheard first
 c.disconnect();if(ac.state!=='running')return
 const hole=store(ac,'hole',()=>{const g=ac.createGain();g.gain.value=0;g.connect(ac.destination);return g})
 c.connect(hole);setTimeout(()=>{c.disconnect();shelf(ac,key).push(c)},seconds*1000+200)
}
const curves={} // soft clipping, by drive
const clip=k=>curves[k]??=Float32Array.from({length:1025},(_,i)=>tanh((i/512-1)*k)/tanh(k))

// One sound under construction. Everything made through it dies with it.
function kit(ac,dest,o,dur,{fade=.03,low=22,rise=.006}={}){
 const t0=ac.currentTime+(ac.currentTime>0?.012:0)+(o.wait||0),sr=ac.sampleRate,made=[],sources=[],lent=[]
 let seed=o.seed|0
 const R=o.seed?()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}:random
 const add=(n,to)=>{made.push(n);for(const x of to)n.connect(x);return n}
 const gain=(v,...to)=>{const g=ac.createGain();g.gain.value=v;return add(g,to)}
 const filter=(type,f,q,...to)=>{const b=ac.createBiquadFilter();b.type=type;b.frequency.value=min(f,sr*.45);b.Q.value=q;return add(b,to)}
 const gate=gain(1,dest),env=gain(0,gate),out=filter('highpass',low,.6,env),level=o.level??1
 env.gain.setValueAtTime(0,t0);env.gain.linearRampToValueAtTime(level,t0+rise)
 env.gain.setValueAtTime(level,t0+dur-fade);env.gain.linearRampToValueAtTime(0,t0+dur)
 const source=(n,to,off)=>{add(n,to);off===undefined?n.start(t0):n.start(t0,off);n.stop(t0+dur);sources.push(n);return n}
 const K={ac,out,t0,sr,dur,R,gain,filter,
  between:(a,b)=>a+R()*(b-a),
  pan:(v,...to)=>{const p=ac.createStereoPanner();p.pan.value=clamp(v,-1,1);return add(p,to)},
  shaper:(k,...to)=>{const s=ac.createWaveShaper();s.curve=clip(k);return add(s,to)},
  delay:(v,...to)=>{const d=ac.createDelay(3);d.delayTime.value=v;return add(d,to)},
  room:(seconds,dark,level,to=out,back=false)=>{const c=borrow(ac,seconds,dark,back);c.connect(gain(level,to));lent.push([c,`${seconds} ${dark} ${back}`,seconds]);return c},
  noise:(colour,...to)=>{const n=ac.createBufferSource();n.buffer=noiseOf(ac,colour);n.loop=true;n.loopEnd=LOOP(ac);return source(n,to,R()*3.5)},
  // Samples written by hand: d is a Float32Array as long as the sound.
  draw:(fill,...to)=>{const n=ac.createBufferSource();n.buffer=buffer(ac,dur,d=>fill(d));return source(n,to)},
  // type: a wave's name, or the strengths of its harmonics.
  osc:(type,f,...to)=>{
   const n=ac.createOscillator();n.frequency.value=f
   if(typeof type==='string')n.type=type
   else n.setPeriodicWave(ac.createPeriodicWave(new Float32Array(type.length+1),Float32Array.from([0,...type])))
   return source(n,to)
  },
  // param through [[seconds,value],...]; and param wandering for as long as the sound lasts.
  line(p,points){p.setValueAtTime(points[0][1],t0);for(const [t,v] of points)p.linearRampToValueAtTime(v,t0+clamp(t,0,dur));return p},
  walk(p,centre,spread,rate=3){
   let v=0;p.setValueAtTime(centre,t0)
   for(let t=0;t<dur;){t+=(.6+.8*R())/rate;v=clamp(v*.7+(R()*2-1)*.75,-1,1);p.linearRampToValueAtTime(centre*(1+spread*v),t0+t)}
   return p
  },
  // A throat: parallel resonances that never sit still. [hertz, Q, loudness]
  throat(list,to,spread=.08,rate=4){
   const input=gain(1)
   for(const [f,q,g] of list){const b=filter('bandpass',f,q,gain(g,to));input.connect(b);K.walk(b.frequency,f,spread,rate)}
   return input
  },
  finish(){
   // A silent source that outlasts the rest tells us when to take it all apart.
   const c=ac.createConstantSource();c.offset.value=0;add(c,[gate]);c.start(t0);c.stop(t0+dur+.05)
   c.onended=()=>{for(const n of made)n.disconnect();for(const l of lent)giveBack(ac,...l);made.length=0;o.ended?.()}
   let stopped=false
   const stop=()=>{
    if(stopped)return;stopped=true
    const t=ac.currentTime;gate.gain.setTargetAtTime(0,t,.025)
    for(const s of [...sources,c])try{s.stop(t+(s===c?.2:.16))}catch{}
   }
   stop.end=t0+dur
   return stop
  }}
 return K
}

// ---- writing samples. Times are seconds from the start of the sound.
// A struck resonance. Starts at zero, so it never ticks unless asked to.
function ring(d,sr,t,f,decay,amp){
 if(f>sr*.45)return
 const w=TAU*f/sr,r=exp(-1/(decay*sr)),c=2*cos(w)*r,q=r*r,n=min(d.length,floor((t+decay*7)*sr))
 let a=0,b=sin(w)*r*amp
 for(let i=max(0,floor(t*sr));i<n;i++){d[i]+=a;const y=c*b-q*a;a=b;b=y}
}
// A puff of noise between lo and hi hertz.
function puff(d,sr,R,t,attack,decay,amp,lo,hi){
 const h=1-exp(-TAU*hi/sr),l=1-exp(-TAU*lo/sr),n=min(d.length,floor((t+attack+decay*6)*sr)),i0=max(0,floor(t*sr)),A=max(1,attack*sr),k=exp(-1/(decay*sr))
 let x=0,y=0,z=0,e=1
 for(let i=i0;i<n;i++){
  x+=(R()*2-1-x)*h;z+=(x-z)*h;y+=(z-y)*l
  const g=i-i0<A?(i-i0)/A:(e*=k)
  d[i]+=(z-y)*g*amp
 }
}
// A bubble or an opening cavity: a tone that slides from f to f2.
function blip(d,sr,t,f,f2,time,amp){
 const i0=max(0,floor(t*sr)),n=min(d.length-i0,floor(time*sr)),k=(f2/f)**(1/n);let p=0,w=TAU*f/sr
 for(let i=0;i<n;i++){const u=i/n;p+=w;w*=k;d[i0+i]+=sin(p)*amp*sin(PI*min(1,u*5)/2)*(1-u)**2}
}
// One closing of the vocal folds: a push, a snap, a little air.
function glottis(d,sr,R,t,amp,len=.0045,air=.3){
 const i0=max(0,floor(t*sr)),n=floor(len*sr)
 for(let i=0;i<n*2&&i0+i<d.length;i++){
  const u=i/n,push=u<.6?sin(PI*u/1.2):0,snap=u>=.6?-1.5*exp(-(u-.6)*9):0
  d[i0+i]+=amp*(push+snap+air*(R()*2-1)*exp(-u*2.5))
 }
}
// Stick, slip, stick: pulses at rate(u) for `time` seconds, uneven by `rough`.
function slip(d,sr,R,t,time,rate,amp,rough){
 const n=floor(sr*.0016)
 for(let q=0;q<time;){
  const u=q/time,i0=floor((t+q)*sr),a=amp*sin(PI*clamp(u))**.6*(1-rough*.7*R())
  for(let i=0;i<n&&i0+i<d.length;i++){const v=i/n;d[i0+i]+=a*(v<.15?v/.15:1-(v-.15)/.85*1.7)*(1-v)}
  q+=1/max(8,rate(u))*(1+rough*(R()-.5))
 }
}
// One breath. inward: drawn, so it brightens and stops short. tone: how much voice is in it.
function breath(K,t,len,inward,{level=1,size=1,rasp=.4,tone=0,pitch=92,to=K.out,same=false}={}){
 const {gain,filter,noise,t0,R}=K,g=gain(0,to),shake=gain(1,g),s=size*(same?1:.92+R()*.16)
 const at=t0+t,peak=inward?.72:.18,src=gain(1)
 for(const [f,q,a] of [[590,3,1.5],[1420,4.5,1.7],[2650,4.5,1.35],[4700,1.6,.5]]){
  const b=filter('bandpass',f/s,q,gain(a,shake));src.connect(b)
  b.frequency.setValueAtTime(f/s*(inward?.78:1.12),at);b.frequency.linearRampToValueAtTime(f/s*(inward?1.22:.76),at+len)
 }
 src.connect(filter('bandpass',215/s,1.4,gain(.42,shake)))
 noise('pink',src)
 if(rasp)noise('white',filter('lowpass',26,.9,gain(rasp*9,shake.gain)))
 if(tone)K.draw(d=>{for(let q=t;q<t+len;q+=(1+.1*(R()-.5))/(pitch*(1-.12*(q-t)/len)))glottis(d,K.sr,R,q,.7*sin(PI*clamp((q-t)/len)),.003,.15)},gain(tone,src))
 const p=g.gain;p.setValueAtTime(0,at)
 if(inward){p.linearRampToValueAtTime(level*.35,at+len*.25);p.linearRampToValueAtTime(level,at+len*peak);p.linearRampToValueAtTime(level*.5,at+len*.94);p.linearRampToValueAtTime(0,at+len)}
 else{p.linearRampToValueAtTime(level,at+len*peak);p.linearRampToValueAtTime(level*.42,at+len*.55);p.linearRampToValueAtTime(0,at+len)}
}
// One bare wet foot, taking its time to let go of the floor.
function foot(d,sr,R,t,amp,wet,weight){
 const v=.85+.3*R()
 ring(d,sr,t,74*v,.045,.95*amp*weight);ring(d,sr,t,131*v,.026,.5*amp*weight);puff(d,sr,R,t,.002,.018,1.6*amp,120,900)
 const toe=t+.028+.022*R();puff(d,sr,R,toe,.0015,.013,2.6*amp,700,4200);puff(d,sr,R,toe+.004,.002,.03,1.1*amp,300,1500)
 if(!wet)return
 puff(d,sr,R,toe+.05,.03,.03,1.2*amp*wet,1400,5200)
 for(let i=0,n=3+6*wet;i<n;i++){const f=350+900*R();blip(d,sr,toe+.06+.13*R(),f,f*(1.4+R()),.012+.02*R(),.3*amp*wet*R())}
 for(let i=0,n=5*wet;i<n;i++)ring(d,sr,toe+.1+.24*R(),1800+2900*R(),.004,.12*amp*wet*R())
}
// Glottal pulses whose pitch falls and wanders like a sentence. Vowels for them to pass through.
const VOWELS=[[730,1090,2440],[530,1840,2480],[390,1990,2550],[570,840,2410],[440,1020,2240],[660,1720,2410],[300,870,2240],[490,1350,1690]]
function babble(K,time,rate){
 const out=[];let t=.05,phrase=.05,left=0
 while(t<time-.12){
  if(left--<=0){if(out.length)t+=K.between(.16,.5);left=2+floor(K.R()*5);phrase=t}
  const l=K.between(.6,1.45)/rate;if(t+l>time)break
  out.push({t,l:l*.84,v:VOWELS[floor(K.R()*VOWELS.length)],a:K.between(.5,1)*(left<=0?.7:1),hiss:K.R()<.55,since:t-phrase});t+=l
 }
 return out
}
function mouth(K,words,to,shift=1){ // formants that jump from vowel to vowel
 const input=K.gain(1)
 ;[[7,1],[10,.62],[11,.34]].forEach(([q,g],n)=>{
  const b=K.filter('bandpass',500*(n+1),q,K.gain(g,to));input.connect(b);const f=b.frequency
  f.setValueAtTime(VOWELS[0][n]*shift,K.t0)
  for(const w of words){f.linearRampToValueAtTime(w.v[n]*shift*(1+.12*(K.R()-.5)),K.t0+w.t+w.l*.35);f.linearRampToValueAtTime(w.v[n]*shift*(1+.2*(K.R()-.5)),K.t0+w.t+w.l)}
 })
 return input
}
function talk(K,words,p,floorLevel=0){ // loudness, one swell to a syllable
 p.setValueAtTime(0,K.t0)
 for(const w of words){p.linearRampToValueAtTime(floorLevel,K.t0+w.t);p.linearRampToValueAtTime(w.a,K.t0+w.t+w.l*.25);p.linearRampToValueAtTime(w.a*.7,K.t0+w.t+w.l*.7);p.linearRampToValueAtTime(floorLevel,K.t0+w.t+w.l)}
 const z=words.at(-1);if(z)p.linearRampToValueAtTime(0,K.t0+z.t+z.l+.12)
}

// ============================================================== THE VOICES

export const VOICES={}
// trim makes every voice about equally loud at level 1; measured, not guessed.
function voice(name,about,trim,params,build){
 const recipe=(ac,dest,opts={})=>{
  const o={};for(const k in params)o[k]=params[k][0]
  for(const k in opts)if(opts[k]!==undefined)o[k]=opts[k]
  o.level=(opts.level??1)*trim
  return build(o,ac,dest)
 }
 recipe.params=params;recipe.about=about
 VOICES[name]=recipe
}

voice('deathRattle','A slow croak from an open throat, each fold of it separate.',1.1,
 {pitch:[27,12,60],rough:[.4,0,1],size:[1,.6,1.6],wet:[.5,0,1],dur:[3.2,1,7]},(o,ac,dest)=>{
 const K=kit(ac,dest,o,o.dur+.4),{R,sr,out,gain,shaper,filter}=K,room=K.room(.7,.3,.22)
 const bus=gain(1,out,room),hot=shaper(2.2,gain(.62,bus))
 const throat=K.throat([[590/o.size,8,1.5],[1060/o.size,10,1.25],[2380/o.size,11,.8],[3350/o.size,10,.4]],hot,.13,5)
 const chest=filter('lowpass',170,.9,gain(.5,hot))
 let drift=0,flip=0,rest=0
 K.draw(d=>{
  for(let t=.03;t<o.dur;){
   const u=t/o.dur
   drift=clamp(drift*.93+(R()-.5)*.3,-.45,.45)
   const f=o.pitch*(1.55-.95*u**.7)*(1+drift*o.rough),swell=min(1,u*7+.25)*(1-u**5)
   // Every second pulse is weaker, and now and then the throat catches.
   flip=!flip;if(rest<=0&&R()<.036*o.rough)rest=.09+R()*.16
   if(rest<=0)glottis(d,sr,R,t,swell*(flip?1:lerp(1,.45,o.rough))*(.7+.3*R()),.0036+.002*u,.35)
   const step=(1+o.rough*.5*(R()-.5))/f;rest-=step;t+=step
  }
 },throat,chest)
 K.draw(d=>{ // spit
  for(let t=.1;t<o.dur;t+=-Math.log(R()+.001)/(26*o.wet+.1)){const f=K.between(320,1000);blip(d,sr,t,f,f*K.between(1.3,2.1),K.between(.012,.04),.09*R()*o.wet)}
 },bus)
 const air=gain(0,throat);K.noise('pink',air);K.line(air.gain,[[0,0],[.3,.06],[o.dur*.8,.09],[o.dur+.2,0]])
 return K.finish()
})

voice('wetBreathClose','Breathing with something in the way, inches off.',0.56,
 {period:[2.7,1.2,5],wet:[.6,0,1],rasp:[.5,0,1],size:[1.1,.6,1.8],tone:[.35,0,1],dur:[5.4,1.5,14]},(o,ac,dest)=>{
 const K=kit(ac,dest,o,o.dur+.1,{fade:.25}),{R,sr,out}=K,spit=[]
 for(let t=.05;t<o.dur-.5;t+=o.period*K.between(.93,1.09)){
  const i=min(o.period*.36,o.dur-t),e=min(o.period*.46,o.dur-t-o.period*.42)
  breath(K,t,i,true,{level:.8,size:o.size,rasp:o.rasp});spit.push([t+i*.6,.4],[t+i+.03,1])
  if(e>.2){breath(K,t+o.period*.42,e,false,{size:o.size*1.06,rasp:o.rasp*1.2,tone:.5*o.tone,pitch:74});spit.push([t+o.period*.5,.8],[t+o.period*.78,.6])}
 }
 K.draw(d=>{for(const [t,a] of spit)for(let k=0;k<7*o.wet;k++){
  const q=t+R()*.22,f=K.between(700,2600)
  if(R()<.5)ring(d,sr,q,f,.003,.22*a*R());else blip(d,sr,q,f*.5,f*.9,.018,.16*a*R())
 }},out)
 return K.finish()
})

voice('breathThroughCloth','Wet cloth drawn against a mouth, and let go.',0.48,
 {period:[3.6,1.6,7],wet:[.5,0,1],size:[1.35,.8,2],dur:[7.2,2,14]},(o,ac,dest)=>{
 const K=kit(ac,dest,o,o.dur+.1,{fade:.3}),{R,sr,out,gain,filter}=K,cloth=filter('lowpass',1150,.8,out,K.room(1.1,.2,.18)),pulls=[]
 for(let t=.05;t<o.dur-.8;t+=o.period*K.between(.94,1.1)){
  const i=min(o.period*.4,o.dur-t);pulls.push(t+i)
  breath(K,t,i,true,{level:1.25,size:o.size,rasp:.25,to:cloth})
  const e=min(o.period*.42,o.dur-t-o.period*.5)
  if(e>.3)breath(K,t+o.period*.5,e,false,{level:.95,size:o.size*1.1,rasp:.95,to:cloth,tone:.18,pitch:58})
 }
 K.draw(d=>{for(const t of pulls){ // the sheet arrives in the mouth: a small stop, then it peels
  puff(d,sr,R,t-.02,.012,.03,1.5,60,420);ring(d,sr,t-.01,96,.03,.4)
  for(let k=0;k<9*o.wet;k++)blip(d,sr,t+.09+R()*.25,K.between(420,900),K.between(900,1700),.02,.13*R())
 }},cloth,gain(.25,out))
 return K.finish()
})

voice('jointCrack','Knuckles, then the things behind knuckles.',0.62,
 {count:[6,1,16],spread:[1.5,.1,4],size:[1,.5,2.2],gristle:[.5,0,1]},(o,ac,dest)=>{
 const n=max(1,round(o.count)),K=kit(ac,dest,o,o.spread+.75),{R,sr,out}=K
 const at=Array.from({length:n},(_,i)=>.06+o.spread*(n>1?(i/(n-1))**.8:0)*(1-.08*R())).sort((a,b)=>a-b)
 K.draw(d=>at.forEach((t,i)=>{
  const big=(.55+.45*R())*(i===n-1?1.15:1),s=o.size*K.between(.8,1.25)
  for(let k=0,q=t,m=2+floor(R()*4);k<m;k++,q+=K.between(.002,.013)){
   const a=big*(k===0?1:.75*R())
   ring(d,sr,q,1150/s*K.between(.85,1.2),.0042*s,.85*a);ring(d,sr,q,2450/s*K.between(.85,1.2),.0026*s,.7*a)
   ring(d,sr,q,4700/s*K.between(.85,1.2),.0014,.55*a);puff(d,sr,R,q,.0002,.0011,1.2*a,1500,9000)
  }
  ring(d,sr,t,215/s,.016*s,.5*big);ring(d,sr,t+.001,128/s,.022*s,.3*big)
 }),K.shaper(2.4,out,K.room(.9,.35,.2)))
 // Tendon riding over bone on the way to the next one.
 if(o.gristle)K.draw(d=>{for(const t of at)slip(d,sr,R,max(0,t-.2),.19,u=>30+90*u*u,.5*o.gristle*R(),.7)},K.throat([[430/o.size,7,.8],[1300/o.size,9,.6]],out,.1,8))
 return K.finish()
})

voice('hairDrag','Long wet hair pulled over a floor, a handful at a time.',0.51,
 {pull:[1.15,.4,3],wet:[.6,0,1],weight:[.5,0,1],dur:[4.2,1,12]},(o,ac,dest)=>{
 const K=kit(ac,dest,o,o.dur+.1,{fade:.15}),{R,sr,out,gain,filter}=K
 // Slow start, a rush, a stop: the shape of an arm reaching and hauling.
 const pulls=[];for(let t=.05;t<o.dur-.2;){const l=o.pull*K.between(.75,1.3);pulls.push([t,l*.72,K.between(.65,1)]);t+=l}
 const haul=t=>{for(const [a,l,k] of pulls)if(t>=a&&t<a+l)return k*sin(PI*((t-a)/l)**1.7)**1.3;return 0}
 K.draw(d=>{
  for(let t=0;t<o.dur;t+=-Math.log(R()+1e-3)/1300){
   const h=haul(t);if(R()>h)continue
   ring(d,sr,t,lerp(1900,7800,R()**1.4)*(.75+.35*h),K.between(.0005,.0032),(.05+1.5*R()**7)*h)
  }
  for(const [a,l,k] of pulls){ // strands that stuck, letting go
   // Each clump squeaks along the boards, catches, and snaps free.
   for(let i=0;i<18*o.wet;i++){const f=K.between(620,1700),q=a+l*K.between(.2,1);blip(d,sr,q,f,f*K.between(1.15,1.6),K.between(.012,.05),.24*k*R());if(R()<.4)puff(d,sr,R,q,.0003,.0025,.9*k*R(),1800,8000)}
   puff(d,sr,R,a+l*.96,.01,.04,.7*k*o.weight,90,700)
  }
 },K.shaper(1.4,gain(.7,out)))
 const slide=gain(0,out);slide.gain.setValueCurveAtTime(Float32Array.from({length:128},(_,i)=>haul(i/127*o.dur)),K.t0,o.dur)
 const wet=filter('bandpass',2300,.7,gain(.42,slide));K.walk(wet.frequency,2300,.35,7)
 K.noise('pink',wet,filter('bandpass',310,1.6,gain(.8*o.weight,slide)))
 return K.finish()
})

voice('childHum','Three notes, one voice, a little flat. The last one sags.',0.26,
 {note:[392,220,620],flat:[34,0,140],slow:[1,.6,2.4],air:[.5,0,1],distance:[.4,0,1]},(o,ac,dest)=>{
 const L=[.12,.62,1.1].map(v=>v*o.slow),len=[.44,.42,1.35].map(v=>v*o.slow),K=kit(ac,dest,o,L[2]+len[2]+1.6,{fade:.5}),{R,out,gain,filter,t0}=K
 const mix=gain(1,gain(1-.6*o.distance,out),K.room(1.9,.22,.5+.8*o.distance))
 // Mouth shut: one low resonance, a nose, and nothing much above.
 const nose=K.throat([[330,1.6,1],[1080,5,.3],[2300,6,.12]],mix,.05,3),hum=gain(0,nose,filter('lowpass',620,.5,gain(.55,mix)))
 const f=K.osc([1,.42,.3,.13,.1,.05,.04,.03],o.note,hum).frequency
 const wobble=gain(o.note*.008,f);K.osc('sine',5.1+R()*.5,wobble);K.walk(wobble.gain,o.note*.008,.9,2)
 const cents=c=>2**(c/1200),g=hum.gain;g.setValueAtTime(0,t0)
 ;[1,.8409,1.1225].forEach((r,i)=>{
  const p=o.note*r*cents(-o.flat*(1+.35*i)+K.between(-9,9)),a=t0+L[i],b=a+len[i]
  f.setValueAtTime(p*cents(i?0:-130),a-.001);f.linearRampToValueAtTime(p*cents(K.between(6,16)),a+.09);f.linearRampToValueAtTime(p,a+.17)
  g.setValueAtTime(i?.12:0,a);g.linearRampToValueAtTime(.62+.1*R(),a+.09);g.linearRampToValueAtTime(.45,b-.09)
  if(i<2)g.linearRampToValueAtTime(.12,min(b+.02,t0+L[i+1]-.002))
  else{f.setValueAtTime(p,b-.75*o.slow);f.linearRampToValueAtTime(p*cents(-58),b);g.linearRampToValueAtTime(0,b+.1)}
 })
 const air=gain(0,nose,gain(.5,mix));K.noise('pink',filter('bandpass',1500,.7,air))
 K.line(air.gain,[[0,0],[L[0],.05*o.air],[L[2]+len[2]*.8,.07*o.air],[L[2]+len[2]+.1,0]])
 breath(K,L[2]+len[2]+.25,.42,true,{level:.22*o.air,size:.62,rasp:.15,to:mix})
 return K.finish()
})

voice('rubberCreak','Oilskin bending where an elbow should not be.',2.3,
 {tense:[.35,0,1],rough:[.4,0,1],size:[1,.6,1.8],dur:[1.8,.4,6]},(o,ac,dest)=>{
 const K=kit(ac,dest,o,o.dur+.25),{R,sr,out,gain,filter}=K,bus=gain(1,out,K.room(.5,.3,.1))
 const skin=K.throat([[330/o.size,5,1.2],[790/o.size,8,1],[1640/o.size,9,.8],[2900/o.size,7,.4]],K.shaper(1.8,gain(.7,bus)),.22,7),bends=[]
 for(let t=.04;t<o.dur-.12;){const l=min(K.between(.14,.62)*(1-.45*o.tense),o.dur-t);bends.push([t,l]);t+=l+K.between(.03,.32)*(1.2-o.tense)}
 K.draw(d=>{for(const [t,l] of bends){
  const a=lerp(26,70,o.tense)*K.between(.7,1.4),b=a*K.between(1.5,3.4),up=R()<.62
  slip(d,sr,R,t,l,u=>lerp(a,b,up?u*u:1-u)*(1+.12*sin(u*21)),K.between(.5,1),.25+.6*o.rough)
 }},skin)
 // Now and then the fold drags fast enough to sing.
 for(const [t,l] of bends)if(l>.16&&R()<.45+.4*o.tense){
  const shake=gain(1,skin,gain(.25,bus)),g=gain(0,shake),f=K.between(330,560)/o.size,w=K.osc([1,.7,.5,.42,.3,.24,.18,.12],f,g).frequency,a=K.t0+t+l*.15,e=K.t0+t+l
  w.setValueAtTime(f,a);w.linearRampToValueAtTime(f*K.between(1.25,1.7),a+(e-a)*.7);w.linearRampToValueAtTime(f*K.between(.8,1.1),e)
  g.gain.setValueAtTime(0,a);g.gain.linearRampToValueAtTime(.16,a+(e-a)*.4);g.gain.linearRampToValueAtTime(0,e)
  K.noise('white',filter('lowpass',70,.8,gain(5,shake.gain)))
 }
 const rub=gain(0,bus),cloth=filter('bandpass',2600,.8,rub);K.walk(cloth.frequency,2600,.3,8);K.noise('pink',cloth)
 K.line(rub.gain,[[0,0],...bends.flatMap(([t,l])=>[[t,.01],[t+l*.5,.1],[t+l,.01]]),[o.dur+.1,0]])
 return K.finish()
})

voice('suckerPeel','Suckers letting go one after another, faster toward the tip.',0.52,
 {count:[12,1,30],speed:[1,.4,3],size:[1,.5,2],wet:[.6,0,1]},(o,ac,dest)=>{
 let q=.05;const n=max(1,round(o.count)),at=[],K0=o.seed?null:random
 for(let i=0;i<n;i++){at.push(q);q+=lerp(.2,.045,(i/max(1,n-1))**.7)/o.speed*(.6+.8*(K0?K0():(i*.618)%1))}
 const K=kit(ac,dest,o,q+.4),{R,sr,out}=K
 K.draw(d=>at.forEach((t,i)=>{
  const s=o.size*lerp(1.25,.55,i/n)*K.between(.8,1.2),a=K.between(.55,1),grip=.03+.05*R()*s
  // The skin stretches, thread by thread; the seal opens; the wet closes behind it.
  for(let k=0;k<26*o.wet;k++){const u=R()**.45;ring(d,sr,t-grip*(1-u),K.between(1600,5200),.0009,.17*a*u)}
  blip(d,sr,t,330/s,1350/s*K.between(.8,1.3),.021*s+.007,1.05*a);blip(d,sr,t+.002,760/s,2500/s,.012*s,.42*a)
  puff(d,sr,R,t,.0008,.0045,1.6*a,500,5200);ring(d,sr,t+.001,150/s,.014,.35*a)
  puff(d,sr,R,t+.014,.008,.02*s,.8*a*o.wet,900,3600)
 }),out,K.room(.4,.35,.09))
 return K.finish()
})

voice('throatClick','A click at the back of the throat, where a word would start.',0.57,
 {count:[3,1,9],gap:[.34,.08,1.2],size:[1,.6,1.8],creak:[.6,0,1]},(o,ac,dest)=>{
 const n=max(1,round(o.count)),K=kit(ac,dest,o,n*o.gap*1.25+.5),{R,sr,out}=K,at=[]
 for(let i=0,t=.05;i<n;i++){at.push(t);t+=o.gap*K.between(.55,1.25)}
 const bus=K.gain(1,out,K.room(.6,.3,.16))
 K.draw(d=>at.forEach((t,i)=>{
  const s=o.size*K.between(.9,1.12),a=K.between(.65,1)
  ring(d,sr,t,520/s,.011,a);ring(d,sr,t,1280/s,.0065,.85*a);ring(d,sr,t+.0006,2700/s,.0028,.5*a);puff(d,sr,R,t,.0003,.002,1.4*a,600,6000)
  blip(d,sr,t+.012,300/s,620/s,.03,.3*a)
 }),K.shaper(2.2,bus))
 if(o.creak)K.draw(d=>at.forEach((t,i)=>{for(let k=0,q=t+.05;k<(i===n-1?9:3);k++){glottis(d,sr,R,q,.8*o.creak*(1-k/10)*(.6+.4*R()),.004,.3);q+=.026+.004*k+.012*R()}}),
  K.throat([[610/o.size,8,1.1],[1150/o.size,9,.8],[2500/o.size,9,.4]],bus))
 return K.finish()
})

voice('knockOnWood','Knuckles on an old door, unhurried.',0.44,
 {count:[3,1,7],gap:[.62,.15,1.6],size:[1,.6,1.8],hollow:[.5,0,1]},(o,ac,dest)=>{
 const n=max(1,round(o.count)),K=kit(ac,dest,o,n*o.gap+1.7,{fade:.4}),{R,sr,out}=K
 K.draw(d=>{for(let i=0;i<n;i++){
  const t=.05+i*o.gap+(i?K.between(-.02,.03):0),a=[.85,.8,1][i%3]*K.between(.92,1),s=o.size*K.between(.98,1.02)
  for(const [f,dec,g] of [[92,.09,.75*o.hollow+.2],[171,.062,.9],[294,.046,.62],[431,.034,.45],[688,.02,.34],[1130,.011,.26],[1920,.005,.2]])ring(d,sr,t,f/s,dec*s,g*a*.8)
  puff(d,sr,R,t,.0004,.003,1.5*a,300,4200)
  puff(d,sr,R,t+.03,.002,.012,.25*a,200,1800) // the door against its frame
 }},out,K.room(1.6,.16,.3))
 return K.finish()
})

voice('knockOnNothing','A knock with no door: the echo comes first.',0.44,
 {count:[3,1,6],gap:[.95,.5,2],depth:[44,28,70],before:[.6,.2,1]},(o,ac,dest)=>{
 const n=max(1,round(o.count)),lead=.75*o.before,K=kit(ac,dest,o,lead+n*o.gap+.9,{fade:.3}),{R,sr,out,filter}=K
 const at=Array.from({length:n},(_,i)=>lead+i*o.gap)
 K.draw(d=>{ // a room swelling backwards into each blow, then shut off by it
  let x=0,y=0,l=0
  for(const t of at){
   const i1=floor(t*sr),i0=max(0,floor((t-min(o.gap*.8,lead))*sr))
   for(let i=i0;i<i1;i++){const u=(i-i0)/(i1-i0),k=.02+.12*u;x+=(R()*2-1-x)*k;y+=(x-y)*k;l+=(y-l)*.008;d[i]+=(y-l)*4.2*exp(-5.2*(1-u))*min(1,(i1-i)/(sr*.002))}
  }
 },out)
 K.draw(d=>{for(const t of at){
  ring(d,sr,t,o.depth*1.5,.05,.55);ring(d,sr,t,o.depth,.16,1);ring(d,sr,t+.002,o.depth*2.72,.03,.4)
  puff(d,sr,R,t,.0006,.004,1.1,150,1500);ring(d,sr,t,1900,.0016,.22)
 }},K.shaper(1.6,out))
 return K.finish()
})

voice('barefootStep','One bare foot, wet.',0.53,
{wet:[.6,0,1],weight:[.8,0,1.6]},(o,ac,dest)=>{
 const K=kit(ac,dest,o,.45),{R,sr,out}=K
 K.draw(d=>foot(d,sr,R,.012,1,o.wet,o.weight),out,K.room(.35,.4,.07))
 return K.finish()
})

voice('barefootWetRun','Two quick steps and a gap. Not how anyone runs.',0.48,
 {speed:[3.9,1.5,7],limp:[1,0,1],wet:[.7,0,1],weight:[.8,0,1.6],dur:[3,.8,8]},(o,ac,dest)=>{
 const K=kit(ac,dest,o,o.dur+.4),{R,sr,out}=K
 K.draw(d=>{for(let t=.03,i=0;t<o.dur;i++){
  foot(d,sr,R,t,[1,.72,.84][i%3]*K.between(.85,1),o.wet,o.weight)
  t+=lerp(.95,[.7,.7,1.45][i%3],o.limp)/o.speed*K.between(.97,1.03)
 }},out,K.room(.5,.35,.1))
 return K.finish()
})

voice('heavyBodyDrag','Something with no help from its legs, one haul at a time.',0.37,
 {pull:[1.7,.7,4],weight:[1,.3,1.6],grit:[.5,0,1],dur:[5.2,1.5,12]},(o,ac,dest)=>{
 const K=kit(ac,dest,o,o.dur+.5,{fade:.2}),{R,sr,out,gain,filter}=K,pulls=[]
 for(let t=.06;t<o.dur-.5;){const l=o.pull*K.between(.8,1.2);pulls.push([t,l*.62,K.between(.75,1)]);t+=l}
 const haul=t=>{for(const [a,l,k] of pulls)if(t>=a&&t<a+l){const u=(t-a)/l;return k*min(1,u*5)*(1-u**4)*(.42+.58*max(0,sin(u*(26+5*k)+2*sin(u*9)))**.6)}return 0}
 const slide=gain(0,out);slide.gain.setValueCurveAtTime(Float32Array.from({length:640},(_,i)=>haul(i/639*o.dur)),K.t0,o.dur)
 const low=filter('bandpass',135,1.1,gain(1.1*o.weight,slide)),cloth=filter('bandpass',720,1.1,gain(1.5,slide));K.walk(low.frequency,135,.35,9);K.walk(cloth.frequency,720,.4,6)
 K.noise('brown',low);K.noise('pink',cloth)
 K.draw(d=>{
  for(let t=0;t<o.dur;t+=-Math.log(R()+1e-3)/(520*o.grit+1)){const h=haul(t);if(h>R())ring(d,sr,t,K.between(450,3200),K.between(.0008,.006),1.1*h*R()**4)}
  for(const [a,l,k] of pulls){ // it lands, and settles
   ring(d,sr,a+l,49,.1,.95*k*o.weight);ring(d,sr,a+l+.004,83,.055,.6*k*o.weight);puff(d,sr,R,a+l,.003,.035,1.9*k,60,650)
   puff(d,sr,R,a+l+.07,.01,.03,.6*k,300,2400);ring(d,sr,a+l+.15,61,.05,.35*k*o.weight)
  }
 },out,K.room(.8,.2,.12))
 return K.finish()
})

voice('deepCall','Very large, very far down. You feel the beat before the note.',0.28,
 {pitch:[27,20,40],beat:[.31,.05,1.5],groan:[.5,0,1.4],open:[.5,0,1],dur:[9,4,18]},(o,ac,dest)=>{
 const tail=3,K=kit(ac,dest,o,o.dur+tail,{fade:1.2,low:12}),{gain,filter,out,R,t0}=K,f=o.pitch,D=o.dur
 const water=K.room(3.2,.05,.55),swell=gain(0,out),far=gain(0,out,water)
 K.line(swell.gain,[[0,0],[D*.12,.35],[D*.34,1],[D*.6,.8],[D*.85,.35],[D+.8,0]])
 // The floor: two notes a fraction of a hertz apart, bent just enough to be heard on small speakers.
 const warm=K.shaper(1.7,filter('lowpass',95,.7,gain(.85,swell)))
 const bend=p=>K.line(p,[[0,p.value*.86],[D*.2,p.value],[D*.65,p.value*1.02],[D+1,p.value*.8]])
 for(const [m,g] of [[1,.5],[2,.12]]){const a=K.osc('sine',f*m,gain(g,warm)),b=K.osc('sine',f*m+o.beat*m,gain(g*.8,warm));bend(a.frequency);bend(b.frequency)}
 // The groan, an octave and a fifth up, through a mouth the size of a boat.
 const mouthful=gain(0,filter('lowpass',900,.6,far)),lip=[[118,3,1.1],[250,5,.85],[455,7,.45],[760,8,.16]].map(([hz,q,g])=>[filter('bandpass',hz,q,gain(g,mouthful)),hz])
 const rough=K.shaper(2.6,gain(2.6,...lip.map(l=>l[0]))),wobble=gain(38),slow=gain(26);K.noise('white',filter('lowpass',5,.8,wobble));K.osc('sine',.43+R()*.2,slow)
 for(const [m,g] of [[3,.5],[3*1.006,.4],[6.02,.16]]){const a=K.osc([1,.62,.5,.36,.3,.22,.2,.15,.12,.1],f*m,gain(g,rough));bend(a.frequency);wobble.connect(a.detune);slow.connect(a.detune)}
 for(const [b,hz] of lip)K.line(b.frequency,[[0,hz*.72],[D*.3,hz*.8],[D*.55,hz*(1+.7*o.open)],[D*.95,hz*.66]])
 far.gain.value=1
 K.line(mouthful.gain,[[0,0],[D*.24,0],[D*.4,.55*o.groan],[D*.57,1*o.groan],[D*.74,.5*o.groan],[D*.96,0]])
 const silt=filter('lowpass',120,.8,gain(.5,swell));K.noise('brown',silt)
 return K.finish()
})

voice('whaleInverted','A whale call turned inside out: it swells from its own echo and is cut off.',0.96,
 {pitch:[520,240,900],fall:[1.5,.3,2.6],rough:[.4,0,1],dur:[4.6,2,9]},(o,ac,dest)=>{
 const K=kit(ac,dest,o,o.dur,{fade:.02}),{gain,filter,out,R,t0}=K,D=o.dur-1.6
 const back=K.room(1.6,.12,1.15,out,true),call=gain(0,back,K.delay(1.58,gain(.5,out)))
 // Down where a whale goes up; then it cracks upward into nothing.
 const path=[[0,1],[D*.3,.86],[D*.62,2**-o.fall],[D*.84,2**-o.fall*1.06],[D,1.5]].map(([t,k])=>[t,o.pitch*k])
 const body=K.throat([[420,3,1],[980,5,.6],[1900,6,.3]],call,.15,3),index=gain(0)
 for(const [m,g] of [[1,.6],[1.007,.35]]){
  const c=K.osc([1,.5,.34,.2,.14,.08],o.pitch,gain(g,body));K.line(c.frequency,path.map(([t,v])=>[t,v*m]));index.connect(c.frequency)
 }
 const mod=K.osc('sine',o.pitch*.5,index);K.line(mod.frequency,path.map(([t,v])=>[t,v*.503]))
 const shake=gain(o.pitch*2.2*o.rough,index.gain);K.noise('white',filter('lowpass',9,.8,shake));index.gain.value=o.pitch*.22*o.rough
 K.line(call.gain,[[0,0],[D*.2,.06],[D*.6,.35],[D*.9,.8],[D-.04,1],[D,0]])
 const under=gain(0,call);K.noise('pink',filter('bandpass',700,1.2,under));K.line(under.gain,[[0,.05],[D,.3]])
 // The reversed room runs ahead of the call; they reach the end together and stop dead.
 K.draw(d=>puff(d,K.sr,R,o.dur-.09,.002,.012,.5,80,900),gain(.6,out))
 return K.finish()
})

voice('chainCreak','A chain taking weight, and the hook it hangs from.',0.59,
 {swing:[2.3,.8,5],weight:[1,.5,2],rust:[.6,0,1],dur:[4.8,1.5,14]},(o,ac,dest)=>{
 const K=kit(ac,dest,o,o.dur+1.2,{fade:.4}),{R,sr,out,gain}=K,room=K.room(1.3,.35,.16),ends=[]
 for(let t=.08,i=0;t<o.dur-.4;t+=o.swing/2*K.between(.95,1.05),i++)ends.push([t,i&1])
 K.draw(d=>{
  // Each link is a short stiff string: a delay line that loses its edge as it rings.
  const link=(t,f,amp,life)=>{
   const N=max(8,round(sr/f)),s=new Float32Array(N),i0=floor(t*sr),n=min(d.length-i0,floor(life*sr)),keep=.001**(1/(f*life));let p=0,ap=0,last=0
   for(let i=0;i<N;i++)s[i]=(R()*2-1)*amp
   for(let i=0;i<n;i++){
    const q=p+1<N?p+1:0,avg=(.988*s[p]+.012*s[q])*keep,y=-.62*avg+last+.62*ap;last=avg;ap=y // the allpass makes it iron, not gut
    d[i0+i]+=s[p]*min(1,i/30)*(1-i/n);s[p]=y;p=q
   }
  }
  for(const [t,back] of ends){
   for(let i=0,n=2+floor(R()*4),q=t;i<n;i++){link(q,K.between(560,1750)/o.weight,.5*K.between(.3,1),K.between(.7,1.7));q+=K.between(.012,.09)}
   puff(d,sr,R,t,.0005,.004,.8,400,7000);if(back)ring(d,sr,t,118/o.weight,.05,.5)
  }
 },out,room)
 K.draw(d=>{for(const [t,back] of ends){const l=o.swing*K.between(.26,.36);slip(d,sr,R,t+.1,l,u=>back?lerp(62,31,u):lerp(38,95,u**1.4),.8*o.rust,.3)}},
  K.throat([[640/o.weight,11,1.4],[1530/o.weight,16,1.6],[2780/o.weight,18,1.1],[4100/o.weight,14,.5]],K.shaper(1.5,gain(.7,out,room)),.05,3))
 return K.finish()
})

voice('sheetFlap','A soaked sheet in a wind nobody else can feel.',0.47,
 {rate:[1.6,.4,5],wet:[.6,0,1],size:[1,.5,2],dur:[3.2,.6,10]},(o,ac,dest)=>{
 const K=kit(ac,dest,o,o.dur+.4,{fade:.15}),{R,sr,out,gain,filter}=K,flaps=[]
 for(let t=.05;t<o.dur-.15;t+=K.between(.45,1.6)/o.rate)flaps.push([t,K.between(.45,1)])
 K.draw(d=>{for(const [t,a] of flaps){
  ring(d,sr,t+.006,58/o.size,.04*o.size,.75*a);ring(d,sr,t+.006,97/o.size,.03,.45*a);puff(d,sr,R,t,.012,.032*o.size,2.6*a,50,420)
  puff(d,sr,R,t+.014,.0012,.007,1.7*a*(1.2-.6*o.wet),700,6500);puff(d,sr,R,t+.02,.004,.02,1.3*a,250,1900)
  for(let k=1,q=t+.05,m=2+floor(R()*5);k<=m;k++){q+=K.between(.038,.068)*o.size;puff(d,sr,R,q,.005,.014,1.4*a*(1-k/(m+1)),110,1500)} // the shiver after
  for(let k=0;k<8*o.wet;k++)ring(d,sr,t+.05+.3*R(),K.between(1500,4200),.004,.1*a*R())
 }},K.shaper(2.2,out,K.room(.7,.25,.12)))
 const drag=gain(0,out),cloth=filter('bandpass',480,.8,drag);K.walk(cloth.frequency,480,.4,9);K.noise('pink',cloth)
 K.line(drag.gain,[[0,0],[.2,.1],...flaps.flatMap(([t,a])=>[[t,.07],[t+.06,.32*a],[t+.32,.07]]),[o.dur+.2,0]])
 return K.finish()
})

voice('teethChatter','Teeth, and the breath that shakes behind them.',0.62,
 {rate:[10.5,5,18],cold:[.6,0,1],size:[1,.7,1.5],dur:[3.2,.8,9]},(o,ac,dest)=>{
 const K=kit(ac,dest,o,o.dur+.2,{fade:.15}),{R,sr,out}=K,bouts=[]
 for(let t=.05;t<o.dur-.2;){const l=K.between(.35,1.25);bouts.push([t,min(l,o.dur-t)]);t+=l+K.between(.12,.6)}
 K.draw(d=>{for(const [t,l] of bouts)for(let q=t,i=0;q<t+l;i++){
  const u=(q-t)/l,a=sin(PI*clamp(u*.9+.08))**.7*K.between(.45,1)*(i&1?.7:1),s=o.size*K.between(.95,1.05)
  const hit=(w,g)=>{ring(d,sr,w,2350/s,.0026,.7*g);ring(d,sr,w,3900/s,.0021,.75*g);ring(d,sr,w,6100/s,.0013,.55*g);ring(d,sr,w,760/s,.007,.42*g);puff(d,sr,R,w,.0002,.0009,.9*g,1800,9000)}
  hit(q,a);if(R()<.35)hit(q+K.between(.006,.014),a*.5) // back teeth a moment after the front
  q+=(1+.22*(R()-.5))/(o.rate*(1.12-.25*u))
 }},K.shaper(3,out,K.room(.3,.45,.08)))
 if(o.cold)for(const [t,l] of bouts)if(l>.4)breath(K,t,l,false,{level:.42*o.cold,size:1,rasp:.95})
 return K.finish()
})

voice('radioVoiceGarble','Somebody reading something out, on a station that is not there.',0.59,
 {pitch:[112,70,240],rate:[5.2,2.5,9],break:[.5,0,1],size:[1,.75,1.35],dur:[4.6,1,14]},(o,ac,dest)=>{
 const K=kit(ac,dest,o,o.dur+.35,{fade:.2,rise:.05}),{R,sr,out,gain,filter,t0}=K,words=babble(K,o.dur,o.rate)
 const tone=filter('highpass',420,.8,filter('lowpass',2700,1.1,out)),drop=gain(1,K.shaper(2.8,gain(.5,tone)))
 const said=gain(0,drop);talk(K,words,said.gain)
 const lips=mouth(K,words,said,1/o.size),fold=K.osc([1,.8,.66,.55,.46,.4,.34,.3,.26,.22,.2,.17,.15,.13],o.pitch,gain(1.6,lips))
 fold.frequency.setValueAtTime(o.pitch,t0)
 for(const w of words)fold.frequency.linearRampToValueAtTime(o.pitch*(1.22-.2*min(1.6,w.since))*K.between(.92,1.1),t0+w.t+w.l*.5)
 K.noise('pink',gain(.35,lips))
 K.draw(d=>{for(const w of words)if(w.hiss)puff(d,sr,R,max(0,w.t-.03),.012,K.between(.012,.035),1.1*w.a,1300,4800)},drop)
 // The set itself: a whistle sliding past, static, and holes.
 const whistle=K.osc('sine',1400,gain(.035,tone));K.walk(whistle.frequency,1400,.3,1.2);K.noise('pink',gain(.1,tone))
 K.draw(d=>{for(let t=0;t<o.dur;t+=-Math.log(R()+1e-3)/22)puff(d,sr,R,t,.0002,.001+.003*R(),.7*R()**2,600,7000)},tone)
 for(let t=.4;t<o.dur-.3;t+=K.between(.3,1.5)/(o.break+.05)){const l=K.between(.03,.16),g=drop.gain;g.setValueAtTime(1,t0+t);g.linearRampToValueAtTime(.03,t0+t+.006);g.setValueAtTime(.03,t0+t+.006+l);g.linearRampToValueAtTime(1,t0+t+.014+l);t+=l}
 return K.finish()
})

voice('whisperBehind','A whisper at one ear. It is not saying anything, urgently.',0.74,
 {side:[.9,-1,1],rate:[5.6,3,10],size:[1.05,.7,1.4],spit:[.5,0,1],dur:[2.8,.8,8]},(o,ac,dest)=>{
 const K=kit(ac,dest,o,o.dur+.2,{fade:.12}),{R,sr,out,gain,filter}=K,words=babble(K,o.dur,o.rate),s=clamp(o.side,-1,1)
 // One ear gets it dry and early; the other a moment later, round the head and duller.
 const near=gain(1,K.pan(s,out),K.delay(.0006,filter('lowpass',1500,.6,gain(.24,K.pan(-s,out)))))
 const said=gain(0,near);talk(K,words,said.gain,.04)
 const lips=mouth(K,words,said,1/o.size);K.noise('pink',gain(4,lips),filter('highpass',4200,.6,gain(.22,said)))
 K.draw(d=>{for(const w of words){
  if(w.hiss)puff(d,sr,R,max(0,w.t-.05),.03,K.between(.018,.05),.95*w.a,3600,11000)
  else if(R()<.7)puff(d,sr,R,w.t,.0006,.006,1.5*w.a,700,5200)
  if(R()<.3)puff(d,sr,R,w.t,.004,.03,1.5,40,190)                                      // breath hitting you
  if(R()<o.spit)ring(d,sr,w.t+w.l*R(),K.between(1300,3200),.003,.16*R())
 }},near)
 return K.finish()
})

voice('silenceSuck','The air goes out of the place, then something leans on your ears.',0.29,
 {pull:[.7,.2,1.6],gap:[.28,0,1],depth:[37,24,60],ring:[.4,0,1],dur:[3.6,1.5,8]},(o,ac,dest)=>{
 const a=o.pull,b=a+o.gap,K=kit(ac,dest,o,max(o.dur,b+1),{fade:.7,low:14}),{R,sr,out,gain,filter}=K,E=K.dur
 const rush=gain(0,out),open=filter('bandpass',260,.7,rush);K.noise('pink',open)
 K.line(open.frequency,[[0,240],[a*.6,900],[a,3400]]);K.line(rush.gain,[[0,.01],[a*.5,.4],[a*.9,2.4],[a,3.4],[a+.014,0]])
 K.draw(d=>{ring(d,sr,a,52,.03,.5)},out)
 const lean=gain(0,out),press=K.shaper(1.5,lean);K.osc('sine',o.depth,gain(.6,press));K.osc('sine',o.depth+.7,gain(.5,press));K.osc('sine',o.depth*2.01,gain(.13,press))
 K.line(lean.gain,[[0,0],[b,0],[b+.45,1],[E*.8,.8],[E,.2]])
 const ear=gain(0,out);K.osc('sine',3170,gain(.5,ear));K.osc('sine',3174.3,gain(.5,ear));K.noise('white',filter('bandpass',3170,28,gain(.5,ear)))
 K.line(ear.gain,[[0,0],[b+.1,0],[b+.9,.055*o.ring],[E,.02*o.ring]])
 return K.finish()
})

voice('sharedInhale','A row of people breathe in at once, and hold it.',0.53,
 {mouths:[6,2,12],together:[.8,0,1],long:[1.05,.5,2.5],size:[1.05,.7,1.5]},(o,ac,dest)=>{
 const late=.4*(1-o.together)+.04,K=kit(ac,dest,o,o.long+late+.7),{R,sr,out}=K,n=round(o.mouths),end=late+o.long
 const bus=K.gain(1,out,K.room(1,.25,.2)),stops=[]
 for(let i=0;i<n;i++){
  const t=.02+late*R(),l=end-t+late*.4*(R()-.5);stops.push(t+l)
  breath(K,t,l,true,{level:1.5/Math.sqrt(n),size:o.size*K.between(.78,1.3),rasp:K.between(.1,.6),to:K.pan(n>1?(i/(n-1)*2-1)*.85:0,bus)})
 }
 K.draw(d=>{for(const t of stops){ring(d,sr,t,K.between(420,640),.007,.13);ring(d,sr,t,K.between(1100,1500),.004,.1);puff(d,sr,R,t,.001,.005,.25,300,2600)}},bus) // the throats close
 return K.finish()
})

voice('regularBreath','In, out, in, out. The same breath every time, to the hundredth.',0.84,
 {period:[.62,.35,2],size:[1,.7,1.5],tone:[.4,0,1],dur:[3.7,1,12]},(o,ac,dest)=>{
 const n=max(1,floor((o.dur-.1)/o.period)),K=kit(ac,dest,o,n*o.period+.12),{gain,out,sr}=K
 // One breath is written once and repeated exactly. Nothing alive does that.
 let s=7;const R=()=>(s=Math.imul(s,48271)%2147483647,(s&0xffffff)/0x1000000)
 const src=gain(1,...[[620/o.size,2.2,1],[1420/o.size,3.4,.75],[2680/o.size,3,.5]].map(([f,q,g])=>K.filter('bandpass',f,q,gain(g,out))),K.filter('lowpass',210,.8,gain(.6,out)))
 K.draw(d=>{
  const P=floor(o.period*sr),one=new Float32Array(P),half=o.period/2
  puff(one,sr,R,.01,half*.55,half*.075,1.5,500,5200)                 // in: thin, rising, shut off
  puff(one,sr,R,half+.01,half*.16,half*.2,3.1,120,2300)               // out: low, falling
  if(o.tone)for(let t=half+.012;t<half*1.72;t+=1/88)glottis(one,sr,R,t,.62*o.tone*(1-(t-half)/half),.0034,.1)
  for(let i=0;i<300;i++)one[P-1-i]*=i/300
  for(let k=0;k<n;k++)d.set(one,min(d.length-P,floor(.03*sr)+k*P))
 },src)
 return K.finish()
})

voice('drownedVoice','A voice with the sea in it. It is trying a sentence.',1.1,
 {pitch:[88,55,200],rate:[2.6,1.2,6],water:[.6,0,1],size:[1.12,.8,1.5],dur:[3.6,1,10]},(o,ac,dest)=>{
 const K=kit(ac,dest,o,o.dur+.5,{fade:.3}),{R,sr,out,gain,filter,t0}=K,words=babble(K,o.dur,o.rate)
 const under=filter('lowpass',lerp(2200,640,o.water),1.2,out,K.room(1.2,.12,.22)),gargle=gain(1,under),said=gain(0,gargle);talk(K,words,said.gain,.05)
 K.noise('white',filter('lowpass',17,1,gain(16*o.water,gargle.gain)))
 const lips=mouth(K,words,said,1/o.size),fold=K.osc([1,.85,.7,.6,.5,.4,.34,.28,.22,.18,.14,.1],o.pitch,gain(1.3,lips),filter('lowpass',150,.8,gain(.35,said)))
 fold.frequency.setValueAtTime(o.pitch*1.05,t0);for(const w of words)fold.frequency.linearRampToValueAtTime(o.pitch*(1.15-.18*min(2,w.since))*K.between(.93,1.08),t0+w.t+w.l*.6)
 const shiver=gain(60,fold.detune);K.noise('white',filter('lowpass',7,.9,shiver))
 K.draw(d=>{for(const w of words)for(let k=0;k<11*o.water;k++){const f=K.between(180,620);blip(d,sr,w.t+w.l*R()*1.15,f,f*K.between(1.4,2.6),K.between(.018,.06),.32*w.a*R())}},out)
 return K.finish()
})

// =================================================== DISTANCE AND DIRECTION

/** Loudness and brightness at d metres. */
export const distance=d=>({gain:1/(1+(d/TUNE.reach)**TUNE.fall),cut:450+17000*exp(-d/14)})
/** The chain every placed voice goes through. set(right,behind,metres): only the direction of the first two matters. flat: no head model, for sounds that are all bass. */
export function spatial(ac,dest,flat=false){
 const input=ac.createGain(),air=ac.createBiquadFilter(),back=ac.createBiquadFilter(),g=ac.createGain(),p=flat?ac.createStereoPanner():ac.createPanner()
 air.type='lowpass';air.Q.value=.3;back.type='highshelf';back.frequency.value=2600
 if(!flat){p.panningModel='HRTF';p.rolloffFactor=0}
 input.connect(air).connect(back).connect(g).connect(p).connect(dest)
 let fresh=true
 const to=(param,v)=>{if(fresh)param.setValueAtTime(v,ac.currentTime);else param.setTargetAtTime(v,ac.currentTime,.04)}
 return {input,
  set(right,behind,d){
   const l=hypot(right,behind)||1,x=clamp(right/l,-1,1),z=clamp(behind/l,-1,1),{gain,cut}=distance(d)
   // Close up, a thing is on every side of you at once.
   const near=clamp(1-d/1.2)
   to(air.frequency,min(cut,ac.sampleRate*.45));to(back.gain,-5*max(0,z)*(1-near));to(g.gain,gain)
   if(flat)to(p.pan,x*.7*(1-near))
   else{to(p.positionX,x*(1-near));to(p.positionY,0);to(p.positionZ,z*(1-near)-near)}
   fresh=false
  },
  off(){for(const n of [input,air,back,g,p])n.disconnect()}
 }
}
export const FLAT=new Set(['deepCall','silenceSuck'])  // too low for ears to place
export const RAW=new Set(['whisperBehind'])            // already placed: at one ear

// ================================================================ THE ENGINE

// The whole game shares one AudioContext (horror/index.js), which pauses it with the menu. So this
// never suspends anything: it goes quiet by closing its own fader, and finished voices come apart.
let engine=null // made on the first key or click
function build(){
 const ac=new (globalThis.AudioContext||globalThis.webkitAudioContext)()
 const fader=ac.createGain(),roof=ac.createWaveShaper(),press=ac.createDynamicsCompressor(),bus=ac.createGain()
 fader.gain.value=0
 roof.curve=Float32Array.from({length:2049},(_,i)=>{const x=i/1024-1,a=Math.abs(x),k=.6;return a<k?x:Math.sign(x)*(k+(.95-k)*tanh((a-k)/(.95-k)))})
 press.threshold.value=-18;press.knee.value=12;press.ratio.value=4;press.attack.value=.004;press.release.value=.22
 bus.connect(press).connect(roof).connect(fader).connect(ac.destination)
 // Your own sleeves and breath. Never noticed until it goes.
 const air=ac.createGain(),tone=ac.createBiquadFilter(),n=ac.createBufferSource()
 air.gain.value=0;tone.type='bandpass';tone.frequency.value=480;tone.Q.value=.5
 n.buffer=noiseOf(ac,'pink');n.loop=true;n.loopEnd=LOOP(ac);n.connect(tone).connect(air).connect(bus);n.start()
 // Furnish the rooms now, a little at a time, and not when something calls.
 noiseOf(ac,'white');noiseOf(ac,'brown')
 ;[[.35,.4,6],[.5,.3,3],[.4,.35,2],[.7,.3,2],[1.1,.2,2],[.6,.3,1],[.9,.35,2],[.7,.25,2],[1,.25,1],[1.2,.12,1],[.3,.45,1],[1.3,.35,1],[1.6,.12,1,true],[3.2,.05,1]]
  .flatMap(([s,d,n,back=false])=>Array(n).fill([s,d,back])).forEach(([s,d,back],i)=>setTimeout(()=>{
   const c=ac.createConvolver();c.buffer=roomOf(ac,s,d,back);shelf(ac,`${s} ${d} ${back}`).push(c)},300+90*i))
 const live=[];let open=false,at=-1,duck=1,breathing=-1
 const E={ac,live,get open(){return open},
  // Must be renewed; if frames stop arriving it reaches silence within half a second.
  master(on){
   const t=ac.currentTime
   if(on===open&&(!on||t<at+.1))return
   open=on;at=t;fader.gain.cancelScheduledValues(t)
   if(on)fader.gain.setTargetAtTime(TUNE.volume,t,.05)
   fader.gain.setTargetAtTime(0,on?t+.3:t,.03);fader.gain.setValueAtTime(0,on?t+.5:t+.25)
  },
  duck(v){if(v!==duck){duck=v;bus.gain.setTargetAtTime(v,ac.currentTime,v<1?.03:.5)}},
  air(v){if(v!==breathing){breathing=v;air.gain.setTargetAtTime(v,ac.currentTime,v<TUNE.air?.25:1.6)}},
  // spot: {x,z}, followed for as long as the sound lasts. Returns what stops it.
  emit(owner,name,opts={},spot=null,gain=1){
   const recipe=VOICES[name];if(!open||!recipe)return NOTHING
   const loud=gain*(spot?distance(hypot(spot.x-ear.x,spot.z-ear.z)).gain:1)
   if(loud<.004)return NOTHING
   if(live.length>=TUNE.cap){ // full: the faintest gives way, or this one does not start
    let i=0;for(let k=1;k<live.length;k++)if(live[k].loud<live[i].loud)i=k
    if(live[i].loud>=loud)return NOTHING
    live[i].stop();live.splice(i,1)
   }
   const space=spot&&!RAW.has(name)?spatial(ac,bus,FLAT.has(name)||hypot(spot.x-ear.x,spot.z-ear.z)>TUNE.heads):null,v={owner,spot,space,loud,end:0,stop:null}
   if(space)place(v)
   const ended=opts.ended
   v.stop=recipe(ac,space?space.input:bus,{...opts,level:(opts.level??1)*gain,ended(){space?.off();ended?.()}})
   v.end=v.stop.end;live.push(v)
   return v.stop
  },
  follow(){
   const t=ac.currentTime
   for(let i=live.length-1;i>=0;i--){const v=live[i];if(t>v.end)live.splice(i,1);else if(v.space&&t>v.placed+.05)place(v)}
  },
  hush(owner){for(let i=live.length-1;i>=0;i--)if(owner===undefined||live[i].owner===owner){live[i].stop();live.splice(i,1)}}
 }
 function place(v){
  const dx=v.spot.x-ear.x,dz=v.spot.z-ear.z,d=hypot(dx,dz)
  v.placed=ac.currentTime;v.space.set(dx*ear.cos-dz*ear.sin,dx*ear.sin+dz*ear.cos,d)
 }
 return E
}
const NOTHING=Object.assign(()=>{},{end:0})
const ear={x:0,z:0,sin:0,cos:1}

/** Any voice, from any module: play('childHum',{x,z,gain,...its own opts}).
 *  x,z: where in the world (left out: no place at all, just heard). follow: an object with x,z to stay with.
 *  Returns a function that stops it. Silent, and safe to call, before the first input, when muted, dead or paused. */
export function play(name,{x,z,follow,gain=1,owner='play',...opts}={}){
 return engine?engine.emit(owner,name,opts,follow||(x===undefined?null:{x,z}),gain):NOTHING
}

// ============================================================== THE DIRECTOR
//
// Hunters are found by looking, since they do not announce themselves:
//   Runner, Reflection, Sounder   by the name of their group
//   Waver    a nameless group holding a group, an instanced mesh and points (coat, scraps, steam)
//   Usher    a nameless group holding a group hung at shoulder height, 2.03 m
//   Bathers  nine meshes that each hold one mesh, all nine sharing its geometry (the eyes)
//   the sea  a mesh whose uniforms include strength and moving (the wake); groups that can draw()
// If ctx.shared.hunters is an array of {name,x,z,state,active}, whoever is in it is believed instead.
function finder(ctx){
 const {scene,shared={}}=ctx,found={}
 const named=n=>scene.children.find(o=>o.name===n)
 const near=(a,b,e=.03)=>Math.abs(a-b)<e
 const kinds={
  runner:()=>named('Runner'),mirror:()=>named('Reflection')||named('Mirror'),sounder:()=>named('Sounder'),
  waver:()=>scene.children.find(o=>o.name==='Waver'||o.isGroup&&!o.name&&o.children[0]?.isGroup&&o.children.some(c=>c.isInstancedMesh&&c.count>60)&&o.children.some(c=>c.isPoints)),
  usher:()=>scene.children.find(o=>o.name==='Usher'||o.isGroup&&!o.name&&o.children.some(c=>c.isGroup&&near(c.position.y,2.03)&&near(c.position.x,.2))),
  bathers:()=>{
   const sets=new Map()
   for(const o of scene.children)if(o.isMesh&&o.children.length===1&&o.children[0].isMesh){const k=o.children[0].geometry;sets.has(k)?sets.get(k).push(o):sets.set(k,[o])}
   for(const s of sets.values())if(s.length===9)return s
  },
  wake:()=>scene.children.find(o=>o.userData?.uniforms?.strength&&o.userData.uniforms.moving),
  limbs:()=>{const a=scene.children.filter(o=>o.isGroup&&typeof o.userData?.draw==='function');return a.length?a:undefined}
 }
 const gone=o=>!o||(Array.isArray(o)?o[0]:o).parent!==scene
 // What the coat is doing says what it means to do.
 function pose(o){
  const body=o.children[0],lean=body.rotation.x,scraps=o.children.find(c=>c.isInstancedMesh)
  return scraps?.visible?'ash':body.position.x?'point':lean>.12?'charge':lean<-.025?'wind':'wave'
 }
 const solid=o=>{let a=1;o.traverse(c=>{if(c.material?.transparent&&c.material.opacity<a&&c.isMesh)a=c.material.opacity});return a}
 const at=(o,state)=>({x:o.position.x,z:o.position.z,active:o.visible,state})
 return {found,
  scan(){for(const k in kinds)if(gone(found[k]))found[k]=kinds[k]()||null},
  read(){
   const f=found,seen={}
   if(f.waver)seen.waver=at(f.waver,pose(f.waver))
   if(f.usher){seen.usher=at(f.usher);const arm=f.usher.children.find(c=>c.isGroup);if(arm&&!arm.visible)seen.usher.active=false}
   if(f.runner){seen.runner=at(f.runner);if(f.runner.visible&&solid(f.runner)<.08)seen.runner.active=false}
   if(f.mirror)seen.mirror=at(f.mirror)
   if(f.sounder)seen.sounder={...at(f.sounder),y:f.sounder.position.y}
   if(f.bathers)seen.bathers=f.bathers.map(o=>at(o))
   if(f.wake){
    const u=f.wake.userData.uniforms.strength.value
    seen.sea={x:f.wake.position.x,z:f.wake.position.z,active:f.wake.visible&&u>.02,out:!!f.limbs?.some(o=>o.visible),attention:null}
   }
   for(const h of Array.isArray(shared.hunters)?shared.hunters:[]){
    const k=String(h?.name||'').toLowerCase(),name=k.startsWith('bather')?'bathers':k==='reflection'?'mirror':k==='tentacle'?'sea':k
    if(name==='bathers'){
     if(!seen.listed){seen.listed=true;seen.bathers=[]}
     seen.bathers.push({x:h.x,z:h.z,active:h.active!==false,state:h.state})
    }else seen[name]={...seen[name],x:h.x,z:h.z,active:h.active!==false,state:h.state??seen[name]?.state,attention:h.attention??null}
   }
   return seen
  }}
}

export function create(ctx){
 if(ctx.burnMode)return {update(){}} // that level is timed to its music
 const {player}=ctx,shared=ctx.shared||{},menu=globalThis.document?.querySelector('dialog'),eyes=finder(ctx)
 const wake=()=>{
  try{engine??=build();if(!menu?.open)engine.ac.resume?.().catch(()=>{})}
  catch(e){console.warn('horror/voices has no audio',e);for(const n of ['keydown','pointerdown'])removeEventListener(n,wake,true)}
 }
 for(const n of ['keydown','pointerdown'])globalThis.addEventListener?.(n,wake,true)

 // One record per hunter: where it is now (sounds follow this object), and its clocks.
 const minds={},mind=n=>minds[n]??={x:0,z:0,d:99,speed:0,on:false,state:'',clock:{},age:0}
 let scanIn=0,take=null,threats=[],stung=-99,duckUntil=-1,attention=0,last=0,queue=[],now=0
 let watched=null,gasped=-99,stepped=-99
 const say=(m,owner,name,opts,gain)=>engine.emit(owner,name,opts,m,gain)
 // True every `gap` seconds or so, and never on a beat.
 function due(m,key,gap,dt){
  m.clock[key]=(m.clock[key]??gap*(.25+.5*random()))-dt
  if(m.clock[key]>0)return false
  m.clock[key]=gap*(.7+.6*random());return true
 }
 const closeness=d=>clamp((TUNE.far-d)/(TUNE.far-TUNE.close)) // 0 far off .. 1 at arm's length
 function forget(){for(const n in minds)delete minds[n];queue=[];watched=null;threats=[];attention=0;stepped=-99}
 function silence(){if(engine?.open){engine.hush();engine.master(false)}queue=[]}

 // Bring a record up to date. Returns it if the hunter is here, and hushes it if it has just gone.
 function track(name,h,dt){
  const m=mind(name),was=m.on
  if(!h||!h.active){if(was){m.on=false;m.clock={};engine.hush(name)}m.age=0;return null}
  const moved=was?hypot(h.x-m.x,h.z-m.z):0
  m.moved=moved<2?moved:0;m.jumped=moved>=2
  m.speed+=(m.moved/dt-m.speed)*(1-exp(-8*dt));m.x=h.x;m.z=h.z;m.d=hypot(h.x-player.x,h.z-player.z)
  m.new=!was;m.age=was?m.age+dt:0;m.on=true
  m.turned=!m.new&&h.state!==m.state;m.before=m.state;m.state=h.state
  return m
 }

 const acts={
  // THE WAVER creaks as it waves. When it stops waving, so does the creaking, and it opens its throat.
  waver(m,dt){
   const k=closeness(m.d),calm=!m.state||/wave|idle|follow/.test(m.state)
   if(m.turned&&!/ash|gone/.test(m.state)&&/wave|idle|follow|^$/.test(m.before||'')&&!calm){
    engine.hush('waver')
    say(m,'waver','deathRattle',{dur:2.4,pitch:24,size:1.15,wet:.8},1.35)
    m.clock.rattle=3
   }
   if(m.turned&&m.state==='ash'){engine.hush('waver');say(m,'waver','suckerPeel',{count:26,speed:1.9,size:1.2,wet:.9},1.3);return}
   if(/ash|gone|dead/.test(m.state))return
   if(calm){
    if(due(m,'coat',lerp(12,2.1,k),dt))say(m,'waver','rubberCreak',{dur:lerp(1.1,1.9,random()),tense:.15+.45*k,size:1.1},lerp(.8,.65,k))
    if(m.d<17&&due(m,'arms',lerp(8,2.6,k),dt))say(m,'waver','suckerPeel',{count:round(lerp(3,13,k)),speed:lerp(.7,1.3,k)},.6)
    if(m.d<TUNE.close&&due(m,'throat',4.5,dt))say(m,'waver','throatClick',{count:2+floor(random()*3),size:1.25},.7)
   }else if(m.state==='charge'||m.state==='lunge'){
    if(due(m,'coat',.75,dt))say(m,'waver','rubberCreak',{dur:.7,tense:.95,rough:.7},.9)
    if(due(m,'rattle',2.1,dt))say(m,'waver','deathRattle',{dur:1.6,pitch:44,size:1.05,wet:.9},1.3)
   }
  },
  // THE USHER breathes through what covers it, and unfolds one joint to each of your steps.
  usher(m,dt){
   const k=closeness(m.d),joints=clamp(floor((11.6-m.d)/1.5),0,6)
   if(m.new)m.cracked=-9
   if(m.new||m.jumped){m.joints=m.new?0:joints;say(m,'usher','sheetFlap',{dur:1.1,rate:2.2},.9)}
   if(joints>(m.joints??0)&&m.age-(m.cracked??-9)>.35){m.cracked=m.age;say(m,'usher','jointCrack',{count:1+joints,spread:.18+.11*joints,size:1.25-.05*joints},1.1);m.joints=joints}
   if(m.d>13)m.joints=0
   if((m.breath??0)<=m.age){
    const period=lerp(4.6,2.1,k);m.breath=m.age+period*(1.05+.5*random())
    say(m,'usher','breathThroughCloth',{period,dur:period*.98+.75,wet:.3+.6*k},lerp(1.1,.95,k))
   }
   if(due(m,'cloth',m.speed>.4?1.8:lerp(9,4.5,k),dt))say(m,'usher','sheetFlap',{dur:1.4,rate:m.speed>.4?2.6:1.1},.6)
   if(m.speed>.4&&due(m,'hem',2.3,dt))say(m,'usher','hairDrag',{dur:2.1,pull:.9,weight:.9},.7)
  },
  // THE RUNNER: its own feet, on its own ground, and a breath that running does not change.
  runner(m,dt){
   if(m.new){m.road=0;m.foot=0;m.clock.first=1.2+random()}
   if(m.clock.first!==undefined&&(m.clock.first-=dt)<=0){delete m.clock.first;say(m,'runner','throatClick',{count:2,gap:.5,size:1.4,creak:.9},2.2)}
   m.road+=m.moved
   const gait=[.7,.7,1.45]
   if(m.road>=gait[m.foot]){
    m.road-=gait[m.foot];m.foot=(m.foot+1)%3
    if(m.road>2)m.road=0
    say(m,'runner','barefootStep',{wet:.8,weight:.5+.6*closeness(m.d)},m.foot?.75:1)
   }
   const clock=engine.ac.currentTime
   if(m.new)m.breath=0
   if(m.d<20&&m.breath<clock+.15){
    // Joined end to end by the audio clock, so it never misses one by a hair.
    const period=.62,n=5,from=max(m.breath,clock+.02);m.breath=from+period*n
    say(m,'runner','regularBreath',{period,dur:period*n+.11,wait:from-clock},lerp(.7,1,closeness(m.d)))
   }
  },
  // THE SOUNDER hangs from something. Only its chain, and only while it is being let down or drawn up.
  sounder(m,dt,h){
   const v=m.y===undefined||m.new?0:Math.abs(h.y-m.y)/dt;m.y=h.y
   if(v>1.5&&due(m,'chain',2.4,dt))say(m,'sounder','chainCreak',{dur:1.9,swing:1.3,weight:1.8},.7)
  }
 }

 // THE BATHERS make no sound at all, until you are not looking: then one wet foot for each that has
 // moved. Turn round, and nine people breathe in.
 function bathers(list,dt){
  if(!list?.length||!list.some(b=>b.active)){watched=null;engine.hush('bathers');return}
  const fresh=!watched||watched.length!==list.length
  if(fresh)watched=list.map(b=>({x:b.x,z:b.z,seen:false}))
  const moved=[];let nearest=null,nd=99,anySeen=false,turned=false,cx=0,cz=0,n=0
  list.forEach((b,i)=>{
   const w=watched[i],dx=b.x-player.x,dz=b.z-player.z,d=hypot(dx,dz)
   const old=hypot(w.x-player.x,w.z-player.z),go=hypot(b.x-w.x,b.z-w.z)
   const seen=(-dx*ear.sin-dz*ear.cos)/(d||1)>.72&&d<30
   // A pace, not a teleport: nearer by less than half the way. Going home and arriving are silent.
   if(!fresh&&b.active&&go>.2&&d<old-.1&&go<old*.55&&old<30)moved.push({x:b.x,z:b.z,d})
   if(seen&&!w.seen&&d<18)turned=true
   if(seen)anySeen=true
   if(d<nd){nd=d;nearest=b}
   if(d<18){cx+=b.x;cz+=b.z;n++}
   w.x=b.x;w.z=b.z;w.seen=seen
  })
  if(moved.length){
   stepped=now;moved.sort((a,b)=>a.d-b.d)
   // Nine at once is a crowd. The four nearest, not together, is nine people being careful.
   moved.slice(0,4).forEach((p,i)=>queue.push({at:now+i*.09+random()*.16,run:()=>engine.emit('bathers','barefootStep',{wet:1,weight:.55},p,1.15-.12*i)}))
  }
  if(turned&&n&&now-stepped<3.5&&now-gasped>7){
   gasped=now;queue=[];engine.hush('bathers')
   engine.emit('bathers','sharedInhale',{},{x:cx/n,z:cz/n},1.7)
  }else if(!anySeen&&nd<TUNE.close&&now-stepped<2&&due(mind('bathers'),'near',3.2,dt)){
   const at={x:nearest.x,z:nearest.z}
   random()<.6?engine.emit('bathers','teethChatter',{dur:1.4,cold:.5},at,.8):engine.emit('bathers','drownedVoice',{dur:1.7,pitch:78+30*random()},at,.8)
  }
 }

 // THE SEA calls when it has nearly made up its mind. Once it comes, sea.js speaks for it.
 function sea(h,dt,stage,alone){
  const m=mind('sea')
  if(!h){if(m.on){m.on=false;engine.hush('sea')}return}
  // sea.js keeps its attention to itself, but it is the only thing holding threat up when nothing else is about.
  const told=h.attention??shared.sea?.attention
  if(typeof told==='number')attention=told
  else if(!h.active)attention=max(0,attention-dt*.2)
  else if(alone)attention+=(clamp((shared.threat||0)/.8)-attention)*(1-exp(-dt*1.5))
  const busy=stage==='sea'||h.out||/hunt|strike|grab|sweep|lash|rear|stalk/.test(h.state||'')
  if(busy||attention<.2){if(m.on){m.on=false;engine.hush('sea')}return}
  m.on=true;m.x=h.x;m.z=h.z
  const S=TUNE.sea,k=clamp((attention-S.from)/(1-S.from))
  if(attention>S.from&&due(m,'call',lerp(...S.gap,k),dt))say(m,'sea','deepCall',{pitch:lerp(29,24,k)+random()*2,groan:.4+.5*k,dur:7+2*random()},lerp(1.6,2.8,k))
  else if(attention<=S.from&&due(m,'far',48,dt))say(m,'sea','whaleInverted',{pitch:380+random()*160},1.3)
 }

 // score.js will not say when it plays a stinger, but its rule is simple: threat up by .35 within a second,
 // at most every 25 s. Watch for the same thing and get out of the way.
 function stinger(){
  const v=clamp(shared.threat||0);threats.push([now,v])
  while(threats[0][0]<now-1)threats.shift()
  let least=1;for(const [,x] of threats)least=min(least,x)
  if(v-least>.35&&now-stung>25){stung=now;duckUntil=now+TUNE.duckFor;threats.length=0}
  engine.duck(now<duckUntil?TUNE.duck:1)
 }

 return {
  // for tests and tuning
  peek:()=>({found:Object.fromEntries(Object.entries(eyes.found).map(([k,v])=>[k,Array.isArray(v)?v.length:!!v])),attention,ducked:now<duckUntil,
   minds:Object.fromEntries(Object.entries(minds).map(([k,m])=>[k,{on:m.on,d:m.d,state:m.state,speed:m.speed}])),live:engine?.live.map(v=>v.owner)||[]}),
  update(s){
   now=s.elapsed
   if(s.take!==take){take=s.take;forget();stung=-99;duckUntil=-1;gasped=-99;if(engine)engine.hush()}
   if(!engine||engine.ac.state!=='running'||s.muted||s.dead>0||menu?.open)return silence()
   const dt=s.dt,t=engine.ac.currentTime
   if(!(dt>0))return
   if(t-last>.6)engine.hush()                                  // back from a pause: nothing carries over
   last=t;engine.master(true)
   ear.x=player.x;ear.z=player.z;ear.sin=sin(s.yaw);ear.cos=cos(s.yaw)
   if((scanIn-=dt)<=0){scanIn=TUNE.scan;eyes.scan()}
   const seen=eyes.read(),safe=s.top||s.won,stage=shared.onStage?.()
   for(const name in acts){const m=track(name,safe?null:seen[name],dt);if(m)acts[name](m,dt,seen[name])}
   bathers(safe?null:seen.bathers,dt)
   const alone=!stage&&!minds.usher?.on&&!(minds.waver?.on&&minds.waver.d<16)&&now-stepped>6
   sea(safe?null:seen.sea,dt,stage,alone)
   // The far figure makes no sound. It takes a little of yours. shared.hush: 0..1, for any bed that cares to listen.
   const far=!!seen.mirror?.active&&!safe
   engine.air(far?TUNE.air*TUNE.airDip:TUNE.air);shared.hush=far?1:0
   for(let i=queue.length-1;i>=0;i--)if(now>=queue[i].at)queue.splice(i,1)[0].run()
   stinger();engine.follow()
  }
 }
}
