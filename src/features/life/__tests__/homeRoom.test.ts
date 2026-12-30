/** The home in the game: what is saved, what is paid and what a night does, on an in-memory
 * campaign that can drop its connection between any two writes. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AS_WORN,
  buy,
  squareUp,
  type HomeRoom,
  type KeptHome,
  type ReadyRequest,
} from "@/engine/homeRoom";
import { deathSaveEventData } from "@/engine";
import { gunsOf } from "@/features/campaign/homeGiven";
import { addressOf, buildingsFor, getVendor, housingText, shopStock } from "@/engine";
import { campaignHome, homeOf } from "@/features/campaign/home";
import { commitMove } from "@/features/campaign/moving";
import { HOME_ROOM_FLAG, noteHome, saveHome } from "@/features/campaign/homeRoom";
import { HomeKeeper } from "@/features/home/homeKeeper";
import type { MoveHousePayload } from "@/lib/backend";
import { purchase } from "@/features/campaign/shopping";
import { getReadyAtHome, loadLife, sleepAtHome } from "../lifeOps";
import { CAMPAIGN_ID, fakeBackend, freshDb, type Db } from "./lifeTurnHarness";

let db: Db = freshDb();
/** Where that campaign's character lives. */
let AT = "";
/** Writes left before the connection goes, or null for a good one. */
let writes: number | null = null;
function drops<A extends unknown[], R>(f: (...args: A) => Promise<R>) {
  return async (...args: A) => {
    if (writes !== null && writes-- <= 0) throw new Error("offline");
    return f(...args);
  };
}
vi.mock("@/lib/backend", async () => {
  const harness = await import("./lifeTurnHarness");
  const fake = harness.fakeBackend(() => db);
  return {
    ...fake,
    setCampaignFlag: drops(fake.setCampaignFlag),
    updateCampaignVitals: drops(fake.updateCampaignVitals),
    // What the transaction does: all of it, or none of it for a campaign that has changed.
    moveHouse: drops(async ({ expected, move }: MoveHousePayload) => {
      if (expected.eurobucks !== db.vitals.eurobucks) throw new Error("campaign changed");
      db.vitals.eurobucks -= move.deposit;
      Object.assign(db.campaign, {
        housing_id: move.to_housing,
        lifestyle_id: move.to_lifestyle,
        home_place_key: move.to_place,
        location_key: move.to_place,
        day: move.day_after,
        minute: move.minute_after,
      });
      return { ...move, day: move.day_after } as never;
    }),
  };
});

const kept = () => db.flags.find((f) => f.flag === HOME_ROOM_FLAG)?.value as unknown as KeptHome;
const put = (home: HomeRoom, good: string, x: number, y: number) => {
  const out = buy(home, squareUp(home, { good, x, y, turn: 0 }));
  if (!out.ok) throw new Error(out.reason);
  return out.home;
};
beforeEach(() => {
  db = freshDb({ eurobucks: 1000 });
  writes = null;
  AT = addressOf(campaignHome(db.campaign, db.character));
});

describe("the room in the campaign", () => {
  it("is a bare container with the campaign's own money, until something is written", async () => {
    const { homeRoom } = await loadLife(CAMPAIGN_ID);
    expect(homeRoom).toMatchObject({ rev: 0, room: { plan: "container", eurobucks: 1000 } });
    expect(kept()).toBeUndefined();
  });
  it("has what they came with in a box, and nothing more", async () => {
    const { room } = (await loadLife(CAMPAIGN_ID)).homeRoom!;
    expect(room.boxes.length).toBeGreaterThan(0);
    expect(room.items.every((it) => it.of === "house")).toBe(true);
  });
  it("comes back as it was left, and paid for", async () => {
    const { room } = (await loadLife(CAMPAIGN_ID)).homeRoom!;
    const next = put(room, "floorlamp", 4, 2.5);
    const spent = room.eurobucks - next.eurobucks;
    await saveHome(CAMPAIGN_ID, { room: next, spent, rev: 0, by: "a", at: AT });
    expect(db.vitals.eurobucks).toBe(1000 - spent);
    expect((await loadLife(CAMPAIGN_ID)).homeRoom).toEqual({ room: next, rev: 1, at: AT });
  });
  it("is never started again over one that could not be read", async () => {
    db.flags.push({ flag: HOME_ROOM_FLAG, value: { v: 9 } } as never);
    await expect(loadLife(CAMPAIGN_ID)).rejects.toThrow("could not be read");
    expect(kept()).toEqual({ v: 9 });
  });
  it("charges once, wherever the connection drops", async () => {
    for (const after of [0, 1, 2]) {
      db = freshDb({ eurobucks: 1000 });
      writes = null;
      const { room } = (await loadLife(CAMPAIGN_ID)).homeRoom!;
      const next = put(room, "floorlamp", 4, 2.5);
      const now = { room: next, spent: 1000 - next.eurobucks, rev: 0, by: "a", at: AT };
      writes = after;
      await expect(saveHome(CAMPAIGN_ID, now), `${after}`).rejects.toThrow("offline");
      writes = null;
      // The page was closed, and opened again...
      if (after > 0) {
        const back = await loadLife(CAMPAIGN_ID);
        expect(back.homeRoom!.room, `${after}`).toEqual(next);
        expect(back.vitals.eurobucks).toBe(next.eurobucks);
        expect(kept().bill).toBeNull();
      }
      // ...or was not, and sent it again.
      expect((await saveHome(CAMPAIGN_ID, now)).ok).toBe(true);
      expect(db.vitals.eurobucks, `${after}`).toBe(next.eurobucks);
      expect(kept()).toMatchObject({ rev: 1, tab: now.spent });
    }
  });
});

describe("keeping it while it is done up", () => {
  const open = async () => {
    const start = (await loadLife(CAMPAIGN_ID)).homeRoom!;
    const seen = { purse: vi.fn(), behind: vi.fn(), safe: vi.fn(), saved: vi.fn() };
    const keeper = new HomeKeeper(start, {
      save: (now) => saveHome(CAMPAIGN_ID, now),
      note: (k, things) => noteHome(CAMPAIGN_ID, 3, k, things),
      ...seen,
    });
    return { room: start.room, keeper, ...seen };
  };
  it("keeps the outfit through a campaign reload without charging for furniture or taking a turn", async () => {
    const { room, keeper, safe } = await open();
    const wardrobe = {
      ...AS_WORN,
      wear: "street",
      cut: "duster",
      color: "ice",
      print: "wings",
      attitude: "loose",
    } as const;
    const before = structuredClone({ vitals: db.vitals, campaign: db.campaign, events: db.events });
    keeper.change({ ...room, wardrobe });
    expect(await keeper.done()).toBe(true);
    expect(safe).toHaveBeenLastCalledWith(true);
    const restored = (await loadLife(CAMPAIGN_ID)).homeRoom!;
    expect(restored.room).toEqual({ ...room, wardrobe });
    expect(kept().room.wardrobe).toEqual(wardrobe);
    expect({ vitals: db.vitals, campaign: db.campaign, events: db.events }).toEqual(before);
  });
  it("carries on from what there is, when money came in from elsewhere", async () => {
    const { room, keeper, purse } = await open();
    const lamp = put(room, "floorlamp", 4, 2.5);
    keeper.change(lamp);
    db.vitals.eurobucks = 1500;
    expect(await keeper.flush()).toBe(true);
    expect(db.vitals.eurobucks).toBe(lamp.eurobucks + 500);
    expect(purse).toHaveBeenLastCalledWith(lamp.eurobucks + 500);
    keeper.balance(2000);
    expect(purse).toHaveBeenLastCalledWith(2000);
  });
  it("still charges for what was bought while it was sending", async () => {
    const { room, keeper } = await open();
    const one = put(room, "floorlamp", 4, 2.5);
    keeper.change(one);
    const first = keeper.flush();
    const two = put(one, "floorlamp", 6, 2.5);
    keeper.change(two);
    expect(await first).toBe(true);
    expect(db.vitals.eurobucks).toBe(two.eurobucks);
    expect(kept().room.items).toEqual(two.items);
  });
  it("goes on trying, and says it is not safe yet", async () => {
    vi.useFakeTimers();
    const { room, keeper, safe } = await open();
    writes = 1;
    keeper.change(put(room, "floorlamp", 4, 2.5));
    expect(await keeper.flush()).toBe(false);
    expect(safe).toHaveBeenLastCalledWith(false);
    writes = null;
    await vi.advanceTimersByTimeAsync(5000);
    expect(safe).toHaveBeenLastCalledWith(true);
    expect(db.vitals.eurobucks).toBe(put(room, "floorlamp", 4, 2.5).eurobucks);
    vi.useRealTimers();
  });
  it("stops, rather than write over what another page did", async () => {
    const { room, keeper, behind } = await open();
    const theirs = put(room, "sofa", 4, 2.5);
    await saveHome(CAMPAIGN_ID, {
      room: theirs,
      spent: 1000 - theirs.eurobucks,
      rev: 0,
      by: "another",
      at: AT,
    });
    keeper.change(put(room, "floorlamp", 4, 2.5));
    expect(await keeper.flush()).toBe(false);
    expect(behind).toHaveBeenCalledWith("behind");
    expect(kept().room.items).toEqual(theirs.items);
  });
  it("leaves one line in the record however much was done", async () => {
    const { room, keeper } = await open();
    const lamp = put(room, "floorlamp", 4, 2.5);
    keeper.change(lamp);
    await keeper.flush();
    keeper.change(put(lamp, "floorlamp", 6, 2.5));
    expect(await keeper.done()).toBe(true);
    expect(await keeper.done()).toBe(true);
    const rows = db.events.filter((e) => e.type === "home_furnished");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.summary).toBe(
      `Did up the place: floor lamp x2. ${1000 - db.vitals.eurobucks}eb.`,
    );
    expect(kept().tab).toBe(0);
  });
});

describe("a night in your own bed", () => {
  it("moves the clock to the morning, mends what a night mends and opens the day", async () => {
    db.campaign.location_key = homeOf(db).at;
    db.campaign.minute = 21 * 60;
    db.vitals.hp_current = 20;
    const { up, mended } = await sleepAtHome(CAMPAIGN_ID);
    expect(up).toEqual({ day: 4, minute: 7 * 60 });
    expect(db.campaign).toMatchObject({ day: 4, minute: 7 * 60 });
    expect(mended).toBeGreaterThan(0);
    expect(db.vitals.hp_current).toBe(20 + mended);
    const types = db.events.map((e) => e.type);
    expect(types.filter((t) => t === "day_began")).toHaveLength(1);
    expect(db.events.find((e) => e.type === "life_action")!.summary).toBe(
      "Slept at home until 7:00 AM.",
    );
  });
  it("is only for somebody who is there", async () => {
    db.campaign.location_key = "o3";
    if (homeOf(db).here) return;
    await expect(sleepAtHome(CAMPAIGN_ID)).rejects.toThrow("at home");
  });
});

describe("what living there does for them", () => {
  beforeEach(() => void (db.campaign.location_key = homeOf(db).at));
  const chromed = () => {
    db.campaign.location_key = homeOf(db).at;
    db.cyberware = [{ id: "c1", item_id: "cybereye", humanity_loss_rolled: 30 }] as never;
    Object.assign(db.vitals, { humanity_current: 30, humanity_max: 60 });
  };
  it("gives back some of what chrome took, once for each morning", async () => {
    chromed();
    Object.assign(db.campaign, { day: 3, minute: 23 * 60 });
    expect(await sleepAtHome(CAMPAIGN_ID)).toMatchObject({ back: 1, humanity: 31 });
    // Back to bed at breakfast: the same morning, or a nap in the afternoon.
    expect((await sleepAtHome(CAMPAIGN_ID)).back).toBe(0);
    Object.assign(db.campaign, { day: 5, minute: 60 });
    expect((await sleepAtHome(CAMPAIGN_ID)).back).toBe(1);
    expect(db.vitals.humanity_current).toBe(32);
    // A bare container only wins back so much, whatever it is asked.
    for (let day = 6; day < 20; day++) {
      Object.assign(db.campaign, { day, minute: 23 * 60 });
      await sleepAtHome(CAMPAIGN_ID);
    }
    expect(db.vitals.humanity_current).toBe(33);
  });
  it("never gives the same night twice, wherever the connection drops", async () => {
    for (let good = 0; good < 5; good++) {
      db = freshDb();
      chromed();
      Object.assign(db.campaign, { day: 3, minute: 23 * 60 });
      writes = good;
      await sleepAtHome(CAMPAIGN_ID).catch(() => undefined);
      writes = null;
      await sleepAtHome(CAMPAIGN_ID);
      expect(db.vitals.humanity_current, `after ${good}`).toBeLessThanOrEqual(31);
    }
  });
  const cooking = async () => {
    const { room } = (await loadLife(CAMPAIGN_ID)).homeRoom!;
    const next = put(room, "hotplate", 4, 2.5);
    await saveHome(CAMPAIGN_ID, {
      room: next,
      spent: room.eurobucks - next.eurobucks,
      rev: 0,
      by: "a",
      at: AT,
    });
    return {
      id: "meal",
      use: "cook",
      item: next.items.find((it) => it.good === "hotplate")!.id,
      replaces: null,
    } satisfies ReadyRequest;
  };
  it("gets them ready with what is there, for an hour, and keeps it", async () => {
    await expect(
      getReadyAtHome(CAMPAIGN_ID, { id: "meal", use: "cook", item: 1, replaces: null }),
    ).rejects.toThrow("nothing here");
    const meal = await cooking();
    const { minute } = db.campaign;
    const { ready, found } = await getReadyAtHome(CAMPAIGN_ID, meal);
    expect([ready.hp, found]).toEqual([6, null]);
    expect(db.campaign.minute).toBe(minute + 60);
    const { home } = await loadLife(CAMPAIGN_ID);
    expect(home).toMatchObject({ ready: { id: "meal" }, had: false });
    await getReadyAtHome(CAMPAIGN_ID, meal);
    expect(db.campaign.minute).toBe(minute + 60);
    expect(db.flags.filter((f) => f.flag === "home_ready")).toHaveLength(1);
    expect(db.events.filter((e) => e.type === "life_action")).toHaveLength(1);
  });
  it("rechecks the clicked item and the bonus being replaced before charging", async () => {
    Object.assign(db.campaign, {
      housing_id: "studio_apartment",
      home_place_key: "p4",
      location_key: "p4",
    });
    const { room } = (await loadLife(CAMPAIGN_ID)).homeRoom!;
    const at = (good: string) => room.items.find((it) => it.good === good)!.id;
    const clean = { id: "clean", item: at("shower"), use: "shower", replaces: null } as const;
    const meal = { id: "meal", item: at("cooker"), use: "cook", replaces: null } as const;
    const { minute } = db.campaign;
    await expect(getReadyAtHome(CAMPAIGN_ID, { ...clean, item: at("sink") })).rejects.toThrow(
      "nothing here",
    );
    await expect(getReadyAtHome(CAMPAIGN_ID, { ...clean, id: "meal" })).rejects.toThrow(
      "nothing here",
    );
    expect(db.campaign.minute).toBe(minute);
    await getReadyAtHome(CAMPAIGN_ID, clean);
    await expect(getReadyAtHome(CAMPAIGN_ID, meal)).rejects.toThrow("changed");
    expect((await loadLife(CAMPAIGN_ID)).home.ready?.label).toBe("Scrubbed up");
    expect(db.campaign.minute).toBe(minute + 60);
    await getReadyAtHome(CAMPAIGN_ID, { ...meal, replaces: "clean" });
    expect((await loadLife(CAMPAIGN_ID)).home.ready?.id).toBe("meal");
    expect(db.campaign.minute).toBe(minute + 120);
    expect(db.events.filter((e) => e.type === "life_action").map((e) => e.data)).toEqual([
      { ready: "clean", day: 3 },
      { ready: "meal", day: 3 },
    ]);
  });
  it("only at home, and once for a job", async () => {
    const meal = await cooking();
    Object.assign(db.campaign, { phase: "job", current_mission_id: "job_1" });
    db.flags.push({ flag: "home_ready", value: { id: "meal", on: "job_1" } } as never);
    await expect(getReadyAtHome(CAMPAIGN_ID, meal)).rejects.toThrow("head start");
    db.campaign.current_mission_id = "job_2";
    expect((await getReadyAtHome(CAMPAIGN_ID, meal)).ready.id).toBe("meal");
    db.campaign.location_key = homeOf(db).at === "g2" ? "l1" : "g2";
    await expect(getReadyAtHome(CAMPAIGN_ID, meal)).rejects.toThrow("at home");
  });
});

describe("moving house", () => {
  const studio = {
    housingId: "studio_apartment",
    lifestyleId: "kibble",
    placeKey: buildingsFor("studio_apartment")[0]!.key,
  };
  it("sells a home of their own once, wherever the connection drops, and brings what was in it", async () => {
    for (let good = 0; good < 7; good++) {
      db = freshDb({ eurobucks: 1000 });
      const old = campaignHome(db.campaign, db.character);
      Object.assign(db.campaign, {
        housing_id: housingText({ ...old, owned: true }),
        lifestyle_id: old.lifestyleId,
        home_place_key: old.placeKey,
      });
      writes = null;
      const { room } = (await loadLife(CAMPAIGN_ID)).homeRoom!;
      const next = put(room, "floorlamp", 4, 2.5);
      const at = addressOf(campaignHome(db.campaign, db.character));
      await saveHome(CAMPAIGN_ID, {
        room: next,
        spent: 1000 - next.eurobucks,
        rev: 0,
        by: "a",
        at,
      });
      writes = good;
      await commitMove(await loadLife(CAMPAIGN_ID), studio).catch(() => {});
      writes = null;
      let life = await loadLife(CAMPAIGN_ID);
      if (life.homeRoom!.room.plan !== "studio") {
        // Nothing has been sold until they have gone.
        expect(life.vitals.eurobucks, `${good}`).toBe(next.eurobucks);
        await commitMove(life, studio);
        life = await loadLife(CAMPAIGN_ID);
      }
      expect(life.vitals.eurobucks, `${good}`).toBe(next.eurobucks + 12_000 - 1500);
      expect(life.homeRoom!.room, `${good}`).toMatchObject({ plan: "studio" });
      expect(life.homeRoom!.room.boxes.map((b) => b.good)).toContain("floorlamp");
    }
  });
  it("does not carry them home for signing the papers on where they live", async () => {
    db = freshDb({ eurobucks: 20_000, location: "o3" });
    const old = campaignHome(db.campaign, db.character);
    expect(old.placeKey).not.toBe("o3");
    await commitMove(await loadLife(CAMPAIGN_ID), { ...old, owned: true });
    const life = await loadLife(CAMPAIGN_ID);
    expect(life.campaign.location_key).toBe("o3");
    expect(life.vitals.eurobucks).toBe(5000);
    expect(life.homeRoom!.room.plan).toBe("container");
  });
});

describe("what nobody can buy", () => {
  const boxed = async () => (await loadLife(CAMPAIGN_ID)).homeRoom!.room.boxes.map((b) => b.good);
  it("is their Role's own piece from the first night, and one for what they lived through", async () => {
    expect(await boxed()).toContain("r_solo");
    expect(await boxed()).not.toContain("t_slug");
    const { name } = db.character.character;
    const event = {
      type: "death_save",
      data: deathSaveEventData({ combatant: name, died: false }),
    };
    await fakeBackend(() => db).appendCampaignEvent({
      campaign_id: CAMPAIGN_ID,
      ...event,
    } as never);
    expect(await boxed()).toContain("t_slug");
    // Nothing was written to say so.
    expect(kept()).toBeUndefined();
  });
  it("is every gun they own, dearest first, with what is known of it", async () => {
    const { inventory } = await loadLife(CAMPAIGN_ID);
    const row = { ...inventory[0]!, quantity: 2, item_id: "heavy_pistol", id: "g1" };
    const guns = gunsOf([row, { ...row, id: "g2", quantity: 1, item_id: "assault_rifle" }]);
    expect(guns.map((g) => g.id)).toEqual(["assault_rifle", "heavy_pistol", "heavy_pistol"]);
    expect(
      gunsOf([
        { ...row, item_id: "basic_ammo" },
        { ...row, quantity: 0 },
      ]),
    ).toEqual([]);
    expect(guns[0]!.says).toBeNull();
  });
});

describe("furniture from a shop", () => {
  const shop = getVendor("home@s1");
  const buyIt = (itemId: string) =>
    purchase({ campaignId: CAMPAIGN_ID, vendorId: shop.id, kind: "home", itemId, quantity: 1 });
  /** What they have out this week. */
  const out = () =>
    shopStock({ vendor: shop, seed: CAMPAIGN_ID, day: db.campaign.day }).filter(
      (i) => i.price <= db.vitals.eurobucks,
    )[0]!;
  beforeEach(() => {
    db.vitals.eurobucks = 3000;
    db.campaign.location_key = "s1";
  });

  it("is paid for, in the record, and in a box by the door", async () => {
    const { itemId, price } = out();
    expect(await buyIt(itemId)).toMatchObject({ ok: true, spent: price });
    expect(db.vitals.eurobucks).toBe(3000 - price);
    const { homeRoom, inventory } = await loadLife(CAMPAIGN_ID);
    expect(homeRoom!.room.boxes.some((b) => b.good === itemId)).toBe(true);
    expect(inventory.some((row) => row.item_id === itemId)).toBe(false);
    expect(db.events.filter((e) => e.type === "purchase")).toHaveLength(1);
    // The shop's own line in the record is the only one it gets.
    expect(kept().tab).toBe(0);
    // There was only the one.
    expect(await buyIt(itemId)).toMatchObject({ ok: false });
    expect(db.vitals.eurobucks).toBe(3000 - price);
  });

  it("is never paid for without being theirs, wherever the connection drops", async () => {
    const { itemId, price } = out();
    for (let n = 0; n < 6; n++) {
      db = freshDb({ eurobucks: 3000 });
      db.campaign.location_key = "s1";
      writes = n;
      await buyIt(itemId).catch(() => null);
      writes = null;
      const { homeRoom, vitals } = await loadLife(CAMPAIGN_ID);
      const mine = homeRoom!.room.boxes.some((b) => b.good === itemId);
      expect(vitals.eurobucks, `after ${n} writes`).toBe(mine ? 3000 - price : 3000);
    }
  });
});
