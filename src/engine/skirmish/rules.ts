/** The numbers the new fight runs on, off `skirmish.json` (`houseRule: true`). */
import data from "@/data/rules/skirmish.json";

/** Metres up to, and what that far is worth in tenths. Past the last it cannot be shot. */
export type Band = readonly [metres: number, tenths: number];
/** Where a shot is aimed, or how it is fired. */
export type Way = "body" | "head" | "arm" | "leg" | "burst" | "pin" | "tank";
export type GunKind =
  | "pistol"
  | "heavyPistol"
  | "smg"
  | "shotgun"
  | "rifle"
  | "sniper"
  | "gatling"
  | "flame"
  | "rail"
  | "bow"
  | "zap"
  | "scream"
  | "spit";
/** What can be put in one. */
export type RoundId = keyof typeof data.rounds.kinds;
export type Round = {
  name: string;
  /** What it is for, in a few words. */
  what: string;
  times?: number;
  /** How many times over somebody's armor counts. */
  armor?: number;
  pierces?: boolean;
  burns?: boolean;
  spares?: boolean;
  plain?: boolean;
  finds?: number;
  /** What it goes on doing to them, for so many turns, and whether that is the end of them. */
  dose?: readonly [number, number];
  turns?: number;
  kills?: boolean;
  /** The share of their Hit Points under which it puts them to sleep. */
  sleeps?: number;
};
export type Gun = {
  name: string;
  /** What it is drawn as and sounds like. */
  kind: GunKind;
  damage: readonly [number, number];
  rounds: number;
  /** How many go out of it at once with the trigger held down. */
  burst?: number;
  magazine: number;
  /** Within this many metres a hit puts somebody back a square and off their stride. */
  knocks?: number;
  /** What is hidden behind comes apart by this round of it, and the rest go through. */
  chews?: number;
  /** Worse for somebody who has moved this turn. */
  steady?: boolean;
  /** It puts people on the floor and leaves them breathing. */
  spares?: boolean;
  /** Metres of fire, over everybody in the way of it, and it never misses. */
  stream?: number;
  /** Nothing but a wall stops it, and whoever is behind them has it too, for this share. */
  rails?: boolean;
  through?: number;
  /** There is no such thing as a second shot with it. */
  fast?: boolean;
  /** Loading it is the whole turn. */
  slow?: boolean;
  /** This as well as what little damage it does, and armor is no help against it. */
  does?: "fry" | "scream" | "acid";
  /** What it does to a machine, or to somebody who is mostly chrome. */
  chrome?: readonly [number, number];
  /** What the player can do with it, the ordinary one first. */
  ways?: readonly Way[];
  takes?: readonly RoundId[];
  bands: readonly Band[];
};
export type Blade = {
  name: string;
  kind: "sword" | "knife" | "club" | "claws" | "fists";
  damage: readonly [number, number];
  tenths: number;
  /** Squares it puts whoever it lands on back. */
  shoves?: number;
  /** It puts people on the floor and leaves them breathing. */
  spares?: boolean;
  bothHands?: boolean;
  /** Squares off it lands from, without going any nearer. */
  reach?: number;
  /** What is put on it stays on it. */
  soaks?: boolean;
};
export type GrenadeId = keyof typeof data.grenades.kinds;
export type CloudKind = "smoke" | "gas";
export type Grenade = {
  name: string;
  /** What it is for, in a few words. */
  what: string;
  radius: number;
  damage?: readonly [number, number];
  breaks?: boolean;
  burns?: boolean;
  straight?: boolean;
  kills?: boolean;
  blinds?: boolean;
  deafens?: boolean;
  cloud?: CloudKind;
  rounds?: number;
  chrome?: readonly [number, number];
  sleeps?: number;
  /** Fired, and not thrown: straight, so far, for so much of a turn. */
  flat?: boolean;
  range?: number;
  actions?: number;
};
export type FoeRole = keyof typeof data.foes;
export type FriendRole = keyof typeof data.friends;
export type FoeSpec = {
  hp: number;
  armor: number;
  skill: number;
  move: number;
  gun?: GunId;
  blade?: BladeId;
  /** The metres it likes to be from whoever it is after. */
  wants?: readonly [number, number];
  /** Nothing in it to inject, to pay, or to aim at by the head. It flies, too. */
  machine?: boolean;
  /** Fights the way one of the others does. */
  like?: FoeRole;
  /** The share of their Hit Points they run under. Somebody without one never does. */
  nerve?: number;
  /** What one of them has on their belt, or what the first of them has and then the next. */
  throws?: GrenadeId | GrenadeId[];
  /** What they are carrying on their back goes up if it is hit, and they do not mind fire. */
  tank?: boolean;
};
/** One of the people there are to fight, or to fight beside. */
export type PersonId = Exclude<keyof typeof data.people, "note">;
export type FloorId = "club" | "tower" | "yard";
/** What a netrunner does to somebody's chrome. */
export type Breach = "eject" | "burn" | "lock";
export type CharacterId = keyof typeof data.characters;
export type ChromeId = "sandevistan" | "wolvers" | "boosters" | "cyberarm" | "reflex";
/** Everything there could be under the Items button. */
export type ItemId = Exclude<keyof typeof data.items, "note">;
/** What is always working, and has no button. */
export type TraitId =
  | "scope"
  | "far"
  | "sharp"
  | "hears"
  | "radar"
  | "dark"
  | "flash"
  | "ears"
  | "lungs"
  | "shielded"
  | "heals"
  | "medic"
  | "skates"
  | "arms"
  | "voice";
export type Character = {
  hp: number;
  armor: number;
  skill: number;
  move: number;
  guns: GunId[];
  chrome: ChromeId;
};
export type SetupId = keyof typeof data.setups;
export type Setup = {
  floor: FloorId;
  foes: PersonId[];
  waves: { warned: number; round: number; foes: PersonId[] }[];
  /** What it is about, when it is about more than who is left. */
  goal?: {
    kind: "hold" | "work" | "catch" | "out" | "boss";
    rounds?: number;
    need?: number;
    breaks?: boolean;
    who?: PersonId;
  };
  /** Whoever came with them, and whoever they are looking after. */
  mate?: PersonId;
  guard?: PersonId;
};
export type GunId = Exclude<keyof typeof data.guns, "note">;
export type BladeId = keyof typeof data.blades;
export type Injury = "arm" | "leg" | "eye";

export const SKIRMISH = data;
export const SKIRMISH_IS_HOUSE_RULE: boolean = data.houseRule;
export const gunOf = (id: GunId) => data.guns[id] as unknown as Gun;
export const waysOf = (id: GunId): readonly Way[] => gunOf(id).ways ?? ["body"];
export const wayOf = (way: Way) => data.ways[way];
/** The ordinary way to fire one. */
export const plainWay = (id: GunId): Way => (waysOf(id).includes("body") ? "body" : waysOf(id)[0]!);
export const roundOf = (id: RoundId) => data.rounds.kinds[id] as unknown as Round;
export const ROUNDS = Object.keys(data.rounds.kinds) as RoundId[];
/** What goes in one, what it comes with first. */
/** What there is to try in a test fight. */
export const SHELF = data.shelf.guns as GunId[];
export const takesOf = (id: GunId): readonly RoundId[] =>
  gunOf(id).takes ?? (data.rounds.fits as RoundId[]);
/** Fired from one hand: a bad arm does not matter to it. */
export const oneHanded = (id: GunId) =>
  !data.kit.ward.bothHands.includes(gunOf(id).kind) && gunOf(id).kind !== "smg";
export const grenadeOf = (id: GrenadeId) => data.grenades.kinds[id] as unknown as Grenade;
export const GRENADES = Object.keys(data.grenades.kinds) as GrenadeId[];
export const bladeOf = (id: BladeId) => data.blades[id] as unknown as Blade;
export const specOf = (role: FoeRole | FriendRole) =>
  ({ ...data.foes, ...data.friends })[role] as unknown as FoeSpec;
/** How somebody goes about it: their own way, or the way one of the others does. */
export const mannerOf = (role: FoeRole | FriendRole) => specOf(role).like ?? role;
/** What one of the printed opponents fights as. */
export const roleOfThreat = (key: string): FoeRole =>
  ((data.threats as Record<string, string>)[key] as FoeRole | undefined) ?? "tough";
/** What one of them does. */
export const roleOf = (id: PersonId) => data.people[id] as FoeRole | FriendRole;
export const setupOf = (id: SetupId) => data.setups[id] as unknown as Setup;
export const characterOf = (id: CharacterId) => data.characters[id] as unknown as Character;
export const itemOf = (id: ItemId): { name: string; cost: number; uses?: number } => data.items[id];
export const ITEMS = Object.keys(data.items).filter((id) => id !== "note") as ItemId[];
export const chromeOf = (id: ChromeId) => data.chrome[id];
type RoleMoves = Pick<typeof data.roleMoves, CharacterId>;
/** What each step up changes about it, and at which Rank. */
export const ranksOf = (id: CharacterId) =>
  data.roleMoves.ranks[id] as ({ at: number; gives: string } & Record<string, unknown>)[];
const ranked = new Map<string, RoleMoves[CharacterId]>();
/** Their Role's own move, as somebody of that Rank has it. */
export function roleMoveOf<R extends CharacterId>(
  id: R,
  rank: number = SKIRMISH.knows.rank,
): RoleMoves[R] {
  const key = `${id}:${rank}`;
  let move = ranked.get(key);
  if (!move) {
    const all: Record<string, unknown> = { ...data.roleMoves[id] };
    for (const { at, gives: _, ...more } of ranksOf(id))
      if (at <= rank)
        for (const [k, v] of Object.entries(more))
          all[k] =
            v && typeof v === "object" && !Array.isArray(v) ? { ...(all[k] as object), ...v } : v;
    ranked.set(key, (move = all as unknown as RoleMoves[CharacterId]));
  }
  return move as RoleMoves[R];
}
/** The actions a Role move takes: one, unless it says otherwise. */
export const roleCostOf = (id: CharacterId, rank?: number): number => {
  const move = roleMoveOf(id, rank);
  return "cost" in move ? move.cost : 1;
};
export const SETUPS = Object.keys(data.setups) as SetupId[];
export const CHARACTERS = Object.keys(data.characters) as CharacterId[];
