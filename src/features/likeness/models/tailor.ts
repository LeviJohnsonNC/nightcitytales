import { BONES } from "@/features/play/people/bones";
import { bind } from "./hands";

/** Height in millimetres in the bind pose. */
export const TROUSER_TAPER = { thigh: 684, hip: 892 } as const;

/** The neutral mesh was fitted to REST. Sculpt before skinning so current
 * equipment, seated poses and cut limbs all use the same reference axes. */
export const fit = `
uniform vec4 reg[3];
uniform vec4 profileShape;
uniform vec4 relief;
uniform vec4 drape;
uniform vec3 shoulderInset;
uniform float missing[${BONES.length}];
out float lost;

float arch(float x,float center,float width){
 float t=(x-center)/width;
 return exp(-t*t);
}

// Smooth bind-space displacements. Accumulate the derivative with
// each stroke so the normal follows even a crooked bridge or deep orbit.
// The same mapping carries the lid, iris, lip hair and skin attachments.
void form(vec3 p, vec3 centre, vec3 spread, vec3 amount, vec3 scale,
          inout vec3 moved, inout mat3 jac) {
  vec3 q=(p-centre)/spread;
  float w=exp(-dot(q,q));
  vec3 change=(amount+(p-centre)*scale)*w;
  moved+=change;
  jac+=outerProduct(change,-2.*q/spread);
  jac[0].x+=w*scale.x;
  jac[1].y+=w*scale.y;
  jac[2].z+=w*scale.z;
}
vec3 personal(vec3 p,inout vec3 n){
  if(p.z<1480. || p.z>1750. || p.y< -54.) return p;
  float s=sign(p.x);
  mat3 jac=mat3(1.);
  vec3 moved=p;
  form(p,vec3(0.,39.,1584.),vec3(122.,66.,41.),
       vec3(0.,profileShape.x*16.,0.),vec3(profileShape.x*1.3,0.,0.),moved,jac);
  form(p,vec3(0.,66.,1557.),vec3(87.,53.,48.),
       vec3(0.,0.,-106.*profileShape.w),vec3(0.),moved,jac);
  form(p,vec3(0.,36.,1634.),vec3(106.,57.,32.),
       vec3(0.,0.,0.),vec3(profileShape.y*1.22,0.,0.),moved,jac);
  form(p,vec3(s*46.,63.,1639.),vec3(22.,34.,24.),
       vec3(0.,profileShape.z,0.),vec3(0.),moved,jac);
  form(p,vec3(0.,99.,1629.),vec3(24.,38.,20.),
       vec3(relief.y,relief.y*.42,0.),vec3(relief.x,0.,0.),moved,jac);
  form(p,vec3(s*32.,81.,1678.),vec3(24.,24.,9.),
       vec3(0.,1.53*relief.z,relief.z==.55?1.36:-.38*relief.z),vec3(0.),moved,jac);
  form(p,vec3(s*32.,77.,1665.),vec3(19.,22.,13.),
       vec3(0.),vec3(0.,0.,relief.w),moved,jac);
  mat3 cofactor=mat3(cross(jac[1],jac[2]),cross(jac[2],jac[0]),cross(jac[0],jac[1]));
  n=normalize(cofactor*n);
  return moved;
}
vec3 fitTo(vec3 p,float bone, inout vec3 n){
 bool woman=reg[2].z>0.;
 float bulk=reg[2].w;
 float x=abs(p.x);
 float z=p.z;
 if (bone==2.){
    if(FITTED) {
      if(reg[2].y< -1.5) p=personal(p,n);
      return woman ? (p-vec3(0.,0.,1666.))*.976+vec3(0.,0.,1666.) : p;
    }
    // Vex's own casting, including the shallow mouth and brow relief.
    float y=400.+(1666.-z)/.321;
    float front=smoothstep(28.,70.,p.y);
    p.y-=front*arch(y,594.,57.)*arch(x,0.,25.)*.8;
    p.z+=arch(y,361.,19.)*arch(x,32.,23.)*front*.83;
 } else if(bone!=19.){
    float waist=arch(z,1120.,131.);
    float chest=arch(z,1344.,107.);
    float taper=1.-smoothstep(200.,305.,x);
    float body=smoothstep(140.,650.,z)*(1.-smoothstep(1440.,1560.,z));
    float width=body*taper;
    float slim=(bulk>.10 && bulk<.15)?.112:0.;
    if(bone<=1.||bone>=15.){
      p.x*=1.+width*(bulk-slim*waist);
      p.y*=1.+width*(bulk-slim*.8*waist);
      if(woman){
        float curve=arch(z,1318.,76.)*arch(x,75.,64.);
        p.x*=1.-.124*waist-.102*chest+.04*arch(z,899.,71.);
        p.y+=smoothstep(0.,96.,p.y)*(curve*28.+chest*5.);
        p.y*=1.-.081*waist;
      }
      // The rest joint already moved with the wearer's frame. Bring
      // only the outside of the yoke in to meet it. Keep the lapel,
      // fasteners and front of the vest at the intended chest volume.
      float seam=smoothstep(93.,187.,x)*arch(z,1468.,88.)*shoulderInset.y;
      p.x-=sign(p.x)*seam*(shoulderInset.x+.86*bulk*width*x);
      p.y*=1.-seam*(.53*bulk+.063*float(woman));
      // Bring the sides of the vest around a leaner arm. The armhole
      // and its binding use the same fit as the root of the deltoid.
      float opening=smoothstep(98.,162.,x)*arch(z,1415.,86.)*shoulderInset.z;
      p.y-=(p.y+15.)*opening*(.092+.066*float(woman)-.21*bulk);
    } else if(bone>=3.&&bone<=8.){
      // Both halves of a sleeve use this same centre line, even where
      // the baker drops the last zero-weight upper arm influence.
      // Taper the radius through the elbow and ease back to the fixed
      // wrist before a separate cuff, watch or hand needs to meet it.
      if(bone!=5.&&bone!=8.){
        vec3 side=vec3(bone<6.?1.:-1.,1.,1.);
        vec3 q=side*p-1000.*vec3(${bind.foreR.o.join(",")});
        vec3 upper=vec3(${bind.armR.y.join(",")});
        vec3 lower=vec3(${bind.foreR.y.join(",")});
        float d=.5*dot(q,upper+lower);
        vec3 axis=normalize(mix(upper,lower,smoothstep(-73.,72.,d)));
        float scale=(bulk*.51-float(woman)*.119)*(1.-smoothstep(107.,190.,d));
        p+=side*(q-axis*dot(q,axis))*scale;
      }
    } else {
      float scale=1.+(bulk*.58-float(woman)*.1)*smoothstep(195.,655.,z);
      float mid=sign(p.x)*mix(164.,98.,smoothstep(72.,936.,z));
      p.x=mid+(p.x-mid)*scale;
      p.y*=scale;
    }
 }
 return p;
}
// The belt fits the whole pelvis. Each thigh tapers about its own
// centre. Finish the change above the first knee row, before the
// leading bone switches. The welt shares this fit with the fabric.
vec3 trouserFit(vec3 p,float leg,inout vec3 n){
  vec3 hip=fitTo(p,${BONES.indexOf("pelvis")}.,n);
  vec3 offset=fitTo(p,leg,n)-hip;
  const float span=${TROUSER_TAPER.hip - TROUSER_TAPER.thigh}.;
  float u=clamp((${TROUSER_TAPER.hip}.-p.z)/span,0.,1.);
  n.z+=dot(n.xy,offset.xy)*(6.*u*(1.-u)/span);
  n=normalize(n);
  return hip+offset*(u*u*(3.-2.*u));
}
`;
