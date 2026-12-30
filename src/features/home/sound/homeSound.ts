/** What a home sounds like. Most of it is made here out of tones and filtered noise; the rest
 * is recordings the game already has (`docs/fight-sounds.md`, `docs/life-sound.md`). A radio
 * that is on plays the game's own radio playlist, small and far away, as a radio does. */
import { SceneSamples } from "@/lib/sceneSamples";
import { uploadedAsset } from "@/features/chargen/art";
import { holdMusic, releaseMusic } from "@/features/music/musicDirector";
import { shuffleRound, playlistTracks } from "@/features/music/soundtrack";
import type { Noise } from "../stage/stage";

const FILES = {
  step: ["skirmish/step-1", "skirmish/step-2", "skirmish/step-3", "skirmish/step-4"],
  cloth: ["skirmish/cloth-1", "skirmish/cloth-2"],
  cash: ["skirmish/cash"],
  punch: ["skirmish/punch-1", "skirmish/punch-2", "skirmish/punch-3"],
  credit: ["life-v1/credit"],
  room: ["life-v1/home"],
} as const;
type File = keyof typeof FILES;
const soundFile = (name: string) => `${import.meta.env.BASE_URL}audio/${name}.mp3`;
const opening = [
  ...Object.values(FILES).map(([one]) => one),
  ...Object.values(FILES).flatMap((takes) => takes.slice(1)),
].map(soundFile);
/** A minor, F, C, G: every song there is. */
const CHORDS = [
  [110, 164.8, 220, 261.6, 329.6],
  [87.3, 130.8, 174.6, 220, 261.6],
  [130.8, 164.8, 196, 261.6, 329.6],
  [98, 146.8, 196, 246.9, 293.7],
] as const;

export class HomeSound {
  private context: AudioContext | null = null;
  private out!: GainNode;
  private echo!: GainNode;
  private hiss!: AudioBuffer;
  private readonly files = new Map<string, AudioBuffer>();
  private loader: SceneSamples | null = null;
  private readonly strings = new Map<number, AudioBuffer>();
  private muted = false;
  private beats = 0;
  private radio: HTMLAudioElement | null = null;
  private radioLevel: GainNode | null = null;
  private wantsRadio = false;
  private songs: string[] = [];

  /** Browsers allow no sound until something has been pressed. */
  unlock() {
    if (this.muted) return;
    if (this.context)
      return void (this.context.state === "suspended" && this.context.resume().catch(() => {}));
    if (typeof AudioContext === "undefined") return;
    const c = (this.context = new AudioContext());
    this.out = c.createGain();
    this.out.gain.value = 0.8;
    const squeeze = c.createDynamicsCompressor();
    squeeze.threshold.value = -14;
    this.out.connect(squeeze).connect(c.destination);
    this.hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = this.hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // A steel box: short, and a bit tinny.
    const tail = c.createBuffer(2, c.sampleRate * 0.5, c.sampleRate);
    for (const side of [0, 1]) {
      const d = tail.getChannelData(side);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 4;
    }
    const room = c.createConvolver();
    room.buffer = tail;
    this.echo = c.createGain();
    this.echo.gain.value = 0.16;
    this.echo.connect(room).connect(this.out);
    this.load(c);
    this.tune();
  }
  private load(c: AudioContext) {
    if (this.loader) return;
    this.loader = new SceneSamples(c, this.files, (url, buffer) => {
      if (url === soundFile(FILES.room[0])) this.ambience(c, buffer);
    });
    this.loader.queue(opening);
  }
  private ambience(c: AudioContext, room: AudioBuffer) {
    const source = c.createBufferSource();
    source.buffer = room;
    source.loop = true;
    const level = c.createGain();
    level.gain.value = 0;
    level.gain.setTargetAtTime(0.32, c.currentTime, 2);
    source.connect(level).connect(this.out);
    source.start();
  }
  private to(gain: number, at: number, long: number, echo = 1) {
    const c = this.context!;
    const level = c.createGain();
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + Math.min(0.012, long / 4));
    level.gain.exponentialRampToValueAtTime(0.0001, at + long);
    level.connect(this.out);
    if (echo) level.connect(this.echo);
    return level;
  }
  private file(name: File, gain = 1, rate = 1) {
    const list = FILES[name];
    const buffer =
      this.files.get(soundFile(list[Math.floor(Math.random() * list.length)]!)) ??
      this.files.get(soundFile(list[0]));
    if (!buffer) return;
    const c = this.context!;
    const source = c.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
    const level = c.createGain();
    level.gain.value = gain;
    source.connect(level);
    level.connect(this.out);
    level.connect(this.echo);
    source.start();
  }
  private tone(
    from: number,
    long: number,
    gain: number,
    { after = 0, to = from, type = "sine" as OscillatorType } = {},
  ) {
    const c = this.context!;
    const at = c.currentTime + after;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + long);
    o.connect(this.to(gain, at, long));
    o.start(at);
    o.stop(at + long);
  }
  private air(
    hz: number,
    long: number,
    gain: number,
    { after = 0, to = hz, q = 1, type = "bandpass" as BiquadFilterType } = {},
  ) {
    const c = this.context!;
    const at = c.currentTime + after;
    const source = c.createBufferSource();
    source.buffer = this.hiss;
    source.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(hz, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + long);
    source.connect(filter).connect(this.to(gain, at, long));
    source.start(at, Math.random());
    source.stop(at + long);
  }
  /** A cat's: open in the middle and shut at both ends. */
  private voice(hard: number) {
    const c = this.context!;
    const at = c.currentTime;
    const long = 0.42 + Math.random() * 0.22;
    const hz = 480 + Math.random() * 130;
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(hz * 0.86, at);
    o.frequency.linearRampToValueAtTime(hz * 1.3, at + long * 0.35);
    o.frequency.linearRampToValueAtTime(hz * 0.92, at + long);
    const mouth = c.createBiquadFilter();
    mouth.type = "bandpass";
    mouth.Q.value = 3.2;
    mouth.frequency.setValueAtTime(700, at);
    mouth.frequency.linearRampToValueAtTime(1900, at + long * 0.4);
    mouth.frequency.linearRampToValueAtTime(820, at + long);
    const level = c.createGain();
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(0.2 * hard, at + long * 0.25);
    level.gain.linearRampToValueAtTime(0.13 * hard, at + long * 0.6);
    level.gain.linearRampToValueAtTime(0, at + long);
    o.connect(mouth).connect(level);
    level.connect(this.out);
    level.connect(this.echo);
    o.start(at);
    o.stop(at + long);
  }
  /** A string, plucked: a burst of noise going round and round, and losing its edge. */
  private pluck(hz: number, after: number, gain: number) {
    const c = this.context!;
    let buffer = this.strings.get(hz);
    if (!buffer) {
      const n = Math.round(c.sampleRate / hz);
      buffer = c.createBuffer(1, Math.floor(c.sampleRate * 1.5), c.sampleRate);
      const d = buffer.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      for (let i = n; i < d.length; i++)
        d[i] = (d[i - n]! * 0.52 + d[Math.max(0, i - n - 1)]! * 0.476) * 0.998;
      this.strings.set(hz, buffer);
    }
    const at = c.currentTime + after;
    const source = c.createBufferSource();
    source.buffer = buffer;
    source.connect(this.to(gain, at, 1.4));
    source.start(at);
  }
  readonly play = (what: Noise, hard = 1) => {
    if (!this.context || this.muted || document.hidden) return;
    switch (what) {
      case "step":
        return this.file("step", 0.2 * hard);
      case "pick":
        return this.tone(740, 0.05, 0.09, { to: 980, type: "triangle" });
      case "lift":
        this.file("cloth", 0.35);
        return this.tone(180, 0.09, 0.14, { to: 300 });
      case "buy":
        this.file("cash", 0.34);
        return;
      case "sell":
        return this.file("credit", 0.6);
      case "place": {
        // Heavy things land low, and the floor rings a bit: it is steel.
        const low = 165 - 85 * Math.min(1, hard * 1.6);
        this.tone(low, 0.17, 0.55, { to: low * 0.45 });
        this.air(900 - 500 * hard, 0.06, 0.5, { q: 0.7 });
        this.tone(610, 0.3, 0.018, { type: "triangle" });
        return;
      }
      case "paint":
        this.air(700, 0.24, 0.3, { to: 2100, q: 0.9 });
        this.air(1900, 0.26, 0.24, { after: 0.22, to: 640, q: 0.9 });
        return;
      case "turn":
        this.air(2300, 0.035, 0.3, { q: 3 });
        return this.tone(260, 0.05, 0.1, { to: 190 });
      case "no":
        this.tone(170, 0.09, 0.12, { type: "square", to: 150 });
        return this.tone(130, 0.13, 0.12, { type: "square", after: 0.1, to: 112 });
      case "sweep":
        this.air(3200, 0.16, 0.2, { to: 1500, q: 0.8 });
        this.air(3600, 0.2, 0.2, { after: 0.16, to: 1300, q: 0.8 });
        return this.air(5200, 0.12, 0.1, { after: 0.42, q: 4 });
      case "switch":
        this.air(3000, 0.018, 0.4, { q: 2 });
        return this.air(1700, 0.022, 0.25, { after: 0.03, q: 2 });
      case "earn":
        this.file("credit", 0.7);
        return;
      case "rank":
        [262, 330, 392, 523, 659].forEach((hz, i) =>
          this.tone(hz, 0.9 - i * 0.05, 0.12, { after: i * 0.085, type: "triangle" }),
        );
        return;
      case "undo":
        return this.tone(520, 0.11, 0.1, { to: 260, type: "triangle" });
      case "strum": {
        const chord = CHORDS[Math.floor(this.beats++ / 4) % CHORDS.length]!;
        const down = this.beats % 2 === 1;
        const list = down ? chord : [...chord].reverse().slice(0, 3);
        list.forEach((hz, i) => this.pluck(hz, i * 0.016, 0.16 * hard));
        return;
      }
      case "key": {
        const chord = CHORDS[Math.floor(this.beats / 8) % CHORDS.length]!;
        const n = this.beats++ % 8;
        const hz = chord[[0, 2, 1, 3, 2, 1, 3, 2][n]! % chord.length]!;
        this.tone(hz * 2, 0.9, 0.1 * hard, { type: "triangle" });
        if (n === 0) this.tone(hz, 1.4, 0.1 * hard, { type: "triangle" });
        return;
      }
      case "punch":
        return this.file("punch", 0.3 + hard * 0.35, 0.8);
      case "stir":
        this.air(5200, 0.5, 0.05, { q: 0.6 });
        return this.tone(1900, 0.12, 0.03, { type: "triangle" });
      case "pour":
        this.air(900, 0.7, 0.12, { to: 1700, q: 3 });
        return;
      case "sip":
        this.air(1500, 0.16, 0.07, { to: 2600, q: 3 });
        return;
      case "page":
        return this.air(2600, 0.2, 0.11, { to: 5200, q: 1.2 });
      case "snore":
        return this.air(190, 1.1, 0.3 * hard, { to: 120, q: 4 });
      case "button": {
        const notes = [523, 659, 784, 988, 1175];
        const hz = notes[Math.floor(Math.random() * notes.length)]!;
        this.tone(hz, 0.06, 0.05, { type: "square" });
        return this.tone(hz * 1.5, 0.08, 0.04, { type: "square", after: 0.06 });
      }
      case "splash":
        return this.air(1400, 0.4, 0.13, { to: 900, q: 0.7 });
      case "meow":
        return this.voice(hard);
      case "chirp":
        this.tone(620, 0.09, 0.05 * hard, { to: 940, type: "sawtooth" });
        return this.tone(860, 0.12, 0.05 * hard, { after: 0.08, to: 1180, type: "triangle" });
      case "purr":
        // In and out, a couple of dozen beats a second.
        for (let i = 0; i < 26; i++) {
          const out = i >= 13;
          this.air(out ? 150 : 210, 0.045, (out ? 0.34 : 0.26) * hard, { after: i * 0.05, q: 2 });
        }
        return;
      case "bark":
        for (const after of hard > 0.7 ? [0, 0.19] : [0]) {
          this.tone(420, 0.09, 0.16 * hard, { after, to: 190, type: "square" });
          this.air(1100, 0.07, 0.28 * hard, { after, to: 500, q: 1.2 });
        }
        return;
      case "whir":
        this.tone(210, 0.32, 0.05 * hard, { to: 520, type: "sawtooth" });
        return this.tone(520, 0.24, 0.04 * hard, { after: 0.3, to: 300, type: "sawtooth" });
      case "crunch":
        this.air(2600, 0.04, 0.24 * hard, { q: 1.4 });
        return this.air(1700, 0.05, 0.2 * hard, { after: 0.09, q: 1.6 });
      case "scratch":
        for (let i = 0; i < 3; i++)
          this.air(3400 - i * 300, 0.1, 0.13 * hard, { after: i * 0.15, to: 2100, q: 1 });
        return;
      case "knock":
        for (const after of [0, 0.17, 0.52]) {
          this.tone(170, 0.09, 0.4 * hard, { to: 92, after });
          this.air(620, 0.04, 0.22 * hard, { q: 1.6, after });
        }
        return;
      case "door":
        this.air(420, 0.3, 0.12 * hard, { to: 240, q: 2 });
        this.tone(96, 0.12, 0.3 * hard, { to: 58, after: 0.27 });
        return this.air(1500, 0.03, 0.14 * hard, { after: 0.27 });
      case "paws":
        this.tone(150, 0.08, 0.16 * hard, { to: 80 });
        return this.air(700, 0.05, 0.1 * hard, { q: 0.8 });
    }
  };
  /** The game's own music stops while the room has some. */
  private holding = false;
  private giveWay(on: boolean) {
    if (on === this.holding) return;
    this.holding = on;
    if (on) holdMusic("The radio at home");
    else releaseMusic();
  }
  /** Whether anything in the room is playing. */
  tuned(on: boolean) {
    if (on === this.wantsRadio) return;
    this.wantsRadio = on;
    this.giveWay(on && !this.muted);
    this.tune();
  }
  private tune() {
    const c = this.context;
    if (!c) return;
    if (!this.radio) {
      if (this.muted || !this.wantsRadio) return;
      this.radio = new Audio();
      this.radio.addEventListener("ended", () => this.next());
      this.radioLevel = c.createGain();
      this.radioLevel.gain.value = 0;
      const small = c.createBiquadFilter();
      small.type = "highpass";
      small.frequency.value = 260;
      const far = c.createBiquadFilter();
      far.type = "lowpass";
      far.frequency.value = 3400;
      c.createMediaElementSource(this.radio).connect(small).connect(far).connect(this.radioLevel);
      this.radioLevel.connect(this.out);
      this.radioLevel.connect(this.echo);
      this.next();
    } else if (this.wantsRadio && !this.muted) void this.radio.play().catch(() => {});
    this.radioLevel!.gain.setTargetAtTime(this.wantsRadio ? 0.26 : 0, c.currentTime, 0.12);
    if (!this.wantsRadio) window.setTimeout(() => this.wantsRadio || this.radio?.pause(), 500);
  }
  private next() {
    if (!this.radio) return;
    if (!this.songs.length) this.songs = shuffleRound(playlistTracks("radio-free"), null);
    const url = uploadedAsset(this.songs.shift() ?? "");
    if (!url) return;
    this.radio.src = url;
    if (this.wantsRadio && !this.muted) void this.radio.play().catch(() => {});
  }
  mute(muted: boolean) {
    this.muted = muted;
    this.giveWay(this.wantsRadio && !muted);
    if (!this.context) return;
    this.out.gain.setTargetAtTime(muted ? 0 : 0.8, this.context.currentTime, 0.03);
    if (muted) {
      this.loader?.stop();
      this.loader = null;
      this.radio?.pause();
    } else {
      this.load(this.context);
      this.tune();
    }
  }
  dispose() {
    this.loader?.stop();
    this.loader = null;
    this.files.clear();
    this.wantsRadio = false;
    this.giveWay(false);
    this.radio?.pause();
    this.radio?.removeAttribute("src");
    this.radio = null;
    void this.context?.close();
    this.context = null;
  }
}
