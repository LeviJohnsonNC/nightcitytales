/** Reflections on the player come from the two city lights, the lit
 * sky and the colors already sampled at the boots and shoulders. No
 * extra render targets, and no screen-space glow across tactical UI. */
export const CITY_LIGHT = `
vec3 reflectCity(vec3 rgb,vec3 base,vec3 normal,float face,float ao,vec3 room,vec4 surface){
  bool metal=vMade==9;
  bool shell=uFit.x==3.0 || uFit.x==4.0 || uFit.x==5.0;
  bool bright=shell || metal;
  bool skin=vMade==1 || vMade==14;
  bool hair=uFit.x==2.0 && vLocks.z>=0.0 && (vMade==2 || vMade==8 || vMade==5);
  float shine=clamp(surface.x,0.0,1.0);
  vec3 reflection=reflect(-uTo,normal);
  float direction=dot(reflection,uRimWay[1]);
  vec3 neon=mix(uRim[0],uRim[1],smoothstep(-0.5,0.62,direction));
  float fresnel=(1.0-face)*(1.0-face);
  vec3 rim=vec3(0.0);
  for(int i=0;i<2;i++){
    float side=clamp(dot(normal,uRimWay[i]),0.0,1.0);
    float gloss=pow(clamp(dot(reflection,uRimWay[i]),0.0,1.0),mix(3.0,22.0,shine));
    rim+=uRim[i]*(side*side*(0.16+0.37*fresnel)+gloss*(0.043+0.32*shine));
  }
  rgb+=(0.62+base*0.38)*rim*ao*(skin?0.52:hair?0.64:1.0);
  float height=reflection.z+0.19*direction;
  if (bright && !skin && vMade!=10) {
    // Two hard sources on nickel and a broader, broken line on paint.
    float window=stripe(height-0.165,0.083,metal?0.029:0.132);
    float sill=stripe(height+0.018,0.015,metal?0.029:0.088);
    float ceiling=smoothstep(0.42,0.89,reflection.z);
    float k=metal?0.68:vMade==11?0.13:0.23;
    vec3 strip=neon*(window+0.85*sill)+mix(room,vec3(1.0),0.3)*ceiling*0.38;
    rgb=rgb*(metal?0.74:0.92)+k*ao*strip;
    rgb+=neon*fresnel*0.09;
  } else if(!skin && uFit.x!=2.0) {
    // Soft bounce across woven fabric and a narrower highlight on leather.
    float strip=stripe(height+0.24,0.094,0.24);
    rgb+=mix(room,neon,0.68)*strip*shine*0.19*ao;
    rgb+=base*room*(0.14+0.06*normal.z)*ao;
  }
  return rgb;
}
`;
