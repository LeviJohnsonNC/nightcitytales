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
  vec3 radial=tint*(.405+.66*shade+1.11*sunburst);
  radial+=vec3(.179,.074,.017)*ring*spokes;
  radial*=crown*(.59+.63*smoothstep(-8.,9.,at.y));
  vec3 pigment=mix(base,radial,.939);
  vec3 pupil=vec3(.023,.012,.019)+tint*.017;
  float size=7.46+marks[3].z*.92-.93*inflection.w+.53*max(0.,expression.z);
  pigment=mix(pupil,pigment,smoothstep(size-.82,size+1.07,r));
  pigment*=1.-.58*gauss(r-15.4,1.76);
  if(implant>.5||marks[0].z>.5){
    // A machined iris keeps its coloured glass in shadow. Only a
    // powered lens emits a continuous ring. The radial teeth glint
    // at the lower rim as they catch light below the brow.
    float rim=band(r,13.4,2.3);
    float inner=band(r,8.65,1.7);
    float lens=rim+.32*inner;
    if(implant>.5||marks[0].z>1.){
      float tooth=smoothstep(.77,.994,cos(a*11.+seed));
      float etch=tooth*band(r,11.77,3.82);
      pigment*=1.-.39*band(r,11.3,.83)-.19*rim;
      lens=(rim*.54+.18*inner+.81*etch)*(.28+.35*smoothstep(-6.,11.,at.y));
      glint+=.086*etch*cornea;
    }else{
      glint+=lens*cornea*.094;
    }
    pigment+=tint*lens*.78;
  }
  return mix(base,pigment,cornea*sight);
}

// The socket and tear line stay under the lid. Only the iris travels.
// u runs from the tear duct to the outside corner on both eyes.
vec3 globeColor(vec4 uv,vec3 n,inout float glint){
  vec2 centre=vec2(uv.x<448.?350.:545.,402.);
  float converge=(uv.x<448.?1.:-1.)*inflection.w*3.12;
  vec2 gaze=vec2(13.82*expression.y+converge,0.83+8.9*inflection.x+1.2*min(0.,expression.z));
  vec2 q=uv.xy-centre-gaze;
  float r=length(q);
  vec2 ft=uv.zw/256.;
  vec3 shot=texture(portrait,frontUV(centre+q)/vec2(1774.,887.),-.32).rgb;
  float implant=uv.x<448.?marks[3].x:marks[3].y;
  vec3 iris=focusEye(shot,q*.775,1.,implant,glint);
  // Limit the photograph to the iris, so a glance cannot drag a
  // second pupil or a dark strip of eyelash across the white.
  float corner=smoothstep(.19,.52,abs(ft.x-.5));
  float duct=1.-smoothstep(.066,.162,ft.x);
  vec3 red=mix(paint[1],vec3(.62,.26,.26),.53);
  vec3 white=mix(vec3(.421,.362,.347),red,.103+.386*corner+.52*duct);
  // The sclera turns into the socket at both corners. Shade the
  // iris and white together underneath the advancing upper lid.
  float v=ft.y-closure();
  float edge=smoothstep(.0,.241,v);
  float shadow=.476+.524*smoothstep(.14,.71,v);
  float bevel=smoothstep(.75,1.,ft.y);
  vec3 tissue=texture(portrait,frontUV(uv.xy)/vec2(1774.,887.),-.32).rgb;
  white=mix(white,tissue,.63*corner);
  white*=1.-.49*corner-.19*bevel+.074*startle();
  vec3 eye=mix(iris,white,smoothstep(18.75,21.4,r));
  float meniscus=gauss(ft.y-.952,.041)*gauss(ft.x-.36,.217);
  // A soft reflected window with a bright point on its lower edge.
  // Offset from the pupil as the head and light move independently.
  float side=dot(key,right);
  vec2 p=q-vec2(-5.19+side*1.6-2.8*expression.y,-2.85-2.1*inflection.x);
  float window=gauss(length(p*vec2(.7,1.)),4.);
  vec2 rim=q-vec2(6.71+1.7*side,-.97);
  eye+=mix(warm,cool,.56)*(.029*gauss(q.y-6.,3.1)+.212*window);
  glint+=.21*meniscus+.077*window+.462*gauss(length(p),1.99);
  glint+=.083*gauss(length(rim*vec2(1.06,.72)),1.73);
  glint+=.073*light(dot(n,normalize(key+to)),103.);
  glint*=edge*(1.-.47*corner);
  return eye*(.17+.83*edge)*shadow*(1.-.38*bevel)*(1.-.46*closure());
}
vec3 lowerRim(vec4 uv, inout float gloss, inout float glint){
  float u=uv.z/256.;
  float v=(-1.-uv.w)/256.;
  vec2 at=uv.xy+vec2(0.,5.8*(1.-v));
  vec3 tissue=texture(portrait,frontUV(at)/vec2(1774.,887.),-.37).rgb;
  float wet=gauss(v-.146,.119);
  float duct=gauss(u-.098,.148);
  float roll=gauss(v-.364,.22);
  vec3 base=dyedSkin(tissue,0.);
  base=mix(base,paint[1]*vec3(.927,.664,.642),.43*wet+.27*duct);
  base*=.79+.16*roll-.084*gauss(v-.78,.13)-.146*wet;
  gloss=.012+.039*wet;
  glint+=wet*(.019+.128*gauss(u-.357,.096))*(1.-closure());
  return base;
}
`;
