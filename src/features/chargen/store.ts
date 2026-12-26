import { create } from "zustand";
import rolesData from "@/data/rules/roles.json";
import {
  EMPTY_LIFESTYLE,
  EMPTY_LOADOUT,
  type CastPlan,
  type CreationMethod,
  type LifestyleChoice,
  type Loadout,
  type RollResult,
  type SkillEntry,
  type StatBlock,
  type StatKey,
  sexFromPronouns,
  type Sex,
} from "@/engine";
import {
  clearedByMethodChange,
  clearedByRoleChange,
  normalizeStep,
  resolveStepForMethod,
  stepIdsFor,
  type ChargenStep,
} from "./steps";

export type { ChargenStep };
export { CHARGEN_STEPS, STEP_IDS } from "./steps";

/** One audited roll. Newest first. Persisted with the draft: it is the trust artifact. */
export type LoggedRoll = { id: string; label: string; result: RollResult };

export type ChargenState = {
  draftId: string | null;
  step: ChargenStep;
  method: CreationMethod | null;
  roleId: string | null;
  /** Set by selectRole from roles.json. Rank is the rules starting rank. */
  roleAbility: { id: string; name: string; rank: number } | null;
  name: string;
  handle: string;
  /** Derived from `sex` (he/him, she/her); kept because the file and the prompts read it. */
  pronouns: string;
  /** Who the character is on sight. Asked with who you are; read by the narrator. */
  sex: Sex | null;
  age: number | null;
  selfDescription: string;
  likeness?: import("@/engine/likeness").Likeness | null;
  portrait: string | null;
  /** Storage path of the chosen AI portrait, in the private portraits bucket. */
  portraitPath: string | null;
  /** Storage paths of the takes generated so far, newest last. */
  portraitTakes: string[];
  /** How many images this draft has generated. Caps runaway spend. */
  portraitGenerations: number;
  /**
   * How far the file's picture has developed (0 none, 3 file photo). A draft
   * that already has a picture and no stage is a saved face: it stays.
   */
  portraitStage: number;
  /**
   * Who the picture was drawn as (`portraitBasis`): Role, sex, age and how they
   * look. If the answers move away from it the picture is of somebody else and
   * is developed again. Null on a picture nothing may redraw.
   */
  portraitBasis: string | null;
  /** A paid attempt started for this stage and appearance. Retake explicitly replaces it. */
  portraitAttempt: { id: string; stage: number; basis: string; message: string } | null;
  stats: Partial<StatBlock>;
  /**
   * Which template row each STAT came from. `row` is the single Streetrat row;
   * `rows` is the per-STAT row for Edgerunner. Empty for Complete Package.
   */
  statRolls: { row: number | null; rows: Partial<Record<StatKey, number>> };
  /** Rerolls spent on rolled STATs (house rule: `statRollCost`). Kept across a method change. */
  statRerollsUsed: number;
  /** Sheet skill lines. Specialized skills may appear more than once. */
  skills: SkillEntry[];
  lifepath: { general: Record<string, unknown>; roleSpecific: Record<string, unknown> };
  /** Purchases, worn armor and cyberware installs. Engine-owned shape. */
  loadout: Loadout;
  /** Housing location pick. Housing, rent and Lifestyle themselves are fixed by the rules. */
  lifestyle: LifestyleChoice;
  /** Steps the player has opened at least once. Drives "in progress" vs "locked". */
  visited: ChargenStep[];
  /** Every die this app rolled for this character, in reverse order. */
  rollLog: LoggedRoll[];
  /** AI-woven, hand-editable character background prose from the Lifepath. */
  background: string;
  /**
   * The campaign's people, decided here: the seed the standing six are drawn
   * from and whoever the player picked, starting with the fixer who is
   * interviewing them. Saved into the Lifepath so the campaign seeds the same
   * people. Null until the Meet deals the room.
   */
  castPlan: CastPlan | null;
};

export type ChargenActions = {
  setStep: (step: ChargenStep) => void;
  next: () => void;
  back: () => void;
  patch: (partial: Partial<ChargenState>) => void;
  /** Changing method clears STATs, Skills and gear; who the character is survives. */
  selectMethod: (method: CreationMethod) => void;
  /** Changing Role wipes skills, gear, cyberware and Role-specific Lifepath. */
  selectRole: (roleId: string) => void;
  hydrate: (state: Partial<ChargenState>) => void;
  reset: () => void;
};

/**
 * How many times the wizard has been reset to a blank character. Work that
 * finishes after it started (a portrait still developing when the character
 * was filed) compares this before writing, so it never lands on the next one.
 * Not part of the draft: it means nothing outside this page load.
 */
let resets = 0;
export function chargenResets(): number {
  return resets;
}

const initialState: ChargenState = {
  draftId: null,
  step: "fixer",
  method: null,
  roleId: null,
  roleAbility: null,
  name: "",
  handle: "",
  pronouns: "",
  sex: null,
  age: null,
  selfDescription: "",
  likeness: null,
  portrait: null,
  portraitPath: null,
  portraitTakes: [],
  portraitGenerations: 0,
  portraitStage: 0,
  portraitBasis: null,
  portraitAttempt: null,
  stats: {},
  statRolls: { row: null, rows: {} },
  statRerollsUsed: 0,
  skills: [],
  lifepath: { general: {}, roleSpecific: {} },
  loadout: EMPTY_LOADOUT,
  lifestyle: EMPTY_LIFESTYLE,
  visited: ["fixer"],
  rollLog: [],
  background: "",
  castPlan: null,
};

function withVisit(state: ChargenState, step: ChargenStep): ChargenStep[] {
  return state.visited.includes(step) ? state.visited : [...state.visited, step];
}

type RoleRecord = {
  id: string;
  name: string;
  roleAbility: { id: string; name: string; startingRank: number };
};

const ROLE_RECORDS = rolesData.roles as unknown as Record<string, RoleRecord>;

/** The Role Ability entry written on Role confirm, read straight from roles.json. */
export function roleAbilityForRole(roleId: string): ChargenState["roleAbility"] {
  const role = ROLE_RECORDS[roleId];
  if (!role) throw new Error(`Unknown role "${roleId}" (src/data/rules/roles.json)`);
  const rank = role.roleAbility.startingRank;
  if (typeof rank !== "number") {
    throw new Error(`Role "${roleId}" has no roleAbility.startingRank (src/data/rules/roles.json)`);
  }
  return { id: role.roleAbility.id, name: role.roleAbility.name, rank };
}

export const useChargenStore = create<ChargenState & ChargenActions>((set, get) => ({
  ...initialState,
  setStep: (step) => set((s) => ({ step, visited: withVisit(s, step) })),
  next: () => {
    const ids = stepIdsFor(get().method);
    const i = ids.indexOf(get().step);
    get().setStep(ids[Math.min(i + 1, ids.length - 1)]!);
  },
  back: () => {
    const ids = stepIdsFor(get().method);
    const i = ids.indexOf(get().step);
    get().setStep(ids[Math.max(i - 1, 0)]!);
  },
  patch: (partial) => set(partial),
  selectMethod: (method) =>
    set((s) =>
      s.method === method
        ? { method }
        : {
            ...clearedByMethodChange(),
            method,
            step: resolveStepForMethod(s.step, method),
          },
    ),
  selectRole: (roleId) =>
    set((s) =>
      s.roleId === roleId
        ? { roleId, roleAbility: roleAbilityForRole(roleId) }
        : { ...clearedByRoleChange(s), roleId, roleAbility: roleAbilityForRole(roleId) },
    ),
  hydrate: (state) =>
    set((s) => {
      const next = {
        ...s,
        ...state,
        likeness: state.likeness ?? null,
        portraitAttempt: state.portraitAttempt ?? null,
      };
      // A draft saved before the portrait developed in stages carries no
      // stage; if it already has a portrait, that one is final and nothing
      // may develop over it.
      if (state.portraitStage === undefined && next.portraitPath) next.portraitStage = 3;
      const step = resolveStepForMethod(normalizeStep(next.step), next.method);
      // A draft saved before the file asked for sex carries only pronouns.
      if (!next.sex) next.sex = sexFromPronouns(next.pronouns);
      if (next.age === undefined) next.age = null;
      return {
        ...next,
        step,
        visited: (next.visited ?? []).map(normalizeStep).filter((v, i, a) => a.indexOf(v) === i),
      };
    }),
  reset: () => {
    resets += 1;
    set({ ...initialState });
  },
}));

/** The exact object persisted to chargen_drafts. */
export function draftPayload(state: ChargenState) {
  const { draftId: _draftId, ...rest } = state;
  return rest;
}
