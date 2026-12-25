import type { Bed, Cue, Space } from "./lifeSound";

export type LifeMix = {
  enabled: boolean;
  ambience: number;
  effects: number;
  reply: boolean;
};

// Keep existing installations quiet until the player chooses Life sound.
export const quietMix: LifeMix = { enabled: false, ambience: 28, effects: 34, reply: false };
const key = "nct.life.sound.v1";

export function savedMix(): LifeMix {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "null") as LifeMix | null;
    if (
      data &&
      [data.ambience, data.effects].every((n) => Number.isFinite(n) && n >= 0 && n <= 100)
    )
      return {
        enabled: data.enabled === true,
        ambience: data.ambience,
        effects: data.effects,
        reply: data.reply === true,
      };
  } catch {
    // Storage may be unavailable in private browsing.
  }
  return quietMix;
}

export function saveMix(settings: LifeMix) {
  try {
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {
    // Controls still work for this visit.
  }
}

type Playing = { source: AudioBufferSourceNode; gain: GainNode };
type Room = Playing & { bed: Bed; filter: BiquadFilterNode };

/** One visit owns the graph. Load only the active scene and the small, enabled effects.
 * Every deferred decode checks ownership again before it can become audible. */
export class LifeMixer {
  private context?: AudioContext;
  private readonly buffers = new Map<Bed | Cue, Promise<AudioBuffer>>();
  private readonly sources = new Set<Playing>();
  private room: Room | undefined;
  private requested: Bed | undefined;
  private effect: Playing | undefined;
  private desired: Space | undefined;
  private settings = quietMix;
  private active = false;
  private readonly cancel = new AbortController();
  private cueVersion = 0;
  private disposed = false;

  unlock = () => {
    if (
      !this.active ||
      this.disposed ||
      typeof AudioContext === "undefined" ||
      this.context?.state === "running"
    )
      return;
    try {
      const ctx = (this.context ??= new AudioContext());
      if (ctx.state === "running") this.syncRoom();
      else
        void ctx
          .resume()
          .then(() => {
            if (this.disposed) return;
            if (this.active) this.syncRoom();
            else void ctx.suspend().catch(() => {});
          })
          .catch(() => {});
    } catch {
      // Sound is optional, even in a browser with an unavailable audio device.
    }
  };

  private load(id: Bed | Cue) {
    const cached = this.buffers.get(id);
    if (cached) return cached;
    const ctx = this.context!;
    const pending = fetch(`/audio/life-v1/${id}.mp3`, { signal: this.cancel.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Life sound unavailable");
        return response.arrayBuffer();
      })
      .then((data) => ctx.decodeAudioData(data));
    this.buffers.set(id, pending);
    void pending.catch(() => {
      if (this.buffers.get(id) === pending) this.buffers.delete(id);
    });
    return pending;
  }

  private play(buffer: AudioBuffer, loop: boolean) {
    const ctx = this.context!;
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    const playing = { source, gain };
    this.sources.add(playing);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      this.sources.delete(playing);
      if (this.effect === playing) this.effect = undefined;
    };
    return playing;
  }

  private tune(room: Room, seconds: number) {
    const time = this.context!.currentTime;
    const level = this.settings.ambience * (this.desired?.muffled ? 0.006 : 0.01);
    room.filter.frequency.setTargetAtTime(this.desired?.muffled ? 850 : 15500, time, 0.17);
    room.gain.gain.setTargetAtTime(level, time, seconds / 3);
  }

  private syncRoom() {
    const ctx = this.context;
    if (!ctx || ctx.state !== "running" || !this.active || !this.desired || !this.settings.ambience)
      return;
    const { bed } = this.desired;
    // Only the current long recording needs a cache entry. Fading sources
    // hold on to their own buffers until they finish.
    if (this.requested && this.requested !== bed) this.buffers.delete(this.requested);
    this.requested = bed;
    if (this.room?.bed === bed) {
      this.tune(this.room, 0.45);
      return;
    }
    void this.load(bed)
      .then((buffer) => {
        if (
          this.disposed ||
          !this.active ||
          this.desired?.bed !== bed ||
          this.room?.bed === bed ||
          !this.settings.ambience ||
          ctx.state !== "running"
        )
          return;
        const previous = this.room;
        if (previous) {
          previous.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.5);
          previous.source.stop(ctx.currentTime + 2.5);
        }
        const { source, gain } = this.play(buffer, true);
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.Q.value = -4;
        filter.frequency.value = this.desired.muffled ? 850 : 15500;
        source.connect(filter).connect(gain);
        gain.gain.value = 0;
        this.room = { source, gain, filter, bed };
        this.tune(this.room, 1.5);
        source.start();
      })
      .catch(() => {
        // If a room is unavailable, don't strand the player in the last venue.
        if (this.room && this.desired?.bed === bed && this.room.bed !== bed) {
          this.room.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
          this.room.source.stop(ctx.currentTime + 1.5);
          this.room = undefined;
        }
      });
  }

  update(space: Space | undefined, settings: LifeMix) {
    this.settings = settings;
    this.desired = space;
    this.active = !!space && settings.enabled && !document.hidden;
    if (!this.active || !settings.effects) this.stopCue();
    if (!this.active || !settings.ambience) {
      if (this.requested) this.buffers.delete(this.requested);
      this.requested = undefined;
      this.room = undefined;
      for (const sound of this.sources) if (sound.source.loop) sound.source.stop();
    }
    if (!this.active) {
      if (this.context?.state === "running") void this.context.suspend().catch(() => {});
      return;
    }
    if (this.effect) this.effect.gain.gain.value = settings.effects / 100;
    this.syncRoom();
  }

  stopCue() {
    this.cueVersion++;
    this.effect?.source.stop();
    this.effect = undefined;
  }

  async cue(id: Cue) {
    const ctx = this.context;
    if (!this.active || !this.settings.effects || ctx?.state !== "running") return;
    const issued = performance.now();
    const version = ++this.cueVersion;
    try {
      const buffer = await this.load(id);
      if (
        !this.active ||
        version !== this.cueVersion ||
        ctx.state !== "running" ||
        performance.now() - issued > 750
      )
        return;
      this.effect?.source.stop();
      const shot = this.play(buffer, false);
      shot.source.connect(shot.gain);
      shot.gain.gain.value = this.settings.effects / 100;
      this.effect = shot;
      shot.source.start();
    } catch {
      // A missed one-shot is never queued for later playback.
    }
  }

  close() {
    this.disposed = true;
    this.active = false;
    this.cancel.abort();
    for (const sound of this.sources) sound.source.stop();
    this.sources.clear();
    this.buffers.clear();
    void this.context?.close().catch(() => {});
  }
}
