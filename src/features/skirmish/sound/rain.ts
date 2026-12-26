import { seededRng } from "@/engine";

/** Independent channels of low, continuous wash and short taps on sheet steel.
 * Wrap the taps through the loop seam and keep this RNG separate from play. */
export function rainBuffer(context: AudioContext) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(2, rate * 6, rate);
  const random = seededRng(3158);
  for (let ch = 0; ch < 2; ch++) {
    const samples = buffer.getChannelData(ch);
    let wash = 0;
    const blend = 1 - Math.exp(-12000 / rate);
    for (let i = 0; i < samples.length; i++) {
      wash += (random() - 0.5 - wash) * blend;
      samples[i] = wash;
    }
    for (let drop = 0; drop < 370; drop++) {
      const start = Math.floor(random() * samples.length);
      const tone = 2 * Math.PI * (1300 + random() * 3400);
      const loud = 0.08 + random() ** 3 * 0.36;
      for (let j = 0; j < rate * 0.025; j++) {
        const t = j / rate;
        const i = (start + j) % samples.length;
        samples[i] =
          samples[i]! + loud * Math.exp(-210 * t) * (Math.sin(t * tone) * 0.6 + random() - 0.5);
      }
    }
  }
  return buffer;
}
