import { EXTRACTION_CONTACT, extractionStatus, type ExtractionOutcome } from "./officeExtraction";
import { GARAGE_MECHANIC, GARAGE_REPAIR_ROUNDS, type GarageOutcome } from "./garageHoldout";
import {
  rescueResult,
  rescueSummary,
  type EvacuationLayout,
  type EvacuationResult,
} from "./evacuation";
import type { EvidenceLayout } from "./evidenceObjective";
import {
  asksWithdrawal,
  DISPATCH_MOVES,
  dispatchExitLabel,
  type DispatchMove,
  type DispatchState,
  type DispatchAttempt,
} from "./dispatch";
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

/** Store outcomes, not the plan, dice or list of everyone who could have heard it. */
export type DispatchReport = {
  actions: (Pick<DispatchAttempt, "round" | "success" | "exit"> & {
    move: DispatchMove;
    responders?: string[];
    /** A witness can see the exchange without ever taking a turn. */
    unseen?: true;
  })[];
  escaped?: NonNullable<DispatchState["escaped"]>;
};

type BattlefieldInput = {
  state: EncounterState;
  /** The door the player chose to leave by, when the fight had one to offer. */
  leftBy?: string | undefined;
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
      dispatch?: DispatchState;
      dispatchResponded?: DispatchMove[];
      officeSecurityDoorClosed?: true;
      safeRound?: number;
      evacuationDecoy?: import("./evacuationOpposition").EvacuationDecoy;
      intercept?: import("./evacuationOpposition").Intercept;
      garageEscaped?: true;
      escortFollowing?: true;
      garageRepairRounds?: number;
    }
  >;
};

function evidenceResult(
  { state, data }: BattlefieldInput,
  layout: EvidenceLayout,
  runner: BattlefieldInput["data"][string],
) {
  const actors = Object.values(state.combatants);
  const carrier = actors.find((a) => a.side === "neutral" && data[a.id]?.key === "dispatcher");
  const dispatch = runner.dispatch;
  const handoff = dispatch?.handoff;
  const escape = dispatch?.escaped;
  const courier = carrier && data[carrier.id];
  // The dispatcher can flee without the file. Only count an actual handoff
  // and a living carrier at the recorded exit, or a victory with them inside.
  const carrying = handoff?.success && carrier && carrier.hp > 0;
  const escaped =
    carrying &&
    escape &&
    escape.round >= handoff.round &&
    carrier.defeated &&
    courier?.exitReason === "withdrawn" &&
    layout.exits.some(
      (e) =>
        e.label === dispatchExitLabel(escape.exit) &&
        e.squares.some((p) => samePoint(p, courier.position)),
    )
      ? escape
      : null;
  const recovered = carrying && state.status === "friendlies_won" && !carrier.defeated;
  const takenRound = handoff?.success
    ? escaped || recovered
      ? handoff.round
      : null
    : (runner.evidenceTakenRound ?? null);
  const actions: DispatchReport["actions"] = [];
  for (const move of DISPATCH_MOVES) {
    const attempt = dispatch?.[move];
    if (!attempt) continue;
    const responders = actors.flatMap((a) => {
      const guard = data[a.id];
      return attempt.success &&
        a.side === "hostile" &&
        (!asksWithdrawal(move) ||
          (attempt.observers.length === 1 && a.defeated && guard?.exitReason === "withdrawn")) &&
        (move === "chime" || attempt.observers.includes(a.id)) &&
        guard?.dispatchResponded?.includes(move)
        ? [guard.key]
        : [];
    });
    actions.push({
      move,
      round: attempt.round,
      success: attempt.success,
      ...(attempt.exit ? { exit: attempt.exit } : {}),
      ...(responders.length ? { responders } : {}),
      ...(move === "handoff" && attempt.success && !attempt.observers.length
        ? { unseen: true as const }
        : {}),
    });
  }
  const report: DispatchReport = {
    actions: actions.sort((a, b) => a.round - b.round),
    ...(escaped ? { escaped } : {}),
  };
  return {
    takenRound,
    doorClosed: runner.officeSecurityDoorClosed === true,
    leftVia:
      state.status === "resolved" && takenRound
        ? (layout.exits.find((e) => e.squares.some((p) => samePoint(p, runner.position)))?.label ??
          null)
        : null,
    ...(actions.length ? { dispatch: report } : {}),
  };
}

export function battlefieldResult(input: BattlefieldInput) {
  const player = Object.values(input.state.combatants).find((actor) => actor.isPlayer);
  const rescue = input.evacuation && rescueResult(input.evacuation, input.state, input.data);
  const pickedUp = player ? (input.data[player.id]?.manifestTakenRound ?? null) : null;
  const layout = input.arena.environment?.manifest;
  const item = layout?.item;
  const position = player && input.data[player.id]?.position;
  const runner = player && input.data[player.id];
  const evidence = input.evidence && runner ? evidenceResult(input, input.evidence, runner) : null;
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

/** A successful roll and a guard actually spending a turn on it are distinct
 * facts. Use the saved exits, not the one requested at the transfer desk. */
export function dispatchDebrief(file: BattlefieldResult["evidence"], actors: ResultActor[]) {
  if (!file?.dispatch) return null;
  const { actions, escaped } = file.dispatch;
  const carrier = actors.find((a) => a.entityId === "dispatcher" && !a.isPlayer);
  const name = carrier?.name ?? "The dispatcher";
  const handoff = actions.find((a) => a.move === "handoff" && a.success);
  const transfer = escaped
    ? `${name} got the signed file out via ${dispatchExitLabel(escaped.exit)} in round ${escaped.round}.`
    : handoff
      ? file.takenRound
        ? `You recovered the signed file from ${name} after the fight.`
        : `${name} took the signed file. No confirmed exit.`
      : null;
  const headline = transfer
    ? transfer + (file.leftVia ? ` You left via ${file.leftVia}.` : "")
    : file.leftVia
      ? `You secured the signed file in round ${file.takenRound} and left via ${file.leftVia}.`
      : file.takenRound
        ? `You secured the signed file in round ${file.takenRound}.`
        : "The signed file stayed at the desk.";

  const moments = actions.map(({ move, round, success, exit, responders, unseen }) => {
    const destination = exit && dispatchExitLabel(exit);
    const guards = actors
      .filter((a) => !a.isPlayer && responders?.includes(a.entityId))
      .map((a) => a.name);
    const who =
      guards.length < 2 ? guards[0] : guards.slice(0, -1).join(", ") + " and " + guards.at(-1);
    const text = {
      alibi: !success
        ? "The alibi fell apart."
        : who
          ? `${who} turned attention from ${name} to you.`
          : `Your story covered for ${name}.`,
      rift: !success
        ? "Your insinuation fell flat."
        : who
          ? `${who} stopped to challenge a partner.`
          : "You sowed suspicion inside the crew.",
      lead: !success
        ? "Your tip went nowhere."
        : who
          ? `${who} went after your false lead toward ${destination}.`
          : `You sold a false lead toward ${destination}.`,
      sign: !success
        ? "The dispatcher refused your signature."
        : who
          ? `You signed out the original while ${who} checked the register.`
          : "You signed for the original in your own name.",
      report: !success
        ? "They called your bluff."
        : who
          ? `Your staged report kept ${who} listening.`
          : "You sold the fake call.",
      chime: !success
        ? "The door panel stayed silent."
        : who
          ? `The door chime caught ${who} crossing.`
          : "You armed the security door chime.",
      pocket: success
        ? `${name} slipped you the signed original under the desk.`
        : "The quiet transfer fell through.",
      talk: !success
        ? "The guards cut you off."
        : who
          ? `You kept ${who} talking through a critical moment.`
          : "You got their attention.",
      scatter: !success
        ? "The paperwork stayed put."
        : who
          ? `${who} looked down as the papers scattered.`
          : "You swept loose papers off the desk.",
      inspect: !success
        ? "The inspection story fell apart."
        : who
          ? `${who} stood down for your surprise inspection.`
          : "The inspection story landed.",
      doubt: !success
        ? "Your warning fell on deaf ears."
        : who
          ? `${who} reconsidered the job after your warning.`
          : "You planted the idea of a setup.",
      reinforcements: !success
        ? "Nobody believed help was coming."
        : who
          ? `Your false warning sent ${who} to check ${destination}.`
          : `You claimed help was coming through ${destination}.`,
      signal: success
        ? `${name} agreed to wait for your signal.`
        : `${name} wouldn’t promise to wait.`,
      verify: !success
        ? "The guard refused to sign off on the chain of custody."
        : who
          ? `The chain of custody checked out. ${who} stood down.`
          : "The chain of custody checked out.",
      handoff: !success
        ? `${name} backed away from the handoff.`
        : who
          ? `${who} spotted the handoff to ${name}.`
          : unseen
            ? `You passed the original to ${name} unseen.`
            : `${name} agreed to try ${destination}.`,
      bluff: !success
        ? "The empty folder fooled nobody."
        : who
          ? `${who} went after the empty folder toward ${destination}.`
          : `You waved the empty folder and called out ${destination}.`,
      intercom: !success
        ? `One click. The intercom at ${destination} stayed silent.`
        : who
          ? `Your page drew ${who} toward ${destination}.`
          : `Your false page rang out at ${destination}.`,
      blackout: success
        ? "Under emergency lights, the paperwork was hard to identify."
        : "The office lights stayed on.",
      conceal: success
        ? "You hid the original in a plain sleeve."
        : "The sleeve snagged. The original stayed in sight.",
      read: success ? "You picked up the guards’ tells." : "You couldn’t read the guards.",
      noise: !success
        ? "A clatter. Nobody turned."
        : who
          ? `${who} turned toward the crash.`
          : "Your crash echoed through the office.",
    }[move];
    return { move, round, text, reaction: guards.length > 0 && move !== "handoff" };
  });
  const stoodDown = actions.find((a) => asksWithdrawal(a.move) && a.success)?.responders?.[0];
  const highlight =
    moments.find((line) => asksWithdrawal(line.move) && line.reaction) ??
    moments.find((line) => line.reaction) ??
    moments.at(-1);
  return { headline, moments, highlight, stoodDown };
}

export function battlefieldResultText(result: {
  battlefield: string;
  rescue?: EvacuationResult;
  evidence?: NonNullable<BattlefieldResult["evidence"]>;
  manifest?: { outcome: ManifestOutcome; item?: string };
  garage?: { outcome: GarageOutcome };
  extraction?: { outcome: ExtractionOutcome; contact: string };
  leftBy?: string;
  actors: ResultActor[];
  objects: ResultObject[];
}): string {
  const garage = result.garage?.outcome;
  const item = result.manifest?.item;
  const extraction = result.extraction;
  const dispatch = dispatchDebrief(result.evidence, result.actors);
  const actors = result.actors.flatMap((actor) => {
    const { name, disposition, hp, woundState, isPlayer, entityId } = actor;
    if (isPlayer && result.rescue?.leftVia) return [];
    const safe = result.rescue?.crew.find((c) => c.id === entityId)?.safe;
    if (safe) return [name + " reached " + safe.via + " in round " + safe.round + "."];
    if (isPlayer && result.evidence?.leftVia) return [];
    if (entityId === "dispatcher" && result.evidence?.dispatch?.escaped) return [];
    if (entityId === dispatch?.stoodDown && disposition === "withdrawn") return [];
    if (isPlayer && result.leftBy)
      return ["You got out by the " + result.leftBy.toLowerCase() + "."];
    if (result.leftBy && actor.side === "hostile" && disposition === "present")
      return [name + " was still standing when you left."];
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
    // Nobody asks after a stranger who was not touched.
    if (entityId.startsWith("crowd_") && woundState === "none") return [];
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
      : dispatch
        ? dispatch.headline
        : result.evidence?.leftVia
          ? `You got out with the signed file via ${result.evidence.leftVia}.`
          : (escort ?? objective ?? holdout ?? `The fight at ${result.battlefield} is over.`),
    ...(dispatch?.highlight ? [dispatch.highlight.text] : []),
    ...actors,
    ...objects,
  ].join(" ");
}
