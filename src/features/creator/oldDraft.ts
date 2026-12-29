/**
 * Somebody who was begun before, put back in the chair.
 *
 * A draft from the old creator holds none of the answers this one asks for, but it does hold
 * a Role, numbers that were rolled and money that was spent, and nobody is made to do those
 * again: they are turned into the answers that would have given them. Whatever is left opens
 * on the first scene there is nothing for. A saved character is taken apart the same way when
 * somebody wants to make them over. Pure.
 */
import {
  asTheyStood,
  beforeStreet,
  CAST_PLAN_KEY,
  FIRST_HOME_KEY,
  getStatTemplateRow,
  IDENTITY_KEY,
  KIT_SLOTS,
  matchingPreset,
  outfitPieces,
  packKit,
  presetsFor,
  readCastPlan,
  readTenDice,
  sexFromPronouns,
  STAT_ORDER,
  validateCompletePackageStats,
  validateSkillEntries,
  YOU_KEY,
  type CartLine,
  type CreationMethod,
  type KitPicks,
  type StatBlock,
  type StatKey,
} from "@/engine";
import { BLANK, roleAbilityForRole, type ChargenState } from "@/features/chargen/store";
import { lookBasis, lookLike, numbered, outfitNow, saying, wayOf, youOf } from "./answers";
import { originNow, saidOf } from "./past";
import { chromeIn } from "./street";

type Rolled = { row?: number | null; rows?: Partial<Record<StatKey, number>> };
const DIE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Their numbers, as points or as the faces that gave them. Asked again if they are neither. */
function numbersFrom(state: ChargenState, method: CreationMethod | null, rolled: Rolled) {
  const { roleId, stats } = state;
  if (!roleId) return { stats: {} };
  if (method === "complete_package")
    return validateCompletePackageStats(stats).valid
      ? numbered(state, { by: "points", points: stats as StatBlock })
      : { stats: {} };
  const face = (stat: StatKey) =>
    rolled.row ??
    rolled.rows?.[stat] ??
    DIE.find((row) => getStatTemplateRow(roleId, row)[stat] === stats[stat]);
  const dice = readTenDice(Object.fromEntries(STAT_ORDER.map((stat) => [stat, [face(stat)]])));
  return dice ? numbered(state, { by: "dice", dice }) : { stats: {} };
}

/** Whatever their dice gave them, they keep, even under the rule before this one. */
function withTheirDice(state: ChargenState) {
  const { roleId, stats } = state;
  const { numbers } = youOf(state);
  if (!roleId || !numbers) return {};
  const { dice } = numbers;
  return numbered(
    state,
    numbers.by === "dice" && dice ? { dice: asTheyStood(roleId, dice, stats) } : undefined,
  );
}

/** One thing less of these, or null when it is not among them. */
function without(lines: readonly CartLine[], one: CartLine): CartLine[] | null {
  const at = lines.findIndex(
    (l) =>
      l.kind === one.kind &&
      l.itemId === one.itemId &&
      l.qty >= one.qty &&
      (l.variant ?? null) === (one.variant ?? null) &&
      (l.location ?? null) === (one.location ?? null),
  );
  if (at < 0) return null;
  const line = lines[at]!;
  const rest = line.qty > one.qty ? [{ ...line, qty: line.qty - one.qty }] : [];
  return [...lines.slice(0, at), ...rest, ...lines.slice(at + 1)];
}

/**
 * What they own, sorted back into what the chair put in, what was packed for them and what
 * they took off the shelves. `picks` is what was packed when that is known. Otherwise it is
 * whatever they have that this kit would have given them.
 */
function sorted(state: ChargenState, picks: KitPicks | null) {
  const { lines } = state.loadout;
  const old = lines.filter((l) => l.kind === "cyberware");
  const id = (lineId: string | null | undefined) => {
    const at = old.findIndex((l) => l.lineId === lineId);
    return at < 0 ? null : `chrome-${at}`;
  };
  const chrome = old.map((l) => ({
    ...l,
    lineId: id(l.lineId)!,
    budget: "gear" as const,
    foundationLineId: id(l.foundationLineId),
  }));
  let left = lines.filter((l) => l.kind !== "cyberware");
  const kit: KitPicks = {};
  // What is in their hands decides what else there is to pick from, so it goes first.
  for (const slot of KIT_SLOTS) {
    const who = {
      roleId: state.roleId!,
      way: youOf(state).way,
      chrome: chrome.map((l) => l.itemId),
    };
    const { options } = packKit({ ...who, picks: kit }, Infinity).find((s) => s.id === slot.id)!;
    kit[slot.id] = "";
    for (const option of options) {
      if (picks && picks[slot.id] !== option.id) continue;
      const rest = option.lines.reduce<CartLine[] | null>((l, one) => l && without(l, one), left);
      if (!rest) continue;
      left = rest;
      kit[slot.id] = option.id;
      break;
    }
  }
  return { chrome, kit, left };
}
const shelved = (lines: readonly CartLine[]): CartLine[] =>
  lines.map((l, i) => ({ ...l, lineId: `shelf-${i}`, budget: "gear" }));

/** Everything they own, as the answers that would have given it to them. */
function belongingsFrom(state: ChargenState, method: CreationMethod | null) {
  if (!state.roleId) return { loadout: BLANK.loadout };
  const { chrome, kit, left } = sorted(state, null);
  // The clothes are one outfit now, and a package is packed again out of the one purse.
  const packaged = method !== "complete_package";
  const own = (packaged ? state.loadout.lines : left).filter(
    (l) => l.kind !== "cyberware" && l.kind !== "fashion",
  );
  return {
    ...saying(state, {
      chair: chrome.length > 0,
      kit: packaged || !state.loadout.lines.length ? null : kit,
    }),
    loadout: { ...BLANK.loadout, lines: [...chrome, ...shelved(own)] },
  };
}

/** The picture they came with: it is of them as they are, and finished. */
const satFor = (state: ChargenState) => ({
  sitting: {
    basis: lookBasis(state),
    moment: "file" as const,
    chrome: chromeIn(state),
    painted: true,
  },
});

/** A draft as this creator can go on with it, whichever one it was begun in. */
export function reopened(raw: unknown, seed: number): ChargenState {
  const old = (raw && typeof raw === "object" ? raw : {}) as Partial<ChargenState>;
  const kept = Object.fromEntries(
    Object.entries(BLANK).map(([key, blank]) => [key, old[key as keyof ChargenState] ?? blank]),
  ) as ChargenState;
  const roleId = presetsFor(kept.roleId).length ? kept.roleId : null;
  let state: ChargenState = {
    ...kept,
    method: "complete_package",
    roleId,
    roleAbility: roleId ? roleAbilityForRole(roleId) : null,
    sex: kept.sex ?? sexFromPronouns(kept.pronouns),
    castPlan: readCastPlan(kept.castPlan) ?? { seed, picks: {} },
  };
  if (YOU_KEY in state.lifepath.general) return { ...state, ...withTheirDice(state) };

  const { method, skills } = kept;
  const way =
    roleId && method && method !== "streetrat"
      ? matchingPreset({ method, roleId, entries: skills })
      : null;
  state = { ...state, ...saying(state, { way: way?.id ?? null }) };
  state = {
    ...state,
    ...numbersFrom(state, method, (old as { statRolls?: Rolled }).statRolls ?? {}),
  };
  state = { ...state, ...belongingsFrom(state, method) };
  if (!state.portraitPath) return state;
  // Whoever is in it is who they are, down to a face nobody has worked on yet.
  state = { ...state, ...lookLike(state) };
  return { ...state, ...satFor(state) };
}

/** What the file keeps beside the Lifepath, and a draft keeps for itself. */
const FILED = [CAST_PLAN_KEY, IDENTITY_KEY, FIRST_HOME_KEY, "likeness"];

/** Somebody already on file, taken apart into what was decided, to be made over. */
export function takenApart(filed: ChargenState): ChargenState {
  const general = Object.fromEntries(
    Object.entries(filed.lifepath.general).filter(([key]) => !FILED.includes(key)),
  );
  let state: ChargenState = { ...filed, lifepath: { ...filed.lifepath, general } };
  if (!(YOU_KEY in general) || !state.roleId) return state;

  const { chrome, kit, left } = sorted(state, youOf(state).kit);
  const own = outfitPieces(outfitNow(state)).reduce<CartLine[]>((lines, itemId) => {
    const at = lines.findIndex((l) => l.kind === "fashion" && l.itemId === itemId);
    return lines.filter((_, i) => i !== at);
  }, left);
  const skills = beforeStreet(state.skills, originNow(state));
  state = {
    ...state,
    ...saying(state, { kit }),
    skills,
    loadout: { ...BLANK.loadout, lines: [...chrome, ...shelved(own)] },
    // Nobody had to give a real name, and one that was only the handle was never given.
    name: state.name === state.handle ? "" : state.name,
    page: "file",
  };
  state = { ...state, ...withTheirDice(state) };
  // Whatever they have learned since is theirs, and not where somebody new begins.
  if (!validateSkillEntries({ method: "complete_package", entries: skills }).valid && wayOf(state))
    state = { ...state, ...saidOf(state, youOf(state).sayings) };
  return state.portraitPath ? { ...state, ...satFor(state) } : state;
}
