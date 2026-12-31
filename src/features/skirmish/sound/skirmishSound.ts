/** What a fight sounds like. Every effect is a recording, or is made from one, except the
 * few the city's own machines make; `docs/fight-sounds.md` says where each came from.
 *
 * The music is one track that is let in by degrees: far off and muffled while the player is
 * thinking and safe, wide open when it is going badly. */
import { SceneSamples } from "@/lib/sceneSamples";
import { rainBuffer } from "./rain";
import music from "@/assets/neon-storm-front.mp3.asset.json";

/** Every sound, and how many takes of it there are, so that nothing is heard twice running. */
export const SOUNDS = {
  glassLand: 1,
  heavyPistol: 3,
  shotgun: 3,
  smg: 3,
  rifle: 3,
  flesh: 3,
  flesh_big: 2,
  slice: 2,
  hurt_low: 4,
  hurt_high: 4,
  die_low: 2,
  die_high: 2,
  body: 2,
  step: 6,
  cloth: 2,
  raise: 1,
  cock: 2,
  reload: 1,
  empty: 1,
  blade_out: 1,
  swing: 2,
  ricochet: 3,
  hit_metal: 3,
  hit_wood: 3,
  hit_stone: 2,
  break: 2,
  pin: 1,
  bounce: 2,
  explosion: 1,
  bang: 1,
  stagger: 1,
  tick: 1,
  breath: 1,
  rush: 1,
  down: 1,
  sandevistan: 1,
  alarm: 1,
  turn_you: 1,
  turn_them: 1,
  heart: 1,
  sniper: 2,
  tear: 3,
  crack: 1,
  claws: 1,
  reflex: 1,
  leap: 1,
  land: 1,
  grab: 1,
  hack: 1,
  zap: 2,
  deploy: 1,
  inject: 1,
  noise: 1,
  drone: 1,
  radio: 1,
  siren: 1,
  cash: 1,
  engine: 1,
  skid: 1,
  crash: 1,
  launch: 1,
  laser: 1,
  spool: 1,
  gatling: 2,
  vent: 1,
  bash: 1,
  breach: 1,
  revive: 1,
  rotors: 1,
  punch: 3,
  club: 2,
  scream: 2,
  ignite: 2,
  fireball: 1,
  current: 1,
  sizzle: 2,
  topple: 1,
  fire: 1,
  flames: 1,
  rail: 1,
  rail_up: 1,
  fry: 1,
  shriek: 1,
  bow: 1,
  spit: 1,
} as const;
export type SoundName = keyof typeof SOUNDS;
export const soundUrl = (name: SoundName, take: number) =>
  `${import.meta.env.BASE_URL}audio/skirmish/${name}${SOUNDS[name] > 1 ? `-${take + 1}` : ""}.mp3`;

// First footsteps, aim, a shot and the room loops can all be needed before
// the first exchange ends. Start with one take of each, ahead of rare cues.
const first: SoundName[] = [
  "turn_you",
  "step",
  "cloth",
  "raise",
  "cock",
  "heavyPistol",
  "rifle",
  "smg",
  "shotgun",
  "flesh",
  "ricochet",
  "hurt_low",
  "hurt_high",
  "fire",
  "heart",
  "turn_them",
];
const names = new Set([...first, ...(Object.keys(SOUNDS) as SoundName[])]);
const opening = [...names].map((name) => soundUrl(name, 0));

export class SkirmishSound {
  /** An unsaved scene can bring its own room tone through the same mute,
   * compressor and lifetime as the fight. */
  constructor(
    private readonly roomToneInsteadOfMusic?: (context: AudioContext, out: GainNode) => void,
  ) {}
  private context: AudioContext | null = null;
  private master!: GainNode;
  private effects!: GainNode;
  private room!: GainNode;
  private ambience!: GainNode;
  private score!: GainNode;
  private open!: BiquadFilterNode;
  private track: HTMLAudioElement | null = null;
  private readonly takes = new Map<string, AudioBuffer>();
  private readonly last = new Map<SoundName, number>();
  private muted = false;
  private loader: SceneSamples | null = null;
  private requested = new Set<SoundName>();
  private heartbeat: ReturnType<typeof setInterval> | null = null;

  /** Browsers allow no sound until the player has pressed something. */
  unlock() {
    if (this.muted) return;
    if (this.context) return void this.context.resume().catch(() => {});
    if (typeof AudioContext === "undefined") return;
    const context = (this.context = new AudioContext());
    this.master = context.createGain();
    this.master.gain.value = 0.9;
    const squeeze = context.createDynamicsCompressor();
    squeeze.threshold.value = -10;
    squeeze.ratio.value = 5;
    squeeze.attack.value = 0.002;
    squeeze.release.value = 0.16;
    this.master.connect(squeeze).connect(context.destination);
    this.effects = context.createGain();
    this.effects.connect(this.master);
    this.ambience = context.createGain();
    this.ambience.connect(this.master);
    this.rain(this.raining);
    // The club gives everything back, a little late and a lot duller.
    this.room = context.createGain();
    this.room.gain.value = 0.32;
    const echo = context.createConvolver();
    echo.buffer = this.roomTone(context);
    this.room.connect(echo).connect(this.ambience);
    this.score = context.createGain();
    this.score.gain.value = 0;
    this.open = context.createBiquadFilter();
    this.open.type = "lowpass";
    this.open.frequency.value = 420;
    this.open.connect(this.score).connect(this.master);
    this.load();
    if (this.roomToneInsteadOfMusic) {
      this.roomToneInsteadOfMusic(context, this.ambience);
      return;
    }
    this.track = new Audio(music.url);
    this.track.loop = true;
    this.track.crossOrigin = "anonymous";
    context.createMediaElementSource(this.track).connect(this.open);
    void this.track.play().catch(() => {});
    this.mood(this.intensity);
  }
  private load() {
    if (this.loader || this.muted || !this.context) return;
    this.loader = new SceneSamples(this.context, this.takes, (url) => {
      if (url === soundUrl("fire", 0)) this.fire(this.burning);
    });
    this.loader.queue(opening);
  }
  private stopLoading() {
    this.loader?.stop();
    this.loader = null;
    this.requested.clear();
  }
  private roomTone(context: AudioContext) {
    const long = 0.85;
    const buffer = context.createBuffer(2, context.sampleRate * long, context.sampleRate);
    for (const side of [0, 1]) {
      const data = buffer.getChannelData(side);
      let dull = 0;
      for (let i = 0; i < data.length; i++) {
        const t = i / data.length;
        dull += ((Math.random() * 2 - 1) * (1 - t) ** 3.4 - dull) * (0.5 - t * 0.38);
        data[i] = dull;
      }
    }
    return buffer;
  }
  play(name: SoundName, pan = 0, gain = 1) {
    const context = this.context;
    if (!context || this.muted || document.hidden) return;
    const n = SOUNDS[name];
    // Alternate recordings are only needed for cues actually used in this fight.
    if (!this.requested.has(name)) {
      this.requested.add(name);
      this.loader?.queue(Array.from({ length: n }, (_, take) => soundUrl(name, take)));
    }
    const before = this.last.get(name) ?? -1;
    let take = n < 2 ? 0 : (before + 1 + Math.floor(Math.random() * (n - 1))) % n;
    let buffer = this.takes.get(soundUrl(name, take));
    // The randomly chosen alternate may still be on the way. Prefer any
    // different loaded take before repeating the previous recording.
    for (let i = 0; !buffer && i < n; i++) {
      take = (before + 1 + i) % n;
      buffer = this.takes.get(soundUrl(name, take));
    }
    if (!buffer) return;
    this.last.set(name, take);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 1 + (Math.random() - 0.5) * 0.08;
    const level = context.createGain();
    level.gain.value = gain;
    const side = context.createStereoPanner();
    side.pan.value = Math.max(-0.7, Math.min(0.7, pan * 0.7));
    if (name === "shotgun") {
      const stock = context.createBiquadFilter();
      stock.type = "lowshelf";
      stock.frequency.value = 165;
      stock.gain.value = 3;
      source.connect(stock).connect(level);
    } else source.connect(level);
    level.connect(side);
    side.connect(this.effects);
    side.connect(this.room);
    source.start();
    if (LOUD.has(name)) this.duck();
  }
  /** The music gets out of the way of a gun. */
  private duck() {
    const { context, score } = this;
    if (!context) return;
    const now = context.currentTime;
    score.gain.cancelScheduledValues(now);
    score.gain.setTargetAtTime(this.level * 0.35, now, 0.012);
    score.gain.setTargetAtTime(this.level, now + 0.22, 0.3);
  }
  private level = 0;
  private intensity = 0.15;
  /** How bad things are, from 0 to 1: how much of the music is let in. */
  mood(much: number) {
    this.intensity = much;
    const { context } = this;
    if (!context) return;
    const now = context.currentTime;
    this.level = 0.16 + much * 0.24;
    this.score.gain.setTargetAtTime(this.level, now, 0.9);
    this.open.frequency.setTargetAtTime(420 * 40 ** much, now, 0.7);
  }
  private flames: GainNode | null = null;
  private raining = 0;
  private weather: GainNode | null = null;
  rain(level: number) {
    this.raining = level;
    const { context } = this;
    if (!context || (!level && !this.weather)) return;
    if (!this.weather) {
      const source = context.createBufferSource();
      source.buffer = rainBuffer(context);
      source.loop = true;
      this.weather = context.createGain();
      this.weather.gain.value = 0;
      source.connect(this.weather).connect(this.ambience);
      source.start();
    }
    this.weather.gain.setTargetAtTime(level * 0.16, context.currentTime, 0.12);
  }
  /** Duck only rain, fire and the room return. Footfalls and warnings stay dry. */
  rush(on: boolean) {
    if (!this.context) return;
    this.ambience.gain.setTargetAtTime(on ? 0.18 : 1, this.context.currentTime, on ? 0.035 : 0.018);
  }
  private burning = 0;
  /** Something burning in the room, for as long as it is: from 0, nothing, to 1, most of it. */
  fire(much: number) {
    this.burning = much;
    const { context } = this;
    if (!context || (!much && !this.flames)) return;
    if (!this.flames) {
      const buffer = this.takes.get(soundUrl("fire", 0));
      if (!buffer) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      this.flames = context.createGain();
      this.flames.gain.value = 0;
      source.connect(this.flames).connect(this.ambience);
      source.start();
    }
    this.flames.gain.setTargetAtTime(much && 0.35 + much * 0.65, context.currentTime, 0.4);
  }
  heart(on: boolean) {
    if (on === !!this.heartbeat) return;
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = on ? setInterval(() => this.play("heart", 0, 0.75), 860) : null;
  }
  mute(muted: boolean) {
    if (this.muted === muted) return;
    this.muted = muted;
    if (!this.context) return;
    this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.context.currentTime, 0.03);
    if (muted) {
      this.stopLoading();
      this.track?.pause();
    } else {
      this.load();
      void this.track?.play().catch(() => {});
    }
  }
  dispose() {
    this.stopLoading();
    this.heart(false);
    this.track?.pause();
    if (this.track) this.track.src = "";
    void this.context?.close();
    this.context = null;
    this.track = null;
    this.takes.clear();
    this.last.clear();
    this.weather = null;
    this.flames = null;
  }
}
const LOUD = new Set<SoundName>([
  "heavyPistol",
  "shotgun",
  "smg",
  "rifle",
  "explosion",
  "fireball",
  "slice",
]);
