/**
 * An estimate is a dry fitting. The same chair that builds a loadout finds the
 * missing pieces. Life still has to price, roll and commit ONE procedure at a
 * time against a fresh campaign, even if the estimate shows several.
 */
import { getCyberware } from "./catalog";
import { graftRequirement } from "./bodyChrome";
import {
  capacities,
  exclusiveSystem,
  foundationKindsFor,
  looseChrome,
  planCyberwarePlacement,
  procedureFor,
  type InstalledCyberware,
} from "./cyberwareInstall";
import { asInstalled, fitChrome, takeChrome } from "./firstChrome";
import { kitFloor, type Packing } from "./firstKit";
import { humanityForecast } from "./humanityForecast";
import type { CartLine } from "./loadout";

export type FittingRoom = {
  installed: InstalledCyberware[];
  cash: number | null;
  humanity: number | null;
  inventory?: readonly { item_id: string; quantity: number }[];
  /** Only the first night pays flat Humanity and keeps the essentials aside. */
  chair?: Pick<Packing, "roleId" | "way">;
  waiting?: boolean;
  steady?: boolean;
};

function cart(installed: InstalledCyberware[]): CartLine[] {
  return installed.map((row) => ({
    kind: "cyberware",
    budget: "gear",
    qty: 1,
    lineId: row.id,
    itemId: row.itemId,
    foundationLineId: row.foundationId,
  }));
}

/** A frame stays a separate decision in the chair, even when its full cost is shown. */
function fitSet(room: FittingRoom, itemId: string, preferred: string[], preferredKind?: string) {
  let lines = cart(room.installed);
  const graft = graftRequirement(
    itemId,
    lines.map((l) => l.itemId),
  );
  if (graft) {
    for (let i = 0; i < graft.short; i++) {
      const add = fitChrome(lines, graft.itemId);
      if (!add.ok) return add;
      lines = add.lines;
    }
  }
  return fitChrome(lines, itemId, preferred, preferredKind);
}

function stepsFor(room: FittingRoom, added: InstalledCyberware[]) {
  const used = new Map<string, number>();
  const steps = [];
  for (let i = 0; i < added.length;) {
    const { itemId } = added[i]!;
    const item = getCyberware(itemId);
    const brought = used.get(itemId) ?? 0;
    const owned = room.chair ? 0 : (looseChrome(room.inventory ?? [], itemId)?.quantity ?? 0);
    // A one-time invitation applies only to the first visit.
    const procedure = procedureFor(itemId, owned - brought, i === 0 && room.waiting);
    const rows = added.slice(i, i + procedure.quantity);
    used.set(itemId, brought + procedure.brought);
    const flat = item.humanityLoss * procedure.quantity;
    steps.push({ item, ...procedure, flat, rows, steady: !!room.steady });
    i += procedure.quantity;
  }
  return steps;
}

export type FittingStep = ReturnType<typeof stepsFor>[number];

/** The option strip shows each physical slot, including both halves of wide options. */
function optionStrips(
  installed: InstalledCyberware[],
  added: InstalledCyberware[],
  itemId: string,
) {
  const kinds = foundationKindsFor(itemId);
  const before = capacities(installed);
  const all = [...installed, ...added];
  return capacities(all)
    .filter(
      (base) =>
        base.itemId === itemId ||
        kinds.includes(base.itemId) ||
        added.some((r) => r.id === base.id || r.foundationId === base.id),
    )
    .map((base) => {
      const existing = before.find((b) => b.id === base.id);
      const hardware = all
        .filter((r) => r.foundationId === base.id)
        .flatMap((r) => Array.from({ length: getCyberware(r.itemId).slotsUsed }, () => r));
      const slots = Array.from({ length: base.slots }, (_, index) => {
        const row = hardware[index];
        return { number: index + 1, row, proposed: !!row && added.includes(row) };
      });
      return {
        ...base,
        existing,
        slots,
        targeted: added.some((r) => r.foundationId === base.id || r.id === base.id),
        tooSmall: !!existing && existing.free < getCyberware(itemId).slotsUsed,
      };
    });
}

export function previewCyberware(
  room: FittingRoom,
  itemId: string,
  preferred: string[] = [],
  preferredKind?: string,
) {
  const item = getCyberware(itemId);
  const direct = planCyberwarePlacement(room.installed, itemId, undefined, preferred);
  const fit = fitSet(room, itemId, preferred, preferredKind);
  const graft = graftRequirement(
    itemId,
    room.installed.map((r) => r.itemId),
  );
  const conflict = exclusiveSystem(room.installed, itemId);
  const added = fit.ok ? asInstalled(fit.lines.slice(room.installed.length)) : [];
  const steps = stepsFor(room, added);
  const strips = optionStrips(room.installed, added, itemId);
  const breakdown = steps.reduce<FittingStep[]>((list, step) => {
    const line = list.find((s) => s.item.id === step.item.id);
    if (!line) list.push({ ...step });
    else {
      line.cost += step.cost;
      line.quantity += step.quantity;
      line.flat += step.flat;
      line.brought += step.brought;
      line.rows = [...line.rows, ...step.rows];
      line.procedureMinutes += step.procedureMinutes;
      line.recoveryDays += step.recoveryDays;
    }
    return list;
  }, []);
  const next = steps[0];
  const target = steps.at(-1);
  const bases = foundationKindsFor(itemId);
  const requires =
    item.requires && !getCyberware(item.requires).foundational
      ? room.installed.find((row) => row.itemId === item.requires)
      : undefined;
  const procedure = procedureFor(
    itemId,
    looseChrome(room.inventory ?? [], itemId)?.quantity,
    room.waiting,
  );
  const chip = !room.chair && !procedure.installLevel;
  const cost = steps.reduce((sum, s) => sum + s.cost, 0);
  const reserve = (rows: InstalledCyberware[]) =>
    room.chair ? kitFloor({ ...room.chair, chrome: rows.map((r) => r.itemId) }) : 0;
  // A cyberarm deck, for example, can change what has to be set aside.
  const reserved = reserve([...room.installed, ...added]);
  const cashAfter =
    room.cash == null || !fit.ok ? null : room.cash - cost + reserve(room.installed) - reserved;
  const short = cashAfter == null ? 0 : Math.max(0, -cashAfter);
  const forecast =
    !fit.ok || chip || room.humanity === null
      ? null
      : humanityForecast(
          room.humanity,
          room.chair
            ? steps.map((s) => s.flat)
            : steps.flatMap((s) => s.rows.map(() => s.item.humanityLossDice)),
          room.steady,
        );
  const schedule = steps.reduce(
    (sum, step) => ({
      minutes: sum.minutes + step.procedureMinutes,
      days: sum.days + step.recoveryDays,
    }),
    { minutes: 0, days: 0 },
  );
  return {
    item,
    fittedCount: room.installed.filter((row) => row.itemId === item.id).length,
    procedure,
    chip,
    conflict,
    graft,
    requires,
    added,
    steps,
    breakdown,
    next,
    target,
    strips,
    schedule,
    reason: fit.ok ? null : fit.reason,
    prerequisite: direct.ok ? null : direct.reason,
    needsBase: !!next && next.item.id !== itemId,
    alternatives: next && bases.length > 1 && bases.includes(next.item.id) ? bases : [],
    cost,
    reserved,
    cashAfter,
    short,
    forecast,
  };
}
export type CyberwarePreview = ReturnType<typeof previewCyberware>;

/** Removing a parent can also remove pairs and options on another parent. */
export function removedWith(installed: InstalledCyberware[], itemId: string) {
  const keep = takeChrome(cart(installed), itemId);
  return installed.filter((row) => !keep.some((line) => line.lineId === row.id));
}
