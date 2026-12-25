/** What people with no part in a fight do when one starts beside them.
 *
 * Some run for the nearest door, some get out of sight, some freeze for a moment and
 * then run. Which one somebody is comes from who they are, so it is the same if the
 * fight is loaded again. The shares are life-fight.json, a house rule. Pure. */
import data from "@/data/rules/life-fight.json";
import type { Arena, Point } from "./battlefield";
import { shotObstacles, type CoverDamage } from "./cover";
import { counted, isExtra } from "./lifeFight";
import { centreOf, pathTo, reachableTiles, tileOf, type Tile } from "./grid";
import { openWaysOut } from "./waysOut";

export const BYSTANDER_MOODS = ["run", "hide", "freeze"] as const;
export type BystanderMood = (typeof BYSTANDER_MOODS)[number];

export function bystanderMood(who: string): BystanderMood {
  let n = 7;
  for (const c of who) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const { run, hide, freeze } = data.bystanders;
  const roll = ((n ^ (n >>> 7)) >>> 0) % (run + hide + freeze);
  return roll < run ? "run" : roll < run + hide ? "hide" : "freeze";
}

/** The squares somebody can leave from: at a street door, on the edge of the street, or
 * wherever open ground carries on. */
export function leavesBy(arena: Arena): (at: Point) => boolean {
  const { environment, extent } = arena;
  const doors = (environment?.interior?.connections ?? []).flatMap((c) =>
    c.to === "outside" ? (environment!.zones.find((z) => z.id === c.zoneId)?.rect ?? []) : [],
  );
  if (doors.length)
    return (at) =>
      doors.some((r) => at.x > r.x && at.x < r.x + r.width && at.y > r.y && at.y < r.y + r.height);
  const open = openWaysOut(arena);
  if (open) return open.at;
  return (at) => Math.min(at.x, at.y, extent.width - at.x, extent.height - at.y) <= 1;
}

export type BystanderStep = {
  did: "ran" | "hid" | "froze" | "stayed";
  /** The way they went, where they stood first. One square long when they did not move. */
  path: Point[];
  /** They are out of the building, and out of the fight. */
  out: boolean;
};

/** One bystander's turn. */
export function bystanderStep(input: {
  arena: Arena;
  cover: CoverDamage;
  who: string;
  at: Point;
  /** Squares, not metres. */
  squares: number;
  round: number;
  occupied: Point[];
  /** Everybody with a weapon out, the player among them. */
  fighters: Point[];
}): BystanderStep {
  const { arena, cover, at, squares, fighters } = input;
  const from = tileOf(arena, at);
  const still = (did: BystanderStep["did"]): BystanderStep => ({ did, path: [at], out: false });
  const mood = bystanderMood(input.who);
  if (mood === "freeze" && input.round < 2) return still("froze");

  const field = reachableTiles({ arena, cover, from, allowance: 1000, occupied: input.occupied });
  const walk = (to: Tile) => (pathTo(field, to) ?? []).map(centreOf);
  if (mood !== "hide") {
    const isOut = leavesBy(arena);
    const exit = [...field.values()]
      .filter(({ tile }) => isOut(centreOf(tile)))
      .sort((a, b) => a.cost - b.cost)[0];
    if (exit) {
      // As far along the way there as their legs take them this round.
      const whole = pathTo(field, exit.tile) ?? [];
      const path = whole.filter((t) => (field.get(`${t.col},${t.row}`)?.cost ?? 0) <= squares);
      return { did: "ran", path: path.map(centreOf), out: path.length === whole.length };
    }
  }
  const unseen = (p: Point) => fighters.every((f) => shotObstacles(arena, f, p, cover).length > 0);
  if (unseen(at)) return still("stayed");
  const near = [...field.values()]
    .filter(({ cost }) => cost > 0 && cost <= squares)
    .sort((a, b) => a.cost - b.cost);
  const spot = near.find(({ tile }) => unseen(centreOf(tile)));
  return spot ? { did: "hid", path: walk(spot.tile), out: false } : still("stayed");
}

/** What the room did this round, for the log. Strangers are counted, never listed. */
export function crowdLine(
  moved: { key: string; name: string; did: BystanderStep["did"]; out: boolean }[],
): string {
  const say = (did: "ran" | "hid" | "froze", one: string, many: string) => {
    const all = moved.filter((m) => m.did === did && !m.out);
    if (!all.length) return "";
    const list = counted(all.map((m) => ({ id: m.key, name: m.name })));
    return `${list[0]!.toUpperCase()}${list.slice(1)} ${all.length === 1 ? one : many}.`;
  };
  const out = moved.filter((m) => m.out && !isExtra(m.key)).map((m) => `${m.name} gets out.`);
  return [
    say("froze", "freezes", "freeze"),
    say("ran", "runs for the way out", "run for the way out"),
    say("hid", "gets down out of sight", "get down out of sight"),
    ...out,
  ]
    .filter(Boolean)
    .join(" ");
}
