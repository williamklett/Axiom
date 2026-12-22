// One soft-edged exposure at a time. Advance only on live island time.
export function exposures(random=Math.random){
 const e={light:0,ghost:0,capture:false,heading:0}
 let wait=6+random()*5,age=-1,peak=0,held=false
 function step(dt,enabled,yaw){
  e.capture=false
  if(!enabled){
   age=-1;wait=Math.max(6,wait);e.light=e.ghost=0
   return
  }
  if(age<0){
   wait-=dt
   if(wait>0)return
   age=0;held=false
   peak=.64+.36*random()
   e.heading=yaw+(random()-.5)*1.53
  }
  age+=dt
  const rise=Math.min(1,age/.17)
  e.light=peak*rise*rise*(3-2*rise)*Math.exp(-Math.max(0,age-.18)*4.9)
  if(!held&&age>=.13){held=true;e.capture=true}
  const tail=Math.max(0,age-.23)
  e.ghost=peak*(1-Math.exp(-tail*6))*Math.exp(-tail*1.12)
  if(age>4){age=-1;wait=11+random()*24;e.light=e.ghost=0}
 }
 return Object.assign(e,{step})
}
