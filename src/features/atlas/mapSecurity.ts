import { isCombatZone, type District } from "@/engine/geography";
import { effectiveRungs } from "@/engine/placeIntel";
import { districtProfile } from "@/engine/places";
import type { PlaceState } from "@/engine/placeState";

// Public atlas designations, not a risk score. New Westbrook has both NCPD
// coverage and a combat zone designation, so the latter takes precedence.
export const coverage = {
  city: { label: "NCPD", color: "#40dcff" },
  local: { label: "Other security", color: "#b095ff" },
  nominal: { label: "NCPD in theory", color: "#ffc54a" },
  combat: { label: "Combat zone", color: "#ff527e" },
};

export function coverageOf(district: District) {
  if (isCombatZone(district.key)) return coverage.combat;
  if (district.security === "NCPD (in theory)") return coverage.nominal;
  return district.security === "NCPD" ? coverage.city : coverage.local;
}

export function districtSecurity(
  district: District,
  places: Record<string, PlaceState>,
  localExpert: number,
) {
  // Knowledge about the whole district can come from any one of its venues.
  // Several first visits do not add up to familiarity with a single address.
  const best = Math.max(0, ...district.locations.map(({ key }) => places[key]?.visits ?? 0));
  const known = effectiveRungs(best, localExpert);
  const profile = districtProfile(district.key);
  const provider = district.security || "No listed provider";
  const title = profile?.combatZone ? "Combat zone · " + provider : provider;
  const text = [];
  if (profile && known.includes("law")) text.push("Response · " + profile.response.label);
  if (district.gangs.length && known.includes("who"))
    text.push("Turf · " + district.gangs.join(", "));
  return { title, detail: text.join(" / ") };
}
