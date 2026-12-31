/** Glass on wood for throws, Web Audio cues for the monitor and camera.
 * Sound is optional and never gates an engine result. */
import { THROW_MS, EXTRA_MS } from "./glass";
import { duckMusic } from "@/features/music/musicDirector";

const STORAGE_KEY = "nct.dice.sound";
/** Under the music, not over it. */
const LEVEL = 0.32;

let enabled = readInitial();
const listeners = new Set<(on: boolean) => void>();

function readInitial(): boolean {
  try {
    if (typeof localStorage !== "undefined") return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    /* private mode or blocked storage: default on */
  }
  return true;
}

export function isDiceSoundEnabled(): boolean {
  return enabled;
}

export function setDiceSoundEnabled(on: boolean): void {
  enabled = on;
  try {
    localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn(on));
  if (bus) bus.gain.value = on ? LEVEL : 0;
  if (on) unlockDiceSound();
  else for (const stop of active) stop();
}

/** Subscribe to the toggle, so every control shows the same state. */
export function onDiceSoundChange(fn: (on: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// ── the audio graph ──────────────────────────────────────────────────────

let audio: AudioContext | null = null;
let bus: GainNode | null = null;
let noise: AudioBuffer | null = null;

function ctx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audio) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audio = new Ctor();
      bus = audio.createGain();
      bus.gain.value = LEVEL;
      bus.connect(audio.destination);
    } catch {
      audio = null;
      return null;
    }
  }
  return audio;
}

/** A context ready to play on, or null when sound is off or unavailable. */
function live(): { c: AudioContext; out: GainNode } | null {
  if (!enabled) return null;
  const c = ctx();
  if (!c || !bus) return null;
  if (c.state !== "running") void c.resume().catch(() => {});
  return { c, out: bus };
}

function noiseBuffer(c: AudioContext): AudioBuffer {
  if (noise) return noise;
  const frames = Math.floor(c.sampleRate * 0.5);
  noise = c.createBuffer(1, frames, c.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
  return noise;
}

/** A short burst of filtered noise: one contact of die on table. */
function click(c: AudioContext, out: AudioNode, at: number, gain: number, freq: number): void {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const band = c.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = freq;
  band.Q.value = 2.2;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.045);
  src.connect(band).connect(g).connect(out);
  src.start(at, Math.random() * 0.4, 0.06);
}

/** A tone with an attack and a decay. */
function tone(
  c: AudioContext,
  out: AudioNode,
  at: number,
  freq: number,
  dur: number,
  gain: number,
  type: OscillatorType = "triangle",
  glideTo?: number,
): void {
  const osc = c.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g).connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

const samples = ["glass-roll", "glass-roll-2", "glass-roll-3"] as const;
type Clip = (typeof samples)[number] | "glass-extra" | "glass-land";
const decoded = new Map<Clip, Promise<AudioBuffer | null>>();
const active = new Set<() => void>();
let variation = 0;
let recent: number[] = [];

function loadClip(c: AudioContext, clip: Clip) {
  const current = decoded.get(clip);
  if (current) return current;
  const next = fetch(
    clip === "glass-land" ? "/audio/skirmish/glassLand.mp3" : `/audio/dice/${clip}.mp3`,
  )
    .then((response) => {
      if (!response.ok) throw new Error("Missing roll sound");
      return response.arrayBuffer();
    })
    .then((data) => c.decodeAudioData(data))
    .catch(() => {
      decoded.delete(clip);
      return null;
    });
  decoded.set(clip, next);
  return next;
}

/** Warm the next cue only while a player can actually roll. */
export function prepareDiceSound(reduced: boolean, extra = false) {
  if (!enabled || typeof fetch === "undefined") return;
  const c = ctx();
  if (!c) return;
  void loadClip(c, reduced ? "glass-land" : samples[variation % samples.length]!);
  if (!reduced && extra) void loadClip(c, "glass-extra");
}

/** Resume in the initiating input event. Some mobile browsers require it. */
export function unlockDiceSound() {
  live();
}

/** Three different throws hit the table at frames 19, 32 and 37.
 * Never start a late sample at the beginning or play it after a skip.
 * Several dice arriving together share the first few audible impacts. */
export function playGlass(kind: "throw" | "critical" | "land" = "throw", energy = 1) {
  const silent = () => {};
  const a = live();
  if (!a || typeof fetch === "undefined") return silent;
  const { c, out } = a;
  const start = performance.now();
  recent = recent.filter((t) => start - t < 280);
  if (recent.length >= 3) return silent;
  const level = [1, 0.56, 0.36][recent.length]!;
  recent.push(start);
  // Schedule both contacts from one audio clock. Waiting for the first
  // painted frame after 700 ms can lose the second impact on a busy phone.
  const origin =
    c.state === "running"
      ? c.currentTime
      : c.resume().then(
          () => c.currentTime - (performance.now() - start) / 1000,
          () => null,
        );
  const queue = (clip: Clip, delay: number, duration: number, volume: number) => {
    let src: AudioBufferSourceNode | undefined;
    const stop = () => {
      if (active.delete(stop)) src?.stop();
    };
    active.add(stop);
    void Promise.all([loadClip(c, clip), origin]).then(([buf, time]) => {
      if (!buf || time === null || !enabled || !active.has(stop) || c.state !== "running") {
        active.delete(stop);
        return;
      }
      const at = time + delay / 1000;
      const now = c.currentTime;
      const remaining = duration + 1000 * (at - now);
      if (remaining <= 0) {
        active.delete(stop);
        return;
      }
      const gain = c.createGain();
      gain.gain.value = level * volume;
      src = c.createBufferSource();
      src.buffer = buf;
      src.connect(gain).connect(out);
      src.onended = () => {
        active.delete(stop);
        gain.disconnect();
      };
      src.start(Math.max(now, at), Math.max(0, now - at));
      duckMusic(remaining + 180);
    });
    return stop;
  };
  if (kind === "land") return queue("glass-land", 0, 90, 0.84);
  const stop = queue(
    samples[variation++ % samples.length]!,
    0,
    THROW_MS,
    1.16 * Math.min(1.32, energy),
  );
  if (kind !== "critical") return stop;
  const stopExtra = queue("glass-extra", THROW_MS, EXTRA_MS, 0.84);
  return () => {
    stop();
    stopExtra();
  };
}

/** Two dice meeting in an opposed check. */
export function playClash(): void {
  const a = live();
  if (!a) return;
  const { c, out } = a;
  const now = c.currentTime;
  tone(c, out, now, 610, 0.35, 0.3, "sine");
  tone(c, out, now, 947, 0.3, 0.2, "sine");
  click(c, out, now, 0.6, 2400);
}

/** The verdict lands: up for a success, down for a failure, a sting for a near miss. */
export function playVerdict(success: boolean, nearMiss: boolean): void {
  const a = live();
  if (!a) return;
  const { c, out } = a;
  const now = c.currentTime;
  click(c, out, now, 0.5, 300);
  if (success) {
    tone(c, out, now, 660, 0.18, 0.3);
    tone(c, out, now + 0.08, 990, 0.3, 0.3);
  } else {
    tone(c, out, now, 196, 0.35, 0.32, "sawtooth", 150);
  }
  if (nearMiss) tone(c, out, now + 0.12, success ? 1320 : 233, 0.25, 0.18, "square");
}

/** One heartbeat: lub, dub. */
export function playHeartbeat(): void {
  const a = live();
  if (!a) return;
  const { c, out } = a;
  const now = c.currentTime;
  tone(c, out, now, 90, 0.16, 0.7, "sine", 45);
  tone(c, out, now + 0.2, 80, 0.14, 0.5, "sine", 40);
  tone(c, out, now + 0.02, 880, 0.12, 0.12, "sine");
}

/** The monitor, flat. */
export function playFlatline(): void {
  const a = live();
  if (!a) return;
  const { c, out } = a;
  tone(c, out, c.currentTime, 1000, 2.4, 0.2, "sine");
  duckMusic(2600);
}

/** Holding to charge a throw: a rattle, faster the longer it is held. */
export function playRattle(charge: number): void {
  const a = live();
  if (!a) return;
  const { c, out } = a;
  click(c, out, c.currentTime, 0.12 + charge * 0.2, 2200 + Math.random() * 1500);
}

// ── touch ────────────────────────────────────────────────────────────────

/** A buzz, on phones that have one. Short patterns only; never on desktop. */
export function buzz(pattern: number | number[]): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* some browsers throw without a gesture */
  }
}

/** A camera over a door: the relay, the flash charging down and the shutter. */
export function playShutter(): void {
  const a = live();
  if (!a) return;
  const { c, out } = a;
  const now = c.currentTime;
  click(c, out, now, 0.9, 3200);
  click(c, out, now + 0.07, 0.7, 1400);
  tone(c, out, now + 0.02, 5200, 0.5, 0.05, "sine");
  duckMusic(900);
}
