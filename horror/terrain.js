// Relief for the outer island. island.js adds relief(x,z) to its own ground().
// It is exactly 0 within 34 m of the centre, so the original island (tower,
// relays, spawn, the path) is untouched. Pure and cheap: ground() is called a lot.
const {exp,sin,cos,hypot,abs,min,max,floor}=Math
const ss=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const bump=(x,z,cx,cz,sx,sz,h)=>h*exp(-(((x-cx)/sx)**2+((z-cz)/sz)**2))
// Terracing turns a smooth hill into stepped rock shelves.
const shelf=(h,step,k)=>{const f=h/step,i=floor(f),t=f-i;return step*(i+ss(.5-k,.5+k,t))}
export const FEATURES=[
 {name:'The Head',x:8,z:-56,note:'terraced headland, 8 m, cliffs to the north'},
 {name:'East knolls',x:50,z:2,note:'three grassy mounds'},
 {name:'Long dune',x:-34,z:44,note:'a ridge running south-west to south'},
 {name:'The Bowl',x:36,z:44,note:'ring ridge with a sunken floor'},
 {name:'Stacks',x:74,z:-34,note:'sea stacks offshore, unreachable'},
 {name:'West shelf',x:-48,z:-22,note:'low stepped rock by the fen'}
]
export function relief(x,z){
 const r=hypot(x,z)
 if(r<34)return 0
 const edge=ss(34,46,r)
 let h=0
 // The Head: a long east-west ridge, terraced, steep on its seaward side.
 const head=bump(x,z,8,-56,22,9,8.5)*(z<-56?.25+.75*exp(-.6*(((z+56)/5)**2)):1)
 h+=shelf(head,1.7,.16)
 // East knolls.
 h+=bump(x,z,50,-12,6,6,3.6)+bump(x,z,53,4,5,7,4.4)+bump(x,z,47,17,7,5,3)
 // Long dune: a curved ridge with wind ripples along it.
 const a=Math.atan2(z,x),arc=bump(r,0,47,0,5,1,1)*ss(1.75,2.1,a)*ss(2.95,2.6,a)
 h+=arc*(2.8+.5*sin(a*46))
 // The Bowl: a ring ridge; the floor sits a little below the land around it.
 const d=hypot(x-36,z-44)
 h+=3.4*exp(-(((d-9)/2.4)**2))-.7*exp(-((d/6)**2))
 // West shelf: low stepped rock.
 h+=shelf(bump(x,z,-48,-22,9,12,2.6),.85,.12)
 // Broken ground everywhere outside the old island.
 h+=.55*abs(sin(x*.19+z*.11)*cos(z*.23-x*.07))+.18*sin(x*.9)*cos(z*.8)
 h*=edge
 // Sea stacks: narrow, tall, beyond the shore (not scaled by edge: they stand in open water).
 h+=bump(x,z,74,-34,3.2,3.2,15)+bump(x,z,80,-27,2.4,2.4,10)+bump(x,z,-70,58,3,3,13)+bump(x,z,-12,86,2.6,2.6,11)+bump(x,z,68,62,2.8,2.8,9)
 return h
}
// Walkable sea crossings: island.js takes max(ground, crossing). The tidal causeway of
// stepping stones built by places.js (west shore to the islet), and the islet itself.
export function crossing(x,z){
 let h=-99
 const t=(-46-x)/1.42
 if(t>-1&&t<22){
  const zc=20.4+.012*t*t+.5*sin(.7*t),d=abs(z-zc)
  h=.27-max(0,d-.95)*1.3
 }
 const u=((x+76)/4.7)**2+((z-25)/3.7)**2
 if(u<1)h=max(h,.12+1.12*Math.sqrt(1-u))
 return h
}
