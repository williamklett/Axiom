export const regions=[
 {name:'The strand',sign:'+',law:'Add, wrap at 4',op:(a,b)=>(a+b)%4,g:16},
 {name:'The tower',sign:'⊕',law:'Equal pulses cancel',op:(a,b)=>a^b,g:5},
 {name:'The fen',sign:'∨',law:'Keep each bit once',op:(a,b)=>a|b,g:25}
]
export function zone(x,z){return z>7?0:x< -9?2:1}
// Enumerate identity-preserving bijections. Prefer keeping pulse 1, then
// mapping the double pulse to the loudest tone. Reverse trips invert the same map.
function closest(i,j){
 let best={score:-1}
 for(const a of [1,2,3]) for(const b of [3,2,1]){
  if(a===b) continue
  const map=[0,a,b,6-a-b]
  let score=0
  for(let x=0;x<4;x++) for(let y=0;y<4;y++)
    score+=Number(map[regions[i].op(x,y)]===regions[j].op(map[x],map[y]))
  if(score>best.score) best={score,map}
 }
 return best
}
export const borders=regions.map((_,i)=>regions.map((_,j)=>{
 if(i===j) return {score:16,map:[0,1,2,3]}
 const {score,map}=closest(Math.min(i,j),Math.max(i,j))
 return {score,map:i<=j?map:map.map((_,k)=>map.indexOf(k))}
}))

// Exposure is integrated in seconds. A transplanted law only works while
// its own criterion holds, so carrying both laws never grants immunity.
export function exposure(area,speed,carried,previous,dt){
 const moving=speed>1
 const safe=!area || (area===1 ? moving || carried===2 : !moving || carried===1)
 return Math.max(0,previous+dt*(safe?-2:1))
}
