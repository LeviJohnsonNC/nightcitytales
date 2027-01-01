/** Shared NET encounter. The trial supplies an offline retrieval by default. */
import rules from "@/data/rules/netrun.json";
import { checkPercent, opposedPercent } from "../checkOdds";
import { generateJob } from "../missions/generator";
import { type JobFile, jobFile, jobNow } from "../openJob";
import { placeScene, roomNames } from "../placeLayout";
import type { JobMove } from "../jobMoves";

export { rules };
export const floors = ["vault", "node", "aisle", "archive"] as const;
export type Floor = (typeof floors)[number];
export type Exit = "safe" | "pulled" | "caught" | "overload";
export type Settings = { rank: number; pressure: boolean; seed: number };

export const defaults: Settings = {
  rank: rules.ranks[0]!,
  seed: rules.defaultSeed,
  pressure: true,
};

export type Action =
  | "scan"
  | "jack"
  | "worm"
  | "backdoor"
  | "control"
  | "open"
  | "divert"
  | "pathfinder"
  | "armor"
  | "descend"
  | "sword"
  | "zap"
  | "slide"
  | "identify"
  | "out"
  | "pull"
  | "slip";

export type NetDie = {
  base: number;
  modifier: number;
  total: number;
  critical: "success" | "failure" | null;
  criticalDie: number | null;
};
export type Reveal = {
  move: Action | "bite";
  player: NetDie;
  enemy: NetDie | null;
  dv: number;
  playerWon: boolean;
};
export type RecordOfAction = {
  checks: Reveal[];
  action: Action;
  turn: number;
  message: string;
  rolls: string[];
  damage: number;
  hit: number;
  missed: boolean;
};

export type LiveSite = {
  day: number;
  hp: number;
  programs: string[];
} & (
  { kind: "job"; file: JobFile; moves: JobMove[] } | { kind: "stadium"; file: typeof rules.stadium }
);
export type Run = {
  live?: LiveSite;
  setup: Settings;
  floor: "shop" | "reader" | Floor;
  turn: number;
  left: number;
  /** One independent stream per action that rolls. Free movement and UI can't change the dice. */
  dice: number;
  hp: number;
  rez: number;
  controlled: boolean;
  mapped: boolean;
  searched: boolean;
  fault: "backdoor" | "control" | null;
  worm: boolean;
  armor: boolean;
  sword: boolean;
  slid: boolean;
  diverted: boolean;
  exit: Exit | null;
  moves: JobMove[];
  history: RecordOfAction[];
};

function bodega() {
  const job = jobFile(generateJob(rules.jobSeed));
  const doors = placeScene(rules.site).layout.arena.environment?.interior?.connections;
  const reader = doors?.find((d) => d.zoneId === rules.reader && d.from === rules.room);
  if (
    !job ||
    job.placeKey !== rules.site ||
    !reader ||
    roomNames(rules.site)[reader.to] !== job.room ||
    rules.distance > rules.range
  )
    throw new Error("After Hours needs the shop-side stockroom reader.");
  return job;
}
let practice: JobFile | undefined;
function trial() {
  return (practice ??= bodega());
}

export function validInterfaceRank(rank: number) {
  return Number.isInteger(rank) && rank >= 1 && rank <= rules.bands.at(-1)!.through;
}

/** A disposable deck test uses the character's real Rank, independent of
 * the two selectable difficulties of the public After Hours trial. */
export function practiceRun(rank: number) {
  if (!validInterfaceRank(rank)) throw new Error("Invalid Interface rank.");
  return initialRun({ ...defaults, rank, pressure: false });
}

export function newRun(setup: Settings = defaults, live?: LiveSite): Run {
  const { rank, seed } = setup;
  if (
    (live ? !validInterfaceRank(rank) : !rules.ranks.includes(rank)) ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > rules.lastSeed
  )
    throw new Error("Invalid prototype settings.");
  return initialRun(setup, live);
}

function initialRun(setup: Settings, live?: LiveSite): Run {
  const { rank } = setup;
  return {
    setup: { ...setup },
    ...(live && { live }),
    floor: live ? "reader" : "shop",
    turn: 1,
    left: actionsFor(rank),
    dice: 0,
    hp: live?.hp ?? rules.hp,
    rez: rules.hunter.rez,
    controlled: false,
    mapped: false,
    searched: false,
    fault: null,
    worm: false,
    armor: false,
    sword: false,
    slid: false,
    diverted: false,
    exit: null,
    moves: !live
      ? [{ missionId: trial().missionId, day: 1 }]
      : live.kind === "job"
        ? live.moves
        : [],
    history: [],
  };
}

export function actionsFor(rank: number) {
  return rules.bands.find((b) => rank <= b.through)!.actions;
}

export function jobAt(run: Run) {
  // A local relay has no mission. Its effects are the actual commands that
  // reached the hardware, even if the breaker later cut the connection.
  if (run.live?.kind === "stadium") {
    const alarm = run.diverted || (!!run.exit && run.exit !== "safe");
    return {
      door: run.history.some((a) => a.action === "open"),
      lead: run.history.some((a) => a.action === "identify") ? run.live.file.intel : null,
      alarm: Number(alarm),
      mood: alarm ? "The gate crew is on alert." : "The patrol is on its usual circuit.",
      inside: false,
    };
  }
  const file = run.live?.file ?? trial();
  const job = jobNow(file, run.moves, run.live?.day ?? run.moves[0]!.day);
  return {
    target: file.the,
    door: job.past.includes("way"),
    inside: job.past.includes("eyes"),
    lead: job.learned.includes("eyes") ? file.parts.eyes.knack : null,
    alarm: job.alarm,
    mood: job.mood,
    guard: (job.guards[0]?.name ?? "Guard").split(" ")[0]!,
    left: job.left.map((o) => o.part),
    taken: job.inHand,
  };
}

export function cutoff(run: Run) {
  return run.setup.pressure ? rules.cutoff + (run.diverted ? rules.diversion : 0) : null;
}

export function remaining(run: Run) {
  const limit = cutoff(run);
  return limit === null ? null : (limit - run.turn) * actionsFor(run.setup.rank) + run.left;
}

export function online(run: Run) {
  return !run.exit && run.floor !== "shop" && run.floor !== "reader";
}

export function encountered(run: Run) {
  return run.rez > 0 && (run.floor === "aisle" || run.floor === "archive");
}

export function brainRange(run: Run) {
  const protection = run.armor ? rules.armor : 0;
  return [Math.max(0, rules.hunter.dice - protection), rules.hunter.dice * 6 - protection].join(
    "–",
  );
}

/** Both the preview and the roll use this contest. A quiet pass has no dice. */
export type Contest = { base: number; dv: number } | { base: number; opponent: number };
export function contest(run: Run, action: Action | "bite"): Contest | null {
  const rank = run.setup.rank;
  const ice = rules.hunter;
  if (run.fault === action) return null;
  switch (action) {
    case "backdoor":
      return { base: rank + (run.worm ? rules.worm : 0), dv: rules.password };
    case "control":
      return { base: rank, dv: rules.control };
    case "pathfinder":
      return { base: rank, dv: rules.pathfinder };
    case "descend":
      return run.mapped ? null : { base: rank, opponent: ice.speed };
    case "slide":
      return { base: rank, opponent: ice.perception };
    case "zap":
    case "sword":
      return { base: rank + rules[action].attack, opponent: ice.defense };
    case "bite":
      return { base: ice.attack, opponent: rank };
    default:
      return null;
  }
}

export function odds(run: Run, action: Action | "bite") {
  const check = contest(run, action);
  return check
    ? "opponent" in check
      ? opposedPercent(check.base, check.opponent)
      : checkPercent(check.base, check.dv)
    : null;
}

export const costOf = (action: Action) =>
  action === "scan" || action === "descend" || action === "pull" || action === "slip" ? 0 : 1;

/** Only actual choices are offered. A failed attempt traps the reply, so a runner
 * can always spend the next action getting through, even with a bare deck. */
export function options(run: Run): Action[] {
  const job = jobAt(run);
  if (run.exit && run.live) return [];
  if (run.exit) return run.exit === "safe" && job.lead && !job.inside ? ["slip"] : [];
  if (run.floor === "shop") return ["scan"];
  if (run.floor === "reader") return ["jack"];
  const choices: Action[] = [];
  if (run.floor === "vault") {
    choices.push("backdoor");
    if (!run.worm && !run.fault) choices.push("worm");
  }
  if (run.floor === "node") {
    choices.push(!run.controlled ? "control" : job.door ? "descend" : "open");
    if (run.controlled && run.setup.pressure && !run.diverted) choices.push("divert");
  }
  if (run.floor === "vault" || run.floor === "node") {
    if (!run.searched) choices.push("pathfinder");
  }
  if (run.floor === "aisle") {
    if (!run.sword) choices.push("sword");
    if (!run.slid) choices.push("slide");
    choices.push("zap");
  }
  if (!run.armor && run.floor !== "archive") choices.push("armor");
  if (run.floor === "archive" && !job.lead) choices.push("identify");
  return [
    ...choices.filter(
      (a) => !run.live || !["worm", "armor", "sword"].includes(a) || run.live.programs.includes(a),
    ),
    "out",
    "pull",
  ];
}
