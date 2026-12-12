import type { Arena, Point } from "./battlefield";
import { rectContains } from "./battlefield";
import { shotObstacles, type CoverDamage } from "./cover";
import {
  besideGridRect,
  centreOf,
  pathTo,
  reachableTiles,
  samePoint,
  tileKey,
  tileOf,
} from "./grid";
import { LAST_CALL_CREW, LAST_CALL_SITES } from "./missions/lastCall";
import type { AuthoredScene } from "./authoredScene";
import type { SceneContext } from "./sceneFacts";

export const SIGNALS = ["primary", "secondary", "split"] as const;
export type Signal = (typeof SIGNALS)[number];
export type EvacuationCommand = Signal | "depart";
export function isSignal(v: unknown): v is Signal {
  return SIGNALS.some((s) => s === v);
}
export type EvacuationLayout = ReturnType<typeof bindEvacuation>;

export function onSquare(points: Point[], at: Point) {
  return points.some((p) => samePoint(at, p));
}

/** Derive assembly areas from the actual frozen door openings or roadside pickup lanes. */
export function bindEvacuation(arena: Arena, objects: SceneContext["objects"]) {
  const env = arena.environment;
  const site = LAST_CALL_SITES.find((s) => s.recipe === env?.recipe);
  const station = objects.find((o) => o.id === "relay");
  if (!env || !site || !station) throw new Error("Missing evacuation venue.");
  const floor = [
    ...reachableTiles({
      arena,
      from: tileOf(arena, arena.playerStart),
      cover: {},
      occupied: [],
      allowance: Infinity,
    }).values(),
  ].map(({ tile }) => centreOf(tile));
  const props = arena.cover?.filter((c) => station.coverIds.includes(c.id));
  const controls = floor.filter((p) => props?.some((c) => besideGridRect(p, c.rect)));
  const exits = site.exits.map((label, i) => {
    const opening = env.interior?.connections.find(
      (c) =>
        c.to === "outside" &&
        (i === 0
          ? c.from === "reception"
          : site.recipe === "nightclub"
            ? c.from === "service"
            : c.from === "staging" || c.from === "work"),
    );
    const doorway = env.zones.find((z) => z.id === opening?.zoneId);
    const squares = floor.filter((p) =>
      site.recipe === "intersection"
        ? p.x === (i === 0 ? 1 : arena.extent.width - 1) &&
          env.zones.some((z) => z.kind === "road" && rectContains(z.rect, p))
        : !!doorway && rectContains(doorway.rect, p),
    );
    return { label, squares };
  });
  if (!controls.length || exits.some((e) => !e.squares.length))
    throw new Error("No usable evacuation route.");
  return { station: site.station, controls, exits };
}

export function readEvacuation(
  raw: unknown,
  scene: AuthoredScene,
  objects: SceneContext["objects"],
) {
  const layout = bindEvacuation(scene.layout.arena, objects);
  const saved = raw as Partial<EvacuationLayout> | null;
  const match = (points: Point[], other: unknown) =>
    Array.isArray(other) &&
    points.length === other.length &&
    points.every((p, i) => other[i] && samePoint(p, other[i]));
  if (
    !LAST_CALL_CREW.every((person) =>
      scene.actors.some(
        (a) => a.id === person.id && a.name === person.name && a.side === "neutral",
      ),
    ) ||
    saved?.station !== layout.station ||
    !match(layout.controls, saved.controls) ||
    !Array.isArray(saved.exits) ||
    saved.exits.length !== layout.exits.length ||
    layout.exits.some(
      (e, i) => saved.exits?.[i]?.label !== e.label || !match(e.squares, saved.exits[i]?.squares),
    )
  )
    throw new Error("Invalid saved evacuation.");
  return layout;
}

export function evacuationExit(layout: EvacuationLayout, at: Point) {
  return layout.exits.find((e) => onSquare(e.squares, at));
}

/** Map previews and actual neutral turns use the same search. A pinned crew member
 * waits. Only the relay grants permission to switch exits independently. */
export function evacuationPath(input: {
  arena: Arena;
  cover: CoverDamage;
  from: Point;
  occupied: Point[];
  allowance: number;
  layout: EvacuationLayout;
  signal: Signal;
  /** The enforcer is physically holding this pickup. Split can still use the other. */
  contested?: Exclude<Signal, "split">;
  hostiles: Point[];
}) {
  const { arena, cover, from, layout, signal, hostiles, allowance } = input;
  const field = reachableTiles({
    arena,
    cover,
    from: tileOf(arena, from),
    occupied: input.occupied,
    allowance: Infinity,
  });
  const choices = layout.exits
    .flatMap((exit, i) =>
      input.contested !== SIGNALS[i] && (signal === "split" || signal === SIGNALS[i])
        ? exit.squares.flatMap((p) => {
            const goal = field.get(tileKey(tileOf(arena, p)));
            return goal ? [{ exit, goal }] : [];
          })
        : [],
    )
    .sort((a, b) => a.goal.cost - b.goal.cost);
  const best = choices[0];
  if (!best) return null;
  const tiles = pathTo(field, best.goal.tile) ?? [tileOf(arena, from)];
  const full = tiles.map(centreOf);
  const path = tiles.filter((tile) => field.get(tileKey(tile))!.cost <= allowance).map(centreOf);
  const stop = path.at(-1) ?? from;
  return {
    full,
    path,
    stop,
    label: best.exit.label,
    cost: best.goal.cost,
    arrives: best.goal.cost <= allowance,
    exposed: hostiles.some((at) => shotObstacles(arena, at, stop, cover).length === 0),
  };
}

export function signalRefusal(
  layout: EvacuationLayout,
  at: Point,
  active: Signal | undefined,
  next: Signal,
  canAct: boolean,
  actionReady: boolean,
) {
  if (!canAct) return "Wait for your turn.";
  if (next === active) return "Already on the radio.";
  if (!actionReady) return "Action spent.";
  if (next === "split" && !onSquare(layout.controls, at))
    return "Reach the " + layout.station + " first.";
  return null;
}

export function signalIntent(layout: EvacuationLayout, input: string): Signal | null {
  const text = input
    .trim()
    .toLowerCase()
    .replace(/^i /, "")
    .replace(/[.!]+$/, "");
  if (text === "split the crew") return "split";
  const index = layout.exits.findIndex((e) => text === "send the crew to " + e.label.toLowerCase());
  return index < 0 ? null : SIGNALS[index]!;
}

type CrewState = {
  key: string;
  position: Point;
  safeRound?: number;
  exitReason?: "dead" | "withdrawn";
};
type CrewActor = { id: string; hp: number; defeated: boolean; side: string };
export function crewStatus(
  layout: EvacuationLayout,
  actors: CrewActor[],
  data: Record<string, CrewState>,
) {
  return LAST_CALL_CREW.map((person) => {
    const actor = actors.find((a) => a.side === "neutral" && data[a.id]?.key === person.id);
    const row = actor && data[actor.id];
    const exit = row && evacuationExit(layout, row.position);
    const safe =
      actor?.defeated && actor.hp > 0 && row?.exitReason === "withdrawn" && row.safeRound && exit
        ? { round: row.safeRound, via: exit.label }
        : null;
    return { ...person, actorId: actor?.id, safe };
  });
}
export type EvacuationResult = {
  outcome: "escaped" | "withdrew" | "defeated";
  leftVia: string | null;
  crew: { id: string; name: string; safe: { round: number; via: string } | null }[];
};
export function rescueResult(
  layout: EvacuationLayout,
  state: import("./encounter").EncounterState,
  data: Record<string, CrewState>,
): EvacuationResult | null {
  if (state.status === "active") return null;
  const actors = Object.values(state.combatants);
  const crew = crewStatus(layout, actors, data).map(({ id, name, safe }) => ({ id, name, safe }));
  const player = actors.find((a) => a.isPlayer);
  const pos = player && data[player.id]?.position;
  const leftVia =
    state.status === "resolved" && player && player.hp > 0 && !player.defeated && pos
      ? (evacuationExit(layout, pos)?.label ?? null)
      : null;
  return {
    crew,
    leftVia,
    outcome: !leftVia ? "defeated" : crew.every((c) => c.safe) ? "escaped" : "withdrew",
  };
}
export function rescueSummary(result: EvacuationResult) {
  const count = result.crew.filter((c) => c.safe).length;
  return (
    (result.leftVia ? "You left via " + result.leftVia + ". " : "The rescue ended. ") +
    count +
    " of " +
    result.crew.length +
    " crew safe."
  );
}
