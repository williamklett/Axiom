// The plane passes halfway between the two walkers. Reflect headings without
// the translation so a turn remains a turn, even far from the origin.
export function mirrorPlane(x,z,otherX,otherZ){
 const dx=otherX-x,dz=otherZ-z,d=Math.hypot(dx,dz)
 if(!d)throw new Error('A mirror requires distinct points')
 const nx=dx/d,nz=dz/d
 function reflect(x,z,offset){
  const dot=2*(x*nx+z*nz-offset)
  return [x-dot*nx,z-dot*nz]
 }
 const offset=x*nx+z*nz+d/2
 return {point:(x,z)=>reflect(x,z,offset),direction:(x,z)=>reflect(x,z,0)}
}
