/**
 * What a ripperdoc would put in somebody on their first night.
 *
 * Three jobs for each Role, one deeper than the other, and everything else on the shelf for
 * whoever knows what they want. A piece that needs an eye or an arm to go in is fitted with
 * one. The prices, the Humanity and what goes in what are the catalog's; the lists are ours
 * (`first-chrome.json`, house rule). Pure.
 */
import data from "@/data/rules/first-chrome.json";
import { CYBERWARE, getCyberware, RIPPERDOC_RULES } from "./catalog";
import { planCyberwarePlacement } from "./cyberwareInstall";
import { missingGrafts } from "./bodyChrome";
import { applyCyberwareHumanityLoss } from "./humanity";
import { humanityLossRolls, lineCost, type CartLine } from "./loadout";

export type JobId = "soul" | "some" | "metal";
export type BodyPart = "mind" | "eyes" | "ears" | "skin" | "inside" | "arms" | "legs";
/** One of the three, for one Role: everything in it, and what goes in at this step. */
export type ChromeJob = { id: JobId; name: string; says: string; adds: string[]; items: string[] };

type Lists = Record<string, Record<JobId, { says: string; adds: string[] }>>;
const LISTS = data.roles as Lists;
/** The least Humanity one of the three may leave somebody with. */
export const CHAIR_LEAVES = data.leave;

export function chromeJobs(roleId: string | null): ChromeJob[] {
  const list = roleId ? LISTS[roleId] : undefined;
  if (!list) return [];
  let items: string[] = [];
  return data.jobs.map(({ id, name }) => {
    const { says, adds } = list[id as JobId];
    items = [...items, ...adds];
    return { id: id as JobId, name, says, adds, items };
  });
}

type Part = { id: string; name: string; categories: string[]; items: string[] };
const PARTS = data.parts as Part[];
const LEGS = PARTS.find((p) => p.id === "legs")!.items;
export const BODY_PARTS = PARTS.map((p) => ({ id: p.id as BodyPart, name: p.name }));
/** Which part of somebody a piece goes in. */
export function partOf(itemId: string): BodyPart {
  if (LEGS.includes(itemId)) return "legs";
  const { category } = getCyberware(itemId);
  return PARTS.find((p) => p.categories.includes(category))!.id as BodyPart;
}
/** Everything this chair will put in one part of somebody, cheapest first. */
export const chromeFor = (part: BodyPart) =>
  CYBERWARE.filter((c) => !data.notHere.includes(c.id) && partOf(c.id) === part).sort(
    (a, b) => Number(!!b.foundational) - Number(!!a.foundational) || a.cost - b.cost,
  );

export const asInstalled = (lines: readonly CartLine[]) =>
  lines.map((l) => ({
    id: l.lineId,
    itemId: l.itemId,
    foundationId: l.foundationLineId ?? null,
  }));
/** A covering can go on either limb. Prefer a compatible limb already fitted.
 * Only this fallback for a missing base is affected by a choice of new limb. */
function needed(itemId: string, preferredKind?: string): string | null {
  const kinds = RIPPERDOC_RULES.requiresAnyFoundation[itemId];
  return (
    getCyberware(itemId).requires ??
    (preferredKind && kinds?.includes(preferredKind) ? preferredKind : kinds?.[0]) ??
    null
  );
}
const paired = (itemId: string) => RIPPERDOC_RULES.paired.includes(itemId);

/** The most of one thing anybody is given at once: a pair of a paired one, and what it goes in. */
const MOST_UNDER = 2;
export type Fitting = { ok: true; lines: CartLine[] } | { ok: false; reason: string };
/** Put one thing in, with whatever it has to sit in if there is no room for it yet. */
export function fitChrome(
  lines: readonly CartLine[],
  itemId: string,
  preferredFoundationIds: string[] = [],
  preferredKind?: string,
): Fitting {
  const base = needed(itemId, preferredKind);
  let now = [...lines];
  for (let under = 0; ; under += 1) {
    const placed = planCyberwarePlacement(
      asInstalled(now),
      itemId,
      undefined,
      preferredFoundationIds,
    );
    if (placed.ok) {
      // A preview may start with real campaign UUIDs instead of cart line numbers.
      const last = Math.max(
        -1,
        ...now.map((l) => Number(/^chrome-(\d+)$/.exec(l.lineId)?.[1] ?? -1)),
      );
      return {
        ok: true,
        lines: [
          ...now,
          ...placed.placements.map((at, i) => ({
            lineId: `chrome-${last + 1 + i}`,
            kind: "cyberware" as const,
            itemId,
            qty: 1,
            budget: "gear" as const,
            foundationLineId: at.foundationId,
          })),
        ],
      };
    }
    const more = base && under < MOST_UNDER ? fitChrome(now, base) : null;
    if (!more?.ok) return placed;
    now = more.lines;
  }
}
/** Everything on a list, fitted in order. What cannot go in is left out. */
export const fitAll = (items: readonly string[]): CartLine[] =>
  items.reduce<CartLine[]>((lines, id) => {
    const fitted = fitChrome(lines, id);
    return fitted.ok ? fitted.lines : lines;
  }, []);

/** Take the last one of something out, and everything that cannot stay without it. */
export function takeChrome(lines: readonly CartLine[], itemId: string): CartLine[] {
  // fitChrome writes both halves together. Keep their original pairing through
  // cascades so losing one eye never removes a different, intact pair.
  const pending = new Map<string, string>();
  const twin = new Map<string, string>();
  for (const line of lines) {
    if (!paired(line.itemId)) continue;
    const first = pending.get(line.itemId);
    if (first !== undefined) {
      twin.set(first, line.lineId);
      twin.set(line.lineId, first);
      pending.delete(line.itemId);
    } else pending.set(line.itemId, line.lineId);
  }
  const last = lines.map((l) => l.itemId).lastIndexOf(itemId);
  let left = lines.filter((_, i) => i !== last);
  for (;;) {
    const ids = left.map((l) => l.itemId);
    const count = (id: string) => left.filter((l) => l.itemId === id).length;
    const retained = new Set(left.map((l) => l.lineId));
    const stays = left.filter(({ lineId, itemId: id, foundationLineId: at }) => {
      if (at && !retained.has(at)) return false;
      if (paired(id) && !retained.has(twin.get(lineId)!)) return false;
      if (missingGrafts(id, ids)) return false;
      const base = getCyberware(id).requires;
      return !base || !!at || count(base) > 0;
    });
    if (stays.length === left.length) return left;
    left = stays;
  }
}

export const chromeCost = (lines: readonly CartLine[]) =>
  lines.reduce((sum, line) => sum + lineCost(line), 0);
/** What carrying it does to somebody who came in with this much Humanity. */
export const chromeToll = (humanity: number, lines: readonly CartLine[]) =>
  applyCyberwareHumanityLoss(
    humanity,
    humanityLossRolls({ packageChoices: {}, lines: [...lines] }),
  );

/** So much of them has gone that the people who love them say something. */
export const isCold = (toll: { humanityBefore: number; humanityLost: number }): boolean =>
  toll.humanityLost > toll.humanityBefore * data.cold;

const sorted = (lines: readonly CartLine[]) =>
  lines
    .map((l) => l.itemId)
    .sort()
    .join();
/** Which of the three somebody has had done, or null for a list of their own. */
export const jobDone = (roleId: string | null, lines: readonly CartLine[]): JobId | null =>
  chromeJobs(roleId).find((job) => sorted(fitAll(job.items)) === sorted(lines))?.id ?? null;
