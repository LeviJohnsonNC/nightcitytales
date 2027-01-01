/** What a story job is written in.
 *
 * A story is a small world with something true in it that nobody says at the start:
 * people who want things, places that change, things there are to find out, things that
 * happen if they are left alone, and several ways it can end. It is written once, by
 * hand, and the player may go at it from any side. The Game Master plays it; nothing in
 * it is a list of scenes to be got through in order.
 *
 * Everything the player can do that matters is a STEP, and everything that has become so
 * is a FLAG. Taking a step sets a flag with the step's own id. A story is only its words
 * and its conditions, so the same shape holds a mission out of a book and one the game
 * puts together by itself. All of it is house rule. No imports from the ledger. Pure. */
import type { FightAim, FightCrowd, FighterKind } from "../lifeFight";
import type { FightGround } from "../outdoors";
import type { MadeUpRoom } from "../indoors";
import type { PersonLook } from "../personLook";
import type { FightPlan } from "./fightPlan";

/** What has to be so. Every part that is there has to hold.
 *
 * Flags are the ids of steps taken and events that have happened, and also:
 * `<fight>.over`, `.won`, `.left`, `.lost`, or `.calm` when it never came to blows, and for one
 * that was about something `.done` or `.missed`, with `.broke` and `.hurt` (`fightPlan.ts`);
 * `<person>.met`, `.dead`, and `.out` for dead, down or run off. */
export type When = {
  all?: string[];
  any?: string[];
  not?: string[];
  /** At least this many of these. */
  some?: [number, string[]];
  /** This many days or more since they took it. */
  from?: number;
  /** This many days or more since something became so. */
  since?: [string, number];
  /** This much attention or more has been drawn (`heat`). */
  heat?: number;
};

/** The first one that holds is the one that counts. */
export type Case<T> = { when?: When } & T;

export type StoryPerson = {
  id: string;
  name: string;
  /** Who they are, in the few words the player's own card has for them. */
  card: string;
  /** The same for whoever plays them: what they do, what they are like, what they are at. */
  is: string;
  voice: string;
  wants: string;
  /** What they let people see, and stick to until something in the story says otherwise.
   * Where it is not the truth, the Game Master is told what they say and not that it is
   * a lie worth uncovering: how it shows is written here. */
  front: Case<{ is: string }>[];
  look: PersonLook;
  /** What they would fight with. */
  kind: FighterKind;
  /** What they put up against somebody working on them, when it is not the usual. */
  resist?: { stat: number; level: number };
  /** Where they are, by spot, and how, when it is not simply standing there. "with" is
   * beside the player, wherever that is. */
  where: Case<{ spot: string; as?: string }>[];
  /** From when the player can ring them. */
  phone?: When;
};

export type StorySpot = {
  id: string;
  name: string;
  placeKey: string;
  /** A room by that place that no map has. */
  room?: MadeUpRoom;
  /** What it is like, when it is outside. */
  ground?: FightGround;
  /** From when the player knows to look here. */
  open?: When;
  /** Why they would, for their own card. */
  why: string;
  /** When an earlier invitation no longer describes a return visit. */
  revisit?: Case<{ why: string }>[];
  /** What is so here. Every one that holds is told. */
  now: Case<{ is: string }>[];
};

export type StoryStep = {
  id: string;
  /** Physical outcome of a completed step, when there is one. A mere
   * attempt or a conversation cannot establish that an object changed hands. */
  gain?: "evidence" | "access" | "transfer";
  /** What the player would be doing, however they go about it. */
  what: string;
  /** Where. Left out, it is wherever `with` is, and with neither it can be done anywhere. */
  at?: string;
  /** Whom it is got from. They have to be there, or on the phone. */
  with?: string;
  needs?: When;
  /** What it is rolled against. Without one it simply comes of doing it. */
  roll?: { dv: number } | { resists: true };
  /** What success buys, without the answer. Shared by all methods at this step. */
  aim?: string;
  /** What comes of it, for the Game Master to put on the page. */
  says: string;
  /** What the player knows from then on, on their card. */
  note?: string;
  /** What else it makes so. */
  sets?: string[];
  /** What trying and failing does, past drawing attention and shutting this way until
   * tomorrow. With `gets` it costs them this, and they get there anyway. */
  miss?: { says: string; risk?: string; sets?: string[]; gets?: true };
  offer?: { question: string; scene: string; terms: string };
  /** A distinct route after a miss, with a real requirement and the same DV. */
  another?: {
    via: import("./storyWays").Method;
    needs?: When;
    /** Kept off the first approach and out of narration. */
    plan: { label: string; words: string };
    risk: string;
    says: string;
    gets?: true;
    sets?: string[];
  }[];
  /** Where to look for it, for somebody who has asked around and is owed a pointer. */
  hint?: string;
  /** What it takes out of their pocket. */
  costs?: number;
  /** It cannot be undone, so the player has to have plainly said it. */
  final?: true;
  ends?: string;
};

/** Something that happens to them, once. */
export type StoryEvent = {
  id: string;
  when?: When;
  /** Where it finds them. Left out, anywhere at all. */
  at?: string;
  /** On new work this can arrive with the first move. Older jobs still
   * receive this event when its original condition is met. */
  call?: { who: string; asks: string; memory?: string };
  /** What walks in, for the Game Master to play. */
  is: string;
  note?: string;
  sets?: string[];
  /** Somebody says out loud what they will do about it, and may. */
  threat?: { who: string; over: string };
  /** It has not gone away until this holds, or they leave. */
  until?: When;
  /** It goes straight to blows, which is still a standoff first. */
  fight?: string;
};

export type StoryFight = {
  id: string;
  /** Everybody on the other side, by id. Any one of them brings the rest. */
  who: Case<{ who: string }>[];
  wants: FightAim;
  crowd: FightCrowd;
  /** The spot it is fought at, for what that is like. */
  at?: string;
  /** Whoever would be on the player's side. The first does as they are told, unless the player
   * brought somebody of their own. */
  beside?: Case<{ who: string }>[];
  /** What it is about, when it is about more than who is left standing. */
  plan?: FightPlan;
};

export type StoryPay = Case<{
  /** A share of what was agreed, or a sum of its own. */
  share?: number;
  flat?: number;
  says: string;
}>;

export type StoryEnding = {
  id: string;
  /** Holds by itself, with nobody choosing it. */
  when?: When;
  title: string;
  /** What the card says the moment it is over. */
  over: string;
  /** A later call from the person who asked for a favour. */
  call?: string;
  /** What became of everybody. All that hold are told, in order. */
  after: Case<{ is: string }>[];
  pay: StoryPay[];
  /** What it does to the opinion of whoever passed the work on. */
  broker: number;
  /** For a night that was somebody's own: the player was there for it. */
  there?: true;
  /** Who keeps their number, and how they feel about them. */
  keeps?: Case<{ who: string; by: number; is: string }>[];
  /** What is left hanging over them. */
  leaves?: Case<{ key: string; title: string; summary: string; who?: string; days: number }>[];
  /** What the Screamsheet makes of it, when it is news. */
  news?: Case<{ headline: string; deck: string }>[];
};

export type Story = {
  id: string;
  title: string;
  /** For the offer. The broker is whoever the campaign's own fixer is. */
  offer: {
    line: string;
    client: string;
    clientOrg: string;
    /** The pitch already identifies who is behind the offer. */
    introduced?: true;
    pitch: string;
    ask: string;
    risk: string;
    spot: string;
  };
  /** Nothing, for a night that somebody asked the player to come along on. */
  pays: number;
  /** Whoever brought it, by their id in it, who comes along from the start. They are in the
   * story and with the player at once, so they are told once and nobody else is asked along. */
  brings?: string;
  /** Who gets it: this many jobs behind them, and this much of a name. */
  from: { jobs: number; reputation: number };
  /** The mission it used to be, for whoever has already been offered that one. */
  was?: string;
  /** Days until it is settled without them, and as what. */
  days: { most: number; ends: string };
  /** What dropping it is. */
  quit: string;
  /** The first line on the card. */
  goal: Case<{ is: string; short?: string }>[];
  /** What becomes so by itself, once other things are. Looked at in order. `note` is what
   * the player knows from then on. */
  turns?: { id: string; when: When; note?: string }[];
  people: StoryPerson[];
  spots: StorySpot[];
  steps: StoryStep[];
  events: StoryEvent[];
  fights: StoryFight[];
  /** What actually changed in a room, or what somebody in the ending
   * might ring about later. First applicable change per place and person. */
  returns?: Case<{
    endings?: string[];
    word?: "discretion" | "publicity";
    place?: { spot: string; sight: string };
    person?: { who: string; call: string; cost?: string };
  }>[];
  /** The automatic ones are looked at in this order. */
  endings: StoryEnding[];
};
