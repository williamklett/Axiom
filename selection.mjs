// Each two-metre patch holds a lineage. A generation is synchronous, so a
// successful trait can only spread by one neighboring patch per turnover.
const clamp=n=>Math.min(1,Math.max(0,n))
export const size=80,period=2.25
export function selection(ground,seed=1907){
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const count=size*size,soil=new Float32Array(count),tracks=new Float32Array(count)
 const sites=[],population=new Uint8Array(count*4),past=population.slice()
 const changed=new Float32Array(count)
 const coord=i=>2*i-size+1
 const index=(x,z)=>Math.floor((x+size)/2)+size*Math.floor((z+size)/2)
 for(let i=0;i<count;i++){
  const x=coord(i%size),z=coord(Math.floor(i/size))
  population.set([random()*255,random()*255,random()*255,230],4*i)
  if(ground(x,z)<0)continue
  const near=[]
  for(let a=x-2;a<=x+2;a+=2)for(let b=z-2;b<=z+2;b+=2){
   if(Math.abs(a)<size&&Math.abs(b)<size&&ground(a,b)>=0)near.push(index(a,b))
  }
  soil[i]=clamp((ground(x,z)-.7)/2.6)
  sites.push({i,x,z,near})
 }
 past.set(population)
 let generation=0,lastTime=0
 function step(){
  generation++
  past.set(population)
  for(const {i,x,z,near} of sites){
   const k=i*4
   // Wet hollows favor broad leaves. A moving dry front selects for
   // tighter flowers, different pigments and taller seed carriers.
   const front=.5+.5*Math.sin(.49*generation+.095*x-.14*z)
   const dry=clamp(.46*soil[i]+.72*front-.51*tracks[i])
   const idealHeight=clamp(.22+.57*soil[i]+.23*front-.5*tracks[i])
   function fitness(j){
    const d=past[j]/255-dry,w=past[j+1]/255-(1-dry),h=past[j+2]/255-idealHeight
    return Math.exp(-5*(d*d+w*w+h*h))
   }
   let parent=k,best=fitness(k)*1.09
   for(const n of near){
    const score=fitness(4*n)*(.7+.55*random())
    if(score>best){parent=4*n;best=score}
   }
   let turnover=0
   for(let ch=0;ch<3;ch++){
    const mutation=(random()-random())*(random()<.04?.52:.135)
    population[k+ch]=Math.round(255*clamp(past[parent+ch]/255+mutation))
    turnover+=Math.abs(population[k+ch]-past[k+ch])/255
   }
   population[k+3]=Math.round(255*clamp(best))
   changed[i]=.5*changed[i]+.5*clamp(turnover)
   tracks[i]*=.56
  }
 }
 function advance(time,p){
  // Record disturbance on the movement clock. A sprint can cross
  // several patches between generations. Pausing contributes no time.
  while(lastTime<time){
   const boundary=(generation+1)*period
   const next=Math.min(time,boundary)
   const amount=(next-lastTime)*.82/period
   const cx=coord(Math.floor((p.x+size)/2)),cz=coord(Math.floor((p.z+size)/2))
   for(let x=cx-4;x<=cx+4;x+=2)for(let z=cz-4;z<=cz+4;z+=2){
    if(Math.abs(x)>=size||Math.abs(z)>=size)continue
    const d=(p.x-x)**2+(p.z-z)**2
    const i=index(x,z)
    if(d<16)tracks[i]=clamp(tracks[i]+(1-d/16)*amount)
   }
   lastTime=next
   if(next===boundary)step()
  }
  const local=changed[index(p.x,p.z)]||0
  return {generation,mix:time/period-generation,pressure:local}
 }
 return {advance,population,past}
}

// A local turnover disturbs the recording. Only exposure to a hostile
// law can erase it entirely. Regaining stability settles the image.
export function dissipation(previous,turnover,loss,dt){
 const target=Math.min(1,.32*turnover+loss)
 return previous+(target-previous)*(1-Math.exp(-dt*(target>previous?4:2.8)))
}
