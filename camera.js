import * as T from 'three'

// Render the world in linear light. Keep captions outside the optical effects.
export function recorder(gl,archive){
 const hdr=gl.extensions.has('EXT_color_buffer_float')
 const frame=new T.WebGLRenderTarget(1,1,{
  type:hdr?T.HalfFloatType:T.UnsignedByteType,
  generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
 })
 // Depth stays independent in the two worlds. Blend exposed light before
 // the shared optical effects, so rain, grain and lens motion occur once.
 // Where the island is solid and close, retain its silhouette over the city.
 const depth=gl.capabilities.isWebGL2||gl.extensions.has('WEBGL_depth_texture')
 if(depth&&archive)frame.depthTexture=new T.DepthTexture(1,1)
 const second=new T.WebGLRenderTarget(1,1,{type:frame.texture.type})
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 // Retain one low-resolution luminance exposure in screen coordinates.
 // The retinal imprint stays put when the player turns.
 const imprint=new T.WebGLRenderTarget(512,288)
 const copy=new T.Scene()
 copy.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:frame.texture})))
 const uniforms={
  lid:{value:0},dustTravel:{value:new T.Vector2()},loss:{value:0},drift:{value:new T.Vector3()},
  imprint:{value:imprint.texture},light:{value:0},ghost:{value:0},
  ranges:{value:new T.Vector2()},islandDepth:{value:frame.depthTexture},
  other:{value:second.texture},overlap:{value:0},picture:{value:frame.texture},clock:{value:0},size:{value:new T.Vector2()},
  gain:{value:1},turn:{value:new T.Vector2()}
 }
 const mat=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms,
  vertexShader:`varying vec2 tex;
   void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   varying vec2 tex;
   uniform sampler2D picture,imprint,other;
   uniform float overlap;uniform sampler2D islandDepth;uniform vec2 ranges;
   uniform float light,ghost,loss,lid;
   uniform vec3 drift;
   uniform vec2 dustTravel;
   uniform vec2 size,turn;

   uniform float gain,clock;
   float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
    q+=dot(q,q.yzx+19.19);
    return fract((q.x+q.y)*q.z);
   }
   // Rain collects on the protective glass, then drains under its own weight.
   vec3 bead(vec2 p,float t){
    vec2 cell=floor(p);
    float seed=hash(cell);
    float age=fract(t*(.09+.13*seed)+seed*31.);
    vec2 center=vec2(.18+.64*seed,.70-.4*age*age-.17*hash(cell.yx));
    vec2 delta=(fract(p)-center)*vec2(1.,.83);
    float radius=.038+.059*hash(cell+3.);
    float strength=smoothstep(.0,.17,age)*(1.-smoothstep(.54,.97,age))*step(.73,seed);
    return vec3(delta/radius, strength*(1.-smoothstep(.28,1.,length(delta)/radius)));
   }
   void main(){
    vec2 v=tex-.5;
    float radial=dot(v,v);
    vec2 uv=.5+v*(.968+.058*radial);
    // A piece of the image leaves its original position. The last
    // intact patch contracts toward the center as the observer is erased.
    float debris=0.;
    float shed=0.;
    vec2 offset=vec2(0.);
    if(loss>.012){
     vec2 flow=drift.xy+v*drift.z+vec2(0.,.12);
     float edge=smoothstep(.02,.41,radial);
     float exposed=loss*(edge+.72*loss);
     vec2 cell=tex*size/2.6;
     float seed=hash(floor(cell));
     float pore=hash(floor(cell*.18));
     shed=smoothstep(.55,1.04,exposed+.43*seed+.19*pore);
     float life=fract(clock*.49+pore*1.7);
     offset=flow*life*(.035+.15*loss)*(.26+.74*seed);
     uv=clamp(uv-offset*shed,.002,.998);
     vec2 dust=floor((tex-dustTravel)*size/1.65);
     debris=smoothstep(.978,1.,hash(dust))*exposed;
    }
    vec2 pix=1./size;
    vec2 local=uv*vec2(size.x/size.y,1.);
    vec3 drop=bead(local*8.4+1.17,clock);
    uv+=drop.xy*drop.z*.045;
    vec2 fringe=v*radial*.005;
    float focus=.24+drop.z*3.+.54*radial;
    vec3 c=textureLod(picture,uv,focus).rgb;
    c.r=textureLod(picture,uv+fringe,focus).r;
    c.b=textureLod(picture,uv-fringe,focus).b;
    vec2 trail=clamp(turn,vec2(-.014),vec2(.014));
    c=c*.58+.24*textureLod(picture,uv+trail*.41+pix*.48,focus).rgb+
      .18*textureLod(picture,uv+trail*.86-pix*.48,focus).rgb;
    vec3 near=textureLod(picture,uv,3.5).rgb;
    vec3 far=textureLod(picture,uv,5.9).rgb;
    c+=max(near-.19,0.)*.21+max(far-.15,0.)*.16;
    c=mix(c,far,.034+.24*drop.z);
    if(overlap>0.){
     // Bands of refraction migrate through the double exposure.
     // Both distortion and colour separation vanish at either endpoint.
     float haze=4.*overlap*(1.-overlap);
     float ripple=sin(uv.y*24.+clock*1.4+sin(uv.x*16.-clock));
     float vein=sin(uv.x*61.+ripple*1.6+clock*.6);
     vec2 offset=haze*vec2(.0026*vein,.0018*ripple);
     vec3 room=texture2D(other,uv+offset).rgb;
     room.r=texture2D(other,uv+offset*1.55).r;
     room.b=texture2D(other,uv+offset*.42).b;
     float amount=overlap+haze*(vein*.042+ripple*.035);
     if(ranges.x>0.){
      float depth=texture2D(islandDepth,uv).r;
      float distanceToIsland=ranges.x*ranges.y/mix(ranges.y,ranges.x,depth);
      amount*=1.-.48*(1.-smoothstep(.35,1.9,distanceToIsland))*haze;
     }
     vec3 mixed=mix(sqrt(max(c,vec3(0.))),sqrt(max(room,vec3(0.))),amount);
     vec3 film=.5+.5*cos(vec3(0.,2.1,4.2)+ripple*2.6+vein*.42+clock*.43);
     float crest=pow(.5+.5*vein,8.);
     c=mixed*mixed+haze*haze*(.002+.009*crest)*film;
    }
    // Veiling glare blooms from the exposed sky and wet reflections.
    c+=light*(.14+min(far,vec3(1.))*.72)*vec3(.81,.91,1.);
    c*=gain*(1.-radial*.90)*(1.+light*1.47-ghost*.94);
    c=c*(1.+c*.13)/(1.+c*.57);
    c=mix(c,vec3(dot(c,vec3(.26,.62,.12))),.11);
    c=pow(max(c,vec3(.0)),vec3(.46));
    c=c*vec3(.995,1.016,1.)+vec3(.009,.015,.019);
    float low=1.-smoothstep(.08,.52,c.g);
    c*=mix(vec3(1.035,.965,1.012),vec3(.73,.82,.96),low);
    if(ghost>.001){
     vec3 held=texture2D(imprint,.5+v*(.968+.058*radial)).rgb;
     float burn=smoothstep(.09,.86,dot(held,vec3(.26,.62,.12)));
     c+=ghost*(vec3(.115,.062,.12)-burn*vec3(.19,.26,.12));
    }
    c*=1.-.64*shed;
    c+=vec3(.72,.83,.87)*debris;
    float grain=hash(floor(tex*size)+floor(clock*24.));
    c+=(grain-.5)*(.056-.031*min(1.,c.g));
    // Darken from both edges of the lens. No white exposure on return.
    if(lid>0.){
     float edge=abs(v.y+.036*sin(v.x*5.))+.24*v.x*v.x;
     c*=1.-smoothstep(.63-.79*lid,.75-.79*lid,edge);
    }
    gl_FragColor=vec4(c,1.);
   }`})
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))

 let lastYaw=0,lastPitch=0
 return function render(world,cam,now,dt,pulse,loss,drift,reduced,lid=0,layer=null){
  uniforms.lid.value=lid
  uniforms.loss.value=reduced?0:loss
  uniforms.drift.value.copy(drift)
  uniforms.light.value=pulse.light
  uniforms.ghost.value=pulse.ghost
  const size=gl.getDrawingBufferSize(uniforms.size.value)
  if(frame.width!==size.x||frame.height!==size.y)frame.setSize(size.x,size.y)
  const {x:pitch,y:yaw}=cam.rotation
  uniforms.turn.value.set((yaw-lastYaw)*.14,(lastPitch-pitch)*.19)
  lastYaw=yaw;lastPitch=pitch
  const delta=now-uniforms.clock.value
  uniforms.dustTravel.value.x+=drift.x*delta*.042
  uniforms.dustTravel.value.y+=(drift.y+.12)*delta*.042
  uniforms.clock.value=now
  const sky=Math.max(0,Math.cos(yaw))*Math.min(1,Math.max(0,.55+pitch*1.65))
  uniforms.gain.value+=(1.49-.53*sky-uniforms.gain.value)*(1-Math.exp(-dt*3))
  const solid=layer?.weight===1
  uniforms.overlap.value=solid?0:layer?.weight||0
  if(uniforms.overlap.value>0){
   if(frame.depthTexture)uniforms.ranges.value.set(cam.near,cam.far)
   const ratio=.8
   const w=Math.ceil(size.x*ratio),h=Math.ceil(size.y*ratio)
   if(second.width!==w||second.height!==h)second.setSize(w,h)
   gl.setRenderTarget(second)
   gl.render(layer.scene,layer.camera)
  }
  gl.setRenderTarget(frame)
  if(solid)gl.render(layer.scene,layer.camera)
  else gl.render(world,cam)
  if(archive?.capture>=0){
   gl.setRenderTarget(archive.frames[archive.capture])
   gl.render(copy,camera)
   archive.capture=-1
  }
  if(pulse.capture){
   gl.setRenderTarget(imprint)
   gl.render(copy,camera)
  }
  gl.setRenderTarget(null)
  gl.render(scene,camera)
 }
}
