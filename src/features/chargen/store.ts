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
  type Sex,
} from "@/engine";
import type { Likeness } from "@/engine/likeness";
import type { PortraitMoment } from "./portraitPrompt";

/** One audited roll. Newest first. Persisted with the draft: it is the trust artifact. */
export type LoggedRoll = { id: string; label: string; result: RollResult };

/** Who was standing there when a picture was taken, what was in them, and how far along. */
export type Sitting = { basis: string; moment: PortraitMoment; chrome: string };

/**
 * One character in the making, and the shape the rest of the game has always been handed a
 * finished one in. What the creator asks beyond it rides in the Lifepath (`engine/you.ts`).
 */
export type ChargenState = {
  draftId: string | null;
  /** The page of the creator it was left on. Null on one from before there were pages. */
  page: string | null;
  /** How they were made. Every new character is one kind; saved ones may be any of the three. */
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
  likeness: Likeness | null;
  portrait: string | null;
  /** Storage path of the picture on the file, in the private portraits bucket. */
  portraitPath: string | null;
  /** Who the picture at `portraitPath` is of, and whether anybody has painted it yet. */
  sitting: (Sitting & { painted: boolean }) | null;
  /** How many images this draft has generated. Caps runaway spend. */
  portraitGenerations: number;
  stats: Partial<StatBlock>;
  /** Sheet skill lines. Specialized skills may appear more than once. */
  skills: SkillEntry[];
  lifepath: { general: Record<string, unknown>; roleSpecific: Record<string, unknown> };
  /** Purchases, worn armor and cyberware installs. Engine-owned shape. */
  loadout: Loadout;
  /** Housing location pick. Housing, rent and Lifestyle themselves are fixed by the rules. */
  lifestyle: LifestyleChoice;
  /** Every die this app rolled for this character, in reverse order. */
  rollLog: LoggedRoll[];
  /**
   * The campaign's people, decided here: the seed the standing six are drawn
   * from and whoever the player picked, starting with the fixer who is
   * interviewing them. Saved into the Lifepath so the campaign seeds the same
   * people. Null until the Meet deals the room.
   */
  castPlan: CastPlan | null;
};

export type ChargenActions = {
  patch: (partial: Partial<ChargenState>) => void;
  /** Changing Role wipes skills, gear, cyberware and Role-specific Lifepath. */
  selectRole: (roleId: string) => void;
  /** Somebody already begun, instead of whoever is here now. */
  hydrate: (state: Partial<ChargenState>) => void;
  reset: () => void;
};

/** Nobody yet. */
export const BLANK: ChargenState = {
  draftId: null,
  page: null,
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
  sitting: null,
  portraitGenerations: 0,
  stats: {},
  skills: [],
  lifepath: { general: {}, roleSpecific: {} },
  loadout: EMPTY_LOADOUT,
  lifestyle: EMPTY_LIFESTYLE,
  rollLog: [],
  castPlan: null,
};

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

export const useChargenStore = create<ChargenState & ChargenActions>((set) => ({
  ...BLANK,
  patch: (partial) => set(partial),
  selectRole: (roleId) =>
    set((s) => ({
      ...(s.roleId !== roleId && {
        skills: [],
        loadout: EMPTY_LOADOUT,
        lifepath: { general: s.lifepath.general, roleSpecific: {} },
      }),
      roleId,
      roleAbility: roleAbilityForRole(roleId),
    })),
  hydrate: (state) => set({ ...BLANK, ...state }),
  reset: () => set({ ...BLANK }),
}));

/** Keep a die that was thrown. A player can always check that what they rolled is what they kept. */
export function appendRoll(label: string, result: RollResult): void {
  useChargenStore.setState((s) => ({
    rollLog: [{ id: `${result.timestamp}-${s.rollLog.length}`, label, result }, ...s.rollLog],
  }));
}

/** The exact object persisted to chargen_drafts. */
export function draftPayload(state: ChargenState) {
  const { draftId: _draftId, ...rest } = state;
  return rest;
}
