import * as T from 'three'

// A face pressing outwards under the nap. Bake height and slopes once,
// so the sea and sky can both light the relief with a single sample.
export function reliefMap(){
 const n=256,field=new Float32Array(n*n),data=new Uint8Array(n*n*4)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=i*2/n-1,y=j*2/n-1,u=Math.abs(x+.045*y)
  const mound=(a,b)=>Math.exp(-a*a-b*b)
  const cheek=mound((u-.34)/.17,(y+.045)/.15)
  const brow=mound((u-.19)/.22,(y-.243+.19*u)/.081)
  const eye=mound((u-.23)/.14,(y-.106+.025*x)/.082)
  const bridge=mound(x/.084,(y-.048)/.242)
  const nose=mound(x/.096,(y+.105)/.071)
  const jaw=mound(x/.26,(y+.56)/.15)
  const skull=mound(u/.51,(y-.12)/.67)
  const throat=Math.hypot((x-.018)/.167,(y+.381)/.229)
  const hollow=.14*Math.exp(-(throat**4))
  field[j*n+i]=.64*skull+.095*cheek+.115*brow-.16*eye+.107*bridge+.18*nose+.25*jaw-hollow
 }
 const byte=x=>Math.min(255,Math.max(0,Math.round(x*255)))
 for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){
  const k=j*n+i
  data[k*4]=byte(.5+14*(field[k+1]-field[k-1]))
  data[k*4+1]=byte(.5+14*(field[k+n]-field[k-n]))
  data[k*4+2]=byte(field[k])
  data[k*4+3]=255
 }
 const map=new T.DataTexture(data,n,n)
 map.needsUpdate=true;map.magFilter=map.minFilter=T.LinearFilter
 return map
}

// The sky and its reflection share a fabric horizon. Run the folds on an
// angular coordinate, so looking around never slides them across the water.
export const apertureGLSL=`
uniform sampler2D pressure;
uniform vec4 aperture; // bearing of the closing seam, closure, visit age
vec3 witness(vec3 d,vec3 cloud){

 float closure=aperture.z;
 float t=airTime*.17;
 float y=max(0.,d.y);
 float az=atan(d.x,-d.z);
 float side=sin(az-.126);
 float bank=.57+.43*sin(az*3.0+.7);
 float height=y+.024*sin(7.*az+t*.6);
 float gap=.063+.19*height*height+.021*sin(height*6.+t*.54);
 float slit=abs(side+.014*sin(height*9.+t*.42))-(1.-closure)*gap;
 float state=mix(smoothstep(-.6,.19,-d.z),1.,closure);
 float width=mix(.62,1.,state);
 float veil=smoothstep(-.014,.012,slit)*width;
 float grey=dot(cloud,vec3(.27,.6,.13));
 vec3 behind=vec3(.021,.019,.022)+vec3(1.17,.88,.65)*grey*.53;
 behind=mix(behind,vec3(.008,.002,.003),closure);
 // Smaller pleats gather at the suspension line. The weighted hem moves last.
 float bend=sin(3.*az-5.*y+t*.52)*.035+sin(12.*az+5.*y+t)*.008;
 float u=az+bend*(1.-y)+.007*sin(17.*az+9.*y)+.003*sin(9.*az+18.*y+t);
 float strain=smoothstep(4.,9.,aperture.w)*(1.-smoothstep(13.,15.4,aperture.w))*closure;
 vec3 relief=vec3(.5,.5,0.);
 if(strain>0.&&dot(d.xz,aperture.xy)>.28){
  vec2 p=vec2(dot(d.xz,vec2(-aperture.y,aperture.x)),d.y-.438);
  p.x-=.063*sin(aperture.w*.58);
  p.y+=.036*sin(aperture.w*1.37);
  p*=vec2(1.54,1.1);
  p.y-=.15*p.x;
  relief=texture2D(pressure,clamp(p+.5,.01,.99)).rgb;
  u+=strain*(.048*relief.b+.014*(relief.r-.5));
 }
 float x=86.*u+1.76*sin(23.*u+2.*y)+.49*sin(39.*u-3.*y);
 float pile=.5+.5*sin(x+.47*sin(x+.96)+.13*sin(3.*x-.5));
 float small=.5+.5*cos(2.*x+.6*sin(x*3.)+sin(u*26.));
 float velvet=.025+.83*pow(pile,2.3)+.22*small*pile;
 float satin=pow(.5+.5*cos(x+.61),12.)*smoothstep(.12,.76,pile);
 float fray=textureLod(sky,vec2(u*1.72,.68+.062*sin(y*2.)),1.5).r;
 float stain=.64+.31*sin(u*14.+1.1)+.45*fray+.13*sin(u*76.);
 float bounce=.32+.73*exp(-abs(height-.32-.1*bank)*4.);
 vec3 fabric=vec3(.27,.0055,.012)*velvet*stain*bounce+
  vec3(.095,.011,.01)*satin*stain+vec3(.006,.001,.003);
 fabric+=vec3(.38,.107,.046)*exp(-abs(slit)*172.)*(1.-closure);
 fabric+=vec3(.026,.014,.013)*(1.-smoothstep(.03,.29,height));
 fabric*=.78+.28*closure;
 float pull=strain*smoothstep(.045,.54,relief.b);
 float rake=dot(relief.xy-.5,vec2(-1.05,-.75));
 fabric=mix(fabric,fabric*.19+vec3(.33,.011,.015)*(.15+.08*fray+max(-.14,rake)*.78),pull);
 vec3 room=mix(behind,fabric,veil);
 float roof=smoothstep(.75,.985,height);
 return mix(room,vec3(.009,.004,.006),roof);
}
`
