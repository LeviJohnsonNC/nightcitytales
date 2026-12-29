/** Map neutral face coordinates onto the actor's front and profile
 * photographs. The two views meet between orbit and ear, leaving the
 * irises and lashes entirely on the frontal plate as the head turns. */
export const complexion = `
vec2 frontUV(vec2 uv){
  vec4 a=reg[0],b=reg[1];
  float y=uv.y;
  float row=y<=402.?mix(10.,a.y,(y-10.)/392.):
     y<=515.?mix(a.y,a.w,(y-402.)/113.):
     y<=612.?mix(a.w,b.x,(y-515.)/97.):mix(b.x,b.y,(y-612.)/155.);
  if(FITTED) return vec2(a.x+(uv.x-447.5)*a.z/97.5,row);
  float across=(uv.x-447.5)*mix(a.z/97.5,.95,1.-smoothstep(254.,347.,y));
  float orbit=(1.-smoothstep(26.,53.,abs(y-402.)))*(1.-smoothstep(49.,86.,abs(abs(uv.x-447.5)-97.5)));
  row=mix(row, a.y+(row-a.y)*.883,orbit);
  across=mix(across,sign(across)*a.z*.105+across*.895,orbit);
  return vec2(a.x+across,clamp(row,36.,845.));
}
vec3 exposed(vec4 uv,float by,bool scalp,bool throat,bool ear){
 vec4 a=reg[0],b=reg[1];
 vec2 face=frontUV(uv.xy);
 float depth=mix(b.z,b.w,(uv.z-980.)/467.);
 float y=face.y;
 if(ear){
   // Leave room around the lobe, where a thin helix on a narrower
   // turnaround could pick up the grey matte when seen from in front.
   face=vec2(a.x+(uv.x-447.5)*.971,reg[2].x+(uv.y-449.)*.94);
   depth=b.w+(uv.z-1447.)*.923;
   y=reg[2].x+(uv.w-443.)*.969;
   vec3 earColor=swatch(portrait,vec2(1774,887),vec4(face,depth,y),.84+.16*by);
   vec3 flush=texture(portrait,vec2(a.x+127.,175.)/vec2(1774.,887.),.4).rgb;
   return mix(flush*vec3(.94,.69,.66),earColor,.924*smoothstep(.011,.12,earColor.r-earColor.b));
 }else if(throat){
    // Wrap skin from below this person's ear. On short necks, the
    // background begins just behind the nape, before the edge of the photo.
    float down=sat((uv.w-544.)/151.);
    depth=b.w-166.+sat((uv.z-1268.)/302.)*213.;
    y=mix(589.,801.,down);
    vec3 throatColor=texture(portrait,vec2(depth,y)/vec2(1774.,887.),-.45).rgb;
    vec2 underJaw=vec2(a.x+bound.x*1.9,b.y+3.+down*52.);
    vec3 neck=mix(texture(portrait,underJaw/vec2(1774.,887.),-.27).rgb,throatColor,.61);
    vec3 pigment=texture(portrait,vec2(a.x+bound.x*2.27,166.+bound.z-1510.)/vec2(1774.,887.),-.38).rgb;
    neck=mix(neck,pigment,.32);
    float throat=1.-smoothstep(7.,53.,abs(bound.x));
    float jaw=smoothstep(-21.,27.,bound.y)*smoothstep(1510.,1580.,bound.z);
    float line=bound.z-.087*abs(bound.x)+.6*sin(bound.x*.11)-1544.;
    float folds=gauss(line,1.91)+.62*gauss(line-17.+2.7*sin(bound.x*.055),1.58);
    return neck*(.96-.28*jaw-.106*throat-.062*folds+.084*cos(bound.x*.072+bound.z*.019));
 }else if(scalp){
    if(FITTED){
      vec3 skin=swatch(portrait,vec2(1774,887),vec4(face,uv.zw),by);
      // The profile ends above the bottom of the jaw. Continue the
      // wearer's skin across the underside instead of stretching the
      // last usable row down to the throat. Facial hair is laid on top.
      float jaw=smoothstep(628.,731.,uv.y)*smoothstep(.021,.66,by);
      // Sample across the whole quad. Masking the lookup instead of
      // the result leaves the mip level undefined along a turning jaw.
      vec2 patchUV=vec2(a.x+bound.x*1.27-1.86*bound.y,a.y-162.+(bound.z-1577.)*1.81+.35*bound.y);
      vec3 pigment=texture(portrait,patchUV/vec2(1774.,887.),.08).rgb;
      skin=mix(skin,pigment*vec3(.772,.732,.714),.91*jaw);
      // Switch between samples, never interpolate UVs across the matte.
      // The two portrait views stop at the ear. Wrap a clean patch over
      // the back, crossing to the profile at the temple and over the top.
      float back=1.-smoothstep(-32.,23.,bound.y);
      float rise=smoothstep(1712.,1770.,bound.z);
      float area=max(back,rise);
      vec2 atlas=vec2(1774.,887.);
      vec2 rear=vec2(b.w-114.+bound.x*2.14,176.-(bound.z-1672.)*1.36);
      vec2 side=vec2(b.w-126.-bound.y*1.81,173.-(bound.z-1710.)*1.49-.88*max(0.,1662.-bound.z));
      vec2 over=vec2(b.w-131.+bound.x*2.30,172.+bound.y*1.48);
      vec3 scalpBack=texture(portrait,rear/atlas,-.22).rgb;
      vec3 temple=texture(portrait,side/atlas,-.22).rgb;
      vec3 top=texture(portrait,over/atlas,-.22).rgb;
      float turn=smoothstep(22.,65.,abs(bound.x));
      vec3 patchSkin=mix(mix(scalpBack*.945,temple*.96,turn),top*.978,rise);
      return mix(skin,patchSkin,area);
    }
    // Keep the jaw inside both source silhouettes. A long or narrow
    // chin can otherwise pick up the grey gap between the two profiles.
    float lower=smoothstep(512.,692.,uv.y);
    float lateral=smoothstep(72.,167.,abs(uv.x-447.5));
    face.x=mix(face.x,a.x,lower*lateral*.235);
    face.y-=lower*lateral*13.;
    y-=smoothstep(557.,759.,uv.y)*smoothstep(1088.,1261.,depth)*46.;
    float radius=sqrt(sat(1.-pow(clamp(abs(y-306.)/305.,0.,1.),2.)));
    float edge=mix(1330.+286.*radius,1510.,smoothstep(404.,568.,y));
    float backLimit=mix(1344.-300.*radius,1108.,smoothstep(434.,598.,y));
    depth=clamp(depth,backLimit,edge);
    // No ear can wrap onto the back of the head. Use the same
    // person's forehead as a clean patch of skin behind the tragus.
    vec2 clean=vec2(a.x+bound.x*1.72,126.+(1747.-bound.z)*.482);
    vec3 back=texture(portrait,clean/vec2(1774.,887.),-.23).rgb;
    back=mix(back,texture(portrait,(clean+vec2(54.,-29.))/vec2(1774.,887.),-.19).rgb,.33);
    back*=.95-.18*smoothstep(376.,556.,uv.y);
    float edgeMix=smoothstep(1307.,1394.,uv.z)*smoothstep(145.,325.,uv.y);
    edgeMix=max(edgeMix,smoothstep(1525.,1682.,uv.z));
    vec3 profile=texture(portrait,vec2(depth,y)/vec2(1774.,887.),-.21).rgb;
    return mix(texture(portrait,face/vec2(1774.,887.),-.25).rgb,mix(profile,back*.916,edgeMix),by);
 }
 return swatch(portrait,vec2(1774,887),vec4(face,depth,clamp(y,40.,827.)),by);
}

vec3 dyedSkin(vec3 skin,float eye){
  // Keep deep shadows, whites of the eyes and the little reflection
  // above the iris even at the deepest custom skin values.
  vec3 factor=paint[0];
  vec3 dyed=skin*factor;
  dyed*=mix(1.11,.931,smoothstep(.41,.93,paint[1].r));
  float peak=max(max(dyed.r,dyed.g),dyed.b);
  dyed/=1.+max(0.,peak-.87)*.82;
  return mix(dyed,skin,eye);
}

vec3 dye(vec3 sampleColor,vec3 tint,float middle) {
 float l=dot(sampleColor,vec3(.28,.62,.1));
 return mix(tint*(l/middle),sampleColor,.18)+max(vec3(0.),sampleColor-.54)*.42;
}
`;
