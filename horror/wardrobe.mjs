import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const {sin,cos,PI}=Math
// Horizontal sections [height, half-width, half-depth, forward offset,
// lateral offset]. A continuous seam runs up the back of each garment.
export function cut(rows,folds=0,seed=0,sides=24){
 const g=new T.PlaneGeometry(1,1,sides,rows.length-1)
 const p=g.attributes.position
 for(let j=0;j<rows.length;j++){
  const [y,w,d=w,z=0,x=0]=rows[j]
  for(let i=0;i<=sides;i++){
   const a=2*PI*(i/sides-.5)
   const ripple=sin(13*a+seed+.78*sin(4*y))+sin(7*a+3*y)*.68+.24*sin(a*19-5*y)
   const r=1+folds*ripple
   p.setXYZ(j*(sides+1)+i,x+w*sin(a)*r,y+folds*.18*sin(6*a+y*4),z+d*cos(a)*r)
  }
 }
 g.computeVertexNormals()
 return g
}

export function wetFabric(color,map,gloss=.17){
 const m=new T.MeshPhongMaterial({color,side:T.DoubleSide,bumpMap:map,bumpScale:.019,
  specular:new T.Color().setScalar(gloss*.08),shininess:24})
 m.onBeforeCompile=shader=>{
  shader.uniforms.weather={value:map}
  shader.fragmentShader='uniform sampler2D weather;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 uvWet=vBumpMapUv;
   float nap=texture2D(weather,uvWet*vec2(1.75,1.31)).r;
   float stain=texture2D(weather,uvWet*vec2(4.2,.61)).g;
   float darken=smoothstep(.0,.24,uvWet.y+.14*stain);
   float damage=texture2D(weather,uvWet*vec2(2.5,.69)+.17).r;
   float bleach=smoothstep(.13,.43,damage*.65+nap*.4);
   diffuseColor.rgb*=(.28+.66*nap+.49*stain)*(.27+.73*darken)*(.37+.93*bleach);
   diffuseColor.rgb*=mix(vec3(.38,.48,.42),vec3(1.),smoothstep(.1,.64,uvWet.y+damage*.37));
  `)
 }
 return m
}
function wear(parent,g,mat,x=0,y=0,z=0){
 const m=new T.Mesh(g,mat)
 m.position.set(x,y,z);parent.add(m)
 return m
}
function oval(x,y,z,rx,ry,rz){
 return new T.SphereGeometry(1,16,12).scale(rx,ry,rz).translate(x,y,z)
}
function strand(points,r){
 return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),8,r,5)
}
function joined(geos){
 return mergeGeometries(geos.map(g=>g.index?g.toNonIndexed():g))
}
function hand(side){
 const parts=[oval(0,0,0,.041,.076,.025)]
 for(let i=0;i<4;i++){
  const x=(i-1.5)*.019,l=.136+.021*cos(i*1.8-2.7)
  parts.push(strand([[x,-.038,0],[x*1.16,-.096,.002],[x*1.48,-l,.023]],.0076))
 }
 parts.push(strand([[-side*.023,.022,0],[-side*.055,-.036,.012],[-side*.053,-.07,.028]],.012))
 return joined(parts)
}

// Keep the chase controller's shoulder/hip pivots on the animated parts.
export function hunter(runner,map){
 const g=new T.Group(),body=new T.Group()
 g.name=runner?'Runner':'Reflection'
 const dark=wetFabric(runner?0x141415:0x0b1014,map,.031)
 const hood=wetFabric(0x191d1c,map,.047)
 const hips=runner?1.02:.82
 g.add(body);body.position.y=hips;body.rotation.x=runner?.32:.06
 const h=runner?.69:.59
 wear(body,cut([[h+.12,.079,.092,.042],[h+.052,.168,.113,.018],[h,.219,.131],[h-.12,.19,.12],
  [.28,.14,.109],[.106,.122,.089],[0,.161,.11],[-.11,.173,.123],[-.19,.187,.12]],.066,2),dark)
 const head=wear(body,cut([[.29,.003],[.262,.082,.098],[.184,.122,.148],[.094,.127,.14,.016],[.017,.1,.11,.03],[-.02,.073,.076,.04]],.037,1),hood,.014,h+.018,.078)
 head.rotation.z=runner?.32:-.13
 g.userData.legs=[];g.userData.arms=[]
 for(const s of [-1,1]){
  const leg=wear(g,cut([[.043,.087,.102],[0,.095,.098],[-hips*.31,.068,.081,.03],[-hips*.49,.051,.066,.063],
   [-hips*.66,.056,.069,.013],[-hips+.09,.038,.043,-.016],[-hips+.023,.041,.044]]),dark,.087*s,hips)
  wear(leg,oval(0,-hips+.047,.055,.052,.052,.126),dark)
  g.userData.legs.push(leg)
  const l=runner?.95:.65
  const arm=wear(body,cut([[.055,.02],[0,.072,.079],[-.094,.064,.072],[-l*.46,.043,.05,-.068,.038*s],
   [-l*.59,.052,.049,-.064,.04*s],[-l,.032,.035,.028,.045*s]],.067,s),dark,.198*s,h)
  wear(arm,hand(s),dark,s*.046,-l-.032,.03)
  g.userData.arms.push(arm)
 }
 if(!runner){
  const lamp=wear(g,oval(0,1.27,.18,.057,.057,.04),new T.MeshBasicMaterial({color:0xffedcd,fog:false}))
  lamp.visible=false;g.userData.lamp=lamp
 }
 return g
}
