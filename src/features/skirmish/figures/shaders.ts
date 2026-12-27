import { MADE } from "@/features/play/people/peopleSheet";
import { BONES } from "@/features/play/people/bones";
import { CITY_LIGHT } from "./cityLight";
import { FACE_LIGHT } from "./faceLight";
import { FABRIC } from "./fabric";
import { MATERIALS } from "./look";

/** Lines a person throws shade on themselves with: limbs and trunk, as from, to and thick. */
export const SHADES = 12;
/** How many times somebody can be hit and show it. */
export const WOUNDS = 8;
export const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPlace;
layout(location=1) in vec3 aNormal;
layout(location=2) in float aMade;
layout(location=3) in float aOpen;
layout(location=4) in vec4 aBones;
layout(location=5) in vec4 aPull;
layout(location=6) in vec4 aFlex;
uniform vec4 uExpression;
uniform vec4 uDrape;
uniform vec4 uFingers[2];
uniform vec4 uCutting;
uniform vec4 uBones[${BONES.length * 3}];
uniform mat4 uView;
uniform float uPlace;
uniform vec3 uKey;
uniform vec4 uFit;
uniform vec4 uFlat;
uniform vec4 uAxis;
uniform vec4 uCuff;
uniform vec3 uSlide;
out float vReach;
uniform vec4 uShade[${SHADES * 2}];
out vec3 vNormal;
out vec3 vPlace;
out vec3 vCut;
out vec3 vPattern;
out vec3 vLocks;
out float vOpen;
out float vShadow;
/** Which of their bones are not there, and how much of this belongs to one of those. */
uniform float uOff[${BONES.length}];
out float vOff;
flat out int vMade;
void main() {
  vec4 p = vec4(aPlace * uPlace, 1.0);
  vReach=1.0;
  vPattern=p.xyz;
  vLocks=vec3(0.0);
  // Stop the original sleeve inside the elbow collar. Hands are replaced
  // along the same plane in the rest pose, so the seam moves with the arm.
  float cuff=p.x<0.0?uCuff.x:uCuff.y;
  if(cuff>0.0 && abs(p.x)>0.25 && p.z>0.74) vReach=p.z-abs(p.x)-cuff;
  float boot=p.x<0.0?uCuff.z:uCuff.w;
  if(boot>0.0&&p.z<0.68)vReach=p.z-boot;
  // Keep the original wrist under the moving hand. The active cuff
  // hides that hand as well when the player has exposed chrome here.
  if(uFit.x==1.0 && uCutting.y>0.0 && abs(p.x)>0.25 && p.z>0.74){
    vec3 wrist=mix(vec3(0.644,0.412,-0.645),vec3(0.703,0.223,-0.675),uCutting.z);
    float along=dot(wrist,vec3(abs(p.x),p.yz)-vec3(0.55,0.05,1.07));
    // The forearm extends 262 mm from the elbow. Both the outer
    // fabric and the underlying hand end inside the real joint.
    vReach=(cuff>0.7?-0.255:0.012)-along;
  }
  if(uFit.x==6.0 && cuff>0.0 && (aBones.x==${BONES.indexOf("handR")}.0||aBones.x==${BONES.indexOf("handL")}.0))vReach=-1.0;
  if(aFlex.x>=8.0){
    int i=int(aFlex.x)-8;
    p.xyz+=aFlex.yzw*(0.001*uFingers[i/4][i%4]);
  }
  if(uFit.x==5.0){
    p.xyz+=uSlide;
    vReach=dot(p.xyz,uAxis.xyz)-uAxis.w;
  }
  if(uFit.x==1.0 || uFit.x==3.0 || uFit.x==4.0 || uFit.x==6.0){
    // Sculpt the body and its wardrobe together in bind space. Taper to
    // zero at the neck, wrists and boots so held objects still register.
    float torso=smoothstep(0.14,0.65,p.z)*(1.0-smoothstep(1.44,1.56,p.z));
    float width=torso*(1.0-smoothstep(0.23,0.54,abs(p.x)));
    float waist=1.0-smoothstep(0.0,0.26,abs(p.z-1.12));
    float muscle=(uFit.y>0.10 && uFit.y<0.15)?1.0:0.0;
    p.x*=1.0+width*(uFit.y-0.16*muscle*waist);
    p.y*=1.0+torso*(uFit.y-0.13*muscle*waist)*(1.0-smoothstep(0.4,0.54,abs(p.x)));
  }
  if(uFit.x==6.0 && aFlex.x==7.0){
    p.xyz+=aFlex.y*vec3(uDrape.w,abs(uDrape.z)*0.53,abs(uDrape.w)*0.24);
  }
  if(uFit.x==2.0){
    // Displacements on the sculpted head, in millimetres before skinning.
    if(aFlex.x==1.0)p.xyz+=aFlex.yzw*uExpression.x*0.001;
    if(aFlex.x==2.0){
      p.x+=uExpression.y*0.0021*aFlex.y;
      p.y+=aFlex.z*smoothstep(0.56,1.0,uExpression.x)*0.001;
      p.z+=aFlex.w*uExpression.x*0.001;
    }
    if(aFlex.x==3.0)p.z+=uExpression.z*(p.x>0.0?0.004:0.002);
    if(aFlex.x==4.0)p.z+=uExpression.w*smoothstep(0.008,0.024,abs(p.x))*0.004;
    if(aFlex.x==5.0){
      float swing=clamp(11.0*uDrape.w+6.0*uDrape.x,-0.62,0.62);
      p.xyz+=aFlex.w*0.001*vec3(swing,-6.0*uDrape.y,0.5*swing*swing);
    }
    if(aFlex.x==7.0)vLocks.z=-1.0;
    if(aFlex.x==6.0){
      vLocks=aFlex.yzw;
      // The fitted scalp and roots stay registered with the skull.
      if(vLocks.z==0.0){
        float h=p.z-1.666;
        float freedom=max(smoothstep(0.107,0.205,-p.y),smoothstep(0.076,0.22,-h));
        p.x+=uDrape.x*(freedom+smoothstep(0.125,0.232,h)*0.24);
        p.y-=freedom*(uDrape.y+abs(uDrape.x)*0.27);
        p.z+=freedom*(uDrape.z+abs(uDrape.x)*0.17);
      }
    }
  }
  vec3 place = vec3(0.0), normal = vec3(0.0);
  vOff = 0.0;
  for (int i = 0; i < 4; i++) {
    float w = aPull[i];
    if (w <= 0.0) continue;
    int b = int(aBones[i] + 0.5) * 3;
    vOff += w * uOff[b / 3];
    vec4 r0 = uBones[b], r1 = uBones[b + 1], r2 = uBones[b + 2];
    place += w * vec3(dot(r0, p), dot(r1, p), dot(r2, p));
    normal += w * vec3(dot(r0.xyz, aNormal), dot(r1.xyz, aNormal), dot(r2.xyz, aNormal));
  }
  vNormal = normalize(normal);
  vPlace = place;
  vCut = p.xyz;
  vMade = int(aMade + 0.5);
  vOpen = aOpen;
  gl_Position = uView * vec4(place, 1.0);
  // A projected silhouette has neither highlights nor self-shadowing.
  if (uFlat.a == 1.0) {
    vShadow = 1.0;
    return;
  }
  // What of themselves is between here and the light: each limb as a rounded stick.
  float lit = 1.0;
  vec3 from = place + vNormal * 0.02;
  for (int i = 0; i < ${SHADES}; i++) {
    vec4 a = uShade[i * 2], b = uShade[i * 2 + 1];
    vec3 ab = b.xyz - a.xyz, d = from - a.xyz;
    // the nearest the ray and the stick come to each other
    float k = dot(ab, ab), m = dot(ab, uKey), n = dot(ab, d), o = dot(uKey, d);
    float den = max(k - m * m, 1e-5);
    float s = clamp((n - m * o) / den, 0.0, 1.0);
    float t = max(0.0, m * s - o);
    float far = length(d + uKey * t - ab * s);
    // Never its own.
    float away = smoothstep(a.w * 1.3, a.w * 2.4, t);
    float dark = 1.0 - smoothstep(a.w * 0.62, a.w * 1.32 + t * 0.12, far);
    lit *= 1.0 - away * dark * 0.8;
  }
  vShadow = lit;
}`;
export const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec3 vPlace;
/** Where on them it is, however they are standing. */
in vec3 vCut;
in vec3 vLocks;
in float vReach;
uniform vec3 uChrome;
in float vOpen;
in float vShadow;
in float vOff;
/** Whether some of them has come off. */
uniform float uCut;
flat in int vMade;
uniform bool uPlated;
uniform vec3 uColor[${MATERIALS}];
uniform vec4 uShine[${MATERIALS}];
uniform vec3 uKey;
uniform vec4 uFit;
uniform vec3 uTo;
uniform vec2 uClose;
/** What the room does to it: dimmer and colored, at the feet and at the head. */
uniform vec3 uLow;
uniform vec3 uHigh;
/** Colored light off the city, each from its own side. */
uniform vec3 uRimWay[2];
uniform vec3 uRim[2];
/** A light that is on for an instant. */
uniform vec4 uFlash;
uniform vec3 uFlashAt, uIncident, uIncidentWay;
uniform float uFlashCut;
/** One flat color, for an afterimage, and how much of it. */
uniform vec4 uFlat;
uniform float uFade;
/** Where they have been hit, on them, and how far it has spread. */
uniform vec4 uWound[${WOUNDS}];
out vec4 color;
float grain(vec3 p) {
  return sin(p.x * 61.0 + sin(p.y * 47.0) * 1.7) * sin(p.y * 53.0 + p.z * 23.0) * sin(p.z * 71.0 - p.x * 31.0);
}
${FABRIC}
${FACE_LIGHT}
${CITY_LIGHT}
void main() {
  // The sculpted neck replaces the stock stump inside the collar.
  if(uFit.x==1.0 && uCutting.y>0.0 && vMade==1 && vPattern.z>1.517 && abs(vPattern.x)<0.060)discard;
  // Torn, not sawn.
  if(vReach<0.0)discard;
  float torn = vOff + (vOff > 0.003 ? grain(vCut * 1.4) * 0.13 : 0.0);
  if (torn > 0.5) discard;
  if (uFlat.a == 1.0) {
    color = vec4(uFlat.rgb * uFade, uFade);
    return;
  }
  vec3 N = normalize(vNormal);
  vec3 own = uColor[vMade];
  vec3 cheek=(vPattern-vec3(0.0,-0.002,1.666))*1000.0;
  // A hat and eyebrows can use the same dye index, with different finishes.
  bool portraitPart=uFit.x==2.0 && vLocks.z>=0.0;
  bool baked=portraitPart && uFit.z<0.0;
  if(baked){
    if(vMade==3)own=mix(vec3(0.21,0.128,0.092),uColor[10],0.19);
    if(vMade==4)own=vec3(0.84,0.81,0.77);
    if(vMade==13)own=uColor[1]*vec3(0.71,0.63,0.61);
    if(vMade==5)own=uColor[2]*0.61;
  }
  vec4 shine = uShine[vMade];
  bool ceramic = uPlated && vMade == ${MADE.top};
  if (ceramic) shine.xy = vec2(0.84, 9.0);
  if(uFit.x>0.0){
    if(uFit.x==6.0){
      if(vMade==7||vMade==6)shine.xy=vec2(0.52,27.0);
      if(vMade==1){shine.xy=vec2(0.11,27.0);own*=1.0-0.15*smoothstep(1.49,1.58,vPattern.z);}
    }else if(uFit.x>=4.0){
      if(vMade==3||vMade==13){
        shine.xy=vMade==13?vec2(0.46,46.0):vec2(0.82,19.0);
        own*=0.94+0.09*grain(vCut*5.0);
      }
    }else if(uFit.x==3.0){
      // Scrapes follow the worn panel through the motion, never the screen.
      float wear=clamp(vCut.z>1.54?uFit.w:uFit.z,0.0,1.0);
      float brushed=grain(vCut*4.0);
      float nick=abs(sin(162.0*vCut.x+94.0*vCut.z+brushed*2.0));
      float exposed=step(nick,wear*0.35)*smoothstep(0.65-wear*0.78,0.72,brushed);
      if(vMade==3||vMade==5||vMade==8||vMade==6){
        shine.xy=vec2(0.55,19.0);
        own*=1.0-0.36*wear+0.09*brushed;
        own=mix(own,vec3(0.75,0.72,0.68),exposed);
      }
      if(vMade==10 && wear>=1.0)own=vec3(0.54,0.06,0.01);
    }else if(vMade==1){
      // Warm diffuse skin, with a restrained sheen under neon.
      shine.xy=vec2(0.18,24.0);
      if(uFit.x==2.0)complexion(own,shine,cheek);
      if(uFit.x==1.0 && uFit.z>0.0 && abs(vCut.x)>0.233 && vCut.z<1.44){
        vec2 t=vec2(vCut.z*54.0+abs(vCut.x)*31.0,vCut.y*64.0);
        float trace=abs(sin(t.x+floor(t.y)*0.65));
        own=mix(own,vec3(0.06,0.08,0.12),0.84*(1.0-smoothstep(0.22,0.37,trace)));
      }
    }else if(portraitPart&&(vMade==2||vMade==8||vMade==5||vMade==7)){
      // Fibre coordinates run along the curved strand, including each
      // individual braid. Fade to the mean at game-board distances.
      vec3 p=(vPattern-vec3(0.0,-0.002,1.666))*1000.0;
      float f=abs(p.x)*1.17+p.y*0.78;
      float comb=vLocks.x*41.0+p.z*0.038+sin(vLocks.y*12.0);
      float detail=1.0-smoothstep(1.0,3.0,fwidth(f));
      float silk=sin(comb)*0.14+sin(2.0*comb+f*3.5)*0.065;
      float fibre=0.81+0.11*sin(comb*0.43)+silk*detail;
      if(vLocks.z>4.5) {
        // Soften the cheeks into the beard. Fine stubble is skin with
        // follicle shadow, rather than a solid patch painted on the jaw.
        float scatter=.5+.5*grain(p*.043);
        float fill=1.0-smoothstep(.72,1.05,vLocks.y+.11*scatter);
        float density=(vMade==7?.42:.94)*(.25+.75*fill);
        vec3 dye=baked?uColor[2]*.64:uColor[5];
        own=mix(uColor[1],dye,density+detail*(scatter-.5)*.21);
        own*=1.0+detail*(.17*sin(f*3.1+p.z*.67)+.09*sin(f*7.3+p.z*.4));
        shine.xy=vec2(.13,19.);
      }else if(vLocks.z>3.5){
        float curls=grain(p*.014)+.56*grain(p*.044);
        own*=.74+.27*curls;
        shine.xy=vec2(.17,16.);
      }else if(vLocks.z>1.5){
        float cut=smoothstep(0.03,0.48,vLocks.y);
        float shaved = 0.11+0.82*(1.0-cut);
        float fleck=grain(p*0.046)*detail;
        if(vLocks.z>2.5 && p.y<58.0 && p.y>-46.0 && p.z<77.0){
          float slit=p.z-33.0+0.41*p.y;
          float mark=max(stripe(slit,2.5,1.3),stripe(slit-11.0,1.5,1.2));
          shaved+=mark*smoothstep(-46.0,-18.0,p.y)*(1.0-smoothstep(23.0,58.0,p.y));
        }
        own=mix(own,uColor[1],clamp(shaved+fleck*0.26,0.0,0.94));
        shine.xy=vec2(0.18,17.0);
      }else if(vMade==5||vMade==7){
        float stubble=0.5+0.5*grain(p*0.051);
        own=mix(baked?uColor[2]*0.59:uColor[5],uColor[1],(vMade==7?0.45:0.018)+stubble*(vMade==7?0.31:0.08)*detail);
        own*=1.0+0.15*sin(f*4.9+p.z*0.36)*detail;
        shine.xy=vec2(0.14,19.0);
      }else{
        if(vLocks.z>0.5)fibre*=0.71+0.12*sin(203.0*vLocks.x+vLocks.y*2.0);
        own*=fibre;
        shine.xy=vec2(0.41+silk*0.7,32.0);
      }
    }else if(uCutting.y==0.0 && uFit.x==1.0 && (vMade==3||vMade==4||vMade==5) && !ceramic){
      float fold=grain(vCut*1.5);
      float thread=sin(vCut.x*540.0)*sin(vCut.z*650.0);
      own*=1.0+fold*0.12+thread*0.065;
      float seam=abs(abs(vCut.x)-0.097-0.022*sin(10.0*vCut.z));
      if(vCut.z>1.0&&vCut.z<1.43&&vCut.y>0.02&&seam<0.002)own*=1.0+0.29*step(0.0,sin(vCut.z*470.0));
    }
  }
  vec3 glow=vec3(0.0);
  if(uCutting.y>0.0)fabric(own,shine,glow);
  float wet = uCut * smoothstep(0.004, 0.2, torn);
  // What is inside them, where it can be seen into.
  bool raw = uCut > 0.5 && !gl_FrontFacing;
  if (raw) N = -N;
  for (int i = 0; i < ${WOUNDS}; i++) {
    if (uWound[i].w <= 0.0) continue;
    // It runs down from where it went in.
    vec3 d = vCut - uWound[i].xyz;
    d.z *= d.z < 0.0 ? 0.52 : 1.15;
    float r = length(d) / uWound[i].w + grain(vCut) * 0.34 + grain(vCut * 2.7) * 0.16;
    wet = max(wet, 1.0 - smoothstep(0.72, 1.0, r));
  }
  if (raw) {
    own = mix(vec3(0.62, 0.07, 0.08), vec3(0.27, 0.0, 0.02), 0.5 + 0.5 * grain(vCut * 1.9));
    wet = 0.0;
    shine = vec4(1.0, 24.0, 0.25, 0.0);
  }
  own = mix(own, mix(vec3(0.33, 0.012, 0.03), vec3(0.16, 0.0, 0.015), wet), wet * 0.93);
  shine = mix(shine, vec4(0.95, 46.0, 0.0, 0.0), wet);
  float face = max(0.0, dot(N, uTo)), lit = max(0.0, dot(N, uKey));
  float open = vOpen;
  float light = (0.40 + 0.17 * N.z + shine.z) * (0.36 + 0.64 * open)
    + 0.86 * lit * (0.2 + 0.8 * vShadow) * (0.55 + 0.45 * open);
  light *= 0.5 + 0.5 * min(1.0, face / 0.42);
  bool lamp = shine.w > 0.5 && wet < 0.5;
  bool soft = vMade == 1 || vMade == 14;
  vec3 cool = soft ? vec3(1.06, 0.97, 0.97) : vec3(0.88, 0.97, 1.18);
  vec3 room = mix(uLow, uHigh, smoothstep(0.1, 1.5, vPlace.z));
  vec3 shade = own * light * mix(cool, vec3(1.0), min(1.0, light));
  float bright = pow(max(0.0, dot(N, normalize(uKey + uTo))), shine.y) * shine.x;
  shade += vec3(0.9, 0.95, 1.0) * bright * (0.25 + 0.75 * vShadow) * open * 0.55;
  shade *= room;
  // The edge the city lights.
  float edge = pow(max(0.0,1.0 - face), 2.8);
  for (int i = 0; i < 2; i++)
    shade += uRim[i] * (own * 0.75 + 0.25) * edge * max(0.0, dot(N, uRimWay[i])) * (0.35 + 0.65 * open);
  // The long ceiling strip reflected in polished metal. Keep it wide
  // enough to read on a wrist, and let it travel as the joint turns.
  if (!raw && uFit.x==0.0 && vMade == ${MADE.metal}) {
    vec3 reflected = reflect(-uTo, N);
    float strip = 1.0 - smoothstep(0.04, 0.33, abs(reflected.z - 0.42));
    vec3 neon = mix(uRim[0], uRim[1], 0.5 + 0.5 * dot(reflected,uRimWay[1]));
    shade = mix(shade, shade * 0.74 + (vec3(0.39) + neon * 0.65) * strip * open, 1.0 - wet);
  }
  if(uFit.x>0.0 && !raw && !lamp && wet<0.5)
    shade=reflectCity(shade,own,N,clamp(face,0.0,1.0),open,room,shine);
  // A practical light skims the side facing the fixture. Lower limbs
  // take the local fill so that a crate can shade a pair of boots.
  float exposed=max(0.0,dot(N,uIncidentWay));
  float coat=0.36*shine.x*pow(max(0.0,dot(reflect(-uTo,N),uIncidentWay)),10.0);
  shade+=uIncident*(open*clamp(room,0.0,1.0))*(exposed*exposed*(own*0.21+0.24*edge)+coat);
  if (uFlash.a > 0.0) {
    vec3 flashColor=uFlash.rgb*uFlash.a*mix(0.16,1.0,smoothstep(uFlashCut-0.18,uFlashCut+0.18,vPlace.z));
    vec3 d = uFlashAt - vPlace;
    float r = max(0.001,length(d));
    // Hard edges catch the passing flash. A jacket takes a broader wash.
    if (!raw && wet < 0.5 && (ceramic || vMade == ${MADE.metal} || vMade == ${MADE.leather} || vMade == ${MADE.dark})) {
      float glint = max(0.0,dot(N,normalize(d/r + uTo)));
      float polish = vMade == ${MADE.metal} ? pow(glint,32.0) : (ceramic ? 0.82 : 0.42) * pow(glint,6.0);
      shade += flashColor * polish * open / (0.75 + r*r);
    }
    shade += flashColor * (own * 0.8 + 0.2) * (0.25 + 0.75 * max(0.0, dot(N, d / r)))
      / (0.35 + r * r * 1.4);
  }
  if (lamp) shade = own * (1.02 + 0.2 * face) + 0.1 * face;
  // Chromatic film over the chosen complexion. No retinting clothes or gloves.
  if(!raw && wet<0.5 && vMade==1){
    if(uChrome.y>0.5)shade+=mix(vec3(0.11,0.52,0.57),vec3(0.74,0.18,0.63),0.5+0.5*N.x)
      *pow(1.0-face,1.6)*0.68;
    if(uChrome.z>0.5 && uFit.x==1.0 && abs(vCut.x)>0.25){
      vec2 trace=vec2(abs(vCut.x)*40.0,vCut.z*57.0);
      float line=abs(fract(trace.x+floor(trace.y)*0.21)-0.5);
      shade+=vec3(0.08,0.87,0.88)*(1.0-smoothstep(0.025,0.085,line));
    }
  }
  if(uChrome.x>0.5 && uFit.x==2.0 && vMade==8)
    shade+=own*(0.45+0.34*sin(60.0*vCut.z+26.0*vCut.x));
  if(portraitPart && !raw && wet<0.5)shade=portrait(shade,own,N,cheek,min(face,1.0));
  if(!raw)shade+=glow*(1.0-wet);
  if(uFit.x>0.0 && !lamp)shade=shoulder(shade);
  if (uClose.x != 0.0) {
    // Crosslight on the edge of the jacket, the cheek and the hard
    // surfaces of the weapon. The strip travels with the lens.
    vec3 ahead = vec3(0.16, 0.86, 1.0);
    vec3 behind = vec3(1.0, 0.075, 0.19);
    vec3 R = reflect(-uTo, N);
    vec3 rim = vec3(0.0);
    for (int i=0; i<2; i++) {
      vec3 neon = (i==0)==(uClose.x>0.0) ? behind : ahead;
      float side = max(0.0,dot(N,uRimWay[i]));
      float stripe = max(0.0,dot(R,uRimWay[i]));
      rim += neon*(side*side*(0.28 + 1.6*edge) + pow(stripe,22.0)*(0.35+shine.x));
    }
    float band = 1.0-smoothstep(0.02,0.18,abs(R.z-0.6+uClose.y));
    float grain = fract(52.98*fract(dot(gl_FragCoord.xy,vec2(0.0671,0.00584))))-0.5;
    if(!lamp) {
      shade = shade*vec3(0.33,0.42,0.58)+own*lit*lit*vec3(0.42,0.48,0.48);
      shade += ahead*band*shine.x*0.58;
    }
    shade += rim*(0.3+0.7*open) + vec3(0.012,0.022,0.044) + grain*0.042;
  }
  if (uFlat.a > 0.0) {
    // Catch the silhouette and the folds in the exposure. Opaque
    // projected shadows took the early return above.
    float band = smoothstep(0.28,0.8,sin(106.0*vPlace.z+vPlace.x*8.0));
    vec3 print = uFlat.rgb*(0.31+edge*2.1+0.33*band)
      + vec3(0.52,0.8,0.92)*edge*edge;
    shade = mix(shade, print, uFlat.a);
  }
  float a = uFade;
  color = vec4(min(shade, vec3(1.0)) * a, a);
}`;
