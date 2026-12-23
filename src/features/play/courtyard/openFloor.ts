/** Which ground outside has a plan and a hand of its own, and what it is laid with. */
import type { OutdoorFloor, OutdoorLook } from "@/engine";

const USUAL_FLOOR = {
  park: "grass",
  market: "paving",
  camp: "dirt",
  containers: "concrete",
  waterfront: "concrete",
  rooftop: "concrete",
  lot: "asphalt",
} as const satisfies Partial<Record<OutdoorLook["ground"], OutdoorFloor>>;
export type OpenAt = keyof typeof USUAL_FLOOR;

/** The open ground this is, if it is one: not an alley, and not the street. */
export const openAt = (look: OutdoorLook | undefined): OpenAt | undefined =>
  look && look.ground in USUAL_FLOOR ? (look.ground as OpenAt) : undefined;
export const floorOf = (look: OutdoorLook): OutdoorFloor =>
  look.floor ?? USUAL_FLOOR[look.ground as OpenAt] ?? "concrete";
/** Wet ground gives a lamp back. Wet grass and wet dirt do not. */
export const gleams = (look: OutdoorLook | undefined) =>
  look?.weather !== "dry" && !(look && openAt(look) && ["grass", "dirt"].includes(floorOf(look)));

/** What runs off a supply nobody has paid for: in a ruin the water and the strip lights are off. */
export const isDead = (look: OutdoorLook | undefined, art: string) =>
  look?.state === "ruined" && ["fountain", "park-bench", "fuel-pump", "garden-bed"].includes(art);

/** The same answer to the same question every time, and nothing in it to see a pattern in. */
export function roll(...of: number[]): number {
  let h = 0x9e3779b9;
  for (const v of of) {
    h = Math.imul(h ^ (Math.round(v * 97) | 0), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return (h >>> 0) / 4294967296;
}
