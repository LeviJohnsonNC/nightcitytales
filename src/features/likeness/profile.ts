import { seededRng } from "@/engine/dice";
import { packageCyberwareIds } from "@/engine/gearPackages";
import { sampleImplants } from "./chrome";
import { playerLook } from "@/engine/personLook";
import { lookAnswer as answer, BASE_FACE, readLikeness, type Likeness } from "@/engine/likeness";
import type { ChargenState } from "@/features/chargen/store";
import { playerAppearance } from "../play/people/appearance";
import { described } from "./describe";

const AGES = [
  "early twenties",
  "mid twenties",
  "late twenties",
  "early thirties",
  "late thirties",
  "mid forties",
];
const SHAPES = [
  "an angular face with sharp cheekbones",
  "a round face with a soft jaw",
  "a long, narrow face",
  "a square jaw and a heavy brow",
  "a heart-shaped face",
  "a lean, hollow-cheeked face",
];
const EYES = [
  "hooded, watchful eyes",
  "wide dark eyes",
  "narrow pale eyes",
  "tired, deep-set eyes",
  "bright, restless eyes",
];
const MARKS = [
  "a thin scar through one eyebrow",
  "a crooked, once-broken nose",
  "freckles across the nose",
  "a chipped front tooth",
  "a small tattoo under one eye",
  "no distinguishing marks",
];

/** The few things a face is known by, off the draft's own seed, so it is the same one every time. */
function faceFrom(seed: number | null | undefined): string {
  if (typeof seed !== "number") return "";
  const rng = seededRng((seed ^ 0xface) >>> 0);
  const pick = (list: string[]) => list[Math.floor(rng() * list.length)]!;
  return [AGES, SHAPES, EYES, MARKS].map(pick).join(", ");
}

function baseLook(state: ChargenState) {
  const { roleId, sex, age } = state;
  const general = state.lifepath.general;
  return playerLook({
    role: roleId ?? "solo",
    identity: { sex, age },
    clothing: answer(general, "clothing_style"),
    hairstyle: answer(general, "hairstyle"),
    affectation: answer(general, "affectation"),
  });
}

export function startingFace(state: ChargenState): Likeness {
  const general = state.lifepath.general;
  const hair = answer(general, "hairstyle", true) ?? "";
  const cut = answer(general, "hairstyle") ?? "";
  const age = state.age ?? 25;
  // Start with the colors and frame this character already wears in the game.
  const prior = playerAppearance(state.name?.trim() ?? "", baseLook(state));
  const frame = prior.build === "w" ? "curved" : "straight";
  const body = state.stats?.body ?? 5;
  const { face, eyes, nose, scar, brow, freckles, iris, ink } = described(
    faceFrom(state.castPlan?.seed),
  );
  const portrait = { face, eyes, nose, scar, brow, freckles, iris, ink };
  return {
    ...BASE_FACE,
    frame,
    skin: prior.colors.skin ?? BASE_FACE.skin,
    ...Object.fromEntries(Object.entries(portrait).filter(([, v]) => v !== undefined)),
    height: frame === "curved" ? 169 : 178,
    build: body >= 9 ? "broad" : body >= 7 ? "athletic" : body <= 3 ? "lean" : "regular",
    age: age >= 60 ? "weathered" : age >= 43 ? "mature" : "smooth",
    color: /Wild colors|Striped/i.test(cut)
      ? "#d92e81"
      : age >= 60
        ? "#adacb4"
        : (prior.colors.hair ?? BASE_FACE.color),
    accent: /Striped/i.test(cut) ? "#38f4fc" : null,
    ...described(cut),
    ...described(hair),
    ...described(answer(general, "affectation", true) ?? ""),
    ...described(state.selfDescription ?? ""),
  };
}
export function profileOf(state: ChargenState) {
  return {
    description: state.selfDescription ?? "",
    traits: readLikeness(state.likeness) ?? startingFace(state),
  };
}

export function editorModel(state: ChargenState) {
  const { name, portraitPath, portrait: portraitId } = state;
  return {
    ...profileOf(state),
    name,
    portraitPath,
    portraitId,
    look: baseLook(state),
    implants: [
      ...sampleImplants(
        packageCyberwareIds(state.roleId, state.method, state.loadout.packageChoices),
      ),
      ...state.loadout.lines
        .filter((l) => l.kind === "cyberware")
        .map((l) => ({
          id: l.lineId,
          item_id: l.itemId,
          foundational_for: l.foundationLineId ?? null,
        })),
    ],
  };
}
