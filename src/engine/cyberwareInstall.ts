import {
  NON_FOUNDATIONAL_CATEGORY_SLOT_CAP,
  RIPPERDOC_RULES,
  foundationRule,
  getCyberware,
  looseId,
  type InstallLevel,
} from "./catalog";
import { missingGrafts } from "./bodyChrome";
import { advanceClock, MINUTES_PER_DAY } from "./clock";
import { districtOfPlace, getPlace, placeKeyOf, travelMinutes, type TravelMode } from "./geography";
import type { GameClock } from "./campaign";
import { rollDice } from "./dice";
import { applyCyberwareHumanityLoss, type HumanityLossResult } from "./humanity";
import type { GamePhase } from "./phase";
import type { RNG } from "./types";

export type InstalledCyberware = {
  id: string;
  itemId: string;
  foundationId: string | null;
};

export type CyberwarePlacement = {
  foundationId: string | null;
};

export type CyberwarePlacementPlan =
  | {
      ok: true;
      placements: CyberwarePlacement[];
    }
  | {
      ok: false;
      reason: string;
    };

export type FoundationCapacity = {
  id: string;
  itemId: string;
  slots: number;
  used: number;
  free: number;
};

export function capacities(installed: InstalledCyberware[]): FoundationCapacity[] {
  return installed
    .filter((row) => getCyberware(row.itemId).foundational)
    .map((foundation) => {
      const def = getCyberware(foundation.itemId);
      const slots = def.providesSlots ?? foundationRule(def.id).slots;
      const used = installed
        .filter((row) => row.foundationId === foundation.id)
        .reduce((sum, row) => sum + getCyberware(row.itemId).slotsUsed, 0);
      return { id: foundation.id, itemId: foundation.itemId, slots, used, free: slots - used };
    });
}

export function exclusiveSystem(installed: InstalledCyberware[], itemId: string) {
  for (const [label, members] of Object.entries(RIPPERDOC_RULES.exclusiveGroups)) {
    if (!members.includes(itemId)) continue;
    const conflict = installed.find((row) => members.includes(row.itemId));
    if (conflict) return { label, conflict };
  }
  return null;
}

export function foundationKindsFor(itemId: string) {
  const { requires } = getCyberware(itemId);
  return (
    RIPPERDOC_RULES.requiresAnyFoundation[itemId] ??
    (requires && getCyberware(requires).foundational ? [requires] : [])
  );
}

/** Physical implants bought by one click. Paired options are purchased twice. */
export function installQuantity(itemId: string): number {
  return RIPPERDOC_RULES.paired.includes(itemId) ? 2 : 1;
}

/**
 * Place one or more physical implants into the character's current chrome.
 * This owns foundations and Option Slots for both chargen adapters and play.
 */
export function planCyberwarePlacement(
  installed: InstalledCyberware[],
  itemId: string,
  quantity = installQuantity(itemId),
  preferredFoundationIds: string[] = [],
): CyberwarePlacementPlan {
  const item = getCyberware(itemId);
  const count = Math.max(1, Math.trunc(quantity));
  const conflict = exclusiveSystem(installed, itemId);
  if (conflict)
    return { ok: false, reason: `Only one ${conflict.label} system can be installed at a time.` };
  const weak = missingGrafts(
    itemId,
    installed.map((row) => row.itemId),
  );
  if (weak) return { ok: false, reason: weak };

  if (RIPPERDOC_RULES.paired.includes(itemId) && count % 2 !== 0) {
    return { ok: false, reason: `${item.name} must be installed as a paired set.` };
  }

  if (item.foundational) {
    const max = foundationRule(item.id).maxInstalls;
    const existing = installed.filter((row) => row.itemId === item.id).length;
    if (max !== undefined && existing + count > max) {
      return { ok: false, reason: `You can only install ${max} ${item.name}.` };
    }
    return { ok: true, placements: Array.from({ length: count }, () => ({ foundationId: null })) };
  }

  const required = item.requires;
  if (required && !getCyberware(required).foundational) {
    if (!installed.some((row) => row.itemId === required)) {
      return { ok: false, reason: `${item.name} requires ${getCyberware(required).name}.` };
    }
    return { ok: true, placements: Array.from({ length: count }, () => ({ foundationId: null })) };
  }

  const foundationKinds = foundationKindsFor(itemId);
  if (foundationKinds.length > 0) {
    const available = capacities(installed).filter((row) => foundationKinds.includes(row.itemId));
    const placements: CyberwarePlacement[] = [];
    for (let index = 0; index < count; index += 1) {
      const paired = RIPPERDOC_RULES.paired.includes(itemId);
      const usedInPair = paired && index % 2 === 1 ? placements[index - 1]?.foundationId : null;
      const target = available
        .filter((row) => row.id !== usedInPair)
        .sort((a, b) => {
          const preferredA = preferredFoundationIds.includes(a.id) ? 1 : 0;
          const preferredB = preferredFoundationIds.includes(b.id) ? 1 : 0;
          return preferredB - preferredA || b.free - a.free || a.id.localeCompare(b.id);
        })
        .find((row) => row.free >= item.slotsUsed);
      if (!target) {
        const foundationNames = foundationKinds.map((id) => getCyberware(id).name).join(" or ");
        return {
          ok: false,
          reason: paired
            ? `${item.name} needs two different ${foundationNames} foundations with ${item.slotsUsed} free Option Slot(s) each.`
            : available.length === 0
              ? `${item.name} needs a ${foundationNames} installed first.`
              : `Every ${foundationNames} is full. ${item.name} needs ${item.slotsUsed} free Option Slot(s).`,
        };
      }
      placements.push({ foundationId: target.id });
      target.free -= item.slotsUsed;
    }
    return { ok: true, placements };
  }

  if (NON_FOUNDATIONAL_CATEGORY_SLOT_CAP !== null && item.slotsUsed > 0) {
    const used = installed
      .filter((row) => {
        const def = getCyberware(row.itemId);
        return !def.foundational && !def.requires && def.category === item.category;
      })
      .reduce((sum, row) => sum + getCyberware(row.itemId).slotsUsed, 0);
    if (used + item.slotsUsed * count > NON_FOUNDATIONAL_CATEGORY_SLOT_CAP) {
      return {
        ok: false,
        reason: `${item.name} would exceed the ${NON_FOUNDATIONAL_CATEGORY_SLOT_CAP}-slot ${item.category} limit.`,
      };
    }
  }

  return { ok: true, placements: Array.from({ length: count }, () => ({ foundationId: null })) };
}

export type HumanityRoll = {
  expression: string | null;
  rolls: number[];
  divisor: number;
  total: number;
  /** The heavier of the two, for somebody who has it rolled twice. */
  heavier?: number;
};

/** One reading of the catalog expression for both the forecast and the roll. */
export function humanityDice(expression: string) {
  const match = /^(\d+)d(\d+)(?:\/(\d+))?$/.exec(expression.trim());
  if (!match) throw new Error(`Unsupported Humanity Loss expression "${expression}".`);
  return {
    count: Number(match[1]),
    sides: Number(match[2]),
    divisor: match[3] ? Number(match[3]) : 1,
  };
}

/** Post-creation Humanity Loss, including RED's round-up `1d6/2` form. */
export function rollHumanityLoss(expression: string | null, rng: RNG): HumanityRoll {
  if (!expression) return { expression, rolls: [], divisor: 1, total: 0 };
  const { count, sides, divisor } = humanityDice(expression);
  const rolls = rollDice(count, sides, rng);
  return {
    expression,
    rolls,
    divisor,
    total: Math.ceil(rolls.reduce((sum, value) => sum + value, 0) / divisor),
  };
}

/** Rolled twice, and the lighter one kept. */
export function steadyHumanityLoss(expression: string | null, rng: RNG): HumanityRoll {
  const [light, heavy] = [
    rollHumanityLoss(expression, rng),
    rollHumanityLoss(expression, rng),
  ].sort((a, b) => a.total - b.total) as [HumanityRoll, HumanityRoll];
  return { ...light, ...(expression && { heavier: heavy.total }) };
}

export function appointmentDelayDays(disposition: number): number | null {
  if (disposition <= -3) return RIPPERDOC_RULES.appointmentDelayDaysByDisposition.hostile;
  if (disposition < 0) return RIPPERDOC_RULES.appointmentDelayDaysByDisposition.cold;
  if (disposition === 0) return RIPPERDOC_RULES.appointmentDelayDaysByDisposition.neutral;
  return RIPPERDOC_RULES.appointmentDelayDaysByDisposition.warm;
}

/** The row a loose piece of this chrome is in, if they are carrying one. */
export const looseChrome = <T extends { item_id: string; quantity: number }>(
  rows: readonly T[],
  itemId: string,
): T | undefined => rows.find((row) => row.item_id === looseId(itemId) && row.quantity > 0);

/** What the parts come to, for somebody who brought some of them along. */
export const partsCost = (itemId: string, brought: number): number =>
  getCyberware(itemId).cost * Math.max(0, installQuantity(itemId) - brought);

/** A price and the time on the table do not require a roll, or even a visit. */
export function procedureFor(itemId: string, owned = 0, waiting = false) {
  const item = getCyberware(itemId);
  const quantity = installQuantity(itemId);
  const brought = Math.min(quantity, Math.max(0, owned));
  const level = item.install as InstallLevel;
  const installLevel = level in RIPPERDOC_RULES.recoveryDays ? level : null;
  return {
    quantity,
    brought,
    cost: partsCost(itemId, brought),
    installLevel,
    procedureMinutes: installLevel ? RIPPERDOC_RULES.procedureMinutesPerInstall * quantity : 0,
    recoveryDays: installLevel && !waiting ? RIPPERDOC_RULES.recoveryDays[installLevel] : 0,
  };
}

function afterProcedure(
  clock: GameClock,
  delay: number,
  procedure: { procedureMinutes: number; recoveryDays: number },
) {
  return advanceClock(
    clock,
    (delay + procedure.recoveryDays) * MINUTES_PER_DAY + procedure.procedureMinutes,
  );
}

export type CyberwareInstallPlan = {
  itemId: string;
  itemName: string;
  installLevel: InstallLevel;
  quantity: number;
  /** How many of the parts the character brought in themselves. */
  brought: number;
  cost: number;
  placements: CyberwarePlacement[];
  humanityRolls: HumanityRoll[];
  humanity: HumanityLossResult;
  appointmentDays: number;
  procedureMinutes: number;
  recoveryDays: number;
  clockBefore: GameClock;
  clockAfter: GameClock;
  passesHook: boolean;
};

export type PlanCyberwareInstallInput = {
  installed: InstalledCyberware[];
  preferredFoundationIds?: string[];
  itemId: string;
  humanityCurrent: number;
  eurobucks: number;
  /** How many of it they already have, loose. */
  brought?: number;
  disposition: number;
  phase: GamePhase;
  clock: GameClock;
  /** They have opened up for the player, who loses no days over it. */
  waiting?: boolean;
  /** Somebody holds on to who they were, so what it takes is rolled twice (`stays`). */
  steady?: boolean;
  rng: RNG;
};

/** A visit and its confirmation share everything up to the first roll. */
export function quoteInstallation(
  input: Omit<PlanCyberwareInstallInput, "rng" | "humanityCurrent" | "steady" | "disposition"> & {
    disposition: number | null;
  },
) {
  const item = getCyberware(input.itemId);
  const procedure = procedureFor(item.id, input.brought, input.waiting);
  const { quantity, cost, installLevel } = procedure;
  const placement = planCyberwarePlacement(
    input.installed,
    item.id,
    quantity,
    input.preferredFoundationIds,
  );
  const wait = input.disposition === null ? null : appointmentDelayDays(input.disposition);
  const appointmentDays = wait && input.waiting ? 0 : wait;
  const clockAfter =
    appointmentDays === null || !installLevel
      ? null
      : afterProcedure(input.clock, appointmentDays, procedure);
  const quote = { ...procedure, appointmentDays, clockAfter, passesHook: input.phase === "hook" };
  const refused = (reason: string) => ({ ...quote, reason, ok: false as const });
  if (input.phase !== "life" && input.phase !== "hook")
    return refused("Cyberware installation is only available between jobs.");
  if (!placement.ok) return refused(placement.reason);
  if (cost > input.eurobucks)
    return refused(`${item.name} costs ${cost}eb and you have ${input.eurobucks}eb.`);
  if (appointmentDays === null) return refused("Your ripperdoc will not put you on the table.");
  if (!installLevel || !clockAfter) return refused(`${item.name} has no surgical procedure.`);
  return {
    ...quote,
    ok: true as const,
    reason: null,
    placements: placement.placements,
    installLevel,
    appointmentDays,
    clockAfter,
  };
}

export function planCyberwareInstall(input: PlanCyberwareInstallInput): CyberwareInstallPlan {
  const quote = quoteInstallation(input);
  if (!quote.ok) throw new Error(quote.reason);
  const item = getCyberware(input.itemId);
  const { quantity, brought, cost, installLevel, procedureMinutes, recoveryDays } = quote;
  const humanityRolls = Array.from({ length: quantity }, () =>
    (input.steady ? steadyHumanityLoss : rollHumanityLoss)(item.humanityLossDice, input.rng),
  );
  const humanity = applyCyberwareHumanityLoss(
    input.humanityCurrent,
    humanityRolls.map((roll) => roll.total),
  );
  return {
    itemId: item.id,
    itemName: item.name,
    installLevel,
    quantity,
    brought,
    cost,
    placements: quote.placements,
    humanityRolls,
    humanity,
    appointmentDays: quote.appointmentDays,
    procedureMinutes,
    recoveryDays,
    clockBefore: input.clock,
    clockAfter: quote.clockAfter,
    passesHook: quote.passesHook,
  };
}

/**
 * Chrome is put in at the places your ripperdoc works out of, not wherever you
 * happen to be standing. `practice` is those places (their haunts, derived by
 * `hauntsFor`); `standing` is where the character is, as stored. An empty
 * practice means the atlas found them nowhere, and then nowhere is refused
 * nothing: a character should never be locked out of the chair by a gap in the
 * map.
 */
export function atPractice(practice: string[], standing: string | null | undefined): boolean {
  if (practice.length === 0) return true;
  const here = placeKeyOf(standing);
  return here !== undefined && practice.includes(here);
}

export type PracticePlace = {
  placeKey: string;
  name: string;
  districtName: string | undefined;
  minutes: number;
};

/** The places the ripperdoc works out of, nearest first, priced as the atlas prices the trip. */
export function practicePlaces(
  practice: string[],
  from: string | null | undefined,
  mode?: TravelMode,
): PracticePlace[] {
  return practice
    .map((placeKey) => ({
      placeKey,
      name: getPlace(placeKey)?.name ?? placeKey,
      districtName: districtOfPlace(placeKey)?.name,
      minutes: travelMinutes(from, placeKey, mode),
    }))
    .sort((a, b) => a.minutes - b.minutes || a.name.localeCompare(b.name));
}
