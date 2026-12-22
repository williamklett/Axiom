// The island's local sound. Every place has a voice you can steer by in the dark,
// and does one thing it should not. Nothing here kills, and nothing here explains itself.
//
//  RECIPES  name -> (ac,dest,opts) => stop. They work on any BaseAudioContext, so the
//           soundboard and offline renders use the same code as the game.
//             opts   {at:0 seconds from now, level:1, bend:1 pitch, stretch:1 decays, rand:Math.random, ...own}
//             stop(fade=.25) ends it early without a click; stop.ends is the context time an event is over;
//             stop.set({...}) steers a loop while it runs.
//             RECIPES.x.loop is true for a held sound; RECIPES.x.seconds is a sensible length to render.
//  SOURCES  where each voice stands, how far it carries, and what is wrong with it.
//  RARE     one-shots heard every few minutes at most.
//
// At most TUNE.voices places sound at once (a rare one-shot takes one of those seats). The others
// have no nodes at all. score.js owns the wind, the surf, the footsteps and the moods: this file
// only adds things that come from somewhere. It moves nothing and touches no other module, but it
// does write ctx.shared.hole, 0..1: how deep the player is in the silence of the cairns. Nobody has to read it.
// It reads ctx.shared.hush (voices.js: the far figure takes a little of every sound) and tide (islet.js).
import * as sites from './places.js'
import * as laws from './zones.js'
const {sin,cos,hypot,atan2,PI,max,min,abs,floor,exp,random}=Math,TAU=2*PI

// Metres, seconds, Hz. `level` is how loud a place is at its centre.
export const TUNE={
 volume:.18,                             // master, after the compressor
 voices:5,events:3,                      // places at once; overlapping one-shots per place
 ahead:.05,                              // one-shots are booked this far ahead, so a busy frame cannot clip their attack
 renew:.08,lapse:.25,                    // the master must be renewed or it is at zero within half a second
 fall:1.5,air:[700,14000],behind:.55,    // distance curve; cut-off far and near; what is behind you is duller
 pan:.85,hush:.6,                        // share taken away while ctx.shared.hush is 1
 level:{mast:.45,trawler:.5,shack:.6,well:.55,walls:.55,causeway:.5,buoy:.6,slipway:.6,stakes:.42,washing:.65,
  tower:.45,head:.4,bowl:.42,dune:.42,knolls:.75},
 mast:{blink:4.4,open:.42,murmur:6,still:.3},          // blink and open: the lamp in places.js
 trawler:{groan:[9,21],block:[4,11],water:10},
 shack:{tick:[.5,9],cooling:90,board:[14,38],door:[6,15],breath:5.5},
 well:{lean:2.3,down:-.18,fall:[4,9],again:60,early:.35,lead:[1.6,3.2]},
 walls:{reach:3.5,blocked:.8,for:40},
 causeway:{drag:[5,10]},buoy:{gap:[14,38],most:7,crossing:-50,clear:45},
 slipway:{rope:[5,13],climb:6},
 stakes:{top:293.66,sour:55},                          // the first post's pitch; cents that one post is out
 washing:{snap:[2.2,7.5],peg:.4},
 head:{back:-.17},                                     // cosine to north: the same line the zone's law draws
 dune:{gap:[16,34],cross:5},
 knolls:{held:3},
 cairns:{edge:9,core:6},
 indoors:{cut:420,gain:.5},bowl:{cut:1500,gain:.55},
 stretch:{near:12,far:24,semitones:1.3,decay:1.4},     // what the long ground near the tower does to pitch and to decays
 rare:{first:[80,170],gap:[120,240],threat:.15,drop:.3,from:20,to:85,radius:100,level:.75,facing:.8}
}
const clamp=(v,a=0,b=1)=>min(b,max(a,v)),lerp=(a,b,k)=>a+(b-a)*k
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const between=([a,b],r=random)=>a+r()*(b-a)

// ================================================================ making sound

// Buffers are made once per context: white noise, dry pebbles, and the voices.
const cache=new WeakMap()
function kept(ac,name,make){
 let m=cache.get(ac);if(!m)cache.set(ac,m=new Map())
 if(!m.has(name))m.set(name,make());return m.get(name)
}
const lcg=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
function buffer(ac,data,rate){const b=ac.createBuffer(1,data.length,rate);b.getChannelData(0).set(data);return b}
const white=ac=>kept(ac,'white',()=>{const r=lcg(7),d=new Float32Array(ac.sampleRate*4);for(let i=0;i<d.length;i++)d[i]=r()*2-1;return buffer(ac,d,ac.sampleRate)})
// Small stones knocking together: a crowd of very short clicks.
const stones=ac=>kept(ac,'stones',()=>{
 const n=22050,r=lcg(31),d=new Float32Array(n*3)
 for(let k=0;k<900;k++){
  const at=floor(r()*d.length),f=(1400+3800*r())/n*TAU,a=.1+.5*r()**3,len=floor(n*(.003+.006*r()))
  for(let i=0;i<len*5;i++)d[(at+i)%d.length]+=a*sin(f*i)*exp(-i/len)*min(1,i/6)
 }
 return buffer(ac,d,n)
})

// A throat: a pulse train and some breath through three moving resonances.
// parts: [{at,for,hz:[from,to],air,loud,from:[F1,F2,F3],to}]. Rendered once, then replayed.
const RATE=16000
function throat(seconds,parts,seed){
 const r=lcg(seed),out=new Float32Array(floor(seconds*RATE))
 for(const p of parts){
  const n=floor(p.for*RATE),o=floor(p.at*RATE),[h0,h1]=p.hz||[100,100],to=p.to||p.from,rise=min(.45,(p.rise??.03)/p.for),drop=min(.5,(p.drop??.06)/p.for)
  const y=[0,0,0],z=[0,0,0],A=[0,0,0],B=[0,0,0],G=[0,0,0];let phase=0,was=0
  for(let i=0;i<n&&o+i<out.length;i++){
   const u=i/n
   if(i%48===0)for(let k=0;k<3;k++){
    const f=lerp(p.from[k],to[k],smooth(.12,.8,u)),R=exp(-PI*(p.wide||[80,110,170])[k]/RATE)
    A[k]=2*R*cos(TAU*f/RATE);B[k]=-R*R;G[k]=(1-R)*[1,.6,.3][k]*2.2
   }
   phase=(phase+lerp(h0,h1,u)*(1+.012*sin(TAU*5.3*i/RATE))/RATE)%1
   const open=phase<.6?sin(PI*phase/.6)**2:0,pulse=(open-was)*5;was=open
   const x=pulse*(1-(p.air||0))+(r()*2-1)*(p.air||0)*.6
   let v=0
   for(let k=0;k<3;k++){const w=x*G[k]+A[k]*y[k]+B[k]*z[k];z[k]=y[k];y[k]=w;v+=w}
   out[o+i]+=v*(p.loud??1)*smooth(0,rise,u)*smooth(1,1-drop,u)
  }
 }
 // no direct current, and every voice at the same strength
 let m=0,top=0;for(const v of out)m+=v;m/=out.length
 for(let i=0;i<out.length;i++)top=max(top,abs(out[i]-=m))
 for(let i=0;i<out.length;i++)out[i]*=.8/(top||1)
 return out
}
const VOWEL={a:[760,1250,2500],e:[540,1850,2550],i:[330,2300,3000],o:[480,850,2450],u:[340,800,2300],n:[260,1300,2300],w:[310,650,2200]}
const VOICES={
 // Groups of five, evenly spoken, like figures read off a card. No consonants, so never a word.
 murmur(){
  const r=lcg(404),keys=['a','e','i','o','u','n'],parts=[];let t=.4
  for(let g=0;g<5;g++){
   for(let i=0;i<5;i++){
    const len=.24+.14*r(),f=lerp(112,96,i/4)*(1+.05*r()),a=VOWEL[keys[floor(r()*6)]],b=VOWEL[keys[floor(r()*6)]]
    parts.push({at:t,for:len,hz:[f,f*(i===4?.84:.97)],air:.12,loud:.8+.2*r(),from:a,to:b,rise:.05,drop:.09});t+=len+.17
   }
   t+=.75
  }
  return throat(t,parts,9)
 },
 // Two breaths, not quite alike. In, a hold, out, and then too long before the next.
 breath(){
  const wide=[260,340,500],one=(t,k)=>[{at:t,for:1.45*k,air:1,loud:.55,from:[620,1500,2900],to:[780,1750,3100],wide,rise:.8,drop:.3},
   {at:t+1.7*k,for:2.1*k,air:.97,hz:[74,61],loud:.8,from:[560,1150,2400],to:[420,900,2200],wide,rise:.25,drop:1.5}]
  return throat(12,[...one(.1,1),...one(6,1.08)],21)
 },
 // One to nine. It does not get to ten.
 count(){
  const V=VOWEL,parts=[],child=f=>f.map(v=>v*1.22);let f0=300
  const S=[3800,5200,6400],F=[1400,3000,5000]
  const words=[                              // [start, length, from, to, air, loud]
   [[0,.12,V.w,V.a],[.09,.2,V.a],[.27,.13,V.n]],
   [[0,.035,S,S,1,.7],[.05,.3,V.i,V.u]],
   [[0,.08,F,F,1,.3],[.08,.1,V.u,V.e],[.16,.26,V.i]],
   [[0,.1,F,F,1,.35],[.09,.33,V.o]],
   [[0,.1,F,F,1,.35],[.09,.32,V.a,V.i],[.39,.08,V.u,V.u,.4,.4]],
   [[0,.14,S,S,1,.5],[.13,.13,V.i],[.31,.13,S,S,1,.5]],
   [[0,.13,S,S,1,.5],[.12,.13,V.e],[.25,.08,V.u,V.e,.3,.5],[.32,.15,V.n]],
   [[0,.27,V.e,V.i],[.33,.04,S,S,1,.5]],
   [[0,.09,V.n],[.08,.27,V.a,V.i],[.33,.13,V.n]]]
  words.forEach((w,i)=>{
   f0=300+12*(i%2)+(i===8?34:0)
   for(const [d,l,from,to=from,air=.08,loud=1] of w)
    parts.push({at:.1+i*.92+(i>6?.12*(i-6):0)+d,for:l,hz:[f0,f0*.93],air,loud,from:child(from),to:child(to),rise:.025,drop:.05})
  })
  return throat(9.1,parts,55)
 },
 // Three barks. The third is a throat opening and then nothing.
 dog(){
  const bark=(t,k,l)=>[{at:t,for:.05,air:.9,loud:.5,from:[500,1300,2600],wide:[200,260,400],rise:.004,drop:.03},
   {at:t+.02,for:l,hz:[330*k,190*k],air:.3,loud:1,from:[480,1150,2500],to:[820,1500,2700],wide:[130,170,300],rise:.012,drop:l>.1?.1:.008}]
  return throat(2.2,[...bark(.05,1,.19),...bark(.62,1.05,.2),...bark(1.42,1.12,.07)],77)
 }
}
const voice=(ac,name)=>kept(ac,name,()=>buffer(ac,VOICES[name](),RATE))

// The bench a recipe works on. Everything it makes is stopped and disconnected with it.
// `cut` is touched only by stop(), so stopping never fights an envelope.
function bench(ac,dest,o={}){
 const t0=ac.currentTime+(o.at||0),bend=o.bend||1,long=o.stretch||1,nodes=[],runs=[]
 const own=n=>(nodes.push(n),n),cut=own(ac.createGain()),out=own(ac.createGain())
 out.connect(cut);cut.connect(dest);out.gain.value=o.level??1
 let left=0,over=false,ends=t0
 // Start a node; with a length it stops by itself. The last one to finish takes the rest away.
 function go(n,at,len,...from){
  runs.push(own(n));left++;n.onended=()=>{if(!--left)for(const m of nodes)m.disconnect()}
  n.start(t0+at,...from);if(len){n.stop(t0+at+len);ends=max(ends,t0+at+len)}return n
 }
 const b={t0,out,bend,long,r:o.rand||random,
  gain(v,to=out){const g=own(ac.createGain());g.gain.value=v;g.connect(to);return g},
  filter(type,hz,q,to=out){const f=own(ac.createBiquadFilter());f.type=type;f.frequency.value=min(hz,ac.sampleRate*.45);f.Q.value=q;f.connect(to);return f},
  delay(s,to=out,most=1){const d=own(ac.createDelay(most));d.delayTime.value=s;d.connect(to);return d},
  // `to` may be null: connect it yourself, to several things
  osc(type,hz,to,at=0,len=0){const n=ac.createOscillator();n.type=type;n.frequency.value=hz;if(to)n.connect(to);return go(n,at,len)},
  play(buf,to,{at=0,len=0,rate=1,from=0}={}){
   const n=ac.createBufferSource();n.buffer=buf;n.loop=true;n.playbackRate.value=rate;n.connect(to);return go(n,at,len,from%buf.duration)
  },
  noise(to,p){return b.play(white(ac),to,{from:b.r()*4,...p})},
  sway(param,hz,depth,len=0){const g=b.gain(depth,param);b.osc('sine',hz,g,0,len);return g},     // a slow wave added to a parameter
  // Rise, hold, die away to a true zero. Returns the length.
  env(param,level,at,attack,decay,hold=0){
   const t=t0+at,p=t+attack,e=p+hold+decay*1.6
   param.setValueAtTime(0,t);param.linearRampToValueAtTime(level,p);if(hold)param.setValueAtTime(level,p+hold)
   param.setTargetAtTime(0,p+hold,decay/4);param.setTargetAtTime(0,e-decay*.3,decay*.04);param.setValueAtTime(0,e)
   return e-t+.01
  },
  ping(hz,level,decay,{at=0,to=out,type='sine',attack=.0025,bendTo=1,slide=decay*.5}={}){        // a struck partial
   const g=b.gain(0,to),len=b.env(g.gain,level,at,attack,decay*long),n=b.osc(type,hz*bend,g,at,len)
   if(bendTo!==1){n.frequency.setValueAtTime(hz*bend,t0+at);n.frequency.exponentialRampToValueAtTime(hz*bend*bendTo,t0+at+slide)}
   return n
  },
  puff(hz,q,level,decay,{at=0,to=out,attack=.003,hzTo=hz}={}){                                   // a burst of filtered noise
   const g=b.gain(0,to),len=b.env(g.gain,level,at,attack,decay),f=b.filter('bandpass',hz*bend,q,g);b.noise(f,{at,len})
   if(hzTo!==hz){f.frequency.setValueAtTime(hz*bend,t0+at);f.frequency.exponentialRampToValueAtTime(hzTo*bend,t0+at+attack+decay)}
   return f
  },
  bank(from,list,to){for(const [f,q,v] of list)from.connect(b.filter('bandpass',f*bend,q,b.gain(v,to)))},
  // A string or a pipe: a short delay feeding itself. back<1.
  comb(hz,back,damp,to=out){const d=b.delay(1/hz,to,.1),l=b.filter('lowpass',damp,-3.1,d);d.connect(b.gain(back,l));return d},
  // An echo you play into; it stays open for `len` seconds.
  echo(s,back,to,len){const into=b.gain(1),d=b.delay(s,to);into.connect(d);d.connect(b.gain(back,d));b.osc('sine',20,b.gain(0),0,len);return into},
  swell(s=.4){out.gain.setValueAtTime(0,t0);out.gain.linearRampToValueAtTime(o.level??1,t0+s)},   // loops start from nothing
  done(set){
   const stop=(fade=.25)=>{
    if(over)return;over=true
    const t=ac.currentTime;cut.gain.setTargetAtTime(0,t,fade/5);cut.gain.setValueAtTime(0,t+fade*1.5)
    for(const n of runs)try{n.stop(t+fade*1.5+.01)}catch{}
   }
   stop.ends=ends;stop.set=p=>{if(!over)set?.(p,ac.currentTime)};return stop
  }
 }
 return b
}
const steer=(param,v,t,tau=.15)=>param.setTargetAtTime(v,t,tau)
// trim: brings every recipe to the same strength at level 1: held sounds near -24 dBFS, one-shots peaking near .6.
const recipe=(seconds,loop,trim,f)=>Object.assign((ac,dest,o)=>f(ac,dest,{...o,level:(o?.level??1)*trim}),{seconds,loop})

export const RECIPES={
 // ---------------------------------------------------------------- held sounds
 // Three guy wires. The wind excites high partials of a long string, and gusts pull the pitch.
 wires:recipe(12,true,.76,(ac,dest,o)=>{
  const b=bench(ac,dest,o),tone=b.filter('bandpass',760,1.1),low=b.filter('highpass',140,-3,tone);b.swell(.5)
  b.sway(tone.frequency,.13,260);b.sway(tone.frequency,.071,170)
  for(const [hz,v,slow] of [[98,.5,.11],[131.6,.42,.17],[185.3,.3,.23]]){
   const gust=b.gain(.55*v,low);b.sway(gust.gain,slow,.4*v)
   const d=b.comb(hz*b.bend,.994,3400,gust)
   b.sway(d.delayTime,slow,.004/hz);b.sway(d.delayTime,slow*2.7,.0015/hz)
   b.noise(b.filter('bandpass',hz*6,.7,b.gain(.32,d)))
  }
  return b.done()
 }),
 murmur:recipe(16,true,1.1,(ac,dest,o)=>{ // a small speaker inside an iron box
  const b=bench(ac,dest,o);b.swell(.6)
  b.play(voice(ac,'murmur'),b.filter('bandpass',900,.7,b.gain(1.5)),{rate:b.bend})
  b.noise(b.filter('bandpass',1700,.8,b.gain(.012)))
  return b.done()
 }),
 holdWater:recipe(14,true,1.3,(ac,dest,o)=>{
  const b=bench(ac,dest,o);b.swell(.8)
  const slosh=b.gain(.5,b.filter('highpass',45,-3)),f=b.filter('bandpass',380,2.2,slosh),deep=b.filter('lowpass',150,1,b.gain(.8,slosh))
  b.sway(slosh.gain,.19,.3);b.sway(slosh.gain,.31,.17);b.sway(f.frequency,.19,170);b.sway(f.frequency,.47,70)
  b.noise(f);b.noise(deep,{rate:.7});return b.done()
 }),
 breath:recipe(12,true,.5,(ac,dest,o)=>{
  const b=bench(ac,dest,o);b.swell(.3)
  b.play(voice(ac,'breath'),b.filter('lowpass',2600,-3),{rate:.94});return b.done()
 }),
 // Wind across the mouth of a deep stone pipe.
 wellMouth:recipe(14,true,1.1,(ac,dest,o)=>{
  const b=bench(ac,dest,o),body=b.filter('lowpass',520,-3,b.filter('highpass',45,-3));b.swell(.7)
  const breathing=b.gain(.6,body);b.sway(breathing.gain,.12,.28);b.sway(breathing.gain,.29,.12)
  for(const [hz,v] of [[61,.5],[91.7,.28]]){
   const d=b.comb(hz*b.bend,.978,900,b.gain(v,breathing));b.sway(d.delayTime,.09,.006/hz)
   b.noise(b.filter('bandpass',hz*2.5,.5,b.gain(.55,d)))
  }
  return b.done()
 }),
 // One gap in a wall. {hz,dull}: dull is a gap with something standing in it.
 gapWhistle:recipe(10,true,.8,(ac,dest,o)=>{
  const b=bench(ac,dest,o),lid=b.filter('lowpass',6000,-3),hz=(o?.hz||880)*b.bend;b.swell(.2)
  const g=b.gain(.6,lid);b.sway(g.gain,.37,.25);b.sway(g.gain,1.9,.1)
  const a=b.filter('bandpass',hz,38,b.gain(5,g)),c=b.filter('bandpass',hz*1.51,30,b.gain(2,g))
  for(const f of [a,c]){b.sway(f.detune,.37,70);b.sway(f.detune,5.1,9);b.noise(f)}
  b.noise(b.filter('bandpass',hz*.7,.9,b.gain(.09,g)))
  return b.done((p,t)=>{const k=p.hz*b.bend*(p.dull?.84:1);steer(a.frequency,k,t,.2);steer(c.frequency,k*1.51,t,.2);steer(lid.frequency,p.dull?700:6000,t,.4)})
 }),
 // An iron rail with weight coming onto it. {climb} 0..1.
 railSing:recipe(10,true,.7,(ac,dest,o)=>{
  const b=bench(ac,dest,o),bands=[],up=1+.19*(o?.climb||0);b.swell(.5)
  const rub=b.gain(.7);b.sway(rub.gain,.9,.2);b.sway(rub.gain,6.3,.09)
  for(const [hz,q,v] of [[523,70,6],[1187,90,4.5],[1733,90,3],[2911,80,1.4]]){const f=b.filter('bandpass',hz*b.bend*up,q,b.gain(v,rub));b.noise(f);bands.push([f.frequency,hz*b.bend])}
  return b.done((p,t)=>{for(const [f,hz] of bands)steer(f,hz*(1+.19*p.climb),t,.3)})
 }),
 // The two nearest posts of the fence. {a,b,ga,gb}: pitch and strength of each.
 stakes:recipe(8,true,.42,(ac,dest,o)=>{
  const b=bench(ac,dest,o),lid=b.filter('lowpass',1500,-3);b.swell(.3)
  const post=(hz,v)=>{
   hz*=b.bend
   const g=b.gain(v,lid),am=b.gain(.7,g);b.sway(am.gain,3.7,.12);b.sway(am.gain,.6,.15)
   const x=b.osc('triangle',hz,b.gain(.32,am)),y=b.osc('sine',hz*2.01,b.gain(.12,am)),f=b.filter('bandpass',hz*3,20,b.gain(1.6,am));b.noise(f)
   return {g:g.gain,tune(h,t){h*=b.bend;steer(x.frequency,h,t,.02);steer(y.frequency,h*2.01,t,.02);steer(f.frequency,h*3,t,.02)}}
  }
  const A=post(o?.a||293.66,o?.ga??1),B=post(o?.b||261.63,o?.gb??0)
  return b.done((p,t)=>{A.tune(p.a,t);B.tune(p.b,t);steer(A.g,p.ga,t,.08);steer(B.g,p.gb,t,.08)})
 }),
 // Nothing between you and the weather: wind that shoves, over a sea a long way down.
 headWind:recipe(14,true,.8,(ac,dest,o)=>{
  const b=bench(ac,dest,o),g=b.gain(.5),f=b.filter('bandpass',620,.6,g);b.swell(1);b.noise(f)
  b.noise(b.filter('lowpass',4,-3,b.gain(9,g.gain)),{rate:.5})                  // noise slowed until it is a buffet
  b.sway(g.gain,.21,.2);b.sway(f.frequency,.21,220);b.sway(f.frequency,.53,110);return b.done()
 }),
 seaBelow:recipe(16,true,1.4,(ac,dest,o)=>{
  const b=bench(ac,dest,o),g=b.gain(.55),f=b.filter('lowpass',190,1,b.filter('highpass',38,-3,g));b.swell(1);b.noise(f,{rate:.8})
  b.sway(g.gain,.083,.3);b.sway(g.gain,.137,.18);b.sway(f.frequency,.083,70);return b.done()
 }),
 // Dry sand running over an edge.
 duneHiss:recipe(12,true,.4,(ac,dest,o)=>{
  const b=bench(ac,dest,o),g=b.gain(.5);b.swell(.6);b.noise(b.filter('highpass',3800,-3,b.filter('lowpass',9500,-3,g)))
  b.sway(g.gain,.27,.22);b.sway(g.gain,.91,.12);b.noise(b.filter('lowpass',7,-3,b.gain(4,g.gain)),{rate:.6})
  b.play(stones(ac),b.filter('highpass',3000,-3,b.gain(.05,g)),{rate:1.7});return b.done()
 }),

 // ---------------------------------------------------------------- events
 relayTick:recipe(.4,false,1.2,(ac,dest,o)=>{ // {off:true} is the armature letting go
  const b=bench(ac,dest,o),k=o?.off?.8:1
  b.puff(2900*k,3,.7,.02,{attack:.001});b.ping(1480*k,.22,.05,{attack:.001});b.ping(410*k,.3,.06,{attack:.0015});b.puff(1900*k,4,.25,.02,{at:.013,attack:.001})
  return b.done()
 }),
 hullGroan:recipe(8,false,1.5,(ac,dest,o)=>{
  const b=bench(ac,dest,o),r=b.r,len=3.2+2.6*r(),hz=(31+13*r())*b.bend,g=b.gain(0)
  const all=b.env(g.gain,1,0,len*.35,len*.42*b.long,len*.12),saw=b.osc('sawtooth',hz,null,0,all),f=saw.frequency
  f.setValueAtTime(hz,b.t0);f.linearRampToValueAtTime(hz*(r()<.5?1.32:.78),b.t0+len*.5);f.linearRampToValueAtTime(hz*.93,b.t0+all)
  b.sway(f,.7+r()*.3,3,all);b.sway(f,5.7+r()*.3,2.2,all)
  // the plates it rings: no simple ratios
  b.bank(saw,[[117,14,1.5],[231,20,1.3],[388,26,1],[577,28,.7],[911,30,.4],[1490,30,.16]].map(([f,q,v])=>[f*(1+.03*r()),q,v]),g)
  return b.done()
 }),
 block:recipe(.6,false,.65,(ac,dest,o)=>{ // a wooden pulley against plate
  const b=bench(ac,dest,o)
  b.ping(172,.75,.14,{bendTo:.72});b.ping(391,.24,.09);b.ping(1043,.05,.3);b.puff(880,1.2,.6,.04,{attack:.0015});return b.done()
 }),
 pipeTick:recipe(.4,false,1,(ac,dest,o)=>{
  const b=bench(ac,dest,o),f=2300+1100*b.r()
  b.ping(f,.4,.05,{attack:.0012});b.ping(f*1.62,.18,.03,{attack:.001});b.ping(f*.41,.12,.09);b.puff(4200,2,.2,.012,{attack:.001});return b.done()
 }),
 board:recipe(1,false,2,(ac,dest,o)=>{
  const b=bench(ac,dest,o),len=.32+.3*b.r(),k=b.bend,g=b.gain(0),all=b.env(g.gain,.9,0,len*.4,len*.7),saw=b.osc('sawtooth',42*k,null,0,all),f=saw.frequency
  f.setValueAtTime(42*k,b.t0);f.linearRampToValueAtTime(78*k,b.t0+len);f.linearRampToValueAtTime(55*k,b.t0+all)
  b.bank(saw,[[310,9,1.6],[740,11,1.1],[1320,12,.5]],g);return b.done()
 }),
 canvas:recipe(1.4,false,3,(ac,dest,o)=>{ // a heavy sheet lifting and falling back
  const b=bench(ac,dest,o)
  b.puff(420,.8,.5,.35,{attack:.22,hzTo:260});b.puff(1500,.7,.16,.16,{at:.1,attack:.12});b.puff(190,.9,1,.16,{at:.55,attack:.012,hzTo:110});return b.done()
 }),
 pebble:recipe(1.2,false,1.1,(ac,dest,o)=>{ // off the kerb, twice against the wall, gone
  const b=bench(ac,dest,o)
  for(const [at,v,f] of [[0,.7,2300],[.19,.45,1900],[.47,.2,1500]]){b.ping(f,v*.5,.035,{at,attack:.001});b.puff(f*1.3,2,v,.022,{at,attack:.001});b.ping(f*.36,v*.3,.12,{at})}
  return b.done()
 }),
 splash:recipe(3.5,false,.45,(ac,dest,o)=>{ // small, and a very long way down
  const b=bench(ac,dest,o),lid=b.filter('lowpass',1500,-3),to=b.echo(.127,.56,lid,3.4);to.connect(lid)
  b.puff(620,1.1,.55,.13,{to,attack:.006,hzTo:330});b.ping(205,.6,.16,{to,bendTo:2.1,slide:.1,at:.045});b.ping(310,.25,.12,{to,bendTo:1.8,slide:.08,at:.16})
  b.ping(61,.3,1.3,{to,attack:.02});return b.done()
 }),
 shingle:recipe(5,false,1,(ac,dest,o)=>{ // stones pulled down a beach
  const b=bench(ac,dest,o),g=b.gain(0),len=b.env(g.gain,1,0,.9+.5*b.r(),2.3)
  b.play(stones(ac),b.filter('lowpass',5200,-3,b.gain(.85,g)),{len,rate:.8+.3*b.r(),from:3*b.r()})
  const f=b.filter('bandpass',1900,.6,b.gain(.22,g));b.noise(f,{len});f.frequency.setValueAtTime(1900,b.t0);f.frequency.linearRampToValueAtTime(900,b.t0+len);return b.done()
 }),
 buoyBell:recipe(12,false,.8,(ac,dest,o)=>{ // {strokes}. Low, so nobody takes it for the tide bell in islet.js, which is a warning
  const b=bench(ac,dest,o);let at=0
  for(let i=0;i<(o?.strokes||3);i++){
   const v=.6+.4*b.r()
   for(const [k,l,d] of [[1,.4,3.4],[2.01,.17,2.2],[2.74,.2,1.6],[4.07,.08,.8],[5.9,.04,.35]])b.ping(139*k,l*v,d,{at,attack:.004})
   at+=1.15+.95*b.r()
  }
  return b.done()
 }),
 rope:recipe(1.6,false,1.5,(ac,dest,o)=>{
  const b=bench(ac,dest,o),len=.6+.5*b.r(),g=b.gain(0),all=b.env(g.gain,.9,0,len*.5,len*.5),up=b.r()<.5,saw=b.osc('sawtooth',30,null,0,all)
  saw.frequency.setValueAtTime(up?21:37,b.t0);saw.frequency.linearRampToValueAtTime(up?39:19,b.t0+all)
  b.bank(saw,[[520,6,1.3],[980,8,1],[1650,9,.4]],g)
  if(b.r()<.5){b.ping(128,.5,.13,{at:len*.9,bendTo:.8});b.puff(500,1,.35,.05,{at:len*.9})}
  return b.done()
 }),
 snap:recipe(1,false,2,(ac,dest,o)=>{ // dry cloth
  const b=bench(ac,dest,o),n=1+floor(b.r()*4);let at=0
  for(let i=0;i<n;i++){const v=(i?.45:1)*(.7+.3*b.r());b.puff(2300-250*i,.8,.8*v,.05,{at,attack:.002,hzTo:900});b.puff(330,1,.6*v,.07,{at,attack:.004});at+=.07+.07*b.r()}
  return b.done()
 }),
 peg:recipe(.3,false,.9,(ac,dest,o)=>{ // a wooden peg pushed home
  const b=bench(ac,dest,o);b.puff(1500,2,.25,.05,{attack:.03});b.ping(980,.5,.03,{at:.09,attack:.001});b.ping(1710,.25,.02,{at:.09,attack:.001});return b.done()
 }),
 echoStep:recipe(.5,false,1.2,(ac,dest,o)=>{ // {weight}: 1 is your own foot, more is somebody bigger
  const b=bench(ac,dest,o),k=1/(o?.weight||1)
  b.puff(520*k,.9,.8,.05,{attack:.004});b.puff(1500*k,1,.3,.03,{attack:.003,at:.012});b.ping(96*k,.5,.09,{attack:.005,bendTo:.7});return b.done()
 }),
 pulse:recipe(1.6,false,.75,(ac,dest,o)=>{ // felt more than heard; the upper partials are for small speakers
  const b=bench(ac,dest,o);b.ping(52,.8,.75,{attack:.09,bendTo:.86});b.ping(104,.22,.5,{attack:.07,bendTo:.86});b.ping(156,.06,.3,{attack:.06});return b.done()
 }),
 halyard:recipe(3,false,1.1,(ac,dest,o)=>{ // a loose line against the iron of the gallery
  const b=bench(ac,dest,o),v=.7+.3*b.r()
  for(const [f,l,d] of [[634,.3,1.1],[1251,.26,.8],[1987,.12,.5],[3320,.07,.2]])b.ping(f,l*v,d,{attack:.003})
  b.puff(2500,1.5,.3*v,.015,{attack:.001});return b.done()
 }),

 // ---------------------------------------------------------------- the rare ones
 farDoor:recipe(3,false,.6,(ac,dest,o)=>{
  const b=bench(ac,dest,o),to=b.echo(.41,.35,b.filter('lowpass',600,-3,b.gain(.3)),2.8),at=.34;to.connect(b.out)
  b.puff(1150,2,.1,.12,{to,attack:.1})                                          // the latch drags
  b.ping(74,1,.32,{to,at,attack:.004,bendTo:.62});b.puff(260,.7,1.1,.16,{to,at,hzTo:140});b.puff(1300,1,.4,.05,{to,at,attack:.002});b.ping(212,.2,.3,{to,at})
  return b.done()
 }),
 dog:recipe(2.4,false,.8,(ac,dest,o)=>{
  const b=bench(ac,dest,o),to=b.echo(.33,0,b.filter('lowpass',900,-3,b.gain(.22)),2.2);to.connect(b.out)
  b.play(voice(ac,'dog'),to,{len:1.62});return b.done()
 }),
 phone:recipe(16,false,.65,(ac,dest,o)=>{ // {rings}: how many, if nobody stops it
  const b=bench(ac,dest,o)
  for(let i=0;i<(o?.rings||4);i++){
   const at=i*4.6,g=b.gain(0),len=b.env(g.gain,1,at,.02,.7,1.7),clap=b.gain(.55,g);b.osc('triangle',16.5,b.gain(.45,clap.gain),at,len)
   for(const [f,v] of [[742,.4],[903,.34],[1961,.12],[2480,.06]])b.osc('sine',f,b.gain(v,clap),at,len)
  }
  return b.done()
 }),
 counting:recipe(9.4,false,.75,(ac,dest,o)=>{const b=bench(ac,dest,o);b.play(voice(ac,'count'),b.filter('highpass',180,-3),{len:9});return b.done()}),
 piano:recipe(8,false,.7,(ac,dest,o)=>{ // one note, hammer and all; two strings that no longer agree
  const b=bench(ac,dest,o),f=o?.hz||233.08
  for(let k=1;k<9;k++)for(const e of [1,1.0021])b.ping(f*e*k*(1+.0004*k*k)**.5,.26/k**1.25*(k===7?.3:1),4.6/k**.62,{attack:.003})
  b.puff(420,1,.35,.05,{attack:.002});b.ping(88,.18,.12);return b.done()
 }),
 engine:recipe(12,false,.5,(ac,dest,o)=>{ // turned over three times, catches, runs, and gives up
  const b=bench(ac,dest,o),end=10.6,lid=b.filter('lowpass',850,-3),g=b.gain(0,lid),saw=b.osc('sawtooth',5,null,0,end),a=g.gain,h=saw.frequency
  const go=(param,list)=>{for(const [t,v] of list)param.linearRampToValueAtTime(v,b.t0+t)}
  a.setValueAtTime(0,b.t0);h.setValueAtTime(5,b.t0)
  for(const t of [0,1.15,2.3]){go(a,[[t+.12,.5],[t+.6,.45],[t+.85,0],[t+1.1,0]]);go(h,[[t+.02,5],[t+.8,8.5],[t+1.1,5]])}
  go(h,[[3.5,7],[4.3,23],[5.2,18],[7.4,18.6],[7.9,14],[8.2,17],[8.8,11],[9.9,3.5]])
  go(a,[[3.6,.9],[4.4,1],[7.5,.85],[8.7,.7],[9.9,.35],[10.4,0]])
  b.bank(saw,[[78,3,2.2],[143,4,1.5],[305,5,.8],[620,4,.35]],g);b.sway(lid.frequency,.6,120,end);return b.done()
 })
}

// ================================================================ who stands where

// Local (x,z) of a world point in the frame places.js builds a site in, and the way back.
const TURN={shack:1.1,trawler:-2.58}
const local=(o,ry,x,z)=>[(x-o.x)*cos(ry)-(z-o.z)*sin(ry),(x-o.x)*sin(ry)+(z-o.z)*cos(ry)]
const world=(o,ry,x,z)=>({x:o.x+x*cos(ry)+z*sin(ry),z:o.z-x*sin(ry)+z*cos(ry)})
// The ways through the drystone walls: the same walk along the same lines as places.js.
export const GAPS=(()=>{
 const out=[]
 for(const line of [[[-31,48],[-22,43.5],[-9,38]],[[-12,44.5],[-7,52],[-4.5,57]],[[-34,38],[-28,33],[-21,29.5]],[[18,42],[21,48],[25,55]]]){
  let s=0,gap=null
  for(let i=1;i<line.length;i++){
   const [ax,az]=line[i-1],[bx,bz]=line[i],len=hypot(bx-ax,bz-az)
   for(let d=0;d<len;d+=.45,s+=.45){
    const k=s%7.2,off=abs(k-6.1)
    if(k<=5){gap=null;continue}
    if(!gap)out.push(gap={off:9})
    if(off<gap.off)Object.assign(gap,{off,x:lerp(ax,bx,d/len),z:lerp(az,bz,d/len)})
   }
  }
 }
 return out
})()
const POST={x:42,z:-17,dx:.965,dz:.262,gap:2,count:18}  // the fence row that runs into the sea (places.js)
const SCALE=[0,-2,-4,-5,-7,-9,-10]                      // natural minor, going down
const KNOLL=[{x:50,z:-12},{x:53,z:4},{x:47,z:17}]
const nearest=(list,p)=>list.reduce((a,b)=>hypot(b.x-p.x,b.z-p.z)<hypot(a.x-p.x,a.z-p.z)?b:a)

// Each entry: name, x, z, radius (m), description, wrong (what a listener eventually notices), recipes (names).
// For the engine: place (a PLACES entry that x,z follow), where(p) if the sound moves with the player,
// layers of held sound {recipe,level(q),at?,set?,side?,tau?}, and think(q) for one-shots.
// q: {s,p,d,at,src,me (forgotten when out of earshot),keep (lasts the take),clock,dt,speed,still,held,step,beat,
//     ahead,leaving,north,inside,stretch,ctx,fire(recipe,opts,level,at),due(key,range)}
export const SOURCES=[
 {name:'mast',place:'mast',x:40.5,z:-40,radius:36,recipes:['wires','relayTick','murmur'],
  description:'Guy wires singing, a relay ticking with the red lamp, and close in, figures being read out with no words in them.',
  wrong:'The wires go silent whenever you stand still.',
  layers:[{recipe:'wires',tau:.12,level:q=>q.still?0:1},
   {recipe:'murmur',tau:.4,level:q=>.75*smooth(TUNE.mast.murmur,2,q.d)}],
  think(q){
   const M=TUNE.mast,beat=q.s.elapsed/M.blink,n=floor(beat),shut=beat%1>M.open,me=q.me
   if(me.n===undefined){me.n=n;me.shut=shut}
   if(n!==me.n){me.n=n;me.shut=false;q.fire('relayTick',{},.55)}               // it ticks for the blink that never comes, too
   else if(shut&&!me.shut){me.shut=true;q.fire('relayTick',{off:true},.35)}
  }},
 {name:'trawler',place:'trawler',x:-33.5,z:-40,radius:28,recipes:['hullGroan','block','holdWater'],
  description:'Plates groaning, a loose block knocking, water moving about in a hull that lies on dry sand.',
  wrong:'Inside the hold the block stops knocking by itself. It answers your steps, one beat late.',
  layers:[{recipe:'holdWater',tau:.4,at:o=>world(o,TURN.trawler,-2,0),level:q=>.8*smooth(TUNE.trawler.water,2.5,q.d)}],
  think(q){
   const G=TUNE.trawler,at=world(q.src,TURN.trawler,-4.4,.9)
   if(q.due('groan',G.groan))q.fire('hullGroan',{},.8)
   if(q.inside==='trawler'){if(q.step)q.fire('block',{at:q.beat},.8,at)}
   else if(q.due('block',G.block)){q.fire('block',{},.7,at);if(random()<.4)q.fire('block',{at:.23+.1*random()},.35,at)}
  }},
 {name:'shack',place:'shack',x:35.5,z:43.5,radius:17,recipes:['pipeTick','board','canvas','breath'],
  description:'A stove pipe ticking as it cools, a floorboard, the canvas at the door. Inside, everything else is muffled.',
  wrong:'Somebody is breathing in the made bed. Only while your torch is off.',
  layers:[{recipe:'breath',tau:.12,at:o=>world(o,TURN.shack,-1.88,-.9),level:q=>q.ctx.torch.visible?0:.8*smooth(TUNE.shack.breath,1.6,q.d)}],
  think(q){
   const H=TUNE.shack,me=q.me,[a,b]=H.tick
   if(q.clock>=(me.pipe??=q.clock+.4)){                                         // hot when you arrive, slower and slower after
    me.pipe=q.clock+lerp(a,b,clamp((q.clock-(me.lit??=q.clock))/H.cooling))*(.5+random())
    q.fire('pipeTick',{},.5*(.6+.4*random()),world(q.src,TURN.shack,-1.9,-1.2))
   }
   if(q.due('door',H.door))q.fire('canvas',{},.45,world(q.src,TURN.shack,1.15,1.9))
   if(q.inside==='shack'){
    if(q.step&&random()<.22)q.fire('board',{},.4,q.p)
    if(q.still&&q.due('board',H.board))q.fire('board',{},.5,world(q.src,TURN.shack,1.2,-.4))
   }
  }},
 {name:'well',place:'well',x:-10,z:-47,radius:15,recipes:['wellMouth','pebble','splash'],
  description:'Wind across a deep stone mouth. Lean over it and a pebble goes in, and takes far too long to land.',
  wrong:'Sometimes the splash comes before the pebble falls.',
  layers:[{recipe:'wellMouth',level:()=>1}],
  think(q){
   const W=TUNE.well,keep=q.keep
   if(!keep.leaning&&q.d<W.lean&&q.ahead>.55&&q.s.pitch<W.down&&q.clock>(keep.again||0)){
    keep.leaning=true;keep.again=q.clock+W.again
    // the first in a take is honest
    if(keep.dropped&&random()<W.early){q.fire('splash',{},.75);q.fire('pebble',{at:between(W.lead)},.6)}
    else{q.fire('pebble',{at:.35},.6);q.fire('splash',{at:between(W.fall)},.75)}
    keep.dropped=true
   }
   if(q.d>W.lean+1.5)keep.leaning=false
  }},
 {name:'walls',x:-19,z:43,radius:5,recipes:['gapWhistle'],where:p=>nearest(GAPS,p),
  description:'Each way through the drystone walls whistles its own note as you pass it.',
  wrong:'The gap you have just come through drops in pitch and goes dull, as if something were now standing in it.',
  layers:[{recipe:'gapWhistle',tau:.1,level:q=>smooth(TUNE.walls.reach,.6,q.d),set(q){
   const W=TUNE.walls,i=GAPS.indexOf(q.at)
   if(q.d<W.blocked){q.keep.gap=i;q.keep.until=q.clock+W.for}
   return {hz:700*2**([0,3,7,2,10,5,8][i%7]/12),dull:q.keep.gap===i&&q.d>W.blocked&&q.clock<q.keep.until}
  }}]},
 {name:'causeway',place:'causeway',x:-47,z:20.5,radius:19,recipes:['shingle'],
  description:'Small stones being drawn down the beach beside the causeway.',
  wrong:'They are only ever drawn out. No wave is ever heard coming in.',
  think(q){if(q.due('drag',TUNE.causeway.drag))q.fire('shingle',{},.8)}},
 {name:'buoy',x:-92,z:31,radius:78,recipes:['buoyBell'],
  description:'A bell buoy far out past the islet, struck by whatever the swell is doing.',
  wrong:'The gaps are irregular but the count is not: one stroke for every take you have made, up to seven.',
  think(q){
   const B=TUNE.buoy,tide=q.ctx.shared?.tide
   if(q.p.x<B.crossing||tide?.open&&tide.left<B.clear)return                     // never over the tide bell
   if(q.due('bell',B.gap))q.fire('buoyBell',{strokes:clamp(q.s.take||1,1,B.most)},.8)
  }},
 {name:'slipway',x:4.4,z:62,radius:20,recipes:['rope','railSing'],
  description:'Rope and wet wood at the winch, and an iron rail that sings.',
  wrong:'The rail sings only while you are walking away from it, and climbs, as if something were coming up it.',
  layers:[{recipe:'railSing',tau:.35,level:q=>.9*smooth(.04,.5,q.keep.climb||0),set:q=>({climb:q.keep.climb||0})}],
  think(q){
   const k=q.keep
   k.climb=clamp((k.climb||0)+q.dt*(q.leaving>.5?1/TUNE.slipway.climb:-.6))
   if(q.due('rope',TUNE.slipway.rope))q.fire('rope',{},.6)
  }},
 {name:'stakes',place:'stakes',x:50,z:-15,radius:9,recipes:['stakes'],
  where(p){const i=clamp(((p.x-POST.x)*POST.dx+(p.z-POST.z)*POST.dz)/POST.gap,0,POST.count-1);return {x:POST.x+i*POST.gap*POST.dx,z:POST.z+i*POST.gap*POST.dz,i}},
  description:'Every post in the old fence hums. Walked toward the sea, they are a scale going down.',
  wrong:'One post is out of tune, and it is a different one each take.',
  layers:[{recipe:'stakes',tau:.15,level:q=>smooth(5,.8,q.d),set(q){
   // Even posts on one voice, odd on the other: each is silent at the moment it changes note.
   const i=q.at.i,lo=floor(i),f=i-lo,odd=lo%2,sour=(q.s.take||1)*5%9+1
   const note=n=>TUNE.stakes.top*2**((SCALE[n%7]-12*floor(n/7))/12+(n===sour?TUNE.stakes.sour/1200:0))
   return {a:note(odd?lo+1:lo),b:note(odd?lo:lo+1),ga:odd?f:1-f,gb:odd?1-f:f}
  }}]},
 {name:'washing',place:'washing',x:42,z:5,radius:15,recipes:['snap','peg'],
  description:'Dry sheets snapping, in the rain.',
  wrong:'When your back is turned, now and then, a peg is pushed home. Someone has not finished.',
  think(q){
   if(!q.due('snap',TUNE.washing.snap))return
   q.fire('snap',{},.6)
   if(q.ahead<0&&random()<TUNE.washing.peg)q.fire('peg',{at:.9+.8*random()},.5)
  }},
 {name:'cairns',place:'cairns',x:-35,z:-12.5,radius:TUNE.cairns.core,recipes:[],hole:true,
  description:'Nothing. A hole in the sound.',wrong:'Every other voice in this file stops at its edge.'},
 {name:'tower',x:6,z:-16,radius:26,recipes:['halyard'],
  description:'A loose line tapping the iron of the lighthouse gallery.',
  wrong:'On the long approach it gets slower, lower and longer the closer you come. Round the side it does not.',
  think(q){
   const k=1+q.stretch*1.6
   if(!q.due('tap',[1.3*k,4.2*k]))return
   q.fire('halyard',{},.6);if(random()<.35)q.fire('halyard',{at:.21*k},.35)
  }},
 {name:'head',x:8,z:-57,radius:28,recipes:['headWind','seaBelow'],where:p=>({x:clamp(p.x,-10,20),z:-66}),
  description:'Exposed wind on the Head, and the sea a long way below it.',
  wrong:'Turn your back on the sea and both stop.',
  layers:[{recipe:'headWind',tau:.3,level:q=>q.north>TUNE.head.back?.7:0},{recipe:'seaBelow',tau:.45,level:q=>q.north>TUNE.head.back?1:0}]},
 {name:'bowl',x:36,z:44,radius:13,recipes:['echoStep'],events:6,
  description:'Dead still. Your own steps come straight back off the walls of the crater.',
  wrong:'The longer you stay, the heavier the steps that come back.',
  think(q){
   if(!q.step||q.inside==='shack'||q.d>11)return
   const me=q.me,d=q.d,weight=1+.8*clamp((q.clock-(me.since??=q.clock)-10)/70),ux=d>.3?(q.p.x-q.at.x)/d:1,uz=d>.3?(q.p.z-q.at.z)/d:0
   // the nearer wall, then the farther
   for(const [side,v] of [[1,.75],[-1,.5]])q.fire('echoStep',{at:2*max(.5,9-side*d)/343,weight},v,{x:q.at.x+side*9*ux,z:q.at.z+side*9*uz})
  }},
 {name:'dune',x:-35,z:32.8,radius:15,recipes:['duneHiss'],
  where(p){const a=clamp(atan2(p.z,p.x),1.95,2.75);return {x:47*cos(a),z:47*sin(a)}},
  description:'Sand blowing off the crest of the Long Dune.',
  wrong:'Every so often a gap the width of a person goes along the ridge, from one side to the other.',
  layers:[{recipe:'duneHiss',tau:.12,level(q){
   const D=TUNE.dune,k=q.me
   k.next??=q.clock+between(D.gap)*.5
   const u=(q.clock-k.next)/D.cross
   k.shift=u>0&&u<1?lerp(-1,1,u)*(k.dir||1):null
   if(u>=1){k.next=q.clock+between(D.gap);k.dir=random()<.5?-1:1}
   return k.shift===null?1:1-.92*exp(-((k.shift/.45)**2))
  },side:q=>q.me.shift===null?null:-q.me.shift*.7}]},                          // while it passes, the sand is heard on its other side
 {name:'knolls',x:51,z:2,radius:24,recipes:['pulse'],where:p=>nearest(KNOLL,p),
  description:'The ground pulses under the grass, in time with the light that walks through it.',
  wrong:'It misses the beat when you have done one thing for too long.',
  think(q){
   const n=floor(q.s.elapsed/(laws.TUNE?.knolls?.beat||3)),me=q.me
   me.n??=n
   if(n!==me.n){me.n=n;if(q.held<TUNE.knolls.held)q.fire('pulse',{},.9)}
  }}
]

// Heard once in a while, a long way off, from somewhere in particular. Never explained.
// from: places it may come from, by the name of a source or by position.
export const RARE=[
 {name:'door slam',recipe:'farDoor',from:['tower','shack','trawler']},
 {name:'dog',recipe:'dog',from:[{x:53,z:4},{x:-48,z:-22}]},
 {name:'telephone',recipe:'phone',from:['well',{x:-15,z:41}],hangsUp:true},     // stops as you turn toward it
 {name:'counting',recipe:'counting',from:[{x:-9,z:38},{x:21,z:48}]},
 {name:'piano',recipe:'piano',from:['shack']},
 {name:'engine',recipe:'engine',from:[{x:12,z:94},{x:80,z:-10}]}
]

// ================================================================ the engine

export function create(ctx){
 if(ctx.burnMode)return {update(){}}
 const {player}=ctx,shared=ctx.shared||{},menu=globalThis.document?.querySelector?.('dialog')
 const named=n=>SOURCES.find(q=>q.name===n)
 for(const src of SOURCES){ // buildings may have been nudged to miss a rock
  const p=src.name==='tower'?ctx.tower:src.place&&sites.PLACES?.find(p=>p.name===src.place)
  if(p){src.x=p.x;src.z=p.z}
 }
 const cairns=named('cairns'),shack=named('shack'),trawler=named('trawler'),bowl=named('bowl')
 const playable=SOURCES.filter(q=>!q.hole)

 let ac=null,fader,squash,open=false,openAt=-1,warmed=false
 function build(){
  ac=new (globalThis.AudioContext||globalThis.webkitAudioContext)()
  fader=ac.createGain();fader.gain.value=0;fader.connect(ac.destination)
  squash=ac.createDynamicsCompressor();squash.connect(fader)
  squash.threshold.value=-16;squash.knee.value=12;squash.ratio.value=4;squash.attack.value=.005;squash.release.value=.25
 }
 // The voices take some milliseconds each to work out. Do it one at a time, before they are wanted.
 function warm(){
  if(warmed)return
  warmed=true
  const jobs=[()=>white(ac),()=>stones(ac),...Object.keys(VOICES).map(n=>()=>voice(ac,n))]
  const next=()=>{const j=jobs.shift();if(j){try{j()}catch{}setTimeout(next,400)}}
  setTimeout(next,600)
 }
 const events=['keydown','pointerdown']
 const unlisten=()=>{for(const n of events)removeEventListener(n,wake,true)}
 function wake(){
  try{
   if(!ac)build()
   if(!menu?.open)ac.resume()?.catch?.(()=>{})
   warm();if(ac.state==='running')unlisten()
  }catch(e){console.warn('horror/ambience has no audio',e);ac=null;unlisten()}
 }
 for(const n of events)addEventListener(n,wake,true)
 function master(on){
  const t=ac.currentTime,g=fader.gain
  if(on===open&&(!on||t<openAt+TUNE.renew))return
  open=on;openAt=t;g.cancelScheduledValues(t)
  if(on)g.setTargetAtTime(TUNE.volume,t,.06)
  g.setTargetAtTime(0,on?t+TUNE.lapse:t,.03);g.setValueAtTime(0,on?t+.46:t+.25)
 }
 // Going quiet: the fader falls at once, and every node is stopped.
 function silence(){if(ac){if(open)master(false);clear(.12);rare=null}}
 if(menu&&globalThis.MutationObserver)new MutationObserver(()=>{
  if(menu.open)silence()                                                      // the context is shared: index.js pauses it, not us
 }).observe(menu,{attributes:true,attributeFilter:['open']})
 globalThis.document?.addEventListener?.('visibilitychange',()=>{if(document.hidden)silence()})

 // ---- a seat: the filter and the gain that one place is heard through
 const seats=[]                       // everything sounding, including what is still fading away
 function sit(src,radius,level){
  const f=ac.createBiquadFilter(),g=ac.createGain()
  f.type='lowpass';f.Q.value=-3;f.frequency.value=2000;g.gain.value=0;f.connect(g);g.connect(squash)
  const seat={src,radius,level,f,g,layers:[],shots:[],me:{},gone:0,pan:0,gain:0};seats.push(seat);return seat
 }
 function leave(seat,fade=.3){
  if(seat.gone)return
  const t=ac.currentTime;seat.gone=t+fade*1.5+.03
  seat.g.gain.cancelScheduledValues(t);seat.g.gain.setTargetAtTime(0,t,fade/4)
  for(const l of seat.layers)l?.stop?.(fade)
  for(const shot of seat.shots)shot.stop(fade)
 }
 function clear(fade){for(const q of seats)leave(q,fade)}
 function sweep(){
  for(let i=seats.length;i--;)if(seats[i].gone&&ac.currentTime>=seats[i].gone){seats[i].f.disconnect();seats[i].g.disconnect();seats.splice(i,1)}
 }

 // ---- where things are, relative to the head
 let yaw=0
 function bearing(at){
  const dx=at.x-player.x,dz=at.z-player.z,d=hypot(dx,dz),k=d>.01?1/d:0
  return {d,ahead:(-sin(yaw)*dx-cos(yaw)*dz)*k,pan:clamp((cos(yaw)*dx-sin(yaw)*dz)*k*TUNE.pan*smooth(.2,2,d),-1,1)}
 }
 function panner(seat,at){const p=ac.createStereoPanner();p.pan.value=bearing(at).pan;p.connect(seat.f);return p}

 // ---- state
 let take=null,clock=0,keep={},stretch=0,lastX=0,lastZ=0,heel=null,stride=0,stepAt=-9,beat=.55,stillFor=0,held=0,wasMoving=false
 let pickIn=0,tickAt=0,rareIn=0,rare=null,lastRare=null,hole=0
 function reset(s){
  take=s.take;keep={};stretch=0;lastX=player.x;lastZ=player.z;heel=null;stillFor=held=0
  rareIn=between(TUNE.rare.first);rare=null;pickIn=0;clear(.12)
 }
 function under(){
  if(shared.indoors&&!shared.indoors(player.x,player.z))return null
  const [a,b]=local(shack,TURN.shack,player.x,player.z);if(abs(a)<2.4&&abs(b)<1.9)return 'shack'
  const [c,d]=local(trawler,TURN.trawler,player.x,player.z);return c>-6.4&&c<4.2&&d>-1.2&&d<1.45?'trawler':null
 }
 // How long the ground is: what the feet did against what the island let them do.
 // Only near the tower and in the fen, where space.js stretches it.
 function measure(s,moved){
  const S=TUNE.stretch,t=ctx.tower,here=max(t?smooth(S.far,S.near,hypot(player.x-t.x,player.z-t.z)):0,player.x<-9&&player.z<7?.8:0)
  if(!here||s.top)stretch=max(0,stretch-s.dt)
  else if(s.speed>.5){const k=moved/(s.speed*s.dt);if(k>.2&&k<1.3)stretch+=(clamp((1-k)/.73)*here-stretch)*min(1,s.dt*1.2)}
 }
 const lower=()=>2**(-stretch*TUNE.stretch.semitones/12)

 const spent=seat=>{for(let i=seat.shots.length;i--;)if(seat.shots[i].stop.ends<=ac.currentTime){seat.shots[i].pan.disconnect();seat.shots.splice(i,1)}}
 // Fire a one-shot from a point in the world. Refused when that place is already busy.
 function fire(seat,name,o,level,at,plain){
  spent(seat)
  if(seat.shots.length>=(seat.src.events||TUNE.events))return null
  const pan=panner(seat,at)
  const stop=RECIPES[name](ac,pan,{...o,at:TUNE.ahead+(o.at||0),level,bend:plain?1:lower(),stretch:plain?1:1+stretch*TUNE.stretch.decay})
  const shot={stop,pan,at};seat.shots.push(shot);return shot
 }

 // The nearest few places, measured against how far each carries.
 function choose(){
  const want=[]
  if(hole<.98)for(const src of playable){
   const at=src.where?src.where(player):src,d=hypot(at.x-player.x,at.z-player.z)/src.radius,on=seats.some(q=>q.src===src&&!q.gone)
   if(d<(on?1.04:1))want.push([d-(on?.08:0),src])
  }
  want.sort((a,b)=>a[0]-b[0]);want.length=min(want.length,TUNE.voices-(rare?1:0))
  for(const q of seats)if(!q.gone&&q!==rare?.seat&&!want.some(w=>w[1]===q.src))leave(q)
  for(const [,src] of want)if(seats.length<TUNE.voices&&!seats.some(q=>q.src===src))sit(src,src.radius,TUNE.level[src.name]??.5)
 }

 // Distance, air, walls and the back of the head.
 function hear(q,b,inside,t){
  const A=TUNE.air,k=clamp(1-b.d/q.radius)
  let cut=lerp(A[0],A[1],k*k)*lerp(TUNE.behind,1,(1+b.ahead)/2),gain=q.level*k**TUNE.fall*(1-hole)*(1-TUNE.hush*clamp(shared.hush||0))
  if(inside&&q.src.name!==inside){cut=min(cut,TUNE.indoors.cut);gain*=TUNE.indoors.gain}
  else if(!inside&&q.src!==bowl&&q.src!==shack){                                // nothing much gets down into the Bowl
   const c=smooth(12,8,hypot(bowl.x-player.x,bowl.z-player.z));cut=min(cut,lerp(A[1],TUNE.bowl.cut,c));gain*=lerp(1,TUNE.bowl.gain,c)
  }
  steer(q.f.frequency,cut,t,.08);steer(q.g.gain,gain,t,.08);q.gain=gain;q.pan=b.pan
 }

 function run(seat,s,common,t,tick){
  const {src,me}=seat,at=src.where?src.where(player):src,b=bearing(at)
  const q=seat.q??={src,me,ctx,p:player,leaving:0,
   fire:(name,o,level,from)=>fire(seat,name,o,level,from||seat.q.at),
   due(key,range){
    if(me[key]===undefined)me[key]=clock+between(range)*(.15+.6*random())
    if(clock<me[key])return false
    me[key]=clock+between(range);return true
   }}
  Object.assign(q,common,{s,at,d:b.d,ahead:b.ahead,keep:keep[src.name]??={}})
  if(seat.lastD!==undefined&&s.dt)q.leaving=lerp(q.leaving,(b.d-seat.lastD)/s.dt,min(1,s.dt*6))
  seat.lastD=b.d
  src.think?.(q)
  if(!tick)return
  spent(seat);hear(seat,b,common.inside,t)
  src.layers?.forEach((L,i)=>{
   const l=seat.layers[i]??={quiet:0},tau=L.tau||.2,v=L.level(q),from=L.at?L.at(src):at,opts=L.set?.(q),loud=v>.002
   if(!loud&&!l.stop)return
   if(!l.stop){
    l.pan=panner(seat,from);l.gain=ac.createGain();l.gain.gain.value=0;l.gain.connect(l.pan)
    l.stop=RECIPES[L.recipe](ac,l.gain,{...opts,bend:lower()})
   }
   if(loud)l.quiet=0
   else if((l.quiet+=.04)>tau*7){                                               // nobody can hear it: take it away
    const {pan,gain}=l;l.stop(.05);setTimeout(()=>{pan.disconnect();gain.disconnect()},250);seat.layers[i]={quiet:0};return
   }
   steer(l.gain.gain,loud?v:0,t,tau);steer(l.pan.pan,L.side?.(q)??bearing(from).pan,t,.06)
   if(opts)l.stop.set(opts)
  })
  for(const h of seat.shots)steer(h.pan.pan,bearing(h.at).pan,t,.06)
 }

 // ---- the rare ones
 function begin(){
  const R=TUNE.rare,kinds=[]
  for(const kind of RARE)if(kind!==lastRare){
   const spots=kind.from.map(f=>typeof f==='string'?named(f):f).filter(at=>{const b=bearing(at);return b.d>R.from&&b.d<R.to&&!(kind.hangsUp&&b.ahead>.3)})
   if(spots.length)kinds.push([kind,spots])
  }
  if(!kinds.length)return false
  const [kind,spots]=kinds[floor(random()*kinds.length)]
  rare={kind,at:spots[floor(random()*spots.length)],seat:null,shot:null};lastRare=kind;return true
 }
 function rarely(s,common,t){
  const R=TUNE.rare,threat=shared.threat||0
  if(!rare){
   if((rareIn-=s.dt)>0)return
   if(threat>=R.threat||shared.onStage?.()||s.top||hole>.1||common.inside||!begin()){rareIn=5;return}  // not now; ask again shortly
   rareIn=between(R.gap);pickIn=0;return                                        // a place gives up its seat first
  }
  if(!rare.seat){
   if(seats.length>=TUNE.voices)return
   rare.seat=sit({name:rare.kind.name},R.radius,R.level);rare.shot=fire(rare.seat,rare.kind.recipe,{},1,rare.at,true)
  }
  const b=bearing(rare.at),caught=rare.kind.hangsUp&&b.ahead>R.facing
  hear(rare.seat,b,common.inside,t);steer(rare.shot.pan.pan,b.pan,t,.06)
  if(caught||threat>R.drop||t>rare.shot.stop.ends){leave(rare.seat,caught?.06:.4);rare=null;pickIn=0}
 }

 return {
  // For tests and the soundboard: what is sounding now, and a way to bring on the next rare one.
  peek:()=>({voices:seats.map(q=>({name:q.src.name,pan:q.pan,gain:q.gain,gone:!!q.gone,layers:q.layers.filter(l=>l?.stop).length,shots:q.shots.length})),
   hole,stretch,rare:rare?.kind.name||null,rareIn,open}),
  hurry(){rareIn=0},
  update(s){
   if(!ac)return
   sweep()
   if(s.muted||s.dead>0||menu?.open||ac.state!=='running'){silence();return}
   const dt=s.dt,t=ac.currentTime;clock+=dt;yaw=s.yaw
   if(s.take!==take)reset(s)
   master(true)

   const moved=hypot(player.x-lastX,player.z-lastZ),speed=s.top?0:s.speed||0,moving=speed>.5
   lastX=player.x;lastZ=player.z
   if(moved<1.5)measure(s,moved)
   stillFor=speed<TUNE.mast.still?stillFor+dt:0
   held=moving===wasMoving?held+dt:0;wasMoving=moving
   // A step: island.js counts heels; without it, count strides at the camera's cadence.
   stride+=min(speed,9)*dt*2.65
   const n=s.heel??floor(stride/PI),step=heel!==null&&n!==heel&&speed>.4;heel=n
   if(step){const gap=clock-stepAt;if(gap>.15&&gap<1.2)beat=lerp(beat,gap,.5);stepAt=clock}

   hole=smooth(TUNE.cairns.edge,TUNE.cairns.core,hypot(cairns.x-player.x,cairns.z-player.z));shared.hole=hole
   const common={clock,dt,speed,still:stillFor>.25,held,step,beat,stretch,inside:under(),north:cos(yaw)}
   if((pickIn-=dt)<=0){pickIn=.25;choose()}
   const tick=clock>=tickAt;if(tick)tickAt=clock+.04
   for(const q of seats)if(!q.gone&&q!==rare?.seat)run(q,s,common,t,tick)
   rarely(s,common,t)
  }
 }
}
