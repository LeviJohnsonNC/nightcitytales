import { BONES } from "@/features/play/people/bones";
import { FINISH as F } from "../models/format";
import { bind } from "../models/hands";

// A deeply flexed, unloaded arm was swelling like a maximal contraction.
// Ease the inner contour and keep a continuous line into the deltoid.
// The wrist, elbow point and armhole seam stay in place.
export const relaxed = `
  if (!rigid && material.z==${F.skin}. && (limb||cap) && p.x>0.){
    mat4 arm=skin[${BONES.indexOf("armR")}];
    vec3 axis=mat3(arm)*vec3(${bind.armR.y.join(",")});
    vec3 lower=mat3(skin[${BONES.indexOf("foreR")}])*vec3(${bind.foreR.y.join(",")});
    vec3 offset=world.xyz-(arm*vec4(${bind.armR.o.join(",")},1.)).xyz;
    float d=dot(offset,axis);
    vec3 r=offset-axis*d;
    float reach=smoothstep(.2,1.1,1.-dot(axis,lower));
    float u=(d-.158)/.063;
    float band=exp(-u*u)*smoothstep(.044,.114,d)*(1.-smoothstep(.204,.266,d));
    float inner=smoothstep(-.03,.04,dot(lower,r));
    float sleeve=cap?smoothstep(.0,.62,joints.z):1.;
    float pull=(.047+(.053+.112*inner)*reach)*band*sleeve;
    if (joints.x==${BONES.indexOf("armR")}. || cap) {
      world.xyz-=r*pull;
      N=normalize(N-2.*u*length(r)/.063*pull*axis);
    }
  }
`;

// Compiled only for Echo's second, dedicated canvas. Work in the moving
// prop frame so the correction stays attached through recoil and a full
// turntable orbit. Coordinates follow the rig and the sculpt in rifle.ts.
export const comb = `
  bool pad=(material.z==${F.skin}. || material.z==${F.nail}.) && flex.x>=0. && flex.x<8.;
  if (!rigid && contact.z>.99 && (pad || material.z==${F.strand}. || material.z==${F.hair}. || material.z==${F.head}.)){
    mat4 prop=skin[${BONES.indexOf("grip")}];
    vec3 pivot=(prop*vec4(${bind.grip.o.join(",")},1.)).xyz;
    vec3 across=mat3(prop)*vec3(${bind.grip.x.join(",")});
    vec3 alongBarrel=mat3(prop)*vec3(${bind.grip.y.join(",")});
    vec3 upBarrel=mat3(prop)*vec3(${bind.grip.z.join(",")});
    vec3 q=transpose(mat3(across,alongBarrel,upBarrel))*(world.xyz-pivot);
    float edge=smoothstep(-.122,-.107,q.y);
    float top=.070+.012*edge;
    float width=.021+.006*edge;
    float rear=smoothstep(-.404,-.312,q.y)*(1.-smoothstep(-.042,.046,q.y));
    float rise=smoothstep(-.095,-.015,q.z);
    float side=smoothstep(-.074,-.024,q.x);
    if (pad) {
      // Fit the phalanges beyond the palm seam. The finger coordinate
      // is normalised along each digit by the existing mesh baker.
      float u=joints.z;
      float roll=smoothstep(.01,.52,u);
      float tip=smoothstep(.48,.95,u);
      if (flex.x<.5) {
        // The index rides outside the body during the lift, then
        // rounds the guard as the other fingers continue to bear weight.
        float open=smoothstep(.55,.94,hand[0].x);
        float curl=smoothstep(.07,.59,u);
        float travel=smoothstep(.46,.97,u);
        float acrossPad=(.007+.022*travel)*open+.009*(1.-tip);
        float alongPad=mix(.026+.006*tip,.003,open);
        float upPad=mix(-.009-.002*tip,.004,open);
        world.xyz+=curl*(across*acrossPad+alongBarrel*alongPad+upBarrel*upPad);
      } else if (flex.x<3.5) {
        float slide=.022-.006*flex.x;
        float bend=smoothstep(.13,.57,u)*(1.-.51*tip);
        world.xyz+=alongBarrel*slide*bend-.007*across*tip;
        world.xyz-=upBarrel*(.010-.002*flex.x)*roll;
      } else {
        float acrossPad=flex.x==4.?.004: flex.x==5.?.002: -.004;
        world.xyz+=roll*(across*(acrossPad+.003*tip)-upBarrel*.004);
      }
    }else if(material.z==${F.head}.){
      // Small amount of give below the zygoma. Keep the socket fixed.
      float pressure=rear*rise*(1.-smoothstep(top+.001,top+.02,q.z));
      float pinch=q.x+width+.001;
      float give=.5*(pinch+sqrt(pinch*pinch+.000012));
      world.xyz-=across*(give*pressure*side);
      N=normalize(mix(N,across,.43*pressure*side));
    }else{
      // Lift the loose ends onto the comb. Ease into the bend over
      // several centimetres so a whole lock curves over its edge.
      float lift=top+.003+.004*sin(165.*q.y)-q.z;
      lift=.5*(lift+sqrt(lift*lift+.00038));
      float bend=rear*rise*side;
      world.xyz+=bend*lift*(upBarrel-.242*alongBarrel+.258*across);
    }
  }
`;
