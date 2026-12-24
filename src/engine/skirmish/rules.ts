/** The numbers the new fight runs on, off `skirmish.json` (`houseRule: true`). */
import data from "@/data/rules/skirmish.json";

/** Metres up to, and what that far is worth in tenths. Past the last it cannot be shot. */
export type Band = readonly [metres: number, tenths: number];
export type Gun = {
  name: string;
  /** What it is drawn as and sounds like. */
  kind: "pistol" | "heavyPistol" | "smg" | "shotgun" | "rifle";
  damage: readonly [number, number];
  rounds: number;
  magazine: number;
  /** Within this many metres a hit puts somebody back a square and off their stride. */
  knocks?: number;
  bands: readonly Band[];
};
export type Blade = {
  name: string;
  kind: "sword" | "knife" | "club";
  damage: readonly [number, number];
  tenths: number;
};
export type FoeRole = "rusher" | "gunner" | "flanker" | "handler";
export type FoeSpec = {
  hp: number;
  armor: number;
  skill: number;
  move: number;
  gun?: GunId;
  blade?: BladeId;
  /** The metres it likes to be from whoever it is after. */
  wants?: readonly [number, number];
};
export type SetupId = keyof typeof data.setups;
export type Setup = {
  foes: FoeRole[];
  second: { warned: number; round: number; foes: FoeRole[] } | null;
};
export type GunId = keyof typeof data.guns;
export type BladeId = keyof typeof data.blades;

export const SKIRMISH = data;
export const SKIRMISH_IS_HOUSE_RULE: boolean = data.houseRule;
export const gunOf = (id: GunId) => data.guns[id] as unknown as Gun;
export const bladeOf = (id: BladeId) => data.blades[id] as unknown as Blade;
export const foeSpec = (role: FoeRole) => data.foes[role] as unknown as FoeSpec;
export const setupOf = (id: SetupId) => data.setups[id] as unknown as Setup;
export const SETUPS = Object.keys(data.setups) as SetupId[];
