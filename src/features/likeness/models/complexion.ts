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
   face=vec2(a.x+(uv.x-447.5)*1.055,reg[2].x+(uv.y-449.));
   depth=b.w+(uv.z-1447.)*1.035;
   y=reg[2].x+(uv.w-443.)*1.045;
 }else if(throat){
    // The side of the neck has no clothing or beard baked into it.
    depth=mix(1312.,1559.,sat((uv.z-1278.)/383.));
    y=mix(587.,776.,sat((uv.w-533.)/176.));
    vec3 throatColor=texture(portrait,vec2(depth,y)/vec2(1774.,887.)).rgb;
    vec2 underJaw=vec2(a.x+bound.x*1.66,782.+23.*sat((uv.w-544.)/107.));
    return mix(texture(portrait,underJaw/vec2(1774.,887.)).rgb,throatColor,.82);
 }else if(scalp){
    float radius=sqrt(sat(1.-pow(clamp(abs(y-306.)/305.,0.,1.),2.)));
    float edge=mix(1330.+286.*radius,1510.,smoothstep(404.,568.,y));
    depth=clamp(depth,1344.-300.*radius,edge);
    // No ear can wrap onto the back of the head. Use the same
    // person's forehead as a clean patch of skin behind the tragus.
    vec2 clean=vec2(a.x+bound.x*1.86,161.+(1716.-bound.z)*.56);
    vec3 back=texture(portrait,clean/vec2(1774.,887.),-.23).rgb;
    float edgeMix=smoothstep(1318.,1380.,uv.z)*smoothstep(218.,320.,uv.y);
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
