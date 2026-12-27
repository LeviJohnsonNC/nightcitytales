import { hourAt } from "@/engine/outdoors";
import { tagsOf } from "@/engine/places";
import type { Entry } from "./directory";
import type { Space } from "@/lib/sceneMixer";

export type MapBed =
  | "harbor"
  | "downtown"
  | "afterhours"
  | "outskirts"
  | "foundry"
  | "street-day"
  | "street-night"
  | "atlantis"
  | "xanadu";
export type MapCue = "tap" | "lens" | "arrive" | "cab" | "foot" | "motor";

const life = new Set(["street-day", "street-night", "cab", "foot", "atlantis", "xanadu"]);
export const mapClip = (name: MapBed | MapCue) =>
  "/audio/" + (life.has(name) ? "life-v1" : "map-v1") + "/" + name + ".mp3";

const soundscape: Record<string, MapBed> = {
  heywood_docks: "harbor",
  port_of_night_city: "harbor",
  upper_marina: "harbor",
  heywood_industrial_zone: "foundry",
  south_night_city: "foundry",
  santo_domingo: "foundry",
  watson_development: "foundry",
  downtown: "downtown",
  charter_hill: "downtown",
  little_europe: "downtown",
  new_westbrook: "downtown",
  the_hot_zone: "outskirts",
  reclamation_zone: "outskirts",
  norcal_military_base: "outskirts",
  old_combat_zone: "outskirts",
};

/** A public acoustic impression. A closed venue never broadcasts a party.
 * At street level use the same light boundary and recordings as Life. */
export function mapSpace(entry: Entry | undefined, minute: number): Space<MapBed> {
  const hour = hourAt(minute);
  if (entry && !entry.closed && !entry.isDistrict) {
    if (entry.key === "g6") return { bed: "atlantis", muffled: true };
    if (entry.key === "t10") return { bed: "xanadu", muffled: true };
    if (entry.key === "d4" || (hour === "night" && tagsOf(entry.key).includes("club")))
      return { bed: "afterhours" };
  }
  const key = entry?.district.key ?? "";
  return { bed: soundscape[key] ?? (hour === "day" ? "street-day" : "street-night") };
}
