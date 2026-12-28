/** The same worn ceramic can be regimental paint, orange polymer or
 * brushed nickel, with exposed substrate where the finish has failed. */
export const enamel = `
uniform sampler2D vestMap;
uniform sampler2D shieldMap;
uniform vec3 armorDye[3];
uniform vec2 condition;
vec3 lamination(vec4 uv,float by){
  vec3 material=swatch(vestMap,vec2(1774,887),uv,by);
  float l=dot(material,vec3(.22,.67,.11));
  float edge=smoothstep(.23,.53,l);
  float orange=smoothstep(.093,.36,material.r-material.b)*smoothstep(.059,.26,material.r-material.g);
  vec3 tint=armorDye[0]*min(1.43,3.82*l);
  vec3 plating=mix(material,tint,.64*(1.-.74*edge));
  plating=mix(plating,armorDye[1]*material.r*1.26,orange);
  plating+=.051*edge;
  return plating;
}
vec3 abrasion(vec3 material,vec3 p){
  if(condition.y<=0.)return material;
  // Pitting, metal under broken paint and oblique scores through a
  // cracked coating. Positions are in the bind pose so they move with it.
  float amount=clamp(condition.y,0.,1.);
  float patchy=noise3d(p*.004)*.44+noise3d(p*.00061)*.48;
  float noise=noise3d(p*.046);
  float streak=abs(sin(.037*(p.z+.29*p.x+1.4*noise3d(p*.004))));
  float cut=1.-smoothstep(.003,.071,streak);
  float flake=smoothstep(.66,1.13,patchy+.41*noise+.82*amount);
  float nick=smoothstep(.12,.34,patchy+.21*noise+amount*.35);
  vec3 pit=mix(material,vec3(.078,.074,.083),.57*flake);
  vec3 bright=vec3(.59,.58,.56)*(.72+.26*noise);
  return mix(pit,bright,min(.84,(nick*cut+.21*flake)*amount*1.69));
}
uniform vec3 headDye[3];
uniform vec4 headFit;
vec3 ceramic(vec4 uv,float by,bool visor){
 vec3 source=swatch(shieldMap,vec2(1774,887),uv,by);
 float steel=smoothstep(.32,.69,source.b);
 float l=dot(source,vec3(.28,.61,.11));
 float cut=smoothstep(.061,.42,source.r-source.b);
 float shine=smoothstep(.55,.89,source.r);
 vec3 plate=visor?source:mix(source,headDye[0]*clamp((l-.027)*3.51,0.,1.4),.41);
 plate=mix(plate,source,steel);
 plate=mix(plate,mix(headDye[1],headDye[2]*1.6,shine)*source.r,cut);
 if(headFit.w>0.) {
   float line=band(bound.z+bound.x*.757,1641.+9.*sin(.082*bound.y),1.2);
   float chip=smoothstep(.29,.62,headFit.w+line*1.23+noise3d(bound*.013)*.61-.42);
   plate=mix(plate,vec3(.22,.193,.17),.57*chip);
 }
 return plate;
}
`;
