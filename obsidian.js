import * as T from 'three'

// Run the tracer only inside the rig's bounds. All distances are in metres
// in the root's coordinates. Use the same sky and height field as the island.
export function obsidian({root,chest,head,limbs,marineLight,bed,sun,tower,beacon,soil}){
 const joints=[],pose=[]
 function joint(node,x,y,z){
  joints.push([node,new T.Vector3(x,y,z)])
  pose.push(new T.Vector3())
 }
 joint(chest,0,0,0)
 joint(head,0,.115,.028)
 joint(head,0,.21,.018)
 for(const {hip,knee,ankle,shoulder,elbow} of limbs){
  joint(hip,0,0,0);joint(knee,0,0,0);joint(ankle,0,0,0);joint(ankle,0,-.017,.147)
  joint(shoulder,0,0,0);joint(elbow,0,0,0);joint(elbow,0,-.34,0);joint(elbow,0,-.528,.012)
 }
 const inverse=new T.Matrix4()
 const spine=new T.Matrix3()
 const uniforms={spine:{value:spine},...marineLight,pose:{value:pose},bed:{value:bed},soil:{value:soil},
  inverseRoot:{value:inverse},tower:{value:tower},lamp:{value:beacon.color},
  solar:{value:sun.position.clone().normalize()}}
 const geometry=new T.BoxGeometry(2.86,2.9,2.75).translate(0,1.21,0)
 const mat=new T.ShaderMaterial({
  side:T.BackSide,uniforms,
  vertexShader:`
   varying vec3 exitPoint;
   void main(){
    exitPoint=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 exitPoint;
   uniform mat3 spine;
   uniform mat4 inverseRoot,modelMatrix,projectionMatrix;
   uniform sampler2D sky,bed,soil;
   uniform vec3 pose[19],solar,tower,lamp,haze;
   uniform float radiance,density;
   float blendSurface(float a,float b,float r){
    float h=max(0.,r-abs(a-b))/r;
    return min(a,b)-h*h*r*.25;
   }
   float bone(vec3 p,vec3 a,vec3 b,float ra,float rb){
    vec3 ab=b-a;
    float t=clamp(dot(p-a,ab)/dot(ab,ab),0.,1.);
    return length(p-a-ab*t)-mix(ra,rb,t);
   }
   float oval(vec3 p,vec3 radius){
    vec3 u=p/radius;
    float k=length(u);
    return k*(k-1.)/max(.0001,length(u/radius));
   }
   float field(vec3 p){
    vec3 c=pose[0];
    vec3 q=(p-c)*spine;
    float d=oval(q-vec3(0.,.235,0.),vec3(.139,.32,.112));
    d=blendSurface(d,oval(q,vec3(.173,.154,.13)),.076);
    d=blendSurface(d,oval(q-vec3(0.,.426,0.),vec3(.208,.18,.14)),.079);
    d=blendSurface(d,bone(p,c+spine*vec3(0.,.53,0.),pose[1],.082,.060),.081);
    vec3 axis=normalize(pose[2]-pose[1]);
    vec3 h=p-mix(pose[1],pose[2],.48);
    float along=dot(h,axis);
    float skull=length(h-axis*along*.31)-.133-.088*along;
    d=blendSurface(d,skull,.044);
    d=blendSurface(d,bone(p,pose[7],pose[15],.085,.085),.112);
    for(int i=3;i<19;i+=8){
     float leg=bone(p,pose[i],pose[i+1],.106,.064);
     leg=blendSurface(leg,bone(p,pose[i+1],pose[i+2],.064,.043),.094);
     leg=blendSurface(leg,bone(p,pose[i+2],pose[i+3],.057,.04),.037);
     d=blendSurface(d,leg,.063);
     float arm=bone(p,pose[i+4],pose[i+5],.081,.051);
     arm=blendSurface(arm,bone(p,pose[i+5],pose[i+6],.051,.034),.078);
     arm=blendSurface(arm,bone(p,pose[i+6],pose[i+7],.034,.024),.055);
     d=blendSurface(d,arm,.043);
    }
    return d;
   }
   vec3 normalAt(vec3 p){
    vec2 h=vec2(.0014,0.);
    return normalize(vec3(field(p+h.xyy)-field(p-h.xyy),
     field(p+h.yxy)-field(p-h.yxy),field(p+h.yyx)-field(p-h.yyx)));
   }
   float terrain(vec2 x){
    vec2 uv=clamp(x*2.+124.,0.,247.999);
    ivec2 i=ivec2(uv);
    vec2 f=fract(uv);
    return mix(mix(texelFetch(bed,i,0).r,texelFetch(bed,i+ivec2(1,0),0).r,f.x),
     mix(texelFetch(bed,i+ivec2(0,1),0).r,texelFetch(bed,i+ivec2(1),0).r,f.x),f.y);
   }
   // A single specular bounce, testing the lighthouse and terrain before
   // escaping to the solar disc and overcast environment.
   vec3 traceLight(vec3 o,vec3 r){
    vec2 q=o.xz-tower.xz;
    float a=max(.00001,dot(r.xz,r.xz)),b=dot(q,r.xz);
    float dis=b*b-a*(dot(q,q)-6.76);
    float hit=dis>0.?(-b-sqrt(dis))/a:-1.;
    float y=o.y+hit*r.y-tower.y;
    if(hit<=0.||y<0.||y>19.)hit=120.;
    float t=.025;
    for(int i=0;i<26;i++){
     if(t>=hit||t>58.)break;
     vec3 p=o+t*r;
     if(p.y>5.&&r.y>0.)break;
     float h=p.y-max(.0,terrain(p.xz));
     if(h<.018){
      if(p.y<.025)return mix(vec3(.044,.071,.081),haze,smoothstep(2.,19.,t));
      return mix(textureLod(soil,p.xz*.21,3.).rgb*.13,haze,smoothstep(2.,26.,t));
     }
     t+=max(.035,h*.82);
    }
    if(hit<120.)return y>16.&&y<18.?lamp:vec3(.045,.05,.049);
    vec2 uv=vec2(.5+atan(r.x,-r.z)/6.283185,.405+.379*asin(clamp(r.y,-1.,1.)));
    vec3 clouds=textureLod(sky,clamp(uv,0.,.999),1.85).rgb;
    float dusk=smoothstep(.014,.034,density);
    clouds*=mix(vec3(1.),vec3(.65,.17,.46),dusk)*radiance;
    vec3 c=mix(haze,clouds,smoothstep(-.025,.14,r.y));
    c+=vec3(.09,.14,.18)*smoothstep(-.04,.43,r.y);
    float alignment=max(dot(r,solar),0.);
    return c+vec3(1.,.83,.59)*(42.*pow(alignment,355.)+6.*pow(alignment,24.))*(1.-.75*dusk);
   }
   void main(){
    vec3 origin=(inverseRoot*vec4(cameraPosition,1.)).xyz;
    vec3 dir=normalize(exitPoint-origin);
    vec3 inv=1./(dir+vec3(1e-7));
    vec3 low=(vec3(-1.43,-.24,-1.375)-origin)*inv;
    vec3 high=(vec3(1.43,2.66,1.375)-origin)*inv;
    vec3 start=min(low,high);
    float t=max(.04,max(start.x,max(start.y,start.z)));
    float end=length(exitPoint-origin);
    vec3 p;bool found=false;
    for(int i=0;i<80;i++){
     p=origin+t*dir;
     float d=field(p);
     if(d<.00016){found=true;break;}
     t+=d*.81;
     if(t>end)break;
    }
    if(!found)discard;
    vec3 n=normalAt(p);
    vec3 bounce=reflect(dir,n);
    vec4 world=modelMatrix*vec4(p,1.);
    vec4 clip=projectionMatrix*viewMatrix*world;
    gl_FragDepth=clip.z/clip.w*.5+.5;
    vec3 incoming=traceLight(world.xyz,mat3(modelMatrix)*bounce);
    float fresnel=.135+.69*pow(1.-clamp(dot(n,-dir),0.,1.),4.);
    vec3 col=vec3(.0012,.0016,.0022)+incoming*fresnel;
    col=col/(1.+col*.77);
    // Alpha is the recorder's native-resolution mask.
    gl_FragColor=vec4(col,0.);
   }`
 })
 const surface=new T.Mesh(geometry,mat)
 surface.name='Obsidian';root.add(surface)
 return ()=>{
  root.updateWorldMatrix(true,true)
  spine.setFromMatrix4(chest.matrix)
  inverse.copy(root.matrixWorld).invert()
  joints.forEach(([node,p],i)=>pose[i].copy(p).applyMatrix4(node.matrixWorld).applyMatrix4(inverse))
 }
}
