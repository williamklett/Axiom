// The galleries run along the inside of a hollow residential block.
export const lift={x:0,z:-21.6}
export function walkable(x,z,walls){
 const u=Math.abs(x),v=Math.abs(z)
 if(u>13.72||v>22.76)return false
 if(v<11.25&&u<11.25&&v>1.02)return false
 for(const [left,right,back,front] of walls){
  if(x>left&&x<right&&z>back&&z<front)return false
 }
 return true
}

export function advance(p,walls,dt,yaw,x,z,fast){
 const norm=Math.hypot(x,z)||1,step=(fast?3.85:1.68)/norm
 const k=1-Math.exp(-dt*10)
 p.vx+=((x*Math.cos(yaw)-z*Math.sin(yaw))*step-p.vx)*k
 p.vz+=((-x*Math.sin(yaw)-z*Math.cos(yaw))*step-p.vz)*k
 const oldX=p.x,oldZ=p.z
 if(walkable(p.x+p.vx*dt,p.z,walls))p.x+=p.vx*dt
 else p.vx=0
 if(walkable(p.x,p.z+p.vz*dt,walls))p.z+=p.vz*dt
 else p.vz=0
 return Math.hypot(p.x-oldX,p.z-oldZ)
}
