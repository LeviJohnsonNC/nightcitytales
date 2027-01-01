import {
  goodOf,
  groundOfHome,
  lookAt,
  onTheMat,
  openAt,
  planOf,
  upTo,
  wayTo,
  type HomeRoom,
  type HomeSequence,
  type Table,
  type Spot,
} from "@/engine/homeRoom";
import type { HomeAction } from "../../homeActivity";
import type { Line } from "./exchanges";
import type { Friend } from "./guests";
import { viewFrom } from "../view";

export type WhereAtHome = "door" | "table" | "seat" | "sink" | "bed" | "room";
export type SceneGuest = { friend: Friend; by: WhereAtHome; speaking: boolean };
export type Conversation = {
  seq: number;
  people: readonly SceneGuest[];
  action?: HomeAction;
  sequence?: HomeSequence;
  table?: Table;
  lines?: Line[];
  reply?: { key: string; line: string };
  watched: (seq: number) => void;
};

// On the opening diagonal, a metre of clear floor can still put one
// person's face behind another. Prefer visible gaps when choosing a spot.
const [rx, ry] = viewFrom(0).right;
const inTheWay = (others: Spot[]) => (p: Spot) =>
  Math.max(0, ...others.map((q) => 0.8 - Math.abs((p.x - q.x) * rx + (p.y - q.y) * ry))) * 3;

/** Reopening the same scene starts near the speaker, on reachable floor. */
export function alreadyHome(home: HomeRoom, atDoor: boolean): Spot {
  const { width, depth } = planOf(home.plan);
  const mat = onTheMat(home);
  const center = wayTo(home, mat, { x: width * 0.56, y: depth * 0.46 })?.at(-1) ?? mat;
  return (atDoor && upTo(home, center, mat, [], inTheWay([mat]))?.stand) || center;
}

/** Use the player's furniture. A table in the prose can't furnish a bare
 * room, so fall back to clear floor within talking distance. */
export function sceneSpot(home: HomeRoom, by: WhereAtHome, you: Spot, taken: Spot[]): Spot | null {
  const mat = onTheMat(home);
  const free = (p: Spot) => taken.every((t) => Math.hypot(t.x - p.x, t.y - p.y) > 0.6);
  if (by === "door" && openAt(groundOfHome(home), mat) && free(mat)) return mat;
  const item = home.items.find(({ good }) => {
    if (by === "table") return good === "coffee" || good === "table" || good.endsWith("_table");
    if (by === "seat") return goodOf(good)?.cat === "seat";
    if (by === "bed") return goodOf(good)?.uses?.includes("sleep");
    return by === "sink" && good === "sink";
  });
  const beside = item && lookAt(home, mat, item.id, taken);
  if (beside) return beside.stand;
  const { width, depth } = planOf(home.plan);
  const back = wayTo(home, mat, { x: width * 0.36, y: depth * 0.7 })?.at(-1) ?? mat;
  return upTo(home, back, you, taken, inTheWay(taken))?.stand ?? (free(back) ? back : null);
}
