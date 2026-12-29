/**
 * The last act: what goes in them, what goes on them, where they sleep, and the file it all
 * goes in. A draft in, the change to it out, like `answers.ts` and `past.ts`.
 *
 * Only what was decided is kept (the pieces in the chair, whatever came off the shelves, the
 * kit once somebody has moved it, the door). What is in the bag is worked out from that every
 * time, by the engine, so it can never disagree with the answers before it.
 */
import {
  CHAIR_LEAVES,
  chromeCost,
  chromeJobs,
  chromeToll,
  deriveStats,
  doorOf,
  doorsOffered,
  EMPTY_LOADOUT,
  firstDoor,
  firstLoadout,
  fitAll,
  fitChrome,
  isCold,
  jobDone,
  kitFloor,
  KIT_SLOTS,
  leftIn,
  onTheShelf,
  packKit,
  readLifestyle,
  shelved,
  takeChrome,
  type CartLine,
  type ChromeJob,
  type Door,
  type KitOption,
  type KitPicks,
  type KitSlot,
  type PackedSlot,
  type Purse,
  type StatBlock,
} from "@/engine";
import { readGeneralLifepath } from "@/features/chargen/lifepathState";
import { taskOdds } from "@/features/chargen/skillTasks";
import type { ChargenState } from "@/features/chargen/store";
import { outfitNow, saying, youOf } from "./answers";
import { skillsNow } from "./past";

type Patch = Partial<ChargenState>;

const isChrome = (line: CartLine) => line.kind === "cyberware";
export const chromeNow = (state: ChargenState) => state.loadout.lines.filter(isChrome);
/** What is in them, for telling one picture's chrome from another's. */
export const chromeIn = (state: ChargenState): string =>
  chromeNow(state)
    .map((l) => l.itemId)
    .sort()
    .join();
/** What they took off the shelves themselves. */
export const shelfNow = (state: ChargenState) => state.loadout.lines.filter((l) => !isChrome(l));

/** Everything on them and in them, slot by slot, and where the money went. */
export const belongings = (state: ChargenState, lines = state.loadout.lines) =>
  firstLoadout({
    roleId: state.roleId!,
    way: youOf(state).way,
    picks: youOf(state).kit,
    lines,
    outfit: outfitNow(state),
  });
const packing = (state: ChargenState, chrome: readonly CartLine[]) => ({
  roleId: state.roleId!,
  way: youOf(state).way,
  chrome: chrome.map((l) => l.itemId),
});

// ── The chair ────────────────────────────────────────────────────────────

/** What they would have left of themselves, and what they would have left to spend. */
export function weigh(state: ChargenState, chrome: readonly CartLine[] = chromeNow(state)) {
  const { humanityMax } = deriveStats(state.stats as StatBlock);
  const { all, clothes, shelf } = belongings(state).purse;
  const toll = chromeToll(humanityMax, chrome);
  const cost = chromeCost(chrome);
  const kept = all - clothes - kitFloor(packing(state, chrome)) - cost;
  return {
    toll,
    cold: isCold(toll),
    cost,
    /** What is still theirs to put in themselves, with a gun, armor and their tools kept back. */
    spare: kept - shelf,
    /** Whether the chair can be paid for. What came off the shelves goes back there, not here. */
    paid: kept >= 0,
  };
}
export type Weighed = ReturnType<typeof weigh>;
/** Whether they can get up like that. */
export const canWalk = ({ toll, paid }: Weighed): boolean => !toll.cyberpsychosisRisk && paid;

const sitting = (state: ChargenState, chrome: readonly CartLine[]): Patch => ({
  ...saying(state, { chair: true }),
  loadout: { ...EMPTY_LOADOUT, lines: [...chrome, ...shelfNow(state)] },
});

export type Offer = ChromeJob &
  Weighed & { lines: CartLine[]; done: boolean; locked: "money" | "soul" | null };
/** The three jobs, as they would go on this one. */
export function jobsNow(state: ChargenState): Offer[] {
  const { chair } = youOf(state);
  const done = chair ? jobDone(state.roleId, chromeNow(state)) : null;
  return chromeJobs(state.roleId).map((job) => {
    const lines = fitAll(job.items);
    const weighed = weigh(state, lines);
    const { toll, spare } = weighed;
    const locked = toll.humanitySheet < CHAIR_LEAVES ? "soul" : spare < 0 ? "money" : null;
    return { ...job, ...weighed, lines, done: job.id === done, locked };
  });
}
export const haveDone = (state: ChargenState, job: Offer): Patch => sitting(state, job.lines);
/** Get up with nothing in them. */
export const haveNone = (state: ChargenState): Patch => sitting(state, []);

/** Put one piece in, or why not. */
export function putIn(state: ChargenState, itemId: string): { patch: Patch } | { why: string } {
  const fitted = fitChrome(chromeNow(state), itemId);
  if (!fitted.ok) return { why: fitted.reason };
  const { toll, spare } = weigh(state, fitted.lines);
  if (toll.cyberpsychosisRisk) return { why: "There isn't enough of you left for it." };
  if (spare < 0) return { why: `You're ${-spare}eb short.` };
  return { patch: sitting(state, fitted.lines) };
}
export const takeOut = (state: ChargenState, itemId: string): Patch =>
  sitting(state, takeChrome(chromeNow(state), itemId));

const TENTH = 10;
/** How often they catch somebody lying to them, out of ten: before the chair, and after. */
export function liarsCaught(
  state: ChargenState,
  chrome: readonly CartLine[] = chromeNow(state),
): { before: number; after: number } {
  const skillId = "human_perception";
  const level = Math.max(
    0,
    ...skillsNow(state)
      .filter((e) => e.skillId === skillId)
      .map((e) => e.level),
  );
  const caught = (emp: number, carried: string[]) => {
    const odds = taskOdds(
      { skillId, specialization: null, level },
      { ...state.stats, emp },
      carried,
    )!;
    return Math.round(odds.percent / TENTH);
  };
  return {
    before: caught(state.stats.emp!, []),
    after: caught(
      weigh(state, chrome).toll.emp,
      chrome.map((l) => l.itemId),
    ),
  };
}

// ── What they carry ──────────────────────────────────────────────────────

/** Whether the shelves have been paid for, after everything else. */
export const paidFor = (state: ChargenState): boolean => leftIn(belongings(state).purse) >= 0;
/** What they would have if nothing were in their kit. */
const forKit = (purse: Purse) => leftIn({ ...purse, kit: 0 });

/** What is in every slot, as a list of what they picked. */
export const inKit = (slots: readonly PackedSlot[]): KitPicks =>
  Object.fromEntries(slots.map((s) => [s.id, s.in?.id ?? ""]));
/** Their kit with one thing in it changed. */
function moved(state: ChargenState, slot: KitSlot, id: string): KitPicks | null {
  const { slots, purse } = belongings(state);
  const picks: KitPicks = { ...inKit(slots), [slot]: id };
  const who = { ...packing(state, chromeNow(state)), picks };
  const then = packKit(who, forKit(purse));
  return then.every((s) => (s.in?.id ?? "") === picks[s.id]) ? picks : null;
}
/** Put one thing in a slot, or nothing. Null when there is not the money for it. */
export function pack(state: ChargenState, slot: KitSlot, id: string): Patch | null {
  const kit = moved(state, slot, id);
  return kit && saying(state, { kit });
}
/** What could go in a slot, and what each is short of. */
export function swapsFor(
  state: ChargenState,
  slot: KitSlot,
): (KitOption & { on: boolean; short: number })[] {
  const { slots, purse } = belongings(state);
  const at = slots.find((s) => s.id === slot)!;
  const have = leftIn(purse) + (at.in?.cost ?? 0);
  return at.options.map((o) => ({
    ...o,
    on: o.id === at.in?.id,
    short: o.id === at.in?.id || moved(state, slot, o.id) ? 0 : Math.max(1, o.cost - have),
  }));
}
/** Pack it all for me again. */
export const repack = (state: ChargenState): Patch => saying(state, { kit: null });
export const handPacked = (state: ChargenState): boolean => youOf(state).kit !== null;
export const slotName = (slot: KitSlot): string => KIT_SLOTS.find((s) => s.id === slot)!.name;

// ── Where they sleep ─────────────────────────────────────────────────────

export const doorsNow = (state: ChargenState): Door[] =>
  doorsOffered({
    roleId: state.roleId,
    seed: state.castPlan?.seed ?? 0,
    grewUp:
      readGeneralLifepath(state.lifepath.general).entries["childhood_environment"]?.value ?? null,
  });
/** The door they picked, or the one with the light on. */
export const homeNow = (state: ChargenState): Door =>
  doorOf(state.roleId, readLifestyle(state.lifestyle)) ?? firstDoor(doorsNow(state));
export const moveIn = (door: Door): Patch => ({ lifestyle: door.choice });

export const shelfThingNow = (state: ChargenState) =>
  onTheShelf(readGeneralLifepath(state.lifepath.general).entries);
export const putDown = (state: ChargenState, value: string): Patch =>
  saying(state, {}, shelved(value));

// ── The file ─────────────────────────────────────────────────────────────

/** The whole of them, the way the rest of the game has always been handed a character. */
export function asSaved(state: ChargenState): ChargenState {
  const { loadout, slots } = belongings(state);
  return {
    ...state,
    // What was packed for them is written down, so it can be told from the rest again.
    ...saying(state, { kit: inKit(slots) }),
    method: "complete_package",
    // Nobody has to have a real name. The file wants one, so it gets the one they answer to.
    name: state.name.trim() || state.handle.trim(),
    handle: state.handle.trim(),
    skills: skillsNow(state),
    loadout,
    lifestyle: homeNow(state).choice,
  };
}
