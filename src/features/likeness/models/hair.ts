/** Fibre coordinates run along the styled lock. Keep the smooth part
 * of a highlight as the camera pulls back and filter the individual
 * filaments at the pixel footprint. The two lobes represent light
 * reflected at the cuticle and the softer return through the pigment. */
export const hairLight = `
vec3 strandLight(vec4 uv, vec3 tint, vec3 n, float along, float edge,
                 float textureValue, float pale, float contact, float accent){
  float t=sat(uv.z/256.);
  float root=smoothstep(.012,.43,t);
  float life=smoothstep(.0,.11,t);
  float pinned=step(8.5,marks[3].w);
  // A guide splits into smaller tufts, some of which cross near the
  // ends. Their light and dark values remain fixed through a turn.
  float arc=uv.x*.063+sin(uv.y*.014+uv.x*.021)*.36+sin(uv.y*.031)*.12;
  float flow=arc*2.27+.23*sin(uv.y*.026+.84*arc);
  float tuft=sin(arc*6.283);
  float sub=cos(flow*6.283);
  float lanes=1.-smoothstep(.17,.84,fwidth(arc));
  float keep=1.-smoothstep(.28,.89,fwidth(flow));
  float seed=hash2(vec2(floor(flow),floor(uv.x/627.)));
  float lightFibre=gauss(sub+.94,.44)*(seed+.28);
  float variation=.17*tuft*lanes+((seed-.51)*.49-.24*sub)*keep;
  float split=sin(.069*uv.x+.97*sin(.021*uv.y)+.77*cos(.047*uv.x));
  float shade=.85+.21*split+.68*textureValue+variation;
  float stray=1.-step(.09,dot(detailCoord,detailCoord));
  float bank=1.-smoothstep(.21+.18*tuft*lanes,.96,edge);
  float bend=along+.089*split+.083*tuft*lanes+.149*variation;
  float glisten=hash2(floor(vec2(flow,uv.y*.18)));
  float glints=1.+keep*.46*(glisten-.5);
  float lamp=sat(.68+.57*dot(n,key));
  float gloss=gauss(bend+.065,.157);
  float scatter=gauss(bend-.187,.264);
  float sum=sat(.21*root+.15*life+.37*bank+.27*(1.-contact));
  float spark=keep*(lightFibre-.103);
  float colour=smoothstep(.06,.42,max(tint.r,max(tint.g,tint.b)));
  vec3 under=mix(vec3(.047,.031,.026),tint,mix(.72,.26,colour));
  vec3 dye=mix(under,tint,.11+.89*root);
  float pigment=mix(.329,.79,pale)*(1.-.53*pinned*(1.-pale));
  vec3 body=dye*pigment*(.61+.47*root)*(.76+.69*textureValue);
  body*=.71+.29*bank;
  body+=vec3(.013,.009,.009)*(.33+.96*textureValue);
  body+=paint[4]*accent*(.17+.083*textureValue);
  // The cuticle is nearly neutral. The offset transmitted streak
  // keeps the colour in a bright dye without lighting the whole lock.
  vec3 returnLight=mix(vec3(.097,.074,.061),tint,.66);
  vec3 shine=mix(vec3(.187,.191,.194),tint*.28,.33)*gloss;
  shine+=returnLight*(.264-.086*pale)*scatter;
  shine*=glints*lamp*(.32+.68*bank+.32*stray)*(.39+textureValue+1.34*spark);
  vec3 colourOut=(body+shine)*shade*(.36+.64*sum);
  colourOut+=mix(vec3(.19,.163,.144),tint*.36,.41)*spark*life*(.44+gloss);
  colourOut+=stray*(tint*.127+.044)*(.29+lamp)*(.33+.53*scatter+.46*gloss);
  colourOut*=1.-.41*(1.-bank)*(.7+.29*split);
  // Soften individual guide outlines with a fine band of lit fibres.
  float bands=uv.x*.403+1.77*sin(uv.y*.023+arc*.47);
  float fine=gauss(sin(bands)+.87,.28)*(1.-smoothstep(.64,3.4,fwidth(bands)));
  colourOut+=mix(vec3(.144,.129,.117),tint*.19,.52)*fine*(.36+.54*lamp+.53*gloss)*life;
  colourOut+=pale*tint*.073*(.37+textureValue)*life;
  colourOut/=1.+max(0.,max(max(colourOut.r,colourOut.g),colourOut.b)-.39)*1.09;
  return max(vec3(.007),colourOut);
}
`;
