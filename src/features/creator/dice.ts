/**
 * "Let the dice decide this scene."
 *
 * Every scene can be answered by real dice: the engine throws them, the book's own
 * tables are used where the book has one, and every throw goes in the character's roll
 * log. Pure, given its dice. What comes back is what to show tumbling and what to write.
 */
import {
  fixerCandidates,
  HAIRCUTS,
  mannerOf,
  outfitOf,
  presetsFor,
  sexLabel,
  throwAge,
  throwFace,
  throwGender,
  throwHair,
  throwHandle,
  throwManner,
  throwOutfit,
  throwOver,
  type RNG,
  type RollResult,
} from "@/engine";
import { fixerShortName } from "@/features/chargen/interview";
import type { ChargenState } from "@/features/chargen/store";
import { walkIn, lookLike, sitWith, swatch, workAs } from "./answers";
import { ROLE_IDS, ROLE_NAME } from "./roleCards";
import type { BuiltScene } from "./scenes";

export type Tumble = {
  label: string;
  sides: number;
  rolls: number[];
  result: RollResult;
  says: string;
};
export type Decision = {
  dice: Tumble[];
  patch: Partial<ChargenState>;
  /** The Role to turn the carousel to. It is still the player who takes it. */
  role?: string;
};

export function decide(page: BuiltScene, state: ChargenState, rng: RNG): Decision {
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
  }
}
