import * as T from 'three'

// Two separate elevations across the water. Draw the skyline once, with
// a continuous periodic profile, then let the player's position supply parallax.
export function highland(scene,{haze,airTime,surge,sky,blackout}){
 let seed=8594
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const {sin,cos,PI}=Math
 const w=4096,h=640
 for(const far of [true,false]){
  const radius=far?156:94
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d')
  function crest(x){
   const a=2*PI*(x/w-.5)
   const valley=1-Math.exp(-9*(1-cos(a)))
   return 544-(far?98:47)-valley*(far?142:94)
    -43*sin(6*a+.8*far)-19*sin(11*a+far)-9*sin(24*a)-4*sin(48*a+1)-2*sin(94*a)
  }
  // Red stores the forest, green the amber lights, blue the tower beacons.
  // Wind-cut gullies behind successive bands of spruce.
  for(let i=0;i<7;i++){
   for(let x=0;x<w;x++){
    const a=2*PI*x/w
    const y=crest(x)+i*(29+10*sin(7*a+1.15*i))+13*sin(23*a+i)*Math.min(i,1)+rnd()*4
    const ravine=sin(49*a+i*.5)+.64*sin(121*a+i*.93)+.21*cos(301*a)
    const ink=Math.floor(115+ravine*24+17*cos(i*1.93)+rnd()*29)
    c.fillStyle='rgb('+ink+',0,0)'
    c.fillRect(x,y,1,h)
   }
  }
  for(let x=0;x<w;x+=.55+rnd()*2){
   const y=crest(x)+3,size=(far?5:9)*(1+1.7*rnd()**2)
   c.fillStyle='rgb('+Math.floor(77+rnd()*92)+',0,0)'
   c.fillRect(x,y-size,.8,size)
   for(let j=1;j<=7;j++){
    const r=size*(.028+j*.023)*(.54+.58*rnd())
    c.fillRect(x-r,y-size*(1-j/9),2*r,size*.18)
   }
  }
  if(!far){
   function line(x,y,u,v,thick=.82){
    c.lineWidth=thick;c.strokeStyle='#340000'
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
   }
   function glow(x,y,red){
    const g=c.createRadialGradient(x,y,0,x,y,red?9:3.3)
    const color=red?'0,0,255':'0,239,0'
    g.addColorStop(0,'rgba('+color+',1)')
    g.addColorStop(.17,'rgba('+color+',.58)')
    g.addColorStop(.36,'rgba('+color+',.14)')
    g.addColorStop(1,'rgba('+color+',0)')
    c.fillStyle=g;c.fillRect(x-10,y-10,20,20)
   }
   for(const x of [285,938,1671,2349,2820,3492]){
    const base=crest(x)+13,top=base-105-rnd()*70
    for(const side of [-1,1]){
     line(x+side*4,base,x+side,top,1.15)
     line(x,top+26,x+side*62,base,.58)
     for(let k=0;k<11;k++){
      const y=base-k*11
      if(y>top+15)line(x-3*side,y,x+3*side,y-11,.68)
     }
    }
    line(x,base,x,top-6,1.3)
    glow(x,top-6,true);glow(x,top+48,true)
    // Sparse porch lights turning the corner of the ridge.
    for(let i=0;i<9;i++){
     const dx=35+rnd()*109
     glow(x+dx,crest(x+dx)+18+16*sin(dx*.032)+rnd()*17,false)
    }
   }
  }
  const map=new T.CanvasTexture(canvas)
  map.wrapS=T.RepeatWrapping
  const ratio=2*PI*radius/w
  const m=new T.Mesh(new T.CylinderGeometry(radius,radius,h*ratio,384,1,true),new T.ShaderMaterial({
   side:T.BackSide,uniforms:{ridge:{value:map},haze,sky,airTime,surge,blackout,distant:{value:far?1:0}},
   vertexShader:`varying vec2 st;
    void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 st;
    uniform sampler2D ridge,sky;
    uniform vec3 haze;
    uniform float airTime,surge,blackout,distant;
    void main(){
     vec4 ink=texture2D(ridge,st);
     if(ink.a<.38)discard;
     vec2 cloudUV=vec2(st.x*4.+airTime*.0018,st.y*.48+.42);
     float cloud=texture2D(sky,cloudUV).r;
     float mist=1.-smoothstep(.14,.56,st.y-.13*cloud);
     float ribbon=exp(-abs(st.y-.31-.081*sin(st.x*54.)-.04*cloud)*16.);
     vec3 col=haze*(.093+.37*ink.r+.24*distant+.39*mist+.22*cloud+.16*ribbon)*vec3(.75,.86,1.07);
     col+=vec3(.041,.052,.087)*surge;
     float beacon=smoothstep(-.65,.8,sin(airTime*1.36+st.x*19.));
     // The valley loses power in sections. Traffic keeps moving.
     float power=1.-smoothstep(.035,.16,blackout*(.67+.4*sin(st.x*47.)));
     col+=power*(vec3(4.,.065,.03)*ink.b*(.13+.87*beacon)+vec3(1.38,.46,.14)*ink.g);
     if(distant<.5){
      float theta=st.x*6.283185;
      float road=.232+.033*sin(theta*11.)+.018*sin(theta*23.);
      float stretch=fract(st.x*6.+airTime*.011);
      vec2 delta=vec2((stretch-.5)*682.,(st.y-road)*640.);
      float beams=exp(-length(delta)*.51)+exp(-length(delta+vec2(2.6,0.))*.69);
      float trees=smoothstep(-.22,.81,sin(theta*115.)+.63*sin(theta*272.));
      col+=vec3(2.1,1.65,1.18)*beams*trees;
     }
     gl_FragColor=vec4(col,1.);
    }`
  }))
  m.position.y=(544-h/2)*ratio
  scene.add(m)
 }
}
