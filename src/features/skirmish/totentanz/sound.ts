import { SkirmishSound, type SoundName } from "../sound/skirmishSound";
import type { Clip, Moment } from "./score";

// Near-field effects are the fight's own recordings. A pair of short,
// inharmonic resonances in the tumbler answers the tap on the counter.
type Cue = readonly [number, SoundName | "glass" | "iris", number, number];
const sounds: Record<Clip, readonly Cue[]> = {
  enter: [
    [1.02, "step", 0.4, 0.51],
    [1.5, "step", 0.26, 0.274],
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
    [3.23, "step", 0.6, 0.46],
    [3.68, "step", 0.26, 0.38],
    [3.96, "step", 0.52, 0.34],
    [4.47, "step", 0.46, 0.3],
    [4.93, "step", 0.53, 0.18],
    [5.74, "breath", -0.41, 0.23],
  ],
  split: [
    [0.057, "iris", -0.32, 0.028],
    [0.37, "heart", -0.3, 0.39],
    [1.03, "breath", 0.45, 0.31],
    [1.72, "cloth", 0.59, 0.48],
    [2.21, "step", 0.64, 0.52],
    [2.73, "step", 0.6, 0.39],
    [3.14, "step", 0.57, 0.36],
    [3.58, "step", 0.52, 0.21],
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
  flee: [
    [0.24, "cloth", -0.33, 0.39],
    [0.87, "step", -0.32, 0.47],
    [1.33, "step", -0.43, 0.31],
    [1.82, "step", -0.5, 0.29],
  ],
};
const first: Cue[] = [
  [0.23, "cloth", -0.24, 0.41],
  [0.44, "raise", -0.37, 0.66],
  [0.78, "cock", -0.29, 0.53],
  [1.46, "heart", -0.24, 0.44],
  [3.17, "rush", 0, 0.31],
];

export function soundstage() {
  let booth: GainNode | undefined;
  const sound = new SkirmishSound((ctx, out) => {
    // Ventilators and the low air pressure from the room behind the bar.
    const bed = ctx.createGain();
    bed.gain.value = 0.001;
    bed.connect(out);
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
      level.gain.value = g;
      fans.connect(band).connect(level).connect(bed);
    }
    fans.start();
    bed.gain.setTargetAtTime(0.51, ctx.currentTime, 0.34);
    booth = bed;
  });

  function effect(glass: boolean, pan: number, volume: number) {
    if (!booth) return;
    const ctx = booth.context;
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    side.connect(booth);
    for (const freq of glass ? [1144, 2773, 4177] : [417, 823, 1976]) {
      const o = ctx.createOscillator(),
        a = ctx.createGain(),
        t = ctx.currentTime;
      o.frequency.value = freq;
      if (!glass) o.frequency.exponentialRampToValueAtTime(freq * 0.63, t + 0.173);
      const stop = t + (glass ? 0.69 : 0.183);
      a.gain.setValueAtTime(0.0001, t);
      a.gain.exponentialRampToValueAtTime(volume, t + (glass ? 0.004 : 0.035));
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
      const list = m.door ? sounds.flee : m.first ? first : sounds[m.clip];
      for (const [time, name, pan, gain] of list) {
        if (time <= from || time > m.t) continue;
        if (m.alone && name === "step" && m.clip === "win" && time < 3.4) continue;
        if (name === "glass" || name === "iris") effect(name === "glass", pan, gain);
        else sound.play(name, pan, gain);
      }
    },
  };
}
export type Mix = ReturnType<typeof soundstage>;
