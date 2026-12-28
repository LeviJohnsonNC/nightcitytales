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
vec3 cutCloth(vec4 uv,float by){
  vec3 tex=swatch(clothMap,vec2(1774,887),uv,by);
  float l=dot(tex,vec3(.24,.64,.12));
  // Protect contrast stitching, watch chains, black waistcoats and
  // ivory racing stripes. Keep the dye on the intended fabric layer.
  if(fabric.w>0.){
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
  body=mix(body,tex,steel);
  body+=tex*.4*max(0.,1.6*l-.22);
  vec3 welt=mix(paint[8]*clamp(tex.r*1.74,.34,1.12),tex,.09);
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
