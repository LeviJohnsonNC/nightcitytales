/** The portrait supplies a person's fine lines. Isolate the high
 * frequencies of the registered sample for relief, keeping the shadows
 * from the original sitting out of the normal. Geometry, colour, scars
 * and relief use the same coordinates through a blink or a smile. */
export const skin = `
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
  float cheek=gauss(x-123.,55.)*gauss(y-57.,35.);
  float shade=gauss(x-94.,67.)*gauss(y+2.,28.);
  float bridge=gauss(x,22.)*gauss(y-62.,65.);
  float nose=gauss(x,29.)*gauss(y-105.,18.);
  float brow=gauss(x-97.,54.)*gauss(y+48.,22.);
  float hollow=gauss(x-148.,39.)*gauss(y-129.,53.);
  float smile=max(0.,expression.w);
  float dimple=gauss(y-212.,27.)*gauss(x-85.,14.);
  float arc=y-35.+.0063*(x-98.)*(x-98.)+sin(x*.091+seed)*1.68;
  float trough=gauss(arc,4.1)*gauss(x-101.,38.);
  float fold=gauss(x-66.-.423*(y-150.)+.0019*(y-157.)*(y-157.),5.4)*gauss(y-161.,42.);
  float flush=gauss(y-79.,52.)*gauss(x-107.,62.)+.57*nose;
  float strain=.33+.29*age+.67*smile;
  float pinch=max(0.,-expression.z);
  float knit=gauss(x-21.+.14*(y+51.),3.2)*gauss(y+61.,32.)*pinch;
  float fan=gauss(x-156.,24.)*gauss(y-16.,16.)*(smile+.56*pinch);
  float corner=gauss(y-6.-.26*(x-139.),2.)+gauss(y-8.-.58*(x-143.),2.);
  float crinkle=trough+strain*fold+knit+.64*fan*corner;
  float plane=.88*cheek+.34*bridge+.58*nose+.82*brow-.48*hollow;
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
  float textureWeight=(.79+.24*cheek+.13*nose+.43*jaw)*(1.+.064*age);
  float wells=(.052-pits)*(.59+.53*jaw+.18*edge);
  float pore=(grain*.78+wells)*textureWeight;
  float broken=sin(2.64*cell.x+sin(cell.y*5.1)+sin(cell.x*4.36+cell.y));
  float grainFlow=close*broken*(.29*cheek+.64*jaw+.22*edge)*(1.-lip);


  float height=plane+scar+.49*lip-.31*seam-.21*crinkle-.043*furrow;
  height+=.56*contrast+.038*pore+.047*fissure*lip*fine+.015*grainFlow;
  normal=raised(normal,height*fall);
  float shine=.056*cheek+.108*bridge+.079*nose+.142*wet;
  gloss=mix(gloss,(.026+shine)*(1.-.84*socket-.6*brow)*(.98+.83*clamp(pore,-1.,1.)),fall);
  exponent=mix(exponent,35.+51.*lip+27.*nose,fall);
  flush*=fall;
  tone*=vec3(1.+flush*.04,1.-flush*.021,1.-flush*.028);
  tone*=1.+fall*(-.105*lip+.081*pore+.033*grainFlow-.14*smile*dimple-.121*crinkle-.073*hollow-.241*shade-.068*furrow-.19*seam);
  tone+=fall*(vec3(.047,.031,.027)*gauss(y-228.,5.)*wet+.43*contrast);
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
    float edge=.314-.047*smoothstep(19.,39.,x)-.079*gauss(join,.082);
    float reveal=1.-smoothstep(edge-.06,edge+.09,v);
    float teeth=reveal*smoothstep(.13,.42,open)*(1.-smoothstep(29.,52.,x));
    vec3 enamel=vec3(.56,.476,.402)*(.48+.46*smoothstep(.035,.24,v)-.26*gauss(join,.068));
    float opening=(1.-smoothstep(49.,65.,x))*smoothstep(.0,.071,open);
    tone=mix(tone,mix(recess,enamel,teeth*centre),opening);
    gloss=mix(gloss,.015+.069*teeth+.051*gauss(v-.932,.031),opening);
  }
}
`;
