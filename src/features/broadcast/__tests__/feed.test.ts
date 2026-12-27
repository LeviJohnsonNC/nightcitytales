import { describe, expect, it } from "vitest";
import { generateJob, placeChangedEventData, screamsheet, type SheetEvent } from "@/engine";
import { dayLabel, tune } from "../feed";

const clock = { day: 9, minute: 720 };
const handle = "Unlisted Name";
const row = (type: string, data: unknown, seq = 1): SheetEvent => ({
  id: "e" + seq,
  seq,
  type,
  data,
});
const job = (marks: string[], extra: Record<string, unknown> = {}) =>
  row("job_settled", {
    findings: marks.map((observation) => ({ observation, count: 1, because: "private" })),
    payment: { agreed: 500, paid: 500 },
    day: 9,
    ...extra,
  });
const print = (...events: SheetEvent[]) => screamsheet({ handle, events });
const desk = (events: SheetEvent[]) =>
  tune(print(...events), clock).lineup.find((p) => p.show === "desk");

describe("the broadcast desk", () => {
  it("cannot identify the sender of a published leak or use the receiving district as the scene", () => {
    const mission = generateJob(4);
    const item = print(job(["clean"], { missionId: mission.id, evidenceEnding: "leaked" }))[0]!;
    expect(item.kicker).toBe("LEAKED FILE");
    expect(item.headline).toContain(mission.offer!.patronName);
    const result = tune([{ ...item, ...{ privateMemo: handle } }], clock, "kabuki");
    expect(result.lineup[1]).toEqual({
      show: "desk",
      archive: false,
      item: result.paper.get(item.key),
    });
    expect(result.lineup[1]).toEqual(tune([item], { ...clock, minute: 0 }, "the_glen").lineup[1]);
    expect(JSON.stringify(result.lineup)).not.toContain(handle);
    expect(JSON.stringify(result.lineup)).not.toContain("private");
  });
  it("leaves no crime segment behind a quiet job and never fills a blank page", () => {
    const quiet = print(job(["loud", "clean"]));
    expect(quiet).toEqual([]);
    const result = tune(quiet, clock);
    expect(result.paper.size).toBe(0);
    expect(result.lineup.map((p) => p.show)).toEqual([
      "vellum",
      "traffic",
      "sunspit",
      "ratwire",
      "sleepwalk",
    ]);
  });
  it("copies the published words exactly, with or without a name, date or address", () => {
    for (const event of [
      job(["loud", "named"], { placeKey: "g6" }),
      job(["loud"], { day: null }),
      row("life_fight_settled", { day: 9, marks: { at: "d4", loud: true, seen: true } }),
      row("place_changed", placeChangedEventData({ placeKey: "a1", flag: "shut", set: true })),
    ]) {
      const items = print(event);
      const edition = tune([...items, ...items], clock);
      expect(edition.paper.size).toEqual(items.length);
      for (const { key, kicker, headline, deck, placeName, day } of items)
        expect(edition.paper.get(key)).toEqual({ key, kicker, headline, deck, placeName, day });
    }
    const named = print(job(["loud", "named"]));
    expect(named.map((x) => x.kind)).toEqual(["job", "fame"]);
    expect(named[0]?.deck).toContain(handle);
    expect(tune(named, clock).paper.get(named[1]!.key)?.headline).toContain(handle);
    expect(desk([job(["loud"])])?.item.placeName).toBeNull();
    expect(desk([job(["loud"])])?.item.deck).not.toContain(handle);
    expect(dayLabel(null)).toBe("Earlier");
  });
  it("never carries an old key into a fresh edition", () => {
    const old = row(
      "place_changed",
      placeChangedEventData({ placeKey: "a1", flag: "shut", set: true, day: 2 }),
      2,
    );
    const fresh = job(["loud"]);
    expect(desk([old])?.archive).toBe(true);
    expect(desk([old, fresh])?.item.key).toBe("job:e1");
    expect(desk([old, fresh])?.archive).toBe(false);
    expect(tune(print(fresh), clock).paper.has("place:e2")).toBe(false);
    expect(tune([], clock).paper.has("job:e1")).toBe(false);
  });
  it("varies the intermissions by viewing district and time only", () => {
    const night = { day: 9, minute: 1380 };
    expect(tune([], night, "kabuki").lineup[2]?.show).toBe("ratwire");
    expect(tune([], night, "the_glen").lineup[2]?.show).toBe("sleepwalk");
    expect(tune([], clock, "the_glen").lineup[2]?.show).toBe("sunspit");
  });
});
