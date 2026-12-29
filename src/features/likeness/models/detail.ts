/** Detail in bind space. A gaze or head turn never slides a tattoo,
 * scar, lens or strand along the actor's skin. */
export const detail = `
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

// Very short hair has no exposed ends long enough for a dip dye.
// Carry the accent through the same short, combed stripe at every angle.
vec3 cropTint(vec3 p){
  float x=p.x+.16*p.y-19.+1.7*sin(.08*p.y);
  float stripe=.83*band(x,0.,11.)+.66*band(x,14.,3.);
  return mix(paint[3],paint[4],style.y*stripe);
}
vec3 scalpHair(vec3 base,vec3 p){
  float styleId=marks[0].x;
  if(styleId<.5)return base;
  float cut=marks[3].w;
  float face=smoothstep(0.,90.,p.y);
  float side=smoothstep(29.,68.,abs(p.x));
  float recess=gauss(abs(p.x)-46.,14.)*5.;
  float level= 53.+9.*face+recess-8.*side;
  level-=39.*(1.-smoothstep(-34.,29.,p.y));
  level-=48.*(1.-smoothstep(-87.,-27.,p.y));
  // Let the sideburn narrow softly in front of the ear. A triangular
  // wedge reads like paint, particularly over the lighter skin values.
  level-=6.*side*gauss(p.y-10.,16.);
  level+=1.52*side*sin(.101*p.y+.23*p.x)+marks[3].z*3.;
  vec3 rootCell=floor(p*2.7);
  float seed=hash2(rootCell.xz+vec2(.794,.366)*rootCell.y);
  if(cut==8.){
    // A close temple and nape stay visible under a cap. The sideburn
    // follows the ear without any loose geometry passing through it.
    float temple=gauss(p.y-11.,27.)*side;
    level-=20.*side+32.*temple+9.*gauss(p.y+73.,21.);
  }
  if(FITTED && cut==7. && style.w<.5) {
    float rear=1.-smoothstep(-93.,-21.,p.y);
    level-=4.*side+2.*gauss(p.y-7.,21.)+8.*rear;
    level+=9.*gauss(p.y-28.,14.);
  }
  float d=p.z-level+3.9*(seed-.5)-.92*cos(.39*p.x);
  float above=gauss(p.z-61.,28.);
  if(cut==5.){
    float fringe=smoothstep(-11.,48.,p.x)*smoothstep(-2.,61.,p.z);
    float shade=max(fringe,side*smoothstep(-42.,57.,p.z));
    base*=1.-.24*shade;
  }else if(cut==3.||cut==4.){
    float sideLight=smoothstep(-26.,27.,cut==4.?p.x:-p.x);
    base*=1.-above*(.11+.17*sideLight);
  }else if(cut==7.){
    base*=1.-above*.19;
  }
  if(d< -23.)return base;
  float shortCut=step(2.,styleId);
  float density=mix(.84,.39,shortCut);
  density+=shortCut*(.54*smoothstep(3.,36.,d)+.045*gauss(d-6.,4.));
  vec3 tint=paint[3];
  if(cut==9.){
    // A shaved temple under the high bun. Diffuse stubble follows the
    // wearer’s skin all the way down to the nape, even with a bright dye.
    float rear=1.-smoothstep(-93.,-12.,p.y);
    float rise=d+9.*side+13.*rear-6.*side*gauss(p.y-33.,16.);
    float cover=smoothstep(-4.,22.,rise+seed*6.);
    float grit=hash2(floor(p.zy*1.6+.42*p.x));
    float hair=sat(.17+.61*cover+.21*seed+.12*(grit-.57));
    vec3 roots=mix(vec3(.052,.032,.04),paint[3],.067+.026*grit);
    return mix(base*(1.-.14*above),roots,hair*smoothstep(-11.,13.,rise+seed*4.));
  }
  if(cut==7.&&style.w>0.){
    // Between the feed-in rows the actual scalp shows through. Dark,
    // short roots at the nape lengthen as the plaits reach the band.
    float nape=1.-smoothstep(-70.,40.,p.y);
    float cover=smoothstep(-3.,mix(16.,44.,nape),d+seed*2.);
    float rise=smoothstep(-8.,75.,p.z+.11*p.y);
    float row=p.z*.53+.245*p.y+.16*abs(p.x)+.86*sin(.093*p.y);
    float comb=.5+.39*sin(row+.61*sin(row*2.4));
    float grit=hash2(floor(p.zy*2.3+.69*p.x));
    vec3 pigment=mix(vec3(.052,.033,.035),paint[3],(.065+.33*rise)*(.73+.28*comb));
    vec3 roots=pigment*(.54+.22*comb+.33*seed+.21*grit);
    return mix(base,roots,sat(cover*(.74+.21*rise+.132*(seed-.52)+.047*grit)));
  }
  if(cut==6.||cut==8.){
    // One taper across the fibres and scalp. Shorter hairs catch less
    // light and show more of the underlying skin near the hairline.
    float slope=1.-smoothstep(-83.,65.,p.y);
    float hairline=d+recess*.3+1.3*sin(.184*p.x);
    float density=smoothstep(-6.,mix(22.,46.,slope),hairline+seed*3.);
    if(cut==8.)density=smoothstep(-6.,mix(23.,38.,slope),hairline+seed*3.);
    float nap=hash2(floor(vec2(p.y,p.z+p.x*.52)*1.75));
    float contrast=1.-.8*smoothstep(.48,2.86,length(fwidth(p)));
    float dye=.35+.36*density+contrast*(.12*(nap-.5)+.09*(seed-.5));
    vec3 source=cut==8.?mix(vec3(.045,.031,.038),paint[3],.43+.32*density):cropTint(p);
    vec3 colour=source*dye+vec3((nap+seed-1.)*.055*contrast);
    return mix(base,colour,sat(density*(.95+.16*contrast*(seed-.5))+.065*seed*smoothstep(-11.,10.,d)));
  }
  float grow=smoothstep(-12.,14.,d);
  float trim=smoothstep(0.,18.,d)*shortCut;
  float root=(.88+.14*seed)*density*grow;
  float nap=hash2(floor(vec2(p.y,p.z+p.x*.52)*1.16));
  root+=trim*(nap-.45)*.101;
  root+=side*gauss(p.y-6.,9.4)*smoothstep(-6.,17.,p.z)*.083;
  root+=side*gauss(p.y-16.,21.1)*smoothstep(-6.,24.,p.z)*.032;
  vec3 roots=mix(tint,vec3(.061,.047,.045),mix(.73,.89,shortCut));
  if(cut>=1. && cut<=4.){
    // A small comb of darker roots where the fade meets a longer crest.
    float line=cut==1.?83.-.25*p.y:94.-.17*p.y;
    float crest=cut==2.?1.-smoothstep(16.,35.,abs(p.x)):.82;
    if(cut==2.)line-=20.+14.*gauss(p.y-75.,19.);
    float grown=smoothstep(-5.,16.,p.z-line+seed*8.)*crest;
    root=max(root,.41*grown+min(.57,root));
    root*=.8+.2*gauss(d-6.,15.);
  }
  // The cropped hair under a ridge is thickest a few millimetres
  // before the long locks emerge. Match their path over the skull.
  if(cut==2.||cut==4.||cut==3.){
    float taper;
    if(cut==2.){
      float front=smoothstep(78.,92.,p.y);
      float nape=1.-smoothstep(-43.,48.,p.z);
      float width=29.-front*16.-nape*17.;
      float crest=1.-smoothstep(width-4.,width+23.,abs(p.x)+5.*(seed-.5));
      taper=crest*smoothstep(-11.,4.,d-5.);
    }else{
      float exposed=smoothstep(-4.,25.,cut==3.?p.x:-p.x);
      float arc=max(70.,96.-.0044*p.y*p.y);
      taper=smoothstep(-23.,3.,p.z-arc+7.*seed)*(.36+.64*exposed)*smoothstep(-6.,9.,d);
    }
    root=mix(root,.99,taper);
    roots*=1.-.45*taper;
  }
  if(styleId>=3.){
    // A double razor line above the temple, slanted back toward the ear.
    float edge=p.z - 39. - p.y*.27-1.8*marks[3].z;
    float clean=max(band(edge,0.,2.1),band(edge,5.1,1.16))*
       smoothstep(53.,69.,p.x)*(1.-smoothstep(44.,54.,abs(p.y)));
    root*=1.-.966*clean;
  }
  return mix(base,roots*(.81+.37*seed),sat(root));
}
vec3 beardSample(vec3 p) {
  float level=clamp(609.+(-p.z-66.)*3.35,419.,755.);
  float side=smoothstep(38.,66.,abs(p.x));
  vec4 mask=vec4(420.-3.33*p.x,level,1374.-p.y*3.32,level);
  // A cheek can be split between the ear-facing and skin branches of
  // one fragment quad. Its beard texture still needs the same mip level.
  vec2 size=vec2(1774.,887.);
  return mix(textureLod(whiskersMap,mask.xy/size,.25).rgb,textureLod(whiskersMap,mask.zw/size,.25).rgb,side);
}
// Coarse grey curls collect first along the chin. Match their direction
// across the beard projected onto the skin and the raised hair at the edge.
vec3 saltAndPepper(vec3 base, vec3 p,float hairLuma){
  float salt=marks[1].w;
  if(salt<=0.)return base;
  float depth=-(p.z+.25*abs(p.x));
  float fall=smoothstep(53.,94.,depth);
  float rake=p.x-.42*p.y+.23*p.z+.93*cos(p.z*.46+p.x*.09);
  float curl=.53+.32*cos(rake*1.46)+.15*cos(.75*depth+.38*rake);
  float strand=hash2(floor(vec2(rake*2.17,p.z*.73)));
  float tips=sat(.19+.51*strand+.21*curl+.81*min(.36,hairLuma)-.19);
  vec3 silver=vec3(.53,.52,.49)*(.76+.25*curl+.24*strand);
  return mix(base,silver,salt*(.056+.91*fall)*tips);
}
vec3 whiskerDye(vec3 source,vec3 p,float fleck){
  // Preserve the light and dark hairs of the two photographed angles.
  // Limit warm skin leaking through at the temples and philtrum.
  float hair=dot(source,vec3(.24,.49,.27));
  float root=1.-smoothstep(.049,.146,source.r-source.b);
  float shade=min(.292,hair)*(.62+.38*root);
  float chroma=max(paint[3].r,max(paint[3].b,paint[3].g))-min(paint[3].r,min(paint[3].b,paint[3].g));
  vec3 dye=mix(paint[3],vec3(.076,.056,.052),.89*smoothstep(.165,.455,chroma));
  float lip=gauss(p.z+56.,13.)*gauss(p.x,35.);
  float rake=abs(p.x)+(.22+.35*lip)*p.z+.19*p.y;
  float wisp=.86+.28*sin(rake*2.42+.76*cos(.76*p.z)+.94*cos(rake*1.91));
  float fiber=hash2(floor(vec2(rake*2.4,p.z*.26)));
  float tips=.057*smoothstep(.53,.95,fiber)*wisp;
  vec3 color=dye*(.23+shade*1.61)+vec3(.91,.79,.75)*max(0.,shade-.04)*wisp;
  return saltAndPepper(color+fleck*.77+vec3(1.,.81,.7)*tips,p,hair);
}
vec3 beard(vec3 base,vec3 p){
  float mode=marks[0].y;
  float x=abs(p.x);
  if(mode==0. || p.z>31. || p.y< -22.)return base;
  float y=-p.z;
  float cheek=mix(76.,41.,smoothstep(7.,65.,x))-20.*smoothstep(46.,68.,x);
  float bridge=gauss(x-64.,10.)*gauss(p.y-12.,15.)*(1.-smoothstep(-6.,16.,p.z));
  float whiskers=smoothstep(cheek-11.,cheek+6.,y+5.);
  float top=y-47.-.007*x*x;
  float bottom=59.2+.007*x*x-y;
  float moustache=smoothstep(-3.,2.5,min(top,bottom))*(1.-smoothstep(23.,33.,x));
  float chin=smoothstep(72.,81.,y)*(1.-smoothstep(20.,34.,x));
  if(FITTED){
    moustache*=smoothstep(48.,53.,y)*(1.-smoothstep(58.,61.,y-.007*x*x));
    chin*=smoothstep(78.,87.,y);
  }
  float join=smoothstep(19.,25.,x)*(1.-smoothstep(27.,39.,x))*gauss(y-67.,16.);
  float mass=mode==3.?moustache:mode==2.?max(max(join,chin),moustache):
      max(join,max(max(moustache,whiskers),bridge));
  if(FITTED && marks[0].w>.5) {
    // Diesel. A cut bevel over the corners and a slim centre beneath
    // the lip. The shaven cheeks carry short growth up to the scar.
    float upper=gauss(y-53.-.012*x*x,5.7)*(1.-smoothstep(22.,32.,x));
    upper*= .69+.31*smoothstep(.3,5.,x);
    float edge=mix(82.,89.,smoothstep(4.,15.,x))-6.*smoothstep(17.,26.,x);
    float sole=smoothstep(edge-4.,edge+4.,y)*(1.-smoothstep(18.,32.,x+(y-97.)*.14));
    float dust=hash2(floor(p.xz*2.4+vec2(.92,.21)*p.y));
    float shade=whiskers*smoothstep(12.,36.,x)*(1.-smoothstep(55.,67.,x));
    mass=max(max(upper*.92,sole*.88),max(.34*join,shade*(.21+.32*dust)));
  }
  mass*=smoothstep(-21.,12.,p.y);
  if(mass<=.002)return base;
  vec3 original=beardSample(p);
  float darker=1.-smoothstep(.21,.61,original.r);

  float seed=hash2(floor(vec2(p.x-.59*p.y,p.z*.74)*3.1));
  float ridge=dot(p.xy,vec2(1.,-.61));
  float grain=hash2(floor(vec2(1.91*ridge,p.z+.49*abs(p.x))));
  float fleck=(grain-.5)*.087+(seed-.5)*.062;
  float opacity=sat(mass*mix(.6,.99,step(1.5,mode))*(.29+.51*darker+.18*seed+.183*grain));
  return mix(base,whiskerDye(original,p,fleck),opacity);
}
// A different highlight on the cheek, bridge and lower lip. Sample
// in the same facial coordinates so the broken highlight moves with it.
void skinFinish(vec4 uv, inout vec3 tone, inout float gloss, inout float exponent){
  if(bound.y<19.)return;
  vec2 q=vec2(abs(uv.x-447.5),uv.y-402.);
  float fall=smoothstep(12.,51.,bound.y);
  float lip=gauss(q.y-231.,12.)*(1.-smoothstep(20.,57.,q.x));
  float plane=gauss(q.x-114.,41.)*gauss(q.y-61.,21.);
  float bridge=gauss(q.x,19.)*gauss(q.y-65.,67.);
  float fold=gauss(q.x-92.,48.)*gauss(q.y-2.,25.);
  float shine=(.034*plane+.039*bridge+.106*lip)*fall;
  float pore=(hash2(floor(uv.xy*.92))-.5)*(1.-smoothstep(.69,3.1,length(fwidth(uv.xy))));
  gloss=(.036+shine*(1.+pore*.84))*(1.-fold*.84);
  exponent=29.+37.*lip;
  float flush=gauss(q.y-77.,47.)*gauss(q.x-107.,59.);
  float smile=max(0.,expression.w)*gauss(q.y-211.,28.)*gauss(q.x-83.,15.);
  tone*=vec3(1.+flush*.043,1.-flush*.031,1.-flush*.014)*(1.-.14*smile+.054*pore);
  tone+=vec3(.042,.028,.026)*gauss(q.y-228.,5.)*lip*(1.+pore);
}

vec3 characterSkin(vec3 base,vec4 coords,vec2 eye,float cornea,inout float glint){
  vec3 p=bound-vec3(0.,-2.,1666.);
  base=scalpHair(base,p);
  if(p.y<6.)return base;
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
  base*=1.-browTone*brow*.13;
  if(marks[2].x>0.){
    float cheek=gauss(y-62.,38.)*(1.-smoothstep(139.,180.,x));
    base*=1.-cheek*(stipple(uv/10.,.35)*.43+stipple((uv+3.)/6.7,.47)*.22);
  }
  float cosmetic=marks[1].x;
  if(cosmetic>0.){
    float tip=(x-97.)/54.;
    float end=154.+8.*marks[3].z;
    float sweep=sat((x-129.)/(end-129.));
    float width=1.1+4.5*smoothstep(-.8,.42,tip);
    // The tail of the liner stays on the skin, with its inner end
    // following the lash line down to the outer corner during a blink.
    float travel=FITTED?0.:expression.x;
    float arc=y+(15.6-29.*travel)*(1.-tip*tip)+3.6*tip;
    float liner=band(arc,0.,width)*(1.-smoothstep(.72,.98,abs(tip)));
    float extension=stroke(vec2(x,y+sin(sweep*3.14)*2.),vec2(128.,-9.+18.*travel),vec2(end,-22.+14.*travel));
    float wing=1.-smoothstep(.31,1.2+5.9*(1.-sweep),extension);
    float lash=max(wing,liner);
    if(FITTED){
      float sweep=stroke(uv*vec2(sign(uv.x),1.),vec2(136.,-3.),vec2(end+3.,-14.));
      lash=max((1.-smoothstep(.2,4.4-3.7*smoothstep(137.,161.,x),sweep))*.72,liner*.29);
    }
    float powder=gauss(arc+2.2,10.)*(1.-smoothstep(.41,1.17,abs(tip)));
    base=mix(base,vec3(.058,.041,.076),.81*lash+.135*powder);
    if(cosmetic>1.){
      float cupid=gauss(x-23.,20.)*8.;
      float arc=1.-min(1.,x*x/5970.);
      float lip=min(y-(210.-arc*(18.+cupid)),210.+arc*27.-y);
      vec3 tint=cosmetic==2.?vec3(.64,.033,.109):vec3(.36,.084,.255);
      if(FITTED){
        float fullness=smoothstep(104.,112.,reg[0].z);
        float span=71.+7.*fullness;
        float bow=sat(1.-x*x/(span*span));
        float upper=(31.+8.*fullness+1.23*cupid)*bow;
        float lower=(41.+7.*fullness)*pow(bow,.74);
        float colour=smoothstep(-6.,4.,min(y-210.+upper,210.+lower-y));
        float velvet=smoothstep(.017,.56,dot(base,vec3(.53,.27,.2)));
        vec3 plum=vec3(.323,.044,.192);
        vec3 stain=(cosmetic==2.?tint:plum)*(.18+velvet*1.014);
        base=mix(base,stain,.716*colour*(1.-smoothstep(span-11.,span+3.,x)));
        base*=1.-colour*gauss(y-209.-x*.049,3.)*.28;
      } else {
        base=mix(base,tint*(.35+1.3*dot(base,vec3(.44,.48,.08))),smoothstep(-4.,3.,lip)*.79*(1.-smoothstep(69.,80.,x)));
      }
    }
  }
  if(marks[1].y>0.){
    // Light and dark lips on either side of a healed groove.
    bool browScar=marks[1].y==1.;
    vec2 a=browScar?vec2(143.,-118.):vec2(-167.,27.);
    vec2 b=browScar?vec2(96.,-28.):vec2(-98.,151.);
    float seed=marks[3].z;
    float t=sat(dot(uv-a,b-a)/dot(b-a,b-a));
    float seam=sin(t*3.14159);
    float chip=hash2(floor(uv*.87));
    vec2 q=uv+vec2(1.61*sin(y*.11)+1.27*sin(y*.19+seed)+.62*sin(y*.44)+chip,0.);
    float cut=stroke(q,a,b);
    float edge=stroke(q+vec2(2.25+seam,0.),a,b);
    float span=1.38+seam*(3.3+.52*sin(y*.33));
    float fade=smoothstep(.0,.37,seam)*(.77+.21*chip);
    vec3 flush=base*vec3(1.09,.89,.911);
    base=mix(base,flush,fade*gauss(cut,9.));
    vec3 recess=base*vec3(.65,.4,.46);
    base=mix(base,recess,fade*.87*band(cut,0.,span));
    base=mix(base,mix(paint[1],base,.29)*vec3(1.22,1.09,1.11),fade*.68*band(edge,0.,.71*span));
  }
  if(marks[1].z==1.){
    float drop=length((uv-vec2(126.,69.))/vec2(7.4,9.7));
    float rise=sat((y-47.)/22.);
    float point=abs(uv.x-126.+1.5*(1.-rise))-(rise*rise*5.1+2.1*rise);
    float mark=max(1.-smoothstep(.78,1.,drop),(1.-smoothstep(-.71,1.,point))*smoothstep(46.,51.,y)*(1.-smoothstep(69.,73.,y)));
    base=mix(base,vec3(.062,.056,.083),mark*.87);
  }
  if(marks[1].z==2.){
    vec2 q=vec2(uv.x+min(y,0.)*.14,y);
    if(FITTED)q.x+=smoothstep(129.,177.,uv.x)*15.;
    float circuit=min(stroke(q,vec2(183.,-29.),vec2(181.,48.)),stroke(q,vec2(181.,48.),vec2(141.,80.)));
    circuit=min(circuit,stroke(q,vec2(141.,80.),vec2(135.,115.)));
    float pin=length(q-vec2(135.,115.));
    if(FITTED){
      // Sink a pair of traces into the pigment. The fine outer leg
      // stops short of the terminal and has a single reflective point.
      float limb=band(circuit,9.,2.15)*(1.-smoothstep(67.,87.,q.y));
      float ink=max(band(circuit,0.,4.62),max(limb,band(pin,0.,8.4)));
      base=mix(base,vec3(.081,.059,.087),.92*ink);
      float node=band(pin,0.,4.)+.37*band(circuit,0.,1.1)*gauss(y-71.,23.);
      base+=paint[9]*node*.74;
      glint+=node*.43;
    }else{
      base*=1.-.89*max(max(band(circuit,0.,3.6),band(circuit,10.,1.9)),band(pin,0.,8.));
      glint+=.4*band(pin,0.,3.);
    }
  }
  base=focusEye(base,coords.xy-eye,cornea,uv.x<0.?marks[3].x:marks[3].y,glint);
  return base;
}
`;
