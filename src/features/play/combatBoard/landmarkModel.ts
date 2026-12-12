import {
  combatantDisposition,
  TILE_METRES,
  type Point,
  type Rect,
  type SceneContext,
} from "@/engine";
import { dispositionLabel } from "../combatDisposition";
import type { BoardActor, BoardArena, BoardCover } from "./boardTypes";

export type Landmark = {
  id: string;
  label: string;
  kind: "person" | "object" | "entrance";
  detail: string;
  areas: Rect[];
};
const square = ({ x, y }: Point) => ({
  x: x - TILE_METRES / 2,
  y: y - TILE_METRES / 2,
  width: TILE_METRES,
  height: TILE_METRES,
});

/** People move. Their opening relationship is never a claim about where they are now. */
export function sceneLandmarks(
  context: SceneContext | undefined,
  arena: BoardArena,
  actors: BoardActor[],
  cover: BoardCover[],
): Landmark[] {
  if (
    !context ||
    (!context.objects.length && !context.entrances.length && !context.facts.relationships.length)
  )
    return [];
  const result: Landmark[] = [];
  for (const { id, coverIds } of context.objects) {
    const sections = cover.filter((c) => coverIds.includes(c.piece.id));
    result.push({
      id,
      kind: "object",
      label: context.facts.objects.find((o) => o.id === id)!.label,
      detail: sections.length
        ? sections.map((c) => (c.destroyed ? "Destroyed" : `${c.hp}/${c.hpMax} HP`)).join(" · ")
        : "Scenery",
      areas: arena.cover!.filter((piece) => coverIds.includes(piece.id)).map((piece) => piece.rect),
    });
  }
  const env = arena.environment!;
  for (const { id, targetId } of context.entrances) {
    const outside = env.entrances?.find((entry) => entry.id === targetId);
    const inside = env.zones.find((zone) => zone.id === targetId);
    if (!outside && !inside) continue;
    result.push({
      id,
      kind: "entrance",
      label: context.facts.entrances.find((e) => e.id === id)!.label,
      detail: outside ? "Closed frontage" : "Open doorway",
      areas: [outside ? square(outside.position) : inside!.rect],
    });
  }
  for (const { id, name } of context.facts.entities) {
    const person = actors.find(({ data }) => data.key === id);
    if (!person) continue;
    const { actor, data } = person;
    const disposition = combatantDisposition(actor.defeated, data.exitReason);
    result.push({
      id,
      label: name,
      kind: "person",
      detail: data.safeRound
        ? "Safe · R" + data.safeRound
        : disposition !== "present"
          ? dispositionLabel(disposition)
          : actor.side === "hostile"
            ? "Hostile"
            : actor.side === "neutral"
              ? "Neutral"
              : "Ally",
      areas: disposition === "withdrawn" ? [] : [square(data.position)],
    });
  }
  return result;
}

export function landmarkCenter(place: Landmark) {
  const left = Math.min(...place.areas.map((r) => r.x));
  const right = Math.max(...place.areas.map((r) => r.x + r.width));
  const top = Math.min(...place.areas.map((r) => r.y));
  const bottom = Math.max(...place.areas.map((r) => r.y + r.height));
  return { x: (left + right) / 2, y: (top + bottom) / 2 };
}
