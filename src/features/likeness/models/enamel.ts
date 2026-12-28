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
// Soft head protection. An abrasion takes the finish off a leather
// panel, or exposes the pale fibres inside Kevlar. The damage mask and
// the weave turn with the actual panel rather than the camera.
vec3 capPanel(vec2 coords,bool woven){
  vec3 material;
  if(woven){
    vec3 grain=texture(hide,coords/vec2(1774,887),-.3).rgb;
    float v=dot(grain,vec3(.36,.46,.18));
    vec2 row=vec2(coords.x-coords.y*.75,coords.x*.71+coords.y);
    vec2 clear=1.-smoothstep(vec2(.46),vec2(2.76),fwidth(row));
    float crosshatch=dot((sin(row*.95)+.45*cos(row*.44)),clear)*.056;
    material=mix(headDye[0]*(.34+v*1.47+crosshatch),grain,.37);
    float stripe=band(fract(coords.x*.029),.5,.073)*.027;
    material+=(.018+stripe)*(.3+.7*clear.x);
  }else{
    vec3 leather=texture(hardware,coords/vec2(1536,1024),-.32).rgb;
    float dye=dot(leather,vec3(.36,.54,.10));
    material=leather*vec3(.87,.71,.64)+headDye[0]*(.12+dye*.67);
  }
  if(headFit.w<=0.)return material;
  vec3 p=bound;
  float flake=noise3d(p*.019);
  float wave=sin(.103*p.x+.15*p.y);
  float scars=max(band(p.z+p.x*.61,1744.+2.*wave,1.9),band(p.z+p.x*.36,1729.+wave,3.2));
  float notch=gauss(p.x+43.+p.y*.25,43.)*gauss(p.z-1756.,31.);
  float ridge=gauss(p.z-1716.+.34*p.y,21.)*smoothstep(18.,53.,abs(p.x));
  float distress=headFit.w*(.79*notch+.71*ridge+.25*scars);
  float tear=smoothstep(.3,.77,distress+.22*flake)*smoothstep(.0,.23,headFit.w);
  // Short trails of exposed fibres on the brow and along the binding.
  float x=p.x+.41*p.y;
  float v=p.z-.49*x+wave*.83+1.8*flake;
  float wound=gauss(x-21.,23.)*gauss(p.y-84.,36.);
  float score=band(v,1734.+flake,3.74)+.53*band(v,1738.6,1.5)+.9*band(v,1726.+flake,1.26);
  float rake=gauss(p.y-14.,25.)*smoothstep(47.,88.,abs(p.x));
  float cut=p.z-.38*p.y-.52*wave+1.8*flake;
  float touch=band(cut,1716.,3.2)+.8*band(cut,1720.,1.4)+.52*band(cut,1728.,1.18);
  float chip=gauss(v-1734.+flake*2.1,7.)*gauss(x-19.,8.)*wound;
  float hit=max(score*wound,rake*touch)*(.63+.52*flake+.18*wave)+chip;
  float split=smoothstep(.09,.83,hit*(.57+.74*headFit.w)+flake*.21)*smoothstep(.04,.52,headFit.w);
  material*=1.-.52*smoothstep(.03,.49,headFit.w)*min(hit*2.3,1.);
  vec3 scratch=woven?vec3(.54,.46,.34):vec3(.51,.307,.178);
  vec3 fray=mix(scratch,vec3(.87,.76,.57),.57+.3*flake);
  return mix(mix(material*(1.-.46*distress),scratch,tear*(.19+.25*scars+.083*flake)),fray,split*.76);
}
`;
