import * as T from 'three'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'

// One real mirrored camera for the flooded depression on the south trail.
// Limit the reflection pass to scenery, excluding underwater ground and particles.
export function tidePool(scene,wind,sky,terrain,sea){
 const pool=new Reflector(new T.PlaneGeometry(13,19),{
  textureWidth:640,textureHeight:384,multisample:0,
  shader:{
   uniforms:{...Reflector.ReflectorShader.uniforms,time:{value:0}},
   vertexShader:`
    uniform mat4 textureMatrix;
    varying vec4 mirror;
    varying vec3 world;
    void main(){
     mirror=textureMatrix*vec4(position,1.);
     world=(modelMatrix*vec4(position,1.)).xyz;
     gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
   fragmentShader:`
    uniform sampler2D tDiffuse;
    uniform float time;
    varying vec4 mirror;
    varying vec3 world;
    float hash(vec2 q){
     vec3 p=fract(q.xyx*.1031);p+=dot(p,p.yzx+33.33);
     return fract((p.x+p.y)*p.z);
    }
    float noise(vec2 p){
     vec2 a=floor(p),f=fract(p);
     f=f*f*(3.-2.*f);
     return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
    }
    vec2 drop(vec2 p){
     vec2 i=floor(p);
     vec2 r=fract(p)-.5;
     float life=fract(time*1.21+hash(i)*9.);
     float x=length(r)-life*.44;
     return r*sin(x*104.)*exp(-abs(x)*17.)*(1.-life);
    }
    void main(){
     vec2 q=world.xz;
     float grit=noise(26.*q);
     float bank=length((q-vec2(1.25,23.5))/vec2(5.4,9.3))+.28*noise(q*1.3)+.12*grit;
     if(bank>1.04)discard;
     vec2 ripple=drop(q*2.)+drop(q*3.1+1.7);
     float rough=noise(q*vec2(5.,28.)+time*.9)-.5;
     vec2 uv=mirror.xy/mirror.w+.10*ripple+vec2(.002,.016)*rough;
     vec3 view=normalize(cameraPosition-world);
     float fresnel=.15+.67*pow(1.-view.y,2.);
     vec3 radiance=texture2D(tDiffuse,uv).rgb;
     float edge=smoothstep(.74,1.04,bank);
     gl_FragColor=vec4(radiance*(.66+.29*grit)+vec3(.006,.014,.015),fresnel*(1.-edge));
    }`
  }
 })
 pool.position.set(1.25,1.61,23.5);pool.rotation.x=-Math.PI/2
 pool.material.transparent=true;pool.material.depthWrite=false
 pool.material.uniforms.time=wind
 pool.camera.layers.set(1)
 // Reuse stationary views between changes in the lantern and cloud lighting.
 const reflect=pool.onBeforeRender,last=new T.Matrix4(),projection=new T.Matrix4()
 let stamp=-1
 pool.onBeforeRender=function(gl,world,camera){
  if(last.equals(camera.matrixWorld)&&projection.equals(camera.projectionMatrix)&&wind.value-stamp<.1)return
  last.copy(camera.matrixWorld);projection.copy(camera.projectionMatrix);stamp=wind.value
  reflect.call(this,gl,world,camera)
 }
 scene.traverse(obj=>{
  if(obj.isLight||obj===sky){obj.layers.enable(1);return}
  if(!obj.isMesh||obj.geometry===terrain||obj===sea||obj.isInstancedMesh)return
  // Keep silhouettes and skip details smaller than a reflected pixel.
  if(obj.position.y>0&&obj.geometry.attributes.position.count>3000)return
  obj.geometry.computeBoundingSphere()
  if(obj.geometry.boundingSphere.radius>.8)obj.layers.enable(1)
 })
 scene.add(pool)
 return pool
}

// Windborne spray. Layering thin irregular banks at different depths gives
// a changing silhouette as the player walks through the low ground.
export function spray(scene,wind,haze,density){
 const g=new T.PlaneGeometry(1,1)
 const m=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{clock:wind,haze,density},
  vertexShader:`
   varying vec2 tex;
   varying float dist;
   varying float seed;
   void main(){
    tex=uv;
    seed=instanceMatrix[3].x;
    vec4 p=viewMatrix*instanceMatrix*vec4(position,1.);
    dist=-p.z;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform vec3 haze;
   uniform float clock,density;
   varying vec2 tex;
   varying float dist,seed;
   float hash(vec2 p){
    vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.3);
    return fract((q.x+q.y)*q.z);
   }
   float n(vec2 p){
    vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
   }
   void main(){
    vec2 p=tex*vec2(7.,2.)+seed;
    p.x-=clock*.24;
    float a=n(p)+.54*n(p*2.17+clock*.1)+.24*n(p*6.4);
    float falloff=max(0.,1.-dot(tex-.5,tex-.5)*4.);
    float opacity=smoothstep(2.,12.,dist)*falloff*falloff*smoothstep(.45,1.43,a)*.32;
    gl_FragColor=vec4(haze*vec3(1.48,1.54,1.57),opacity);
   }`
 })
 const banks=new T.InstancedMesh(g,m,35),pose=new T.Object3D()
 for(let i=0;i<35;i++){
  const a=i*2.39996,r=i<23?38+i%5:6+(i%7)*3.8
  pose.rotation.y=-a
  pose.position.set(r*Math.cos(a),i<23?1.2:2.16+.65*Math.cos(i),r*Math.sin(a))
  pose.scale.set(i<23?45:23,i<23?6:3.3,1)
  pose.rotateY(Math.PI*.5+.39*Math.sin(i))
  pose.updateMatrix();banks.setMatrixAt(i,pose.matrix)
 }
 scene.add(banks)
}
