/** What chrome does to the body it is in: how strong it is, what it stops, what it feels.
 * The numbers are the printed ones, in `body-chrome.json`. Pure: catalog ids in, one for
 * each piece fitted. */
import data from "@/data/rules/body-chrome.json";
import { getCyberware } from "./catalog";
import { woundStateFor, type WoundStateCode } from "./campaign";
import { woundActionPenalty } from "./combat";
import { hitPointsMax, seriouslyWoundedThreshold } from "./derived";

const GRAFTS = data.grafts as Record<string, { adds: number; most: number } | undefined>;
const NEEDS = data.needs as Record<string, number | undefined>;
const FRAMES = data.frames as Record<string, number | undefined>;
const PLATING = data.plating as Record<string, number | undefined>;

/** BODY, with whatever is in it. */
export function bodyWith(body: number, fitted: readonly string[]): number {
  const grafted = fitted.reduce((now, id) => {
    const graft = GRAFTS[id];
    return graft ? Math.max(now, Math.min(graft.most, now + graft.adds)) : now;
  }, body);
  return Math.max(grafted, ...fitted.map((id) => FRAMES[id] ?? 0));
}
export function graftRequirement(itemId: string, fitted: readonly string[]) {
  const needs = NEEDS[itemId];
  if (!needs) return null;
  return {
    itemId: Object.keys(GRAFTS)[0]!,
    needs,
    short: Math.max(0, needs - fitted.filter((id) => GRAFTS[id]).length),
  };
}

/** What has to be in them before this can be, in words, when it is not. */
export function missingGrafts(itemId: string, fitted: readonly string[]): string | null {
  const required = graftRequirement(itemId, fitted);
  if (!required?.short) return null;
  const { needs } = required;
  const graft = getCyberware(required.itemId).name;
  return `${getCyberware(itemId).name} needs ${graft}${needs > 1 ? ` ${needs} times over` : ""} first.`;
}
/** The SP under the skin. Two lots of it are worth the better one. */
export const platingSp = (fitted: readonly string[]) =>
  Math.max(0, ...fitted.map((id) => PLATING[id] ?? 0));
/** Whether they have had the pain turned off. */
export const isNumb = (fitted: readonly string[]) => fitted.some((id) => data.numbs.includes(id));

/** What being hurt costs somebody, which for some people is less. */
export const woundPenalty = (state: WoundStateCode, numb: boolean) =>
  numb && state === "serious" ? 0 : woundActionPenalty(state);

type Vitals = { hp_current: number; hp_max: number; seriously_wounded_threshold: number };
/** Hit Points as they are with that in them. The saved row holds what they had without it. */
export function vitalsWith<T extends Vitals>(
  vitals: T,
  stats: { body: number | null; will: number | null } | null,
  fitted: readonly string[],
): T & { wound_state: WoundStateCode } {
  const { body, will } = stats ?? {};
  const now = typeof body === "number" ? bodyWith(body, fitted) : null;
  const more = now !== null && now !== body && typeof will === "number";
  const hp_max = more ? Math.max(vitals.hp_max, hitPointsMax(now, will)) : vitals.hp_max;
  const seriously_wounded_threshold = more
    ? seriouslyWoundedThreshold(hp_max)
    : vitals.seriously_wounded_threshold;
  return {
    ...vitals,
    hp_max,
    seriously_wounded_threshold,
    wound_state: woundStateFor(vitals.hp_current, hp_max, seriously_wounded_threshold),
  };
}
