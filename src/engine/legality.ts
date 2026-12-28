/**
 * The legality gate — a deterministic refusal layer between "the GM proposed
 * it" and the campaign being charged for it.
 *
 * Pure: it reads a CapabilitySnapshot (./capability.ts) and a candidate action
 * and answers whether the action is possible at all. It never rolls and never
 * decides success.
 */
import { findItem, findWeapon, type CapabilitySnapshot } from "./capability";
import { planReload } from "./reload";

export type LegalityCode =
  | "item_not_possessed"
  | "item_consumed"
  | "resource_unavailable"
  | "weapon_not_carried"
  | "weapon_broken"
  | "physically_incapable";

export type CandidateAction =
  | { kind: "use_item"; item: string; quantity?: number }
  | { kind: "reload"; weapon: string }
  | { kind: "spend"; resource: "eurobucks" | "luck"; amount: number };

export type LegalityVerdict =
  | { ok: true }
  | {
      ok: false;
      code: LegalityCode;
      /** Written for the player, not for a log: the GM narrates this reason. */
      reason: string;
    };

function no(code: LegalityCode, reason: string): LegalityVerdict {
  return { ok: false, code, reason };
}

/**
 * Judge one candidate action against what the character can actually do. A
 * refusal is the end of the action; the caller narrates the reason in fiction.
 */
export function judgeAction(
  snapshot: CapabilitySnapshot,
  action: CandidateAction,
): LegalityVerdict {
  // Mortally Wounded and unstabilised: nothing but a Death Save happens.
  if (snapshot.incapacitated && action.kind !== "spend") {
    return no(
      "physically_incapable",
      "They are Mortally Wounded and down — they cannot act until they are stabilised.",
    );
  }

  switch (action.kind) {
    case "use_item": {
      const item = findItem(snapshot, action.item);
      if (!item) {
        return no("item_not_possessed", `They do not have a ${action.item}.`);
      }
      const want = action.quantity ?? 1;
      if (item.quantity <= 0) {
        return no("item_consumed", `Their ${item.name} is used up — there is none left.`);
      }
      if (item.quantity < want) {
        return no("resource_unavailable", `They have ${item.quantity} ${item.name}, not ${want}.`);
      }
      return { ok: true };
    }

    case "reload": {
      const weapon = findWeapon(snapshot, action.weapon);
      if (!weapon) {
        return no("weapon_not_carried", `They are not carrying a ${action.weapon}.`);
      }
      if (weapon.broken) {
        return no("weapon_broken", `${weapon.name} is broken; loading it changes nothing.`);
      }
      // Whether there is anything TO load is engine/reload.ts's answer, not a
      // second opinion written here: it already knows the magazine, the
      // untracked-is-full rule, and how to say why not.
      const plan = planReload({
        itemId: weapon.itemId,
        loaded: weapon.roundsLoaded,
        spareRounds: weapon.spareRounds,
      });
      if (!plan.possible) {
        return no("resource_unavailable", plan.reason ?? `The ${weapon.name} cannot be reloaded.`);
      }
      return { ok: true };
    }

    case "spend": {
      const have = action.resource === "luck" ? snapshot.luck : snapshot.eurobucks;
      if (action.amount > have) {
        return no(
          "resource_unavailable",
          action.resource === "luck"
            ? `They have ${have} Luck left, not ${action.amount}.`
            : `They have ${have}eb, not ${action.amount}eb.`,
        );
      }
      return { ok: true };
    }
  }
}
