/** The source portrait supplies each person's lids, sclera and lashes.
 * Model the two small optical surfaces on the moving pupil instead of
 * tinting a disc uniformly. A closed lid occludes hardware and catchlight. */
export const eyes = `
vec3 focusEye(vec3 base,vec2 at,float cornea,float implant,inout float glint) {
  float r=length(at);
  if(cornea<.001 || r>20.)return base;
  float a=atan(at.y,at.x+.0001);
  vec3 tint=implant>.5?paint[9]:paint[2];
  float shade=dot(base,vec3(.28,.62,.1));
  float sight=1.-smoothstep(13.6,18.,r);
  float crown=1.-.37*gauss(at.y+10.,6.7);
  float seed=marks[3].z*7.;
  float spokes=.5+.3*sin(a*43.+seed+r*.11)+.2*cos(a*17.-r*.36);
  float sunburst=.12*spokes+.076*gauss(r-10.,3.);
  vec3 radial=tint*(.29+1.04*shade+sunburst);
  radial+=vec3(.093,.069,.037)*gauss(r-8.,2.1)*spokes;
  radial*=crown*(.72+.28*smoothstep(-7.,8.,at.y));
  vec3 pigment=mix(base,radial,.72);
  vec3 pupil=vec3(.031,.023,.036)+tint*.026;
  float size=5.64+marks[3].z*.86;
  pigment=mix(pupil,pigment,smoothstep(size-1.2,size+1.1,r));
  pigment*=1.-.46*gauss(r-15.,1.51);
  if(implant>.5||marks[0].z>.5){
    float lens=band(r,13.,2.1)+.3*band(r,9.,1.4);
    if(implant>.5||marks[0].z>1.){
      float tooth=smoothstep(.72,.99,cos(a*11.));
      pigment=mix(pigment,vec3(.058,.06,.069),.7*smoothstep(4.,9.,r));
      lens+=tooth*smoothstep(6.,9.,r)*(1.-smoothstep(14.4,17.,r))*.84;
    }
    pigment+=tint*lens*1.12;
    glint+=lens*cornea*.132;
  }
  float halfKey=dot(key,right);
  vec2 point=at-vec2(-5.7+halfKey*4.,-4.2);
  // The large soft reflection sits beside a narrow, bright strip of light.
  vec3 bounce=mix(warm,cool,.56)*.047*gauss(at.y-7.,2.4);
  bounce+=vec3(.183,.205,.22)*gauss(length(point*vec2(.58,1.1)),3.7);
  bounce+=cool*.126*gauss(length(at-vec2(6.9,-2.2)),1.81);
  pigment+=bounce;
  return mix(base,pigment,cornea*sight);
}

// A convex cap carries the iris under the lash line. Use the measured
// pigment but leave the sclera and the tear duct in the eye socket.
vec3 globeColor(vec4 uv,vec3 n,inout float glint){
  vec2 pupil=vec2(uv.x<448.?350.:545.,402.);
  vec2 gaze=vec2(8.4*expression.y,1.3*min(0.,expression.z));
  vec2 q=uv.xy-pupil-gaze;
  float r=length(q);
  vec2 ft=uv.zw/256.;
  vec3 shot=texture(portrait,frontUV(pupil+q)/vec2(1774.,887.),-.32).rgb;
  float implant=uv.x<448.?marks[3].x:marks[3].y;
  float shade=1.-.29*gauss(ft.y,.27)-.23*smoothstep(.25,.51,abs(ft.x-.5));
  vec3 white=mix(shot,vec3(.47,.382,.326),.087)*shade;
  white*=.76+.22*smoothstep(.18,.68,ft.y);
  vec3 iris=focusEye(shot,q*.938,1.,implant,glint);
  iris*=1.-.29*gauss(r-16.,1.7);
  vec3 eye=mix(iris,white,smoothstep(15.,18.,r));
  float closing=expression.x;
  float edge=smoothstep(.03,.31,ft.y-closing);
  float meniscus=gauss(ft.y-.901,.046)*gauss(ft.x-.38,.24);
  glint+=.088*meniscus+.61*gauss(length(q-vec2(-5.4+dot(key,right)*3.6,-2.9)),2.73);
  glint+=.125*gauss(length((q-vec2(5.2,-1.8))*vec2(.54,1.)),1.95);
  glint+=.19*light(dot(n,normalize(key+to)),134.);
  glint*=edge;
  return eye*(.39+.61*edge)*(1.-.29*smoothstep(.81,1.,ft.y));
}
`;
