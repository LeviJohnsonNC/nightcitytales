/** The newspaper is the sole editor. Copy only its public type, never a
 * campaign, a ledger row, a player, or a place lookup. Keys stay internal. */
import { weekdayFor, type SheetItem } from "@/engine";
import { lightAt, viewOver, type CityView } from "@/engine/homeRoom";

export type Cutting = Pick<SheetItem, "key" | "kicker" | "headline" | "deck" | "placeName" | "day">;
export type Programme =
  | { show: "vellum" | "sunspit" | "sleepwalk" | "ratwire" }
  | { show: "traffic"; view: CityView; daylight: boolean }
  | { show: "desk"; item: Cutting; archive: boolean };
export type Edition = {
  paper: ReadonlyMap<string, Cutting>;
  lineup: readonly Programme[];
};

export function dayLabel(day: number | null) {
  return day === null ? "Earlier" : `Day ${day} · ${weekdayFor(day)}`;
}

/** District and hour select interstitials only. No footage, location,
 * story illustration or incident time can be inferred from the receiver. */
export function tune(
  items: readonly SheetItem[],
  clock?: { day: number; minute: number },
  district?: string,
): Edition {
  const paper = new Map<string, Cutting>();
  for (const { key, kicker, headline, deck, placeName, day } of items) {
    if (!paper.has(key)) paper.set(key, { key, kicker, headline, deck, placeName, day });
  }
  // The engine supplies publication order. Prefer a recent edition over
  // an undated cutting, but don't reclassify a headline or invent its age.
  const copies = [...paper.values()];
  const recent = copies.find(
    (i) => clock && i.day !== null && (i.day === clock.day || i.day === clock.day - 1),
  );
  const item = recent ?? copies[0];
  const view = viewOver(district);
  const daylight = !!clock && lightAt(clock.minute) === "day";
  const late = !daylight && view !== "sprawl";
  const print: Programme[] = item ? [{ show: "desk", item, archive: !recent }] : [];
  const traffic: Programme = { show: "traffic", view, daylight };
  const ads: Programme[] = [
    { show: late ? "sleepwalk" : "sunspit" },
    { show: late ? "sunspit" : "sleepwalk" },
  ];
  // Keep a real station break between the sponsor and its pirate parody.
  const pirate: Programme = { show: "ratwire" };
  const nightMarket = !daylight && (view === "neon" || view === "stacks");
  return {
    paper,
    lineup: [
      { show: "vellum" },
      ...(print.length ? print : [traffic]),
      ...(nightMarket ? [pirate, ads[0]!] : [ads[0]!, pirate]),
      ...(print.length ? [traffic] : []),
      ads[1]!,
    ],
  };
}
