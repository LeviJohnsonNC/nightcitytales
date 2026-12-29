import { BONES } from "@/features/play/people/bones";
import { FINISH as F } from "./format";
import { SECTORS } from "./fringe";
import { bind } from "./hands";

// The same jaw moves the fitted collar and shades the cloth beneath it.
// Evaluate these soft contacts at the posed vertices, in the existing
// occlusion channel. Leave the silhouette pass and machines alone.
export const contacts = `
uniform bool flatPass;
uniform vec3 key;
uniform vec4 fringe[${SECTORS / 4}];

float chinHeight(){return 1.548+.0028*reg[2].z-.096*profileShape.w;}
float lockHeight(int sector){
  int i=sector%${SECTORS};
  return fringe[i/4][i%4];
}
float fringeShade(vec3 p){
  vec3 local=p-vec3(0.,-2.,1666.);
  vec3 sun=transpose(mat3(skin[${BONES.indexOf("head")}]))*key;
  // A little light can reach under the edge when the head turns.
  vec2 q=local.xy+sun.xy*12.;
  q.x*=style.w<0.?-1.17:1.17;
  float arc=fract(1.+atan(q.x,q.y+.001)*.15915494)*${SECTORS}.;
  int i=int(arc);
  float h=mix(lockHeight(i),lockHeight(i+1),smoothstep(0.,1.,fract(arc)));
  // A single long lock at the temple cannot black out the eye.
  h=max(h, -32.+71.*smoothstep(37.,70.,q.y));
  float gap=h-local.z;
  float shade=(1.-smoothstep(-6.,33.,gap))*(1.-smoothstep(83.,116.,h));
  return shade*(.165+.158*smoothstep(-.44,.91,sun.z))*smoothstep(-58.,24.,local.z);
}
float jawShade(vec3 point){
  const int joint=${BONES.indexOf("head")};
  mat4 head=skin[joint];
  vec3 pivot=(head*vec4(0.,.047,chinHeight(),1.)).xyz;
  vec3 delta=point-pivot;
  // Trace a short distance towards the key, in the moving head frame.
  float gap=max(0.,-dot(delta,head[2].xyz));
  vec3 q=transpose(mat3(head))*(delta+key*min(.054,gap*.48));
  float edge=length(q.xy*vec2(10.55,12.4));
  float under=(1.-smoothstep(.47,1.47,edge))*(1.-smoothstep(.015,.151,gap));
  return (1.-missing[joint])*under*smoothstep(-.042,.007,-q.z);
}
// Estimate contact along each palm in the actual posed frame. Vertex
// shading falls off before the hand clears the clothes. No shadow pass,
// and no hand print left on a raised guard or a missing limb.
float palmShade(vec3 point,int joint,vec3 wrist,vec3 axis){
  mat4 m=skin[joint];
  vec3 delta=point-(m*vec4(wrist,1.)).xyz;
  vec3 down=mat3(m)*axis;
  float reach=dot(delta,down);
  vec3 nearHand=delta-down*clamp(reach,.006,.155);
  float fade=1.-smoothstep(.027,.127,length(nearHand));
  return (1.-missing[joint])*fade*(.71-.23*smoothstep(.063,.18,reach));
}

float contactLight(vec3 point, vec3 local, int joint, int part){
  if(part==${F.head}||part==${F.face})
    return local.z>1607.?1.-fringeShade(local):1.;
  float shade=1.;
  if(part==${F.neck}||(joint==${BONES.indexOf("chest")} && local.z>1380.))
    shade-=(part==${F.neck}?.33:.54)*jawShade(point);
  bool cloth=(joint<2 || joint==${BONES.indexOf("thighR")} || joint==${BONES.indexOf("thighL")})
             && local.z>590. && local.z<1470.;
  bool prop=joint==${BONES.indexOf("grip")};
  vec2 hold=max(handle,vec2(contact.x,contact.y+contact.z));
  if(cloth||prop){
    float right=palmShade(point,${BONES.indexOf("handR")},vec3(${bind.handR.o.join(",")}),handPlane[0][1]);
    float left=palmShade(point,${BONES.indexOf("handL")},vec3(${bind.handL.o.join(",")}),handPlane[1][1]);
    // Only the gripping hands shade a prop, including a supporting palm.
    float reach=prop?.73*max(hold.x*right,hold.y*left):max(right,left);
    shade*=1.-reach;
  }
  if(joint==${BONES.indexOf("handR")}||joint==${BONES.indexOf("handL")}){
    // The inside of the fingers darkens around a held grip. Evaluate
    // against its actual axis, independent of the camera and wrist roll.
    mat4 grip=skin[${BONES.indexOf("grip")}];
    vec3 base=(grip*vec4(${bind.grip.o.join(",")},1.)).xyz;
    vec3 q=transpose(mat3(grip))*(point-base);
    bool right=joint==${BONES.indexOf("handR")};
    float closeness=right?hold.x:hold.y;
    float barrel=length(q.xz-vec2(0.,.018));
    float handleGap=length(q.xy-vec2(0.,.24*q.z));
    float d=mix(handleGap,barrel,right?handle.x:max(contact.z,handle.y));
    shade*=1.-.38*closeness*(1.-smoothstep(.012,.068,d));
  }
  if(joint==${BONES.indexOf("footR")}||joint==${BONES.indexOf("footL")})
    shade*=.58+.42*smoothstep(.006,.103,point.z);
  return shade;
}
`;
