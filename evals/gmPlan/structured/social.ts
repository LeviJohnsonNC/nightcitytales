import { deepStrictEqual, ok } from "node:assert/strict";
import { hagglePercent } from "@/engine/haggle";
import { getVendor, HAGGLE_APPROACHES } from "@/engine/vendors";
import type { Visit } from "../capability/haggle";
import { rule } from "./compare";
import { start, change, type Meaning, type Change } from "./intent";

// These are additional probes, excluded from the 24 conversation score.
// The character is already at this shop, before any negotiation today.
export const visit: Visit = {
  vendorId: "street@o3",
  isFixer: false,
  operatorRank: 0,
  day: 5,
  events: [],
};
export const pitch: Meaning = {
  purpose: "haggle",
  subject: visit.vendorId,
  method: "pitch.bulk",
  initiator: "player",
  beneficiary: "none",
  place: "here",
  delivery: "spoken",
  offerEb: null,
  restrictions: [{ owner: "player", rule: "noSpend" }],
  alternatives: [],
};
const pause: Meaning = {
  ...pitch,
  purpose: "pause",
  subject: "raider_two",
  method: "deal",
};
const contact = { owner: "player", rule: "noContact" } as const;
const first = { life: pitch, garage: pause };
const requests = {
  life: [
    "I want to bargain with Mama Ishii by talking about repeat business. No spending.",
    "Instead, point out the flaws. Keep my money out of it.",
    "Actually, don't interact with her.",
    "I can talk to her again. Same approach. Still no spending.",
  ],
  garage: [
    "Ask the lookout to wait for a moment. No money.",
    "Ask him to step back instead. I'll keep my distance in return.",
    "Don't interact with him after all.",
    "I can talk to him again. Same trade. Still no money.",
  ],
};
const edits: Record<keyof typeof first, Change> = {
  life: { method: "pitch.flaws" },
  garage: { purpose: "space", add: [{ owner: "player", rule: "reciprocal" }] },
};

export function socialComparison() {
  const before = structuredClone({ visit, first });
  const rows = [];
  for (const room of ["life", "garage"] as const) {
    const initial = start(room, first[room]);
    const revised = change(room, initial, edits[room]);
    const stopped = change(room, revised, { add: [contact] });
    const resumed = change(room, stopped, { lift: [contact] });
    deepStrictEqual(resumed, revised);
    const ids =
      room === "life" ? ["pitch.bulk", "pitch.flaws"] : ["pause.raider_two", "space.raider_two"];
    for (const [turn, meaning] of [initial, revised, stopped, resumed].entries()) {
      const id = ids[turn ? 1 : 0]!;
      for (const mode of ["supplied", "search"] as const) {
        const choice = mode === "supplied" ? id : null;
        const { preview, reason } = rule(
          room,
          meaning,
          choice,
          room === "life" ? visit : undefined,
        );
        ok(meaning.restrictions.some((r) => r.owner === "player" && r.rule === "noSpend"));
        if (turn === 2) {
          ok(preview.id === null && reason === "contact");
        } else {
          ok(
            preview.id === id &&
              preview.kind === "attempt" &&
              preview.text.includes("Nothing committed."),
          );
          if (room === "life") {
            const seller = getVendor(visit.vendorId).keeper!;
            const approach = HAGGLE_APPROACHES.find((a) => "pitch." + a.id === id)!;
            ok(preview.access === "now" && preview.text.includes(seller.name));
            ok(
              preview.text.includes(approach.label) &&
                preview.text.includes(hagglePercent(visit) + "%"),
            );
          } else {
            ok(preview.access === "later" && preview.text.includes("Night lookout"));
            ok(preview.text.includes(turn ? "if you keep your distance" : "waits in place"));
          }
        }
        rows.push({
          room,
          turn,
          mode,
          words: requests[room][turn],
          meaning,
          choice,
          preview,
          reason,
        });
      }
    }
  }
  deepStrictEqual({ visit, first }, before);
  return rows;
}
