import { planOf, type HomeRoom } from "@/engine/homeRoom";
import { skyOf } from "./lamps";
import type { V3 } from "./view";
/** A slow pass and a pause between flights. The projectors on the
 * cutaway and on the figure use the same crossing in room metres. */
export function traffic(seconds: number, width: number, still: boolean) {
  if (still) return { flight: [-2, 0, 1, 0] as const, x: -100 };
  const phase = seconds % 30;
  const out = phase < 15;
  const t = phase % 15;
  const d = out ? 1 : -1;
  const u = ((t - 1) / 6.6) * 1.3 - 0.15;
  const x = out ? u : 1 - u;
  const y = (out ? 0.3 : 0.18) - 0.085 * u + 0.023 * Math.sin(u * 4);
  return { flight: [x, y, d, 1] as const, x: x * width };
}

export function crossingAt(home: HomeRoom, at: V3, lightX: number, day: boolean) {
  const way = skyOf(day).window.way;
  const t = (planOf(home.plan).depth - at[1]) / way[1];
  const gap = Math.abs(at[0] + t * way[0] - lightX);
  const k = Math.max(0, 1 - gap / (1.18 + 0.06 * t));
  return k * k * (3 - 2 * k);
}

export const OUTSIDE = `
// Direction, location and timing are shared by the exterior, glass and
// admitted light. The panes use the same shadow map as the skylight.
uniform mat4 uBack, uFrom; uniform sampler2DShadow uMap;
uniform vec3 uWay0; uniform vec4 uFlight; uniform float uSweep;
vec3 airLane(vec3 c,vec2 uv,vec2 delta){
  if(uFlight.w<0.5)return c;
  if(abs(delta.x)<.17&&abs(delta.y)<.07){
    float bank=.06+.065*sin(uFlight.x*4.0);
    vec2 p=delta*29.0;p.y+=p.x*bank;
    // Tapered pressure hull, smoked wraparound canopy and a pair of
    // articulated duct housings. The bank reveals the belly on the turn.
    float top=-.155+max(0.0,.29*(p.x-.34));
    float belly=.16-.069*p.x+bank*.14;
    float hull=max(max(-.72-p.x,p.x-.93),max(top-p.y,p.y-belly));
    hull=max(hull,max(p.y+.48*p.x-.46,-p.x-.8*p.y-.78));
    float cabin=max(abs(p.y+.18)-.115,abs(p.x-.08)+max(0.,-.10-p.y)*1.45-.595);
    float tail=max(abs(p.x-.43*p.y+.61)-.095,abs(p.y+.21)-.225);
    float plane=min(hull,tail);
    vec3 body=mix(vec3(.018,.025,.051),vec3(.19,.25,.31),smoothstep(-.02,.16,-p.y));
    if(p.y<-.03&&p.y>-.055)body=vec3(.46,.23,.115);
    if(tail<.0)body=mix(vec3(.08,.12,.19),vec3(.94,.35,.035),step(p.y,-.34));
    if(cabin<.01)body=mix(vec3(.04,.095,.14),vec3(.26,.72,.88),smoothstep(.1,.32,-p.y));
    if(cabin<.0&&abs(p.x-.014)<.029)body*=.25;
    float pod=max(abs(p.x+.36)-.43,abs(p.y-.077)-.082+.061*(p.x+.36));
    if(pod<.0)body=p.y>.07?vec3(.024,.028,.068):vec3(.23,.32,.43);
    if(abs(p.y-.097)<.025&&abs(p.x+.47)<.19)body=vec3(.095,.73,.97);
    c=mix(c,body,(1.0-smoothstep(-.014,.047,min(min(plane,cabin),pod)))*.97);
    float jet=length((p+vec2(.78,-.05))*vec2(.43,1));
    float trail=max(0.0,1.0+min(0.0,p.x+.9)*.27)*step(p.x,-.79);
    float plume=abs(abs(p.y-.04)-.077);
    c+=vec3(.08,.64,.92)*(.91*exp(-jet*4.6)+trail*trail*.62*exp(-plume*24.0));
    c+=vec3(1,.82,.52)*1.32*exp(-10.0*length(p-vec2(.82,.014)));
    c+=vec3(.98,.065,.02)*(.82+.17*sin(4.0*uTime))*exp(-11.0*length(p-vec2(-.77,-.36)));
    float beam=max(0.0,p.x-.83);
    c+=vec3(.83,.92,1)*step(.83,p.x)*exp(-abs(p.y-.095*beam)/(.033+.092*beam)-beam*.91)*.48;
  }
  // Small navigation lights in the more distant lanes.
  for(int i=0;i<2;i++){
    float dir=i==0?1.0:-1.0;
    float x=fract(uTime*(.037+float(i)*.012)+float(i)*.34)*1.25-.13;
    vec2 p=uv-vec2(i==0?x:1.0-x,.12+float(i)*.23+x*.088);
    if(abs(p.y)>.015)continue;
    float fleck=max(0.0,1.0-length(p*vec2(230.0,250.0)));
    c+=mix(vec3(1.0,.19,.075),vec3(.3,.72,1.),float(i))*(fleck+.35*max(0.,1.0-length((p+vec2(dir*.006,0.))*vec2(114.,685.))));
  }
  return c;
}
vec3 glazing(vec3 c,vec3 at,vec2 city){
  // One vehicle crossing the back of the room, in metres. Repeating
  // the wallpaper coordinates put the same vehicle at every window.
  if(at.y>uPaneAt) c=airLane(c,city,vec2((at.x-uSweep)*uFlight.z,1.96-at.z-uFlight.y)*.104);
  if(uDay>.5)return c;
  // Water runs down a track on the glass, never over furniture in front.
  vec2 p=vec2(at.x+at.y,at.z);
  float line=floor(p.x*29.0);
  float n=hash(vec2(line,3.13));
  float t=uTime*(.14+.29*n)+n*21.16;
  float dx=fract(p.x*29.0)-.5+.16*sin(p.y*8.0+n*20.0);
  float y=fract(p.y*.89+t)-.12;
  float bead=smoothstep(.26,.86,n)*(1.0-smoothstep(.03,.26,length(vec2(dx,y*22.0))));
  float wake=(1.0-smoothstep(.01,.11,abs(dx)))*max(0.,1.0-y*3.9)*step(.0,y)*step(.36,n);
  c+=vec3(.48,.77,1.0)*(bead*.61+wake*.24);
  return c;
}
vec3 through(vec3 c,vec3 at,vec2 pixel){
  if(uPanes==0||at.z<0.0||uFlight.w<.5)return c;
  // Headlights pan along the pavement and a few dust motes catch the
  // daylight. Reuse the fixed first sample of the window's shadow map.
  if(uDay<.5 && uSweep< -2.0)return c;
  float t=(uPaneAt-at.y)/uWay0.y;
  vec3 hit=at+t*uWay0;
  if(t<0.0||hit.z>2.8)return c;
  float lamp=1.0-smoothstep(.0,1.18+.06*t,abs(hit.x-uSweep));
  if(uDay<.5&&lamp<.003)return c;
  float admitted=aperture(hit,.026+.01*t,t);
  if(admitted<.003)return c;
  vec3 q=(uFrom*vec4(at,1.0)).xyz*.5+.5;
  admitted*=texture(uMap,vec3(q.xy,q.z-.0021));
  if(uDay<.5){
    float rail=.5+.5*cos(7.8*hit.z-1.3*hit.x);
    return c+admitted*lamp*(.15+.055*rail)*vec3(.58,.89,1.0)*(1.0-c);
  }
  vec2 p=(pixel+uPan*.19)/33.0;
  p.y-=uTime*.145;p.x+=.17*sin(.7*uTime+p.y*.4);
  vec2 cell=floor(p);float alpha=hash(cell);
  vec2 pt=fract(p)-.25-.5*vec2(hash(cell+31.),hash(cell+18.));
  float speck=step(.55,alpha)*(1.0-smoothstep(0.0,.065,length(pt)))*(.51+.49*sin(uTime*1.7+alpha*40.0));
  return c+admitted*(vec3(1.,.88,.52)*speck*.58-c*lamp*.15);
}`;
