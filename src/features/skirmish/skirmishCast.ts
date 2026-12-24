/** Who everybody in the test fight is: what they are called, and what they look like.
 *
 * Each has an outline and a color nobody else on the floor has, because telling who is who
 * at a glance is half of playing well. */
import {
  bladeOf,
  characterOf,
  gunOf,
  lateFoe,
  setupOf,
  specOf,
  type CharacterId,
  type Fighter,
  type GunId,
  type Skirmish,
} from "@/engine/skirmish";
import type { Appearance } from "@/features/play/people/appearance";
import { FIGURE_PARTS, type FigurePart, type HeldKind } from "@/features/play/people/figureParts";
import type { Manner } from "./figures/moves";

type Role = Fighter["role"];
type Who = Pick<Fighter, "id" | "role">;
/** Everybody there is a drawing of. */
export type CastId = CharacterId | Exclude<Role, "you" | "turret"> | "rusherTwo" | "officerTwo";
export type Part = {
  name: string;
  /** What they are for, in a line. */
  does: string;
  voice: "low" | "high";
  manner: Manner;
  look: Appearance;
};
const look = (
  wear: Appearance["wear"],
  build: Appearance["build"],
  head: string,
  size: number,
  colors: Appearance["colors"],
  hat: Appearance["hat"] = {},
): Appearance => ({ wear, build, head, size, colors, hat });

export const CAST: Record<CastId, Part> = {
  // Ten people to be.
  solo: {
    name: "Vex",
    does: "Paid to walk in first. Hits hardest when nobody can hide.",
    voice: "low",
    manner: "runner",
    look: look("runner", "m", "patch", 1.02, {
      top: "#c9d2dc",
      inner: "#23272f",
      bottom: "#343b49",
      shoes: "#22242a",
      leather: "#2b2f38",
      trim: "#37e0ff",
      glow: "#37e0ff",
      metal: "#a9b5c6",
      skin: "#8a5a3c",
      hair: "#e9edf2",
    }),
  },
  netrunner: {
    name: "Null",
    does: "Doesn't need to shoot you to ruin your gun.",
    voice: "high",
    manner: "runner",
    look: look("runner", "w", "undercut", 1, {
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
    }),
  },
  tech: {
    name: "Rivet",
    does: "Brings something with three legs and no manners.",
    voice: "high",
    manner: "heavy",
    look: look("tech", "w", "goggles", 0.98, {
      top: "#e8a51c",
      inner: "#3a3f49",
      bottom: "#d2921a",
      shoes: "#3b2a20",
      leather: "#5a3a22",
      extra: "#3f4c58",
      trim: "#ff6a1e",
      glow: "#7dff5e",
      metal: "#b9c2cc",
      skin: "#e2b08c",
      hair: "#b8431f",
    }),
  },
  medtech: {
    name: "Suture",
    does: "Knows exactly how much it takes. And a little more.",
    voice: "low",
    manner: "runner",
    look: look("medic", "m", "glasses", 1.01, {
      top: "#eef1f3",
      inner: "#7d1f28",
      bottom: "#4d5a63",
      shoes: "#2c3136",
      leather: "#b3202c",
      extra: "#d6212f",
      trim: "#ff3b45",
      glow: "#59ffd0",
      metal: "#aebac4",
      skin: "#d9a784",
      hair: "#26201f",
    }),
  },
  rockerboy: {
    name: "Howl",
    does: "Louder than anything you brought.",
    voice: "low",
    manner: "rusher",
    look: look("rocker", "m", "long", 1.03, {
      top: "#5b1f7c",
      inner: "#111217",
      bottom: "#22222b",
      shoes: "#1c1a20",
      leather: "#6a2590",
      extra: "#f03fd0",
      trim: "#ff3fe0",
      glow: "#ff3fe0",
      metal: "#c6ccd8",
      skin: "#efc6a6",
      hair: "#f4e7a8",
    }),
  },
  media: {
    name: "Flash",
    does: "Puts everybody in the light, and keeps filming.",
    voice: "high",
    manner: "ghost",
    look: look("media", "w", "afro", 1, {
      top: "#3fae5a",
      inner: "#f2f3ea",
      bottom: "#3c4453",
      shoes: "#e9ecef",
      leather: "#2a2d33",
      extra: "#20242b",
      trim: "#c8ff4a",
      glow: "#c8ff4a",
      metal: "#9fb0b6",
      skin: "#6f4630",
      hair: "#2a1713",
    }),
  },
  lawman: {
    name: "Harker",
    does: "Has a badge, a radio, and two people outside.",
    voice: "low",
    manner: "suit",
    look: look(
      "longcoat",
      "m",
      "brim",
      1.04,
      {
        top: "#b08a52",
        inner: "#2a3244",
        bottom: "#39404e",
        shoes: "#2a211c",
        leather: "#5a3f27",
        trim: "#3f86ff",
        glow: "#3f86ff",
        metal: "#b0b8c4",
        skin: "#c48f6b",
        hair: "#5a5148",
      },
      { extra: "#7b5c33" },
    ),
  },
  exec: {
    name: "Sterling",
    does: "Would rather pay. Has other things up both sleeves.",
    voice: "high",
    manner: "suit",
    look: look("suit", "w", "bun", 1.01, {
      top: "#1d2b5c",
      inner: "#f0ead8",
      extra: "#d8aa3a",
      bottom: "#1a2650",
      shoes: "#15161c",
      leather: "#1a1c26",
      trim: "#f3c14a",
      glow: "#f3c14a",
      metal: "#d7b25c",
      skin: "#f0cdb2",
      hair: "#14131a",
    }),
  },
  fixer: {
    name: "Penny",
    does: "Never goes anywhere without leaving something there first.",
    voice: "high",
    manner: "ghost",
    look: look("furcoat", "w", "shades", 1, {
      top: "#0f7f6c",
      inner: "#17181d",
      extra: "#e8efe6",
      bottom: "#1f2229",
      shoes: "#17181d",
      leather: "#c9a13c",
      trim: "#ffd35e",
      glow: "#36ffc6",
      metal: "#e0b64e",
      skin: "#9a6748",
      hair: "#e8503a",
    }),
  },
  nomad: {
    name: "Diesel",
    does: "The car is family. So is what it does to a room.",
    voice: "low",
    manner: "heavy",
    look: look(
      "nomad",
      "m",
      "bandana",
      1.04,
      {
        top: "#8a5a34",
        inner: "#d9cdb2",
        extra: "#e0672a",
        bottom: "#56604f",
        shoes: "#3b2c21",
        leather: "#5f3d25",
        trim: "#ff8f3a",
        glow: "#ff8f3a",
        metal: "#a59b8c",
        skin: "#a9724d",
        hair: "#2d221c",
      },
      { extra: "#23262d" },
    ),
  },
  // And who is waiting for them.
  rusher: {
    name: "Saint",
    does: "Rusher. Wants to be next to you.",
    voice: "low",
    manner: "rusher",
    look: look("ganger", "m", "mohawk", 1.02, {
      leather: "#b3262c",
      inner: "#454653",
      bottom: "#3d4254",
      shoes: "#2d2727",
      trim: "#f0b030",
      glow: "#ffb21e",
      metal: "#a8b2c0",
      skin: "#e6b896",
      hair: "#f2c230",
    }),
  },
  rusherTwo: {
    name: "Deacon",
    does: "Rusher. More metal than man, and coming.",
    voice: "low",
    manner: "rusher",
    look: look("chromer", "m", "baldbeard", 1.04, {
      top: "#7c2a18",
      inner: "#33323a",
      bottom: "#51463c",
      shoes: "#26221f",
      leather: "#7c2a18",
      trim: "#ff5a1e",
      glow: "#ff3b1e",
      metal: "#c9b29a",
      skin: "#b98763",
      hair: "#1f1816",
    }),
  },
  gunner: {
    name: "Bulwark",
    does: "Gunner. Pins you behind whatever you hide behind.",
    voice: "low",
    manner: "heavy",
    look: look(
      "merc",
      "m",
      "riot",
      1.06,
      {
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
      { extra: "#59654c" },
    ),
  },
  flanker: {
    name: "Wisp",
    does: "Flanker. Goes round your cover.",
    voice: "high",
    manner: "ghost",
    look: look(
      "longcoat",
      "w",
      "visor",
      0.98,
      {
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
      { extra: "#2c2540" },
    ),
  },
  handler: {
    name: "Mr. Lund",
    does: "Handler. Close, armored, in no hurry.",
    voice: "low",
    manner: "suit",
    look: look("suit", "m", "shades", 1.03, {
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
    }),
  },
  // Who comes when a Lawman calls.
  officer: {
    name: "Officer Boyd",
    does: "NCPD. On your side tonight.",
    voice: "low",
    manner: "heavy",
    look: look(
      "cop",
      "m",
      "peaked",
      1.02,
      {
        top: "#2b4a86",
        inner: "#1c2233",
        bottom: "#26304a",
        shoes: "#17181c",
        leather: "#1c1d24",
        extra: "#ffd23f",
        trim: "#4fa0ff",
        glow: "#4fa0ff",
        metal: "#aab6c6",
        skin: "#d9a27c",
        hair: "#3a2a22",
      },
      { extra: "#223c70" },
    ),
  },
  officerTwo: {
    name: "Officer Reyes",
    does: "NCPD. On your side tonight.",
    voice: "high",
    manner: "heavy",
    look: look(
      "cop",
      "w",
      "helmet",
      1,
      {
        top: "#2b4a86",
        inner: "#1c2233",
        bottom: "#26304a",
        shoes: "#17181c",
        leather: "#1c1d24",
        extra: "#ffd23f",
        trim: "#4fa0ff",
        glow: "#4fa0ff",
        metal: "#aab6c6",
        skin: "#7b513a",
        hair: "#1c1514",
      },
      { extra: "#e6ebf2" },
    ),
  },
};
/** Which of them somebody in a fight is. `who` is who the player is. */
export function castOf(f: Who, who: CharacterId): CastId {
  switch (f.role) {
    case "you":
    case "turret":
      return who;
    case "rusher":
      // There can be two of them, and they are not the same man.
      return f.id === "foe_1" ? "rusher" : "rusherTwo";
    case "officer":
      return f.id === "officer_1" ? "officer" : "officerTwo";
    default:
      return f.role;
  }
}
export const partOf = (f: Who, who: CharacterId): Part => CAST[castOf(f, who)];
export const nameOf = (f: Who) =>
  f.role === "you" ? "You" : f.role === "turret" ? "Your turret" : partOf(f, "solo").name;
/** The small picture of each of the ten, out of `tools/scenes/skirmish-faces.mjs`. */
export const faceOf = (who: CharacterId) =>
  `${import.meta.env.BASE_URL}images/people/skirmish/${who}.webp`;
export const kindOf = (id: GunId): HeldKind => gunOf(id).kind;
export const heldBy = (f: Fighter): HeldKind | null =>
  f.role === "turret"
    ? null
    : f.guns.length
      ? kindOf(f.guns[f.gun]!)
      : f.blade
        ? bladeOf(f.blade).kind
        : null;
/** Which figures somebody is put together from: what they wear, their head, and what is in
 * their hands. */
export function figureOf(id: CastId, kind: HeldKind | null) {
  const { wear, head, build } = CAST[id].look;
  const known = (name: string) => {
    const part = FIGURE_PARTS.find((p) => p === name);
    if (!part) throw new Error(`There is no figure ${name}`);
    return part;
  };
  return {
    body: known(`body-${wear}-${build}`),
    head: known(`head-${head}-${build}`),
    held: kind && known(`held-${kind}`),
  };
}
const partsOf = (id: CastId, kinds: readonly (HeldKind | null)[]): FigurePart[] =>
  (kinds.length ? kinds : [null]).flatMap((kind) => {
    const { body, head, held } = figureOf(id, kind);
    return held ? [body, head, held] : [body, head];
  });
/** What it takes to draw one of the ten, with everything they carry. */
export const kitOf = (who: CharacterId): FigurePart[] => {
  const { guns, chrome } = characterOf(who);
  return [
    ...partsOf(who, [...guns.map(kindOf), ...(chrome === "wolvers" ? ["claws" as const] : [])]),
    ...(who === "tech" ? ["thing-turret" as const] : []),
    ...(who === "media" ? ["thing-drone" as const] : []),
    ...(who === "fixer" ? ["held-launcher" as const] : []),
    ...(who === "nomad" ? ["thing-car" as const] : []),
    ...(who === "lawman"
      ? (["officer", "officerTwo"] as const).flatMap((id) =>
          partsOf(id, [kindOf(specOf("officer").gun!)]),
        )
      : []),
  ];
};
/** Everything anybody in this fight could be wearing or holding, whoever may turn up later
 * included, so that nobody stands at the door waiting for it. */
export function wardrobeOf(state: Skirmish): FigurePart[] {
  const later = setupOf(state.setup).second?.foes.map((role, i) => lateFoe(role, i)) ?? [];
  const parts = [...Object.values(state.fighters), ...later]
    .filter((f) => f.side === "them")
    .flatMap((f) =>
      partsOf(castOf(f, state.who), f.guns.length ? f.guns.map(kindOf) : [heldBy(f)]),
    );
  return [...new Set([...kitOf(state.who), ...parts])];
}
