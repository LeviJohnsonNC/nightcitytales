import { FINISH as F } from "./format";
import { hex, PLAIN, type Colors } from "@/features/play/people/peoplePaint";

const coatings = new WeakMap<Colors, Float32Array>();
export function finishOf(colors: Colors) {
  let value = coatings.get(colors);
  if (!value) {
    value = new Float32Array(
      (["top", "trim", "glow", "metal"] as const).flatMap((key) =>
        hex(colors[key] ?? PLAIN[key]).map((x) => x / 255),
      ),
    );
    coatings.set(colors, value);
  }
  return value;
}

// Wrap worn metal from the equipment atlas around the stationary hull,
// moving optics, fan blades and receivers. Model coordinates precede
// joint motion so neither the serial numbers nor scratches swim.
export const machinery = `
uniform vec3 coatings[4];
vec3 industrial(int id, vec4 uv, float grazing, inout float finish, inout float hard, inout float emission){
  vec3 enamel=coatings[0], accent=coatings[1], lamp=coatings[2];
  if(id==${F.diode}){
    emission=.12;
    return lamp*1.56;
  }
  if(id==${F.iris}){
    finish=.58; hard=129.;
    return vec3(.026,.042,.063)+lamp*(.024+grazing*.44);
  }
  if(id==${F.stencil}){
    float bar=step(.32,fract(floor(uv.x*.51)*.371));
    return mix(vec3(.022,.024,.036),vec3(.93,.9,.77),bar);
  }
  vec2 p=(bound.xy+vec2(.33,.89)*bound.z)*vec2(.0035,.0041);
  vec2 fold=1.-abs(fract(p)*2.-1.);
  vec3 tex=texture(hardware,(vec2(911.,97.)+vec2(246.,60.)*fold)/vec2(1536.,1024.),-.29).rgb;
  float grain=dot(tex,vec3(.28,.58,.14));
  float chip=smoothstep(.41,.67,grain);
  float fray=hash2(floor(vec2(bound.x+bound.z*.32,bound.y-bound.z)*1.47));
  if(id==${F.turbine}){
    finish=.19;hard=94.;
    float weave=cos((bound.x+bound.y)*1.56)*cos((bound.x-bound.y)*1.56);
    return vec3(.208,.228,.274)*(.84+.14*weave)+tex*.18;
  }
  bool dark=id==${F.graphite};
  vec3 paint=dark ? vec3(.115,.129,.152) : id==${F.decal}?accent:enamel;
  float rub=(.74+.86*grain)*(.937+.095*fray);
  finish=dark?.158:.129; hard=dark?77.:51.;
  return mix(paint*rub,coatings[3],chip*mix(.4,.75,fray));
}
`;
