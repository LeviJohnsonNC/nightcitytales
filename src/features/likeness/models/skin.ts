/** The portrait supplies a person's fine lines. Isolate the high
 * frequencies of the registered sample for relief, keeping the shadows
 * from the original sitting out of the normal. Geometry, colour, scars
 * and relief use the same coordinates through a blink or a smile. */
export const skin = `
float browStroke(vec2 at){
  vec2 p=fract(at)-.5;
  float v=hash2(floor(at));
  float d=abs(p.y+(.54*v-.27)*p.x+.65*p.x*p.x);
  float span=.162*(1.-4.*p.x*p.x);
  return (1.-smoothstep(span*.29,span+.16,d))*(1.-smoothstep(.26,.5,abs(p.x)))*(.52+.61*v);
}
void skinFinish(vec4 uv, float by, float scar, inout vec3 tone, inout vec3 normal,
                inout float gloss, inout float exponent){
  vec2 q=uv.xy-vec2(447.5,402.);
  float x=abs(q.x),y=q.y;
  // Keep derivatives valid across the temple. Fade the finished relief
  // here so an adjacent fragment never differentiates a skipped lane.
  float fall=smoothstep(-12.,31.,bound.y);
  float scale=length(fwidth(q));
  float fine=1.-smoothstep(1.4,4.6,scale);
  float age=marks[2].z;
  float seed=marks[3].z;
  // Circumferential grain keeps its size as the cheek turns into the
  // side view. Filter by the footprint on the unposed surface.
  float mm=max(length(dFdx(bound)),length(dFdy(bound)));
  float close=1.-smoothstep(.24,.87,mm);
  vec2 surface=vec2(74.*atan(bound.x,bound.y+17.),bound.z)+seed*63.;
  vec2 cell=surface*vec2(1.35,1.14)+.103*sin(surface.yx);
  vec2 grainID=floor(surface*2.47);
  float grain=(hash2(grainID)-.5)*close;
  float pits=(stipple(cell,.025)+.59*stipple(.793*cell.yx,.21))*close;
  vec2 atlas=frontUV(uv.xy)/vec2(1774.,887.);
  vec3 grainMap=texture(portrait,atlas,-.32).rgb-textureLod(portrait,atlas,2.6).rgb;
  vec2 profile=uv.zw/vec2(1774.,887.);
  vec3 sideMap=texture(portrait,profile,-.32).rgb-textureLod(portrait,profile,2.64).rgb;
  float side=by*(1.-smoothstep(530.,564.,uv.w));
  vec3 detail=grainMap*(1.-by)+sideMap*side;
  float contrast=clamp(dot(detail,vec3(.29,.56,.15)),-.082,.082);
  contrast*=1.-smoothstep(2.7,7.3,scale);

  // A softer trough below the eye, a firmer plane across the cheekbone.
  float socket=gauss(x-97.,54.)*gauss(y,29.);
  float cheek=gauss(x-133.,61.)*gauss(y-59.,41.);
  float shade=gauss(x-94.,67.)*gauss(y+2.,28.);
  float bridge=gauss(x,22.)*gauss(y-62.,65.);
  float nose=gauss(x,29.)*gauss(y-105.,18.);
  float brow=gauss(x-97.,54.)*gauss(y+48.,22.);
  // The first brow hairs grow upward, then arc toward the temple.
  // Use the measured ridge of this brow while leaving the control for
  // fine, natural, arched and heavy brows in the player's hands.
  float tail=smoothstep(57.,141.,x);
  float faint=1.-smoothstep(.076,.314,detailCoord.y);
  float rise=y+detailCoord.x-5.9*faint-1.5;
  float grow=smoothstep(39.,65.,x)*(1.-smoothstep(124.,174.,x));
  float width=13.5+2.*browTone-4.1*tail;
  float bend=mix(.79,.19,tail)-.34*smoothstep(123.,171.,x);
  float strand=rise+bend*(x-87.)+.006*(x-87.)*(x-87.)+.84*sign(q.x)*seed;
  float fibre=0.;
  if(abs(rise)<44. && grow>0. && y<0.){
    vec2 at=vec2(.048*x,.363*strand);
    fibre=browStroke(at)+.71*browStroke(at*vec2(1.42,.97)+vec2(.46,.28+.05*x));
  }
  float roots=grow*gauss(rise+2.6*grain,width)*(1.-smoothstep(-17.,3.,y));
  float hair=roots*fine*(.66*grain-.58*fibre);
  float hollow=gauss(x-143.,61.)*gauss(y-129.,64.);
  // Keep fine skin colour, freckles and age marks. When the source
  // portrait already has a dark hollow, take out part of its diffuse
  // shadow before the cheek turns under the scene light.
  float cover=hollow*fall*(1.-by)*smoothstep(64.,106.,x);
  if(cover>.003){
    vec3 broad=textureLod(portrait,atlas,4.25).rgb;
    vec2 column=frontUV(vec2(447.5+sign(q.x)*min(x,152.),468.))/vec2(1774.,887.);
    vec3 cheekTone=textureLod(portrait,column,4.77).rgb;
    vec3 luma=vec3(.33,.57,.1);
    float ratio=dot(cheekTone,luma)/max(dot(broad,luma),.086);
    tone*=1.+cover*clamp(.49*(ratio-1.),-.061,.23);
  }
  float smile=max(0.,expression.w);
  float dimple=gauss(y-212.+.18*(x-72.),15.)*gauss(x-71.,13.);
  float arc=y-35.+.0063*(x-98.)*(x-98.)+sin(x*.091+seed)*1.68;
  float trough=gauss(arc,4.1)*gauss(x-101.,38.);
  // The fold runs around the mouth. Keep the near rim in shadow
  // and let the cheek on the far side pick up the light.
  float path=x-64.-.49*(y-150.)+.0028*(y-157.)*(y-157.)+.67*sin(.113*y+seed);
  float fold=(gauss(path,5.2)-.58*gauss(path-7.,6.))*gauss(y-164.,44.);
  float flush=gauss(y-79.,52.)*gauss(x-107.,62.)+.57*nose;
  float strain=.26+.498*age+.67*smile;
  float turn=gauss(x-91.-.21*(y-184.)+.0033*(y-184.)*(y-184.),8.4)*gauss(y-197.,43.);
  float temple=gauss(y+23.,92.)*gauss(bound.y-5.,16.)*smoothstep(48.,71.,abs(bound.x));
  float jowl=gauss(y-163.,78.)*gauss(x-137.,69.);
  float coarse=1.-reg[2].z;
  float jawTone=gauss(y-234.,91.)*smoothstep(42.,142.,x);
  float pinch=max(0.,-expression.z)+.115*age+.14*max(browTone,0.);
  float knit=gauss(x-21.+.14*(y+51.),3.2)*gauss(y+61.,32.)*pinch;
  float fan=gauss(x-156.,24.)*gauss(y-16.,16.)*(smile+.56*pinch+.245*age);
  float corner=gauss(y-5.-.26*(x-139.),2.3)+gauss(y-9.-.64*(x-143.),2.2)+.76*gauss(y-4.+.089*(x-135.),1.8);
  float crinkle=(.73+.126*age)*trough+strain*fold+.38*age*turn+knit+.91*fan*corner;
  float plane=.67*cheek+.55*bridge+.94*nose+.92*brow-.18*hollow;
  // Tension lines stop above the brows and break up toward the temples.
  float row=y+124.+sin(.061*x+seed)*2.4+.00061*x*x+2.1*grain;
  float furrow=gauss(row,1.66)+.64*gauss(row-17.-2.4*sin(x*.09),1.6);
  furrow*=(age+.82*max(0.,expression.z))*gauss(x-46.,69.)*fine;

  // Broken specular on the lower lip, with fine folds radiating
  // out from the inner edge. Keep the corners and seam in shadow.
  float lip=gauss(y-229.+.0016*x*x,14.)*(1.-smoothstep(25.,63.,x));
  float seam=gauss(y-210.-2.3*gauss(x,11.)+.054*x,3.1)*(1.-smoothstep(43.,77.,x));
  float lines=q.x*(1.-.002*(y-210.))+.64*sin(.137*y+.35*x)+.33*grain;
  float fissure=sin(lines*1.45+sin(lines*.66))+sin(lines*.73+.9);
  float wet=lip*(1.+.17*fissure+.77*grain);
  // The chin and the side of the face keep the sitter's own pattern of
  // pores even where the profile photograph stops above the jaw.
  float jaw=smoothstep(103.,203.,y+smoothstep(62.,211.,x)*52.)*(1.-.53*reg[2].z);
  float edge=smoothstep(59.,121.,x);
  float textureWeight=(.63+.39*cheek+.19*nose+.51*jaw+.47*jowl)*(1.+.064*age);
  float wells=(.052-pits)*(.59+.53*jaw+.18*edge);
  float pore=(grain*.78+wells)*textureWeight;
  float broken=sin(2.64*cell.x+sin(cell.y*5.1)+sin(cell.x*4.36+cell.y));
  float grainFlow=close*broken*(.31*cheek+.83*jaw+.28*edge)*(1.-lip);
  vec2 grainCell=cell*.79+vec2(.37*cell.y,-.23*cell.x);
  float brokenEdge=.08-stipple(grainCell+.36*sin(.74*surface.yx),.17)-.37*pits;
  float whisker=brokenEdge*jaw*(1.-.71*reg[2].z)*(1.-lip)*close;

  float noseFold=gauss(x-30.,10.4)*gauss(y-126.+.213*(x-30.),6.34);
  float ala=gauss(x-44.,13.)*gauss(y-110.,14.);
  float height=plane+.15*ala-.103*noseFold+scar+.33*lip-.26*seam-.312*crinkle-.047*furrow-.19*dimple;
  height+=.56*contrast+.039*pore+.031*fissure*lip*fine+.024*grainFlow+.081*whisker+.058*hair;
  normal=raised(normal,height*fall);
  float shine=.039*cheek+.067*bridge+.076*nose+.036*wet;
  gloss=mix(gloss,(.034+shine)*(1.-.84*socket-.6*brow)*(.98+.83*clamp(pore,-1.,1.)),fall);
  exponent=mix(exponent,31.+47.*lip+29.*nose,fall);
  // Colour and occlusion stay registered to the moving eyelid and
  // the cushion of the cheek rather than the screen-space light.
  float troughShade=gauss(x-113.,59.)*gauss(y-39.+.15*(x-110.),26.);
  float malar=gauss(x-153.,73.)*gauss(y-99.,83.);
  tone*=1.-fall*(.121*troughShade+.012*malar);
  vec3 middle=mix(tone,vec3(dot(tone,vec3(.33,.54,.13))),.098);
  tone=mix(tone,middle,fall*min(1.,cheek+hollow));
  flush*=fall;
  tone*=vec3(1.+flush*.046,1.-flush*.022,1.-flush*.033);
  float mouth=gauss(y-207.,27.)*(1.-smoothstep(41.,76.,x));
  float bite=gauss(y-175.,33.)*(1.-smoothstep(31.,73.,x));
  float clean=1.-mouth;
  float shadow=.089*jawTone+.082*jowl+.149*bite;
  tone*=1.-.119*temple+fall*(.123*reg[2].z*jawTone-.032*jowl-coarse*shadow*clean);
  tone+=fall*clean*(.059*jawTone+.052*bite)*coarse*vec3(.033,.123,.192);
  tone*=1.+fall*(vec3(.026,-.019,-.013)*mouth-.095*dimple);
  tone*=1.+fall*(.074*ala-.285*noseFold);
  tone*=1.+fall*(-.165*lip+.074*pore+.064*grainFlow+.403*whisker+.46*hair-(.018+.294*faint+.011*browTone)*roots-.12*smile*dimple-.183*crinkle-.051*hollow-.196*shade-.082*furrow-.164*seam);
  tone+=fall*(vec3(.032,.023,.018)*gauss(y-228.,5.)*wet+(.24+.24*cheek+.36*jowl+.44*jaw)*contrast);
}

void mouthFinish(float x,inout vec3 tone,inout float gloss) {
  // The rolled lip edges meet at rest. Shade only the triangles between
  // them. The lower lip slides down past the edge of the upper teeth.
  float v=detailCoord.x;
  if(detailCoord.z<-.99 && v>=0. && v<=1. && inflection.z>0. && x<65.){
    float open=inflection.z;
    float centre=1.-smoothstep(34.,64.,x);
    float depth=sin(3.14159*v);
    vec3 recess=vec3(.087,.027,.037)*(.71-.47*depth)+.058*tone;
    float join=abs(fract(x/24.+.5)-.5);
    float edge=detailCoord.y+1.34*open-.26*gauss(join,.075)-.87*smoothstep(24.,49.,x);
    float reveal=smoothstep(-.27,.26,edge)*(1.-smoothstep(.73,.88,v));
    float teeth=reveal*smoothstep(.11,.39,open)*(1.-smoothstep(29.,56.,x));
    vec3 enamel=vec3(.725,.657,.594)*(.54+.53*smoothstep(.04,.31,v)-.23*gauss(join,.068));
    recess+=vec3(.102,.031,.038)*gauss(v-.79,.16)*centre*open;
    float opening=(1.-smoothstep(49.,65.,x))*smoothstep(.0,.071,open);
    tone=mix(tone,mix(recess,enamel,teeth*centre),opening);
    gloss=mix(gloss,.015+.069*teeth+.051*gauss(v-.932,.031),opening);
  }
}
`;
