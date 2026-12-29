/** What the card is told. The still room is drawn in layers (what each spot is, then each
 * light on it in turn, many times over from slightly different places), so its shadows have
 * soft edges; whatever moves is drawn over the top each frame. */
import { OUTSIDE } from "./passing";
import { LOUVER_PITCH } from "./windowLight";
export const LAMPS_LIVE = 6;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DShadow;
precision highp samplerCubeShadow;
`;
const COLOR = `
vec3 lin(vec3 c){ return c*(c*(c*0.305306011+0.682171111)+0.012522878); }
vec3 gam(vec3 c){ return max(1.055*pow(max(c,0.0),vec3(0.416666667))-0.055,0.0); }
// A broad cool skyline and a warm thin horizon on reflective edges.
// The room's own reflections and local lamps are drawn on top.
vec3 horizon(vec3 n, vec3 eye, vec3 base, float gloss, float metal){
  if(gloss<0.36) return vec3(0.0);
  vec3 r=reflect(-eye,n);
  float edge=pow(max(0.0,1.0-abs(dot(n,eye))),3.0);
  float k=smoothstep(0.36,0.95,gloss);
  float line=abs(r.z-0.31*r.x+0.06);
  float bank=1.0-smoothstep(0.02,0.38,line);
  vec3 sky=mix(vec3(0.013,0.017,0.026),vec3(0.16,0.24,0.39),smoothstep(-0.18,0.72,r.z));
  sky+=bank*vec3(0.19,0.45,0.74)+vec3(0.62,0.18,0.085)*(1.0-smoothstep(0.0,0.105,abs(r.z+0.25)));
  vec3 spec=mix(vec3(0.055+0.48*edge),0.19+base,metal);
  return sky*spec*k*(0.54+0.5*edge);
}
/** Rolled off the way film does it: bright neon goes white in the middle and keeps its edges. */
vec3 film(vec3 x){
  x*=0.92;
  vec3 y=(x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14);
  float l=dot(y,vec3(0.3,0.59,0.11));
  return gam(clamp(mix(vec3(l),y,1.06),0.0,1.0));
}`;
const NOISE = `
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float hash3(vec3 p){ p=fract(p*0.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float noise3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
  float a=mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y);
  i.z+=1.0;
  float b=mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y);
  return mix(a,b,f.z); }`;

export const SCENE_VERTEX = `${HEAD}
layout(location=0) in vec3 aPlace;
layout(location=1) in vec2 aUv;
layout(location=2) in vec4 aWay;   // which way it faces, and its pattern
layout(location=3) in vec4 aColor; // and its gloss
layout(location=4) in vec4 aMade;  // metal, glow, how solid, and whose it is
layout(location=5) in vec3 aAt;    // where it is on the thing itself
uniform mat4 uView, uModel;
out vec3 vAt, vWorld, vWay, vLie; out vec2 vUv; out vec4 vColor; out vec4 vMade;
flat out int vPattern;
void main(){
  vAt=aAt; vec4 w=uModel*vec4(aPlace,1.0); vWorld=w.xyz;
  vWay=mat3(uModel)*aWay.xyz; vUv=aUv; vColor=aColor; vMade=aMade; 
  // A thing turned a quarter round still has its grain the way it was cut.
  int p=int(aWay.w*127.0+0.5); vLie=abs(aWay.xyz); if(p>=64) vLie=vLie.yxz; vPattern=p&63;
  gl_Position=uView*w;
}`;

/** What a surface is made of, worked out where it is: shared by the still room and the live. */
const SURFACE = `
in vec3 vAt, vWorld, vWay, vLie; in vec2 vUv; in vec4 vColor; in vec4 vMade; flat in int vPattern;
uniform sampler2D uPictures; uniform sampler2D uPaint; uniform vec3 uTo; uniform float uTime;
struct Skin { vec3 color; vec3 way; float gloss; float metal; float glow; };
Skin skin(){
  Skin s; s.color=vColor.rgb; s.gloss=vColor.a; s.metal=vMade.x; s.glow=vMade.y*8.0;
  vec3 g=cross(dFdx(vWorld),dFdy(vWorld)); g*=sign(dot(g,uTo));
  vec3 n=normalize(vWay); if(dot(g,n)<0.0) n=-n; s.way=n;
  vec3 a=vLie;
  // Keep fine highlights stable as the camera backs away. A thread
  // thinner than a pixel contributes its average, never a flickering edge.
  vec3 span=fwidth(vAt);
  float pixel=max(max(span.x,span.y),span.z);
  float close=1.0-smoothstep(0.005,0.017,pixel);
  float height=0.0;
  if(vPattern>=1 && vPattern<=3){
    vec3 p=vPattern==1?vAt.xyz:vPattern==2?vAt.yxz:vAt.zxy;
    float across=p.y*9.0+p.z*11.0;
    float turn=noise(vec2(p.x*1.3,across))*6.7;
    float ring=sin(across*4.8+turn);
    float cut=pow(0.5+0.5*ring,7.0);
    float fine=noise(vec2(p.x*6.0,across*16.0));
    float pores=(fine-0.5)*(0.4+0.6*close);
    s.color*=vec3(0.99,0.95,0.92)+0.084*ring+0.23*pores-cut*vec3(0.08,0.12,0.14);
    s.gloss*=clamp(1.09-0.23*cut+0.32*pores,0.65,1.27);
    height=0.00053*ring+0.0012*pores;
  } else if(vPattern==4){
    vec2 p=(a.z>0.5?vAt.xy:a.x>0.5?vAt.yz:vAt.xz);
    float weave=sin(p.x*212.0)*sin(p.y*208.0)*close;
    float fluff=noise3(vAt*24.0)-0.5;
    float fold=noise(p*vec2(11.0,5.0)+vec2(fluff*0.11));
    float rim=pow(1.0-clamp(abs(dot(n,uTo)),0.0,1.0),3.0);
    s.color*=0.89+0.092*weave+0.28*fluff+0.18*fold;
    s.color+=rim*(s.color*0.25+0.035);
    s.gloss*=0.5; height=0.0007*weave+0.002*fluff+0.006*fold;
  } else if(vPattern==5){
    float grain=(noise3(vAt*71.0)-0.5)*(0.4+0.6*close);
    float wrinkle=abs(noise3(vAt*11.0+0.14*grain)-0.48);
    float worn=smoothstep(0.034,0.13,wrinkle);
    s.color*=0.89+0.18*grain+0.11*worn;
    s.gloss=clamp(s.gloss*(0.65+0.58*worn-0.4*grain),0.0,0.84);
    height=0.0012*grain+0.0014*worn;
  } else if(vPattern==6){
    vec2 p=(a.z>0.5?vAt.xy:a.x>0.5?vAt.yz:vAt.xz);
    float stria=(noise(p*vec2(5.0,136.0))-0.5)*(0.36+0.64*close);
    float scuff=smoothstep(0.65,0.88,noise(vec2(12.0*p.x,19.0*p.y)));
    float streak=smoothstep(0.72,0.9,noise(vec2(p.x*3.0,(p.y-p.x*.31)*66.0)));
    s.color*=0.99+0.25*stria+0.16*streak-0.14*scuff;
    s.gloss=clamp(s.gloss*(1.0+0.3*stria-0.35*scuff),0.0,0.92);
    height=0.0007*stria-0.001*streak;
  } else if(vPattern==7){
    float r=smoothstep(0.42,0.72,noise3(vAt*7.0)*0.65+noise3(vAt*31.0)*0.35);
    s.color=mix(s.color*(0.85+0.2*noise3(vAt*18.0)),vec3(0.36,0.17,0.09)*(0.6+0.8*noise3(vAt*60.0)),r*0.85);
    s.metal*=1.0-r; s.gloss*=1.0-0.7*r;
  } else if(vPattern==8){
    vec4 t=texture(uPictures,vUv); s.color=t.rgb; if(t.a<0.5) discard;
  } else if(vPattern==9){
    // Pressed sheet: ribs up and down it, lit on one side.
    float along=a.x>a.y?vAt.y:vAt.x; if(a.z>0.8) along=vAt.x;
    float k=along*5.2, c=cos(k*6.2831853);
    float slope=clamp(c*1.5,-1.0,1.0)*0.55;
    vec3 t=a.x>a.y?vec3(0,1,0):vec3(1,0,0);
    if(a.z<0.8) s.way=normalize(s.way-t*slope);
    s.color*=0.84+0.14*sin(k*6.2831853);
    float r=smoothstep(0.55,0.8,noise3(vAt*vec3(3.0,3.0,1.4))*0.7+noise3(vAt*22.0)*0.3);
    s.color=mix(s.color,vec3(0.35,0.16,0.08)*(0.6+0.7*noise3(vAt*44.0)),r*0.8);
  } else if(vPattern==12){
    // Hair, lying back along whatever it is on, and paler where it is seen edge on.
    float hair=noise3(vAt*vec3(640.0,150.0,520.0)), tuft=noise3(vAt*vec3(150.0,60.0,130.0));
    s.color*=0.76+0.3*hair+0.18*tuft; s.gloss*=0.5+0.6*hair;
    float edge=1.0-abs(dot(n,uTo)); s.color=mix(s.color,s.color*1.3+0.03,edge*edge*edge);
  } else if(vPattern==11){
    // The floor and walls, as they have been done. The gloss is painted in with the color.
    vec4 t=texture(uPaint,vUv); s.color=t.rgb; s.gloss=(1.0-t.a)*2.0;
    vec2 px=1.2/vec2(textureSize(uPaint,0));
    vec3 lum=vec3(0.3,0.59,0.11);
    float h=dot(t.rgb,lum);
    float du=dot(texture(uPaint,vUv+vec2(px.x,0)).rgb,lum)-h, dv=dot(texture(uPaint,vUv+vec2(0,px.y)).rgb,lum)-h;
    vec3 along=a.x>0.5?vec3(0,1,0):vec3(1,0,0), up=a.z>0.5?vec3(0,-1,0):vec3(0,0,-1);
    s.way=normalize(s.way-(along*du+up*dv)*min(1.0,1.24-s.gloss));
    s.gloss=clamp(s.gloss*(0.87+0.24*h)+0.045*abs(du+dv),0.0,1.0);
  }
  // Convert a height in metres into a normal in world space. Texture
  // grain stays tied to the object as it is turned or picked up.
  vec3 dx=dFdx(vWorld),dy=dFdy(vWorld);
  vec3 tx=cross(dy,s.way),ty=cross(s.way,dx);
  float det=dot(dx,tx);
  vec3 slope=dFdx(height)*tx+dFdy(height)*ty;
  if(vPattern>=1&&vPattern<=6)
    s.way=normalize(s.way-sign(det)*slope/max(0.000001,abs(det)));
  return s;
}`;

/** The still room: what each spot of the picture is. */
export const STILL_FRAGMENT = `${HEAD}${NOISE}${SURFACE}
uniform float uRound;
uniform sampler2D uDistrict; uniform float uPanel; uniform vec4 uGlazing;
layout(location=0) out vec4 oColor; layout(location=1) out vec4 oWay;
layout(location=2) out vec4 oShine; layout(location=3) out vec4 oId;
void main(){
  Skin s=skin();
  // Seen through as often as it is clear, and over many goes that is a pane of glass.
  if(vMade.z<0.99){
    float n=uRound<0.5?fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))):hash(gl_FragCoord.xy+uRound*17.3);
    if(n>vMade.z) discard;
  }
  bool windowPane=vPattern==13;
  vec2 uv=vec2(0);
  if(windowPane){
    uv=vUv;
    if(uPanel<0.0) s.color=texture(uPictures,uGlazing.xy+uv*uGlazing.zw).rgb;
    else {
      vec2 sky=vec2(uv.x,(clamp(uv.y,0.025,0.975)+uPanel)*0.5);
      s.color=texture(uDistrict,sky).rgb;
    }
    s.color=pow(s.color,vec3(1.1))*vec3(0.9,0.94,1.0);
  }
  // The view is luminous. Only the film of glass catches room light.
  oColor=vec4(windowPane ? s.color*0.32 : s.color,s.gloss); oWay=vec4(s.way*0.5+0.5,s.metal);
  oShine=vec4(s.color,s.glow/8.0); oId=vec4(vMade.w,windowPane?1.0:0.0,uv);
}`;

export const SHADE_VERTEX = `${HEAD}
layout(location=0) in vec3 aPlace; layout(location=4) in vec4 aMade;
uniform mat4 uView;
// What shines or can be seen through throws no shade: it is put where nobody looks.
void main(){ gl_Position=(aMade.y>0.02||aMade.z<0.6)?vec4(9.0,9.0,9.0,1.0):uView*vec4(aPlace,1.0); }`;
export const SHADE_FRAGMENT = `${HEAD}
void main(){}`;

export const SCREEN_VERTEX = `${HEAD}
out vec2 vUv; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vUv=p; gl_Position=vec4(p*2.0-1.0,0.0,1.0); }`;

const SPOT = `
in vec2 vUv; out vec4 oLight;
uniform sampler2D uColor, uWay, uDepth; uniform mat4 uBack; uniform vec3 uTo;
struct Spot { vec3 at, way, color; float gloss, metal; };
bool spot(out Spot s){
  ivec2 p=ivec2(gl_FragCoord.xy); float d=texelFetch(uDepth,p,0).r; if(d>=1.0) return false;
  s.at=(uBack*vec4(vUv*2.0-1.0,d*2.0-1.0,1.0)).xyz;
  vec4 c=texelFetch(uColor,p,0), w=texelFetch(uWay,p,0);
  s.color=lin(c.rgb); s.gloss=c.a; s.metal=w.a; s.way=normalize(w.xyz*2.0-1.0);
  return true;
}
vec3 lit(Spot s, vec3 l, float soft){
  float nl=dot(s.way,l);
  vec3 h=normalize(l+uTo);
  float rough=mix(0.85,0.12,s.gloss)+soft*0.12; float a=rough*rough; a*=a;
  float nh=max(dot(s.way,h),0.0), q=nh*nh*(a-1.0)+1.0;
  float shine=a/(q*q)*0.16;
  vec3 f0=mix(vec3(0.045),s.color,s.metal);
  float hv=1.0-max(dot(h,uTo),0.0);
  vec3 f=f0+(1.0-f0)*(hv*hv*hv*hv*hv)*(0.2+0.8*s.gloss);
  return max(nl,0.0)*(s.color*(1.0-0.85*s.metal)+f*min(shine,14.0));
}`;
/** One lamp, on everything it can reach. */
export const LAMP_FRAGMENT = `${HEAD}${COLOR}${SPOT}
uniform samplerCubeShadow uCube; uniform vec3 uAt, uLight; uniform float uReach, uSize, uDown, uFar;
void main(){
  Spot s; if(!spot(s)) discard;
  vec3 to=uAt-s.at; float d2=dot(to,to), d=sqrt(d2); if(d>uReach) discard;
  vec3 l=to/d;
  float k=d/uReach; k=1.0-k*k*k*k; k*=k;
  float fall=k/(d2+uSize*uSize+0.42);
  if(uDown>0.5) fall*=mix(0.07,1.0,smoothstep(0.32,0.62,l.z));
  vec3 q=s.at+s.way*(0.012+0.006*d)-uAt; vec3 b=abs(q); float m=max(b.x,max(b.y,b.z));
  float n=0.04, f=uFar; float z=(f+n)/(f-n)-(2.0*f*n)/((f-n)*m);
  float seen=texture(uCube,vec4(q,z*0.5+0.5-0.0012));
  vec3 energy=lit(s,l,uSize)*uLight*fall*seen;
  float peak=max(energy.r,max(energy.g,energy.b));
  // The nearby wall and sheets retain their texture. Emitting pixels
  // still supply the bright core that feeds the bloom pass.
  energy/=1.0+max(0.0,peak-0.36)*(1.0-s.metal)*0.72;
  oLight=vec4(energy,1.0);
}`;
const APERTURE = `
uniform int uPanes; uniform float uPaneAt; uniform vec4 uPane[4]; uniform vec4 uBars; // holes in the back wall
float aperture(vec3 h, float soft, float t){
    float by=0.0;
    for(int i=0;i<uPanes;i++){
      vec4 p=uPane[i]; float wide=(p.y-p.x)/uBars[i], k=(h.x-p.x)/wide;
      float bar=k<0.5||k>uBars[i]-0.5?1.0:smoothstep(0.03,0.05,abs(k-floor(k+0.5))*wide);
      float slat=abs(fract((h.z-p.z)/${LOUVER_PITCH}+0.5)-0.5)*${LOUVER_PITCH};
      float blind=mix(0.18,1.0,smoothstep(0.018,0.044+0.008*t,slat));
      by+=blind*smoothstep(p.x-soft,p.x+soft,h.x)*(1.0-smoothstep(p.y-soft,p.y+soft,h.x))
        *smoothstep(p.z-soft,p.z+soft,h.z)*(1.0-smoothstep(p.w-soft,p.w+soft,h.z))*bar;
    }
    return by;
}`;
/** Light from one way over the whole of it: a piece of the sky, or the city through a window. */
export const SKY_FRAGMENT = `${HEAD}${COLOR}${SPOT}
uniform sampler2DShadow uMap; uniform mat4 uFrom; uniform vec3 uWay0, uLight; uniform float uWide;
uniform float uDay;
${APERTURE}
void main(){
  Spot s; if(!spot(s)) discard;
  float seen=1.0;
  vec3 q=(uFrom*vec4(s.at+s.way*0.03,1.0)).xyz*0.5+0.5;
  float z=q.z-0.0016;
  if(uWide>0.0){
    seen=0.0;
    for(int i=0;i<9;i++) seen+=texture(uMap,vec3(q.xy+vec2(float(i%3-1),float(i/3-1))*uWide,z));
    seen/=9.0;
  } else seen=texture(uMap,vec3(q.xy,z));
  if(uPanes>0){
    // Only what comes in by the windows.
    float t=(uPaneAt-s.at.y)/uWay0.y;
    if(t<0.0){ discard; }
    vec3 h=s.at+uWay0*t;
    seen*=aperture(h,0.02+t*0.03,t);
    vec3 sign=mix(vec3(0.11,3.8,2.4),vec3(1.6,0.72,0.8),smoothstep(-0.25,0.45,sin(3.2*h.x+0.85*h.z)));
    // Preserve colour in sunlit linen and white paint while leaving
    // the highlight on a polished fitting.
    vec3 sun=lit(s,uWay0,0.2)*uLight*mix(sign,vec3(1),uDay);
    sun/=1.0+uDay*max(sun.g,max(sun.r,sun.b))*0.31*(1.0-s.metal);
    oLight=vec4(sun*seen,1.0);
    return;
  }
  // Sky has no edge to be polished back: only its color, all round.
  float nl=max(dot(s.way,uWay0),0.0);
  oLight=vec4(s.color*(1.0-0.5*s.metal)*nl*uLight*seen,1.0);
}`;
/** What is there without any of that, what shines by itself, and what a polished floor gives
 * back of the picture as it was a moment ago. */
export const BASE_FRAGMENT = `${HEAD}${COLOR}${NOISE}${SPOT}
uniform float uDay; uniform vec4 uWindows[6];
uniform sampler2D uShine, uWas; uniform vec3 uLow, uHigh, uRight, uUp; uniform vec4 uSpan; uniform float uRound, uHas;
void main(){
  Spot s; if(!spot(s)) discard;
  vec4 e=texelFetch(uShine,ivec2(gl_FragCoord.xy),0);
  vec3 c=s.color*(1.0-0.5*s.metal)*mix(uLow,uHigh,s.way.z*0.5+0.5);
  // Gather nearby edges in world metres. The still buffer accumulates
  // successive rotations so a leg meets the floor even in diffuse light.
  float occluded=0.0;
  float phase=hash(floor(gl_FragCoord.xy))*6.28+uRound*2.4;
  vec2 d=vec2(cos(phase),sin(phase));
  for(int i=0;i<8;i++){
    d=mat2(-0.737,0.676,-0.676,-0.737)*d;
    vec2 uv=vUv+d*(0.055+float(i)*0.043)/uSpan.xy;
    float depth=texture(uDepth,uv).r;
    if(depth>=1.0) continue;
    vec3 hit=(uBack*vec4(uv*2.0-1.0,depth*2.0-1.0,1.0)).xyz-s.at;
    float range=max(length(hit),0.001);
    occluded+=max(0.0,dot(hit,s.way)/range-0.12)*(1.0-smoothstep(0.05,0.56,range));
  }
  // Light bouncing from a reveal is strongest on the jamb and sill.
  for(int i=0;i<6;i++){
    vec4 pane=uWindows[i]; if(pane.z==0.0) break;
    vec2 v=pane.xy-s.at.xy;
    vec2 q=mix(v,v.yx,pane.w);
    float gap=max(0.0,abs(q.x)-pane.z);
    float height=abs(s.at.z-1.36);
    float k=max(0.0,1.0-(gap*gap+q.y*q.y*0.52+height*height*0.45)/3.4);
    vec3 tint=mix(vec3(0.12,0.82,1.68),vec3(1.45,0.08,0.34),smoothstep(-0.38,0.55,q.x));
    vec3 bounce=mix(tint,vec3(0.32,0.44,0.58),uDay);
    c+=k*k*bounce*(s.color*0.57+0.084*s.gloss+0.025)*(1.0-s.metal*0.36);
  }
  c+=horizon(s.way,uTo,s.color,s.gloss,s.metal);
  c*=1.0-min(0.68,occluded*0.22);
  float fade=smoothstep(-1.7,-0.05,s.at.z);
  c+=lin(e.rgb)*e.a*8.0;
  if(uHas>0.5 && s.gloss>0.22 && s.at.z>-0.02){
    float r1=hash(gl_FragCoord.xy+uRound*7.1), r2=hash(gl_FragCoord.yx+uRound*3.7+11.0), r3=hash(gl_FragCoord.xy*1.7+uRound*5.3);
    float rough=(1.0-s.gloss)*0.34;
    vec3 n=normalize(s.way+(vec3(r1,r2,r3)-0.5)*rough);
    vec3 r=reflect(-uTo,n);
    vec2 step=vec2(dot(r,uRight)/uSpan.x,dot(r,uUp)/uSpan.y);
    float near=dot(r,uTo), at0=dot(s.at,uTo);
    float t=0.03+0.05*r1; vec3 got=vec3(0);
    for(int i=0;i<44;i++){
      vec2 uv=vUv+step*t; if(uv.x<0.0||uv.y<0.0||uv.x>1.0||uv.y>1.0) break;
      float d=texture(uDepth,uv).r;
      if(d<1.0){
        float there=dot((uBack*vec4(uv*2.0-1.0,d*2.0-1.0,1.0)).xyz,uTo), mine=at0+near*t;
        if(there>mine+0.015 && there<mine+0.32){ got=texture(uWas,uv).rgb; break; }
      }
      t+=0.028+t*0.075;
    }
    float fres=0.05+0.95*pow(1.0-max(dot(n,uTo),0.0),4.0);
    vec3 tint=mix(vec3(1.0),s.color*1.6,s.metal);
    c+=min(got,vec3(3.0))*tint*s.gloss*s.gloss*mix(0.32+fres*1.3,0.9,s.metal);
  }
  oLight=vec4(c,1.0);
  if(s.at.z<-0.05) oLight.rgb*=fade;
}`;
/** Halve it, and spread it: how light gets into the air round a neon tube. */
export const BRIGHT_FRAGMENT = `${HEAD}
in vec2 vUv; out vec4 o; uniform sampler2D uSum; uniform float uShare; uniform vec2 uPx;
void main(){ vec3 c=vec3(0);
  for(int i=0;i<16;i++){ vec3 t=min(texture(uSum,vUv+(vec2(float(i&3),float(i>>2))-1.5)*uPx).rgb*uShare,vec3(9.0));
    float l=max(t.r,max(t.g,t.b)); c+=t*smoothstep(1.3,3.2,l); }
  o=vec4(c/16.0,1.0); }`;
export const BLUR_FRAGMENT = `${HEAD}
in vec2 vUv; out vec4 o; uniform sampler2D uSum; uniform vec2 uPx;
void main(){ vec3 c=texture(uSum,vUv).rgb*0.2270270; 
  c+=(texture(uSum,vUv+uPx*1.3846154).rgb+texture(uSum,vUv-uPx*1.3846154).rgb)*0.3162162;
  c+=(texture(uSum,vUv+uPx*3.2307692).rgb+texture(uSum,vUv-uPx*3.2307692).rgb)*0.0702703;
  o=vec4(c,1.0); }`;
/** The picture as it stands: all the light there has been so far, shared out. */
export const FINISH_FRAGMENT = `${HEAD}${COLOR}
in vec2 vUv; out vec4 o; uniform sampler2D uSum, uBloom0, uBloom1, uBloom2; uniform float uShare;
void main(){ vec4 t=texelFetch(uSum,ivec2(gl_FragCoord.xy),0);
  vec3 bloom=texture(uBloom0,vUv).rgb*0.3+texture(uBloom1,vUv).rgb*0.2+texture(uBloom2,vUv).rgb*0.22;
  float a=t.a*uShare;
  o=vec4(film(t.rgb*uShare+bloom),a);
  // Light in the air shows against the night as well.
  o.a=max(a,clamp(max(bloom.r,max(bloom.g,bloom.b))*1.6,0.0,1.0)*0.9); }`;

/** Onto the page: the picture, where the camera has got to, and the night behind it. */
export const PAGE_FRAGMENT = `${HEAD}${NOISE}
in vec2 vUv; out vec4 o;
uniform sampler2D uDistrict; uniform float uExterior; uniform vec2 uGlide;
uniform sampler2D uNow, uThen, uDepth, uIds; uniform float uMix, uTime, uDay;
uniform vec4 uPart;  // where the page's corner is in the picture, and how much of it there is
uniform vec2 uPage; uniform float uPick, uOver; uniform vec2 uPan; uniform vec3 uRing, uSkyLow, uSkyHigh;
${APERTURE}
${OUTSIDE}
vec3 night(vec2 p){
  // The rest of the city, a long way down and out of focus.
  float y=p.y/uPage.y;
  vec3 c=mix(uSkyLow,uSkyHigh,smoothstep(0.0,1.0,y));
  if(uExterior>0.5){
    float aspect=uPage.x/uPage.y;
    vec2 cover=min(vec2(1.0),vec2(aspect*0.5,2.0/aspect));
    vec2 uv=vec2(0.5)+vec2(vUv.x-0.5,0.5-vUv.y)*0.87*cover+uGlide;
    vec2 outside=uv; uv.y=(uv.y+uDay)*0.5;
    vec3 town=textureLod(uDistrict,uv,mix(1.4,2.16,uDay)).rgb;
    town=airLane(town,outside,(outside-uFlight.xy)*vec2(2.0*uFlight.z,1.0));
    float air=smoothstep(0.04,0.9,y);
    c=mix(town*vec3(0.8,0.86,1.0)*(0.36+0.27*air)+vec3(0.01,0.008,0.035),
          mix(town*vec3(0.77,0.85,1.0),c,0.43)*(.72+.25*air),uDay);
  }
  if(uDay>0.5) return c+0.02*noise(p*0.01+uPan*0.4);
  for(int k=0;k<3;k++){
    float size=46.0+float(k)*38.0; vec2 q=(p+uPan*(0.10+0.07*float(k)))/size+float(k)*17.7; vec2 cell=floor(q);
    float h=hash(cell+float(k)*3.1); if(h<0.72) continue;
    vec2 at=vec2(hash(cell+4.4),hash(cell+9.1))*0.5+0.25; float r=0.10+0.16*hash(cell+2.2);
    float d=length(q-cell-at); float disc=(1.0-smoothstep(r*0.82,r,d))*(0.55+0.45*smoothstep(r*0.5,r,d));
    vec3 hue=h>0.93?vec3(1.0,0.25,0.5):h>0.86?vec3(0.2,0.8,1.0):h>0.8?vec3(1.0,0.62,0.25):vec3(0.45,0.5,0.75);
    float flick=0.75+0.25*sin(uTime*(0.3+h)+h*40.0);
    c+=hue*disc*flick*0.055*(1.15-y);
  }
  // Rain, going past the end of the container.
  for(int k=0;k<2;k++){ float w=7.0+5.0*float(k); vec2 q=vec2(p.x+p.y*0.12,p.y)/w; float col=floor(q.x); float s=hash(vec2(col,float(k)));
    float f=fract(q.y*0.018*(1.0+s)+uTime*(0.9+0.7*s)+s*9.0); float line=smoothstep(0.94,1.0,f)*step(0.72,s)*(1.0-smoothstep(0.2,0.5,abs(fract(q.x)-0.5))); c+=vec3(0.35,0.45,0.65)*line*0.10; }
  return c;
}
void main(){
  vec2 p=gl_FragCoord.xy; vec2 uv=uPart.xy+vUv*uPart.zw; vec4 c=vec4(0); float d=1.0, id=0.0;
  if(uv.x>0.0&&uv.y>0.0&&uv.x<1.0&&uv.y<1.0){
    vec4 a=texture(uNow,uv);
    if(uMix<1.0) a=mix(texture(uThen,uv),a,uMix);
    c=a; ivec2 q=ivec2(uv*vec2(textureSize(uDepth,0))); d=texelFetch(uDepth,q,0).r;
    vec4 tag=texelFetch(uIds,q,0);
    if(d<1.0 && (tag.g>0.5 || uDay>.5 || uSweep>-2.0)){
      vec3 at=(uBack*vec4(uv*2.0-1.0,d*2.0-1.0,1.0)).xyz;
      c.rgb=tag.g>.5?glazing(c.rgb,at,tag.ba):through(c.rgb,at,p);
    }
    // The thing under the hand has a line round it.
    if(uPick>0.5||uOver>0.5){
      id=floor(tag.r*255.0+0.5);
      float want=uPick>0.5?uPick:uOver; float mine=abs(id-want)<0.5?1.0:0.0, near=0.0;
      vec2 px=1.6*uPart.zw/uPage;
      for(int i=0;i<8;i++){ float a2=float(i)*0.785398; vec2 u=uv+vec2(cos(a2),sin(a2))*px;
        float o2=floor(texture(uIds,u).r*255.0+0.5); near=max(near,abs(o2-want)<0.5?1.0:0.0); }
      float line=near*(1.0-mine); c=mix(c,vec4(uRing,1.0),line*(uPick>0.5?0.95:0.6)); c.rgb+=uRing*mine*(uPick>0.5?0.05:0.035);
    }
  }
  vec3 col=c.rgb; if(c.a<1.0) col=mix(night(p),c.rgb,c.a);
  vec2 v=vUv-0.5; col*=1.0-dot(v,v)*0.55;
  col+=(hash(p+fract(uTime)*91.0)-0.5)*0.016;
  o=vec4(col,1.0); gl_FragDepth=d;
}`;

/** Whatever moves. Lit by the nearest lamps, without shadows. */
export const LIVE_FRAGMENT = `${HEAD}${COLOR}${NOISE}${SURFACE}
out vec4 o;
uniform vec4 uAt[${LAMPS_LIVE}]; uniform vec4 uLights[${LAMPS_LIVE}]; uniform vec3 uLow, uHigh; uniform vec4 uTint; uniform float uClear, uEdge;
void main(){
  Skin s=skin(); vec3 col=lin(s.color); vec3 n=s.way;
  vec3 c=col*mix(uLow,uHigh,n.z*0.5+0.5);
  vec3 f0=mix(vec3(0.045),col,s.metal);
  for(int i=0;i<${LAMPS_LIVE};i++){ if(uLights[i].a<=0.0) continue;
    vec3 to=uAt[i].xyz-vWorld; float d2=dot(to,to), d=sqrt(d2); vec3 l=to/d; float k=min(d/uLights[i].a,1.0); k=1.0-k*k*k*k; k*=k;
    float fall=k/(d2+0.42); if(uAt[i].w>0.5) fall*=mix(0.07,1.0,smoothstep(0.32,0.62,l.z));
    vec3 h=normalize(l+uTo); float a=mix(0.85,0.14,s.gloss); a*=a; a*=a; float nh=max(dot(n,h),0.0), q=nh*nh*(a-1.0)+1.0;
    c+=max(dot(n,l),0.0)*fall*uLights[i].rgb*(col*(1.0-0.85*s.metal)+f0*min(a/(q*q)*0.16,8.0)); }
  // Something small and dark would be lost in a dark room: a light edge, and a little more of the sky.
  float edge=1.0-max(dot(n,uTo),0.0); c+=uEdge*(col*0.5+0.018)*(0.4+1.15*edge*edge*edge)*mix(vec3(0.72,0.86,1.1),vec3(1.0),0.4);
  c+=col*s.glow+horizon(n,uTo,col,s.gloss,s.metal);
  if(vMade.z<0.99 && hash(gl_FragCoord.xy)>vMade.z) discard;
  o=vec4(mix(film(c),uTint.rgb,uTint.a),uClear);
  o.rgb*=o.a;
}`;
/** A flat piece of something over the picture: where a thing will stand, what a wall would be
 * like, a screen that is on. */
export const FLAT_FRAGMENT = `${HEAD}${COLOR}${NOISE}
in vec3 vAt, vWorld, vWay; in vec2 vUv; in vec4 vColor; in vec4 vMade; flat in int vPattern;
out vec4 o; uniform vec2 uSpan; uniform int uLean; uniform int uKind; uniform vec4 uInk; uniform float uTime, uSeed; uniform sampler2D uPaint, uNow, uColor; uniform vec4 uPart; uniform vec2 uPage;
// Local screens use the view outside for the traffic camera. Arcade
// cabinets and diagnostic displays also work without a district image.
uniform sampler2D uDistrict; uniform float uChannel;
float panel(vec2 p,vec2 c,vec2 size){
  vec2 e=abs(p-c)-size*.5;
  return 1.0-smoothstep(.0,.012,max(e.x,e.y));
}
vec3 channel(vec2 p,float t,float seed){
  if(uChannel>=2.){
    // Keep the original frame inside the tube's narrower aspect ratio.
    vec2 uv=vec2(p.x,1.-p.y);
    if(uChannel>2.5)uv.y=(uv.y-.5)*1.394+.5;
    else uv.x=(uv.x-.5)*1.038+.5;
    vec3 picture=texture(uPaint,uv).rgb;
    return any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))?vec3(.008,.012,.02):picture;
  }
  if(uChannel< -2.5)return vec3(.012,.023,.058);
  vec3 red=vec3(1.,.08,.17),cyan=vec3(.13,1.,.95);
  vec3 c=vec3(.02,.04,.1);
  if(uChannel< -1.5){
    // Oscilloscope and a column of signal strength bars.
    vec2 q=p*vec2(10.,7.);
    c+=cyan*.18*(1.-step(.1,min(fract(q.x),fract(q.y))));
    float trace=.53+.18*sin(q.x*1.8-t*2.1)+.081*sin(q.x*4.0+t);
    c+=cyan*(1.-smoothstep(.009,.053,abs(p.y-trace)))*step(p.x,.72);
    float k=floor(q.y);
    c+=mix(cyan,red,step(5.,k))*panel(p,vec2(.855,(k+.5)/7.),vec2(.13+.09*sin(k+t),.076));
    c+=vec3(1.,.68,.12)*panel(p,vec2(.13,.9),vec2(.195,.064));
    return c;
  }
  if(uChannel>=0.){
    vec2 sky=vec2(.09+.82*p.x+.045*sin(.47*t+seed*6.),(.67-.47*p.y+.048*cos(.4*t+seed*5.)+uChannel)*.5);
    c=texture(uDistrict,sky).rgb;
  }else{
    // The old racing cabinet.
    vec2 q=vec2(p.x-.5,p.y-.45);
    c+=mix(red,vec3(.2,.08,.9),smoothstep(0.,.49,q.y))*.75;
    c+=vec3(1.,.58,.16)*(1.-smoothstep(.172,.18,length(q-vec2(0.,.12))))*step(.25,fract(p.y*18.));
    float i=floor(q.x*26.), roof=hash(vec2(i,seed));
    if(q.y<roof*.34*abs(q.x)+.05)c=vec3(.04,.03,.11);
    if(q.y<0.){
      float z=.23/max(.012,-q.y);
      vec2 v=fract(vec2(q.x*z*9.,z-t*1.42));
      c+=mix(red,cyan,.25)*(1.-smoothstep(0.,.08,min(v.x,v.y)));
      c+=cyan*(1.-smoothstep(0.,.025,abs(abs(q.x*z)-.157)));
    }
  }
  return c;
}
void main(){
  if(uKind==0){ o=vec4(uInk.rgb*uInk.a,uInk.a); }
  else if(uKind==1){ // A finish as it would be here, in the light that is already on the wall.
    vec2 uv=uPart.xy+gl_FragCoord.xy/uPage*uPart.zw; vec3 was=lin(texture(uColor,uv).rgb), now=lin(texture(uNow,uv).rgb); vec3 want=lin(texture(uPaint,vUv).rgb);
    vec3 light=now/max(was,vec3(0.035)); light=min(mix(vec3(dot(light,vec3(0.33))),light,0.8),vec3(2.2)); o=vec4(gam(want*light),1.0);
  } else if(uKind==2){
    vec2 p=vUv; vec3 c=channel(p,uTime,uSeed); c*=0.93+0.07*sin(p.y*260.0); vec2 e=smoothstep(vec2(0.0),vec2(0.02),p)*smoothstep(vec2(0.0),vec2(0.02),1.0-p); o=vec4(c*e.x*e.y*uInk.a,1.0);
  } else if(uKind==6){
    // Feet stay crisp. The penumbra widens over a shoulder or an
    // outstretched arm. Filter in metres so turning the camera is free.
    float d=length((vUv-uInk.zw)*uSpan);
    float width=.020+.057*smoothstep(.12,1.52,d);
    float lod=max(.0,log2(width*256./max(uSpan.x,uSpan.y)));
    vec2 uv=width/uSpan;
    vec2 a=vec2(uv.x*.79,uv.y*.31);
    vec2 b=vec2(-uv.x*.31,uv.y*.79);
    vec2 shade=textureLod(uPaint,vUv,lod+(uLean==1?.63:0.)).rg;
    if(uLean==0){
      shade=.28*shade+.18*(textureLod(uPaint,vUv-a,lod).rg+
            textureLod(uPaint,vUv+a,lod).rg+textureLod(uPaint,vUv-b,lod).rg+
            textureLod(uPaint,vUv+b,lod).rg);
    }
    shade*=uInk.xy;
    float alpha=(1.-(1.-shade.x)*(1.-shade.y))*(1.-.15*smoothstep(.38,2.54,d));
    o=vec4(vec3(.009,.009,.024)*alpha,alpha);
  } else if(uKind==7){ // A planted tread and a wider penumbra, in one quad.
    vec2 p=abs(2.*vUv-1.);
    float tread=length(vec2(max(0.,p.x-.27)*1.39,p.y));
    float a=uInk.a*(.44*(1.-smoothstep(.27,.74,tread))+.56*(1.-smoothstep(.12,1.,length(p))));
    o=vec4(uInk.rgb*a,a);
  } else if(uKind==3){ // A soft round shade under somebody.
    float d=length(vUv-0.5)*2.0; float a=uInk.a*(1.0-smoothstep(0.0,1.0,d)); o=vec4(uInk.rgb*a,a);
  } else { // Dust, sparks and light.
    float d=length(vUv-0.5)*2.0; float a=uInk.a*smoothstep(1.0,0.2,d); o=vec4(uInk.rgb*a,uKind==5?0.0:a); }
}`;
