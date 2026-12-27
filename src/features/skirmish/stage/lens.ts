/** What the glass does: a wave of air going out from a blast, colors coming apart, the edges
 * of the picture smearing toward the middle, and the city's own colors when time slows down.
 *
 * One pass over the finished picture, and only while there is something for it to do. */
import type Phaser from "phaser";
import type { Flight } from "./flight";
import type { Spot } from "./effects";
import type { Point } from "@/engine";

// Real milliseconds, including the pause on a hit.
const HOLD = 94,
  FADE = 292;
const WAVES = ["uWaveA", "uWaveB"] as const;
const FRAGMENT = `
#pragma phaserTemplate(shaderName)
precision highp float;
uniform sampler2D uMainSampler;
uniform vec2 uMiddle;
uniform vec2 uPass;
// Screen direction of impact, exposure, height in CSS pixels.
uniform vec4 uStrike;
uniform float uAspect;
/** How far it is smeared, how far apart the colors are, how dark the corners, how cold. */
uniform vec4 uSmear;
uniform vec4 uWash;
uniform float uSamples;
uniform vec4 uWaveA;
uniform vec4 uWaveB;
varying vec2 outTexCoord;
#pragma phaserTemplate(fragmentHeader)
void main() {
  vec2 uv = outTexCoord;
  vec2 push = vec2(0.0);
  float lift = 0.0;
  for (int i = 0; i < 2; i++) {
    vec4 wave = i == 0 ? uWaveA : uWaveB;
    if (wave.w == 0.0) continue;
    // Lying along the floor, so half as high as it is wide.
    vec2 d = (uv - wave.xy) * vec2(uAspect, 1.7);
    float r = max(length(d), 0.0001);
    float k = (r - wave.z) / (0.05 + wave.z * 0.1);
    float edge = exp(-k * k);
    push -= d / r / vec2(uAspect, 1.7) * edge * wave.w;
    lift += edge * wave.w * 5.0;
  }
  vec2 out_ = uv - uMiddle;
  float far = length(out_ * vec2(uAspect, 1.0));
  vec2 along = out_ * (uSmear.x * far + uSmear.y * (0.25 + far)) + push * 0.5;
  // Let the room streak past the bullet. Hold its tip sharp.
  along += uPass * smoothstep(0.045, 0.42, far);
  vec3 sum = vec3(0.0), much = vec3(0.0);
  // A different place to start from at every pixel, so that a smear is a smear and not a
  // row of copies.
  float start = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))));
  for (int i = 0; i < 8; i++) {
    if (float(i) >= uSamples) break;
    float t = (float(i) + start) / uSamples;
    // Red comes in nearest the middle and blue furthest out.
    vec3 w = max(vec3(0.02), 1.0 - abs(vec3(t) - vec3(0.2, 0.5, 0.8)) * 3.0);
    vec3 seen = boundedSampler(uMainSampler, uv + push + along * (t - 0.5)).rgb;
    sum += seen * w;
    much += w;
  }
  vec3 color = sum / much;
  float light = dot(color, vec3(0.3, 0.55, 0.15));
  vec3 cold = mix(vec3(0.0, 0.055, 0.1), vec3(0.62, 0.98, 1.0), smoothstep(0.0, 0.75, light));
  cold = mix(cold, vec3(1.0, 0.42, 0.78), smoothstep(0.1, 0.5, color.r - max(color.g, color.b) * 0.9));
  color = mix(color, cold * (0.3 + light * 1.1) + color * 0.35, uSmear.w);
  color = mix(color, light * uWash.rgb * 1.7 + color * 0.15, uWash.a);
  color *= 1.0 - uSmear.z * smoothstep(0.28, 0.95, far);
  color += lift * color * 1.5 + max(0.0, lift) * 0.05;
  vec4 still = boundedSampler(uMainSampler,uv);
  if (uStrike.z>0.0) {
    // A single inked impression of the actual impact, registered to the
    // direction of the shot. Peel the color back from the edges first.
    vec2 d = out_ * vec2(uAspect,1.0);
    vec2 axis = uStrike.xy;
    vec2 page = vec2(dot(d,axis),dot(d,vec2(-axis.y,axis.x)));
    vec2 px = axis * vec2(1.0/uAspect,1.0) / uStrike.w;
    vec3 luma = vec3(0.29,0.58,0.13);
    float tone = dot(still.rgb,luma);
    float front = dot(boundedSampler(uMainSampler,uv-2.7*px).rgb,luma);
    float back = dot(boundedSampler(uMainSampler,uv+3.5*px).rgb,luma);
    float rim = smoothstep(0.09,0.31,max(front,back)-tone);
    float pitch = dot(page,vec2(0.27,0.96))*uStrike.w;
    float hatch = smoothstep(0.32,0.46,abs(fract(pitch*0.23)-0.5));
    float ink = tone * (0.93+start*0.14) - hatch*0.038;
    vec3 print = mix(vec3(0.007,0.01,0.044),vec3(0.018,0.15,0.23),smoothstep(0.10,0.24,ink));
    print = mix(print, vec3(0.05,0.39,0.54),smoothstep(0.32,0.39,ink));
    print = mix(print,vec3(0.73,0.97,1.0),smoothstep(0.48,0.58,ink));
    print = mix(print,vec3(1.0,0.41,0.12),smoothstep(0.18,0.39,still.r-still.b)*smoothstep(0.23,0.56,tone));
    print += rim * (front>back ? vec3(0.04,0.89,1.0) : vec3(1.0,0.22,0.08));
    float weight = uStrike.z * (1.0 - smoothstep(0.16,0.82,length(page*vec2(0.85,1.55))));
    color = mix(color,print,weight);
  }
  gl_FragColor = vec4(color, still.a);
}`;

type Controller = Phaser.Filters.Controller & { lens?: Lens };
/** What the glass is asked for. All of it goes back to nothing by itself. */
export type Glass = { smear: number; split: number; dark: number; cold: number };
const CLEAR: Glass = { smear: 0, split: 0, dark: 0, cold: 0 };

export class Lens {
  private readonly now: Glass = { ...CLEAR };
  private want: Glass = { ...CLEAR };
  private wash: [number, number, number, number] = [1, 0.2, 0.2, 0];
  private waves: { at: Point; up: number; age: number; ms: number; far: number; power: number }[] =
    [];
  private middle = { x: 0.5, y: 0.5 };
  private on: Controller | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly toScreen: (at: Point, up: number) => Point,
    private readonly calm: () => boolean,
  ) {}

  /** Hold it like this until told otherwise. */
  set(glass: Partial<Glass>) {
    this.want = { ...CLEAR, ...glass };
  }
  /** All at once, and then back to whatever it is being held at. */
  hit(glass: Partial<Glass>) {
    for (const key of Object.keys(glass) as (keyof Glass)[])
      this.now[key] = Math.max(this.now[key], glass[key]!);
  }
  tint(r: number, g: number, b: number, much: number) {
    this.wash = [r, g, b, much];
  }
  /** Air going out from a spot in the room, `far` metres. */
  wave(at: Point, up: number, far: number, power: number, ms: number) {
    this.waves = [...this.waves.slice(1 - WAVES.length), { at, up, far, power, ms, age: 0 }];
  }
  /** Where the smearing is toward. */
  look(at: Point | null, size: { width: number; height: number }) {
    if (!at) return;
    // Never off the edge of the picture, or whoever is still in it is left in the dark.
    const within = (n: number) => Math.max(0.24, Math.min(0.76, n));
    this.middle = { x: within(at.x / size.width), y: within(1 - at.y / size.height) };
  }
  private strike: { way: Point; age: number } | null = null;
  finish(way: Point) {
    this.strike ??= { way, age: 0 };
  }
  private motion: { at: Point; way: Point; amount: number } | null = null;
  /** A single exposure in the direction of travel. */
  pan(at: Point, way: Point, amount: number) {
    this.motion = { at, way, amount };
  }
  private pass: { from: Spot; to: Spot; flight: Flight } | null = null;
  follow(from: Spot, to: Spot, flight: Flight) {
    this.pass = { from, to, flight };
  }
  private uniforms: { name: string; value: number | number[] }[] = [];
  step(
    ms: number,
    size: { width: number; height: number },
    scale: number,
    lean = false,
    hurry = false,
  ) {
    for (const key of Object.keys(this.now) as (keyof Glass)[])
      this.now[key] += (this.want[key] - this.now[key]) * (1 - Math.exp(-ms / 130));
    this.wash[3] *= Math.exp(-ms / 170);
    this.waves = this.waves.filter((w) => (w.age += ms) < w.ms);
    if (this.pass?.flight.t === 1 || this.calm()) this.pass = null;
    if (this.strike && (hurry || this.calm() || (this.strike.age += ms) >= HOLD + FADE))
      this.strike = null;
    const motion = this.motion;
    this.motion = null;
    const busy =
      !this.calm() &&
      (!!this.strike ||
        !!motion ||
        !!this.pass ||
        this.waves.length > 0 ||
        this.wash[3] > 0.01 ||
        Object.values(this.now).some((v) => Math.abs(v) > 0.008));
    this.fit(busy);
    if (!busy) return;
    const { smear, split, dark, cold } = this.now;
    let pass = [0, 0];
    if (motion) {
      const { at, way, amount } = motion;
      this.look(this.toScreen(at, 1.02), size);
      const span = amount * Math.min(lean ? 19 : 48, size.width * 0.068);
      pass = [(way.x * span) / size.width, (-way.y * span) / size.height];
    } else if (this.pass) {
      const { from, to, flight } = this.pass;
      const a = this.toScreen(from, from.z),
        b = this.toScreen(to, to.z);
      const dx = b.x - a.x,
        dy = b.y - a.y;
      this.look({ x: a.x + dx * flight.head, y: a.y + dy * flight.head }, size);
      const peak = Math.sin(Math.PI * flight.pan);
      const distance = Math.max(1, Math.hypot(dx, dy));
      const streak = Math.min(lean ? 14 : 42, distance * 0.038) * peak;
      pass = [((dx / distance) * streak) / size.width, ((-dy / distance) * streak) / size.height];
    }
    const strike = this.strike;
    this.uniforms = [
      {
        name: "uStrike",
        value: strike
          ? [
              strike.way.x,
              -strike.way.y,
              1 - Math.max(0, (strike.age - HOLD) / FADE) ** 0.7,
              size.height,
            ]
          : [0, 0, 0, 1],
      },
      { name: "uPass", value: pass },
      { name: "uSamples", value: lean ? 3 : 8 },
      { name: "uMiddle", value: [this.middle.x, this.middle.y] },
      { name: "uAspect", value: size.width / size.height },
      { name: "uSmear", value: [smear, split, dark, cold] },
      { name: "uWash", value: this.wash },
      ...WAVES.map((name, i) => {
        const w = this.waves[i];
        if (!w) return { name, value: [0, 0, 1, 0] };
        const t = w.age / w.ms;
        const p = this.toScreen(w.at, w.up);
        const out = (1 - (1 - t) ** 2.4) * w.far * 1.2247 * scale;
        return {
          name,
          value: [
            p.x / size.width,
            1 - p.y / size.height,
            out / size.height,
            w.power * (1 - t) ** 1.6,
          ],
        };
      }),
    ];
  }
  private fit(busy: boolean) {
    const camera = this.scene.cameras.main;
    if (!busy) {
      if (this.on) camera.filters.internal.remove(this.on);
      this.on = null;
      return;
    }
    if (this.on) return;
    const made = glass(this.scene, camera);
    if (!made) return;
    made.lens = this;
    this.on = made;
    camera.filters.internal.add(made);
  }
  read() {
    return this.uniforms;
  }
}

const NODE = "SkirmishLens";
/** The board brings the drawing library with it, so this asks the scene for it rather than
 * loading it a second time. */
function glass(scene: Phaser.Scene, camera: Phaser.Cameras.Scene2D.Camera): Controller | null {
  const { renderer } = scene;
  if (!("renderNodes" in renderer)) return null;
  const nodes = renderer.renderNodes;
  const first = camera.filters.internal.addBarrel(1);
  camera.filters.internal.remove(first);
  // Everything the library's own filters are made of, reached through one of them.
  const Barrel = first.constructor as new (camera: Phaser.Cameras.Scene2D.Camera) => Controller;
  try {
    if (!nodes.getNode(NODE)) {
      const barrel = nodes.getNode("FilterBarrel")!;
      const Shader = Object.getPrototypeOf(Object.getPrototypeOf(barrel))
        .constructor as typeof Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader;
      const node = new Shader(NODE, nodes, undefined, FRAGMENT);
      node.setupUniforms = (controller: Controller) => {
        for (const { name, value } of controller.lens?.read() ?? [])
          node.programManager.setUniform(name, value);
      };
      nodes.addNode(NODE, node);
    }
  } catch {
    return null;
  }
  const made = new Barrel(camera);
  made.renderNode = NODE;
  return made;
}
