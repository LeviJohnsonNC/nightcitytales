import {
  evidenceAction,
  isSignal,
  type Signal,
  ONE_ACTION,
  playerCombatant,
  type EvidenceCommand,
  type SecurityDoorCommand,
} from "@/engine";
import {
  EncounterChangedError,
  saveLiveEncounter,
  type LiveEncounter,
} from "@/features/campaign/encounterState";
import { recordSceneInteraction } from "@/lib/backend";
import { finishCombatAction, owesASave, snapshotFor, type CombatBundle } from "./combatOps";
import { dispatchOfficeState } from "./dispatchCombat";
import { publishCombatFrames } from "./combatPlayback";
import { spendTurn } from "./encounterModel";

export const evidenceRouteLabels = {
  pickup: "Transfer desk",
  screened: "Screened approach",
  exit: "Reception",
  service: "Staff entrance",
  door: "Door controls",
};

export function evidenceActions(live: LiveEncounter, canAct: boolean, actionReady: boolean) {
  const layout = live.sceneContext?.evidence;
  const player = playerCombatant(live.state);
  const data = player && live.data[player.id];
  if (!layout || !player || !data || !live.origin) return null;
  const handoff = data.dispatch?.handoff?.success === true;
  const taken = !!data.evidenceTakenRound || handoff;
  const office = dispatchOfficeState(live, canAct, actionReady);
  const dispatcher = Object.values(live.state.combatants).find(
    (a) => a.side === "neutral" && live.data[a.id]?.key === "dispatcher",
  );
  return {
    live,
    layout,
    player,
    data,
    taken,
    handoff,
    office,
    dispatcher,
    at: data.position,
    refusal: (command: EvidenceCommand) =>
      handoff && command === "secure"
        ? "The dispatcher has the original."
        : handoff && !data.dispatch?.escaped
          ? "Wait for the dispatcher to get out."
          : evidenceAction(
              layout,
              data.position,
              taken,
              canAct && live.state.status === "active" && player.hp > 0,
              actionReady,
              command,
            ),
  };
}

export async function commitEvidence(
  bundle: CombatBundle,
  command: EvidenceCommand,
  commandId: string,
) {
  const live = bundle.encounter;
  if (!live) throw new EncounterChangedError();
  const { turn } = snapshotFor(bundle);
  const action = evidenceActions(
    live,
    turn.isPlayerTurn === true && !owesASave(bundle),
    !turn.actionUsed,
  );
  if (!action) throw new Error("There is no evidence here.");
  const refusal = action.refusal(command);
  if (refusal) throw new Error(refusal);
  if (command === "escape") {
    await saveLiveEncounter({ ...live, state: { ...live.state, status: "resolved" } });
    return;
  }
  return spendSceneAction(bundle, live, command, commandId);
}

/** Only reached after the engine checks a pickup, a door command or a crew signal. */
export async function spendSceneAction(
  bundle: CombatBundle,
  live: LiveEncounter,
  command: "secure" | SecurityDoorCommand | Signal,
  commandId: string,
) {
  const player = playerCombatant(live.state)!;
  const prior = live.data[player.id]!;
  const turn = spendTurn(prior.turn, live.state.round, ONE_ACTION);
  const next = { ...prior, turn };
  if (isSignal(command)) next.evacuationSignal = command;
  else if (command === "secure") next.evidenceTakenRound = live.state.round;
  else if (command === "close") next.officeSecurityDoorClosed = true;
  else delete next.officeSecurityDoorClosed;

  const outcome = await recordSceneInteraction({
    encounter_id: live.id,
    version: live.version,
    commandId,
    command,
    turn,
  });
  if (!outcome) throw new EncounterChangedError();
  if (!outcome.current) return outcome.receipt;
  const saved = { ...live, version: live.version + 1, data: { ...live.data, [player.id]: next } };
  publishCombatFrames(bundle.campaign.id, [
    {
      live: saved,
      kind: "status",
      radio: isSignal(command),
      actorId: player.id,
      text: outcome.line,
    },
  ]);
  // The interaction already has a Journal receipt. Only report the following turns.
  await finishCombatAction(bundle, saved, bundle.beat?.id ?? null);
  return outcome.receipt;
}
