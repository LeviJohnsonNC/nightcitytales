import { describe, expect, it, vi } from "vitest";
import { moveIn, newPet, NO_PETS, withPet, type KeptPets } from "@/engine/homeRoom";
import { HOME_PETS_FLAG, petsLine, petsOf } from "../homePet";
import { FlagKeeper } from "../flagKeeper";

const kept = (fond: number) => withPet(NO_PETS, { ...newPet("cat", "Boots", 1, 2), fond });
const campaign = { id: "c", day: 5 };

describe("who lives there", () => {
  it("is read off the campaign's own flag, and is nobody without one", () => {
    expect(petsOf({ flags: [], campaign }, moveIn()).here).toEqual([]);
    const flags = [{ flag: HOME_PETS_FLAG, value: JSON.parse(JSON.stringify(kept(4))) }];
    const pets = petsOf({ flags, campaign }, moveIn());
    expect(pets.here.map((p) => p.name)).toEqual(["Boots"]);
    expect(petsLine(pets)).toContain("Boots, their cat");
    expect(petsLine(petsOf({ flags: [], campaign }, moveIn()))).toBe("");
  });
});

describe("writing it down", () => {
  it("waits a moment, and writes only the latest", async () => {
    vi.useFakeTimers();
    const save = vi.fn(async () => {});
    const keeper = new FlagKeeper<KeptPets>(save, 100);
    keeper.change(kept(1));
    keeper.change(kept(2));
    await vi.advanceTimersByTimeAsync(150);
    expect(save.mock.calls).toEqual([[kept(2)]]);
    vi.useRealTimers();
  });
  it("goes on trying after a write that failed, and never puts an older one on top", async () => {
    vi.useFakeTimers();
    let works = false;
    const wrote: number[] = [];
    const keeper = new FlagKeeper<KeptPets>(async (k) => {
      if (!works) throw new Error("offline");
      wrote.push(k.cat!.fond);
    }, 100);
    keeper.change(kept(1));
    expect(await keeper.flush()).toBe(false);
    keeper.change(kept(3));
    works = true;
    await vi.advanceTimersByTimeAsync(2000);
    expect(wrote).toEqual([3]);
    expect(await keeper.flush()).toBe(true);
    vi.useRealTimers();
  });
  it("does not say it is done while one is still on its way", async () => {
    const wrote: number[] = [];
    const keeper = new FlagKeeper<KeptPets>(async (k) => {
      await new Promise((r) => setTimeout(r, 10));
      wrote.push(k.cat!.fond);
    }, 1);
    keeper.change(kept(1));
    const first = keeper.flush();
    keeper.change(kept(2));
    expect(await keeper.flush()).toBe(true);
    await first;
    expect(wrote).toEqual([1, 2]);
  });
});
