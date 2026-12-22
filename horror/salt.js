// Material tags are constant per triangle, so an entire site stays one draw.
// Projected UVs are in metres. The photograph supplies fine grain, the
// larger stain follows rain down a board or a sheet of metal.
export function salt(T,map,{lime,bark,wrack}){
 const m=new T.MeshPhongMaterial({vertexColors:true,map,bumpMap:lime,bumpScale:.022,
  specular:0x717772,shininess:46,side:T.DoubleSide})
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{timber:{value:bark},mineral:{value:lime},beach:{value:wrack}})
  s.vertexShader='attribute vec2 finish;varying vec2 surface;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   surface=finish;
  `)
  s.fragmentShader='varying vec2 surface;uniform sampler2D timber,mineral,beach;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   vec2 st=vMapUv;
   float type=surface.x;
   float dirt=texture2D(map,st*vec2(.28,.12)).r;
   float runs=texture2D(map,st*vec2(1.1,.085)+.44).r;
   float grain=texture2D(mineral,st*.68).r;
   float salt=smoothstep(.13,.55,grain*.83+dirt*.41+runs*.19);
   float gloss=.38;
   vec3 finishColor=vec3(1.);
   if(type<.5){
    vec2 board=st*vec2(1.8,.36);
    board.x+=.019*sin(st.y*6.+st.x*11.)+.032*grain;
    float knots=texture2D(timber,board).g;
    float fiber=texture2D(timber,board*vec2(2.,.74)).r;
    float worn=smoothstep(.23,.62,knots*1.7+fiber+.29*runs+.31*grain);
    finishColor=mix(vec3(.22,.19,.16),vec3(1.31,1.36,1.32),worn);
    finishColor*=.58+.59*salt+.51*grain;
    gloss=.11+.37*knots;
   }else if(type<1.5){
    float oxide=smoothstep(.35,.64,dirt*.5+grain*.64+runs*.42);
    finishColor=mix(vec3(.92,1.,1.05),vec3(.82,.33,.154),oxide)*(.29+1.49*grain);
    gloss=mix(1.,.19,oxide);
   }else if(type<2.5){
    vec3 stone=texture2D(beach,st*.41).rgb;
    finishColor=vec3(.31+1.8*grain)*(.51+stone*2.2);
    finishColor=mix(finishColor,vec3(.29,.39,.21),.61*smoothstep(.55,.84,dirt+.3*runs));
    gloss=.012+.094*grain;
   }else{
    finishColor=vec3(.62+.21*grain+.24*dirt);
    gloss=.043;
   }
   float wet=1.-smoothstep(.03,.64,surface.y);
   diffuseColor.rgb*=finishColor*mix(vec3(1.),vec3(.44,.51,.42),wet);
   gloss+=.044*wet;
  `).replace('#include <specularmap_fragment>',`
   #include <specularmap_fragment>
   specularStrength*=gloss;
  `)
 }
 return m
}
