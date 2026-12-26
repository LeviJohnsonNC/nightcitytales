/** Small-scale reflectance on the live head. Distances are millimetres
 * from the eyes. All masks stay on the original skin through expressions. */
export const FACE_LIGHT = `
float spot(vec2 p,vec2 size){
  vec2 q=p/size;
  return exp(-dot(q,q));
}
void complexion(inout vec3 albedo,inout vec4 finish,vec3 p) {
  vec2 pt=vec2(abs(p.x),p.z);
  float facing=smoothstep(10.0,65.0,p.y);
  float temple=spot(pt-vec2(35.0,1.0),vec2(23.0,12.0));
  float cheek=spot(pt-vec2(44.0,-21.0),vec2(21.0,17.0));
  float nose=spot(pt-vec2(0.0,-28.0),vec2(15.0,13.0));
  float mouth=spot(pt-vec2(0.0,-72.0),vec2(17.0,6.0));
  float pore=grain(p*0.037)*(1.0-smoothstep(0.5,2.0,length(fwidth(p))));
  float warmth=cheek+0.58*nose;
  albedo*=1.0+facing*vec3(0.032,-0.085,-0.059)*warmth;
  albedo*=1.0-0.27*temple*facing-0.19*mouth*facing+0.029*pore;
  finish.xy=vec2(0.13+0.13*cheek+0.12*nose+0.05*pore,32.0+12.0*nose);
  finish.z=0.12;
}
vec3 portrait(vec3 shade,vec3 own,vec3 N,vec3 p,float facing){
  vec2 eye=vec2(abs(p.x)-32.0,p.z);
  if(vMade==1 || vMade==14) {
    // Broad warm bounce under the cheekbone. Darker complexions
    // pick up the same sources in their highlights as lighter ones.
    float key=dot(N,uKey);
    float turn=1.0-smoothstep(0.0,0.75,facing);
    float dark=1.0-smoothstep(0.28,0.88,own.r);
    vec3 fill=mix(vec3(1.0,0.68,0.53),vec3(0.52,0.62,1.03),0.5+0.5*N.x);
    shade+=own*(0.18-0.09*max(key,0.0))*(0.35+0.65*dark)*fill;
    shade+=fill*(0.024+0.085*turn+0.032*dark)*smoothstep(-0.84,0.08,N.z);
    shade+=uRim[0]*pow(max(0.0,dot(N,uRimWay[0])),4.0)*0.13;
    shade+=uRim[1]*pow(max(0.0,dot(N,uRimWay[1])),4.0)*0.13;
    if(vMade==14)shade*=vec3(1.02,0.93,0.97);
  }
  if(p.y>43.0 && abs(eye.x)<24.0 && abs(p.z)<12.0){
    if(vMade==4 || vMade==3) {
      float arch=smoothstep(-2.0,7.4,eye.y);
      shade*=1.0-0.42*arch;
      shade+=own*(vMade==4?0.038:0.14);
      if(vMade==3)shade+=own*0.16*(1.0-smoothstep(-5.0,0.0,eye.y));
    }
    if(vMade==12)shade=vec3(1.0,1.0,0.97);
  }
  if (vMade==2 || vMade==8){
    float slide=0.42*dot(N,uKey)+0.36*dot(N,uTo)+0.22*N.z;
    float band=stripe(slide-0.62,0.051,0.089);
    float strand=sin(vLocks.x*86.0+p.z*0.039+sin(vLocks.y*6.0));
    vec3 edge=mix(uRim[0],uRim[1],0.5+0.5*dot(N,uRimWay[1]));
    float sheen=0.48+0.52*clamp(vShadow,0.0,1.0);
    shade+=sheen*band*(0.115+0.048*strand)*(vec3(0.59)+edge*0.46);
    shade+=edge*pow(1.0-facing,1.75)*0.23;
  }
  return shade;
}
// Compress only the bright shoulder of the curve. Retain hue and avoid
// bleaching skin, silver hair and chrome to the same clipped white.
vec3 shoulder(vec3 value) {
  float peak=max(max(value.r,value.g),value.b);
  if(peak<0.69)return value;
  float rolled=0.69+0.31*(1.0-exp(-(peak-0.69)/0.31));
  return value*rolled/peak;
}
`;
