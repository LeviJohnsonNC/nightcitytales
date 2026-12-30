/** A short-lived queue per audible scene. Limit the whole fetch/decode path
 * and keep completed samples in the scene across temporary mutes. */
export class SceneSamples {
  private readonly controller = new AbortController();
  private readonly started = new Set<string>();
  private active = 0;
  private waiting: string[] = [];

  constructor(
    private readonly context: AudioContext,
    private readonly buffers: Map<string, AudioBuffer>,
    private readonly ready: (url: string, buffer: AudioBuffer) => void,
  ) {}

  /** A cue just requested by the player jumps ahead of speculative loads. */
  queue(urls: string[]) {
    const needed = urls.filter((url) => !this.buffers.has(url) && !this.started.has(url));
    if (!needed.length) return;
    this.waiting = [...new Set([...needed, ...this.waiting])];
    this.pump();
  }
  stop() {
    this.controller.abort();
    this.waiting.length = 0;
  }
  private pump() {
    while (this.active < 3 && this.waiting.length) {
      const url = this.waiting.shift()!;
      this.started.add(url);
      this.active++;
      void this.read(url);
    }
  }
  private async read(url: string) {
    const { signal } = this.controller;
    try {
      const file = await fetch(url, { signal });
      if (signal.aborted || !file.ok) return;
      const data = await file.arrayBuffer();
      if (signal.aborted) return;
      const buffer = await this.context.decodeAudioData(data);
      // An in-flight decode can't be cancelled. Never replay a late cue.
      if (signal.aborted) return;
      this.buffers.set(url, buffer);
      this.ready(url, buffer);
    } catch {
      // An unavailable effect doesn't interrupt the game.
    } finally {
      this.active--;
      this.pump();
    }
  }
}
