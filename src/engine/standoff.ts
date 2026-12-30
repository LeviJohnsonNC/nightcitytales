/** The moment before a fight, while there is still something else to do.
 *
 * Time stops on the first blow and the player can stare them down, talk, pay, run, give
 * themselves up, walk away, swing first or try something nobody thought of. This says
 * which of those there are, what each is rolled against and what became of everybody after
 * the rolls so far. Nothing here is stored: `standoffAfter` folds it out of the rolls
 * themselves. The figures are standoff.json, a house rule from end to end. Pure. */
import climb from "@/data/rules/climb.json";
import data from "@/data/rules/standoff.json";
import { listed, stepsIn, type FighterKind, type LifeFight, type LifeFighter } from "./lifeFight";
import { resistSkill } from "./lifeGm";
import { FACEDOWN_CHECK_ID } from "./reputation";
import { jammed, roleMoveIn, thingBreaks, type Bend, type StandoffThing } from "./standoffOwn";

/** What is rolled for, and what only has to be chosen. */
export const STANDOFF_ROLLS = [
  "stare",
  "talk",
  "run",
  "strike",
  "idea",
  "role",
  "friend",
  "room",
] as const;
/** The three that depend on who the player is and where they are standing. */
export type OwnRoll = "role" | "friend" | "room";
export type StandoffRoll = (typeof STANDOFF_ROLLS)[number];
export const STANDOFF_CHOICES = ["pay", "surrender", "leave", "undo"] as const;
export type StandoffChoice = (typeof STANDOFF_CHOICES)[number];
export type StandoffMove = StandoffRoll | StandoffChoice;

export type IdeaFit = Exclude<keyof typeof data.fits, "note">;
export const IDEA_FITS = ["good", "fair", "long"] as const satisfies readonly IdeaFit[];
/** What becomes of everybody when something the player thought of works. */
export const IDEA_ENDS = ["they_go", "they_let_it_go", "player_gets_away"] as const;
export type IdeaEnd = (typeof IDEA_ENDS)[number];
/** Something the player typed, read into the terms the engine can settle. */
export type StandoffIdea = {
  said: string;
  skillId: string;
  /** Whether one of them would resist it, or it is the world that has to go along. */
  resisted: boolean;
  fit: IdeaFit;
  win: string;
  lose: string;
  end: IdeaEnd;
};

/** One roll that has landed. */
export type StandoffTry = {
  move: StandoffRoll;
  won: boolean;
  margin: number;
  skillName: string;
  /** What was tried, in words, when it was not one of the usual ways. */
  idea?: Pick<StandoffIdea, "said" | "win" | "lose" | "end">;
  /** Whose move it was, when it was their Role's. */
  role?: string;
  /** What in the room they used. */
  thing?: StandoffThing;
};

/** How a fight begins once there is no more talking: as it always did, with a free move, with
 * the other side moving first, or halfway to the door. */
export type FightEdge = "even" | "first" | "late" | "door";
/** How it came out with nobody hurt. */
export type StandoffEnd =
  | { how: "stared" | "talked" | "ran" }
  | { how: "idea"; idea: Pick<StandoffIdea, "said" | "win" | "end"> };

export type Standoff = {
  /** Whoever is still there, and whoever thought better of it. The first is who does the
   * talking. */
  against: LifeFighter[];
  gone: LifeFighter[];
  /** How many failed tries they had in them to begin with, and how many are left. */
  patience: number;
  left: number;
  tries: StandoffTry[];
  /** Somebody who is on their way, and will be beside the player if it comes to it. */
  backup: LifeFighter | null;
  /** What has been smashed getting this far. */
  wrecked: StandoffThing[];
  /** What else the rolls so far have changed, in words, with how many had been made. */
  notes: { after: number; line: string }[];
  /** It is a fight now, and this is how it begins. Null while there is still time. */
  edge: FightEdge | null;
  end: StandoffEnd | null;
};

/** Who somebody called in is, on the map and after it. */
const BACKUP = "backup";
const nerveOf = (kind: FighterKind) => data.nerve[kind];
const toKill = (fight: Pick<LifeFight, "wants">) => fight.wants === "kill";

export const standoffPatience = (fight: LifeFight): number =>
  (toKill(fight) ? data.killers.patience : nerveOf(fight.against[0]!.kind).patience) +
  (fight.patient ? climb.cards.one_more_word.tries : 0);

/** Where things stand after so many rolls. */
export function standoffAfter(fight: LifeFight, tries: readonly StandoffTry[]): Standoff {
  const patience = standoffPatience(fight);
  const now: Standoff = {
    against: [...fight.against],
    gone: [],
    patience,
    left: patience,
    tries: [],
    backup: null,
    wrecked: [],
    notes: [],
    edge: null,
    end: null,
  };
  for (const t of tries) {
    if (now.edge || now.end) break;
    now.tries.push(t);
    const theirs = t.move === "role" ? roleMoveIn(t.role, now.against) : null;
    const note = (line: string) => now.notes.push({ after: now.tries.length, line });
    if (t.thing && thingBreaks(t.thing.how)) now.wrecked.push(t.thing);
    if (theirs?.brings && !now.backup) {
      now.backup = { id: BACKUP, name: "The patrol officer", kind: theirs.brings };
      if (!t.won) note("There is an officer on the way.");
    }
    const lead = now.against[0]!;
    const left = theirs?.jams ? jammed(lead.kind) : null;
    if (left) {
      now.against[0] = { ...lead, kind: left };
      note(`${capital(listed([lead.name]))} reaches for their weapon, and it has jammed.`);
    }
    if (t.move === "strike") now.edge = t.won ? "first" : "late";
    else if (t.move === "run") {
      if (t.won) now.end = { how: "ran" };
      else now.edge = "door";
    } else if (!t.won) {
      if (!theirs?.safe) now.left -= 1;
      if (fight.counted && t.move === "role" && t.role === "solo" && now.against.length > 1)
        now.gone.unshift(now.against.pop()!);
      if (now.left <= 0) now.edge = "late";
    } else if (t.idea?.end === "player_gets_away") now.end = { how: "idea", idea: t.idea };
    else if (theirs?.clean || t.margin >= data.clean.margin || now.against.length === 1)
      now.end = t.idea
        ? { how: "idea", idea: t.idea }
        : { how: t.move === "stare" ? "stared" : "talked" };
    // Whoever does the talking is the last to go.
    else now.gone.unshift(...now.against.splice(Math.floor(now.against.length / 2) || 1));
  }
  return now;
}

/** Who is beside the player if it starts now: whoever likes them enough, and whoever has
 * been called. */
export const besideNow = (
  fight: LifeFight,
  now: Pick<Standoff, "backup">,
  feelings: Readonly<Record<string, number>>,
): LifeFighter[] => [fight.beside ?? stepsIn(fight, feelings) ?? [], now.backup ?? []].flat();

/** What it takes for them to walk away with money, or null when no money would do it. `free`:
 * somebody else is paying. */
export function payOff(
  fight: Pick<LifeFight, "wants" | "expenses">,
  against: readonly LifeFighter[],
  cash: number,
): { ask: number; can: boolean; free?: true } | null {
  if (toKill(fight) || fight.wants === "arrest") return null;
  const heads = against.map((f) => nerveOf(f.kind).head);
  if (heads.some((h) => !h)) return null;
  const all = heads.reduce((a, b) => a + b, 0);
  if (fight.expenses)
    return { ask: fight.wants === "rob" ? all * data.pay.robbers : all, can: true, free: true };
  const has = Math.max(0, Math.floor(cash));
  // Somebody robbing them takes whatever there is.
  const ask =
    fight.wants === "rob" ? Math.max(data.pay.least, Math.min(all * data.pay.robbers, has)) : all;
  return { ask, can: has >= ask };
}

/** What going quietly costs. */
export const givingUp = (cash: number): { hours: number; cash: number } => ({
  hours: data.surrender.hours,
  cash: Math.max(0, Math.min(data.surrender.cashMost, Math.floor(cash * data.surrender.cashShare))),
});

/** Everything there is to do about it now besides fighting, in the order it is offered. What
 * has already failed is not offered again: they have heard it. */
export function standoffMoves(
  fight: Pick<LifeFight, "wants" | "typed" | "expenses">,
  now: Standoff,
  cash: number,
): StandoffMove[] {
  if (now.edge || now.end) return [];
  const failed = (move: StandoffMove) => now.tries.some((t) => t.move === move && !t.won);
  const pay = payOff(fight, now.against, cash);
  return [
    ...(["stare", "talk"] as const).filter((m) => !failed(m)),
    ...(pay ? (["pay"] as const) : []),
    ...(fight.wants === "arrest" ? (["surrender"] as const) : []),
    "run",
    "strike",
    ...(toKill(fight) ? [] : (["leave"] as const)),
    // Once they have done something about it, it was meant.
    ...(fight.typed && !now.tries.length ? (["undo"] as const) : []),
  ];
}

/** What a roll is held against: somebody's own numbers, or the world. */
export type StandoffTarget =
  | { dv: number }
  | {
      against: { id: string; name: string; skillId: string; statValue: number; skillLevel: number };
    };

const clamp = (n: number, least: number, most: number) => Math.max(least, Math.min(most, n));

/** What the numbers of whoever does the talking are, before anything about tonight. */
export function standoffNerve(kind: FighterKind): {
  cool: number;
  reputation: number;
  mind: [number, number];
} {
  const { cool, reputation, mind } = nerveOf(kind);
  return { cool, reputation, mind: [mind[0]!, mind[1]!] };
}

/** What one of these is rolled against. `feels` is how whoever does the talking feels about
 * the player; `known` is what the campaign already knows of them. */
export function standoffTarget(input: {
  fight: Pick<LifeFight, "wants">;
  now: Standoff;
  move: StandoffRoll;
  skillId: string;
  feels?: number;
  idea?: Pick<StandoffIdea, "resisted" | "fit">;
  known?: { stat?: number; level?: number };
  /** How a move of the player's own changes any of it. */
  bend?: Bend;
}): StandoffTarget {
  const { fight, now, move, skillId, feels = 0, idea, known, bend = {} } = input;
  const lead = now.against[0]!;
  const nerve = nerveOf(lead.kind);
  const friends = Math.min(data.crowd.most, now.against.length - 1) * data.crowd.each;
  const behind =
    (bend.crowd === "ignored" ? 0 : bend.crowd === "helps" ? -friends : friends) +
    (toKill(fight) && bend.killers !== "ignored" ? data.killers.harder : 0);
  if (move === "run") {
    const rung =
      Math.max(...now.against.map((f) => nerveOf(f.kind).rung)) +
      (now.against.length >= data.crowd.chase ? 1 : 0);
    return { dv: data.ladder[Math.min(rung, data.ladder.length - 1)]! };
  }
  const fit = data.fits[idea?.fit ?? "fair"];
  if (idea && !idea.resisted) return { dv: bend.dv ?? fit.dv };
  const facedown = skillId === FACEDOWN_CHECK_ID;
  const [stat, level] = facedown
    ? [nerve.cool, nerve.reputation]
    : move === "strike"
      ? nerve.watch
      : nerve.mind;
  // Being liked is no help in a staring match, and none to somebody about to be hit.
  const warmth = facedown || move === "strike" ? 0 : clamp(feels, -3, 3) * data.warmth.each;
  return {
    against: {
      id: lead.id,
      name: lead.name,
      skillId: facedown ? FACEDOWN_CHECK_ID : resistSkill(skillId),
      statValue: known?.stat ?? stat!,
      skillLevel: Math.max(
        0,
        (known?.level ?? level!) +
          behind +
          (move === "strike" ? data.squaredUp.ready : 0) -
          warmth +
          (idea ? fit.off : 0),
      ),
    },
  };
}

/** Skills that will do for one of these. The better of them is the one that is rolled. */
export const STANDOFF_SKILLS: Record<Exclude<StandoffRoll, "idea" | OwnRoll>, readonly string[]> = {
  stare: [FACEDOWN_CHECK_ID],
  talk: ["persuasion"],
  run: ["athletics"],
  strike: ["acting", "stealth"],
};

export const STANDOFF_MINUTES: number = data.minutes;

/** Whether somebody who was stared down comes looking for it later. The same person over the
 * same thing always answers the same. */
export function bearsAGrudge(id: string): boolean {
  let h = 0;
  for (const c of id) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return h % data.grudge.oneIn === 0;
}

/** What came of the last roll while it is still going, in a line for the player. */
export function standoffLine(before: Standoff, now: Standoff): string {
  const last = now.tries.at(-1);
  if (!last) return "";
  const lead = capital(listed([now.against[0]!.name]));
  const they = now.against.length > 1;
  const went = now.gone.filter((g) => !before.gone.some((b) => b.id === g.id));
  const some = went.length
    ? `${capital(listed(went.map((p) => p.name)))} ${went.length === 1 ? "thinks" : "think"} better of it and ${went.length === 1 ? "goes" : "go"}. ${they ? `${lead} and the rest stay` : `${lead} stays`} where ${they ? "they are" : "they were"}.`
    : "";
  const idea = last.idea && (last.won ? last.idea.win : last.idea.lose);
  if (last.move === "strike")
    return last.won
      ? `${lead} never sees it coming. You get a move in before anybody else does.`
      : `${lead} sees it coming. They get to go first.`;
  if (last.move === "run") return `You get as far as the way out. ${lead} gets there too.`;
  const also = now.notes.filter((n) => n.after === now.tries.length).map((n) => n.line);
  if (some) return [idea, some, ...also].filter(Boolean).join(" ");
  const said =
    idea ||
    (last.move === "stare" ? `${lead} does not look away.` : `${lead} has heard better than that.`);
  return [said, ...also, now.edge && "That was the last of their patience, and they go first."]
    .filter(Boolean)
    .join(" ");
}
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
