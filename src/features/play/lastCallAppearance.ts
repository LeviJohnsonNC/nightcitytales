import type { CombatSide } from "@/engine";
import type { SceneContext } from "@/engine/sceneFacts";
import { LAST_CALL_ENFORCER, LAST_CALL_LOOKOUT } from "@/engine/evacuationOpposition";
import { crewIndex, crewColors } from "./crewAppearance";
import { dispatchGuards, dispatcher } from "./dispatchAppearance";

/** The same silhouettes go on the diagram, the initiative badges and the
 * registered animation cells. Paths face left on a 32 × 32 artboard. */
type Ink = readonly [fill: string, path: string];
export interface ShiftLook {
  id:
    | "runner"
    | "street"
    | "chief"
    | "support"
    | "enforcer"
    | "lookout"
    | "ren"
    | "kit"
    | "val"
    | "dispatcher"
    | "arc"
    | "cross"
    | "crest";
  trim?: string;
  color: string;
  seam: string;
  head: readonly Ink[];
}

/** An anonymous badge when the player has no portrait. */
const runner: ShiftLook = {
  id: "runner",
  color: "#65eee0",
  seam: "#127786",
  head: [
    ["#092132", "M1 12L9 3L22 1L30 8L28 22L18 31L8 29L3 22Z"],
    ["#108d99", "M2 12L10 4L22 3L29 9L24 15L15 10ZM9 21L17 18L23 21L14 28L7 27Z"],
    ["#6bfff0", "M2 12L10 4L21 3L12 7L8 11ZM3 14L22 11L16 19L4 20ZM23 14L29 10L26 19L20 19Z"],
    ["#efffff", "M3 14L15 13L8 17H4Z"],
    ["#092132", "M7 23L12 24L17 21L13 27Z"],
  ],
};

export const enforcer: ShiftLook = {
  id: "enforcer",
  color: "#ff6742",
  seam: "#8c2326",
  head: [
    ["#200f1b", "M1 12L6 5L17 1L27 4L31 14L28 24L16 31L5 29L2 24Z"],
    ["#a52b25", "M2 13L7 6L17 3L26 5L29 13L26 20L21 24L9 19Z"],
    ["#ff542e", "M2 14L7 6L17 3L25 5L19 13L9 16Z"],
    ["#ffb66e", "M2 13L7 6L17 3L21 4L10 8L7 13Z"],
    ["#381425", "M11 5L14 4L10 13L7 13ZM16 4L19 4L15 13L12 13Z"],
    ["#170f1e", "M1 13L17 11L23 16L15 22L2 19Z"],
    ["#ff7431", "M2 14L15 13L20 16L11 19L2 17Z"],
    ["#fffac7", "M2 14L15 14L11 17L2 16Z"],
    ["#c0392b", "M4 20L10 21L15 23L18 21L20 25L14 29L6 27Z"],
    ["#ff9461", "M4 20L10 21L15 23L12 25L5 24Z"],
    ["#221827", "M20 16L24 12L30 15L28 22L23 23L20 21Z"],
    ["#ffe8b5", "M21 17L25 18L29 15L27 19L24 21Z"],
  ],
};

export const lookout: ShiftLook = {
  id: "lookout",
  color: "#ff71ad",
  seam: "#8b2158",
  head: [
    ["#161423", "M0 16L6 5L18 0L27 5L32 25L24 31L12 30L5 27L4 17Z"],
    ["#9194ac", "M1 16L7 6L18 2L25 6L30 24L23 29L14 22Z"],
    ["#f8e9dc", "M1 16L7 6L18 2L25 6L23 15L19 23L15 14Z"],
    ["#ffffff", "M1 16L7 6L18 2L15 6L9 11L18 13Z"],
    ["#252035", "M3 16L14 12L19 14L13 27L7 26Z"],
    ["#ff2282", "M2 18L12 14L18 16L14 21L5 22Z"],
    ["#fff9eb", "M2 18L13 16L9 20L4 20Z"],
    ["#cd256d", "M7 23L15 25L27 19L25 26L15 30L6 27Z"],
    ["#ff91b1", "M7 23L15 25L24 21L16 28L7 26Z"],
  ],
};

/** Crew wear the same colors as their radio rows. Distinctive headphones,
 * a hard hat and a raised hood are visible even without color. */
export const shiftCrew: readonly ShiftLook[] = [
  {
    id: "ren",
    color: crewColors[0],
    seam: "#158a87",
    head: [
      ["#10202a", "M1 15L5 6L11 7L15 1L19 5L24 3L30 11L28 24L18 30L7 27L3 20Z"],
      ["#29ad9e", "M3 16L6 8L10 11L15 4L18 7L13 13Z"],
      ["#c6fff0", "M3 16L6 8L7 11L14 7L10 13Z"],
      [
        crewColors[0],
        "M5 17L15 15L16 18L7 20ZM15 5L20 6L25 13L21 14ZM19 15L25 13L29 16L28 23L23 26L18 22Z",
      ],
      ["#145359", "M21 17L25 16L27 20L24 23L20 21Z"],
    ],
  },
  {
    id: "kit",
    color: crewColors[1],
    seam: "#b56524",
    head: [
      ["#181d29", "M0 15L5 11L10 4L22 2L28 8L31 17L28 29L18 30L9 27L6 18L1 18Z"],
      ["#c06220", "M1 16L5 12L10 5L22 4L27 9L29 16Z"],
      [crewColors[1], "M1 16L5 12L10 5L20 4L16 12L28 13L24 16Z"],
      ["#fff1b9", "M1 15L5 12L10 5L16 4L10 12L22 13Z"],
      ["#ff9227", "M7 20L20 17L17 21L9 23ZM22 17L27 17L26 22L21 24Z"],
    ],
  },
  {
    id: "val",
    color: crewColors[2],
    seam: "#7546af",
    head: [
      ["#19172e", "M1 14L5 6L16 1L26 5L31 21L29 30L11 31L5 25Z"],
      ["#7546af", "M2 14L6 7L16 3L25 6L30 22L21 29L16 27L20 11Z"],
      [
        crewColors[2],
        "M2 14L6 7L16 3L25 6L20 10L23 20L17 13ZM5 15L17 16L15 20L7 19ZM7 23L20 26L12 29Z",
      ],
      ["#f7eaff", "M3 13L7 7L16 3L11 8L17 12L9 10Z"],
    ],
  },
];

/** A generic adventure may reuse these keys. Use the saved job context and
 * roster order, never a translated label or an initiative slot. */
export function shiftLook(
  evacuation: boolean,
  actor: { side: CombatSide; isPlayer: boolean },
  key: string,
  context?: SceneContext,
): ShiftLook | undefined {
  if (context?.evidence) {
    if (actor.isPlayer) return runner;
    if (actor.side === "neutral" && key === "dispatcher") return dispatcher;
    if (actor.side !== "hostile") return;
    const index = context.facts.entities
      .filter((e) => e.role === "guard")
      .findIndex((e) => e.id === key);
    return dispatchGuards[index];
  }
  if (!evacuation) return;
  if (actor.isPlayer) return runner;
  if (actor.side === "neutral") return shiftCrew[crewIndex(key)];
  if (actor.side !== "hostile") return;
  if (key === LAST_CALL_ENFORCER) return enforcer;
  if (key === LAST_CALL_LOOKOUT) return lookout;
  return;
}

// Stable jacket trim across encounters, independent of initiative, UUIDs,
// camera direction and the presence of a portrait. No character facts saved.
const trims = ["#ffbc42", "#73fbea", "#e69cff", "#ff6584", "#9acdff"] as const;
function uniform(name: string) {
  let n = 0;
  for (const c of name) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return trims[n % trims.length]!;
}

export function fieldLook(
  actor: { side: CombatSide; isPlayer: boolean; name: string },
  data: { key: string; threatRole?: string | undefined },
  context?: SceneContext,
) {
  if (actor.isPlayer) return { ...runner, trim: uniform(actor.name) };
  const cast = shiftLook(!!context?.evacuation, actor, data.key, context);
  if (cast || actor.side === "neutral") return cast;
  if (actor.side === "friendly")
    return {
      ...runner,
      id: "support" as const,
      color: "#8cbdff",
      seam: "#40599b",
      trim: "#f2f5fa",
    };
  const leader = data.threatRole === "boss" || data.threatRole === "lieutenant";
  const trim = uniform(data.key);
  if (leader) return { ...enforcer, id: "chief" as const, trim };
  return {
    ...dispatchGuards[trims.indexOf(trim) % dispatchGuards.length]!,
    id: "street" as const,
    color: "#ff705c",
    trim,
  };
}
