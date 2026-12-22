import * as T from 'three'

// Render the world in linear light. Keep captions outside the optical effects.
export function recorder(gl){
 const hdr=gl.extensions.has('EXT_color_buffer_float')
 const frame=new T.WebGLRenderTarget(1,1,{
  type:hdr?T.HalfFloatType:T.UnsignedByteType,
  generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
 })
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 // Retain one low-resolution luminance exposure in screen coordinates.
 // The retinal imprint stays put when the player turns.
 const imprint=new T.WebGLRenderTarget(512,288)
 const copy=new T.Scene()
 copy.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:frame.texture})))
 const uniforms={
  imprint:{value:imprint.texture},light:{value:0},ghost:{value:0},
  picture:{value:frame.texture},clock:{value:0},size:{value:new T.Vector2()},
  gain:{value:1},turn:{value:new T.Vector2()}
 }
 const mat=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms,
  vertexShader:`varying vec2 tex;
   void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   varying vec2 tex;
   uniform sampler2D picture,imprint;
   uniform float light,ghost;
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
    float grain=hash(floor(tex*size)+floor(clock*24.));
    c+=(grain-.5)*(.056-.031*min(1.,c.g));
    gl_FragColor=vec4(c,1.);
   }`})
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))

 let lastYaw=0,lastPitch=0
 return function render(world,cam,now,dt,pulse){
  uniforms.light.value=pulse.light
  uniforms.ghost.value=pulse.ghost
  const size=gl.getDrawingBufferSize(uniforms.size.value)
  if(frame.width!==size.x||frame.height!==size.y)frame.setSize(size.x,size.y)
  const {x:pitch,y:yaw}=cam.rotation
  uniforms.turn.value.set((yaw-lastYaw)*.14,(lastPitch-pitch)*.19)
  lastYaw=yaw;lastPitch=pitch
  uniforms.clock.value=now
  const sky=Math.max(0,Math.cos(yaw))*Math.min(1,Math.max(0,.55+pitch*1.65))
  uniforms.gain.value+=(1.49-.53*sky-uniforms.gain.value)*(1-Math.exp(-dt*3))
  gl.setRenderTarget(frame)
  gl.render(world,cam)
  if(pulse.capture){
   gl.setRenderTarget(imprint)
   gl.render(copy,camera)
  }
  gl.setRenderTarget(null)
  gl.render(scene,camera)
 }
}
