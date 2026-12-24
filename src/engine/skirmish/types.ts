import type { Arena } from "../battlefield";
import type { CoverDamage } from "../cover";
import type { Tile } from "../grid";
import type {
  BladeId,
  CharacterId,
  FoeRole,
  FriendRole,
  GunId,
  Injury,
  SetupId,
  Way,
} from "./rules";

export type Fighter = {
  id: string;
  side: "you" | "them";
  role: "you" | FoeRole | FriendRole;
  tile: Tile;
  hp: number;
  hpMax: number;
  armor: number;
  /** STAT + Skill, as the book adds them up. */
  skill: number;
  /** Squares one action covers. */
  move: number;
  guns: GunId[];
  gun: number;
  loaded: number[];
  blade: BladeId | null;
  down: boolean;
  /** Knocked off their stride: they lose their next turn to it. */
  staggered: boolean;
  hunkered: boolean;
  pinnedBy: string | null;
  /** Shots held for whoever moves first. */
  watching: number;
  /** Too quick to be hit well, until their next turn. */
  dodging: boolean;
  /** Why their next turn goes on their own weapon. */
  trouble: "dropped" | "jammed" | null;
  /** What is wrong with their aim, until they have had a turn. */
  dazed: "blind" | "deaf" | null;
  /** Somebody else has their hands: they go for their own side next. */
  turned: boolean;
  lame: boolean;
  /** Short of an arm. */
  maimed: boolean;
  /** Not down: walked out. */
  gone: boolean;
};

export type Skirmish = {
  arena: Arena;
  setup: SetupId;
  /** Who the player is. */
  who: CharacterId;
  cover: CoverDamage;
  round: number;
  /** What the player has left this turn. */
  actions: number;
  /** Shots the player has already taken this turn. */
  shots: number;
  /** Whether dropping somebody has already given an action back this turn. */
  rushed: boolean;
  /** Moving too fast to be shot at on the way. */
  boosted: boolean;
  /** Whether the player has shifted their feet this turn. */
  moved: boolean;
  /** Uses left of their chrome, and of what only their Role can do. */
  chrome: number;
  special: number;
  /** Turns left of everybody being lit up from above, with nowhere to hide. */
  lit: number;
  /** What is lying hidden, for the one who knows where. */
  stash: Tile | null;
  /** What this fight has done to the player for good. */
  injury: Injury | null;
  grenades: number;
  fighters: Record<string, Fighter>;
  order: string[];
  outcome: "won" | "lost" | null;
  /** Where the second lot come in, if there is one. */
  door: Tile;
  /** The way the player came in. */
  street: Tile;
  tally: Tally;
};

export type Tally = {
  fired: number;
  hits: number;
  dealt: number;
  taken: number;
  /** The biggest single hit the player landed. */
  best: number;
  broken: number;
  /** Shots taken at somebody with nothing between them. */
  exposed: number;
  takedowns: number;
};

export type Grade = "miss" | "graze" | "hit" | "critical";
export type ShieldLevel = "none" | "half" | "full";

/** One round of one attack: the die, what it had to beat, and what it did. */
export type Impact = {
  roll: number;
  need: number;
  grade: Grade;
  damage: number;
  /** What armor took off it. */
  soaked: number;
  hp: number;
  /** The piece that stopped a round meant for whoever is behind it. */
  cover?: { id: string; destroyed: boolean };
};

/** What a move did to somebody besides knocking them down. */
export type Trouble = "dropped" | "jammed" | "blind" | "deaf" | "turned" | "lame" | "maimed";
type Hurt = { id: string; damage: number; hp: number };
type Broken = { id: string; destroyed: boolean };

export type SkirmishEvent =
  | { type: "turn"; side: "you" | "them"; round: number }
  | { type: "move"; id: string; path: Tile[]; fast?: boolean }
  | {
      type: "shot";
      id: string;
      targetId: string;
      gun: GunId;
      odds: Odds;
      impacts: Impact[];
      how: Way;
      reaction?: boolean;
      pins?: boolean;
      /** One of several at once. */
      volley?: boolean;
    }
  | {
      type: "strike";
      id: string;
      targetId: string;
      blade: BladeId;
      tenths: number;
      impact: Impact;
    }
  | { type: "takedown"; id: string; targetId: string }
  | { type: "stagger"; id: string; to: Tile | null }
  | { type: "steady"; id: string }
  | { type: "pinned"; id: string; by: string }
  | { type: "freed"; id: string }
  | { type: "down"; id: string; by: string }
  | {
      type: "blast";
      id: string;
      from: Tile;
      at: Tile;
      hurt: Hurt[];
      cover: Broken[];
      /** Thrown by hand, or out of the thing in the stash. */
      by: "hand" | "launcher";
    }
  | { type: "rush"; id: string }
  | { type: "trouble"; id: string; what: Trouble }
  | { type: "recover"; id: string; what: "dropped" | "jammed" }
  | { type: "injury"; id: string; part: Injury }
  // Chrome.
  | { type: "boost"; id: string }
  | { type: "dodge"; id: string }
  | { type: "lunge"; id: string; targetId: string; path: Tile[] }
  | { type: "leap"; id: string; from: Tile; to: Tile }
  | {
      type: "hurl";
      id: string;
      targetId: string;
      /** The squares they go through, theirs first. */
      path: Tile[];
      into: "wall" | "cover" | "person" | null;
      cover: Broken[];
      damage: number;
      hp: number;
      other: Hurt | null;
    }
  // What only one Role can do.
  | { type: "volley"; id: string; targets: string[] }
  | { type: "hack"; id: string; targetId: string; how: "jam" | "blind" | "turn" }
  | { type: "deploy"; id: string; made: string; at: Tile }
  | { type: "patch"; id: string; healed: number; hp: number }
  | { type: "dose"; id: string; targetId: string; damage: number; hp: number }
  | { type: "noise"; id: string; hit: (Hurt & { to: Tile | null })[] }
  | { type: "live"; id: string }
  | { type: "dark" }
  | { type: "backup"; id: string; officers: { id: string; at: Tile }[] }
  | { type: "paid"; id: string; targetId: string; path: Tile[] }
  | {
      type: "ride";
      id: string;
      /** Every square it crosses, from the wall it comes through to where it stops. */
      path: Tile[];
      hit: (Hurt & { to: Tile })[];
      cover: Broken[];
    }
  | { type: "hunker"; id: string }
  | { type: "watch"; id: string; shots: number }
  | { type: "reload"; id: string }
  | { type: "swap"; id: string; gun: GunId }
  | { type: "warning"; at: Tile; count: number }
  | { type: "arrive"; id: string; at: Tile }
  | { type: "over"; won: boolean };

/** A chance, and what it is made of, in tenths. */
export type Odds = {
  tenths: number;
  /** What the d10 has to come up as, or better. */
  need: number;
  shield: ShieldLevel;
  /** Which piece is doing the shielding, when it is one that can be shot away. */
  coverId: string | null;
  metres: number;
  parts: { label: string; tenths: number }[];
};

export type SkirmishAction =
  | { kind: "move"; to: Tile }
  | { kind: "shoot"; targetId: string; how?: Way }
  | { kind: "takedown"; targetId: string }
  | { kind: "throw"; at: Tile }
  | { kind: "hunker" }
  | { kind: "watch" }
  | { kind: "reload" }
  | { kind: "swap" }
  | { kind: "chrome"; targetId?: string; at?: Tile }
  | { kind: "role"; targetId?: string; at?: Tile; how?: RoleWay }
  | { kind: "end" };
/** The ones that can be done more than one way. */
export type RoleWay = "jam" | "blind" | "turn" | "patch" | "dose";

/** What somebody means to do on their turn, if nothing changes. */
export type Plan = {
  id: string;
  /** Whoever they are after. */
  targetId: string;
  kind: "strike" | "close" | "shoot" | "pin" | "flank" | "circle" | "reel" | "fetch" | "wait";
  /** The squares they will walk, theirs first. One square when they are staying put. */
  path: Tile[];
  /** The chance they will have from there, when they attack. */
  odds: Odds | null;
  /** The least and most it will do to the player before armor. */
  damage: readonly [number, number] | null;
};
