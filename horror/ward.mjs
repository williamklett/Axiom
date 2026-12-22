import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// The three monitors are captures of the game's own render target.
// Nothing is read from the user's device or saved between visits.
export function observation(ctx){
 const room=new T.Group()
 room.name='Observation'
 ctx.scene.add(room)
 room.visible=false
 const steel=0x172125,cream=0xacb7b8
 const parts=[]
 function solid(g,x,y,z,color){
  const geom=g.index?g.toNonIndexed():g
  const c=new T.Color(color),count=geom.attributes.position.count
  const rgb=new Float32Array(count*3)
  for(let i=0;i<count;i++)c.toArray(rgb,i*3)
  geom.setAttribute('color',new T.BufferAttribute(rgb,3))
  parts.push(geom.translate(x,y,z))
 }
 const box=(x,y,z,w,h,d,color)=>solid(new T.BoxGeometry(w,h,d),x,y,z,color)
 const cable=(x,y,z,r,h)=>solid(new T.CylinderGeometry(r,r,h,8),x,y,z,steel)
 function panel(x,y,z,w,h,mat){
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat)
  mesh.position.set(x,y,z);room.add(mesh);return mesh
 }
 // Rigid suspension, exterior maintenance rails, ceramic wall panels.
 for(const y of [-1.42,1.42]){
  box(0,y,0,6.86,.24,3.64,steel)
  box(0,y*.903,0,6.58,.08,3.37,cream)
 }
 for(const s of [-1,1]){
  box(3.31*s,0,0,.13,2.75,3.53,cream)
  for(const z of [-1.7,1.7]){
   box(3.35*s,0,z,.19,2.84,.19,steel)
   cable(3.35*s,26,z,.036,50)
  }
  for(let i=0;i<11;i++)box(3.44*s,.62-i*.12,.16,.075,.046,1.8,steel)
 }
 for(let i=-4;i<=4;i++)box(.74*i,0,-1.72,.73,2.74,.105,cream)
 const light=new T.MeshBasicMaterial({color:0xc8ffff})
 for(let i=-2;i<=2;i++){
  panel(1.22*i,1.175,.92,1.17,.068,light)
  box(1.22*i,1.19,.77,1.205,.158,.24,steel)
 }
 // Screens behind sealed glass. Scanning lines follow the display, not the lens.
 for(const [i,screen] of ctx.archive.frames.entries()){
  const x=(i-1)*2.07
  box(x,.34,-1.45,2.04,1.19,.26,steel)
  panel(x,.34,-1.299,1.92,1.08,new T.ShaderMaterial({
   uniforms:{feed:{value:screen.texture}},
   vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform sampler2D feed; varying vec2 st;
    void main(){
     vec3 c=texture2D(feed,st).rgb;
     float y=dot(c,vec3(.24,.67,.09));
     vec3 phosphor=(.009+1.74*sqrt(y))*vec3(.33,.85,.81);
     gl_FragColor=vec4(phosphor*(.88+.12*sin(st.y*126.)),1.);
    }`
  }))
 }
 box(0,-.36,-1.08,6.41,.103,.93,steel)
 for(let i=-9;i<=9;i++){
  box(i*.32,-.81,-1.2,.3,.81,.65,i===0?steel:cream)
  box(i*.32,-.51,-.866,.15,.018,.02,steel)
 }
 // An empty examination chair, its restraints still fastened.
 cable(0,-.99,.41,.093,.61)
 box(0,-1.205,.41,.62,.07,.54,steel)
 box(0,-.72,.38,.64,.12,.69,steel)
 solid(new T.BoxGeometry(.57,.86,.14).rotateX(-.22),0,-.26,.03,steel)
 box(0,.253,-.078,.3,.157,.126,steel)
 for(const s of [-1,1]){
  cable(s*.34,-.58,.42,.024,.26)
  box(s*.34,-.43,.42,.105,.077,.52,steel)
  solid(new T.TorusGeometry(.087,.014,6,18),s*.34,-.385,.54,cream)
  box(s*1.24,0,1.77,.034,2.72,.05,steel)
 }
 const frame=new T.Mesh(mergeGeometries(parts),new T.MeshPhongMaterial({
  vertexColors:true,shininess:63,specular:0x455352,emissive:0x080f11
 }))
 room.add(frame)
 panel(0,0,1.8,6.6,2.7,new T.MeshBasicMaterial({color:0x7bd4ce,transparent:true,opacity:.08,depthWrite:false}))
 const spill=new T.PointLight(0xb4faff,8,5,2)
 spill.position.set(.6,.95,.67);room.add(spill)
 // One moving part, trained on the camera even after the lights return.
 const lens=new T.Group()
 lens.position.set(2.76,.85,1.35);room.add(lens)
 boxLens(new T.BoxGeometry(.29,.27,.49),new T.MeshPhongMaterial({color:cream}),0)
 boxLens(new T.CylinderGeometry(.105,.105,.13,20).rotateX(Math.PI/2),new T.MeshPhongMaterial({color:steel}),.28)
 boxLens(new T.SphereGeometry(.036,12,8),new T.MeshBasicMaterial({color:0xff1e0a}),.354)
 function boxLens(g,m,z){const mesh=new T.Mesh(g,m);mesh.position.z=z;lens.add(mesh)}
 let raised=0
 return {
  show(t,yaw){
   raised=t
   const {x,y,z}=ctx.player
   room.position.set(x-8.6*Math.sin(yaw),y+4.55,z-8.6*Math.cos(yaw))
   room.rotation.set(.18,yaw,0,'YXZ')
   room.visible=true
  },
  hide(){room.visible=false},
  update(s){
   if(!room.visible)return
   const age=s.elapsed-raised
   if(age>26){room.visible=false;return}
   if(age>21)room.position.y+=s.dt*(age-21)*5
   lens.lookAt(ctx.cam.position)
  }
 }
}
