/** Detail in bind space. A gaze or head turn never slides a tattoo,
 * scar, lens or strand along the actor's skin. */
export const detail = `
uniform vec4 marks[4];
float hash2(vec2 v) {
  vec3 p=fract(v.xyx*vec3(.1031,.103,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float stroke(vec2 p,vec2 a,vec2 b){
 vec2 d=b-a;
 return length(p-a-d*sat(dot(p-a,d)/dot(d,d)));
}
float stipple(vec2 p,float density){
 vec2 cell=floor(p);
 float n=hash2(cell);
 vec2 origin=vec2(hash2(cell+1.),hash2(cell-6.))*.61+.195;
 float d=length(fract(p)-origin);
 return (1.-smoothstep(.035,.235,d))*smoothstep(density,.96,n);
}

vec3 scalpHair(vec3 base,vec3 p){
  float styleId=marks[0].x;
  if(styleId<.5)return base;
  float face=smoothstep(0.,90.,p.y);
  float side=smoothstep(29.,68.,abs(p.x));
  float recess=gauss(abs(p.x)-46.,14.)*5.;
  float level= 53.+9.*face+recess-8.*side;
  level-=39.*(1.-smoothstep(-34.,29.,p.y));
  level-=48.*(1.-smoothstep(-87.,-27.,p.y));
  level-=28.*side*gauss(p.y-19.,9.);
  float seed=hash2(floor(vec2(p.x+p.y,p.z)*2.7));
  float d=p.z-level+1.6*(seed-.5)-1.15*cos(.39*p.x);
  if(d< -7.)return base;
  float shortCut=step(2.,styleId);
  float density=mix(.88,.45,shortCut);
  density+=shortCut*(.46*smoothstep(11.,45.,d)+.12*gauss(d-4.,4.));
  vec3 tint=paint[3];
  if(styleId==2.)tint=mix(tint,paint[4],.48*style.y*gauss(p.x-19.,10.));
  float grow=smoothstep(-8.,11.,d);
  float trim=smoothstep(0.,18.,d)*shortCut;
  float root=(.88+.14*seed)*density*grow;
  float nap=hash2(floor(vec2(p.y,p.z+p.x*.52)*1.16));
  root+=trim*(nap-.45)*.101;
  root+=step(1.,styleId)*side*gauss(p.y-39.,4.1)*smoothstep(8.,27.,p.z)*.12;
  vec3 roots=mix(tint,vec3(.061,.047,.045),mix(.73,.89,shortCut));
  if(styleId>=3.){
    // A double razor line above the temple, slanted back toward the ear.
    float edge=p.z - 41. - p.y*.27;
    float clean=max(band(edge,0.,2.1),band(edge,5.1,1.16))*
       smoothstep(53.,69.,p.x)*(1.-smoothstep(44.,54.,abs(p.y)));
    root*=1.-clean;
  }
  return mix(base,roots*(.81+.37*seed),sat(root));
}
vec3 beard(vec3 base,vec3 p){
  float mode=marks[0].y;
  float x=abs(p.x);
  if(mode==0. || p.z>31. || p.y< -22.)return base;
  float y=-p.z;
  float cheek=mix(76.,41.,smoothstep(7.,65.,x))-20.*smoothstep(46.,68.,x);
  float bridge=gauss(x-62.,10.)*gauss(p.y-16.,25.)*(1.-smoothstep(7.,29.,p.z));
  float whiskers=smoothstep(cheek-11.,cheek+6.,y+5.);
  float top=y-47.-.007*x*x;
  float bottom=59.2+.007*x*x-y;
  float moustache=smoothstep(-3.,2.5,min(top,bottom))*(1.-smoothstep(23.,33.,x));
  float chin=smoothstep(72.,81.,y)*(1.-smoothstep(20.,34.,x));
  float join=smoothstep(19.,25.,x)*(1.-smoothstep(27.,39.,x))*gauss(y-67.,16.);
  float mass=mode==3.?moustache:mode==2.?max(max(join,chin),moustache):
      max(join,max(max(moustache,whiskers),bridge));
  mass*=smoothstep(-21.,12.,p.y);
  if(mass<=.002)return base;
  float level=clamp(607.+(y-66.)*3.35,310.,759.);
  float side=smoothstep(37.,67.,x);
  vec4 mask=vec4(420.-3.33*p.x,level,1374.-p.y*3.32,level);
  vec3 original=swatch(whiskersMap,vec2(1774.,887.),mask,side);
  float darker=1.-smoothstep(.21,.67,original.r);
  float hairContrast=(original.r+original.g)*.5;
  float seed=hash2(floor(vec2(p.x-.59*p.y,p.z*.74)*3.1));
  float opacity=sat(mass*mix(.59,.99,step(1.5,mode))*(.41+.51*darker+.21*seed));
  float saturation=max(paint[3].r,max(paint[3].b,paint[3].g))-min(paint[3].r,min(paint[3].b,paint[3].g));
  vec3 roots=mix(paint[3],vec3(.058,.049,.044),.94*smoothstep(.16,.48,saturation));
  vec3 color=roots*(.21+hairContrast*1.29)+hairContrast*vec3(.42,.32,.28);
  return mix(base,color,opacity);
}
vec3 characterSkin(vec3 base,vec4 coords,vec2 eye,float cornea,inout float glint){
  vec3 p=bound-vec3(0.,-2.,1666.);
  base=scalpHair(base,p);
  if(p.y<6.)return beard(base,p);
  vec2 uv=coords.xy-vec2(447.5,402.);
  float x=abs(uv.x);
  float y=uv.y;
  float brow=smoothstep(-3.,15.,p.y)*gauss(y+48.+.16*(x-90.),18.)*gauss(x-101.,65.);
  float age=marks[2].z;
  float temple=gauss(x-155.,35.)*gauss(y-14.,42.);
  if(age>.0){
    float wrinkle=sin(y*.68+.095*x+sin(.19*x)+.02*x*cos(y*.16));
    base*=1.+(temple+.4*gauss(y+123.,34.))*.058*wrinkle*age;
  }
  base*=1.-features.z*brow*.13;
  if(marks[2].x>0.){
    float cheek=gauss(y-62.,38.)*(1.-smoothstep(139.,180.,x));
    base*=1.-cheek*(stipple(uv/10.,.35)*.43+stipple((uv+3.)/6.7,.47)*.22);
  }
  float cosmetic=marks[1].x;
  if(cosmetic>0.){
    float tip=(x-97.)/54.;
    float liner=band(y+16.*(1.-tip*tip)+.12*tip,0.,6.)*(1.-smoothstep(.76,1.09,abs(tip)));
    float wing=1.-smoothstep(.7,5.,stroke(vec2(x,y),vec2(132.,-5.),vec2(159.,-21.)));
    base*=1.-.73*max(wing,liner);
    if(cosmetic>1.){
      float cupid=gauss(x-23.,20.)*8.;
      float arc=1.-min(1.,x*x/5970.);
      float lip=min(y-(210.-arc*(18.+cupid)),210.+arc*27.-y);
      vec3 tint=cosmetic==2.?vec3(.64,.033,.109):vec3(.36,.084,.255);
      base=mix(base,tint*(.35+1.3*dot(base,vec3(.44,.48,.08))),smoothstep(-4.,3.,lip)*.79*(1.-smoothstep(69.,80.,x)));
    }
  }
  if(marks[1].y>0.){
    // Light and dark lips on either side of a healed groove.
    bool browScar=marks[1].y==1.;
    vec2 a=browScar?vec2(143.,-118.):vec2(-167.,27.);
    vec2 b=browScar?vec2(96.,-28.):vec2(-98.,151.);
    vec2 q=uv+vec2(1.7*sin(y*.11)+1.4*sin(y*.19),0.);
    float cut=stroke(q,a,b);
    float edge=stroke(q+vec2(3.,0.),a,b);
    float fade=smoothstep(0.,13.,min(length(uv-a),length(uv-b)));
    base=mix(base,paint[1]*vec3(.67,.38,.45),fade*.94*band(cut,0.,6.));
    base=mix(base,paint[1]*vec3(1.23,1.11,1.12),fade*.87*band(edge,0.,4.3));
  }
  if(marks[1].z==1.){
    float drop=length((uv-vec2(126.,69.))/vec2(7.,13.));
    float point=stroke(uv,vec2(126.,72.),vec2(126.,47.));
    base*=1.-.89*max(1.-smoothstep(.68,1.,drop),band(point,0.,4.8));
  }
  if(marks[1].z==2.){
    vec2 q=vec2(uv.x+min(y,0.)*.14,y);
    float circuit=min(stroke(q,vec2(183.,-29.),vec2(181.,48.)),stroke(q,vec2(181.,48.),vec2(141.,80.)));
    circuit=min(circuit,stroke(q,vec2(141.,80.),vec2(135.,115.)));
    float pin=length(q-vec2(135.,115.));
    base*=1.-.89*max(max(band(circuit,0.,3.6),band(circuit,10.,1.9)),band(pin,0.,8.));
    glint+=.4*band(pin,0.,3.);
  }
  vec2 at=coords.xy-eye;
  float iris=length(at);
  float ring=smoothstep(4.,9.,iris)*(1.-smoothstep(15.,19.,iris))*cornea;
  float implant=uv.x<0.?marks[3].x:marks[3].y;
  vec3 tint=implant>.5?paint[9]:paint[2];
  vec3 pigment=tint*(.36+1.42*dot(base,vec3(.28,.62,.1)));
  base=mix(base,pigment,ring*.76);
  if(implant>.5||marks[0].z>.5){
    float lens=band(iris,13.,2.1)+.3*band(iris,9.,1.4);
    if(implant>.5||marks[0].z>1.){
      float spoke=smoothstep(.72,.99,cos(atan(at.x,at.y)*11.));
      base=mix(base,vec3(.058,.06,.069),.7*ring);
      lens+=spoke*ring*.8;
    }
    base+=tint*lens*cornea*1.11;
    glint+=lens*cornea*.145;
  }
  return beard(base,p);
}
`;
