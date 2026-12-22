// Metres and seconds. Footsteps sample the same triangles as the renderer.
const {sin,cos,hypot,min,max,PI}=Math
const clamp=x=>min(1,max(0,x))
function ease(x){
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

export function walker(land,floor,blockers,border=null){
 const m={}
 const islandClear=(x,z)=>land(x,z)>.04&&!blockers.some(([a,b,r])=>(a-x)**2+(b-z)**2<(r+.25)**2)
 function reset(p){
  Object.assign(m,{vx:0,vz:0,vy:0,air:0,load:0,phase:0,stride:0,run:0,impact:0,
   fall:0,fallTime:0,side:1,speed:0,eye:p.y,grade:0})
 }
 function trip(strength){
  if(m.fallTime>0||m.air>.06||m.load)return
  m.fallTime=1.65;m.severity=strength;m.side=sin(m.phase)>0?1:-1
 }
 function leap(){
  if(!m.load&&m.air<.015&&!m.vy&&m.fall<.12)m.load=.135
 }
 function travel(p,dx,dz){
  const start={x:p.x,y:p.y,z:p.z}
  const clear=border?(x,z)=>border.clear(start,x,z,islandClear):islandClear
  if(clear(p.x+dx,p.z+dz)){p.x+=dx;p.z+=dz}
  else{
   if(clear(p.x+dx,p.z))p.x+=dx
   if(clear(p.x,p.z+dz))p.z+=dz
  }
  border?.transfer(start,p)
 }
 function surface(x,z,base){
  if(!border)return base(x,z)
  const y=border.height(x,z)
  return border.active?y:Math.max(base(x,z),y)
 }
 function step(p,yaw,right,forward,sprint,g,dt){
  if(dt<=0)return
  const input=hypot(right,forward),n=max(1,input)
  const fx=(right*cos(yaw)-forward*sin(yaw))/n,fz=(-right*sin(yaw)-forward*cos(yaw))/n
  m.fallTime=max(0,m.fallTime-dt)
  const t=1.65-m.fallTime
  m.fall=m.fallTime?m.severity*ease(t/.36)*(1-ease((t-.57)/.92)):0
  if(m.load){
   m.load=max(0,m.load-dt)
   if(!m.load)m.vy=border?.active?3.2:4.25
  }
  const base=surface(p.x,p.z,floor),previousLip=base-surface(p.x,p.z,land)
  const wasDeck=border?.active||border?.height(p.x,p.z)>land(p.x,p.z)
  const rise=border?.active?0:land(p.x+.5*fx,p.z+.5*fz)-land(p.x,p.z)
  m.grade+=(rise-m.grade)*(1-Math.exp(-7*dt))
  const pace=(sprint?4.85:1.88)*(1-.36*clamp(rise*3))*(forward<0?.74:1)
  const drive=pace*(1-.7*m.fall)
  const blend=1-Math.exp(-dt*(m.air>.02?2:input?8:13))
  m.vx+=(fx*drive-m.vx)*blend
  m.vz+=(fz*drive-m.vz)*blend
  const x=p.x,z=p.z
  travel(p,m.vx*dt,m.vz*dt)
  m.speed=hypot(p.x-x,p.z-z)/dt
  const h=surface(p.x,p.z,floor),lip=h-surface(p.x,p.z,land)
  // Leave a platform at the old elevation and let gravity close the gap.
  if(wasDeck&&base-h>.17&&!m.air&&!m.vy)m.air=base-h
  if(m.speed>1.3&&((previousLip<.115&&lip>=.115)||(previousLip<.22&&lip>=.22))){
   trip(m.speed>3||lip>.22?1:.48)
  }
  if(m.vy||m.air){
   m.vy-=g*dt;p.y+=dt*m.vy
   if(border?.active&&p.y>h+1.19){p.y=h+1.19;m.vy=Math.min(0,m.vy)}
   if(p.y<=h){m.impact=clamp(-m.vy/5);m.vy=0;p.y=h}
  }else p.y=h
  m.air=max(0,p.y-h)
  m.impact*=Math.exp(-7*dt)
  m.eye+=(p.y-m.eye)*(1-Math.exp(-dt*(m.air?26:14)))
  if(!m.air)m.phase+=m.speed*dt*PI/max(.55,min(1.52,.5+.145*m.speed))
  m.stride+=(clamp(m.speed/1.4)*(1-clamp(m.air*5))-m.stride)*(1-Math.exp(-12*dt))
  m.run+=(clamp((m.speed-2)/2.6)-m.run)*(1-Math.exp(-8*dt))
 }
 return Object.assign(m,{reset,step,leap})
}
