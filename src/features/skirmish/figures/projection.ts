/** The tiny projections are props in the hand pose. Their coordinates
 * are metres in the same frame as the actor, including in the mirror. */
import { add, at, dot, mix, mul, sub, type V } from "@/features/play/people/frames";
import type { Bones } from "@/features/play/people/bones";
import { hold, idleBeat } from "./acting";
import type { Bearing } from "./bearing";
import { roleAtRest } from "../../likeness/performance/roles";
import { keyPanel, phantomKeys } from "../../likeness/performance/keys";

export function projectionOf(b: Bones, p: Bearing, seconds: number, index = 1) {
  if (p.role !== "netrunner" && p.role !== "media") return;
  const { cycle, free } = idleBeat(p, seconds, false);
  const keys = phantomKeys(p);
  const opacity = free * (keys ? hold(cycle, 2.46, 4.36, 0.21) : hold(cycle, 2.29, 4.28, 0.33));
  if (!opacity) return;
  if (keys) return { ...keyPanel(b, index), opacity, cycle, finder: false };
  const finder = p.role === "media";
  const { handR, handL } = b;
  const centre = finder
    ? add(mix(handL.o, handR.o, 0.5), [0, 0.061, 0.077])
    : add(handL.o, [0.113, 0.064, 0.113]);
  // Fit the lit corners between the raised index fingers. Visitors keep their original spacing.
  const span = roleAtRest(p) === "media" ? 0.375 : 0.301;
  const across: V = finder ? mul(sub(handR.o, handL.o), span) : [0.137, 0.009, -0.006];
  const up: V = finder ? [0, 0.004, 0.069] : [0, 0.067, 0.057];
  // The palm drives the lit key. A closed frame has no cursor.
  const tap = sub(at(handR, [0, 0.137, -0.016]), centre);
  return {
    centre,
    across,
    up,
    opacity,
    contact: 1,
    finder,
    cycle,
    cursor: finder
      ? ([0, 0] as const)
      : ([dot(tap, across) / dot(across, across), dot(tap, up) / dot(up, up)] as const),
  };
}
export type Projection = NonNullable<ReturnType<typeof projectionOf>>;

// One transparent quad. The normal depth test lets the fingers,
// sleeves and furniture interrupt the light.
export const panelVertex = `#version 300 es
uniform mat4 view;
uniform vec3 centre, across, up;
out vec2 uv;
void main(){
  uv=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  gl_Position=view*vec4(centre+uv.x*across+uv.y*up,1.);
}`;
export const panelFragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform vec4 state;
uniform bool finder;
uniform float contact;
out vec4 color;
float box(vec2 p,vec2 r){vec2 v=abs(p)-r;return max(v.x,v.y);}
void main(){
  vec2 q=vec2(uv.x,uv.y*.57);
  vec2 a=abs(q);
  float aa=max(.004,max(fwidth(q.x),fwidth(q.y))*.66);
  float t=state.x;
  float frame=box(q,vec2(.953,.522));
  float glass=1.-smoothstep(-aa,aa,frame);
  float edge=1.-smoothstep(.006,.01+aa,abs(frame));
  float corner=step(.78,a.x)*step(.41,a.y);
  float ink=edge*(.16+.84*corner), accent=0.;
  if(finder){
    // Four broken corners and a brief focus lock. Leave the face clear.
    float lock=smoothstep(2.56,3.16,t);
    float lens=box(q,vec2(.37,.275)*(1.19-.32*lock));
    ink+=.8*(1.-smoothstep(.006,.011+aa,abs(lens)))*
      step(.61,min(a.x/.37,a.y/.275)/(1.19-.32*lock));
    ink+=.6*step(abs(min(a.x,a.y)),aa+.006)*smoothstep(.37,.42,length(q))*glass;
    accent=step(3.12,t)*(1.-smoothstep(.021,.028+aa,length(q-vec2(.82,.425))));
    glass*=.042;
  }else{
    vec2 cell=q*vec2(5.,4.2)+vec2(4.5,1.5);
    cell.x+=.14*(floor(cell.y)-1.);
    vec2 key=fract(cell)-.5;
    float inside=step(a.x,.91)*step(a.y,.352);
    float cap=box(key,vec2(.409,.385));
    float line=1.-smoothstep(.025,.044+aa*5.,abs(cap));
    float scan=1.-smoothstep(0.,.08,abs(uv.x-fract(t*.85)*2.+1.));
    float glyph=step(abs(key.y+.04),.082)*step(abs(key.x),.095+.11*fract(floor(cell.x)*.425));
    ink+=inside*(line*.39+.38*glyph+(.073+.28*scan)*step(cap,0.));
    ink+=step(abs(q.y-.433),.015+aa*.3)*step(q.x,.12)*step(-.86,q.x);
    ink+=step(abs(q.y+.435),.018)*step(a.x,.86)*step(.29,fract(q.x*11.));
    vec2 focus=vec2(state.z,state.w*.57);
    float distanceToKey=length(q-focus);
    accent=exp(-distanceToKey*10.)*(.91+.28*sin(11.*t));
    accent+=.49*step(0.,-cap)*inside*(1.-smoothstep(.055,.12,distanceToKey));
    accent*=contact;
    accent+=step(abs(q.y-.433),.019)*step(.67,q.x)*step(q.x,.85);
    glass*=.35;
  }
  float hot=clamp(ink,0.,1.);
  vec3 rgb=vec3(.015,.095,.16)*glass+vec3(.15,.91,1.)*hot+vec3(1.,.47,.15)*accent;
  float alpha=clamp(glass+hot+accent,0.,1.);
  color=vec4(min(rgb,vec3(alpha)),alpha)*state.y;
}`;
