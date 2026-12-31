import type { CardId } from "../climb";
import type { Arena } from "../battlefield";
import type { Own } from "./mate";
import type { CoverDamage } from "../cover";
import type { Tile } from "../grid";
import type {
  BladeId,
  Breach,
  CharacterId,
  ChromeId,
  FoeRole,
  CloudKind,
  FriendRole,
  GrenadeId,
  GunId,
  ItemId,
  Injury,
  PersonId,
  RoundId,
  SetupId,
  TraitId,
  Way,
} from "./rules";

export type Fighter = {
  id: string;
  /** `nobody`: they were only there when it started. */
  side: "you" | "them" | "nobody";
  role: "you" | "bystander" | FoeRole | FriendRole;
  /** Which of the people who do that. */
  as: PersonId | null;
  /** What they are called, when they are not one of those. */
  name?: string;
  tile: Tile;
  hp: number;
  hpMax: number;
  armor: number;
  /** STAT + Skill, as the book adds them up. */
  skill: number;
  /** The same for each gun they carry, and by hand, when they are not all the one. */
  aims?: number[];
  hand?: number;
  /** And for each of those guns with the trigger held down. */
  bursts?: number[];
  /** How much lower the die may land and still be a bad hit, for each gun, with the trigger
   * held down, and by hand. Only the player's own practice does this. */
  keens?: number[];
  keenBursts?: number[];
  keenHand?: number;
  /** What everybody's chance of hitting them is worse by, in tenths. */
  evade?: number;
  /** Squares one action covers. */
  move: number;
  guns: GunId[];
  /** Which of those is out. Under nothing, none of them is. */
  gun: number;
  loaded: number[];
  /** What each of them is loaded with. Said only once somebody has put something else in. */
  holds?: RoundId[];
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
  /** They have had enough, and are on their way there. */
  broken: boolean;
  /** The way a shield is held, as squares off theirs. Nothing gets past it from there. */
  facing: Tile | null;
  /** Whoever they have lined up, and fire at next. */
  marks: string | null;
  /** A gun too hot to fire again yet. */
  spent: boolean;
  /** How many times they have been into somebody's chrome. */
  breaches: number;
  /** No money moves them. */
  loyal?: true;
  /** Not enough left of them to get back up, or they have been got up once already. */
  beyond: boolean;
  /** On the player's side, down, and with so many of the player's turns left. Without it,
   * somebody who is down and not `beyond` will live. */
  bleeding?: number;
  /** They have been got back up once in this fight already. */
  raised?: true;
  /** Told to give it up already, and what came of it: down, unhurt by it, and still here. */
  told?: boolean;
  gaveUp?: boolean;
  /** Whoever they have come for, before the player and anybody else. */
  wanted?: true;
  /** Put down by hand, and only sleeping it off. */
  dozing?: boolean;
  /** On fire, and whose doing it was. */
  burning?: string | null;
  /** What is working on them from the inside, for so many more turns. */
  sick?: { kind: RoundId; left: number; by: string } | null;
  /** What is on their belt, until they have thrown it. */
  belt?: GrenadeId;
  /** Which of their bars they are down to, the turns since they last marked the floor, and
   * the good hits left in what is on their back. */
  boss?: { bar: number; bars: number; spent?: number; box?: number };
  /** The round they make for the far door from. */
  runs?: number;
  /** How many times somebody else has got them up. */
  woken?: number;
};
/** What a fight is about. `lost`: whoever was being looked after is down. */
export type Goal = {
  kind: "all" | "hold" | "work" | "catch" | "out" | "boss";
  now: "on" | "met" | "missed";
  /** What the player is told they are doing here, where there is a better way to put it. */
  says?: string;
  /** How many there are to last, or to do it in. */
  rounds?: number;
  /** Whoever it is about, and whoever has to come through it. */
  who?: string;
  guard?: string;
  /** They stay for it until they are down to this share of what they had, or on their own. */
  until?: number;
  /** Breaking what a boss carries does as well as beating them. */
  box?: true;
  lost?: true;
  /** What has to be seen to, how far along that is, and whether breaking it does as well. */
  work?: {
    coverId: string;
    name: string;
    need: number;
    done: number;
    breaks?: true;
    broken?: true;
  };
};
/** One more lot of them on the way, and the round they can be heard coming in. */
export type Late = { role: FoeRole; as?: PersonId; name?: string };
export type Wave = { round: number; warned?: number; foes: Late[] };
/** Marked on the floor, to go up as their next turn begins. */
export type Omen = { id: string; by: string; what: "leap" | "pulse"; at: Tile; tiles: Tile[] };
/** What somebody who came with the player has left this turn. */
export type Mate = {
  id: string;
  actions: number;
  shots: number;
  rushed: boolean;
  moved: boolean;
  uses: number;
};
/** A square that is burning, for so many more rounds. */
export type Fire = { tile: Tile; left: number; by: string };
/** What a grenade has left hanging in the air, for so many more rounds. */
export type Cloud = { kind: CloudKind; tiles: Tile[]; left: number };
/** One of theirs, lying where it landed until their next turn. */
export type Lob = { id: string; kind: GrenadeId; at: Tile; by: string };
/** Loose rounds, by kind. */
export type Rounds = Partial<Record<RoundId, number>>;
/** What somebody has to throw, by kind. */
export type Bag = Partial<Record<GrenadeId, number>>;
/** Something alight that will go up once the other side has had a turn to get clear of it. */
export type Fuse = {
  /** The piece it started with, and everything that goes with it. */
  id: string;
  pieces: string[];
  kind: "blows" | "cooks";
  by: string;
  /** Whoever did it: it goes up as their next turn begins. */
  side: "you" | "them";
};

/** On so many more shots, and on blows as well where it says so. */
export type Sure = { label: string; tenths: number; left: number; hands?: true };
export type Skirmish = {
  arena: Arena;
  /** Which of the test fights this is, when it is one. */
  setup: SetupId | null;
  /** Who the player is. */
  who: CharacterId;
  cover: CoverDamage;
  fires: Fire[];
  fuses: Fuse[];
  clouds: Cloud[];
  /** Said only once somebody has thrown one. */
  lobs?: Lob[];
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
  /** What chrome they have that is any use here, and what is left of each of it. */
  fitted: ChromeId[];
  chrome: Partial<Record<ChromeId, number>>;
  /** Uses left of what only their Role can do. */
  special: number;
  /** What a Solo has set themselves to notice: more on the first hit they land in a round,
   * and less off the first they take. */
  aware: Aware | null;
  /** Loose rounds, and how many of them go into one of these guns for every round it has.
   * Null for somebody who never runs out. */
  spare: { rounds: Rounds; per: number[] } | null;
  /** What they have under the Items button, and how many times each is still good for. */
  items?: Partial<Record<ItemId, number>>;
  /** What is always working. */
  traits?: TraitId[];
  /** How well they shoot with something that is part of them, and look after a wound, in steps. */
  handy?: number;
  care?: number;
  /** What is on their blades, for so many more cuts. */
  coat?: { round: RoundId; left: number } | null;
  /** The gun in their arm has had its shot this turn. */
  popped?: boolean;
  /** Lit, and lying on the floor, for so many more turns. */
  flares?: { tile: Tile; left: number }[];
  /** Something in the eye that a smart round can be steered by. */
  scope?: true;
  /** What they have to fire a grenade out of, and whether a second one is as quick as that. */
  launcher?: { twice?: true };
  /** They have fired one this turn, and the next is free. */
  quick?: boolean;
  /** Somebody has locked them out of both, for this turn. */
  locked: boolean;
  /** Turns left of everybody being lit up from above, with nowhere to hide. */
  lit: number;
  /** What is lying hidden, for the one who knows where. */
  stash: Tile | null;
  /** They have lost sight of the player, and this is where they last saw them. */
  hidden?: { at: Tile } | null;
  /** The last square any of them had eyes on the player at. */
  glimpsed?: Tile;
  /** What the player brought that is neither a gun nor chrome: points of Luck left, how quiet
   * they are, in steps, how well they talk, and their Rank. */
  luck?: number;
  quiet?: number;
  talk?: number;
  rank?: number;
  /** What this fight has done to the player for good. */
  injury: Injury | null;
  /** They have had the pain turned off: nothing staggers them, they go on using an arm or a leg
   * nobody should, and once a fight what ought to put them down does not, until they have had
   * another turn. */
  numb?: true;
  /** The round that happened in. */
  stood?: number;
  /** What is left of the shield on their other arm. Nothing, once it is in pieces. */
  ward?: number;
  /** Hit Points that are not theirs to keep: whatever hits them takes these first. */
  extra?: number;
  /** Something done beforehand that makes the first few of their shots likelier. */
  sure?: Sure;
  /** What somebody who was paid to go home told them on the way out. */
  tip?: Sure;
  /** They are live, and nobody has shot at them since. */
  shy?: true;
  /** Everything they could go for somebody with, the best of it first. */
  arms?: Arm[];
  grenades: Bag;
  fighters: Record<string, Fighter>;
  order: string[];
  /** `left`: they got out while it was still going. */
  outcome: "won" | "lost" | "left" | null;
  /** Where anybody can get out, and whether the player may. */
  exit: { label: string; tiles: Tile[]; yours: boolean } | null;
  /** Going down here could be the end of them: the BODY it is rolled against. */
  deadly: number | null;
  died: boolean;
  /** Where more of them come in, and where anybody making a run for it is going. */
  door: Tile;
  /** The way the player came in. */
  street: Tile;
  tally: Tally;
  /** What it is about, when it is about more than who is left standing. */
  goal?: Goal;
  /** Whoever is still on the way, the next of them first. */
  waves?: Wave[];
  omens?: Omen[];
  mate?: Mate;
  /** Whoever would bleed for the player, and whether the two of them have done what they do. */
  pair?: { id: string; used?: true; busy?: true };
  /** What somebody once showed the player how to do, who that was, and whether it is spent. */
  learned?: { as: FriendRole; from: string; used?: true };
  /** What a ripperdoc left in the player's chest, whose work it is, and the round it went off. */
  kick?: { from: string; used?: number };
  /** What they picked as they got better (`cards.ts`). */
  cards?: readonly CardId[];
  /** They have thrown something, so the next one is an ordinary throw. */
  threw?: true;
  /** What a card has already done in this fight, or this turn, for the ones that count. */
  done?: readonly CardId[];
  /** The round everybody in sight of a turret goes for it in, and nobody else. */
  loud?: number;
  /** The round somebody was last paid to go home in. */
  paid?: number;
  /** Whoever is with them has already had their go off the back of one of theirs, this turn. */
  covered?: boolean;
  /** Their turret has had its one look down their sights this turn. */
  pointed?: boolean;
  /** What is left of the vest that was in the stash. */
  vest?: number;
  /** They have shouted at whoever is with them to get down (`heads_up`). */
  warned?: true;
  /** Whoever has something to say while it goes on, what they have said, and when they last did. */
  voices?: Voice[];
  said?: string[];
  spoke?: number;
  /** Whoever that is, is the one being told what to do: see `mate.ts`. Never saved. */
  lent?: { id: string; own: Own };
};

/** Somebody the player knows, what they are good at, and what the two of them have been through
 * (`people-closer.json`'s moments), once they would say so. */
export type Voice = { id: string; as: FriendRole; knows: string[] };

/** Something to hit people with, and how good they are with it. */
export type Arm = { blade: BladeId; hand: number; keen?: number };
export type Aware = { spot: number; deflect: number; spotted?: boolean; deflected?: boolean };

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
  /** Attacks that got through what the player is wearing. */
  struck: number;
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
  /** It was the player's shield that took it, and this much of that is left. */
  ward?: number;
  /** It hit, and what it does is not damage. */
  lands?: true;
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
      /** Out of an arm or an eye, and not what is in their hands. */
      fitted?: true;
      /** What it was loaded with, when that was anything out of the ordinary. */
      round?: RoundId;
      /** Whoever was behind them, and had it as well. */
      through?: Hurt[];
      /** The last of those was not behind anybody: it missed the player, and there they were. */
      stray?: true;
    }
  /** Fire, out of the end of something, over everybody down that way. */
  | {
      type: "torch";
      id: string;
      targetId: string;
      gun: GunId;
      from: Tile;
      at: Tile;
      tiles: Tile[];
      hurt: Hurt[];
    }
  /** Something that does no damage did what it does instead. */
  | { type: "effect"; id: string; does: "fry" | "scream" | "acid"; by: string; armor?: number }
  /** An arrow that puts people to sleep. */
  | { type: "slept"; id: string; by: string }
  /** What is already in them does a little more. */
  | { type: "sick"; id: string; by: string; kind: RoundId; damage: number; hp: number }
  | {
      type: "strike";
      id: string;
      targetId: string;
      blade: BladeId;
      tenths: number;
      impact: Impact;
    }
  | {
      type: "takedown";
      id: string;
      targetId: string;
      /** Put out, and not finished off. */
      spares?: boolean;
      /** From hiding, by hand, and nobody the wiser. */
      quiet?: boolean;
    }
  /** The player runs at somebody to hit them. */
  | { type: "charge"; id: string; targetId: string; path: Tile[] }
  /** Somebody swung at somebody who was ready for it. */
  | { type: "parry"; id: string; by: string }
  | { type: "stagger"; id: string; to: Tile | null }
  | { type: "steady"; id: string }
  | { type: "pinned"; id: string; by: string }
  | { type: "freed"; id: string; rabbit?: true }
  | { type: "braced"; id: string; at: Tile; coverId: string }
  /** `beyond`: there is no getting them back up. */
  | { type: "down"; id: string; by: string; beyond: boolean; bleeds?: number }
  /** A turn less of what they had, that being the last of it, and somebody stopping it. */
  | { type: "bleed"; id: string; left: number }
  | { type: "lost"; id: string; left?: true }
  | { type: "staunch"; id: string; targetId: string }
  /** Two of them at once. What they do comes after it. */
  | { type: "learned"; id: string; as: FriendRole; from: string; targetId?: string }
  | { type: "pair"; id: string; withId: string; as: FriendRole; targetId?: string }
  /** Somebody says something. */
  | { type: "word"; id: string; line: string }
  | {
      type: "blast";
      id: string;
      from: Tile;
      at: Tile;
      hurt: Hurt[];
      cover: Broken[];
      /** Thrown by hand, out of the thing in the stash, out of a launcher of their own, off
       * the floor where it has been lying, or off somebody's back. */
      by: "hand" | "launcher" | "tube" | "arm" | "floor" | "tank";
      kind: GrenadeId;
      /** Whoever it put to sleep. */
      slept?: string[];
    }
  /** One of theirs lands, and lies there. */
  | { type: "lob"; id: string; lob: string; kind: GrenadeId; from: Tile; at: Tile }
  /** And is sent back. */
  | { type: "return"; id: string; lob: string; from: Tile; at: Tile }
  /** Something to hang in the air, and it going again. */
  | { type: "cloud"; kind: CloudKind; at: Tile; tiles: Tile[] }
  | { type: "thins"; kind: CloudKind; tiles: Tile[] }
  // What the room does.
  /** Somebody shoots at a thing, not a person. `broken`: what that alone did to it. */
  | { type: "wreck"; id: string; coverId: string; at: Tile; gun: GunId; broken: Broken | null }
  /** It has caught, and will go up later. */
  | { type: "fuse"; coverId: string; pieces: string[]; at: Tile; by: string; side: "you" | "them" }
  | {
      type: "boom";
      coverId: string;
      /** Every square it goes up from. */
      from: Tile[];
      kind: "blows" | "cooks";
      radius: number;
      by: string;
      hurt: Hurt[];
      cover: Broken[];
    }
  | { type: "spark"; coverId: string; at: Tile; by: string; radius: number; hurt: Hurt[] }
  /** Fire takes hold on all of these at once. */
  | { type: "blaze"; tiles: Tile[]; from: Tile; by: string }
  /** And burns out on these. */
  | { type: "embers"; tiles: Tile[] }
  | { type: "alight"; id: string }
  | { type: "burn"; id: string; by: string; damage: number; hp: number }
  | { type: "douse"; id: string }
  | {
      type: "topple";
      id: string;
      coverId: string;
      pieces: string[];
      /** The way it goes over, and the squares it lands on. */
      dir: Tile;
      tiles: Tile[];
      hurt: Hurt[];
    }
  | { type: "rush"; id: string }
  /** Something they picked as they got better, doing what it does. */
  | { type: "card"; id: string; card: CardId }
  /** A gun going off in the hands of whoever has it. */
  | { type: "burst"; id: string; damage: number; hp: number }
  | { type: "stood"; id: string }
  | { type: "kick"; id: string; from: string; hp: number }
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
  // What is under the Items button.
  /** Something on whatever they cut people with. */
  | { type: "coat"; id: string; round: RoundId }
  | { type: "flare"; id: string; from: Tile; at: Tile }
  | { type: "fades"; tiles: Tile[] }
  /** Up a line, and down somewhere else. */
  | { type: "zip"; id: string; from: Tile; to: Tile }
  /** Somebody brought over by theirs. */
  | { type: "reel"; id: string; targetId: string; from: Tile; to: Tile }
  /** Something that would have done something to the player, and did not. */
  | { type: "immune"; id: string; to: "flash" | "gas" | "emp" }
  // What only one Role can do.
  | { type: "volley"; id: string; targets: string[] }
  | { type: "hack"; id: string; targetId: string; how: "jam" | "blind" | "turn" }
  | { type: "deploy"; id: string; made: string; at: Tile }
  | { type: "patch"; id: string; healed: number; hp: number; with?: "hypo" | "bag" }
  | { type: "dose"; id: string; targetId: string; damage: number; hp: number; far?: true }
  | { type: "noise"; id: string; hit: (Hurt & { to: Tile | null })[] }
  | { type: "live"; id: string }
  | { type: "dark" }
  | { type: "backup"; id: string; officers: { id: string; at: Tile }[]; back?: true }
  /** The money, before what they do for it. */
  | { type: "offer"; id: string; targetId: string }
  | { type: "paid"; id: string; targetId: string; path: Tile[]; earned?: true }
  | {
      type: "ride";
      id: string;
      /** Every square it crosses, from the wall it comes through to where it stops. */
      path: Tile[];
      hit: (Hurt & { to: Tile })[];
      cover: Broken[];
      /** Whoever called it got in on the way past, and out where it stopped. */
      got?: { from: Tile; to: Tile };
    }
  // What only one of them does.
  | { type: "mark"; id: string; targetId: string }
  /** The line has come off whoever it was on. */
  | { type: "unmark"; id: string }
  | { type: "shove"; id: string; by: string; path: Tile[] }
  | { type: "cool"; id: string }
  | {
      type: "breach";
      id: string;
      targetId: string;
      how: Breach;
      damage: number;
      hp: number;
    }
  | { type: "raise"; id: string; targetId: string; at: Tile; hp: number }
  | { type: "mend"; id: string; targetId: string; healed: number; hp: number }
  | { type: "hunker"; id: string }
  /** They have lost sight of the player, and somebody has found them again: `by` is nobody
   * when it was their own doing. */
  | { type: "hide"; id: string }
  | { type: "seen"; id: string; by: string | null }
  /** The player tells one of them it is over. `won`: they agreed. */
  | {
      type: "talk";
      id: string;
      targetId: string;
      tenths: number;
      need: number;
      roll: number;
      won: boolean;
    }
  | { type: "watch"; id: string; shots: number }
  | { type: "reload"; id: string; round?: RoundId }
  /** `blade`: it was what they hit people with that changed. */
  | { type: "swap"; id: string; gun: GunId | null; blade?: BladeId }
  | { type: "warning"; at: Tile; count: number }
  | { type: "arrive"; id: string; at: Tile }
  // What it is about.
  /** `lost`: whoever they were looking after has gone down. */
  | { type: "goal"; now: "met" | "missed" | "lost" }
  | { type: "work"; id: string; coverId: string; done: number; need: number }
  // What a boss does.
  /** They have been taken down to this bar. */
  | { type: "phase"; id: string; bar: number }
  | { type: "shrug"; id: string }
  | { type: "omen"; id: string; what: Omen["what"]; omens: Omen[] }
  | {
      type: "slam";
      id: string;
      omen: string;
      what: Omen["what"];
      from: Tile;
      to: Tile;
      at: Tile;
      tiles: Tile[];
      hurt: Hurt[];
      cover: Broken[];
    }
  | { type: "wake"; id: string; up: { id: string; at: Tile; hp: number }[] }
  | { type: "box"; id: string; left: number }
  /** Everybody they were running falls down. */
  | { type: "drop"; id: string; ids: string[] }
  /** They have had enough. `out`: that got them to the way out. */
  | { type: "flee"; id: string; path: Tile[]; out: boolean }
  /** Everybody with no part in it, all at once. */
  | {
      type: "scatter";
      moves: { id: string; path: Tile[]; did: "ran" | "hid" | "froze"; out: boolean }[];
    }
  | { type: "leave"; id: string }
  /** What the book makes somebody roll who might not get up. */
  | { type: "deathsave"; id: string; roll: number; body: number; died: boolean }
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
  /** How much lower than usual the die may land and still be a bad hit (`Fighter.keens`). */
  keen?: number;
};

export type SkirmishAction =
  | { kind: "move"; to: Tile }
  /** `luck`: points of it put on the die before it is rolled. */
  | { kind: "shoot"; targetId: string; how?: Way; luck?: number }
  | { kind: "strike"; targetId: string; luck?: number }
  | { kind: "takedown"; targetId: string }
  /** `what`: which of them, for somebody with more than one kind. */
  | { kind: "throw"; at: Tile; what?: GrenadeId }
  /** Shoot something standing about, or put a shoulder to it. */
  | { kind: "wreck"; coverId: string }
  | { kind: "topple"; coverId: string }
  /** Put themselves out. */
  | { kind: "douse" }
  | { kind: "hunker" }
  | { kind: "watch" }
  /** Out of sight, where nobody would notice them. */
  | { kind: "hide" }
  /** Tell somebody to give it up. */
  | { kind: "talk"; targetId: string; luck?: number }
  /** `with`: what goes in it, when that is not more of the same. */
  | { kind: "reload"; with?: RoundId }
  /** Send back something lying within reach. */
  | { kind: "return"; lob: string }
  /** The next gun round, or `to`: what to hit people with from now on. */
  | { kind: "swap"; to?: BladeId }
  /** `piece`: which of it, for somebody with more than one. */
  | { kind: "chrome"; piece?: ChromeId; targetId?: string; at?: Tile }
  | { kind: "role"; targetId?: string; at?: Tile; how?: RoleWay }
  /** Something from under the Items button. */
  | { kind: "item"; what: ItemId; targetId?: string; at?: Tile; luck?: number }
  /** Out of it, by whatever way out there is. */
  | { kind: "leave" }
  /** A turn of the hand on whatever it is all about. */
  | { kind: "work" }
  /** Get somebody of theirs up off the floor. */
  | { kind: "help"; targetId: string }
  /** What two of them do together, on somebody where there is anybody to do it to. */
  | { kind: "pair"; targetId?: string }
  /** What somebody showed them how to do, whether or not they are here. */
  | { kind: "learned"; targetId?: string }
  /** Whoever came with them does it instead. */
  | { kind: "mate"; does: MateAction }
  | { kind: "end" };
export type MateAction = Exclude<SkirmishAction, { kind: "mate" | "end" }>;
/** The ones that can be done more than one way. */
export type RoleWay = "jam" | "blind" | "turn" | "patch" | "dose";

/** What somebody means to do on their turn, if nothing changes. */
export type Plan = {
  id: string;
  /** Whoever they are after. */
  targetId: string;
  kind:
    | "strike"
    | "close"
    | "shoot"
    | "pin"
    | "flank"
    | "circle"
    | "reel"
    | "fetch"
    | "wait"
    // Lining somebody up, and then what comes of it.
    | "mark"
    | "snipe"
    | "bash"
    | "chew"
    | "cool"
    | "breach"
    | "raise"
    | "mend"
    | "flee"
    // Shooting what somebody is beside, or pushing it over on them.
    | "wreck"
    | "topple"
    // Fire, over everything one way, and something thrown to go off next turn.
    | "torch"
    | "lob"
    // Out from beside something about to go up, and seeing to themselves.
    | "clear"
    | "douse"
    // Looking for somebody they have lost sight of.
    | "search";
  /** The squares they will walk, theirs first. One square when they are staying put. */
  path: Tile[];
  /** The chance they will have from there, when they attack. */
  odds: Odds | null;
  /** The least and most it will do to the player before armor. */
  damage: readonly [number, number] | null;
  /** What they are hiding behind now that will not be there afterwards. */
  breaks?: string;
  /** What they mean to use, and every square it would reach. */
  thing?: string;
  area?: Tile[];
  how?: Breach;
  /** Looking there, they would see the player. */
  finds?: true;
  /** What they will leave marked when they are done, and whoever they will get up. */
  marks?: true;
  wakes?: string[];
  /** What they mean to throw, and where it would land. */
  lob?: { kind: GrenadeId; at: Tile };
};
