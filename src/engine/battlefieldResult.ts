/** Facts that survive the return to prose. Being out of combat never implies death. */
import type { EncounterState } from "./encounter";
import type { Arena, Point } from "./battlefield";
import { coverStatuses, type CoverDamage } from "./cover";

/** A combat removal is not a death unless its saved reason explicitly says so. */
export function combatantDisposition(
  defeated: boolean,
  exitReason?: "dead" | "withdrawn",
): "present" | "dead" | "withdrawn" | "out_of_fight" {
  return defeated ? (exitReason ?? "out_of_fight") : "present";
}

type BattlefieldInput = {
  state: EncounterState;
  /** The door the player chose to leave by, when the fight had one to offer. */
  leftBy?: string | undefined;
  arena: Arena;
  cover: CoverDamage;
  data: Record<
    string,
    {
      key: string;
      position: Point;
      exitReason?: "dead" | "withdrawn";
      /** How it was left with somebody who is out of it on their own two feet. */
      contactOutcome?: string;
    }
  >;
};

export function battlefieldResult(input: BattlefieldInput) {
  return {
    version: 1,
    battlefield: input.arena.label,
    ...(input.leftBy ? { leftBy: input.leftBy } : {}),
    actors: Object.values(input.state.combatants).map((actor) => ({
      id: actor.id,
      entityId: input.data[actor.id]?.key ?? actor.id,
      name: actor.name,
      side: actor.side,
      isPlayer: actor.isPlayer,
      hp: actor.hp,
      woundState: actor.woundState,
      position: input.data[actor.id]?.position ?? null,
      disposition: combatantDisposition(actor.defeated, input.data[actor.id]?.exitReason),
      ...(input.data[actor.id]?.contactOutcome === "surrendered" && { gaveUp: true }),
    })),
    objects: coverStatuses(input.arena, input.cover).map((cover) => ({
      id: cover.piece.id,
      name: cover.piece.label,
      hp: cover.hp,
      hpMax: cover.hpMax,
      destroyed: cover.destroyed,
    })),
  };
}

type BattlefieldResult = ReturnType<typeof battlefieldResult>;
type ResultActor = Pick<
  BattlefieldResult["actors"][number],
  "entityId" | "name" | "isPlayer" | "hp" | "woundState" | "disposition"
> & { side?: string };
type ResultObject = Pick<
  BattlefieldResult["objects"][number],
  "name" | "hp" | "hpMax" | "destroyed"
>;

export function battlefieldResultText(result: {
  battlefield: string;
  leftBy?: string;
  actors: ResultActor[];
  objects: ResultObject[];
}): string {
  const actors = result.actors.flatMap((actor) => {
    const { name, disposition, hp, woundState, isPlayer, entityId } = actor;
    if (isPlayer && result.leftBy)
      return ["You got out by the " + result.leftBy.toLowerCase() + "."];
    if (result.leftBy && actor.side === "hostile" && disposition === "present")
      return [name + " was still standing when you left."];
    if (disposition === "dead") return [`${name} is dead.`];
    // Nobody asks after a stranger who was not touched.
    if (entityId.startsWith("crowd_") && woundState === "none") return [];
    if (disposition === "withdrawn") return [`${name} has withdrawn.`];
    if (disposition === "out_of_fight") return [`${name} is out of the fight.`];
    return [
      `${name} remains here at ${hp} HP${woundState === "mortal" ? ", mortally wounded" : ""}.`,
    ];
  });
  const objects = result.objects
    .filter((o) => o.hp < o.hpMax)
    .map((o) => `${o.name} is ${o.destroyed ? "destroyed" : "damaged"}.`);
  return [`The fight at ${result.battlefield} is over.`, ...actors, ...objects].join(" ");
}
