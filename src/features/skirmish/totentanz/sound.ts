import { SkirmishSound, type SoundName } from "../sound/skirmishSound";
import type { Clip, Moment } from "./score";
import { approach, contact } from "./steps";

// Near-field effects are the fight's own recordings. A pair of short,
// inharmonic resonances in the tumbler answers the tap on the counter.
type Cue = readonly [number, SoundName | "glass" | "iris", number, number];
const sounds: Record<Clip, readonly Cue[]> = {
  enter: [
    [approach[0], "step", 0.4, 0.51],
    [approach[1], "step", 0.26, 0.274],
    [1.35, "cloth", 0.33, 0.23],
    [2.95, "breath", 0.34, 0.19],
    [3.71, "iris", 0.33, 0.054],
    [5.46, "iris", 0.33, 0.032],
    [6.44, "cloth", 0.6, 0.31],
    [7.47, "raise", -0.32, 0.19],
    [8.24, "tick", -0.26, 0.32],
    [8.29, "glass", -0.25, 0.052],
    [8.37, "tick", -0.21, 0.22],
    [9.48, "heart", -0.3, 0.32],
  ],
  win: [
    [0.057, "iris", -0.32, 0.028],
    [0.36, "heart", -0.23, 0.42],
    [0.88, "iris", 0.24, 0.034],
    [1.54, "breath", 0.3, 0.24],
    [2.72, "cloth", 0.48, 0.37],
    [5.74, "breath", -0.41, 0.23],
  ],
  split: [
    [0.057, "iris", -0.32, 0.028],
    [0.37, "heart", -0.3, 0.39],
    [1.03, "breath", 0.45, 0.31],
    [1.72, "cloth", 0.59, 0.48],
    [4.41, "iris", 0.32, 0.037],
  ],
  warn: [
    [0.19, "cloth", 0.4, 0.33],
    [0.88, "iris", 0.23, 0.047],
    [1.61, "heart", -0.3, 0.34],
  ],
  draw: [
    [0.24, "heart", -0.3, 0.52],
    [0.56, "iris", 0.31, 0.061],
    [0.98, "cloth", 0.34, 0.46],
    [1.29, "raise", 0.42, 0.71],
    [1.62, "cock", 0.27, 0.51],
    [2.29, "breath", -0.17, 0.43],
    [3.2, "rush", 0, 0.36],
  ],
  flee: [[0.24, "cloth", -0.33, 0.39]],
};
const first: Cue[] = [
  [0.23, "cloth", -0.24, 0.41],
  [0.44, "raise", -0.37, 0.66],
  [0.78, "cock", -0.29, 0.53],
  [1.46, "heart", -0.24, 0.44],
  [3.17, "rush", 0, 0.31],
];

// The existing unscored room recording has the shuffle of a crowd,
// rattling metal and distant stage motors. Let it in from behind the bar,
// separately from the local vents and the sounds by the camera.
async function floor(ctx: AudioContext, bed: GainNode) {
  try {
    const response = await fetch("/audio/life-v1/atlantis.mp3");
    if (!response.ok) return;
    const recording = await ctx.decodeAudioData(await response.arrayBuffer());
    if (ctx.state === "closed") return;
    const crowd = ctx.createBufferSource();
    crowd.buffer = recording;
    crowd.loop = true;
    const wall = ctx.createBiquadFilter();
    wall.type = "lowpass";
    wall.frequency.value = 2020;
    const behind = ctx.createStereoPanner();
    behind.pan.value = 0.21;
    crowd.connect(wall).connect(behind).connect(bed);
    crowd.start();
  } catch {
    // The room works with the live vents alone on a slow connection.
  }
}

// A miniature diaphragm motor finishing on two hard stops. Rough brush
// noise and separated teeth keep the iris distinct from the UI bleeps.
function actuator(ctx: BaseAudioContext) {
  const n = Math.round(ctx.sampleRate * 0.192),
    buffer = ctx.createBuffer(1, n, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  let rotor = 0,
    smooth = 0;
  for (let i = 0; i < n; i++) {
    const t = i / ctx.sampleRate;
    const rough = Math.random() * 2 - 1;
    smooth += 0.35 * (rough - smooth);
    const gate = Math.min(1, t / 0.008) * Math.max(0, Math.min(1, (0.125 - t) / 0.036));
    rotor += ((1 + 0.17 * Math.sin(32 * t) + 0.04 * rough) * 2590) / ctx.sampleRate;
    const teeth = Math.pow(0.5 + 0.5 * Math.cos(1.35 * rotor), 7);
    let s =
      gate *
      (0.41 * Math.sin(rotor) +
        smooth * (0.56 + 0.27 * Math.sin(4.1 * rotor)) +
        teeth * (rough - smooth) * 0.41);
    for (const at of [0.012, 0.107, 0.129]) {
      const x = t - at;
      if (x < 0) continue;
      s +=
        (2.4 * smooth + 0.57 * Math.sin(17120 * x) + 0.67 * Math.sin(4800 * x)) *
        Math.exp(-189 * x);
    }
    samples[i] = s;
  }
  return buffer;
}

export function soundstage() {
  let booth: GainNode | undefined;
  let close: AudioNode | undefined;
  let motor: AudioBuffer | undefined;
  const sound = new SkirmishSound((ctx, out) => {
    // Ventilators and the low air pressure from the room behind the bar.
    const bed = ctx.createGain();
    bed.gain.value = 0.001;
    bed.connect(out);
    void floor(ctx, bed);
    const noise = ctx.createBuffer(2, ctx.sampleRate * 5, ctx.sampleRate);
    for (let j = 0; j < 2; j++) {
      const data = noise.getChannelData(j);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const fans = ctx.createBufferSource();
    fans.buffer = noise;
    fans.loop = true;
    for (const [f, q, g] of [
      [67, 1.62, 1.82],
      [194, 0.86, 0.38],
      [686, 1.28, 0.14],
      [2237, 0.46, 0.019],
    ] as const) {
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = f;
      band.Q.value = q;
      const level = ctx.createGain();
      level.gain.value = 0.196 * g;
      fans.connect(band).connect(level).connect(bed);
    }
    fans.start();
    bed.gain.setTargetAtTime(0.51, ctx.currentTime, 0.34);
    booth = bed;
    close = out;
  });

  function effect(glass: boolean, pan: number, volume: number) {
    if (!booth || !close) return;
    const ctx = booth.context;
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    side.connect(close);
    if (!glass) {
      const mechanism = ctx.createBufferSource(),
        a = ctx.createGain();
      mechanism.buffer = motor ??= actuator(ctx);
      mechanism.playbackRate.value = pan < 0 ? 1.22 : 0.9;
      a.gain.value = volume * 1.43;
      mechanism.connect(a).connect(side);
      mechanism.start();
      return;
    }
    for (const freq of [1144, 2773, 4177]) {
      const o = ctx.createOscillator(),
        a = ctx.createGain(),
        t = ctx.currentTime;
      o.frequency.value = freq;

      const stop = t + 0.69;
      a.gain.setValueAtTime(0.0001, t);
      a.gain.exponentialRampToValueAtTime(volume, t + 0.004);
      a.gain.exponentialRampToValueAtTime(0.0001, stop);
      o.connect(a).connect(side);
      o.start(t);
      o.stop(stop);
    }
  }
  return {
    sound,
    bed(level: number) {
      if (booth) booth.gain.setTargetAtTime(level, booth.context.currentTime, 0.16);
    },
    play(m: Moment, from: number) {
      // Lose the room on the close hand and the contest of wills.
      // Advance only on crossing a mark. Skips never queue late sounds.
      if (m.clip === "enter" && from < 6.99 && m.t >= 6.99) this.bed(0.19);
      if (m.clip === "enter" && from < 9.19 && m.t >= 9.19) this.bed(0.41);
      if ((m.clip === "win" || m.clip === "split") && from < 1.59 && m.t >= 1.59) this.bed(0.56);
      // The same heel marks drive the rig and the foley. Nobody
      // makes a sound after they have left the confrontation.
      for (const id of ["pin", "krail", "you"] as const) {
        const heavier = id === "krail";
        for (let step = 0; step < 6; step++) {
          const at = contact(id, m, step);
          if (at > m.t) break;
          if (at > from) {
            const gain = (heavier ? 0.81 : id === "pin" ? 0.57 : 0.74) * Math.pow(0.79, step);
            sound.play("step", heavier ? 0.24 : id === "pin" ? 0.61 : -0.45, gain);
          }
        }
      }
      const list = m.door ? sounds.flee : m.first ? first : sounds[m.clip];
      for (const [time, name, pan, gain] of list) {
        if (time <= from || time > m.t) continue;
        if (name === "glass" || name === "iris") effect(name === "glass", pan, gain);
        else {
          const near = name === "cloth" || name === "breath" || name === "step";
          sound.play(name, pan, gain * (near ? 1.84 : 1.16));
        }
      }
    },
  };
}
export type Mix = ReturnType<typeof soundstage>;
