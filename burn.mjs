export const beat=60/122
export const inBurn=(x,z)=>x< -9&&z<7
export function lowest(objects,light){
 return [...objects,{id:'player',brightness:light?3:1}]
  .reduce((a,b)=>a.brightness<=b.brightness?a:b)
}
export function tick(s,dt,{foreign,water,light,nearDoor,beatNow}){
 if(water&&!foreign&&light)s.seen+=dt
 else s.seen=0
 if(s.seen>=3)return 'taken'
 if(!foreign&&!s.open){s.next=null;return}
 if(s.next==null)s.next=(Math.floor(beatNow/16)+1)*16
 if(beatNow<s.next)return
 s.next+=16
 const candidates=foreign?s.items.filter(o=>o.visible):nearDoor&&!s.erased?[{id:'door',brightness:2}]:[]
 const victim=lowest(candidates,light)
 if(victim.id==='player')return 'ash'
 if(victim.id==='door')s.erased=true
 else victim.visible=false
 return victim.id
}
