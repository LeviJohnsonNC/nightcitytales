/** Two sides of a garment share the same cloth. Orange thread and
 * zip pulls take trim dye. Reserve specular highlights on the hardware. */
export const textiles = `
uniform sampler2D clothMap;
uniform vec4 fabric;
uniform sampler2D uInk;
uniform vec3 uDye;
uniform float printTile;
// A folded leather panel, using the actual hide between the back seams.
// Pigment is strongest in the creases. The grain catches broad light along
// rolled edges. The third and fourth coordinates select dye and trim.
vec3 hideFold(vec4 uv,float by,inout float shine){
  vec3 grain=texture(hide,uv.xy/vec2(1774.,887.),-.37).rgb;
  float l=dot(grain,vec3(.24,.65,.11));
  vec3 tint=mix(paint[5],paint[8],uv.w/256.);
  vec3 black=vec3(.032,.031,.041);
  vec3 coat=mix(black,tint,uv.z/256.);
  vec3 leather=mix(coat*(.24+.79*pow(max(.039,l/.217),1.27)),grain,.32);
  float polished=smoothstep(.12,.44,l);
  shine=.043+polished*.076+by*.06;
  vec3 abrasion=mix(vec3(.33,.261,.194),tint,.29);
  return leather+polished*(.31*grain+.53*by*abrasion);
}
// Ribbing is part of the fabric, so it follows the collar through a
// shoulder turn. Filter away the individual loops at game distance.
vec3 ribbed(vec2 uv){
  float phase=uv.x*.19;
  float separate=1.-smoothstep(.28,1.25,fwidth(phase));
  float rib=.5+.5*cos(phase*6.283185);
  float knit=pow(rib,2.8);
  float stitch=.5+.5*sin(3.1*uv.y+5.41*rib);
  float loops=(stitch-.5)*(1.-smoothstep(.32,1.42,fwidth(uv.y)));
  vec3 yarn=mix(vec3(.096,.092,.113),paint[6],.32);
  return yarn*(.9+separate*(.49*(knit-.35)+.26*loops));
}
// An uninterrupted piece of hide below the shoulder strap on the back
// of the jacket. Sample it in millimetres across both garment and belts.
float hideGrain(vec2 p){
  vec2 size=vec2(87.,222.)/vec2(1774.,887.);
  vec2 cell=vec2(p.x+.27*p.y,p.y-.27*p.x)*vec2(.0167,.0067);
  vec2 f=abs(fract(cell)-.5)*2.;
  vec3 hideSample=textureGrad(hide,vec2(1221./1774.,448./887.)+f*size,
      dFdx(cell)*size*1.44,dFdy(cell)*size*1.44).rgb;
  float l=dot(hideSample,vec3(.28,.63,.09));
  float grain=hash2(floor(p*2.02))-.5;
  return 1.+(l-.164)*2.03+.185*grain;
}
vec3 belting(vec4 uv,float wear,inout float shine){
  vec2 p=uv.xy;
  float grain=hideGrain(p);
  float rim=0.;
  float thread=0.;
  if(uv.z>0.){
    float edge=min(p.y,uv.z-p.y);
    float detail=1.-smoothstep(.85,4.6,max(fwidth(p.x),fwidth(p.y)));
    float holes=band(edge,2.19,1.12);
    float stitch=band(fract(.245*p.x),.5,.48);
    thread=detail*band(edge,2.26,.61)*stitch;
    rim=.23*band(edge,.74,1.29)-.41*holes*detail;
  }
  vec3 tint=mix(vec3(.049,.042,.061),paint[5],uv.w*.0083);
  vec3 strap=tint*(.87+rim)*grain;
  shine=(.018+.034*wear)*grain;
  return strap+.062*wear*grain+vec3(.228,.157,.133)*thread;
}
vec3 brushed(vec2 uv,float wear,inout float shine){
  float grain=hideGrain(uv*.83);
  float flecks=hash2(floor(uv*1.58))-.5;
  vec2 line=vec2(.4*uv.x,uv.y*3.21+.046*uv.x);
  float streak=(hash2(floor(line))-.5)*(1.-smoothstep(1.6,4.2,fwidth(line.y)));
  vec3 nickel=mix(vec3(.081,.073,.088),vec3(.442,.416,.384),wear);
  shine=.111+.13*wear;
  return nickel*(.63+.42*grain+.16*streak+.26*flecks);
}
vec3 vest(vec4 uv,float by,vec3 tex,float l) {
  float grain=hideGrain(mix(uv.xy,uv.zw,by)*.66);
  float tape=smoothstep(.075,.29,tex.r-tex.b)*smoothstep(.039,.184,tex.r-tex.g);
  float zip=1.-smoothstep(6.,11.,abs(uv.x-446.));
  vec2 keeper=abs(uv.xy-vec2(446.,143.));
  // The metal loop is now a separate part. Continue plain hide below
  // that footprint, with a narrow shadow just beyond the mounted plate.
  float clasp=(1.-smoothstep(65.,81.,keeper.x))*(1.-smoothstep(44.,55.,keeper.y))*(1.-by);
  float steel=zip*(1.-clasp)*(1.-by);
  tape*=1.-max(clasp,(1.-smoothstep(160.,195.,uv.y))*(1.-by));
  l=mix(l,.121,clasp);
  tex=mix(tex,vec3(l),clasp);
  // The panels take dye. Keep a neutral cut edge on the clasp and
  // zipper and let the tape pick up only the selected trim.
  float fold=.19+.89*pow(max(.01,l/fabric.x),.89);
  fold=mix(fold,1.+(fold-1.)*.41,smoothstep(1.,2.1,fold));
  vec3 dye=mix(vec3(.044,.035,.056),paint[5]*vec3(.987,.908,.807),.264);
  vec3 cloth=mix(dye*fold,tex*.82,.24)*grain;
  cloth+=vec3(.022,.012,.017)*grain;
  cloth=mix(cloth,tex*.792,steel);
  float shade=gauss(bound.z-1456.,21.)*gauss(bound.x,53.);
  cloth*=1.-.54*shade*(1.-by);
  return mix(cloth,paint[8]*(.49+.49*tex.r),tape);
}
vec3 cutCloth(vec4 uv,float by){
  vec3 tex=swatch(clothMap,vec2(1774,887),uv,by);
  if(fabric.w==6.){
    // The pull and teeth are separate, articulated surfaces. Continue
    // the adjacent panel underneath the tab so it casts only one edge.
    vec2 tab=abs(uv.xy-vec2(558.,394.));
    vec2 limit=1.-smoothstep(vec2(14.,122.),vec2(22.,138.),tab);
    vec3 thread=texture(clothMap,(uv.xy+vec2(42.,0.))/vec2(1774.,887.),-.32).rgb;
    tex=mix(tex,thread,limit.x*limit.y*(1.-by));
  }
  float l=dot(tex,vec3(.24,.64,.12));
  if(fabric.w==13.)return vest(uv,by,tex,l);
  // Protect contrast stitching, watch chains, black waistcoats and
  // ivory racing stripes. Keep the dye on the intended fabric layer.
  if(fabric.w>0.&&fabric.w<6.){
    float chroma=tex.r-tex.g;
    float warm=smoothstep(.024,.088,chroma);
    float cool=1.-warm;
    if(fabric.w==1.)return tex;
    float ink=fabric.w==2.?cool:fabric.w==3.?warm:fabric.w==4.?cool:
      smoothstep(.01,.08,chroma);
    float amount=ink*(1.-smoothstep(.34,.53,l));
    vec3 mainTone=paint[5]*pow(max(.001,l/fabric.x),.84);
    return mix(tex,mix(tex,mainTone,.79),amount);
  }
  float tape=smoothstep(.052,.25,tex.r-tex.b)*smoothstep(.054,.18,tex.r-tex.g);
  float steel=smoothstep(.30,.63,l)*(1.-tape);
  float weave=pow(max(.001,l/fabric.x),.81);
  float lightest=max(max(paint[5].r,paint[5].g),paint[5].b);
  weave*=1.-.17*smoothstep(.34,.86,lightest);
  weave=mix(weave,1.+(weave-1.)*.52,smoothstep(1.,1.85,weave));
  vec3 body=mix(paint[5]*weave,tex,.29);
  if(fabric.w==6.){
    float under=1.-smoothstep(59.,103.,abs(uv.x-446.));
    float collar=under*(1.-smoothstep(185.,241.,uv.y))*(1.-by);
    vec3 inside=tex*.87+.06*paint[6];
    body=mix(mix(body,tex,.167)*.91,inside,collar);
  }
  if(fabric.w==7.||fabric.w==9.){
    // Suits and uniform shirts keep a deeper vest, tie and collar.
    float halfWidth=fabric.w==7.?53.:22.;
    float shirt=1.-smoothstep(halfWidth-8.,halfWidth+11.,abs(uv.x-444.));
    shirt*=1.-smoothstep(266.,515.,uv.y);
    if(fabric.w==7.){
      body=mix(body,tex,shirt*.67*(1.-by));
    }else{
      body=mix(body,tex,shirt*.91*(1.-by));
    }
    body=mix(body,tex,.18+by*.08);
  }
  if(fabric.w==8.){
    // Workwear has a carbon bib, padded elbows, sides and pulled zip.
    float seam=abs(uv.x-443.);
    float chest=(1.-smoothstep(29.,133.,seam))*(1.-by);
    float shoulder=smoothstep(97.,212.,seam)*(1.-smoothstep(139.,256.,uv.y));
    float back=smoothstep(135.,209.,abs(uv.z-1330.))*by;
    float dark=max(max(chest,back),shoulder);
    float steel=smoothstep(.36,.54,l);
    float stain=.74+.22*pow(max(.001,l/.22),.37);
    body=mix(body*stain,tex,.29+dark*.55);
    body=mix(body,tex,steel);
  }
  if(fabric.w==10.||fabric.w==11.){
    float front=1.-smoothstep(20.,103.,abs(uv.x-444.));
    float bib=front*(1.-by)*(1.-smoothstep(fabric.w==11.?190.:410.,586.,uv.y));
    body=mix(body,tex,.12+.79*bib);
  }
  if(fabric.w==12.){
    // The plates under the wire rims are brushed steel. Dye only the
    // surrounding jersey, keeping both metal tags neutral.
    vec2 p=abs(uv.xy-vec2(449.,292.));
    float pair=(1.-smoothstep(39.,47.,p.x))*(1.-smoothstep(47.,57.,p.y));
    float stamp=smoothstep(.17,.29,l)*pair*(1.-by);
    body=mix(body,tex,stamp);
  }
  body=mix(body,tex,steel);
  body+=tex*.14*max(0.,1.5*l-.22)*(1.-smoothstep(.53,.81,l));
  vec3 welt=mix(paint[8]*clamp(tex.r*1.58,.31,1.05),tex,.095);
  return mix(body,welt,tape);
}
// Project the owner's atlas directly in bind space. It stays attached to
// the same seam as the shoulder lifts or the chest bends to take cover.
void badge(inout vec3 c, inout float shine){
  if(printTile<0.||bound.z<1060.)return;
  bool back=bound.y< -48.;
  if(!back&&bound.y<28.)return;
  vec2 uv=back?vec2(bound.x,1294.-bound.z)/180.:
    fabric.z>.5?vec2(-bound.x,1292.-bound.z)/188.:
    vec2(109.-bound.x,1358.-bound.z)/84.;
  vec2 q=vec2(mod(printTile,2.),floor(printTile*.5))*.5+.25+uv*.4375;
  vec2 dx=dFdx(q),dy=dFdy(q);
  if(max(abs(uv.x),abs(uv.y))>.546)return;
  vec3 mask=textureGrad(uInk,q,dx,dy).rgb;
  vec3 ivory=mix(vec3(.94,.93,.85),uDye,.16);
  // Let stitches, folds and the enamel beneath the print show through.
  float ink=dot(c,vec3(.23,.67,.10));
  float coverage=mix(.38,.88,smoothstep(.053,.34,ink));
  float peel=hash2(floor(bound.xy*.9+bound.z*vec2(.2,.84)));
  coverage*=.73+.24*peel;
  vec3 logo=c*(1.-sat(dot(mask,vec3(.96))))+ivory*mask.r*.97+uDye*mask.g*1.16;
  c=mix(c,logo,coverage);
  shine+=.035*mask.r;
}
`;
