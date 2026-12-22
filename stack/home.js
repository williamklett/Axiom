import * as T from 'three'
import {V} from './build.js'
const {sin,cos,PI}=Math
const black=0x211d25,ivory=0xe5cda8,brass=0xb47747
export function homes(b,connected=false){
 const {add,box,block,rand,concrete,wood,glow,foliage,velvet,tube,cable,cylinder,shadow,halo,light}=b
 function plant(x,y,z,h,pot=true){
  if(pot){
   cylinder(x,y+.17*h,z,.208*h,.141*h,.34*h,rand()>.4?0x965138:0x555353)
   cylinder(x,y+.315*h,z,.223*h,.223*h,.065*h,0xc08460)
   cylinder(x,y+.35*h,z,.195*h,.195*h,.016*h,0x160d0c)
   if(y===0){block(x,z,.32*h,.32*h);shadow(x,z,1.55*h,1.35*h)}
  }
  const base=y+(pot?.35:0)*h
  for(let k=0;k<15;k++){
   const a=k*2.4+rand()*.4,length=(.35+.48*rand())*h
   const reach=(.11+.37*k/15)*h,rise=(.26+.65*rand())*h*(1-.62*k/15)
   const sx=x+sin(a)*reach*.47,sz=z+cos(a)*reach*.47
   tube(V(x,base,z),V(sx,base+rise,sz),.009*h,0x38582b,foliage,4)
   const g=new T.PlaneGeometry(1,1,4,12),p=g.attributes.position
   const width=length*((.13+.078*rand())*(.87+.48*sin(x*4+z)))
   for(let j=0;j<13;j++)for(let i=-2;i<=2;i++){
    const u=j/12,w=i*.5*width*Math.pow(sin(PI*u),.72)*(j%2?.88:1)
    const r=u*length*(.55+.26*k/15)
    p.setXYZ(j*5+i+2,sin(a)*r+cos(a)*w,length*(.38*sin(u*2.8)-u*.51*k/15)-Math.abs(w)*(.38+.29*sin(6*u+a)),cos(a)*r-sin(a)*w)
   }
   g.computeVertexNormals()
   add(g,new T.Color().setHSL(.23+rand()*.1,.38+rand()*.36,.17+.17*rand()),sx,base+rise,sz,foliage)
  }
 }
 function creeper(x,y,z,len){
  for(let j=0;j<4;j++){
   const phase=rand()*6,a=x+rand()*.51
   const n=Math.ceil(len*(.3+rand()*.7)/.1)
   let prev=V(a,y,z)
   for(let i=1;i<=n;i++){
    const q=V(a+.095*sin(i*.39+phase),y-i*.1,z+.09*sin(i*.74))
    tube(prev,q,.006,0x455026,foliage,3)
    const f=i%2?1:-1
    add(new T.SphereGeometry(.1,6,4).scale(.66,1.28,.12).rotateZ(f*.77).rotateY(phase+i*.45),
     i%3?0x4c792f:0x81913f,q.x+f*.05,q.y-.066,q.z,foliage)
    prev=q
   }
  }
 }
 function drape(x,z,s){
  const g=new T.PlaneGeometry(1,1,54,24),p=g.attributes.position
  for(let j=0;j<=24;j++)for(let i=0;i<=54;i++){
   const t=j/24,u=i/54,a=PI*15*u+.42*sin(u*14+t*4)
   p.setXYZ(j*55+i,s*(u*1.63+.235*sin(t*3.5)*(1-u)),3.15-3.12*t+.034*sin(a)*t,.128*sin(a)+.04*sin(a*2+t)+.074*cos(t*6))
  }
  g.computeVertexNormals();add(g,0x9a1423,x,0,z,velvet)
 }
 function chair(x,z,s){
  box(x,.46,z,.52,.086,.5,0x813326,wood,.024)
  for(const a of [-1,1])for(const d of [-1,1])
   tube(V(x+.23*a,0,z+.22*d),V(x+.208*a,d===s?.94:.44,z+.192*d),.022,brass)
  box(x,.86,z+s*.2,.53,.19,.066,0x793c27,wood,.024)
  block(x,z,.49,.48);shadow(x,z,1.37,1.13)
 }
 // Irregular plank seams, gathered drapes, low furniture and occupied tables.
 for(const s of [1,-1]){
  for(let j=0;j<36;j++){
   const c=new T.Color(0x91604a).multiplyScalar(.7+rand()*.49)
   box(0,-.072,s*(14.125+j*.25),28,.14,.246,c,wood)
  }
  box(0,3.29,s*18.6,28,.2,9.22,0x7e6555,concrete)
  if(connected&&s>0){
   // An unbroken edge of parquet dissolves into the strand.
   for(let i=0;i<8;i++)box(0,-.072,23.125+i*.25,28,.14,.246,i%2?0x85604a:0x91604a,wood)
  }else box(0,1.6,s*23.1,28,3.2,.24,0x927b6a,concrete)
  for(const x of [-14,-4,4,14]){
   box(x,1.6,s*18.55,.18,3.2,9.1,0xb09374,concrete)
   block(x,s*18.55,.18,9.1)
   for(const a of [-1,1])box(x+a*.11,.1,s*18.55,.06,.19,9,black)
  }
  for(const x of [-9,0,9]){
   const half=x?5:4
   const z=t=>s*t
   for(const d of [-1,1]){
    const w=half-1.68
    box(x+d*(1.68+w/2),1.58,z(14),w,3.18,.19,0xbba496,concrete)
    block(x+d*(1.68+w/2),z(14),w,.19)
    box(x+d*1.66,1.56,z(14),.087,3.18,.31,black)
    drape(x+d*1.27,z(14.24),d)
    plant(x+d*1.93,0,z(14.99),1.15+rand()*.55)
    creeper(x+d*1.65-.24,3.16,z(14.52),1.64)
   }
   box(x,3.05,z(14),3.4,.27,.23,black)
   box(x,.011,z(14),3.32,.03,.26,brass)
   box(x,3.09,z(13.88),2.6,.036,.04,s>0?0x59ffec:0xff5743,glow)
   const accent=x===0?(s>0?0xff5218:0x00ffcf):x*s<0?0xf61d55:0x397eff
   // Suspended pleated lamp and cloth cord.
   const lx=x+1.56*s,lz=z(17.48)
   cylinder(lx,2.73,lz,.013,.013,1.06,black)
   cylinder(lx,2.17,lz,.18,.43,.31,accent,glow)
   cylinder(lx,2.01,lz,.418,.418,.021,0xffce96,glow)
   halo(lx,2.02,lz,accent,2.43)
   light(lx,1.85,lz,accent,14,7)
   for(let j=0;j<24;j++){
    const a=j*PI/12
    tube(V(lx+.18*sin(a),2.33,lz+.18*cos(a)),V(lx+.435*sin(a),2.02,lz+.435*cos(a)),.006,brass)
   }
   // A set table. One chair has been pulled away.
   box(lx,.786,lz,1.36,.09,1.8,0xa37955,wood,.04);block(lx,lz,1.36,1.8)
   shadow(lx,lz,3.25,3.9)
   for(const a of [-1,1])for(const d of [-1,1])box(lx+a*.57,.39,lz+d*.81,.066,.78,.066,black)
   for(const a of [-1,1]){
    chair(lx,lz+a*(a===s?1.45:.96),a)
    cylinder(lx,.844,lz+a*.57,.205,.152,.027,ivory)
    cylinder(lx+.34,.92,lz+a*.52,.082,.068,.17,ivory)
    cylinder(lx+.34,1.007,lz+a*.52,.069,.069,.004,black)
    add(new T.TorusGeometry(.056,.012,5,14),brass,lx+.42,.929,lz+a*.52)
    box(lx-.27,.848,lz+a*.58,.018,.013,.29,ivory)
   }
   cylinder(lx,.995,lz,.104,.115,.32,0x274331)
   cylinder(lx,1.21,lz,.04,.07,.12,0x415339)
   plant(lx-.38,.84,lz,.41)
   const side=-s
   const sx=x+side*(half-1.05)
   // A low sofa, a mattress or a work station.
   if(x*s>0){
    box(sx,.71,z(18),1.27,.12,3.5,0xc98b71,wood)
    for(const k of [-1,0,1]){
     box(sx,.403,z(18+k*1.29),1,.69,.26,black)
     box(sx,1.28,z(18+k),.26,.84,.92,black)
     box(sx+s*.14,1.28,z(18+k),.022,.65,.8,0x58d7af,glow)
    }
   }else{
    box(sx,.235,z(18.94),1.42,.47,3.46,0x381420,wood,.09)
    for(let i=0;i<3;i++){
     box(sx,.555,z(17.81+1.13*i),1.39,.23,1.1,x?0xd7b7a2:0x963438,velvet,.105)
     box(sx+side*.56,.825,z(17.81+1.13*i),.294,.67,1.11,0x73202d,velvet,.116)
    }
    for(const d of [-1,1])box(sx,.71,z(18.94+1.68*d),1.46,.54,.22,0x73222a,velvet,.087)
   }
   block(sx,z(x*s>0?18:18.94),1.46,3.82)
   shadow(sx,z(18.94),3.23,6.35)
   plant(sx,0,z(16.09),1.64)
   plant(sx,0,z(21.7),1.32)
   // Kitchen on the back wall.
   const kx=x+s*(half-1.77)+(connected&&s>0&&x===0?.31:0)
   box(kx,.45,z(22.47),2.97,.92,.88,0x795a42,wood)
   box(kx,.935,z(22.47),3.12,.077,.98,ivory,concrete)
   block(kx,z(22.47),3.14,.95)
   for(let k=-2;k<=2;k++){
    box(kx+.59*k,2.29,z(22.68),.575,.86,.53,0x905543,wood)
    box(kx+.59*k,.79,z(22.006),.34,.037,.052,brass)
    box(kx+.59*k,2.02,z(22.397),.16,.032,.044,black)
   }
   box(kx,1.84,z(22.51),2.82,.045,.17,0xffd2b0,glow)
   for(let j=0;j<7;j++)cylinder(kx-.65+rand()*1.76,1.14,z(22.21+rand()*.47),.052,.091,.34,j%3?ivory:black)
   plant(kx-1.16,.98,z(22.46),.62)
   for(let i=0;i<4;i++){
    box(sx+side*.82,1.66+i*.37,z(18),.26,.042,3.6,0x956c49,wood)
    for(let j=0;j<17;j++){
     const h=.16+.164*rand()
     box(sx+side*.83,1.68+i*.37+h/2,z(16.38+j*.1),.185,h,.09,[0xb49868,0x466f72,0x953535,black][Math.floor(rand()*4)])
    }
   }
   creeper(sx+side*.69,2.83,z(19.46),1.4)
   box(x+side*.55,.006,z(18.84),2.14,.015,3.23,0xb03b30,concrete)
   for(const a of [-1,1])for(let k=0;k<3;k++)box(x+side*.55+a*(.91+k*.055),.016,z(18.84),.03,.004,3.17,k%2?ivory:black)
  }
 }
 return {plant,creeper}
}
