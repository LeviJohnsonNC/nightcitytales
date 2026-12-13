import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createPlaybackQueue,
  frameDuration,
  paceExchange,
  playbackView,
  publishCombatFrames,
  subscribeCombatFrames,
  type PlaybackFrame,
  type PlaybackState,
} from "../combatPlayback";
import type { LiveEncounter } from "@/features/campaign/encounterState";
const live = { id: "e", version: 3 } as LiveEncounter;
const frame = (sequence: number): PlaybackFrame => ({
  sequence,
  live,
  kind: "attack",
  text: `Shot ${sequence}`,
});
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
describe("combat presentation queue", () => {
  it("plays saved frames in order even when another batch arrives during playback", () => {
    const states: PlaybackState[] = [];
    const queue = createPlaybackQueue((state) => states.push(state), false);
    queue.enqueue([frame(1), frame(2)]);
    queue.enqueue([frame(3)]);
    expect(states.at(-1)?.frame?.sequence).toBe(1);
    const firstStart = states.at(-1)?.frame?.startedAt;
    expect(firstStart).toBe(Date.now());
    vi.runAllTimers();
    expect(states.filter((s) => s.playing).map((s) => s.frame?.sequence)).toEqual([1, 2, 3]);
    expect(states.at(-1)?.playing).toBe(false);
    expect(states.at(-1)?.frame?.startedAt).toBe(
      firstStart! + 2 * frameDuration(paceExchange([frame(1)], "Quick")[0]!),
    );
    queue.dispose();
  });
  it("skips to the last saved result without replaying pending frames", () => {
    const listener = vi.fn();
    const queue = createPlaybackQueue(listener, false);
    queue.enqueue([frame(1), frame(2), frame(3)]);
    queue.skip();
    expect(listener.mock.lastCall?.[0]).toMatchObject({
      playing: false,
      frame: { sequence: 3, animate: false },
    });
    const calls = listener.mock.calls.length;
    vi.runAllTimers();
    expect(listener).toHaveBeenCalledTimes(calls);
    expect(live.version).toBe(3);
    queue.dispose();
  });
  it("cancels timers and ignores arrivals after unmount", () => {
    const listener = vi.fn();
    const queue = createPlaybackQueue(listener, false);
    queue.enqueue([frame(1), frame(2)]);
    queue.dispose();
    queue.enqueue([frame(3)]);
    vi.runAllTimers();
    expect(listener).toHaveBeenCalledTimes(1);
  });
  it("disables animation and finishes quickly for reduced motion", () => {
    const listener = vi.fn();
    const queue = createPlaybackQueue(listener, true);
    queue.enqueue([frame(1), frame(2)]);
    expect(listener.mock.lastCall?.[0].frame.animate).toBe(false);
    vi.advanceTimersByTime(160);
    expect(listener.mock.lastCall?.[0].playing).toBe(false);
    queue.dispose();
  });
  it("isolates campaigns and does not replay old events to a new subscriber", () => {
    const a = vi.fn(),
      b = vi.fn();
    const stop = subscribeCombatFrames("a", a),
      stopB = subscribeCombatFrames("b", b);
    publishCombatFrames("a", [frame(1)]);
    expect(a).toHaveBeenCalledOnce();
    expect(b).not.toHaveBeenCalled();
    stop();
    publishCombatFrames("a", [frame(2)]);
    expect(a).toHaveBeenCalledOnce();
    stopB();
    const later = vi.fn();
    const end = subscribeCombatFrames("a", later);
    expect(later).not.toHaveBeenCalled();
    end();
  });
});

describe("playback and query handoff", () => {
  it("holds the last saved frame and locks input while the query is stale", () => {
    const state = { frame: frame(1), playing: false };
    expect(playbackView(state, { ...live, version: 2 })).toMatchObject({
      locked: true,
      frame: { sequence: 1 },
    });
    expect(playbackView(state, live)).toEqual({ locked: false, frame: null });
  });
  it("shows a finishing encounter through its last frame, then lets it close", () => {
    expect(playbackView({ frame: frame(1), playing: true }, null).locked).toBe(true);
    expect(playbackView({ frame: frame(1), playing: false }, null).frame).toBeNull();
  });
  it("never substitutes a previous encounter's visuals for a new fight", () => {
    expect(playbackView({ frame: frame(1), playing: true }, { ...live, id: "new" })).toEqual({
      locked: false,
      frame: null,
    });
  });
});

it("paces walking by the saved route and keeps the queue locked until it finishes", () => {
  const short = {
    ...frame(1),
    kind: "move" as const,
    path: [
      { x: 1, y: 1 },
      { x: 3, y: 1 },
    ],
  };
  const long = {
    ...short,
    path: [
      { x: 1, y: 1 },
      { x: 7, y: 1 },
      { x: 7, y: 7 },
    ],
  };
  expect(frameDuration(short)).toBeGreaterThan(650);
  expect(frameDuration(long)).toBeGreaterThan(frameDuration(short));
  expect(frameDuration(long)).toBeLessThanOrEqual(1800);
  const states: PlaybackState[] = [];
  const queue = createPlaybackQueue((state) => states.push(state), false, "Full");
  queue.enqueue([long]);
  vi.advanceTimersByTime(frameDuration(long) - 1);
  expect(states.at(-1)?.playing).toBe(true);
  vi.advanceTimersByTime(1);
  expect(states.at(-1)?.playing).toBe(false);
  queue.dispose();
});

it("fits a routine exchange in three seconds and keeps each of three rescue replies", () => {
  const move = (i: number): PlaybackFrame => ({
    ...frame(i),
    kind: "move",
    actorId: "a" + i,
    path: [
      { x: 1, y: 1 },
      { x: 13, y: 1 },
    ],
  });
  const routine = [move(1), frame(2), move(3), frame(4)];
  // Two longer walks and impacts must also leave headroom for rendering.
  const crossed = paceExchange(
    routine.map((f) =>
      f.kind === "move"
        ? {
            ...f,
            path: [
              { x: 1, y: 1 },
              { x: 15, y: 1 },
            ],
          }
        : { ...f, kind: "attack" as const },
    ),
    "Quick",
  );
  expect(crossed.reduce((sum, f) => sum + frameDuration(f), 0)).toBeLessThan(2500);
  expect(frameDuration(crossed[1]!)).toBeGreaterThanOrEqual(610);
  const arrivals = [1, 3, 5].flatMap((i) => [
    move(i),
    {
      ...frame(i + 1),
      actorId: "a" + i,
      kind: "status" as const,
      beat: { kind: "escape" as const, speech: "Safe", label: "Out" },
    },
  ]);
  const duration = (frames: PlaybackFrame[]) =>
    frames.reduce((sum, f) => sum + frameDuration(f), 0);
  const paced = paceExchange(arrivals, "Quick");
  expect(duration(paceExchange(routine, "Quick"))).toBeLessThan(3000);
  expect(duration(paced)).toBeLessThan(6000);
  expect(duration(paced)).toBeGreaterThan(4000);
  for (const beat of paced.filter((f) => f.beat?.speech))
    expect(frameDuration(beat)).toBeGreaterThanOrEqual(1250);
  expect(paced.filter((f) => f.beat?.speech).map((f) => f.approach)).toEqual([
    move(1).path,
    move(3).path,
    move(5).path,
  ]);
  expect(duration(paceExchange(arrivals, "Full"))).toEqual(duration(arrivals));
  expect(arrivals[0]?.timing).toBeUndefined();
});

it("switches to Instant during a response without re-scheduling, unlocking stale input or missing the last save", () => {
  const states: PlaybackState[] = [];
  const queue = createPlaybackQueue((s) => states.push(s), false);
  queue.enqueue([frame(1), frame(2)]);
  queue.setPace("Instant");
  expect(states.at(-1)).toMatchObject({ playing: false, frame: { sequence: 2, animate: false } });
  queue.enqueue([frame(3), frame(4)]);
  vi.runAllTimers();
  expect(states).toHaveLength(3);
  expect(playbackView(states.at(-1)!, { ...live, version: 2 })).toMatchObject({
    locked: true,
    frame: { sequence: 4 },
  });
  expect(playbackView(states.at(-1)!, live).locked).toBe(false);
  queue.dispose();
});

it.each(["Quick", "Full", "Instant"] as const)(
  "keeps actor boundaries off screen at %s pace",
  (pace) => {
    const states: PlaybackState[] = [];
    const queue = createPlaybackQueue((s) => states.push(s), false, pace);
    const turn = { ...frame(1), kind: "turn" as const, actorId: "guard" };
    queue.enqueue([turn]);
    expect(states).toHaveLength(0);
    queue.enqueue([turn, frame(2), turn]);
    vi.runAllTimers();
    expect(states.every((s) => s.frame?.sequence === 2)).toBe(true);
    expect(states.at(-1)?.playing).toBe(false);
    queue.dispose();
  },
);

it("coalesces connected travel only and adds no Quick handover delay", () => {
  const a = {
    ...frame(1),
    kind: "move" as const,
    actorId: "runner",
    path: [
      { x: 1, y: 1 },
      { x: 3, y: 1 },
    ],
  };
  const b = {
    ...a,
    sequence: 2,
    path: [
      { x: 3, y: 1 },
      { x: 5, y: 1 },
    ],
  };
  expect(paceExchange([a, b], "Quick")).toMatchObject([
    { sequence: 2, path: [...a.path, b.path[1]] },
  ]);
  expect(paceExchange([a, b], "Full")).toHaveLength(2);
  expect(paceExchange([a, { ...b, actorId: "other" }], "Quick")).toHaveLength(2);
  expect(paceExchange([a, { ...b, live: { ...live, version: 4 } }], "Quick")).toHaveLength(2);
  const listener = vi.fn();
  const queue = createPlaybackQueue(listener, false);
  queue.enqueue([{ ...frame(3), kind: "turn" }]);
  expect(listener).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
  queue.dispose();
});
