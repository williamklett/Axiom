// Metres and seconds. Both walkers sample the same triangles as the renderer.
const {sin,cos,hypot,min,max,PI}=Math
const clamp=x=>min(1,max(0,x))
export function ease(x){
 x=clamp(x)
 return x*x*(3-2*x)
}
export function footing(land,stones){
 const cells=new Map(),key=(x,z)=>Math.floor(x)*256+Math.floor(z)
 for(const [x,z,r,mesh] of stones){
  const triangles=[]
  for(let i=0;i<mesh.count;i+=3){
   const a=mesh.getX(i),b=mesh.getZ(i),y=mesh.getY(i)
   const u=mesh.getX(i+1)-a,v=mesh.getZ(i+1)-b,s=mesh.getX(i+2)-a,t=mesh.getZ(i+2)-b
   const det=u*t-v*s
   if(det>=-1e-8)continue
   triangles.push([a,b,y,t/det,-s/det,-v/det,u/det,mesh.getY(i+1)-y,mesh.getY(i+2)-y])
  }
  for(let i=Math.floor(x-r*1.2);i<=x+r*1.2;i++)for(let j=Math.floor(z-r*1.2);j<=z+r*1.2;j++){
   const k=key(i,j)
   if(!cells.has(k))cells.set(k,[])
   cells.get(k).push({x,z,r,triangles})
  }
 }
 return (x,z)=>{
  let y=land(x,z)
  const cell=cells.get(key(x,z))
  if(cell)for(const rock of cell){
   if((rock.x-x)**2+(rock.z-z)**2>1.44*rock.r**2)continue
   for(const [a,b,h,c,d,e,f,u,v] of rock.triangles){
    const l=(x-a)*c+(z-b)*d,m=(x-a)*e+(z-b)*f
    if(l>=0&&m>=0&&l+m<=1)y=max(y,h+l*u+m*v)
   }
  }
  return y
 }
}

export function walkers(land,floor,blockers,random=Math.random){
 const mate={}
 const m={mate}
 const clear=(x,z)=>land(x,z)>.04&&!blockers.some(([a,b,r])=>(a-x)**2+(b-z)**2<(r+.25)**2)
 function reset(p,yaw){
  Object.assign(m,{vx:0,vz:0,vy:0,air:0,load:0,phase:0,stride:0,run:0,impact:0,
   fall:0,fallTime:0,side:1,wait:10+random()*8,attack:0,reach:0,pull:0,
   speed:0,eye:p.y,grade:0,contact:false,attempt:0})
  for(const distance of [3.2,2.4,1.6,.95,.72])for(const angle of [0,.45,-.45,1,-1,2,-2,PI]){
   const x=p.x-distance*sin(yaw-.38+angle),z=p.z-distance*cos(yaw-.38+angle)
   if(!clear(x,z))continue
   Object.assign(mate,{x,z,y:floor(x,z),heading:yaw+PI,vx:0,vz:0,phase:0,stride:0})
   return
  }
 }
 function trip(strength){
  if(m.fallTime>0||m.air>.06||m.load)return
  m.fallTime=1.65;m.severity=strength;m.side=sin(m.phase)>0?1:-1
 }
 function leap(){
  if(!m.load&&m.air<.015&&!m.vy&&m.fall<.12&&m.pull<.2)m.load=.135
 }
 // Slide along solids. Resolve the moving body separately from scenery.
 function travel(p,dx,dz,other){
  const legal=(x,z)=>clear(x,z)&&hypot(x-other.x,z-other.z)>=.73
  if(legal(p.x+dx,p.z+dz)){p.x+=dx;p.z+=dz;return}
  if(legal(p.x+dx,p.z))p.x+=dx
  if(legal(p.x,p.z+dz))p.z+=dz
 }
 function follow(p,yaw,dt,dx,dz){
  const a=mate,x=a.x,z=a.z,d=hypot(x-p.x,z-p.z)
  const dist=3.2-2.37*m.reach
  // Take the short arc around the player on sharp turns, including
  // a complete about-face where a straight chase would hit the player.
  const angle=Math.atan2(x-p.x+dx,z-p.z+dz)
  const turnTo=yaw+PI-.38-angle
  const goal=angle+max(-1.18,min(1.18,Math.atan2(sin(turnTo),cos(turnTo))))
  const tx=p.x+dist*sin(goal),tz=p.z+dist*cos(goal)
  const ex=tx-x-dx,ez=tz-z-dz
  const k=min(1-Math.exp(-dt*(m.attack?6:3)),dt*4.5/max(.001,hypot(ex,ez)))
  // Copy translation exactly in formation. Bound the extra steps during turns.
  let u=dx+k*ex,v=dz+k*ez
  const limit=min(1,dt*5.65/max(.001,hypot(u,v)))
  u*=limit;v*=limit
  if(!clear(x+u,z+v)||hypot(x+u-p.x,z+v-p.z)<.74){
   const sign=ex*(z-p.z)-ez*(x-p.x)>0?1:-1
   for(const angle of [sign*.68,-sign*.68,sign*1.32,-sign*1.32,sign*1.67,-sign*1.67]){
    const b=u*cos(angle)+v*sin(angle),c=v*cos(angle)-u*sin(angle)
    if(clear(x+b,z+c)&&hypot(x+b-p.x,z+c-p.z)>=.74){u=b;v=c;break}
   }
  }
  travel(a,u,v,p)
  const delta=hypot(a.x-x,a.z-z),speed=delta/dt
  a.vx+=((a.x-x)/dt-a.vx)*(1-Math.exp(-16*dt))
  a.vz+=((a.z-z)/dt-a.vz)*(1-Math.exp(-16*dt))
  a.y+=(floor(a.x,a.z)-a.y)*(1-Math.exp(-23*dt))
  const facing=m.attack&&m.reach>.15?Math.atan2(p.x-x,p.z-z):yaw+PI
  const turn=facing-a.heading
  a.heading+=Math.atan2(sin(turn),cos(turn))*(1-Math.exp(-12*dt))
  const aligned=d>2.95&&hypot(ex,ez)<.12
  if(!m.air)a.phase+=delta*PI/max(.55,min(1.52,.5+.145*speed))
  if(aligned&&speed>.3){
   const offset=m.phase-a.phase
   a.phase+=Math.atan2(sin(offset),cos(offset))*(1-Math.exp(-dt*2))
  }
  a.stride+=(clamp(speed/1.4)*(1-clamp(m.air*5))-a.stride)*(1-Math.exp(-12*dt))
 }
 function step(p,yaw,right,forward,sprint,g,dt){
  if(dt<=0)return
  const input=hypot(right,forward),n=max(1,input)
  const fx=(right*cos(yaw)-forward*sin(yaw))/n,fz=(-right*sin(yaw)-forward*cos(yaw))/n
  if(input&&!m.attack&&!m.fallTime&&m.speed>.6)m.wait-=dt
  if(m.wait<=0&&!m.attack){m.attack=.001;m.attempt++;m.contact=false}
  if(m.attack){
   const t=m.attack+=dt
   m.reach=ease(t/.83)*(1-ease((t-2.65)/.87))
   const close=hypot(mate.x-p.x,mate.z-p.z)<1.14&&Math.abs(mate.y-p.y)<.59
   if(t>.8&&t<1.55&&close&&!m.contact&&input){
    m.contact=true
    m.catchX=fx;m.catchZ=fz
   }
   if(!close)m.contact=false
   m.pull=m.contact?ease((t-.87)/.41)*(1-ease((t-2.27)/.4)):0
   if(t>=2.12&&t-dt<2.12&&m.pull>.65&&input&&m.attempt%2)trip(.87)
   if(t>3.52){m.attack=0;m.wait=17+random()*23;m.contact=false}
  }
  m.fallTime=max(0,m.fallTime-dt)
  const t=1.65-m.fallTime
  m.fall=m.fallTime?m.severity*ease(t/.36)*(1-ease((t-.57)/.92)):0
  if(m.load){
   m.load=max(0,m.load-dt)
   if(!m.load)m.vy=4.25
  }
  const base=floor(p.x,p.z)
  const rise=land(p.x+.5*fx,p.z+.5*fz)-land(p.x,p.z)
  m.grade+=(rise-m.grade)*(1-Math.exp(-7*dt))
  const pace=(sprint?4.85:1.88)*(1-.36*clamp(rise*3))*(forward<0?.74:1)
  // Resistance peaks in waves. Input always contributes, even at full extension.
  const drive=pace*(1-m.pull*(.68+.115*sin(7*m.attack)))*(1-.7*m.fall)
  const blend=1-Math.exp(-dt*(m.air>.02?2:input?8:13))
  // A short backward jerk follows the original line of travel. Turning
  // or sidestepping still works throughout the tug.
  const tug=m.pull?1.65*Math.exp(-(((m.attack-1.99)/.15)**2)):0
  m.vx+=(fx*drive-tug*(m.catchX||0)-m.vx)*blend
  m.vz+=(fz*drive-tug*(m.catchZ||0)-m.vz)*blend
  const x=p.x,z=p.z
  travel(p,m.vx*dt,m.vz*dt,mate)
  m.speed=hypot(p.x-x,p.z-z)/dt
  const h=floor(p.x,p.z),lip=h-land(p.x,p.z)
  const previousLip=base-land(x,z)
  if(m.speed>1.3&&((previousLip<.115&&lip>=.115)||(previousLip<.22&&lip>=.22))){
   trip(m.speed>3||lip>.22?1:.48)
  }
  if(m.vy||m.air){
   m.vy-=g*dt;p.y+=dt*m.vy
   if(p.y<=h){m.impact=clamp(-m.vy/5);m.vy=0;p.y=h}
  }else p.y=h
  m.air=max(0,p.y-h)
  m.impact*=Math.exp(-7*dt)
  m.eye+=(p.y-m.eye)*(1-Math.exp(-dt*(m.air?26:14)))
  if(!m.air)m.phase+=m.speed*dt*PI/max(.55,min(1.52,.5+.145*m.speed))
  m.stride+=(clamp(m.speed/1.4)*(1-clamp(m.air*5))-m.stride)*(1-Math.exp(-12*dt))
  m.run+=(clamp((m.speed-2)/2.6)-m.run)*(1-Math.exp(-8*dt))
  follow(p,yaw,dt,p.x-x,p.z-z)
 }
 return Object.assign(m,{reset,step,leap})
}
