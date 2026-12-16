import { hagglePercent } from "@/engine/haggle";
import { haggleOn } from "@/engine/ledger";
import { getVendor, HAGGLE_APPROACHES, PLACE_SHOPS, placeVendorId } from "@/engine/vendors";
import type { Capability } from "./capabilities";

// One visit to a street vendor. This is separate from the reservation
// counter. A seller's stable id, not a position in the menu, owns the pitch.
export type Seller = `street@${string}`;
export type Pitch = `pitch.${string}`;
export type Visit = {
  vendorId: Seller;
  day: number;
  events: readonly { type: string; data?: unknown }[];
  isFixer: boolean;
  operatorRank: number;
};
export function isSeller(value: unknown): value is Seller {
  return PLACE_SHOPS.some(
    (s) => s.vendor === "street" && placeVendorId(s.vendor, s.place) === value,
  );
}
export const pitches = HAGGLE_APPROACHES.map((a) => `pitch.${a.id}` as const);
export function isPitch(value: unknown): value is Pitch {
  return pitches.some((id) => id === value);
}
export function haggleOption(visit: Visit, id: string | null): Capability | undefined {
  if (!isPitch(id) || !isSeller(visit.vendorId)) return;
  const pitch = HAGGLE_APPROACHES.find((a) => "pitch." + a.id === id);
  const vendor = getVendor(visit.vendorId);
  if (!pitch || !vendor.keeper) return;
  const who = vendor.keeper.name;
  const spent = haggleOn(visit.events, vendor.id, visit.day);
  // Showing the chosen approach must not reveal the keeper's private lean.
  return {
    subject: vendor.id,
    purpose: "haggle",
    methods: [id],
    place: "here",
    broadcast: false,
    price: 0,
    card: {
      id,
      access: spent ? "blocked" : "now",
      cost: 0,
      route: "counter",
      effect:
        pitch.label +
        " with " +
        who +
        ". Win the opposed Trading check for " +
        hagglePercent(visit) +
        "% off eligible purchases. Rolling uses today's attempt here even on a loss. No purchase.",
      ...(spent ? { reason: "You've already haggled with " + who + " today." } : {}),
    },
  };
}
