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
  float grain=(hash2(floor(p*2.02))-.5)*(1.-smoothstep(.43,2.34,length(fwidth(p))));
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
// Local distances on the shoe last. The same quarters, toe cap and
// tongue stay registered through a bent ankle and a lifted heel.
vec3 bootLeather(vec4 uv,inout vec3 normal,inout float gloss){
  float x=uv.x,row=uv.y,depth=uv.z;
  float at=abs(uv.w);
  float fall=(row-847.)*1.75;
  float grain=hideGrain(vec2(x+depth*.44,fall)) -1.;
  float leather=hideGrain(vec2(uv.w+fall*.42,depth*.47+fall)*.83);
  float facing=x-23.-.102*max(0.,row-917.);
  float tongue=(1.-smoothstep(-1.9,1.6,facing))*(1.-smoothstep(930.,949.,row));
  float cap=depth-132.+.0087*at*at;
  float toe=smoothstep(-1.9,1.7,cap);
  float side=x-49.-.236*(row-918.)+11.*gauss(row-924.,19.);
  float top=1.-smoothstep(933.,962.,row);
  float heel=depth+26.+.23*(row-968.);
  float line=min(abs(cap),min(abs(heel),mix(60.,min(abs(side),abs(facing)),top)));
  float run=mix(uv.w+depth*.19,fall,step(5.,abs(cap)));
  float detail=1.-smoothstep(1.,4.4,fwidth(run));
  float groove=gauss(line,1.69);
  float welt=gauss(line-2.9,2.6);
  float needle=gauss(line-3.8,.86)*band(fract(run*.256),.5,.49)*detail;
  // The leather compresses at the flex of the foot, with shallow
  // transverse wrinkles fading at the quarter and the stiff toe box.
  float flex=depth-108.+.007*at*at;
  float ripple=sin(.36*flex+1.45*sin(.077*uv.w)+.8*leather);
  float wrinkles=ripple*gauss(flex,29.)*gauss(row-944.,14.)*(1.-toe);
  float abrasion=gauss(row-977.,11.)*(.26+.72*toe)+.37*welt;
  float dirt=1.-.41*gauss(row-987.,4.)-.18*gauss(row-884.,21.);
  vec3 dye=mix(vec3(.137,.108,.119),paint[12]*vec3(.529,.458,.409),.43);
  vec3 finish=dye*(1.+.23*toe-.39*tongue+.32*welt-.59*groove+.096*wrinkles);
  float scuff=sat((leather-.91)*2.41+grain*1.54);
  finish=mix(finish,vec3(.369,.307,.257),scuff*(.116+.456*abrasion));
  finish=finish*(1.+1.14*grain)*leather*dirt+vec3(.223,.188,.167)*needle;
  normal=raised(normal,.58*grain-1.02*groove+.72*welt+.53*wrinkles+.33*needle+.62*leather);
  gloss=(.066+.067*toe+.032*welt+.097*grain)*(.97-.43*tongue)*(1.-.37*scuff);
  return finish;
}
vec3 waistStrap(vec4 uv,float wear,inout vec3 normal,inout float shine){
  vec2 p=uv.xy;
  vec3 strap=belting(uv,wear,shine);
  float grain=hideGrain(p*1.4);
  float edge=min(p.y,uv.z-p.y);
  float seam=gauss(edge-6.,1.17);
  float ticks=smoothstep(.25,.44,abs(fract(.189*p.x)-.5));
  float pick=seam*(1.-ticks)*(1.-smoothstep(1.8,5.4,fwidth(p.x)));
  float pressure=gauss(edge-4.,1.91);
  // Two rows of punched holes on the free end. The worn rim
  // catches the light above the dark leather underneath.
  vec2 hole=vec2(mod(p.x+11.,22.)-11.,abs(p.y-.5*uv.z)-11.);
  float r=length(hole);
  float holes=(1.-smoothstep(136.,155.,p.x))*(1.-smoothstep(27.,39.,abs(p.x))+
    smoothstep(48.,64.,p.x));
  float socket=holes*(1.-smoothstep(2.4,3.47,r));
  float lip=holes*gauss(r-3.54,.86);
  float inside=gauss(p.x,36.)*gauss(p.y-.5*uv.z,18.);
  float abrasion=clamp(.41+2.14*(grain-1.)+.23*pressure,0.,1.);
  strap=mix(strap*vec3(1.31,1.18,.89),vec3(.265,.181,.137),.51*abrasion);
  strap*=grain*(1.01+.17*wear-.32*seam-.24*inside);
  strap+=vec3(.17,.117,.084)*(pick*.71+lip+.4*pressure);
  shine=.042+.036*grain+.095*lip;
  normal=raised(normal,.63*grain-.43*seam+.29*pick-1.92*socket+.4*lip);
  return mix(strap,vec3(.018,.012,.013),socket);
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
// Alternating brushed teeth on dark tape. One period covers a tooth
// from either side. At a distance, integrate the ridges into the track.
vec3 zipTrack(vec2 p,inout vec3 normal,inout float gloss){
  float x=abs(p.x);
  float r=p.y*.276;
  float detail=1.-smoothstep(.19,.73,fwidth(r));
  float cycle=fract(r+.49*step(0.,p.x)+.038*x)-.5;
  float edge=1.-smoothstep(3.27,4.72,x);
  float tooth=1.-smoothstep(.22,.39,abs(cycle));
  float ridge=gauss(x-1.35,.82);
  float metal=edge*mix(.53,tooth,detail);
  float patina=hideGrain(p);
  vec3 nickel=vec3(.413,.394,.349)*(.69+.25*patina+.29*ridge+cycle*.72*detail);
  normal=raised(normal,.48*metal+.14*ridge+.02*patina);
  gloss=.012+.184*metal;
  return mix(vec3(.038,.03,.039),nickel,metal);
}

// Both projections of the pattern carry the same rows of yarn. Use
// the unblended horizontal coordinate so a stitch never stretches
// across two distant areas of the sheet along a side seam.
float yarns(vec2 p){
  float scale=length(fwidth(p));
  float nap=(hash2(floor(p*.76))-.5)*(1.-smoothstep(1.,5.1,scale));
  float slub=(hash2(floor(p*.263))-.5)*(1.-smoothstep(3.,8.4,scale));
  vec2 q=p*vec2(.279,.316);
  vec2 show=1.-smoothstep(vec2(.2),vec2(.62),fwidth(q));
  vec2 rib=cos(q*6.283185);
  float twill=cos((q.x*.52+q.y*.53)*6.283185);
  return (.53*rib.x+.47*rib.y+.29*twill+.39*rib.x*rib.y)*show.x*show.y+.64*nap+.396*slub;
}
// Slim waxed riding pants and looser indigo denim share the same
// underlying cut. Keep painted highlights off the zips and limit the
// broad, mirrored reflections across the upper leg.
vec3 trousers(vec4 uv,float by,bool race,inout vec3 normal,inout float shine){
  vec3 tex=swatch(trouserMap,vec2(1254),uv,by);
  vec2 p=uv.xy;
  float l=dot(tex,vec3(.28,.62,.1));
  float trim=smoothstep(.078,.245,tex.r-tex.b);
  float hip=smoothstep(89.,124.,abs(p.x-338.))*(1.-smoothstep(192.,267.,p.y));
  float zip=smoothstep(.26,.49,tex.g)*(race?hip:1.);
  float rib=gauss(p.y-(race?602.:535.),71.);
  float grain=hideGrain(p*.78)-1.;
  float spun=yarns(p*(race?.85:.96));
  float highlights=clamp(l,0.,.36);
  float seam=race?gauss(abs(p.x-338.)-111.-.068*(p.y-238.),2.3)*gauss(p.y-295.,130.):0.;
  float thread=seam*band(fract(p.y*.144),.5,.465)*(1.-by);
  float weave=(race?.178:.229)*spun+grain*(race?.92:.78);
  vec3 dyeTone=paint[7];
  vec3 base=mix(dye(tex,dyeTone,.205),tex,.14+.69*zip);
  if(race){
    vec3 ink=mix(vec3(.11,.083,.098),dyeTone*vec3(.738,.628,.471),.435);
    float value=.49+3.93*highlights+.029*spun;
    vec3 leather=mix(ink*value,tex,.084);
    float weather=gauss(p.y-524.,72.)+.81*gauss(p.y-737.,87.)+.43*gauss(p.y-191.,86.);
    float wear=weather*sat(.36+1.53*grain+.68*spun);
    leather+=vec3(.059,.048,.038)*wear+.223*rib*highlights;
    base=mix(leather,base,zip);
  }
  base=base*(1.+weave-.28*seam)+vec3(.103,.081,.075)*thread;
  base=mix(base,paint[8]*(.43+1.07*l),trim);
  float score=(race?2.91:2.13)+2.05*rib;
  normal=raised(normal,score*highlights+.364*grain+.118*spun-.46*seam+.47*trim+.28*thread);
  shine=(race?.039:.019)+.128*zip+.051*l+.015*rib+.026*trim;
  return base;
}
// A weave in pattern space and a soft compression ridge in bind
// space. Both follow the actual joint through a reach or crouch.
float wrinkles(){
  float d=detailCoord.y;
  float tight=detailCoord.z;
  float v=d+3.2*sin(bound.x*.053+bound.y*.041)+.21*abs(bound.x);
  float crest=cos(.229*v+.52*sin(.094*v));
  float trough=gauss(crest+.71,.34);
  float fold=(.61*crest-trough)*gauss(d,mix(74.,52.,tight));
  return detailCoord.x*fold*(1.+.44*tight);
}
vec3 jacketFinish(vec3 base,vec2 p,float l, float compression,inout vec3 normal,inout float gloss){
  float yarn=yarns(p);
  float fine=1.-smoothstep(1.4,5.8,length(fwidth(p)));
  float stitch=(hash2(floor(p*.61))-.5)*fine;
  bool suit=fabric.w==7.||fabric.w==9.;
  float slub=suit?.125:fabric.w==12.?.19:.25;
  float sheen=clamp(.79+1.06*l+.31*yarn,.56,1.53);
  float grain=slub*yarn+.11*stitch;
  float snap=1.-smoothstep(.28,.57,l);
  float lift=(suit?1.27:1.81)*l+(suit?.76:1.38)*compression+.52*grain;
  normal=raised(normal,lift);
  gloss*=sheen;
  return base*(1.+grain+.35*compression*snap);
}
vec3 vest(vec4 uv,float by,vec3 tex,float l,inout vec3 normal,inout float gloss) {
  float grain=hideGrain(uv.xy*.67)-1.;
  float tape=smoothstep(.075,.29,tex.r-tex.b)*smoothstep(.039,.184,tex.r-tex.g);
  vec2 keeper=abs(uv.xy-vec2(446.,143.));
  float clasp=(1.-smoothstep(65.,81.,keeper.x))*(1.-smoothstep(44.,55.,keeper.y))*(1.-by);
  float zip=(1.-smoothstep(7.,13.,keeper.x))*(1.-by);
  tape*=1.-max(clasp,(1.-smoothstep(160.,195.,uv.y))*(1.-by));
  // The buckle, zip and piping have their own geometry. Overwrite
  // baked highlights under the fittings so light hits each just once.
  float under=max(clasp,zip);
  l=mix(l,.109,under);
  tex=mix(tex,vec3(l),under);
  float w=yarns(uv.xy);
  float princess=93.+68.*gauss(uv.y-337.,107.)+47.*gauss(uv.y-813.,76.)-54.*gauss(uv.y-186.,87.);
  float side=smoothstep(princess-13.,princess+17.,keeper.x)*(1.-by)+by;
  // A softer, waxed centre between woven panels. Preserve the original
  // paint and small creases without baking in a bright frontal light.
  float fold=.23+.855*pow(max(.01,l/fabric.x),.89);
  fold=mix(fold,1.+(fold-1.)*.29,smoothstep(.91,2.,fold));
  vec3 dye=mix(vec3(.065,.051,.068),paint[5]*vec3(.924,.89,.741),.294);
  vec3 cloth=mix(dye*fold,tex*.72,.18);
  cloth+=vec3(.015,.009,.01);
  float dimple=(.48+.73*side)*w;
  vec3 insert=mix(cloth,vec3(dot(cloth,vec3(.24,.62,.14)))*vec3(.827,.772,.941),.448);
  cloth=mix(cloth,insert*.79,side);
  cloth*=1.+.31*dimple+1.14*grain;
  // A narrow shadow beneath the yoke and strap anchors.
  float yoke=gauss(uv.y-211.+.000888*keeper.x*keeper.x,17.);
  cloth*=1.-.46*yoke*(1.-by);
  float shade=gauss(bound.z-1451.,18.)*gauss(bound.x,66.);
  cloth*=1.-(.62*shade+.36*gauss(keeper.x,28.))*(1.-by);
  // Protect the colour of the light strip from the material below.
  float compress=wrinkles()*(1.-tape);
  cloth*=1.+.249*compress;
  float loft=2.2*l+.178*dimple+.31*grain+.62*tape+1.37*compress;
  normal=raised(normal,loft);
  gloss=mix(.052+.192*l-.024*side+.072*grain,.056,tape);
  return mix(cloth,paint[8]*(.55+.51*tex.r),tape);
}
vec3 cutCloth(vec4 uv,float by,inout vec3 normal,inout float gloss){
  vec3 tex=swatch(clothMap,vec2(1774,887),uv,by);
  if(fabric.w==14.){
    // These drawstrings have their own braid, knot and end cap.
    // Continue the nearby fabric under them instead of painting a
    // second pair on the side of the chest.
    vec2 q=uv.xy;
    float orange=smoothstep(.08,.46,tex.r-tex.b);
    float mask=orange*smoothstep(132.,166.,abs(q.x-446.));
    q.x-=sign(q.x-446.)*36.;
    tex=mix(tex,texture(clothMap,q/vec2(1774.,887.),-.32).rgb,mask*(1.-by));
  }
  if(fabric.w==6.){
    // The pull and teeth are separate, articulated surfaces. Continue
    // the adjacent panel underneath the tab so it casts only one edge.
    vec2 tab=abs(uv.xy-vec2(558.,394.));
    vec2 limit=1.-smoothstep(vec2(14.,122.),vec2(22.,138.),tab);
    vec3 thread=texture(clothMap,(uv.xy+vec2(42.,0.))/vec2(1774.,887.),-.32).rgb;
    tex=mix(tex,thread,limit.x*limit.y*(1.-by));
  }
  float l=dot(tex,vec3(.24,.64,.12));
  if(fabric.w==13.)return vest(uv,by,tex,l,normal,gloss);
  tex=jacketFinish(tex,uv.xy,l,wrinkles(),normal,gloss);
  l=dot(tex,vec3(.24,.64,.12));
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
