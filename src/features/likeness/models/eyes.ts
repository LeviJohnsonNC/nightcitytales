/** The source portrait supplies each person's lids, sclera and lashes.
 * Model the two small optical surfaces on the moving pupil instead of
 * tinting a disc uniformly. A closed lid occludes hardware and catchlight. */
export const eyes = `
vec3 focusEye(vec3 base,vec2 at,float cornea,float implant,inout float glint) {
  float r=length(at);
  if(cornea<.001 || r>20.)return base;
  float a=atan(at.y,at.x+.0001);
  vec3 tint=implant>.5?paint[9]:paint[2];
  // Keep the limbus and the pupil dark even in pale irises. Strands
  // fan from the uneven inner ring and disappear under the upper lid.
  float shade=dot(base,vec3(.28,.62,.1));
  float sight=1.-smoothstep(15.1,17.9,r);
  float seed=marks[3].z*7.;
  float crown=1.-.54*gauss(at.y+9.,8.4);
  float spokes=.5+.26*sin(a*43.+seed+r*.11)+.24*cos(a*17.-r*.36);
  float ring=gauss(r-8.6-1.9*spokes,1.1);
  float fibres=sin(89.*a+3.*spokes+.25*r)*gauss(r-11.,4.);
  float sunburst=.24*spokes+.118*ring+.097*fibres;
  vec3 radial=tint*(.37+.53*shade+sunburst);
  radial+=vec3(.117,.068,.029)*ring*spokes;
  radial*=crown*(.61+.51*smoothstep(-7.,10.,at.y));
  vec3 pigment=mix(base,radial,.864);
  vec3 pupil=vec3(.022,.014,.023)+tint*.017;
  float size=5.88+marks[3].z*.87-.93*inflection.w+.53*max(0.,expression.z);
  pigment=mix(pupil,pigment,smoothstep(size-.82,size+1.07,r));
  pigment*=1.-.58*gauss(r-15.1,1.78);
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
  return mix(base,pigment,cornea*sight);
}

// The socket and tear line stay under the lid. Only the iris travels.
// u runs from the tear duct to the outside corner on both eyes.
vec3 globeColor(vec4 uv,vec3 n,inout float glint){
  vec2 centre=vec2(uv.x<448.?350.:545.,402.);
  float converge=(uv.x<448.?1.:-1.)*inflection.w*3.12;
  vec2 gaze=vec2(13.82*expression.y+converge,2.54+8.9*inflection.x+1.2*min(0.,expression.z));
  vec2 q=uv.xy-centre-gaze;
  float r=length(q);
  vec2 ft=uv.zw/256.;
  vec3 shot=texture(portrait,frontUV(centre+q)/vec2(1774.,887.),-.32).rgb;
  float implant=uv.x<448.?marks[3].x:marks[3].y;
  vec3 iris=focusEye(shot,q*.923,1.,implant,glint);
  // Limit the photograph to the iris, so a glance cannot drag a
  // second pupil or a dark strip of eyelash across the white.
  float corner=smoothstep(.19,.52,abs(ft.x-.5));
  float duct=1.-smoothstep(.066,.162,ft.x);
  vec3 red=mix(paint[1],vec3(.62,.26,.26),.53);
  vec3 white=mix(vec3(.555,.513,.467),red,.08+.26*corner+.62*duct);
  vec3 socket=texture(portrait,frontUV(uv.xy)/vec2(1774.,887.),-.32).rgb;
  white=mix(white,socket,.62*smoothstep(15.,23.,abs(uv.x-centre.x)));
  white*=1.-.28*corner-.34*gauss(ft.y-.064,.46)+.075*startle();
  vec3 eye=mix(iris,white,smoothstep(16.,18.7,r));
  float edge=smoothstep(.0,.32,ft.y-closure());
  float meniscus=gauss(ft.y-.903,.046)*gauss(ft.x-.38,.26);
  // A soft reflected window with a bright point on its lower edge.
  // Offset from the pupil as the head and light move independently.
  float side=dot(key,right);
  vec2 p=q-vec2(-4.41+side*3.7-2.8*expression.y,-2.63-2.1*inflection.x);
  float window=gauss(length(p*vec2(.7,1.)),4.);
  vec2 rim=q-vec2(6.71+1.7*side,-.97);
  eye+=mix(warm,cool,.56)*(.065*gauss(q.y-6.,2.84)+.18*window);
  glint+=.211*meniscus+.095*window+.71*gauss(length(p),2.05);
  glint+=.23*gauss(length(rim*vec2(1.06,.72)),1.74);
  glint+=.12*light(dot(n,normalize(key+to)),113.);
  glint*=edge;
  return eye*(.36+.64*edge)*(1.-.24*smoothstep(.76,1.,ft.y));
}
`;
