import { armShape } from "./armShape";
import { contacts } from "./contacts";
import { BONES } from "@/features/play/people/bones";
import { machinery } from "./machinery";
import { augment } from "./augment";
import { enamel } from "./enamel";
import { textiles } from "./textiles";
import { features, lids } from "./expression";
import { eyes } from "./eyes";
import { fixtureLight, PANEL_COUNT, reflectedLight } from "./reflectedLight";
import { hairLight } from "./hair";
import { skin } from "./skin";
import { detail } from "./detail";
import { complexion } from "./complexion";
import { fit } from "./tailor";
import { WOUNDS } from "@/features/skirmish/figures/shaders";
import { bind } from "./hands";
import { surfaceRelief, handRelief } from "./surfaceRelief";
import { fingers } from "./digits";
import {
  COLLAR_FLEX,
  CUFF_FLEX,
  EAR_FLEX,
  LIP_FLEX,
  SHOULDER_FLEX,
  FINISH as F,
  STRIDE,
} from "./format";

// Back of the neck. The jaw and neck have independent UVs and the neck
// follows the shoulders. Meet on a single patch of skin behind the ears.
const nape = `
float nape(vec3 p){
  float band=p.z+.008*p.x*p.x;
  return (1.-smoothstep(-4.,24.,p.y))*smoothstep(1534.,1582.,band)*(1.-smoothstep(1651.,1693.,band));
}
`;

// A bare sitting has only fitted heads and no equipment to light. Keep
// the same materials and let the compiler discard the unreachable branches.
// The full program can share one canvas across both kinds of head.
export type Lighting = "standard" | "portrait" | "mixed";
const fitting = (light: Lighting) =>
  light === "mixed" ? "(reg[2].y<0.)" : String(light === "portrait");

// These are the optional finishes under #if EQUIPMENT below. Check the
// packed data as it arrives so a new accessory, even in a shared file,
// always gets the full shader before its first draw.
export function needsEquipment(vertices: Uint8Array) {
  for (let i = 22; i < vertices.length; i += STRIDE) {
    const id = vertices[i]!;
    if (
      (id >= F.ceramic && id <= F.hat) ||
      (id >= F.canvas && id <= F.signal) ||
      id === F.titanium ||
      id === F.utility ||
      (id >= F.suede && id <= F.turbine) ||
      (id >= F.laminate && id <= F.twill)
    )
      return true;
  }
  return false;
}

export const vertex = (light: Lighting, corrective = "") => `#version 300 es
#define FITTED ${fitting(light)}
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec4 normalFlex;
layout(location=2) in vec4 pixel;
layout(location=3) in vec4 info;
layout(location=4) in vec2 bones;
layout(location=5) in vec3 travel;
layout(location=6) in vec2 curl;
${fit}
${nape}
uniform mat4 view;
uniform mat4 skin[${BONES.length}];
uniform vec4 expression;
uniform vec4 inflection;
uniform vec4 hand[2];
uniform mat2x3 handPlane[2];
uniform vec4 contact;
uniform vec2 handle;
uniform bool fist;
uniform float pocket;
uniform bool hem;
uniform bool tuck;
uniform vec4 style;
uniform vec2 collar;
uniform vec2 earOffset;
uniform vec4 hairTips;
uniform bool rigid;
uniform vec4 dock;
out vec3 N;
out vec3 W;
out vec3 bound;
out vec3 detailCoord;
out vec4 map;
out vec2 finish;
flat out int surfaceId;
// Project the actual bend onto the unposed cloth. Only the compressed
// side gathers. An actor turning in place cannot drive the creases.
vec3 gather(vec3 p, float material){
  if(material==${F.fabric}.||material==${F.jacket}.){
    mat3 waist=mat3(skin[${BONES.indexOf("pelvis")}]);
    mat3 trunk=mat3(skin[${BONES.indexOf("chest")}]);
    vec3 lean=transpose(waist)*trunk[2];
    float turn=dot(waist[1],trunk[0]);
    vec2 span=p.xy*.006;
    float bend=dot(lean.xy,span);
    float stretch=turn*span.x*span.y;
    return vec3(clamp(1.8*bend+abs(stretch),0.,1.),p.z-1150.+p.x*turn*.42,0.);
  }
  if(material==${F.sleeve}. && abs(p.x)>116. && p.z<1390.){
    bool right=p.x>0.;
    mat3 upper=mat3(skin[right?${BONES.indexOf("armR")}:${BONES.indexOf("armL")}]);
    mat3 fore=mat3(skin[right?${BONES.indexOf("foreR")}:${BONES.indexOf("foreL")}]);
    vec3 side=vec3(right?1.:-1.,1.,1.);
    vec3 along=side*vec3(${bind.armR.y.join(",")});
    vec3 bend=transpose(upper)*fore*(side*vec3(${bind.foreR.y.join(",")}));
    vec3 elbow=p-side*vec3(${bind.foreR.o.join(",")})*1000.;
    float d=dot(elbow,along);
    float press=dot(elbow-d*along,bend);
    float tension=1.-dot(along,bend);
    float gather=clamp((.38+.85*tension)*smoothstep(-25.,48.,press),0.,1.);
    return vec3(gather,d+.21*side.x*elbow.x,1.);
  }
  return vec3(0.);
}
${armShape}
${contacts}
${lids}
${features}
void main() {
  vec3 p=position/16.;
  vec4 flex=vec4(normalFlex.w,travel/32.);
  vec3 joints=vec3(bones,info.w/255.);
  vec3 material=vec3(info.xy/255.,info.z);
  vec3 n=normalFlex.xyz/127.;
  vec4 uv=pixel/8.;
  lost=mix(missing[int(bones.x)],missing[int(bones.y)],joints.z);
  vec3 local=p;
  bool skirt=joints.x==${BONES.indexOf("thighL")}.&&joints.y==${BONES.indexOf("thighR")}.;
  detailCoord=gather(p,material.z);
  if(FITTED && material.z==${F.cornea}.){
    // Extend the visible arc up under the rising lid. Keep the projected
    // iris round as the aperture widens. Both canthi remain fixed.
    vec2 at=uv.zw/256.;
    float arc=pow(max(0.,sin(3.14159*at.x)),.79);
    float lift=startle()*arc*(1.-at.y);
    local.y+=.97*lift;
    local.z+=2.06*lift;
    uv.y-=6.6*lift;
  }else if(flex.x==${LIP_FLEX}.){
    local.yz+=flex.yz*max(0.,inflection.z);
    detailCoord=vec3(flex.w,curl.x/3.,-1.);
  }else if(flex.x==${CUFF_FLEX}.){
    if(tuck)local+=flex.yzw;
  }else if(flex.x==${EAR_FLEX}.){
    float t=smoothstep(1631.,1659.,p.z);
    local.x+=sign(p.x)*mix(earOffset.y,earOffset.x,t);
    // Correct the normal as the lobe follows a narrower jaw.
    float dz=clamp((p.z-1631.)/28.,0.,1.);
    n=normalize(n-vec3(0.,0.,sign(p.x)*n.x*(earOffset.x-earOffset.y)*6.*dz*(1.-dz)/28.));
  }else if(flex.x==${COLLAR_FLEX}.){
    // The measured heads share a point under the jaw. Project it into
    // chest space, letting the high side of a turned collar yield too.
    float jaw=chinHeight();
    vec3 point=(skin[${BONES.indexOf("head")}]*vec4(0.,.074,jaw,1.)).xyz;
    mat4 torso=skin[${BONES.indexOf("chest")}];
    vec3 chin=1000.*(transpose(mat3(torso))*(point-torso[3].xyz));
    vec2 pivot=vec2(0.,-19.);
    float toward=dot(normalize(p.xy-pivot),normalize(chin.xy-pivot));
    float height=flex.y-flex.z;
    float along=clamp((p.z-1500.-flex.z)/height,0.,1.);
    // Compress the softer cloth below the buckle first. In a deep
    // nod the rim slips behind the jaw rather than flattening the tab.
    float reach=1551.+.32*(flex.y-47.)-chin.z;
    float contact=min(.52*height,.5*(reach+sqrt(reach*reach+7.)));
    float deep=smoothstep(.17,.51,contact/height);
    float press=mix(smoothstep(0.,.64,along),along,deep*.76);
    float front=smoothstep(-.097,.948,toward);
    local.z-=contact*front*press;
    local.xy-=normalize(p.xy-pivot)*front*deep*along*7.;
  }else if(flex.x>=0.0){
    int j=int(flex.x+0.5);
    if(j==10){
      if(style.w<0.){local.x=-local.x; n.x=-n.x;}
      float reach=length(flex.yzw);
      float sway=1.-exp(-reach/37.);
      local+=flex.yzw*style.x;
      // A turn moves a lock in front of the ear the other way from a
      // plait tied behind the head. Blend the lagging ends by distance
      // down the guide. Cuffs on a braid share the same weight.
      float end=smoothstep(0.,82.,reach);
      vec3 pull=mix(drape.xyz,hairTips.xyz,.16+.63*end);
      vec2 lever=clamp(local.xy/143.,-1.,1.);
      vec3 swing=vec3(pull.x,-pull.y,pull.z);
      swing.xy+=hairTips.w*vec2(-lever.y-1.,lever.x);
      swing.z+=dot(swing.xy,swing.xy)*4.6;
      // Let a lock skim across the face without swinging into it.
      float cheek=smoothstep(15.,67.,local.y)*smoothstep(1502.,1633.,local.z);
      swing.xy-=cheek*min(0.,dot(swing.xy,lever))*lever*1.24;
      local+=sway*1000.*swing;
      // Locks flowing over a turned-up collar follow its outer curve.
      // Let only free ends lift. Sweeping a tied root outwards with the
      // rest of the hair leaves a visible wedge above a tall collar.
      if (collar.x>.5 && local.z<1699. && local.y<65.){
        vec2 arm=local.xy+vec2(0.,16.);
        float span=max(1.,length(arm));
        bool high=collar.x>1.5;
        float drapeOut=high?(1.-smoothstep(1590.,1699.,local.z))*(1.-smoothstep(29.,65.,local.y)):
          (1.-smoothstep(1559.,1684.,local.z))*(1.-smoothstep(-51.,49.,local.y));
        float outwards=high?143.-span*.95:149.-span*.936;
        float freeEnd=max(smoothstep(.022,.22,sway),1.-smoothstep(1560.,1624.,local.z));
        local.xy+=arm/span*min(68.,max(0.,outwards))*drapeOut*freeEnd;
      }
    }else if(j==9)local+=flex.yzw*max(0.,pocket*sign(p.x));
    else if(j==8){
      float down=closure();
      local+=flex.yzw*down;
      if(FITTED){
        float up=startle()*smoothstep(.0,7.,-flex.w);
        local.y+=3.9*down*(1.-down)*smoothstep(2.7,9.4,-flex.w)+1.28*up;
        local.z+=1.92*up;
        if(material.z==${F.lid}.){
          n.z-=.43*down;
          n=normalize(n);
        }
      }
    }
    else if(j==11){
      if(fist)local+=flex.yzw;
      else{
        bool right=int(bones.x+.5)==${BONES.indexOf("handR")};
        // The base joint stays on the palm. Swing around the back of
        // a handle before straightening the thumb along its other side.
        local+=flex.yzw*.82*handle[right?0:1];
        float t=curl.x/120.;
        float close=smoothstep(.06,.72,t);
        float around=close*(1.-smoothstep(.47,.968,t));
        mat2x3 plane=handPlane[right?0:1];
        vec3 edge=cross(plane[0],plane[1])*(right?1.:-1.);
        // Keep the thumb outside the slanted opening as the other
        // fingers go in. The root still shares the palm seam.
        float hook=max(0.,right?pocket:-pocket);
        local+=(plane*vec2(12.,-16.)+edge*18.)*hook*close;
        if(right){
          local+=contact.x*(plane*vec2(-31.*close,-6.*close-4.*around)-edge*(18.*around+7.*close));
        }else{
          local+=contact.y*(plane*vec2(31.*close,10.*close)+edge*24.*close);
          float across=smoothstep(.427,.99,t);
          local+=contact.z*(plane*vec2(-25.*across,-contact.w*across)+edge*(-2.+.13*contact.w)*across);
        }
      }
    }
    else {
${fingers}
    }
  }
  bool scruff=material.z==${F.scruff}.;
  if((scruff||material.z==${F.head}.)&&p.y>33.){
    expressionShape(p,uv.xy,scruff,local,n);
    if(flex.x==${LIP_FLEX}.)detailCoord.y+=local.z-p.z;
  }
  if(!FITTED && reg[2].y>0. && material.z==${F.head}.){
    // The signature skull changes profiles just below the frames. Let
    // the light roll across that seam without moving the temple implant.
    float side=smoothstep(42.,63.,abs(p.x))*arch(p.z,1628.,30.);
    vec3 cheek=normalize(vec3(p.x,p.y*.67,-8.));
    n=normalize(mix(n,cheek,.69*side));
  }
  if((material.z==${F.head}.||material.z==${F.neck}.)&&reg[2].y<.5){
    vec3 back=normalize(vec3(p.x,p.y+16.,-16.));
    n=mix(n,back,nape(p));
  }
  if(!rigid){
    if(detailCoord.z>0.){
      // Compress the inside of the elbow. The two ridges disappear
      // before the cuff or the fixed shoulder seam can move.
      float d=detailCoord.y;
      float fold=5.6*arch(d,-24.,13.)-4.3*arch(d,-6.,8.)+4.72*arch(d,17.,14.);
      local+=n*(detailCoord.x*fold);
    }
    if(dock.w>.5)local+=dock.xyz;
    else if(flex.x==${SHOULDER_FLEX}.){
      // Keep the shared armhole on the fitted chest. By the insertion
      // the shoulder has the full thickness and roll of the upper arm.
      vec3 chest=fitTo(local,joints.x,n);
      local=mix(chest,fitTo(local,joints.y,n),joints.z);
    }else if(skirt){
      local=fitTo(local,${BONES.indexOf("pelvis")}.,n);
      local.xy*=1.-vec2(.062,.108)*(1.-smoothstep(702.,937.,p.z));
    }else if(joints.x==${BONES.indexOf("pelvis")}. &&
      (joints.y==${BONES.indexOf("thighR")}.||joints.y==${BONES.indexOf("thighL")}.)){
      local=trouserFit(local,joints.y,n);
    }else if(material.z==${F.neck}.){
      // Let the base of the throat follow build independently of chin
      // width. Keep a narrow clearance beneath the stand collar.
      float weight=smoothstep(1490.,1531.,p.z)*(1.-smoothstep(1570.,1624.,p.z));
      local.x*=1.+weight*(.49*reg[2].w-.102*reg[2].z);
      local.y+=(local.y+16.)*weight*(.34*reg[2].w-.068*reg[2].z);
    }else local=fitTo(local,joints.x,n);
  }
  if(hem && p.z<1190. && p.x*pocket>0.){
    // Gather the hem and its hardware over the working hand. The
    // opposite hem and the zipper down the middle stay in place.
    float side=sign(p.x);
    float near=smoothstep(46.,149.,abs(p.x))*smoothstep(-83.,58.,p.y);
    float low=1.-smoothstep(987.,1165.,p.z);
    float pull=near*low*abs(pocket);
    local+=vec3(-side*29.,-21.,.46*max(0.,1054.-p.z))*pull;
  }
  bool cap=flex.x==${SHOULDER_FLEX}.;
  bool limb=joints.x==${BONES.indexOf("armR")}.||joints.x==${BONES.indexOf("armL")}.
          ||joints.x==${BONES.indexOf("foreR")}.||joints.x==${BONES.indexOf("foreL")}.;
  if(!rigid && material.z==${F.skin}. && (limb||(cap && joints.z>0.)))
    armBend(p,local,n,joints,material.y);
  mat4 bone=skin[int(joints.x+0.5)]*(1.-joints.z)+skin[int(joints.y+0.5)]*joints.z;
  if(skirt){
    // Anchor the waistband to the hips. Let the front of the hem
    // follow the leading knee and the back trail the other leg.
    mat4 pelvis=skin[${BONES.indexOf("pelvis")}];
    mat4 reach=skin[${BONES.indexOf("thighR")}]-skin[${BONES.indexOf("thighL")}];
    float spread=dot((reach*vec4(0.,0.,.66,1.)).xyz,pelvis[1].xyz);
    float lead=smoothstep(-.14,.14,spread);
    float toward=mix(1.-lead,lead,smoothstep(-88.,88.,p.y));
    bone+=reach*((toward-joints.z)*.41*(1.-smoothstep(30.,226.,abs(p.x))));
    float belt=smoothstep(730.,976.,p.z);
    bone=bone*(1.-belt)+pelvis*belt;
  }
  vec4 world=bone*vec4(local*.001,1.);
  N=mat3(bone)*n;
  if(limb && joints.z>0. && joints.z<1. &&
    (joints.y==${BONES.indexOf("handR")}.||joints.y==${BONES.indexOf("handL")}.)){
    cuff(joints,local,n,world.xyz,N);
  }
  if(cap && joints.z>0. && joints.z<1.)shoulder(p.x,joints,flex.yzw,world.xyz,material);
  ${corrective}
  if(collar.y>.5 && material.z==${F.neck}.){
    // The lining cuts off light from below while the head can still
    // turn inside it. Measure the recess in the garment's frame.
    mat4 torso=skin[${BONES.indexOf("chest")}];
    vec3 q=1000.*(transpose(mat3(torso))*(world.xyz-torso[3].xyz));
    float front=normalize(q.xy+vec2(0.,12.)).y;
    float height=q.z+front*(23.+6.*front);
    material.y*=.068+.932*smoothstep(1538.,1594.,height);
  }
  if(!rigid && !flatPass)
    material.y*=contactLight(world.xyz,local,int(bones.x),int(material.z));
  gl_Position=view*world;
  W=world.xyz;
  bound=p;
  // Hair and exposed arms never share a vertex. Reuse the tangent
  // varying for a continuous wrist frame from elbow to fingertip.
  if(material.z==${F.skin}.||material.z==${F.glove}.){
    bool right=p.x>0.;
    mat2x3 plane=handPlane[right?0:1];
    vec3 q=p-vec3(right?1.:-1.,1.,1.)*vec3(${bind.handR.o.join(",")})*1000.;
    float tip=flex.x==11.?-curl.x/120.:(flex.x>=0.&&flex.x<8.?joints.z:0.);
    detailCoord=vec3(dot(plane[1],q),dot(cross(plane[0],plane[1]),q)*(right?1.:-1.),tip);
  }else if(FITTED && material.z==${F.head}. && uv.y<435.){
    detailCoord=vec3(curl.x,curl.y/126.,0.);
  }else if(material.z==${F.strand}. && dot(curl,curl)>0.){
    vec2 q=curl/127.;
    vec3 t=vec3(q,1.-abs(q.x)-abs(q.y));
    t.xy-=clamp(-t.z,0.,1.)*mix(vec2(-1.),vec2(1.),step(vec2(0.),q));
    if(flex.x==10. && style.w<0.)t.x=-t.x;
    detailCoord=mat3(bone)*normalize(t);
  }
  map=uv;
  finish=material.xy;
  // The fixed lower rim uses negative W. Read the sign at the vertex.
  // Interpolated W can cross zero in a helper pixel just off the rim,
  // leaving the adjacent pixel without a valid texture derivative.
  int part=int(material.z+.5);
  surfaceId=FITTED && part==${F.lid} && uv.w<0.?-part:part;
}`;

export const fragment = (
  light: Lighting,
  finish = "",
  combat = light !== "portrait",
) => `#version 300 es
#define FITTED ${fitting(light)}
#define EQUIPMENT ${light === "portrait" ? 0 : 1}
#define COMBAT ${combat ? 1 : 0}
precision highp float;
in vec3 N;
in vec3 W;
in vec3 bound;
in vec3 detailCoord;
in vec4 map;
in vec2 finish;
flat in int surfaceId;
uniform sampler2D portrait;
uniform sampler2D outfit;
uniform sampler2D crown;
uniform sampler2D hide;
uniform sampler2D sleeves;
uniform sampler2D trouserMap;
uniform sampler2D hardware;
uniform sampler2D utilityMap;
uniform sampler2D fibres;
uniform sampler2D whiskersMap;
uniform vec4 style;
uniform vec3 key, to, right, up, low, high, warm, cool;
uniform float alpha;
in float lost;
uniform bool flatPass, rigid;
uniform vec4 flatColor;
uniform vec4 wound[${WOUNDS}];
uniform int woundCount;
uniform vec2 insert;
uniform vec4 reg[3];
uniform float browTone;
uniform vec3 paint[13];
uniform vec4 marks[4];
uniform vec4 expression;
uniform vec4 inflection;
uniform vec4 flash;
uniform vec3 source;
uniform vec3 panels[${PANEL_COUNT}];
#if EQUIPMENT
uniform vec3 fixture, bounce;
#else
const vec3 fixture=vec3(0.), bounce=vec3(0.,0.,1.);
#endif
uniform float cut;
out vec4 color;
float sat(float f){return clamp(f,0.,1.);}
float light(float n,float power){return pow(sat(n),power);}
float band(float x,float centre,float w){return 1.-smoothstep(0.,w,abs(x-centre));}
vec3 swatch(sampler2D art, vec2 size, vec4 uv, float by){
  vec3 a=texture(art,uv.xy/size,-.32).rgb;
  vec3 b=texture(art,uv.zw/size,-.32).rgb;
  return mix(a,b,by);
}

float gauss(float x,float width){
 float q=x/width; return exp(-q*q);
}
${surfaceRelief}
${handRelief}
${nape}
${complexion}
${lids}
${eyes}
${detail}
${skin}
${hairLight}
${textiles}
float dermis(vec2 plane) {
  vec2 tile=plane*vec2(.013,.0063);
  vec2 uv=abs(fract(tile)*2.-1.);
  vec2 size=vec2(63.,139.)/vec2(1536.,1024.);
  vec3 tone=textureGrad(sleeves,vec2(556./1536.,176./1024.)+uv*size,
    2.*size*dFdx(tile),2.*size*dFdy(tile)).rgb;
  return dot(tone,vec3(.24,.64,.12))-.54;
}
// Stay in the unposed arm coordinates for pores and small changes in
// colour. Even a flexing wrist keeps the texture it had at rest.
vec3 limbSkin(vec3 plate,vec4 uv,float inner,inout float gloss,inout vec3 normal){
  vec3 plane=bound*vec3(.983,1.113,.882);
  vec3 area=cross(dFdx(plane),dFdy(plane));
  vec3 weights=area*area/max(dot(area,area),1.e-9);
  vec3 poreID=floor(plane*1.58);
  float pore=hash2(poreID.xy+poreID.z*vec2(.626,.954))-.5;
  float scale=length(fwidth(plane));
  float fine=1.-smoothstep(1.,3.51,scale);
  vec3 cell=floor(plane*.89);
  float stipple=hash2(cell.yz+cell.x*vec2(.896,.307))-.5;
  float grain=stipple*(1.-smoothstep(1.4,5.6,scale));
  float pigment=dot(vec3(dermis(plane.yz),dermis(plane.zx),dermis(plane.xy)),weights);
  // The two arm cuts use different rows of the atlas. Keep colour and
  // relief continuous across the cuff by measuring from the wrist bone.
  float hand=smoothstep(-45.,18.,detailCoord.x);
  float fingers=smoothstep(.08,.44,abs(detailCoord.z));
  float hair=smoothstep(-284.,-172.,detailCoord.x)*(reg[2].z>.5?.24:.39);
  // Both sides of the wrist share the same pigment. Borrow only the
  // contrast of hairs and tendons from the atlas, with a lower midpoint
  // for the slender digits where the original plate had deep shadows.
  float grainLight=dot(plate,vec3(.24,.64,.12))-.493+.053*fingers;
  float relief=clamp(grainLight,-.148,.13)*mix(hair,.87-.39*fingers,hand);
  vec3 flesh=mix(paint[1],vec3(.61,.371,.276),.211);
  vec3 skin=flesh*vec3(.94,.872,.842)*(.966+pigment*1.49+pore*.127*fine+.055*grain+relief);
  skin*=1.+hand*vec3(.006,.023,.009);
  float cap=1.-smoothstep(85.,240.,uv.y);
  normal=raised(normal,((.91*pigment+.037*grain)*(1.-.56*hand)+.46*relief)*fine);
  gloss=(.049+.061*fine*max(0.,.28+pore)+.043*grain)*(.96+.41*cap-.31*hand);
  creases(detailCoord,inner,scale,pore,skin,normal,gloss);
  return skin/(1.+max(0.,max(skin.r,skin.g)-.809)*.79);
}
float noise3d(vec3 p) {
  return sin(p.x*61.+sin(p.y*47.)*1.7)*sin(p.y*53.+p.z*23.)*sin(p.z*71.-p.x*31.);
}
${enamel}
${augment}
${machinery}
void main(){
  // Outside combat, omitting discard allows early depth rejection
  // within dense haircuts. Room silhouettes still use the flat pass.
#if COMBAT
  vec3 rest=bound*.001;
  if(lost>0.003 && lost+noise3d(rest*1.4)*.13>.5)discard;
#endif
  if(flatPass||flatColor.a==1.){color=vec4(flatColor.rgb*alpha,alpha);return;}
  vec3 normal=normalize(N);
  float facing=sat(dot(normal,to));
  float fres=light(1.-facing,2.7);
  vec4 uv=map;
  float by=finish.x, ao=finish.y;
  vec3 base=vec3(.085,.073,.076);
  float glossy=.04, hard=24., glint=0., cuticle=0.;
  int part=abs(surfaceId);
  bool scalp=part==${F.head};
  bool neck=part==${F.neck};
  bool face=part==${F.face}||scalp||neck;
  bool hair=part==${F.hair};
  bool metal=part==${F.alloy} || part==${F.bright};
  float cornea=0.,scar=0.;
  bool vex=${light === "portrait" ? "false" : "reg[2].y>0."};
#if EQUIPMENT
  if(part>=${F.chassis} && part<=${F.turbine}){
    base=industrial(part,uv,fres,glossy,hard,glint);
  }else
#endif
  if(FITTED && part==${F.cornea}){
    base=globeColor(uv,normal,glint);
    hard=108.;
    glossy=.028;
  }else if(FITTED && surfaceId==-${F.lid}){
    base=lowerRim(uv,glossy,glint);
    hard=96.;
  }else if(part==${F.lid}){
    // v is distance from the crease to the moving rim, encoded in
    // the forehead sample on both heads. Keep the fold in this space
    // as the cornea disappears and the lid rolls forward.
    float v=sat((uv.w-260.)/35.);
    float u=sat((abs(uv.x-447.5)-45.)/111.);
    float sweep=sin(3.14159*u);
    float makeup=step(.5,marks[1].x);
    float pore=hash2(floor(uv.xy*1.34));
    float fold=.17+.061*sweep+.024*sin(16.*u)+.026*(pore-.5);
    vec2 resting=uv.xy;
    if(!vex)uv=vec4(frontUV(uv.xy),frontUV(uv.zw));
    vec3 skin=texture(portrait,uv.zw/vec2(1774.,887.),-.2).rgb;
    vec3 tissue=skin*vec3(.849,.702,.664);
    float warmth=sweep*(.19*gauss(v-.53,.296)+.11*(pore-.5));
    tissue*=.69+warmth-.28*gauss(v-fold,.053)+.095*gauss(v-fold-.086,.061);
    tissue=mix(tissue,tissue*vec3(.55,.51,.56),makeup*.62*(1.-smoothstep(.1,.48,v)));
    base=mix(texture(portrait,uv.xy/vec2(1774.,887.)).rgb,tissue,by);
    if(!vex)base=dyedSkin(base,0.);
    float width=.067+.062*makeup+.023*u;
    float powder=mix(.16,.41,makeup)*smoothstep(.08,.9,u)*smoothstep(.28,.86,v);
    float seam=smoothstep(1.-width-.031,1.-width*.36,v+.017*(pore-.5));
    base=mix(base,vec3(.047,.032,.043),powder+.91*(1.-powder)*seam);
    if(FITTED){
      // Root the fold in the open-lid photograph. Colour and gloss travel
      // down with the lid while the eye retains its full contrast behind it.
      vec3 quiet=texture(portrait,frontUV(resting)/vec2(1774.,887.),-.21).rgb;
      float turn=smoothstep(.06,.84,closure())*smoothstep(.33,.69,v);
      vec3 lid=mix(quiet,skin*vec3(.64,.477,.465),.87*turn);
      lid*=1.-(.29-.025*turn)*gauss(v-.53,.068);
      lid+=vec3(.041,.027,.019)*gauss(v-.72,.117)*(1.-turn);
      lid+=vec3(.047,.033,.026)*gauss(v-.72,.19)*turn;
      lid*=.72+.28*smoothstep(.29,.59,v);
      base=mix(dyedSkin(lid,0.),vec3(.043,.024,.037),(.71+.26*makeup)*seam);
    }
    glossy=.015+.032*sweep*gauss(v-.461,.28);
    hard=37.;
  }else if(part==${F.strand}||part==${F.roots}||part==${F.nap}||part==${F.scruff}){
    vec3 silk=texture(fibres,uv.xy/1254.,-.42).rgb;
    float v=dot(silk,vec3(.45,.39,.16));
    float tip=smoothstep(.58,.955,uv.z/256.);
    float streak=clamp(uv.w/256.,0.,1.);
    float accent=max(tip*mix(.54,1.,max(0.,style.w)),streak)*style.y;
    vec3 tint=mix(paint[3],paint[4],accent);
    // Pigment lives below the cuticle. Darker roots and gaps collect
    // between overlapping locks. Light follows the strand as it turns.
    float fibre=pow(max(.0001,v),.85);
    float rootLight=smoothstep(.02,.49,uv.z/256.);
    float value=max(max(tint.r,tint.g),tint.b);
    float hue=value-min(min(tint.r,tint.g),tint.b);
    vec3 root=mix(vec3(.062,.04,.037),tint,mix(.64,.31,smoothstep(.23,.7,value)));
    vec3 dye=mix(root,tint,.34+.66*rootLight);
    vec2 sweep=vec2(uv.x*.00176,uv.y*.00058);
    vec2 grain=(1.-abs(fract(sweep)*2.-1.))*.447+.017;
    float strands=.5*(texture(fibres,grain,-.23).r+silk.r);
    float lightHair=smoothstep(.35,.75,value)*(1.-smoothstep(.09,.44,hue));
    float body=mix(.086+fibre*1.42+.58*strands,.16+fibre*1.19+.47*strands,lightHair);
    base=dye*body*(.72+.26*rootLight)+vec3(.27,.215,.196)*max(0.,fibre-.19);
    // Smoothly interpolated direction avoids bands across each bend.
    vec3 geometric=dFdy(W)*dFdx(uv.x)-dFdx(W)*dFdy(uv.x);
    vec3 axis=dot(detailCoord,detailCoord)>.09?detailCoord:geometric;
    axis*=inversesqrt(max(1.e-15,dot(axis,axis)));
    float along=dot(normalize(key+to),axis);
    float sheen=exp(-14.*along*along)*sat(dot(normal,key)+.31);
    float glimmer=pow(max(.001,strands),1.49);
    base+=mix(vec3(.173,.171,.169),dye*.47,.4)*glimmer*(.19+sheen*(2.7-lightHair*1.46))*(1.-.25*hue);
    if(part==${F.strand}){
      float slant=dot(axis,panels[5])+.08;
      cuticle=exp(-24.*slant*slant)*(.21+.79*smoothstep(.08,.58,uv.z/256.));
      vec3 cap=vec3(bound.xy-vec2(0.,-6.),max(0.,bound.z-1680.))/vec3(73.,99.,107.);
      float reach=length(cap)-1.;
      float contact=(1.-smoothstep(.01,.25,reach))*smoothstep(1608.,1710.,bound.z);
      vec3 lit=strandLight(uv,tint,normal,along,by,strands,lightHair,contact,accent);
      float chalk=smoothstep(.35,.8,min(min(paint[3].r,paint[3].g),paint[3].b));
      float weave=chalk*(.38+.62*rootLight);
      base*=1.-.59*contact*(1.-.52*weave);
      base+=tint*weave*(.24+.28*fibre+.12*sheen);
      base*=1.-.26*by;
      base=mix(base,lit,marks[3].w==9.?1.:.64);
      // A soft reflection rolls down a long side part. The tied cuts
      // pick up a narrow, cooler light as the bank twists into the tie.
      if(marks[3].w==5.){
        float parting=smoothstep(1730.,1794.,bound.z)*gauss(bound.x+19.,31.);
        float lift=smoothstep(.08,.67,uv.z/256.);
        float bank=1.-.21*by-.15*parting;
        base*=mix(.71,.95,lift)*bank;
        base=mix(base,base*mix(vec3(.74,.59,.48),vec3(.98,.98,1.04),lift),lightHair);
        base+=mix(vec3(.136,.146,.164),tint*.21,.37)*sheen*(.23+1.07*strands)*bank;
      }else if(FITTED && marks[3].w==7. && style.w<.5){
        float sail=exp(-24.*(along-.13)*(along-.13))*sat(dot(normal,key)+.42);
        base+=vec3(.072,.097,.131)*(.16+1.27*sail)*(.72+.72*strands);
      }
    }
    if(part==${F.roots}){
      // The scalp follows the head below a layer of fibres. It gets
      // neither dyed tips nor the glossy flash of the longer locks.
      float taper=smoothstep(.64,.98,uv.z/256.);
      float seed=hash2(floor(bound.xz*vec2(1.61,1.78)+bound.y*2.));
      float close=marks[3].w==1.||marks[3].w==3.||marks[3].w==4.?1.:0.;
      vec3 basal=mix(paint[3],vec3(.048,.032,.035),.56+.12*close);
      float fade=marks[3].w==1.?1.:0.;
      vec3 skin=mix(basal,paint[1],mix(.24,.58,close)*(.58+.61*seed));
      base=mix(mix(base,basal*(.65+fibre),.68),skin,mix(.8,.34,fade)*taper);
      if(marks[3].w==9.)base=mix(vec3(.024,.02,.028),base,.24+.29*lightHair);
      if(marks[3].w==5.)base=mix(base*.55,paint[1]*.52,(.4+.16*seed)*taper);
    }
    if(part==${F.nap}){
       // Clip to a soft hairline instead of washing out the crown.
       // In a close crop, the uncut centre of the skull stays dark
       // and only the last few millimetres taper back to the skin.
       float tip=uv.z/256.;
       float edge=smoothstep(.48,.965,tip);
       float bristle=hash2(floor(vec2(uv.x+.73*bound.z,uv.y)*1.79));
       float grain=(bristle-.5)*.12*(.43+edge);
       if(marks[3].w==6.){
         vec3 p=bound-vec3(0.,-2.,1666.);
         base=scalpHair(paint[1]*.76,p)*(1.+.54*(fibre-.23))+.48*grain;
         ao=mix(ao,.98,edge);
       }else{
         vec3 shade=mix(vec3(.034,.026,.031),tint,.87);
         base=mix(shade*(.55+fibre),base,.14);
         base=mix(base,paint[1]*(.57+.36*v),.046+(marks[3].w==7.?.24:.5)*edge)+grain;
       }
    }
    if(part==${F.scruff}){
        vec3 under=bound-vec3(0.,-2.,1666.);
        vec3 sampleBeard=beardSample(under);
        float nap=hash2(floor(uv.xy+bound.yz*1.71));
        vec3 tint=whiskerDye(sampleBeard,under,.08*(nap-.48)+.13*(fibre-.16));
        base=tint*(by>.5?.97:.81);
    }
    if(style.z>0.&&part!=${F.scruff})base+=paint[9]*.55*pow(sat(v*1.7),3.);
    glossy=part==${F.scruff}?.018:.021;hard=28.;hair=true;
  }else if(face || hair){
    vec2 eye=vec2(uv.x<448.?350.:545.,402.);
    vec2 offset=uv.xy-eye;
    cornea=(1.-smoothstep(.77,1.,length(offset/vec2(43.,13.))))*(1.-by)*(1.-expression.x*.94);
    if(FITTED)cornea=0.;
    uv.x-=expression.y*7.*cornea;
    if(!vex){
      base=exposed(uv,by,scalp,neck,part==${F.face});
      float blend=(scalp||neck)?nape(bound):0.;
      base=dyedSkin(base,cornea);
      if(neck){
        // Keep the nape in the wearer's skin tone below the hairline.
        // Let the chin shade the front without a hard rim under the jaw.
        float throat=1.-smoothstep(1591.,1636.,bound.z);
        float below=gauss(bound.z-1554.,36.);
        float tendon=gauss(abs(bound.x)+.394*bound.y-52.,8.);
        float pore=hash2(floor(bound.xz*1.63+bound.y*vec2(.67,1.21)))-.5;
        vec3 tone=paint[1]*vec3(.876,.789,.757)*(1.+.102*tendon+.085*pore);
        base=mix(base,tone,throat*.49);
        float beneath=smoothstep(-46.,19.,bound.y)*smoothstep(1514.,1568.,bound.z);
        ao*=1.-.32*beneath-.125*below;
      }
      // Keep the texture derivatives live on both sides of the fade.
      if(scalp||neck){
        // Both surfaces turn through the same colour below the ear.
        // The profile carries pigment, the grain stays at skin scale.
        vec2 patchUV=vec2(reg[1].w-110.+bound.x*1.42,170.-(bound.z-1623.)*1.44);
        vec3 pigment=texture(portrait,patchUV/vec2(1774.,887.),.57).rgb;
        float spine=gauss(bound.x,8.6);
        float fold=gauss(bound.z+.013*bound.x*bound.x-1622.,7.3);
        vec3 cell=floor(bound*1.44);
        float nap=hash2(cell.xy+cell.z*vec2(.726,.837))-.5;
        vec3 napeSkin=mix(paint[1]*vec3(.914,.836,.805),dyedSkin(pigment,0.),.25);
        base=mix(base,napeSkin*(.916-.074*spine-.064*fold+.072*nap),blend);
        ao=mix(ao,.877,blend);
        if(neck)base=mix(base,scalpHair(base,bound-vec3(0.,-2.,1666.)),blend);
      }
      if(part==${F.face}){
        // Blood under the thin rim and the lobe shows through.
        float warmth=gauss(bound.z-1661.,16.)+gauss(bound.z-1628.,9.);
        float root=1.-smoothstep(68.,78.,abs(bound.x));
        float scale=length(fwidth(bound));
        vec3 cell=floor(bound*2.1);
        float grain=(hash2(cell.yz+cell.x*vec2(.917,.624))-.5)*(1.-smoothstep(.66,2.1,scale));
        base=mix(base,paint[1]*vec3(.74,.629,.594),.28+.31*root);
        base*=vec3(1.-.029*warmth,1.-.11*warmth,1.-.095*warmth)*(1.+.116*grain);
        normal=raised(normal,.032*grain);
      }
      if(scalp) {
         base=characterSkin(base,uv,eye,cornea,glint,scar);
         // The ear casts a short contact shadow on the temple.
         float pinna=gauss(bound.y+14.+.19*(bound.z-1651.),14.3)*gauss(bound.z-1651.,29.);
         ao*=1.-.361*pinna*smoothstep(45.,62.,abs(bound.x));
         vec3 whisker=bound-vec3(0.,-2.,1666.);
         if(FITTED)whisker.z=(400.-uv.y)*.321;
         base=beard(base,whisker);
         float fold=gauss(bound.y+15.,17.)*gauss(bound.z-1644.,29.);
         base*=1.-.29*fold*smoothstep(44.,64.,abs(bound.x));
      }
    }else base=swatch(portrait,vec2(1774,887),uv,by);
    if(vex&&(scalp||neck)){
      vec3 raw=vec3(bound.x,-bound.y-2.,1666.-bound.z)/.321+vec3(0.,1360.,400.);

      vec2 rear=vec2(456.+raw.x*.92,clamp(raw.z+6.-max(raw.z-612.,0.)*.62,34.,752.));
      vec3 back=texture(crown,rear/vec2(1774.,887.),-.4).rgb;
      float behind=smoothstep(1432.,1554.,raw.y);
      if(neck)behind=smoothstep(1389.,1516.,raw.y);
      base=mix(base,back,behind);
      vec2 top=vec2(1323.+raw.x*1.13,393.+(1379.-raw.y)*1.086);
      vec3 hairUp=texture(crown,top/vec2(1774.,887.),-.39).rgb;
      base=mix(base,hairUp,(1.-smoothstep(49.,126.,raw.z)));
    }
    if(face){
      vec2 dir=uv.xy-eye;
      float wet=1.-smoothstep(10.,19.,length(dir));
      float point=length(dir-vec2(-5.+dot(key,right)*4.,-4.));
      glint+=cornea*wet*band(point,0.,vex?2.6:3.52)*(vex?.55:.68);
      glossy=.039+cornea*.16;hard=28.+cornea*67.;
      base*=vec3(1.036,1.006,.993);
      if(scalp){
        if(FITTED)skinFinish(uv,by,scar,base,normal,glossy,hard);
        mouthFinish(abs(uv.x-447.5),base,glossy);
      }
      if(marks[2].w>.5){
         float shimmer=pow(1.-facing,1.71);
         base+=paint[9]*.26*shimmer*(1.-cornea);
         glossy+=.072;
      }
    }else{
      vec3 strand=dFdy(W)*dFdx(uv.x)-dFdx(W)*dFdy(uv.x);
      strand*=inversesqrt(max(1.e-15,dot(strand,strand)));
      float slant=dot(strand,panels[5])+.08;
      cuticle=.62*exp(-24.*slant*slant);
      base=mix(base,vec3(.079,.058,.051),.28);glossy=.016;hard=24.;
    }
#if EQUIPMENT
  }else if(part==${F.utility}){
    base=swatch(utilityMap,vec2(1254),uv,by);
    float shade=smoothstep(.07,.44,base.r-base.b);
    float glass=smoothstep(.13,.69,base.b-base.r);
    base=mix(base,mix(paint[8],base,.48)*min(1.15,base.r*1.38),shade);
    glossy=.083+.33*glass;hard=39.+63.*glass;
  }else if(part==${F.suede}){
    vec3 tex=texture(hide,uv.xy/vec2(1774,887),-.31).rgb;
    base=vec3(.061,.041,.027)+tex*vec3(1.19,.872,.651);
    glossy=.045;hard=33.;
#endif
  }else if(part==${F.glove}){
    vec3 relief=swatch(sleeves,vec2(1536,1024),uv,by);
    float grain=hash2(floor(bound.xy*2.)+floor(bound.z)*.852)-.5;
    float fold=abs(detailCoord.z);
    float seam=gauss(fold-.538,.031)+gauss(fold-.774,.025);
    base=vec3(.137,.132,.159)*(.32+relief.r*1.14-.24*seam+.159*grain);
    normal=raised(normal,.087*grain-.19*seam);
    glossy=.067+.026*seam;hard=35.;
#if EQUIPMENT
  }else if(part==${F.titanium}){
    base=chromeFinish(swatch(titaniumMap,vec2(1254),uv,by),true,glossy,hard);
    metal=true;
  }else if(part==${F.barrier}){
    // Fold the woven swatch at the joins instead of stretching a single
    // narrow strip across the height of a full riot shield.
    vec2 grain=abs(fract(uv.xy/vec2(504.,144.)) * 2. - 1.);
    vec3 plate=texture(hardware,(vec2(910.,94.)+grain*vec2(244.,67.))/vec2(1536.,1024.)).rgb;
    base=mix(plate,dye(plate,paint[5],.27),.55);
    glossy=.105;hard=43.;
#endif
  }else if(part==${F.road}){
    vec3 worn=swatch(hardware,vec2(1536,1024),uv,by);
    float seam=smoothstep(.115,.335,worn.r-worn.g);
    vec3 leather=mix(worn,dye(worn,paint[12],.20),.39);
    base=mix(leather,paint[8]*(.4+worn.r),seam);
    glossy=.093;hard=39.;
  }else if(part==${F.reflector}){
    float l=uv.y/uv.z;
    float stitch=band(abs(l-.5),.43,.026)*step(.56,fract(uv.x*.142));
    float detail=1.-smoothstep(.29,1.9,length(fwidth(uv.xy)));
    float patina=(hash2(floor(uv.xy*1.2))-.5)*detail;
    float centre=1.-smoothstep(.174,.211,abs(l-.5));
    vec3 yellow=mix(paint[8],vec3(.961,.675,.108),.55);
    base=mix(yellow,vec3(.74,.803,.748),centre)*(.82+.26*patina);
    base*=.88-.39*stitch*detail;
    base+=centre*.21*light(facing,4.);
    glossy=.13;hard=36.;
  }else if(part==${F.panel}||part==${F.prop}){
    base=swatch(hardware,vec2(1536,1024),uv,by);
    bool plate=part==${F.prop};
    hard=plate?51.:24.;
    glossy=plate?.112:.043;
    if(plate){
      float led=smoothstep(.22,.52,max(base.b-base.r,base.r-base.b))*smoothstep(.49,.81,max(base.r,base.b));
      base+=led*base*.62;
    }
#if EQUIPMENT
  }else if(part==${F.vest}||part==${F.guard}){
    base=lamination(uv,by);
    float substrate=dot(base,vec3(.25,.64,.11));
    float plate=smoothstep(.046,.154,condition.x);
    float textureHeight=mix(yarns(uv.xy)*.123,0.,plate);
    normal=raised(normal,1.68*substrate+textureHeight);
    base*=.989+textureHeight*1.19;
    glossy=condition.x*(.72+1.03*substrate);hard=29.+166.*condition.x;
    if(part==${F.vest})badge(base,glossy);
    base=abrasion(base,bound);
#endif
  }else if(part==${F.webbing}){
    float crosshatch=.029*sin(.54*uv.y+sin(uv.x)*.89);
    float seam=max(band(uv.x,7.,1.62),band(uv.x,58.,1.62));
    float thread=.117*seam*step(.42,fract(uv.y*.112));
    base=vec3(.083,.078,.1)+crosshatch+thread+.036*seam;
    glossy=.043;hard=29.;
#if EQUIPMENT
  }else if(part==${F.piping}){
    base=abrasion(armorDye[1]*.86,bound);
    hard=37.;glossy=.11;
  }else if(part==${F.signal}){
    base=armorDye[2]*(1.36-.64*condition.y);
    glint=.17;
  }else if(part==${F.ceramic}||part==${F.faceglass}){
    bool visor=part==${F.faceglass};
    base=ceramic(uv,by,visor);
    glossy=visor?.39:.125;hard=visor?92.:51.;
  }else if(part==${F.laminate}){
    // Wrap a worn ceramic sample around visor fittings. Use the local
    // position so chips, paint and scratches turn with the wearer's head.
    vec2 strip=vec2(bound.x+.35*bound.y,bound.z+.15*bound.y);
    vec2 cell=abs(fract(strip/vec2(92.,82.))*2.-1.);
    vec3 enamel=texture(shieldMap,(vec2(371.,42.)+cell*vec2(148.,132.))/vec2(1774.,887.),-.33).rgb;
    float speck=hash2(floor(strip*2.3));
    float l=dot(enamel,vec3(.23,.53,.24));
    float wear=smoothstep(.26,.55,l+speck*.029);
    float scratch=band(strip.x+.61*strip.y,1029.,.94)+band(strip.x-.53*strip.y,-916.,.68);
    base=mix(enamel*1.18,headDye[0]*clamp(l*4.87-.28,.06,1.27),.64);
    base*=.85+.14*speck;
    base=mix(base,vec3(.61,.603,.59),sat(.69*wear+.42*scratch*speck));
    glossy=.119+.115*wear;hard=48.;
  }else if(part==${F.twill}||part==${F.felt}){
    bool felt=part==${F.felt};
    vec2 path=uv.xy*2.68;
    vec2 hideUV=1.-abs(fract((path+vec2(.31*path.y,.24*path.x))/vec2(193.,594.))*2.-1.);
    vec3 texel=texture(hide,(vec2(1221.,408.)+hideUV*vec2(96.,308.))/vec2(1774.,887.),-.38).rgb;
    float worn=dot(texel,vec3(.3,.54,.16));
    vec2 detail=1.-smoothstep(vec2(1.47),vec2(5.21),fwidth(path));
    float weave=sin(path.y+.74*path.x)*detail.y*.057+cos(path.x+.31*path.y)*detail.x*.039;
    float nap=hash2(floor(path))-.5;
    float dye=(felt?.356:.502)+(felt?2.25:1.23)*worn+(felt?.23:.09)*nap+(felt?.21:1.)*weave;
    vec3 band=felt?vec3(.187,.099,.073):headDye[0]*.34;
    base=mix(headDye[0],band,uv.z)*dye;
    base+=vec3(.073,.068,.061)*smoothstep(.21,.44,worn);
    glossy=felt?.041:.023;hard=felt?27.:16.;
  }else if(part==${F.rib}){
    vec2 grid=uv.xy*vec2(.91,2.64);
    vec2 keep=1.-smoothstep(vec2(1.31),vec2(4.27),fwidth(grid));
    float knit=grid.x+.29*sin(grid.y)+.19*cos(uv.y*.42);
    float ridge=.21*cos(knit)-.069*cos(2.*knit);
    float loop=.117*cos(grid.y-1.74*abs(sin(grid.x*.5)));
    float wool=hash2(floor(uv.xy*2.73));
    float mottled=noise3d(bound*.087);
    base=headDye[0]*(.56+.09*uv.z+ridge*keep.x+loop*keep.y+.19*(mottled-.5));
    base+=vec3(.124,.111,.082)*((wool-.45)+.21*mottled);
    glossy=.022;hard=16.;
  }else if(part==${F.straw}){
    vec2 grid=uv.xy*vec2(.83,1.19);
    vec2 keep=1.-smoothstep(vec2(1.27),vec2(4.74),fwidth(grid));
    float weft=sin(grid.y+.97*cos(grid.x*.59));
    float warp=cos(grid.x+.6*weft);
    float row=hash2(vec2(floor(uv.y*.19),floor(uv.x*.065)));
    float thread=(.23*weft*keep.y+.13*warp*keep.x)+.27*(row-.57);
    vec3 dye=mix(headDye[0]*vec3(1.,.86,.67),vec3(.25,.088,.062),uv.z);
    base=dye*(.87+thread+.06*noise3d(bound*.021));
    if(uv.z>.5)base+=headDye[1]*(band(uv.y,5.,1.26)+band(uv.y,20.,1.14))*.61;
    glossy=.045;hard=23.;
  }else if(part==${F.quilt}||part==${F.aramid}){
    bool woven=part==${F.aramid};
    base=capPanel(uv.xy,woven);
    glossy=(woven?.044:.084)*(1.-.52*headFit.w);hard=woven?29.:45.;
  }else if(part==${F.tactical}||part==${F.hat}||part==${F.canvas}||part==${F.pilot}){
    vec3 grain=texture(hide,uv.xy/vec2(1774.,887.),-.27).rgb;
    float fabricL=dot(grain,vec3(.24,.66,.1));
    base=mix(headDye[0]*(.43+2.75*fabricL),grain,.28);
    glossy=.034;hard=21.;
    if(part==${F.canvas})base=base*(.9+.07*cos(2.7*uv.x));
    if(part==${F.pilot})base*=vec3(.38,.37,.43);
    if(part==${F.tactical}){
      // Hard hats and soft inserts share a base dye. Bring the scuffed
      // tool-steel grain through the rigid layers of a work helmet.
      vec2 fold=1.-abs(fract(vec2(bound.x+bound.y*.68,bound.z+bound.y*.19)/vec2(179.,78.))*2.-1.);
      vec3 plate=texture(hardware,(vec2(911.,97.)+vec2(246.,60.)*fold)/vec2(1536.,1024.),-.34).rgb;
      float scratch=dot(plate,vec3(.22,.63,.15));
      base=mix(base*(.48+.86*scratch),plate,smoothstep(.29,.61,scratch)*.86);
      glossy=.12;hard=48.;
    }
#endif
  }else if(part==${F.led}){
    base=headDye[2]*1.34;glint=.18;
  }else if(part==${F.hatEdge}){
    base=headDye[1]*.84;glossy=.105;hard=47.;
  }else if(part==${F.fur}){
    // Soft guard hairs pick up a pale edge in the key. Keep the shorter
    // undercoat dark and use the clothing trim on the last third of each tuft.
    vec3 silk=texture(fibres,uv.xy/1254.,-.39).rgb;
    float tip=uv.z/256., lock=uv.w/256.;
    float fibre=pow(max(.0001,dot(silk,vec3(.52,.35,.13))),.66);
    vec3 dye=mix(paint[6],paint[8],.21+.31*tip);
    vec3 top=mix(dye,vec3(.9,.79,.73),.09+lock*.35);
    vec3 axis=dFdy(W)*dFdx(uv.x)-dFdx(W)*dFdy(uv.x);
    axis*=inversesqrt(max(1.e-15,dot(axis,axis)));
    float along=dot(axis,normalize(key+to));
    float sheen=exp(-7.*along*along)*sat(.45+dot(normal,key));
    float streak=uv.x*.205+.34*sin(uv.y*.019+uv.x*.032);
    float grain=pow(.5+.5*sin(streak*6.283),3.2)-.3;
    grain*=1.-smoothstep(.17,.96,fwidth(streak));
    float shine=(.08+sheen)*(.05+.26*fibre)*(1.+grain);
    float tipLight=smoothstep(.19,1.,tip)*(.36+.59*by);
    base=mix(dye,top,tipLight)*(.125+1.83*fibre+.39*grain)*(.74+.42*lock+.21*tip);
    base+=top*(shine+.075*by*tip+.069*fres);
    glossy=.021; hard=29.; hair=true;
  }else if(part==${F.satin}){
    // A narrow specular roll across the folded peak. The dark reverse
    // separates this layer from the pinstriped jacket beneath it.
    float fold=uv.x/74.;
    float twill=sin(uv.x*3.81+uv.y*.71)*(1.-smoothstep(.46,3.,length(fwidth(uv.xy))));
    float nap=.8-.48*abs(fold-.42)+.04*twill;
    base=mix(paint[5],vec3(.024,.027,.042),.44)*nap;
    base+=vec3(.042,.068,.096)*pow(sat(facing),.86);
    glossy=.155;hard=38.;
  }else if(part==${F.boot}){
    base=bootLeather(uv,normal,glossy);hard=39.;
  }else if(part==${F.waistband}){
    base=waistStrap(uv,by,normal,glossy);hard=39.;
  }else if(part==${F.zipper}){
    base=zipTrack(uv.xy,normal,glossy);hard=54.;
  }else if(part==${F.belting}){
    base=belting(uv,by,glossy);hard=39.;
    // Braided boot laces run below every strap sharing this finish.
    if(bound.z<310.){
      float strand=uv.x*1.62;
      float weave=cos(strand)*cos(uv.y*1.903)*(1.-smoothstep(1.5,3.1,fwidth(strand)));
      base=base*(1.37+.5*weave)+vec3(.044,.033,.032);
      glossy=.073+.031*weave;
    }
  }else if(part==${F.brushed}){
    base=brushed(uv.xy,by,glossy);hard=65.;
  }else if(part==${F.knit}){
    base=ribbed(uv.xy);hard=16.;glossy=.012;
  }else if(part==${F.welt}){
    base=hideFold(uv,by,glossy); hard=38.;
    if(condition.x>0.)base=abrasion(base,bound);
  }else if(part==${F.fabric}||part==${F.sleeve}){
    glossy=fabric.y;
    base=cutCloth(uv,by,normal,glossy);
    hard=22.+glossy*176.;
    if(FITTED && fabric.w==7.){
      // Keep the collar pearlescent while separating the brushed shirt
      // from the low-sheen wool. The weave follows the original cut.
      float wool=1.-smoothstep(.29,.65,dot(base,vec3(.22,.71,.07)));
      float line=uv.x*.067;
      float yarn=(1.-smoothstep(.19,.8,fwidth(line)))*pow(.5+.5*cos(line*6.283185),9.);
      base=mix(base*vec3(.89,.884,.86),base*.86+.027*yarn,wool);
      glossy*=.7;
    }
    if(part==${F.fabric})badge(base,glossy);
    if(condition.x>0.)base=abrasion(base,bound);
  }else if(part==${F.runner}||part==${F.monk}){
    vec3 tex=swatch(trouserMap,vec2(1536.,1024.),uv,by);
    bool trainer=part==${F.runner};
    float inlay=smoothstep(.125,.39,tex.r-tex.b);
    float chrome=smoothstep(.34,.64,tex.g);
    base=mix(tex,mix(paint[12],paint[5],.143)*(.11+1.27*tex),trainer?.49:.21);
    base=mix(base,tex,chrome);
    base=mix(base,paint[8]*(.42+tex.r*.84),inlay);
    base+=vec3(.018,.017,.019);
    glossy=trainer?.055:.132;glossy+=.148*chrome;hard=trainer?42.:69.;
  }else if(part==${F.sock}){
    base=paint[12]*.34+vec3(.023+.034*pow(.5+.5*cos(uv.x*1.17),4.));
    glossy=.012; hard=13.;
  }else if(part==${F.tread}){
    vec3 rubber=vec3(.051,.046,.054);
    base=rubber*(.85+.23*noise3d(bound*.63));
    glossy=.041;hard=26.;
  }else if(part==${F.trim}){
    base=paint[8];glossy=.066;hard=37.;
  }else if(part==${F.denim}||part==${F.carbon}){
    bool race=part==${F.carbon};
    base=trousers(uv,by,race,normal,glossy);
    hard=race?42.:26.;
  }else if(part==${F.dress}||part==${F.shoe}){
    vec3 tex=part==${F.shoe}?swatch(hide,vec2(1774,887),uv,by):swatch(trouserMap,vec2(1254),uv,by);
    if(part==${F.shoe}){base=mix(tex*.73,dye(tex,paint[12],.138),.72);glossy=.2;hard=58.;}
    else{
      base=dye(tex,paint[7],.208);glossy=.032;hard=26.;
      base=jacketFinish(base,uv.xy,dot(tex,vec3(.25,.63,.12)),0.,normal,glossy);
      if(FITTED && fabric.w==7.){
        float x=uv.x*.073;
        float stripe=pow(.5+.5*cos(x*6.283185),12.)*(1.-smoothstep(.22,.7,fwidth(x)));
        base=base*.89+.025*stripe;
      }
    }
  }else if(part==${F.jacket}){
    base=swatch(hide,vec2(1774,887),uv,by);
    float grain=hideGrain(uv.xy*.61)-1.;
    float shine=dot(base,vec3(.244,.68,.076));
    float pinched=wrinkles();
    base*=1.+.237*pinched+.63*grain;
    normal=raised(normal,1.67*shine+1.26*pinched+.29*grain);
    glossy=.034+.071*shine+.073*grain;hard=41.;
    float red=smoothstep(.024,.19,base.r-base.g);
    if(vex)base*=mix(vec3(1.),vec3(1.033,.907,.829),red);
    else {
      vec3 hideColor=dye(base,paint[5],.27);
      vec3 dyedTrim=dye(base,paint[8],.29);
      // Soft pigment leaves the pores, stitching and natural dark
      // underlayer of a coloured racing jacket intact.
      float inset=(1.-smoothstep(42.,123.,abs(bound.x)))*smoothstep(8.,62.,bound.y);
      vec3 dark=mix(hideColor,base,.28+inset*.56);
      vec3 lining=mix(dyedTrim*.72,base,.22);
      base=mix(dark,lining,red);
      if(abs(bound.x)<159.)badge(base,glossy);
      if(condition.x>0.)base=abrasion(base,bound);
    }
  }else if(part==${F.cloth}||part==${F.hide}||part==${F.skin}||metal){
    if(metal||part==${F.skin})base=swatch(sleeves,vec2(1536,1024),uv,by);
    else base=swatch(outfit,vec2(1536,1024),uv,by);
    if(part==${F.hide}) {if(!vex&&bound.z<332.)base=mix(base,dye(base,paint[12],.243),.69);glossy=.072;hard=34.;}
    if(part==${F.cloth}) {glossy=.019;hard=13.;}
    if(part==${F.cloth}){
      float l=dot(base,vec3(.24,.68,.08));
      if(!vex)base=dye(base,paint[7],.238);
      float canvas=yarns(uv.xy);
      base*=1.+.224*canvas;
      normal=raised(normal,1.94*l+.159*canvas);
    }
    if(part==${F.skin}) {
      glossy=.052;hard=24.;
      if(vex)base*=vec3(.93,.84,.79);
      else base=limbSkin(base,uv,by,glossy,normal);
    }
    if(part==${F.skin}&&!vex){
      base=tattoo(base);
      if(marks[2].w>.5)base+=paint[9]*.18*pow(1.-facing,1.75);
    }
    if(metal){
      base*=part==${F.bright}?vec3(.82,.87,.93):vec3(.72,.76,.8);
      glossy=.23;hard=62.;
      if(!vex)base=chromeFinish(base,false,glossy,hard);
    }
  }else if(part==${F.nail}){
    vec2 st=uv.xy*.01;
    vec3 skin=vex?vec3(.687,.469,.374):paint[1];
    vec3 plate=texture(sleeves,uv.zw/vec2(1536.,1024.)).rgb;
    float edge=abs(st.x-.5)*2.;
    float bed=smoothstep(.12,.23,st.y+.088*edge*edge);
    base=mix(skin,plate,vex?.44+.09*(1.-bed):.27+.09*(1.-bed));
    if(!vex)base*=vec3(.902,.761,.714);
    base*=.71+.29*smoothstep(0.,.21,min(st.y,1.-edge));
    float wick=gauss(edge-.77,.114)*gauss(st.y-.49,.391);
    base+=vec3(.127,.113,.096)*smoothstep(.866,.947,st.y+.043*edge);
    base+=vec3(.045,.039,.038)*gauss(st.y+.19*edge-.158,.068);
    glossy=vex?.116+.063*wick:.081+.049*wick;hard=68.;
  }else if(part==${F.frame}){
    base=vec3(.112,.115,.129);glossy=.21;hard=71.;
  }else if(part==${F.brass}){
    base=vec3(.58,.298,.131);glossy=.35;hard=41.;
  }else if(part==${F.lining}){
    base=vex?vec3(.445,.074,.048):paint[8]*.74;glossy=.062;hard=45.;
  }else if(part==${F.nickel}){base=vec3(.39,.375,.362);glossy=.4;hard=73.;}
  else if(part==${F.ink}){base=vec3(.047,.035,.032);glossy=.041;}
  else if(part==${F.optic}) {base=paint[2];glint=.23;}
  else if(part==${F.glow}) {base=vex?vec3(0.,.72,.92):paint[9];glint=.26;}
#if COMBAT
  float wet=0.;
  for(int i=0;i<woundCount;i++)if(wound[i].w>0.){
    vec3 d=rest-wound[i].xyz;
    d.z*=d.z<0.?.52:1.15;
    float radius=length(d)/wound[i].w;
    // The two noise terms together can move the boundary by at most .5.
    if(radius>=1.5)continue;
    radius+=noise3d(rest)*.34+noise3d(rest*2.7)*.16;
    wet=max(wet,1.-smoothstep(.72,1.,radius));
  }
  if(lost>.22)wet=1.;
  base=mix(base,mix(vec3(.34,.032,.026),vec3(.16,.004,.021),wet),.94*wet);
  glossy=mix(glossy,.21,wet);
#endif
  vec3 r=reflect(-to,normal);
  float x=dot(r,right),y=dot(r,up);
  vec3 bandlight=vec3(.69,.79,.86)*band(y,.42,.087)+
      warm*(band(x,-.42,.056)+band(x,-.51,.014))+
      cool*(band(x,.62,.13)+band(x,.86,.026));
  if(part==${F.prism}){
    // Within the lens a second reflection sits behind the coating. The
    // outer reticle stays etched into the glass as the wearer looks around.
    vec2 centre=uv.xy*.01-1.;
    vec2 inner=centre+vec2(x,y)*.137;
    float aperture=length(inner);
    float radius=length(centre);
    float pip=band(aperture,.32,.061);
    vec3 optic=headDye[2];
    float tilted=inner.y-.49*inner.x;
    vec3 coating=mix(vec3(.018,.016,.035),.33*optic+.49*vec3(.074,.182,.224),smoothstep(-.55,.97,tilted));
    float ring=band(radius,.82,.041);
    float angle=atan(centre.y,centre.x+.00001);
    float arc=smoothstep(.06,.3,cos(4.*angle+.71));
    if(uv.z>.5){
      // The recessed iris follows the reflection under the etched outer reticle.
      float ringLight=band(aperture,.46,.071)+.43*band(aperture,.61,.017);
      coating+=optic*(.76*pip+.82*ring*arc+.48*ringLight);
      coating+=.46*optic*band(radius,.947,.021);
      coating*=.45+.55*smoothstep(.19,.26,aperture);
      coating+=vec3(.68,.98,.98)*band(length(inner-vec2(.17,.23)),0.,.069);
    }else{
      // Welders have a deep rectangular lens behind an amber gauge.
      float tick=band(centre.y,-.35,.111)*smoothstep(.61,.94,abs(centre.x));
      coating+=optic*(.32*band(tilted,.27,.066)+.63*band(centre.y,-.68,.082)*smoothstep(.16,.37,centre.x)+tick*.76);
      coating+=.17*vec3(.59,.92,.99)*band(centre.x+.14*centre.y,-.31,.17)*band(centre.y,.24,.72);
    }
    base=coating+.36*bandlight+optic*.18*pow(fres,2.);
    glossy=.44; hard=106.;
  }
  if(part==${F.lens}){
    base=vec3(.096,.046,.041)+(1.-smoothstep(-.75,.88,uv.y))*vec3(.139,.044,.024);
    base+=vec3(.083,.084,.117)*band(y,.17,.08)+.105*bandlight;
    glossy=.31;hard=116.;
  }
  // Printed diffuse values already contain short-range detail. Re-light the
  // large planes in the local environment, preserving that fine contrast.
  float lightness=dot(base,vec3(.24,.68,.08));
  vec3 tint=mix(low,high,smoothstep(.05,1.65,W.z));
  vec3 halfWay=normalize(key+to);
  float around=.54+.46*sat(.4+dot(normal,key));
  float ambient=.88+.12*normal.z;
  vec3 fill=mix(vec3(.82,.88,.99),vec3(1.02,.95,.90),sat(normal.z+.53));
  vec3 shade=base*mix(fill,tint,.53)*(.44*ambient+.69*around)*ao;
  float spec=light(dot(normal,halfWay),hard)*glossy;
  shade+=mix(tint,vec3(1.,.92,.84),.65)*spec*ao*(.42+min(lightness*2.3,1.));

  float turn=dot(normal,right);
  // Project the normal once. The two rim axes and the bands reflected
  // in cloth, metal and skin are fixed in this orthonormal camera frame.
  vec3 cameraN=vec3(turn,dot(normal,up),dot(normal,to));
  float leftEdge=light(dot(cameraN,normalize(vec3(-1.,.46,-.26))),3.6);
  float rightEdge=light(dot(cameraN,normalize(vec3(1.,.26,-.24))),3.6);
  vec3 edge=warm*leftEdge+cool*rightEdge;
  float strength=part==${F.lining}?.065:metal?.75:hair?.14:part==${F.ink}?.065:part==${F.rubber}?.085:face?.27:.33;
  if(FITTED && (part==${F.cornea}||part==${F.lid}))strength=.027;
  if(part==${F.skin}&&!vex){
    float direct=dot(normal,key);
    float wrap=smoothstep(-54.,32.,detailCoord.x);
    shade*=mix(.642,.737,wrap)+mix(.351,.259,wrap)*smoothstep(-.28,.84,direct);
    shade+=base*vec3(.158,.047,.038)*gauss(direct+.08,.45)*ao;
    float gleam=light(dot(normal,halfWay),9.)*glossy;
    shade+=gleam*ao*mix(vec3(1.,.78,.57),tint,.38)*.57;
    strength=.159+.092*fres;
  }
  if(face){
    // A broad source fills the turning plane. The eye sockets and
    // nostrils receive less sky than the top of the cheek or nose.
    float direct=dot(normal,key);
    float sky=smoothstep(-.61,.52,normal.z);
    float sideLight=smoothstep(-.54,.86,direct);
    float wrap=gauss(direct+.04,.43);
    float cheek=smoothstep(7.,51.,bound.y)*gauss(bound.z-1644.,54.);
    float bloom=light(dot(normal,halfWay),12.);
    float cheekFill=smoothstep(27.,52.,abs(bound.x))*smoothstep(16.,47.,bound.y);
    cheekFill*=gauss(bound.z-1620.,36.)*cheek;
    shade*=vec3(1.06,1.007,.937)*(.564+.262*sideLight+.214*sky);
    shade+=cheekFill*(.108-.092*sky)*base*ao;
    shade+=base*vec3(.116,.056,.028)*wrap*ao*(.29+.71*sky);
    shade+=.042*bloom*ao*(.19+.81*cheek)*mix(vec3(1.,.75,.61),tint,.44);
    // The same broad reflection rolls off the forehead and the tip
    // before it reaches the dark recesses under the brow and nostrils.
    float box=light(dot(normal,normalize(to+.39*up+.29*key)),16.);
    shade+=vec3(1.,.82,.67)*.31*glossy*box*sky*ao;
    // Concentrate the gel colour on the silhouette. Scattering at an
    // ear or the edge of a nostril stays warm in the blue light.
    float thin=part==${F.face}?.71:.19;
    shade+=vec3(.192,.038,.021)*thin*wrap*(1.-.53*facing)*ao;
    strength=(.044+.114*fres)*(1.-.26*lightness);
    if(neck)strength*=.97-.91*smoothstep(-6.,39.,bound.y);
    if(scalp){
      float underside=(1.-smoothstep(1551.,1603.,bound.z))*(1.-smoothstep(-.86,.31,normal.z));
      strength*=1.-.95*underside;
      shade*=1.-.366*underside;
      float lower=gauss(bound.z-1588.,33.)*smoothstep(16.,51.,bound.y);
      shade+=lower*vec3(.017,.021,.022)*ao*(1.-sky);
    }
  }
  if(FITTED){
    // Let the lamp nearest the subject cut a warm and cool silhouette.
    // Use different widths for cloth, rubbed hide and polished alloy.
    bool outer=part==${F.fabric}||part==${F.sleeve}||part==${F.welt}||
       part==${F.jacket}||part==${F.satin}||part==${F.guard}||part==${F.vest};
    bool pin=part==${F.nickel}||part==${F.brass}||metal;
    bool legs=part==${F.carbon}||part==${F.denim}||part==${F.cloth}||part==${F.dress};
    float lightKey=dot(normal,key);
    if(outer||legs){
      float grazing=1.-facing;
      float depth=.78+.27*smoothstep(-.34,.94,lightKey);
      float fold=smoothstep(.063,.37,lightness);
      float reflectance=glossy*mix(.47,1.14,fold);
      shade*=depth;
      shade+=bandlight*reflectance*(.36+1.08*grazing)*ao;
      strength=outer?.52:part==${F.carbon}?.212:.299;
      if(outer&&fabric.w==13.)strength=.279;
      // Soft pool of shadow from the collar and the belt at their joins.
      float meet=gauss(bound.z-990.,29.)+gauss(bound.z-1486.,38.);
      shade*=1.-.124*meet*(1.-smoothstep(109.,224.,abs(bound.x)));
    }
    if(part==${F.brushed}){
      shade+=bandlight*ao*(.051+.087*fres);
      strength=.287;
    }
    if(part==${F.belting}){
      shade+=bandlight*ao*.031;
      strength=.214;
    }
    if(part==${F.boot}){
      strength=.177;
      shade+=ao*glossy*(.29*bandlight+(.118+.72*light(lightKey,2.))*vec3(.74,.67,.59));
    }
    if(pin){
      shade+=bandlight*ao*(.168+.15*fres);
      strength=.66;
    }
    if(hair)strength=part==${F.strand}?.169:.21;
  }
  shade+=(edge+fres*mix(warm,cool,smoothstep(-.55,.55,turn))*.36)*strength*ao;
  if(metal)shade+=bandlight*.25+vec3(.17,.16,.14)*band(y,.85,.32);
  if(part==${F.prop})shade+=.045*bandlight*ao;
  if(part==${F.frame}||part==${F.laminate})shade+=.122*bandlight;
  if(part==${F.nickel})shade+=.19*bandlight*ao;
  if(part==${F.lens})shade+=.096*bandlight;
#if EQUIPMENT
  if(part==${F.faceglass}){
    // A second, tinted reflection beneath the bright outer pane. Drive
    // this from the view and the two scene lights, including in still mode.
    float bank=y+.14*x-.04;
    float pane=band(bank,.28,.23)+.56*band(bank,-.24,.057);
    float side=band(x,-.33,.13)+.7*band(x,.54,.07);
    vec3 city=mix(warm,cool,smoothstep(-.32,.51,x));
    shade+=.38*bandlight+headDye[2]*(fres*.23+.11*pane)+city*(.105*side+.13*pane);
  }
  if(part==${F.ceramic})shade+=.072*bandlight*ao;
#endif
  if(part==${F.iris})shade+=.51*bandlight*ao;
  if(part==${F.chassis}||part==${F.graphite})shade+=.108*bandlight*ao;
  if(scalp||neck){
     // Hat shadow follows the head into the nape. A respirator shades
     // the lower cheek and under the jaw, not the back of the skull.
     shade*=1.-.27*headFit.x*smoothstep(1621.,1710.,bound.z);
     float underMask=smoothstep(-6.,41.,bound.y)*smoothstep(1512.,1586.,bound.z);
     shade*=1.-.26*headFit.z*(1.-smoothstep(1618.,1669.,bound.z))*underMask;
  }
  ${finish ? fixtureLight : reflectedLight}
  shade+=glint;
#if COMBAT
  if(flash.w>0.){
    vec3 d=source-W;
    float d2=dot(d,d);
    vec3 incoming=d*inversesqrt(max(.0001,d2));
    vec3 reflected=flash.rgb*flash.a*mix(.16,1.,smoothstep(cut-.18,cut+.18,W.z));
    float spark=light(dot(normal,normalize(incoming+to)),hard);
    // Limit only the diffuse return at close range. Let the small
    // reflections of the hottest source stand out on lenses and metal.
    float diffuse=sat(dot(normal,incoming));
    float pulse=${finish ? "0." : "rigid?0.:flash.a"};
    float direct=smoothstep(0.,.8,pulse);
    shade+=reflected*ao*((.21-.074*direct+.8*base)*mix(.21-.088*direct,1.,diffuse)/(.38+1.4*d2+.18*pulse)
      +glossy*spark*4./(.8+d2));
  }
  if(insert.x!=0.){
    float gleam=band(r.z,.6-insert.y,.18);
    shade+=mix(warm,cool,step(0.,insert.x))*(.031+.16*gleam)*fres;
  }
#endif
  ${finish}
  bool flesh=face||part==${F.skin};
  if(${finish ? "face&&FITTED" : `!rigid&&(flesh||(glint==0.&&part!=${F.prism}))`}){
    // A single shoulder for all channels preserves the hue of the
    // brightest folds under a flash. Leave glowing fittings alone.
    float knee=${finish ? ".79" : "flesh?.74:.79"};
    float peak=max(shade.r,max(shade.g,shade.b));
    float above=max(0.,peak-knee);
    shade*=1.-(above-above/(1.+above*5.))/max(knee,peak);
    if(!flesh)shade=mix(shade,vec3(.991),.75*smoothstep(.28,2.,above));
  }
  if(flatColor.a>0.){
    float stripe=smoothstep(.28,.8,sin(106.*W.z+W.x*8.));
    vec3 trace=flatColor.rgb*(.31+fres*2.1+.33*stripe)+vec3(.52,.8,.92)*fres*fres;
    shade=mix(shade,trace,flatColor.a);
  }
  color=vec4(clamp(shade,0.,1.)*alpha,alpha);
}`;
