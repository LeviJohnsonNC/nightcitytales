import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { forgetOpening, openingInTab } from "../openingDraft";

const scene = {
  title: "Room Tone",
  paragraphs: ["The tape ends on a breath.", "Someone whistles back."],
  replies: {
    see_someone: "Is that the whistle again?",
    just_living: "The tape winds back.",
    role_action: "The meter jumps.",
  },
  provenance: {
    narrator: "life" as const,
    promptVersion: "opening-test",
    model: "local",
    servedModel: "test",
  },
};
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("sessionStorage", {
    getItem: (id: string) => store.get(id) ?? null,
    setItem: (id: string, text: string) => store.set(id, text),
    removeItem: (id: string) => store.delete(id),
  });
});
afterEach(() => vi.unstubAllGlobals());

it("can resume the same opening without a new request, keeping other campaigns separate", async () => {
  const write = vi.fn(async () => scene);
  expect((await openingInTab("a", write)).restored).toBe(false);
  expect(await openingInTab("a", write)).toEqual({ scene, restored: true });
  expect(write).toHaveBeenCalledTimes(1);
  await openingInTab("b", write);
  expect(write).toHaveBeenCalledTimes(2);
  forgetOpening("a");
  expect(store.size).toBe(1);
  expect((await openingInTab("b", write)).restored).toBe(true);
});

it("offers a retry after an interruption and never retries on its own", async () => {
  const write = vi.fn(async () => scene).mockRejectedValueOnce(new Error("interrupted"));
  await expect(openingInTab("a", write)).rejects.toThrow("interrupted");
  await expect(openingInTab("a", write)).rejects.toThrow(/Try again/);
  expect(write).toHaveBeenCalledTimes(1);
  forgetOpening("a");
  await openingInTab("a", write);
  expect(write).toHaveBeenCalledTimes(2);
});

it("lets a player without browser storage read the same story", async () => {
  vi.stubGlobal("sessionStorage", undefined);
  expect((await openingInTab("a", async () => scene)).scene).toEqual(scene);
  expect(() => forgetOpening("a")).not.toThrow();
});
