import { BONES } from "@/features/play/people/bones";
import { FINISH as F } from "../models/format";
import { bind } from "../models/hands";

// Compiled only for Echo's second, dedicated canvas. Work in the moving
// prop frame so the correction stays attached through recoil and a full
// turntable orbit. Coordinates follow the rig and the sculpt in rifle.ts.
export const comb = `
  if (!rigid && contact.z>.99 && (material.z==${F.strand}. || material.z==${F.hair}. || material.z==${F.head}.)){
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
    if(material.z==${F.head}.){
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
