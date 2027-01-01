import { afterEach, describe, expect, it, vi } from "vitest";
import { NO_GUESTS } from "@/engine/homeRoom";
import { flushGuests, guestsIn, HOME_GUESTS_FLAG, keepGuests } from "../homeGuests";

const save = vi.hoisted(() => vi.fn<(...args: unknown[]) => Promise<void>>());
vi.mock("@/lib/backend", () => ({ setCampaignFlag: save }));

const earlier = { ...NO_GUESTS, spare: { key: "y", name: "Yuri", day: 1, lives: true as const } };
const later = { ...earlier, spare: { ...earlier.spare, finished: { day: 2, from: 420 } } };

afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe("one guest flag across both views", () => {
  it("finishes a room save before writing the newer reply and keeps campaigns separate", async () => {
    let finish!: () => void;
    save
      .mockReturnValueOnce(
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
      )
      .mockResolvedValue(undefined);
    keepGuests("c", earlier);
    const closing = flushGuests("c");
    keepGuests("c", later);
    const reply = flushGuests("c");
    expect(guestsIn("c", [])).toBe(later);
    expect(guestsIn("other", [])).toBe(NO_GUESTS);
    expect(save).toHaveBeenCalledTimes(1);
    keepGuests("other", NO_GUESTS);
    expect(await flushGuests("other")).toBe(true);
    finish();
    expect(await closing).toBe(true);
    expect(await reply).toBe(true);
    // A future read comes from storage again once both writes are done.
    expect(guestsIn("c", [])).toBe(NO_GUESTS);
    expect(save.mock.calls).toEqual([
      ["c", HOME_GUESTS_FLAG, earlier],
      ["other", HOME_GUESTS_FLAG, NO_GUESTS],
      ["c", HOME_GUESTS_FLAG, later],
    ]);
  });
  it("a failed write cannot retry over a later reply after the room unmounts", async () => {
    vi.useFakeTimers();
    save.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    keepGuests("c", earlier);
    expect(await flushGuests("c")).toBe(false);
    expect(guestsIn("c", [])).toBe(earlier);
    keepGuests("c", later);
    expect(await flushGuests("c")).toBe(true);
    await vi.runAllTimersAsync();
    expect(await flushGuests("c")).toBe(true);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith("c", HOME_GUESTS_FLAG, later);
  });
});
