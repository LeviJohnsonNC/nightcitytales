/** Who everybody in the test fight is: what they are called, and what they look like.
 *
 * Each has an outline and a color nobody else on the floor has, because telling who is who
 * at a glance is half of playing well. */
import {
  bladeOf,
  gunOf,
  lateFoe,
  setupOf,
  type Fighter,
  type GunId,
  type Skirmish,
} from "@/engine/skirmish";
import type { StageCast } from "@/features/play/courtyard/boardStage";
import type { Appearance, WeaponKind } from "@/features/play/people/appearance";
import { FIGHT_POSE_NAMES, WEAPON_POSES, type PoseName } from "@/features/play/people/peopleSheet";
import { holdOf } from "@/features/play/people/peoplePose";

type Role = Fighter["role"];
export type Part = { name: string; does: string; voice: "low" | "high" };
export const PARTS: Record<Role, Part> = {
  you: { name: "You", does: "", voice: "high" },
  rusher: { name: "Saint", does: "Rusher. Wants to be next to you.", voice: "low" },
  gunner: {
    name: "Bulwark",
    does: "Gunner. Pins you behind whatever you hide behind.",
    voice: "low",
  },
  flanker: { name: "Wisp", does: "Flanker. Goes round your cover.", voice: "high" },
  handler: { name: "Mr. Lund", does: "Handler. Close, armored, in no hurry.", voice: "low" },
};
/** There can be two rushers in a bad night. */
export const nameOf = (f: Pick<Fighter, "id" | "role">) =>
  f.role === "rusher" && f.id.startsWith("late_") ? "Deacon" : PARTS[f.role].name;

export const LOOKS: Record<Role, Appearance> = {
  you: {
    build: "w",
    wear: "runner",
    head: "undercut",
    size: 1,
    hat: {},
    colors: {
      top: "#2b93a8",
      inner: "#3b3d4c",
      bottom: "#4a5272",
      shoes: "#3a3333",
      leather: "#6b482c",
      trim: "#5ff0ff",
      glow: "#ff4fb4",
      metal: "#a5b0c4",
      skin: "#c99468",
      hair: "#ff5aa8",
    },
  },
  rusher: {
    build: "m",
    wear: "ganger",
    head: "mohawk",
    size: 1.02,
    hat: {},
    colors: {
      leather: "#b3262c",
      inner: "#454653",
      bottom: "#3d4254",
      shoes: "#2d2727",
      trim: "#f0b030",
      glow: "#ffb21e",
      metal: "#a8b2c0",
      skin: "#e6b896",
      hair: "#f2c230",
    },
  },
  gunner: {
    build: "m",
    wear: "merc",
    head: "riot",
    size: 1.06,
    hat: { extra: "#59654c" },
    colors: {
      top: "#5c6a4b",
      trim: "#ff8a1e",
      inner: "#3c4238",
      bottom: "#4b5340",
      shoes: "#2c2a27",
      leather: "#4c4537",
      glow: "#ff8a1e",
      metal: "#9aa58c",
      skin: "#966546",
      hair: "#241c1a",
    },
  },
  flanker: {
    build: "w",
    wear: "longcoat",
    head: "visor",
    size: 0.98,
    hat: { extra: "#2c2540" },
    colors: {
      top: "#6b43a8",
      inner: "#2c2540",
      bottom: "#3a3357",
      shoes: "#241f33",
      leather: "#3f3558",
      glow: "#b98cff",
      trim: "#b98cff",
      metal: "#b4b0cc",
      skin: "#7b513a",
      hair: "#d8dde6",
    },
  },
  handler: {
    build: "m",
    wear: "suit",
    head: "shades",
    size: 1.03,
    hat: {},
    colors: {
      top: "#d9dde4",
      trim: "#f4f6fa",
      inner: "#23262e",
      extra: "#c8182c",
      bottom: "#c3c8d2",
      shoes: "#23262e",
      leather: "#23262e",
      glow: "#ff2a3c",
      metal: "#aeb8c4",
      skin: "#d8a37d",
      hair: "#1f1c1f",
    },
  },
};
export const lookOf = (role: Role) => LOOKS[role];
export const kindOf = (id: GunId): WeaponKind => gunOf(id).kind;
export const heldBy = (f: Fighter): WeaponKind | null =>
  f.guns.length ? kindOf(f.guns[f.gun]!) : f.blade ? bladeOf(f.blade).kind : null;
export const figureKeyOf = (f: Pick<Fighter, "id">, kind: WeaponKind | null) =>
  `${f.id}:${kind ?? "none"}`;

/** The second sheet's drawings somebody holding this can use. */
export function fightPoses(kind: WeaponKind | null): PoseName[] {
  const held = holdOf(kind);
  return FIGHT_POSE_NAMES.filter((pose) => {
    const needs = WEAPON_POSES[pose];
    return needs === "any" || needs === "none" || needs === held;
  });
}

/** Draw everybody who could be on the floor, with everything they could be holding. Whoever
 * may turn up later is painted now, so that nobody stands at the door waiting for paint. */
export async function paintCast(state: Skirmish): Promise<StageCast> {
  const { paintFigure } = await import("@/features/play/people/peopleAtlas");
  const files = new Map<string, Promise<Blob>>();
  const cast: StageCast = new Map();
  const later = setupOf(state.setup).second?.foes.map((role, i) => lateFoe(role, i)) ?? [];
  for (const f of [...Object.values(state.fighters), ...later]) {
    const kinds = f.guns.length ? f.guns.map(kindOf) : [heldBy(f)];
    for (const kind of kinds)
      cast.set(
        figureKeyOf(f, kind),
        await paintFigure(LOOKS[f.role], kind, true, files, fightPoses(kind)),
      );
  }
  return cast;
}
