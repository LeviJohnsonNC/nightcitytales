/**
 * The legality gate — a deterministic refusal layer between "the GM proposed
 * it" and "the player rolls it".
 *
 * Pure: it reads a CapabilitySnapshot (./capability.ts) and a candidate action
 * and answers whether the action is possible at all. It never rolls, never
 * decides success, and never invents a rules value: where the printed rules
 * data does not cover a limit, the
 * gate ALLOWS the action rather than guessing a number, and says so here so the
 * hole is visible instead of silently enforced with a made-up value.
 *
 * NOT enforced yet, for want of printed data in src/data/rules/:
 * - which attacks may not be Aimed Shots beyond the ones the combat engine
 *   already models;
 * - Netrunning: no Net rules data exists, so the only refusal is the physical
 *   one — no Interface Plugs and no Cyberdeck.
 *
 * An allowed action also carries its PRICE — see ActionCost. The gate is the
 * only place that decides what a thing costs, so a board button and a GM
 * proposal cannot disagree about whether shooting spends your Action.
 */
import { MELEE_REACH_METRES, withinMeleeReach } from "./melee";
import {
  findCyberware,
  findItem,
  findTargetCapability,
  findWeapon,
  withinPrintedRange,
  type CapabilitySnapshot,
  type WeaponCapability,
} from "./capability";
import { combatMoveAllowance } from "./combat";
import { TILE_METRES } from "./grid";
import { planReload } from "./reload";

/** Cyberware that physically lets a character jack into the Net. */
export const NETRUN_CYBERWARE = ["interface_plugs", "neural_link"];
/** Gear that physically lets a character run the Net. */
export const NETRUN_GEAR = ["cyberdeck", "cyberarm_cyberdeck"];

export type LegalityCode =
  | "item_not_possessed"
  | "item_consumed"
  | "cyberware_not_installed"
  | "prerequisite_unmet"
  | "resource_unavailable"
  | "weapon_not_carried"
  | "weapon_empty"
  | "weapon_broken"
  | "rof_exceeded"
  | "aimed_shot_incompatible"
  | "out_of_range"
  | "out_of_reach"
  | "move_exceeded"
  | "target_not_perceived"
  | "target_defeated"
  | "action_spent"
  | "movement_spent"
  | "role_ability_absent"
  | "rank_too_low"
  | "netrun_no_interface"
  | "physically_incapable"
  | "retry_unchanged"
  | "not_your_turn";

export type CandidateAction =
  | {
      kind: "attack";
      targetKey: string;
      distance: number;
      /** Catalog id or printed name of the weapon, when the intent names one. */
      weapon?: string;
      aimed?: boolean;
    }
  | { kind: "skill_check"; skillId: string; intent: string }
  | { kind: "opposed_check"; skillId: string; intent: string }
  | { kind: "use_item"; item: string; quantity?: number }
  | { kind: "use_cyberware"; cyberware: string }
  | { kind: "role_ability"; abilityId: string; rank?: number }
  | { kind: "reload"; weapon: string }
  | { kind: "move"; metres: number }
  | { kind: "netrun" }
  | { kind: "spend"; resource: "eurobucks" | "luck"; amount: number };

/**
 * What one action spends out of a Turn (CP:R pg. 165: one Move, one Action).
 *
 * The gate returns this with every allowed action, so there is exactly one
 * place in the codebase that knows shooting costs your Action and walking
 * costs metres. Anything that spends a Turn reads it from here rather than
 * hardcoding the same rule again at the call site.
 *
 * `shots` is separate from `action` because Rate of Fire is a second, printed
 * budget: a weapon with ROF 2 makes two attacks on ONE Action, so the Action
 * being spent must not be what stops the second shot. The ROF cap in
 * judgeWeaponForAttack is what stops it.
 */
export type ActionCost = {
  /** True when this spends the Round's single Action. */
  action: boolean;
  /** Attacks this counts against the weapon's printed Rate of Fire. */
  shots: number;
  /** Metres this spends out of the Move allowance. */
  metres: number;
};

/** Costs nothing: declaring Luck on a roll you are already making. */
export const FREE_ACTION: ActionCost = { action: false, shots: 0, metres: 0 };

/**
 * The Action, and nothing else.
 *
 * This is also the CONSERVATIVE DEFAULT for the kinds the printed rules data
 * does not price per-piece — using cyberware, and Role Abilities. RED prices
 * those individually (some are free, some are an Action) and catalog.json
 * carries no action-cost field, so rather than invent one per item the gate
 * charges the Action and says so here. When that data lands, price them from
 * it; do not special-case them in a caller.
 */
export const ONE_ACTION: ActionCost = { action: true, shots: 0, metres: 0 };

export type LegalityVerdict =
  | { ok: true; cost: ActionCost }
  | {
      ok: false;
      code: LegalityCode;
      /** Written for the player, not for a log: the GM narrates this reason. */
      reason: string;
    };

/** The counters one Turn's spending accumulates into. */
export type TurnSpend = {
  actionUsed: boolean;
  shotsThisRound: number;
  shotWeaponId: string | null;
  metresMoved: number;
};

/**
 * Charge an allowed action's cost against a Turn.
 *
 * The single spend path. `withAttackSpent` and the Move both went through
 * their own copy of this arithmetic, which is how two callers end up
 * disagreeing about what a Round has left.
 */
export function spendCost(
  prior: TurnSpend,
  cost: ActionCost,
  weaponItemId: string | null = null,
): TurnSpend {
  return {
    actionUsed: prior.actionUsed || cost.action,
    shotsThisRound: prior.shotsThisRound + cost.shots,
    shotWeaponId: cost.shots > 0 ? weaponItemId : prior.shotWeaponId,
    metresMoved: prior.metresMoved + Math.max(0, cost.metres),
  };
}

/** An attack spends the Action and counts one shot against the weapon's ROF. */
export const ATTACK_COST: ActionCost = { action: true, shots: 1, metres: 0 };

/** Allowed, at the default price: it costs the Action and nothing else. */
const OK: LegalityVerdict = { ok: true, cost: ONE_ACTION };

function allow(cost: ActionCost): LegalityVerdict {
  return { ok: true, cost };
}

function no(code: LegalityCode, reason: string): LegalityVerdict {
  return { ok: false, code, reason };
}

function normalise(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Whether this exact skill and approach has already failed in this beat. */
export function alreadyFailed(
  snapshot: CapabilitySnapshot,
  skillId: string,
  intent: string,
): boolean {
  const want = normalise(intent);
  if (!want) return false;
  return snapshot.failedAttempts.some((f) => f.skillId === skillId && normalise(f.intent) === want);
}

function judgeWeaponForAttack(
  snapshot: CapabilitySnapshot,
  weapon: WeaponCapability,
  distance: number,
  aimed: boolean,
): LegalityVerdict {
  if (weapon.broken) {
    return no("weapon_broken", `${weapon.name} is broken and cannot be fired.`);
  }
  if (weapon.roundsLoaded === 0) {
    return no(
      "weapon_empty",
      weapon.spareRounds > 0
        ? `${weapon.name} is empty — it has to be reloaded before it fires again.`
        : `${weapon.name} is empty, and there is no spare ammunition in the kit.`,
    );
  }
  if (!withinPrintedRange(weapon, distance)) {
    return no(
      "out_of_range",
      `${weapon.name} cannot reach a target at ${distance} m — that is past its printed range.`,
    );
  }
  if (weapon.melee && !withinMeleeReach(distance)) {
    return no(
      "out_of_reach",
      `${weapon.name} reaches ${MELEE_REACH_METRES} m. The target is ${Number(distance.toFixed(2))} m away.`,
    );
  }
  const turn = snapshot.turn;
  if (turn.inCombat && turn.shotsThisRound >= attackLimit(snapshot, weapon)) {
    return no(
      "rof_exceeded",
      `${weapon.name} has a Rate of Fire of ${weapon.rof}; that is already spent this Round.`,
    );
  }
  if (aimed && weapon.melee) {
    return no("aimed_shot_incompatible", "An Aimed Shot cannot be made with a melee attack.");
  }
  if (aimed && weapon.rangeType === null) {
    return no(
      "aimed_shot_incompatible",
      `${weapon.name} has no printed ranged attack profile, so it cannot make an Aimed Shot.`,
    );
  }
  return allow(ATTACK_COST);
}

/**
 * Judge one candidate action against what the character can actually do. A
 * refusal is the end of the action; the caller narrates the reason in fiction.
 */
export function judgeAction(
  snapshot: CapabilitySnapshot,
  action: CandidateAction,
): LegalityVerdict {
  if (snapshot.turn.inCombat && snapshot.turn.isPlayerTurn === false) {
    return no("not_your_turn", "It is not your Turn.");
  }
  if (
    snapshot.turn.inCombat &&
    snapshot.turn.actionUsed &&
    !["attack", "move", "spend"].includes(action.kind)
  ) {
    return no("action_spent", "Their Action for this Round is already spent.");
  }
  // Mortally Wounded and unstabilised: nothing but a Death Save happens.
  if (snapshot.incapacitated && action.kind !== "spend") {
    return no(
      "physically_incapable",
      "They are Mortally Wounded and down — they cannot act until they are stabilised.",
    );
  }

  switch (action.kind) {
    case "attack": {
      const target = findTargetCapability(snapshot, action.targetKey);
      if (!target) {
        return no(
          "target_not_perceived",
          "There is nothing there they can see and shoot at right now.",
        );
      }
      if (target.defeated) {
        return no("target_defeated", `${target.name} is already out of the fight.`);
      }
      if (!target.perceivable) {
        return no(
          "target_not_perceived",
          target.coverLabel
            ? `There is no shot at ${target.name}: ${target.coverLabel} is in the way. ` +
                `They have to be moved on, or it has to come apart.`
            : `${target.name} cannot be seen or located right now — they have to be found first.`,
        );
      }
      if (
        snapshot.turn.inCombat &&
        snapshot.turn.actionUsed &&
        snapshot.turn.shotsThisRound === 0
      ) {
        return no("action_spent", "Their Action for this Round is already spent.");
      }
      if (snapshot.weapons.length === 0) {
        return no("weapon_not_carried", "They are not carrying a weapon to attack with.");
      }
      const checkWeapon = (weapon: WeaponCapability) =>
        judgeWeaponForAttack(
          snapshot,
          weapon,
          weapon.melee ? (target.reachDistance ?? action.distance) : action.distance,
          action.aimed ?? false,
        );
      if (action.weapon) {
        const weapon = findWeapon(snapshot, action.weapon);
        if (!weapon) {
          return no("weapon_not_carried", `They are not carrying a ${action.weapon}.`);
        }
        return checkWeapon(weapon);
      }
      // No named weapon: legal as long as SOMETHING they carry could make it.
      const anyUsable = snapshot.weapons.some((weapon) => checkWeapon(weapon).ok);
      if (!anyUsable) {
        const first = snapshot.weapons[0]!;
        return checkWeapon(first);
      }
      return allow(ATTACK_COST);
    }

    case "skill_check":
    case "opposed_check": {
      if (alreadyFailed(snapshot, action.skillId, action.intent)) {
        return no(
          "retry_unchanged",
          "They already tried exactly that and it failed. Nothing has changed, so trying the same thing the same way is not a new roll.",
        );
      }
      return OK;
    }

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
      return OK;
    }

    case "use_cyberware": {
      const chrome = findCyberware(snapshot, action.cyberware);
      if (!chrome) {
        return no(
          "cyberware_not_installed",
          `They have no ${action.cyberware} installed — that is not their chrome.`,
        );
      }
      if (!chrome.prerequisiteMet) {
        return no(
          "prerequisite_unmet",
          `${chrome.name} needs ${chrome.requires} installed to work, and it is not.`,
        );
      }
      return OK;
    }

    case "role_ability": {
      const ability = snapshot.roleAbility;
      if (!ability || normalise(ability.abilityId) !== normalise(action.abilityId)) {
        return no(
          "role_ability_absent",
          `${action.abilityId} is not their Role Ability — that belongs to another Role.`,
        );
      }
      if (action.rank !== undefined && action.rank > ability.rank) {
        return no(
          "rank_too_low",
          `${ability.abilityName} is Rank ${ability.rank}; that takes Rank ${action.rank}.`,
        );
      }
      return OK;
    }

    case "reload": {
      const weapon = findWeapon(snapshot, action.weapon);
      if (!weapon) {
        return no("weapon_not_carried", `They are not carrying a ${action.weapon}.`);
      }
      if (weapon.broken) {
        return no("weapon_broken", `${weapon.name} is broken; loading it changes nothing.`);
      }
      if (snapshot.turn.inCombat && snapshot.turn.actionUsed) {
        return no("action_spent", "Their Action for this Round is already spent.");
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
      return OK;
    }

    case "move": {
      const { movement, movementSquares } = movementBudget(snapshot);
      if (snapshot.turn.inCombat && movement === 0)
        return no("movement_spent", "No whole step remains this turn.");
      if (!Number.isFinite(action.metres) || action.metres <= 0 || action.metres > movement) {
        return no(
          "move_exceeded",
          `That needs ${action.metres} m. Only ${movementSquares} squares (${movement} m) remain this turn.`,
        );
      }
      return allow({ action: false, shots: 0, metres: action.metres });
    }

    case "netrun": {
      const hasInterface = NETRUN_CYBERWARE.some((id) => findCyberware(snapshot, id));
      const hasDeck =
        NETRUN_GEAR.some((id) => findItem(snapshot, id)) ||
        NETRUN_GEAR.some((id) => findCyberware(snapshot, id));
      if (!hasInterface || !hasDeck) {
        return no(
          "netrun_no_interface",
          "They cannot jack in: netrunning needs Interface Plugs and a Cyberdeck, and they have neither to hand.",
        );
      }
      return OK;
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
      // Declaring Luck rides on a roll already being made, and paying for
      // something is not an Action. Neither costs a Turn.
      return allow(FREE_ACTION);
    }

    default:
      return OK;
  }
}

/** Switching weapons cannot reset the attacks already spent on this Action. */
function attackLimit(snapshot: CapabilitySnapshot, weapon: WeaponCapability): number {
  const previous = snapshot.turn.shotWeaponId
    ? findWeapon(snapshot, snapshot.turn.shotWeaponId)
    : null;
  return Math.max(1, Math.min(weapon.rof, previous?.rof ?? weapon.rof));
}

/** One MOVE pool per turn. Keep half squares while a diagonal is still
 * possible. A final half square alone cannot buy a step or hold initiative. */
export function movementBudget(snapshot: CapabilitySnapshot, additionalCost = 0) {
  const allowance = combatMoveAllowance(snapshot.move, snapshot.woundState);
  const spent = snapshot.turn.inCombat ? snapshot.turn.metresMoved : 0;
  const left = allowance - spent - additionalCost;
  const movement = spent >= 0 && left >= TILE_METRES ? left : 0;
  return { movement, movementSquares: movement / TILE_METRES };
}

/** Remaining budgets across the kit, or the selected weapon’s attack budget for the dock. */
export function remainingCombatTurn(snapshot: CapabilitySnapshot, weaponId?: string) {
  const enabled =
    snapshot.turn.inCombat && snapshot.turn.isPlayerTurn !== false && !snapshot.incapacitated;
  const { movement, movementSquares } = enabled
    ? movementBudget(snapshot)
    : { movement: 0, movementSquares: 0 };
  const action = enabled && !snapshot.turn.actionUsed;
  const attacks =
    enabled && (action || snapshot.turn.shotsThisRound > 0)
      ? Math.max(
          0,
          ...snapshot.weapons
            .filter(
              (w) => (!weaponId || w.itemId === weaponId) && !w.broken && w.roundsLoaded !== 0,
            )
            .filter(
              (w) =>
                !w.melee ||
                movement > 0 ||
                snapshot.targets.some(
                  (target) =>
                    !target.defeated &&
                    target.perceivable &&
                    withinMeleeReach(target.reachDistance ?? target.distance),
                ),
            )
            .map((w) =>
              Math.min(
                attackLimit(snapshot, w) - snapshot.turn.shotsThisRound,
                w.roundsLoaded ?? Infinity,
              ),
            ),
        )
      : 0;
  return {
    movement,
    movementSquares,
    action,
    attacks,
    exhausted: enabled && movement === 0 && !action && attacks === 0,
  };
}
