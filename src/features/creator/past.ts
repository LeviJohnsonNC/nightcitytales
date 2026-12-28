/**
 * The second half of the interview: where they're from, who they know, what they want, what
 * they're made of and the night it went wrong. A draft in, the change to it out, like
 * `answers.ts`, which holds the first half and the one key both are kept under.
 */
import {
  calledBy,
  dangerOf,
  enemiesOffered,
  enemyOf,
  enemyRecord,
  filedAs,
  FREE_LANGUAGE_RANK,
  friendEntry,
  friendOf,
  friendsOffered,
  generateCast,
  nightLeft,
  nightOfTheirs,
  originOf,
  payersOffered,
  peopleOf,
  playNight,
  quietLanguage,
  sayingsFor,
  spentOnSayings,
  suppliersOffered,
  wantOf,
  withStreet,
  type NightActor,
  type NightCast,
  type NightSoFar,
  type Pin,
  type RNG,
  type Saying,
  type SkillEntry,
  type StatBlock,
  type YourPeople,
} from "@/engine";
import type { Likeness } from "@/engine/likeness";
import { tiesIn } from "@/features/campaign/castSeeding";
import type { PortraitMoment } from "@/features/chargen/portraitPrompt";
import { SAYINGS_PICKED } from "@/engine";
import type { ChargenState } from "@/features/chargen/store";
import { faceNow, saying, wayOf, youOf } from "./answers";

export { lootOf } from "@/engine";

type Patch = Partial<ChargenState>;
const seedOf = (state: ChargenState): number => state.castPlan?.seed ?? 0;

// ── Where they're from, and what they want ───────────────────────────────

export const originNow = (state: ChargenState) => originOf(youOf(state).from);
export const wantNow = (state: ChargenState) => wantOf(youOf(state).want);

export function bornIn(state: ChargenState, from: string): Patch {
  const origin = originOf(from);
  if (!origin) return {};
  const { region, language } = quietLanguage(seedOf(state));
  return saying(
    state,
    { from },
    { ...filedAs(origin), cultural_origin: region },
    { language: { value: language, rank: FREE_LANGUAGE_RANK, free: true, source: "list" } },
  );
}
export function wanting(state: ChargenState, id: string): Patch {
  const want = wantOf(id);
  return want ? saying(state, { want: id }, filedAs(want)) : {};
}

// ── Their people ─────────────────────────────────────────────────────────

/** Everybody who could be behind each pin. */
export const facesFor = (state: ChargenState) => {
  const seed = seedOf(state);
  return {
    friend: friendsOffered(seed),
    enemy: enemiesOffered(seed),
    payer: payersOffered(seed, state.castPlan?.picks.fixer ?? ""),
    supplier: suppliersOffered(seed),
  };
};
/** Who is behind each pin so far. */
export const peopleNow = (state: ChargenState): YourPeople =>
  peopleOf(youOf(state), state.castPlan);

/** Put somebody behind a pin. Friends and enemies are the campaign's own cast. */
export function pinUp(state: ChargenState, pin: Pin, id: string): Patch {
  const plan = state.castPlan;
  if (!plan) return {};
  const picked = { castPlan: { ...plan, picks: { ...plan.picks, [pin]: id } } };
  switch (pin) {
    case "friend":
      return { ...picked, ...saying(state, {}, {}, { friends: [friendEntry(friendOf(id)!)] }) };
    case "enemy": {
      const { danger } = enemiesOffered(seedOf(state)).find((e) => e.name === id)!;
      const record = enemyRecord(enemyOf(id)!, danger);
      return {
        ...picked,
        ...saying(state, { danger }, {}, { enemies: [{ id: "enemy-1", ...record }] }),
      };
    }
    case "payer":
      return saying(state, { payer: id });
    case "supplier":
      return saying(state, { supplier: id });
  }
}

export const dangerSays = (danger: number) => dangerOf(danger);

/** The people the campaign will be seeded with, from the same plan and the same answers. */
export const castNow = (state: ChargenState) =>
  state.castPlan
    ? generateCast({
        seed: state.castPlan.seed,
        ties: tiesIn(state.lifepath.general),
        picks: state.castPlan.picks,
      })
    : [];
/** The ripperdoc they will go on knowing. */
export const docNow = (state: ChargenState) => castNow(state).find((m) => m.role === "ripperdoc");

// ── What they're made of ─────────────────────────────────────────────────

/** What could be said about them, and which of it they have owned up to. */
export function saidNow(state: ChargenState): { offered: Saying[]; picked: Saying[] } {
  const way = wayOf(state);
  const offered = state.roleId && way ? sayingsFor(state.roleId, way) : [];
  const { sayings } = youOf(state);
  return { offered, picked: offered.filter((s) => sayings.includes(s.id)) };
}
/** Say yes to one, or take it back. A fourth goes on the end and the first drops off. */
export function sayOf(state: ChargenState, id: string): Patch {
  const now = saidNow(state).picked.map((s) => s.id);
  const kept = youOf(state).sayings.filter((s) => now.includes(s) && s !== id);
  return saidOf(state, now.includes(id) ? kept : [...kept, id].slice(-SAYINGS_PICKED));
}
export function saidOf(state: ChargenState, picks: string[]): Patch {
  return { ...saying(state, { sayings: picks }), skills: spentFor(state, picks) };
}
const spentFor = (state: ChargenState, picks: readonly string[]): SkillEntry[] =>
  spentOnSayings({ roleId: state.roleId!, way: wayOf(state)!, picks, current: state.skills });
/** Whether somebody has been moving Skill points by hand. */
export function byHand(state: ChargenState): boolean {
  const key = (list: readonly SkillEntry[]) =>
    list
      .filter((e) => e.level > 0)
      .map((e) => `${e.skillId}:${e.specialization}:${e.level}`)
      .sort()
      .join();
  return key(state.skills) !== key(spentFor(state, youOf(state).sayings));
}
/** Their Skills as they go on the file, with what the street taught them. */
export const skillsNow = (state: ChargenState): SkillEntry[] =>
  withStreet(state.skills, originNow(state));

// ── The bad night ────────────────────────────────────────────────────────

const actorNow = (state: ChargenState): NightActor => ({
  roleId: state.roleId!,
  stats: state.stats as StatBlock,
  skills: skillsNow(state),
});
/** The night, as far as it has been played, and everything it is told with. Null while there is
 * nobody for it to have gone wrong with. */
export function nightNow(state: ChargenState): {
  soFar: NightSoFar;
  cast: NightCast;
  actor: NightActor;
} | null {
  const theirs = nightOfTheirs({ you: youOf(state), people: peopleNow(state) });
  return theirs && { ...theirs, actor: actorNow(state) };
}
/** Which part of it is on the table: the next one, or the one that has just happened. */
export function nightBeat(state: ChargenState, came: boolean): number {
  const played = nightNow(state)?.soFar.turns.length ?? 0;
  return came || nightLeft(youOf(state).night).over ? played - 1 : played;
}
/** Do one thing in it. Kept at once: closing the page does not make it not have happened. */
export function actOut(
  state: ChargenState,
  night: Parameters<typeof playNight>[0],
  pick: number,
  rng: RNG,
) {
  const { soFar, actor } = nightNow(state)!;
  const played = playNight(night, soFar, pick, actor, rng);
  return { ...played, patch: saying(state, { night: played.soFar }) };
}

/** Their face at a given moment: the morning after has whatever the night left on it. */
export function faceAt(state: ChargenState, moment: PortraitMoment): Likeness {
  const face = faceNow(state);
  if (moment === "door" || !nightLeft(youOf(state).night).scar) return face;
  return { ...face, scar: face.scar === "cheek" ? "brow" : "cheek" };
}

/** What to call somebody in the middle of a sentence. */
export const shortName = (name: string): string =>
  friendOf(name)?.calls ?? enemyOf(name)?.calls ?? calledBy(name);
