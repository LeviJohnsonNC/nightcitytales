import { EXTRACTION_CONTACT, extractionStatus, type ExtractionOutcome } from "./officeExtraction";
import { GARAGE_MECHANIC, GARAGE_REPAIR_ROUNDS, type GarageOutcome } from "./garageHoldout";
import {
  rescueResult,
  rescueSummary,
  type EvacuationLayout,
  type EvacuationResult,
} from "./evacuation";
import type { EvidenceLayout } from "./evidenceObjective";
import { samePoint } from "./grid";
import type { ManifestOutcome } from "./warehouseManifest";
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

export function battlefieldResult(input: {
  state: EncounterState;
  evacuation?: EvacuationLayout | undefined;
  evidence?: EvidenceLayout | undefined;
  arena: Arena;
  cover: CoverDamage;
  data: Record<
    string,
    {
      key: string;
      position: Point;
      exitReason?: "dead" | "withdrawn";
      manifestTakenRound?: number;
      evidenceTakenRound?: number;
      officeSecurityDoorClosed?: true;
      safeRound?: number;
      evacuationDecoy?: import("./evacuationOpposition").EvacuationDecoy;
      intercept?: import("./evacuationOpposition").Intercept;
      garageEscaped?: true;
      escortFollowing?: true;
      garageRepairRounds?: number;
    }
  >;
}) {
  const player = Object.values(input.state.combatants).find((actor) => actor.isPlayer);
  const rescue = input.evacuation && rescueResult(input.evacuation, input.state, input.data);
  const pickedUp = player ? (input.data[player.id]?.manifestTakenRound ?? null) : null;
  const layout = input.arena.environment?.manifest;
  const item = layout?.item;
  const position = player && input.data[player.id]?.position;
  const runner = player && input.data[player.id];
  const evidence =
    input.evidence && runner
      ? {
          takenRound: runner.evidenceTakenRound ?? null,
          doorClosed: runner.officeSecurityDoorClosed === true,
          leftVia:
            input.state.status === "resolved" && runner.evidenceTakenRound
              ? (input.evidence.exits.find((e) =>
                  e.squares.some((p) => samePoint(p, runner.position)),
                )?.label ?? null)
              : null,
        }
      : null;
  const escaped = !item || (position && layout?.exit.some((point) => samePoint(point, position)));
  const manifest: ManifestOutcome | null = !layout
    ? null
    : input.state.status === "resolved"
      ? pickedUp && escaped
        ? "delivered"
        : "withdrew"
      : input.state.status === "friendlies_lost"
        ? "defeated"
        : null;
  const repairRounds = player ? (input.data[player.id]?.garageRepairRounds ?? 0) : 0;
  const garage: GarageOutcome | null = !input.arena.environment?.garageHoldout
    ? null
    : input.state.status === "friendlies_lost"
      ? "defeated"
      : input.state.status === "resolved"
        ? player && input.data[player.id]?.garageEscaped && repairRounds >= GARAGE_REPAIR_ROUNDS
          ? "escaped"
          : "withdrew"
        : null;
  const extractionLayout = input.arena.environment?.extraction;
  const escort = extractionLayout && extractionStatus(extractionLayout, input.state, input.data);
  const extraction: ExtractionOutcome | null =
    !escort || input.state.status === "active"
      ? null
      : input.state.status === "friendlies_lost"
        ? "defeated"
        : escort.canLeaveTogether
          ? "escaped"
          : "withdrew";
  return {
    version: 1,
    ...(rescue ? { rescue } : {}),
    ...(evidence ? { evidence } : {}),
    ...(extraction && escort
      ? { extraction: { outcome: extraction, contact: escort.contact.name } }
      : {}),
    ...(garage ? { garage: { outcome: garage, repairRounds } } : {}),
    ...(manifest ? { manifest: { outcome: manifest, pickedUp, ...(item ? { item } : {}) } } : {}),
    battlefield: input.arena.label,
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
>;
type ResultObject = Pick<
  BattlefieldResult["objects"][number],
  "name" | "hp" | "hpMax" | "destroyed"
>;

export function battlefieldResultText(result: {
  battlefield: string;
  rescue?: EvacuationResult;
  evidence?: NonNullable<BattlefieldResult["evidence"]>;
  manifest?: { outcome: ManifestOutcome; item?: string };
  garage?: { outcome: GarageOutcome };
  extraction?: { outcome: ExtractionOutcome; contact: string };
  actors: ResultActor[];
  objects: ResultObject[];
}): string {
  const garage = result.garage?.outcome;
  const item = result.manifest?.item;
  const extraction = result.extraction;
  const actors = result.actors.flatMap((actor) => {
    const { name, disposition, hp, woundState, isPlayer, entityId } = actor;
    if (isPlayer && result.rescue?.leftVia) return [];
    const safe = result.rescue?.crew.find((c) => c.id === entityId)?.safe;
    if (safe) return [name + " reached " + safe.via + " in round " + safe.round + "."];
    if (isPlayer && result.evidence?.leftVia) return [];
    if (disposition === "dead") return [`${name} is dead.`];
    if (disposition === "withdrawn") return [`${name} has withdrawn.`];
    if (disposition === "out_of_fight") return [`${name} is out of the fight.`];
    if (
      extraction &&
      ((isPlayer && extraction.outcome !== "defeated") ||
        (entityId === EXTRACTION_CONTACT && extraction.outcome === "escaped"))
    )
      return [];
    // The objective line accounts for the people who left the garage.
    if (
      (isPlayer &&
        (garage === "escaped" ||
          garage === "withdrew" ||
          (result.manifest && result.manifest.outcome !== "defeated"))) ||
      (garage === "escaped" && entityId === GARAGE_MECHANIC)
    )
      return [];
    return [
      `${name} remains here at ${hp} HP${woundState === "mortal" ? ", mortally wounded" : ""}.`,
    ];
  });
  const objects = result.objects
    .filter((o) => o.hp < o.hpMax)
    .map((o) => `${o.name} is ${o.destroyed ? "destroyed" : "damaged"}.`);
  const objective =
    result.manifest &&
    {
      delivered: item
        ? `You got out with ${item}.`
        : "You brought the manifest out through the loading door.",
      withdrew: item ? `You left without ${item}.` : "You left the warehouse without the manifest.",
      defeated: item ? `The guard kept ${item}.` : "The depot kept the manifest.",
    }[result.manifest.outcome];
  const holdout =
    result.garage &&
    {
      escaped: "Inez got the engine running and drove out with you.",
      withdrew: "You left the garage without Inez.",
      defeated: "The raid stopped your escape from the garage.",
    }[result.garage.outcome];
  const escort =
    extraction &&
    {
      escaped: `You got out with ${extraction.contact}.`,
      withdrew: `You left without ${extraction.contact}.`,
      defeated: `You could not get ${extraction.contact} out.`,
    }[extraction.outcome];
  return [
    result.rescue
      ? rescueSummary(result.rescue)
      : result.evidence?.leftVia
        ? `You got out with the signed file via ${result.evidence.leftVia}.`
        : (escort ?? objective ?? holdout ?? `The fight at ${result.battlefield} is over.`),
    ...actors,
    ...objects,
  ].join(" ");
}
