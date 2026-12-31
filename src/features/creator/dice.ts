/**
 * "Let the dice decide this scene."
 *
 * Every scene can be answered by real dice: the engine throws them, the book's own
 * tables are used where the book has one, and every throw goes in the character's roll
 * log. Pure, given its dice. What comes back is what to show tumbling and what to write.
 */
import {
  dangerOf,
  fixerCandidates,
  HAIRCUTS,
  KIT_SLOTS,
  mannerOf,
  nightLeft,
  nightOf,
  nightOptions,
  nightWords,
  outfitOf,
  presetsFor,
  SAYINGS_PICKED,
  sexLabel,
  SHELF,
  statThrown,
  throwAge,
  throwAmong,
  throwAgain,
  throwFace,
  throwFaceOf,
  throwGender,
  throwHair,
  throwHandle,
  throwManner,
  throwOrigin,
  throwOutfit,
  throwOver,
  throwTenDice,
  throwWant,
  type RNG,
  type StatKey,
  type RollResult,
} from "@/engine";
import { fixerShortName } from "@/features/chargen/interview";
import type { ChargenState } from "@/features/chargen/store";
import { lookLike, numbered, sitWith, swatch, walkIn, workAs, youOf } from "./answers";
import {
  actOut,
  bornIn,
  facesFor,
  nightNow,
  pinUp,
  saidNow,
  saidOf,
  shortName,
  wanting,
} from "./past";
import { ROLE_IDS, ROLE_NAME } from "./roleCards";
import type { PageId } from "./scenes";
import {
  doorsNow,
  haveDone,
  haveNone,
  jobsNow,
  moveIn,
  pack,
  putDown,
  repack,
  swapsFor,
} from "./street";

export type Tumble = {
  label: string;
  sides: number;
  rolls: number[];
  result: RollResult;
  says: string;
  critical?: "success" | "failure" | null;
};
export type Decision = {
  dice: Tumble[];
  patch: Partial<ChargenState>;
  /** The Role to turn the carousel to. It is still the player who takes it. */
  role?: string;
};

export function decide(page: PageId, state: ChargenState, rng: RNG): Decision {
  const dice: Tumble[] = [];
  const say = <T>(
    label: string,
    thrown: { value: T; sides: number; rolls: number[]; result: RollResult },
    says: string,
  ): T => {
    const { sides, rolls, result, value } = thrown;
    dice.push({ label, sides, rolls, result, says });
    return value;
  };
  switch (page) {
    case "meet": {
      if (!state.castPlan) return { dice, patch: {} };
      const thrown = throwOver(fixerCandidates(state.castPlan.seed), 6, rng);
      const name = say("Who you meet", thrown, fixerShortName(thrown.value));
      return { dice, patch: sitWith(state, name) };
    }
    case "who": {
      const handle = throwHandle(rng);
      const gender = throwGender(rng);
      const age = throwAge(rng);
      say("Handle", handle, handle.value);
      say("Gender", gender, sexLabel(gender.value));
      say("Age", age, String(age.value));
      return {
        dice,
        patch: {
          handle: handle.value,
          ...walkIn(state, { sex: gender.value, age: age.value }),
        },
      };
    }
    case "role": {
      const thrown = throwOver(ROLE_IDS, 10, rng);
      return { dice, patch: {}, role: say("Role", thrown, ROLE_NAME[thrown.value]!) };
    }
    case "way": {
      const ways = presetsFor(state.roleId);
      if (!ways.length) return { dice, patch: {} };
      const thrown = throwOver(ways, 6, rng);
      return { dice, patch: workAs(state, say("Your way", thrown, thrown.value.name).id) };
    }
    case "look": {
      const outfit = throwOutfit(rng, state.roleId);
      const hair = throwHair(rng);
      const face = throwFace(rng);
      const manner = throwManner(rng);
      say("Clothes", outfit, outfitOf(outfit.value)!.name);
      say("Hair", hair, HAIRCUTS.find((c) => c.id === hair.value.hair)!.name);
      say("Face", face, face.value.name);
      say("Manner", manner, mannerOf(manner.value)!.name);
      const { hair: cut, color, accent } = hair.value;
      return {
        dice,
        patch: lookLike(state, {
          outfit: outfit.value,
          manner: manner.value,
          face: {
            ...face.value.traits,
            hair: cut,
            accent: accent ? swatch(accent) : null,
            ...(color && { color: swatch(color) }),
          },
        }),
      };
    }
    case "from": {
      const thrown = throwOrigin(rng);
      return { dice, patch: bornIn(state, say("Where you're from", thrown, thrown.value.name).id) };
    }
    case "people": {
      const faces = facesFor(state);
      const friend = throwFaceOf(faces.friend, rng);
      const enemy = throwFaceOf(faces.enemy, rng);
      const payer = throwFaceOf(faces.payer, rng);
      const supplier = throwFaceOf(faces.supplier, rng);
      say("Has your back", friend, shortName(friend.value));
      say(dangerOf(enemy.value.danger).name, enemy, shortName(enemy.value.name));
      say("Pays you", payer, payer.value.name);
      say("Supplies you", supplier, supplier.value.name);
      let patch: Partial<ChargenState> = {};
      const pin = (which: Parameters<typeof pinUp>[1], id: string) =>
        (patch = { ...patch, ...pinUp({ ...state, ...patch }, which, id) });
      pin("friend", friend.value);
      pin("enemy", enemy.value.name);
      pin("payer", payer.value.id);
      pin("supplier", supplier.value.id);
      return { dice, patch };
    }
    case "want": {
      const thrown = throwWant(rng);
      return { dice, patch: wanting(state, say("What you want", thrown, thrown.value.name).id) };
    }
    // Each is thrown once. When there are none left this only turns the page to them.
    case "numbers":
      return throwStats(state, rng);
    case "skills": {
      const { offered } = saidNow(state);
      const picks = new Set<string>();
      while (picks.size < SAYINGS_PICKED) {
        const thrown = throwOver(offered, offered.length, rng);
        // They only say it once: the same face again is thrown again.
        if (picks.has(thrown.value.id)) continue;
        picks.add(say(ORDER[picks.size]!, thrown, thrown.value.says).id);
      }
      return { dice, patch: saidOf(state, [...picks]) };
    }
    case "night":
      return theRest(state, rng);
    case "chrome": {
      const open = jobsNow(state).filter((job) => !job.locked);
      if (!open.length) return { dice, patch: haveNone(state) };
      const thrown = throwAmong(open, rng);
      return { dice, patch: haveDone(state, say("The doc's idea", thrown, thrown.value.name)) };
    }
    case "carry": {
      // Out of the bag as it was packed, one pocket at a time, with what is left each time.
      let patch = repack(state);
      for (const { id, name } of KIT_SLOTS) {
        const now = { ...state, ...patch };
        const fits = swapsFor(now, id).filter((o) => !o.short);
        // Nothing to throw for when there is only the one.
        if (fits.length < 2) continue;
        const thrown = throwAmong(fits, rng);
        patch = { ...patch, ...pack(now, id, say(name, thrown, thrown.value.name).id) };
      }
      return { dice, patch };
    }
    case "home": {
      const door = throwOver(doorsNow(state), 6, rng);
      const thing = throwOver(SHELF, 10, rng);
      const patch = moveIn(say("Your door", door, door.value.place));
      say("On the shelf", thing, thing.value.name);
      return { dice, patch: { ...patch, ...putDown(state, thing.value.value) } };
    }
    case "end":
    case "file":
      return { dice, patch: {} };
  }
}
/** Throw one of their ten, or every one there is still to throw. */
export function throwStats(state: ChargenState, rng: RNG, only?: StatKey): Decision {
  const roleId = state.roleId!;
  const before = youOf(state).numbers?.dice ?? undefined;
  const { dice, rolls } = throwTenDice(roleId, rng, before, only);
  return {
    dice: rolls.map(({ stat, result }) => ({
      label: stat.toUpperCase(),
      sides: 10,
      rolls: result.rolls,
      result,
      says: String(statThrown(roleId, stat, result.rolls)),
    })),
    patch: numbered(state, { by: "dice", ...(rolls.length && { dice }) }),
  };
}

/** Throw one of their ten again, if there is a throw left for it. What it comes to stands. */
export function again(state: ChargenState, stat: StatKey, rng: RNG): Decision | null {
  const roleId = state.roleId!;
  const before = youOf(state).numbers?.dice;
  const thrown = before && throwAgain(roleId, before, stat, rng);
  if (!thrown) return null;
  const { result } = thrown.roll;
  const value = statThrown(roleId, stat, result.rolls);
  const was = statThrown(roleId, stat, before[stat]);
  return {
    dice: [
      {
        label: stat.toUpperCase(),
        sides: 10,
        rolls: result.rolls,
        result,
        says: value === was ? `${value}. Same again` : `${value}. It was ${was}`,
      },
    ],
    patch: numbered(state, { dice: thrown.dice }),
  };
}

const ORDER = ["First", "Second", "Third"];

/** Let the dice tell what is left of the night: what they do, and how it goes. */
function theRest(state: ChargenState, rng: RNG): Decision {
  const dice: Tumble[] = [];
  let patch: Partial<ChargenState> = {};
  for (;;) {
    const now = { ...state, ...patch };
    const told = nightNow(now);
    if (!told || nightLeft(told.soFar).over) return { dice, patch };
    const night = nightOf(told.soFar.id)!;
    const options = nightOptions(night, told.soFar.turns.length, told.actor);
    const { value: option, ...thrown } = throwOver(options, 6, rng);
    const played = actOut(now, night, options.indexOf(option), rng);
    const label = nightWords(option.do, told.cast);
    if (played.result) {
      const { rolls, success } = played.result;
      dice.push({
        label,
        sides: 10,
        rolls,
        result: played.result,
        critical: played.result.critical,
        says: success ? "Made it" : "Missed",
      });
    } else dice.push({ label, ...thrown, says: "And that was that" });
    patch = { ...patch, ...played.patch };
  }
}
