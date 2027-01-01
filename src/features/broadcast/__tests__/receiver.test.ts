import { describe, expect, it, vi } from "vitest";
import { tune } from "../feed";
import { Receiver } from "../receiver";
import { channels } from "../catalog";

describe("the receiver clock", () => {
  it("opens on a still frame, freezes the current picture and resumes without skipping", () => {
    const set = new Receiver(tune([]));
    set.freeze();
    const still = set.seconds;
    expect(still).toBeGreaterThan(0);
    expect(set.read().paused).toBe(false);
    set.advance(3000);
    expect(set.seconds).toBe(still);
    set.advance(3100);
    const mid = set.seconds;
    expect(mid).toBeCloseTo(still + 0.1);
    set.freeze();
    set.freeze();
    set.advance(24000);
    expect(set.seconds).toBe(mid);
    set.advance(24100);
    expect(set.seconds).toBeCloseTo(mid + 0.1);
    set.pause(true);
    set.freeze();
    expect(set.read().paused).toBe(true);
  });
  it("cuts only at the end of a programme and has no timer", () => {
    const set = new Receiver(tune([]));
    const change = vi.fn();
    const stop = set.subscribe(change);
    for (let i = 0; i < 80; i++) set.advance(i * 100);
    expect(set.current.show).toBe("vellum");
    expect(change).not.toHaveBeenCalled();
    set.advance(8125);
    expect(set.current.show).toBe("traffic");
    expect(change).toHaveBeenCalledOnce();
    stop();
    set.select(-1);
    expect(change).toHaveBeenCalledOnce();
    expect(set.current.show).toBe("sunspit");
    set.select(set.read().index + 1);
    expect(set.current.show).toBe("vellum");
  });
  it("never catches up after a hidden interval, pause, or handoff", () => {
    const set = new Receiver(tune([]));
    set.advance(100);
    set.advance(200);
    set.suspend();
    set.advance(96000);
    expect(set.seconds).toBeCloseTo(0.1);
    set.pause(true);
    set.advance(295000);
    set.pause(false);
    set.advance(300000);
    expect(set.seconds).toBeCloseTo(0.1);
  });
  it("starts on the finished art with reduced motion and stays manual across cuts", () => {
    const set = new Receiver(tune([]));
    set.still();
    for (const [index, p] of set.edition.lineup.entries()) {
      set.select(index);
      const end = channels[p.show].seconds;
      expect(set.seconds).toBeGreaterThan(end * 0.66);
      expect(set.seconds).toBeLessThan(end);
      const time = set.seconds;
      set.advance(150000);
      expect(set.seconds).toEqual(time);
    }
  });
});
