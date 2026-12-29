import { afterEach, describe, expect, it } from "vitest";
import {
  armDescent,
  descentArmed,
  descentElapsed,
  disarmDescent,
  skipDescent,
  descentSkipped,
  justSkipped,
} from "../descentClock";

afterEach(() => disarmDescent());

describe("when the descent began", () => {
  it("is measured from the press, whichever screen asks", () => {
    armDescent(1000);
    expect(descentArmed(1500)).toBe(true);
    expect(descentElapsed(3500)).toBe(2500);
    expect(descentElapsed(4000)).toBe(3000);
  });

  it("is not under way until somebody presses the button", () => {
    expect(descentArmed(5000)).toBe(false);
  });

  it("starts now for a screen that mounts with none under way, as on a reload", () => {
    expect(descentElapsed(7000)).toBe(0);
    expect(descentElapsed(7400)).toBe(400);
  });

  it("gives up on a descent from long ago", () => {
    armDescent(0);
    expect(descentArmed(121_000)).toBe(false);
    expect(descentElapsed(121_000)).toBe(0);
  });

  it("is cancelled for a campaign that has no opening to descend into", () => {
    armDescent(0);
    disarmDescent();
    expect(descentArmed(10)).toBe(false);
  });
});

it("shares one skip through navigation, consumes rapid taps and resets on a new press", () => {
  armDescent(100);
  const tap = { clientX: 310, clientY: 570 };
  skipDescent(500, tap);
  expect(descentElapsed(750)).toBe(650);
  expect(descentSkipped()).toBe(true);
  expect(justSkipped({ ...tap, clientY: 580 }, 710)).toBe(true);
  expect(justSkipped({ ...tap, clientY: 455 }, 710)).toBe(false);
  expect(justSkipped(tap, 900)).toBe(false);
  armDescent(920);
  expect(descentSkipped()).toBe(false);
  skipDescent(980);
  expect(justSkipped(tap, 990)).toBe(false);
});
