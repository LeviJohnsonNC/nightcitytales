import { describe, expect, it } from "vitest";
import { syncFixer } from "../fixerSync";

function clip(time: number, shown = true) {
  return Object.assign(new EventTarget(), {
    currentTime: time,
    duration: 8,
    playbackRate: 1,
    readyState: 4,
    HAVE_FUTURE_DATA: 3 as const,
    paused: false,
    seeking: false,
    dataset: shown ? { playing: "true" } : {},
  });
}

function pair(card = clip(3), face = clip(3)) {
  const stop = syncFixer(card as HTMLVideoElement, face as HTMLVideoElement);
  const tick = () => card.dispatchEvent(new Event("timeupdate"));
  return { card, face, stop, tick };
}

describe("the selected fixer's two views", () => {
  it("joins whichever view loads last, only once", () => {
    for (const late of ["card", "face"] as const) {
      const views = pair(clip(3, late !== "card"), clip(3, late !== "face"));
      const incoming = views[late];
      incoming.currentTime = 0;
      incoming.dispatchEvent(new Event("playing"));
      expect(incoming.currentTime).toBe(3);
      incoming.currentTime = 0.12;
      incoming.dispatchEvent(new Event("playing"));
      expect(incoming.currentTime).toBe(0.12);
      views.stop();
    }
  });

  it("can rejoin a corner already playing without ever moving that corner", () => {
    const { card, face, tick } = pair(clip(0, false), clip(5));
    card.dispatchEvent(new Event("playing"));
    expect(card.currentTime).toBe(5);
    face.currentTime = 5.25;
    face.dispatchEvent(new Event("playing"));
    tick();
    expect(face.currentTime).toBe(5.25);
    expect(face.playbackRate).toBe(1);
    expect(card.currentTime).toBe(5);
    expect(card.playbackRate).toBeCloseTo(1.08);
  });

  it("follows the shortest distance across the cut in both directions", () => {
    const { card, face, tick } = pair(clip(7.97), clip(0.01));
    tick();
    expect(card.playbackRate).toBeCloseTo(1.04);
    card.currentTime = 0.01;
    face.currentTime = 7.97;
    tick();
    expect(card.playbackRate).toBeCloseTo(0.96);
    face.currentTime = 7.999;
    tick();
    expect(card.playbackRate).toBe(1);
    expect(card.currentTime).toBe(0.01);
    expect(face.currentTime).toBe(7.999);
  });

  it("returns to full speed if a view stops, seeks or changes source", () => {
    for (const state of [
      { paused: true },
      { seeking: true },
      { readyState: 2 },
      { duration: Number.NaN },
      { duration: 7 },
    ]) {
      const { card, face, tick } = pair(clip(4), clip(3));
      tick();
      expect(card.playbackRate).toBeCloseTo(0.92);
      Object.assign(face, state);
      tick();
      expect(card.playbackRate).toBe(1);
    }
  });

  it("disconnects even a pending start when the player picks another fixer", () => {
    const { card, face, stop, tick } = pair(clip(2), clip(1, false));
    tick();
    stop();
    face.dispatchEvent(new Event("playing"));
    tick();
    expect(face.currentTime).toBe(1);
    expect(card.currentTime).toBe(2);
    expect(card.playbackRate).toBe(1);
  });
});
