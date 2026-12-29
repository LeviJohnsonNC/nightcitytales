import { BONES } from "@/features/play/people/bones";
import { machinery } from "./machinery";
import { augment } from "./augment";
import { enamel } from "./enamel";
import { textiles } from "./textiles";
import { eyes } from "./eyes";
import { skin } from "./skin";
import { detail } from "./detail";
import { complexion } from "./complexion";
import { fit } from "./tailor";
import { WOUNDS } from "@/features/skirmish/figures/shaders";
import { bind } from "./hands";
import { surfaceRelief, handRelief } from "./surfaceRelief";
import { fingers } from "./digits";
import { COLLAR_FLEX, EAR_FLEX, SHOULDER_FLEX, FINISH as F, STRIDE } from "./format";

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

export const vertex = (light: Lighting) => `#version 300 es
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
uniform vec4 hand[2];
uniform mat2x3 handPlane[2];
uniform vec4 contact;
uniform vec2 handle;
uniform bool fist;
uniform float pocket;
uniform vec4 style;
uniform vec2 collar;
uniform vec2 earOffset;
uniform bool rigid;
uniform vec4 dock;
out vec3 N;
out vec3 W;
out vec3 bound;
out vec3 detailCoord;
out vec4 map;
out vec2 finish;
flat out int part;
void main() {
  vec3 p=position/16.;
  vec4 flex=vec4(normalFlex.w,travel/32.);
  vec3 joints=vec3(bones,info.w/255.);
  vec3 material=vec3(info.xy/255.,info.z);
  vec3 n=normalFlex.xyz/127.;
  vec4 uv=pixel/8.;
  lost=mix(missing[int(bones.x)],missing[int(bones.y)],joints.z);
  vec3 local=p;
  if(flex.x==${EAR_FLEX}.){
    float t=smoothstep(1631.,1659.,p.z);
    local.x+=sign(p.x)*mix(earOffset.y,earOffset.x,t);
    // Correct the normal as the lobe follows a narrower jaw.
    float dz=clamp((p.z-1631.)/28.,0.,1.);
    n=normalize(n-vec3(0.,0.,sign(p.x)*n.x*(earOffset.x-earOffset.y)*6.*dz*(1.-dz)/28.));
  }else if(flex.x==${COLLAR_FLEX}.){
    // The measured heads share a point under the jaw. Project it into
    // chest space, letting the high side of a turned collar yield too.
    float jaw=1.548+.0028*reg[2].z-.096*profileShape.w;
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
      float sway=min(1.,length(flex.yzw)/62.);
      local+=flex.yzw*style.x+sway*1000.*vec3(drape.x,-drape.y,drape.z);
      // Locks flowing over a turned-up collar follow its outer curve.
      // Let only free ends lift. Sweeping a tied root outwards with the
      // rest of the hair leaves a visible wedge above a tall collar.
      if (collar.x>.5 && local.z<1684. && local.y<49.){
        vec2 arm=local.xy+vec2(0.,16.);
        float span=max(1.,length(arm));
        bool high=collar.x>1.5;
        float drapeOut=high?(1.-smoothstep(1590.,1699.,local.z)):
          (1.-smoothstep(1559.,1684.,local.z))*(1.-smoothstep(-51.,49.,local.y));
        float outwards=high?143.-span*.95:149.-span*.936;
        float freeEnd=max(smoothstep(.022,.22,sway),1.-smoothstep(1560.,1624.,local.z));
        local.xy+=arm/span*min(68.,max(0.,outwards))*drapeOut*freeEnd;
      }
    }else if(j==9)local+=flex.yzw*pocket;
    else if(j==8){
      float down=expression.x;
      if(FITTED){
        // Aiming and smiling both narrow the aperture. They keep a full
        // blink possible, and at rest the neutral expression is exact.
        down+= (1.-down)*(.119*max(0.,-expression.z)+.083*max(0.,expression.w));
      }
      local+=flex.yzw*down;
      if(FITTED){
        local.y+=3.9*down*(1.-down)*smoothstep(2.,9.,-flex.w);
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
        if(right){
          local+=contact.x*(plane*vec2(-29.*close-7.*around,-11.*close-27.*around)-edge*22.*around);
        }else{
          local+=contact.y*(plane*vec2(34.*close,close)+edge*20.*close);
          float across=smoothstep(.093,.93,t);
          local+=contact.z*(plane*vec2(-25.*across,-contact.w*across)+edge*(14.+.26*contact.w)*across);
        }
      }
    }
    else {
${fingers}
    }
  }
  bool scruff=material.z==${F.scruff}.;
  if((scruff||material.z==${F.head}.)&&p.y>33.){
    // The brow draws inward under strain. Lift the cheek with the corner
    // of the lip, pulling back toward the ear, with a slightly stronger
    // dimple on one side. The base map follows this deformation.
    // The moustache has its own atlas. Recover the registration from
    // the unposed skull so the corner follows the lip during a smile.
    vec2 face=scruff?vec2(abs(p.x)/.321,400.+(1666.-p.z)/.321):vec2(abs(uv.x-447.5),uv.y);
    vec2 brow=(face-vec2(89.,349.))/vec2(72.,29.);
    vec2 mouth=(face-vec2(62.,602.))/vec2(41.,29.);
    vec2 cheek=(face-vec2(112.,526.))/vec2(55.,79.);
    float tension=expression.z*exp(-dot(brow,brow));
    float grin=expression.w*(p.x>0.?1.12:.87);
    float pull=grin*exp(-dot(mouth,mouth));
    float lift=max(0.,grin)*exp(-dot(cheek,cheek));
    local.x+=sign(p.x)*(1.15*min(tension,0.)+2.22*abs(pull)+.62*lift)*smoothstep(1.,14.,abs(p.x));
    local.y+=1.35*lift-1.68*abs(pull)-.84*min(tension,0.);
    local.z+=tension*(3.26-1.09*smoothstep(65.,131.,face.x))+pull*4.24+lift*2.3;
    if(FITTED){
      // Draw the outer cheek up with a half smile, purse the lower lip
      // under strain and let the chin follow it into a flinch.
      float gather=arch(face.x,90.,54.)*arch(face.y,474.,61.);
      float chin=arch(face.y,684.,83.)*(1.-smoothstep(35.,162.,face.x));
      float strain=max(0.,-grin);
      float crease=max(0.,grin)*gather;
      local.z+=1.86*crease+1.21*pull+.88*chin*grin;
      local.y+=.94*crease+.77*chin*strain-.73*abs(pull);
      n=normalize(n+vec3(sign(p.x)*pull*.08,0.,.12*crease-.087*tension));
    }
  }
  if((material.z==${F.head}.||material.z==${F.neck}.)&&reg[2].y<.5){
    vec3 back=normalize(vec3(p.x,p.y+16.,-16.));
    n=mix(n,back,nape(p));
  }
  if(!rigid){
    if(dock.w>.5)local+=dock.xyz;
    else if(flex.x==${SHOULDER_FLEX}.){
      // Keep the shared armhole on the fitted chest. By the insertion
      // the shoulder has the full thickness and roll of the upper arm.
      vec3 chest=fitTo(local,joints.x,n);
      local=mix(chest,fitTo(local,joints.y,n),joints.z);
    }else if(material.z==${F.neck}.){
      // Let the base of the throat follow build independently of chin
      // width. Keep a narrow clearance beneath the stand collar.
      float weight=smoothstep(1490.,1531.,p.z)*(1.-smoothstep(1570.,1624.,p.z));
      local.x*=1.+weight*(.49*reg[2].w-.102*reg[2].z);
      local.y+=(local.y+16.)*weight*(.34*reg[2].w-.068*reg[2].z);
    }else local=fitTo(local,joints.x,n);
  }
  mat4 bone=skin[int(joints.x+0.5)]*(1.-joints.z)+skin[int(joints.y+0.5)]*joints.z;
  vec4 world=bone*vec4(local*.001,1.);
  N=mat3(bone)*n;
  if(flex.x==${SHOULDER_FLEX}. && joints.z>0. && joints.z<1.){
    // Drive the corrective from the humerus in chest space. Turning
    // the whole actor or leaning to one side must not flex the arm.
    mat3 torso=mat3(skin[${BONES.indexOf("chest")}]);
    mat4 arm=skin[int(joints.y)];
    vec3 side=vec3(sign(p.x),1.,1.);
    vec3 axis=mat3(arm)*(side*vec3(${bind.armR.y.join(",")}));
    vec3 dir=transpose(torso)*axis;
    float outwards=side.x*dir.x;
    float reach=smoothstep(.12,.68,dir.y-.77*outwards)*(1.-smoothstep(.06,.44,outwards));
    world.xyz+=torso*flex.yzw*.001*reach;
    // Shade across the newly rounded surface, easing back into the
    // sculpted normals at the lip of the vest and the biceps.
    vec3 pivot=(arm*vec4(side*vec3(${bind.armR.o.join(",")}),1.)).xyz;
    vec3 radial=world.xyz-pivot;
    radial-=axis*max(0.,dot(radial,axis));
    float roll=smoothstep(.0,.22,joints.z)*(1.-smoothstep(.54,1.,joints.z));
    // A high elbow also stretches the front crease, even if the
    // hand stays on its own side. Only soften the moving skin here.
    float raised=roll*max(reach,smoothstep(.32,.664,dir.y));
    N=mix(N,radial/max(.001,length(radial)),.89*raised);
    if(material.z==${F.skin}.)material.y=mix(material.y,1.,.56*raised);
  }
  if(collar.y>.5 && material.z==${F.neck}.){
    // The lining cuts off light from below while the head can still
    // turn inside it. Measure the recess in the garment's frame.
    mat4 torso=skin[${BONES.indexOf("chest")}];
    vec3 q=1000.*(transpose(mat3(torso))*(world.xyz-torso[3].xyz));
    float front=normalize(q.xy+vec2(0.,12.)).y;
    float height=q.z+front*(23.+6.*front);
    material.y*=.068+.932*smoothstep(1538.,1594.,height);
  }
  gl_Position=view*world;
  W=world.xyz;
  bound=p;
  detailCoord=vec3(0.);
  // Hair and exposed arms never share a vertex. Reuse the tangent
  // varying for a continuous wrist frame from elbow to fingertip.
  if(material.z==${F.skin}.||material.z==${F.glove}.){
    bool right=p.x>0.;
    mat2x3 plane=handPlane[right?0:1];
    vec3 q=p-vec3(right?1.:-1.,1.,1.)*vec3(${bind.handR.o.join(",")})*1000.;
    float tip=flex.x==11.?-curl.x/120.:(flex.x>=0.&&flex.x<8.?joints.z:0.);
    detailCoord=vec3(dot(plane[1],q),dot(cross(plane[0],plane[1]),q)*(right?1.:-1.),tip);
  }else if(material.z==${F.strand}. && dot(curl,curl)>0.){
    vec2 q=curl/127.;
    vec3 t=vec3(q,1.-abs(q.x)-abs(q.y));
    t.xy-=clamp(-t.z,0.,1.)*mix(vec2(-1.),vec2(1.),step(vec2(0.),q));
    if(flex.x==10. && style.w<0.)t.x=-t.x;
    detailCoord=mat3(bone)*normalize(t);
  }
  map=uv;
  finish=material.xy;
  part=int(material.z+.5);
}`;

export const fragment = (light: Lighting, finish = "") => `#version 300 es
#define FITTED ${fitting(light)}
#define EQUIPMENT ${light === "portrait" ? 0 : 1}
precision highp float;
in vec3 N;
in vec3 W;
in vec3 bound;
in vec3 detailCoord;
in vec4 map;
in vec2 finish;
flat in int part;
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
uniform bool flatPass;
uniform vec4 flatColor;
uniform vec4 wound[${WOUNDS}];
uniform vec2 insert;
uniform vec4 reg[3];
uniform float browTone;
uniform vec3 paint[13];
uniform vec4 marks[4];
uniform vec4 expression;
uniform vec4 flash;
uniform vec3 source, fixture, bounce;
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
${eyes}
${detail}
${skin}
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
  vec3 flesh=mix(paint[1],vec3(.65,.376,.262),.236);
  vec3 exposed=flesh*vec3(.96,.868,.815)*(.981+pigment*1.58+pore*.127*fine+.055*grain);
  float hand=smoothstep(422.,492.,uv.y);
  float fingers=smoothstep(656.,815.,uv.y);
  float hair=smoothstep(269.,325.,uv.y)*(reg[2].z>.5?.21:.34);
  // Keep the photographed tendons on the back of the hand, but
  // lighten the painted shadows where the knuckles actually bend.
  vec3 mapped=plate*(.86*paint[1]+.14*vec3(.63,.4,.31))/vec3(.768,.592,.481);
  vec3 skin=mix(exposed,mapped,mix(hair,.54-.17*fingers,hand));
  skin*=1.-.054*hand;
  float cap=1.-smoothstep(85.,240.,uv.y);
  // The slight relief in exposed skin catches the same highlights as
  // the face. Keep the larger grain of the painted arms out of the palm.
  normal=raised(normal,(.91*pigment+.037*grain)*(1.-hand)*fine);
  gloss=(.05+.061*fine*max(0.,.28+pore)+.043*grain)*(.96+.37*cap-.13*hand);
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
  vec3 rest=bound*.001;
  if(lost>0.003 && lost+noise3d(rest*1.4)*.13>.5)discard;
  if(flatPass||flatColor.a==1.){color=vec4(flatColor.rgb*alpha,alpha);return;}
  vec3 normal=normalize(N);
  float facing=sat(dot(normal,to));
  float fres=light(1.-facing,2.7);
  vec4 uv=map;
  float by=finish.x, ao=finish.y;
  vec3 base=vec3(.085,.073,.076);
  float glossy=.04, hard=24., glint=0.;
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
    float width=.042+.072*makeup+.019*u;
    float powder=mix(.16,.41,makeup)*smoothstep(.08,.9,u)*smoothstep(.28,.86,v);
    float seam=smoothstep(1.-width-.031,1.-width*.36,v+.017*(pore-.5));
    base=mix(base,vec3(.047,.032,.043),powder+.91*(1.-powder)*seam);
    if(FITTED){
      // Root the fold in the open-lid photograph. Colour and gloss travel
      // down with the lid while the eye retains its full contrast behind it.
      vec3 quiet=texture(portrait,frontUV(resting)/vec2(1774.,887.),-.21).rgb;
      float turn=smoothstep(.03,.84,expression.x)*smoothstep(.09,.56,v);
      vec3 lid=mix(quiet,skin*vec3(.71,.563,.547),.89*turn);
      lid*=1.-.19*gauss(v-.33,.117)*turn;
      lid+=vec3(.057,.028,.023)*gauss(v-.58,.26)*turn;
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
      vec3 cap=vec3(bound.xy-vec2(0.,-6.),max(0.,bound.z-1680.))/vec3(73.,99.,107.);
      float reach=length(cap)-1.;
      // Light fades where a lock is leaving the scalp or crossing a
      // darker underlayer. The ends and loose fibres catch the key.
      // Bleached locks still have a dark seam where they touch the
      // scalp. Weave in the base dye before evaluating the colored ends.
      float chalk=smoothstep(.36,.75,min(min(paint[3].r,paint[3].g),paint[3].b));
      float weave=chalk*mix(.33+.67*rootLight,.92,max(0.,style.w));
      weave*=1.-.36*accent*(1.-lightHair);
      float contact=(1.-smoothstep(.01,.25,reach))*smoothstep(1608.,1710.,bound.z);
      base*=1.-contact*mix(.36,.68,smoothstep(.11,.55,value))*(1.-.55*weave);
      float cavity=1.-smoothstep(.06,.44,by);
      base*=mix(.66+.34*strands,1.,cavity);
      base+=vec3(.032,.026,.02)*abs(.5-strands);
      // A second, finer highlight follows the individual strands in
      // each broad lock. Integrate it away under minification.
      float twist=.62*sin(.019*uv.y+.082*uv.x)+1.1*sin(.009*uv.y);
      float line=uv.x*.426+twist;
      float separate=1.-smoothstep(.21,1.39,fwidth(line));
      float fibreId=hash2(vec2(floor(line),floor(uv.x/627.)));
      float striation=sin(6.283185*line)*.5+.5;
      float stray=pow(striation,3.7)*fibreId;
      float streakLight=(stray-.094)*separate;
      float groove=sin(uv.x*.19+sin(uv.y*.021))*.5+.5;
      base*=.91+.16*groove+.3*streakLight;
      base+=vec3(.15,.13,.12)*streakLight*(.58+sheen+.21*rootLight);
      float frizz=smoothstep(.32,.78,tip)*(.34+.66*groove);
      base+=mix(vec3(.129,.115,.109),tint*.24,.42)*frizz*sheen;
      base+=.086*sheen*strands*vec3(1.01,.91,.82)*(.61+.74*glimmer);
      // Pale dyes leave the individual roots dark. Soften the specular
      // response in the middle of the lock and retain fine highlights.
      float bleach=lightHair*(1.-.69*groove);
      float paleWeight=smoothstep(.14,.85,uv.z/256.);
      base*=1.-bleach*.33*(1.-paleWeight*.8)*(1.-weave);
      base+=tint*weave*(.22+.33*fibre+.15*strands+.12*sheen);
      // A red or violet streak on near-black hair needs to keep its
      // color when several fibres land in a single screen pixel.
      float contrast=smoothstep(.23,.73,length(paint[4]-paint[3]));
      base+=paint[4]*contrast*accent*(.16+.16*fibre)*(.56+.44*rootLight)*(1.-.55*chalk);
      base=mix(base,base/(.87+.45*max(max(base.r,base.g),base.b)),lightHair*.68);
      if(marks[3].w==9.){
        // On the pinned cut most of the colour is in the light on
        // the fibres. Keep the crowns of the waves broad and soft.
        float tone=smoothstep(.02,.81,hue);
        float peak=gauss(along+.13+.037*(groove-.5),.15);
        float rise=smoothstep(.0,.21,uv.z/256.);
        float comb=.5+.5*sin(.26*uv.x+1.3*sin(.018*uv.y+.017*uv.x));
        float bank=.68+.276*comb+.38*groove+.69*streakLight;
        // Vary the specular width along a single curl. These finer
        // glints disappear once adjacent fibres share a pixel.
        float silkLine=.63*uv.x+2.2*twist;
        float sparkle=pow(.5+.5*sin(silkLine),5.)*(1.-smoothstep(.66,3.5,fwidth(silkLine)));
        base*=mix(.72,.336,tone)*bank*(.48+.52*rise);
        base*=1.-.38*by;
        base+=mix(vec3(.229,.209,.19),tint*.36,.51)*sparkle*rise*(.54+peak+.29*comb);
        base+=mix(vec3(.026,.021,.024),tint,.178)*bank*peak*(.19+.33*comb+.59*groove);
        base+=vec3(.106,.098,.088)*(peak+.79*sheen)*(.28+.78*groove+.84*streakLight)*rise;
        // The narrow flyaways use their own geometric tangent.
        if(dot(detailCoord,detailCoord)<.09)base+=tint*(.052+.23*peak+.086*groove)*smoothstep(.0,.26,uv.z/256.);
      }
      if(FITTED && marks[3].w==7. && style.w<.5) {
        // A narrow blue sheen follows the combed surface through the twist.
        float sail=exp(-24.*(along-.13)*(along-.13))*sat(dot(normal,key)+.42);
        base+=vec3(.072,.097,.131)*(.16+1.27*sail)*(.5+.63*groove+.72*strands);
      }
      if(marks[3].w==5.) {
        // Long straight locks retain dark lowlights between lifted layers
        // and a deeper root. Keep pale dye out of the shadows below a part.
        float wave=.5+.5*sin(uv.x*.079+1.8*sin(uv.y*.027+uv.x*.015)+.39*sin(uv.x*.26));
        float lift=smoothstep(.032,.52,uv.z/256.);
        float pale=smoothstep(.41,.77,value)*(1.-smoothstep(.23,.61,hue));
        float bank=smoothstep(.15,.94,by);
        base*=mix(.71,.95,lift)*(.83+.22*wave+.092*groove);
        base*=1.-pale*(.104+.092*wave)-bank*.15;
        base=mix(base,base/(.75+.547*max(max(base.r,base.g),base.b)),.87*pale);
        // Toner is cooler at the lifted ends, with a warm root underneath.
        base=mix(base,base*mix(vec3(.72,.57,.433),vec3(1.,.982,1.052),lift),pale);
        base+=pale*tint*(.017+.094*lift)*(.55+strands*.92);
        base*=1.+(groove-.5)*.162+(wave-.5)*.152;
        base/=1.+.46*pale*max(0.,max(max(base.r,base.g),base.b)-.67);
        // Pale locks pick up two narrow reflections along the fibres.
        // Offset the reflected and transmitted highlights with the
        // local bend so they never form a single polished stripe.
        float sep=along+.061*(wave-.51)+.024*(strands-.4);
        float primary=gauss(sep-.092,.139);
        float scatter=gauss(sep+.186,.236);
        float root=smoothstep(1730.,1794.,bound.z);
        float fall=1.-smoothstep(1490.,1637.,bound.z);
        float split=abs(bound.x+19.)*.041;
        float parting=root*(1.-smoothstep(.24,1.86,split));
        float depth=.74+.23*smoothstep(.16,.66,strands)+.1*wave;
        base*=mix(1., depth*(1.-.25*bank-.17*fall-.15*root-.21*parting),pale);
        vec3 reflect=vec3(.88,.92,1.)*primary+tint*scatter*.76;
        base+=reflect*(.08+.11*wave)*(.38+.62*groove)*(.32+.68*lift)*(.4+.6*sat(dot(normal,key)+.19));
        base+=vec3(1.,.86,.78)*(.038+.062*wave)*pow(sheen,2.1)*(.41+.59*groove)*(.56+.44*lift);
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
        float beneath=smoothstep(-42.,33.,bound.y)*smoothstep(1514.,1568.,bound.z);
        ao*=1.-.213*beneath-.086*below;
      }
      if(blend>0.){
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
        base=mix(base,paint[1]*vec3(.87,.76,.71),.16+.44*root);
        base*=vec3(1.+.034*warmth,1.-.051*warmth,1.-.044*warmth)*(1.+.138*grain);
        normal=raised(normal,.041*grain);
      }
      if(scalp) {
         base=characterSkin(base,uv,eye,cornea,glint,scar);
         // The ear casts a short contact shadow on the temple.
         float pinna=gauss(bound.y+17.+.23*(bound.z-1651.),12.)*gauss(bound.z-1651.,28.);
         ao*=1.-.281*pinna*smoothstep(45.,62.,abs(bound.x));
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
      if(scalp&&FITTED)skinFinish(uv,by,scar,base,normal,glossy,hard);
      if(marks[2].w>.5){
         float shimmer=pow(1.-facing,1.71);
         base+=paint[9]*.26*shimmer*(1.-cornea);
         glossy+=.072;
      }
    }else{base=mix(base,vec3(.079,.058,.051),.28);glossy=.016;hard=24.;}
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
    glossy=condition.x;hard=29.+166.*condition.x;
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
  }else if(part==${F.belting}){
    base=belting(uv,by,glossy);hard=39.;
  }else if(part==${F.brushed}){
    base=brushed(uv.xy,by,glossy);hard=65.;
  }else if(part==${F.knit}){
    base=ribbed(uv.xy);hard=16.;glossy=.012;
  }else if(part==${F.welt}){
    base=hideFold(uv,by,glossy); hard=38.;
    if(condition.x>0.)base=abrasion(base,bound);
  }else if(part==${F.fabric}||part==${F.sleeve}){
    base=cutCloth(uv,by);
    glossy=fabric.y; hard=22.+glossy*176.;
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
    vec3 tex=swatch(trouserMap,vec2(1254),uv,by);
    bool race=part==${F.carbon};
    float piping=smoothstep(.088,.264,tex.r-tex.b);
    float zip=smoothstep(.31,.59,tex.g);
    float lightness=dot(tex,vec3(.28,.62,.1));
    vec3 raw=dye(tex,paint[7],race?.18:.205);
    base=mix(raw,tex,.12+zip*.72);
    base=mix(base,paint[8]*(.38+1.11*lightness),piping);
    glossy=(race?.066:.034)+zip*.111;hard=race?49.:29.;
    if(FITTED && race) {
      // Matte carbon panels between the brushed zippers. Control the
      // highlights already in the trousers plate before relighting it.
      float band=smoothstep(.13,.48,lightness);
      base*=1.-(.1+.29*band)*(1.-piping);
      float nap=hideGrain(mix(uv.xy,uv.zw,by)*.64);
      vec3 leather=mix(base,vec3(dot(base,vec3(.24,.68,.08))),.273);
      base=mix(leather*vec3(1.164,.927,.83),base,zip)*(.96*nap+.069);
      glossy*=.312;
    }
  }else if(part==${F.dress}||part==${F.shoe}){
    vec3 tex=part==${F.shoe}?swatch(hide,vec2(1774,887),uv,by):swatch(trouserMap,vec2(1254),uv,by);
    if(part==${F.shoe}){base=mix(tex*.73,dye(tex,paint[12],.138),.72);glossy=.2;hard=58.;}
    else{
      base=dye(tex,paint[7],.208);glossy=.032;hard=26.;
      if(FITTED && fabric.w==7.){
        float x=uv.x*.073;
        float stripe=pow(.5+.5*cos(x*6.283185),12.)*(1.-smoothstep(.22,.7,fwidth(x)));
        base=base*.89+.025*stripe;
      }
    }
  }else if(part==${F.jacket}){
    base=swatch(hide,vec2(1774,887),uv,by);
    glossy=.044;hard=36.;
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
    if(!vex&&part==${F.cloth})base=dye(base,paint[7],.238);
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
    if(!vex)base*=vec3(.816,.732,.728);
    base*=.71+.29*smoothstep(0.,.21,min(st.y,1.-edge));
    float wick=gauss(edge-.77,.114)*gauss(st.y-.49,.391);
    base+=vec3(.127,.113,.096)*smoothstep(.866,.947,st.y+.043*edge);
    base+=vec3(.045,.039,.038)*gauss(st.y+.19*edge-.158,.068);
    glossy=.116+.063*wick;hard=68.;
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
  float wet=0.;
  for(int i=0;i<${WOUNDS};i++)if(wound[i].w>0.){
    vec3 d=rest-wound[i].xyz;
    d.z*=d.z<0.?.52:1.15;
    float radius=length(d)/wound[i].w+noise3d(rest)*.34+noise3d(rest*2.7)*.16;
    wet=max(wet,1.-smoothstep(.72,1.,radius));
  }
  if(lost>.22)wet=1.;
  base=mix(base,mix(vec3(.34,.032,.026),vec3(.16,.004,.021),wet),.94*wet);
  glossy=mix(glossy,.21,wet);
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
  vec3 edge=warm*light(dot(normal,normalize(-right+up*.46-to*.26)),3.6);
  edge+=cool*light(dot(normal,normalize(right+up*.26-to*.24)),3.6);
  float strength=part==${F.lining}?.065:metal?.75:hair?.14:part==${F.ink}?.065:part==${F.rubber}?.085:face?.27:.33;
  if(FITTED && part==${F.cornea})strength=.037;
  if(part==${F.skin}&&!vex){
    float direct=dot(normal,key);
    shade*=.601+.398*smoothstep(-.26,.83,direct);
    shade+=base*vec3(.158,.047,.038)*gauss(direct+.08,.45)*ao;
    float gleam=light(dot(normal,halfWay),9.)*glossy;
    shade+=gleam*ao*mix(vec3(1.,.78,.57),tint,.38)*.57;
    strength=.159+.092*fres;
  }
  if(FITTED&&face){
    // The broad key lights the cheek, a narrower sheen rolls over the
    // nose and lips. Keep some warm bounce in the turning plane.
    float facingKey=dot(normal,key);
    float wrap=gauss(facingKey+.12,.43);
    float cheek=smoothstep(7.,51.,bound.y)*gauss(bound.z-1644.,54.);
    float sheen=.19*light(dot(normal,halfWay),9.);
    shade*=.726+.287*smoothstep(-.39,.89,facingKey);
    shade+=base*vec3(.146,.051,.035)*wrap*ao;
    shade+=.24*sheen*ao*(.23+.77*cheek)*mix(vec3(1.,.75,.61),tint,.44);
    strength=part==${F.face}?.243:.275;
    // Rim light penetrates thin tissue. Keep the colour of the
    // far cheek, with a narrow accent at grazing angles.
    float thin=part==${F.face}?.82:.23;
    shade+=vec3(.213,.044,.021)*thin*wrap*(1.-.53*facing)*ao;
    strength*=(.71+.7*fres)*(1.-.26*lightness);
    if(neck)strength*=.97-.84*smoothstep(-6.,39.,bound.y);
    if(scalp){
      float underside=(1.-smoothstep(1551.,1603.,bound.z))*(1.-smoothstep(-.86,.31,normal.z));
      strength*=1.-.95*underside;
      shade*=1.-.36*underside;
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
    if(pin){
      shade+=bandlight*ao*(.168+.15*fres);
      strength=.66;
    }
    if(hair)strength=.24;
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
  shade+=glint;
  shade+=ao*fixture*(light(dot(normal,bounce),2.)*(.28*base+.19*fres)+glossy*light(dot(r,bounce),10.));
  if(flash.w>0.){
    vec3 d=source-W;
    float d2=dot(d,d);
    vec3 incoming=d*inversesqrt(max(.0001,d2));
    vec3 reflected=flash.rgb*flash.a*mix(.16,1.,smoothstep(cut-.18,cut+.18,W.z));
    float spark=light(dot(normal,normalize(incoming+to)),hard);
    shade+=reflected*ao*((.21+.8*base)*(.21+.79*sat(dot(normal,incoming)))/(.38+1.4*d2)
      +glossy*spark*4./(.8+d2));
  }
  if(insert.x!=0.){
    float gleam=band(r.z,.6-insert.y,.18);
    shade+=mix(warm,cool,step(0.,insert.x))*(.031+.16*gleam)*fres;
  }
  ${finish}
  if(face&&FITTED){
    // Protect the bright side of a face in the muzzle flash without
    // crushing the shadow colour of the other cheek.
    float peak=max(shade.r,max(shade.g,shade.b));
    float above=max(0.,peak-.79);
    shade*=1.-(above-above/(1.+above*5.))/max(.79,peak);
  }
  if(flatColor.a>0.){
    float stripe=smoothstep(.28,.8,sin(106.*W.z+W.x*8.));
    vec3 trace=flatColor.rgb*(.31+fres*2.1+.33*stripe)+vec3(.52,.8,.92)*fres*fres;
    shade=mix(shade,trace,flatColor.a);
  }
  color=vec4(clamp(shade,0.,1.)*alpha,alpha);
}`;
