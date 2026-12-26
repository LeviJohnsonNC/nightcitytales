import { opensSceneReview } from "./encounterIdea";
import {
  type RulingChoice,
  canProtect,
  commitIntervention,
  perceptionFor,
  voiceFor,
} from "./intervention";
import { interpretProtection } from "./protectionIdea";
import type { ProtectionIdea } from "@/engine/protectionIntent";
import type { ProtectionChoice } from "@/engine/intervention";
import { contactIntent, contactTargets, type ContactChoice } from "@/engine/closeContact";
import { contactProfile, commitContact } from "./closeContact";
import { battlefieldFor } from "@/engine";
import { useDispatchPlan } from "./useDispatchPlan";
import { evasionFor } from "./encounterModel";
import {
  type HoldChoice,
  attackPercent,
  manifestCommand,
  evidenceIntent,
  type EvidenceCommand,
  officeSecurityDoorIntent,
  weaponProfile,
  warehouseShutterIntent,
  type ManifestCommand,
  type GarageCommand,
  type ExtractionCommand,
  type SecurityDoorCommand,
  WAREHOUSE_MANIFEST,
} from "@/engine";
import {
  commitWarehouseShutter,
  warehouseShutterPresent,
  warehouseShutterPreview,
  warehouseShutterResult,
} from "./warehouseShutter";
import type { DecoyPlan } from "@/engine/evacuationDecoy";
import { decoyIntent, type DecoyIntent } from "@/engine/evacuationIntent";
import { commitDecoy, rollDecoy } from "./evacuationDecoy";
import { commitEvacuation } from "./evacuationCombat";
import { signalIntent, type EvacuationCommand } from "@/engine";
import { commitEvidence } from "./evidenceCombat";
import { commitManifest } from "./manifestCombat";
import { proceedAuthoredCombatJob } from "./authoredCombatJob";
import { commitExtractionCommand } from "./extractionCombat";
import { commitLifeExit } from "./lifeExitCombat";
import { commitOfficeSecurityDoor, officeSecurityDoorPreview } from "./officeSecurityDoor";
import { commitGarageExit } from "./garageCombat";
import { rollPlayerShot, weaponAttackFactors } from "./attackPrompt";
import { effectiveStatsRecord } from "./playModel";
import {
  commitAttack,
  commitHold,
  commitBoardMove,
  commitCallShot,
  commitReload,
  endPlayerTurn,
  owesASave,
  snapshotFor,
  type RolledAttack,
} from "./combatOps";
/**
 * The play loop, bound to React.
 *
 * The turn logic is in playOps.ts and knows nothing about React; this is the
 * half that wires it to TanStack Query — the bundle query, a mutation per
 * player action, and the invalidation that follows each one.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  type AttackOption,
  type PendingAttack,
  pendingAttackFrom,
  openingAttackIntentFrom,
} from "./attackPrompt";
import {
  type CheckRoll,
  type PendingCheck,
  oppositionFor,
  pendingChecksFrom,
  rollHistory,
} from "./checkPrompt";
import { type PendingDeathSave, pendingDeathSaveFrom } from "./deathSavePrompt";
import { actorFor, jobOutcome, statsRecord } from "./playModel";
import { previewPendingCheck, rollPendingCheck, type CheckPreview } from "./rollCheck";
import {
  combatAwarenessAllocation,
  combatAwarenessFor,
  execTeam,
  liveRoleAbility,
  makerSpecialties,
  liveMotorpool,
  motorpoolSwapState,
  makerSpecialtyBudget,
  medicineDoses,
  medicineSpecialties,
  pendingBackup,
  roleCheckModifiers,
  withAbilityState,
} from "./roleAbilityModel";
import { useCombatPlayback } from "./useCombatPlayback";
import {
  type BeatExit,
  type CharismaticImpactResult,
  DEFAULT_START,
  type IpPlaystyle,
  type Point,
  type WoundStateCode,
  backupTierFor,
  beginTurn,
  callBackup,
  charismaticImpactCheck,
  storyEvidence,
  type BelievabilityResult,
  type FactionId,
  clampLuckSpend,
  luckPoolMax,
  luckRemaining,
  opposedCheckForCharacter,
  previewAttack,
  resolvePosition,
  skillCheckForCharacter,
  woundActionPenalty,
} from "@/engine";
import { type Json, appendCampaignEvent, updateCampaign } from "@/lib/backend";
import { operaActionFromText, type OperaAction } from "@/engine/missions/nightAtTheOpera";
import { resolveOperaAction } from "./operaActions";
import {
  backupCallRefusal,
  commitBackupCall,
  commitCharismaticImpact,
  commitPublishedStory,
  commitCheck,
  commitDeathSave,
  latestSuggestions,
  loadPlay,
  narrate,
  needsOpeningScene,
  newestPrompt,
  openScene,
  retryCombatCheckNarration,
  returnToLife,
  settleIp,
  takeExit,
  type RolledBackupCall,
} from "./playOps";
import type { IpTally, PlayBundle } from "./playOps";
import type { GmSuggestedAction } from "@/features/gm/gmResponse";
import { distinctSuggestions, inquiryExit, suggestionSceneKey } from "./playSceneOps";
import { lastStoryDayFor } from "@/features/campaign/publishing";
import { useJobStandoff } from "./useJobStandoff";
import { combatCheckAwaitingNarration } from "@/features/campaign/skillCheckLog";
import { EncounterChangedError } from "@/features/campaign/encounterState";

type JobTurn = { submittedAt: number; input: string; requestId: string; operaAction?: OperaAction };
type TerrainControl =
  { kind: "shutter" } | { kind: "security-door"; command?: SecurityDoorCommand };
type CheckRequest = {
  pending: PendingCheck;
  roll: CheckRoll;
  encounter?: { id: string; version: number };
};

export function usePlay(campaignId: string) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["play", campaignId], queryFn: () => loadPlay(campaignId) });

  const playback = useCombatPlayback(campaignId, query.data?.encounter ?? null);
  const invalidate = () =>
    playback.refresh(() =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["play", campaignId] }),
        queryClient.invalidateQueries({ queryKey: ["campaign-phase", campaignId] }),
        queryClient.invalidateQueries({ queryKey: ["life", campaignId] }),
        queryClient.invalidateQueries({ queryKey: ["scene", campaignId] }),
      ]),
    );

  const turn = useMutation({
    mutationFn: ({ submittedAt, input, requestId, operaAction }: JobTurn) => {
      if (!query.data) throw new Error("Still loading.");
      if (operaAction) return resolveOperaAction(query.data, operaAction, input, requestId);
      return narrate(query.data, input, { requestId, submittedAt });
    },
    onSettled: invalidate,
  });

  const [ideas, setIdeas] = useState<{
    scene: string;
    items: GmSuggestedAction[];
    added: number;
  }>();
  const scene = query.data ? suggestionSceneKey(query.data) : null;
  const recentIdeas = ideas?.scene === scene ? ideas : undefined;
  const suggestions = query.data
    ? distinctSuggestions([...latestSuggestions(query.data), ...(recentIdeas?.items ?? [])], [])
    : [];
  const options = useMutation({
    mutationFn: async ({ labels, scene }: { labels: readonly string[]; scene: string }) => {
      if (!query.data) throw new Error("Still loading.");
      return {
        scene,
        suggestions: await narrate(query.data, "What could I do here?", {
          optionsRequested: labels,
        }),
      };
    },
    onSuccess: (result, { labels }) => {
      const current = queryClient.getQueryData<PlayBundle>(["play", campaignId]);
      if (!current || suggestionSceneKey(current) !== result.scene) return;
      const added = distinctSuggestions(result.suggestions ?? [], labels).slice(0, 4);
      setIdeas((previous) => ({
        scene: result.scene,
        items: [...(previous?.scene === result.scene ? previous.items : []), ...added],
        added: added.length,
      }));
    },
  });

  const choose = useMutation({
    mutationFn: (exit: BeatExit) => {
      if (!query.data) throw new Error("Still loading.");
      return takeExit(query.data, exit);
    },
    onSettled: invalidate,
  });

  const evidence = useMutation({
    onMutate: playback.begin,
    mutationFn: ({
      bundle,
      command,
      commandId,
    }: {
      bundle: PlayBundle;
      command: EvacuationCommand | EvidenceCommand;
      commandId: string;
    }) =>
      command === "escape" || command === "secure"
        ? commitEvidence(bundle, command, commandId)
        : commitEvacuation(bundle, command, commandId),
    onSettled: invalidate,
  });
  const combatJob = useMutation({
    onMutate: (command) => {
      if (command === "pickup") playback.begin();
    },
    mutationFn: (
      command:
        ManifestCommand | GarageCommand | ExtractionCommand | "continue" | "quiet" | "leave-life",
    ) => {
      if (!query.data) throw new Error("Still loading.");
      if (command === "leave-life") return commitLifeExit(query.data);
      if (command === "continue" || command === "quiet")
        return proceedAuthoredCombatJob(query.data, command);
      if (
        command === "follow" ||
        command === "wait" ||
        command === "leave-together" ||
        command === "leave-alone"
      )
        return commitExtractionCommand(query.data, command);
      if (command === "escaped" || command === "withdrew")
        return commitGarageExit(query.data, command);
      return commitManifest(query.data, command);
    },
    onSettled: invalidate,
  });

  const [broadcast, setBroadcast] = useState<{
    id: string;
    version: number;
    intent: DecoyIntent;
    idea: string;
    resume?: (plan: DecoyPlan | null) => void;
  } | null>(null);
  const decoy = useMutation({
    onMutate: playback.begin,
    mutationFn: commitDecoy,
    onSuccess: () => setBroadcast(null),
    onSettled: invalidate,
  });

  const [terrainRequest, setTerrainRequest] = useState<
    (TerrainControl & { id: string; version: number; commandId: string }) | null
  >(null);
  const terrain = useMutation({
    onMutate: playback.begin,
    mutationFn: async ({
      control,
      commandId,
      version,
    }: {
      control: "shutter" | SecurityDoorCommand;
      commandId: string;
      version: number;
    }) => {
      if (!query.data) throw new Error("Still loading.");
      if (control === "shutter") await commitWarehouseShutter(query.data, version);
      else await commitOfficeSecurityDoor(query.data, version, control, commandId);
    },
    onSuccess: () => setTerrainRequest(null),
    onSettled: invalidate,
  });

  const open = useMutation({
    mutationFn: (bundle: PlayBundle) => openScene(bundle),
    onSettled: invalidate,
  });

  const check = useMutation({
    mutationFn: ({ pending, roll, encounter }: CheckRequest) => {
      if (!query.data) throw new Error("Still loading.");
      if (
        encounter &&
        (encounter.id !== query.data.encounter?.id ||
          encounter.version !== query.data.encounter.version)
      )
        throw new EncounterChangedError();
      return commitCheck(query.data, pending, roll);
    },
    onSettled: invalidate,
  });
  const checkNarration = useMutation({
    mutationFn: (promptId: string) => {
      if (!query.data) throw new Error("Still loading.");
      return retryCombatCheckNarration(query.data, promptId);
    },
    onSettled: invalidate,
  });

  /**
   * A write the fight moved on past.
   *
   * The state it was computed from is gone, so the answer is never to retry the
   * same payload — it is to re-read. Invalidating here is what makes the next
   * attempt work; without it the bundle keeps its stale version token and every
   * retry refuses itself.
   */
  const onWriteError = () => {
    // A later ledger write may fail after an encounter save succeeded. Refresh
    // on every error so playback cannot leave the screen waiting on stale state.
    return invalidate();
  };

  const combat = useMutation({
    onMutate: playback.begin,
    onError: onWriteError,
    mutationFn: commitAttack,
    onSuccess: invalidate,
  });

  // The board's own actions. Neither goes near the model on the way in: the
  // engine prices and resolves them, and the GM is told what happened after.
  const boardMove = useMutation({
    onMutate: playback.begin,
    onError: onWriteError,
    mutationFn: ({
      bundle,
      to,
      commandId,
      submittedAt,
    }: {
      bundle: PlayBundle;
      to: Point;
      commandId: string;
      submittedAt: number;
    }) => commitBoardMove(bundle, to, commandId, submittedAt),
    onSuccess: invalidate,
  });

  const [protectionIdea, setProtectionIdea] = useState<{
    id: string;
    version: number;
    idea: ProtectionIdea;
  } | null>(null);
  const interpretPlay = useMutation({
    mutationFn: ({
      encounter,
      input,
    }: {
      encounter: NonNullable<PlayBundle["encounter"]>;
      input: string;
    }) => interpretProtection(encounter, input),
  });
  const intervention = useMutation({
    onMutate: playback.begin,
    onError: onWriteError,
    mutationFn: commitIntervention,
    onSuccess: invalidate,
  });
  const [contactIdea, setContactIdea] = useState<{
    id: string;
    version: number;
    idea: NonNullable<ReturnType<typeof contactIntent>>;
  } | null>(null);
  const contact = useMutation({
    onMutate: playback.begin,
    onError: onWriteError,
    mutationFn: commitContact,
    onSuccess: invalidate,
  });
  const hold = useMutation({
    onMutate: playback.begin,
    onError: onWriteError,
    mutationFn: ({
      bundle,
      choice,
      commandId,
    }: {
      bundle: PlayBundle;
      choice: HoldChoice;
      commandId: string;
    }) => commitHold(bundle, choice, commandId),
    onSuccess: invalidate,
  });

  const callShot = useMutation({
    onError: onWriteError,
    mutationFn: ({ targetId, weaponItemId }: { targetId: string; weaponItemId: string }) => {
      if (!query.data) throw new Error("Still loading.");
      return commitCallShot(query.data, targetId, weaponItemId);
    },
    onSuccess: invalidate,
  });

  const cancelShot = useMutation({
    mutationFn: async (promptId: string) => {
      if (!query.data) throw new Error("Still loading.");
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "attack_cancelled",
        data: { promptId },
      });
    },
    onSuccess: invalidate,
  });

  const reload = useMutation({
    onMutate: playback.begin,
    onError: onWriteError,
    mutationFn: ({
      bundle,
      weaponItemId,
      commandId,
    }: {
      bundle: PlayBundle;
      weaponItemId: string;
      commandId: string;
    }) => commitReload(bundle, weaponItemId, commandId),
    onSuccess: invalidate,
  });

  const endTurn = useMutation({
    onMutate: playback.begin,
    onError: onWriteError,
    mutationFn: endPlayerTurn,
    onSuccess: invalidate,
  });

  const death = useMutation({
    onMutate: playback.begin,
    onError: onWriteError,
    mutationFn: commitDeathSave,
    onSuccess: invalidate,
  });

  const ip = useMutation({
    mutationFn: (playstyles: { primary: IpPlaystyle; secondary: IpPlaystyle }) => {
      if (!query.data) throw new Error("Still loading.");
      return settleIp(query.data, playstyles);
    },
    onSuccess: invalidate,
  });

  // Open a fresh beat automatically, once, so the player never faces a blank scene.
  const opened = useRef<string | null>(null);
  const bundle = query.data;
  const live = bundle?.encounter;
  const standoff = useJobStandoff(campaignId, bundle, invalidate);
  const checkToNarrate =
    bundle && live?.state.status === "active" && bundle.campaign.phase === "job"
      ? combatCheckAwaitingNarration(bundle.events, live.id)
      : null;
  const failedCombatCheck =
    check.isError &&
    check.variables?.encounter &&
    checkToNarrate?.promptId !== check.variables.pending.eventId
      ? check.variables
      : null;
  const canRetryCombatCheck =
    !!failedCombatCheck?.encounter &&
    failedCombatCheck.encounter.id === live?.id &&
    failedCombatCheck.encounter.version === live.version;
  useEffect(() => {
    if (!bundle || open.isPending || turn.isPending || choose.isPending) return;
    if (open.error) return; // A failed opening waits for an explicit retry.
    if (!needsOpeningScene(bundle)) return;
    const key = `${bundle.campaign.id}:${bundle.beat?.id ?? ""}`;
    if (opened.current === key) return;
    opened.current = key;
    open.mutate(bundle);
  }, [bundle, open, turn.isPending, choose.isPending]);

  const actionError =
    (turn.error as Error | null) ??
    (choose.error as Error | null) ??
    (open.error as Error | null) ??
    (checkToNarrate?.promptId === check.variables?.pending.eventId ? null : check.error) ??
    (combat.error as Error | null) ??
    // The board's own actions failed silently before this: they were never in
    // the list the screen reads.
    (intervention.error as Error | null) ??
    (contact.error as Error | null) ??
    (hold.error as Error | null) ??
    (boardMove.error as Error | null) ??
    (endTurn.error as Error | null) ??
    (reload.error as Error | null) ??
    (cancelShot.error as Error | null) ??
    (callShot.error as Error | null) ??
    (death.error as Error | null) ??
    standoff.error;

  // Exactly one card is ever live: a Death Save outranks everything (you cannot
  // act until you have made it), then whichever prompt the GM posted last.
  const pendingDeathSave = bundle
    ? pendingDeathSaveFrom(bundle.encounter, bundle.beat?.id ?? null)
    : null;
  const scenePromptEvents = bundle?.encounter?.layout
    ? bundle.events.slice(
        bundle.events.map((event) => event.type).lastIndexOf("encounter_started") + 1,
      )
    : (bundle?.events ?? []);
  const checkQueue =
    bundle && !pendingDeathSave
      ? pendingChecksFrom(
          scenePromptEvents,
          bundle.character,
          bundle.vitals.wound_state as WoundStateCode,
          {
            vitals: bundle.vitals,
            inventory: bundle.inventory,
            cyberware: bundle.cyberware,
            // A Local Expert card must promise the Level for the district the
            // character is standing in, not the one they happen to know.
            districtKey:
              resolvePosition(bundle.campaign.location_key ?? DEFAULT_START)?.districtKey ?? null,
            reputation: bundle.reputation.level,
          },
        )
      : [];
  const checkCandidate = checkQueue[0] ?? null;
  const attackCandidate =
    bundle && !pendingDeathSave
      ? pendingAttackFrom(
          bundle.events,
          bundle.character,
          bundle.encounter,
          bundle.inventory,
          bundle.vitals,
          bundle.cyberware,
        )
      : null;
  const newest = bundle ? newestPrompt(bundle.events, checkCandidate, attackCandidate) : null;
  const pendingCheck = newest === "check" ? checkCandidate : null;
  const pendingAttack = newest === "attack" ? attackCandidate : null;

  // A Solo re-divides their Combat Awareness when combat begins or outside it,
  // and the division persists until they change it — so it is campaign state,
  // not something the card holds.
  const awarenessMutation = useMutation({
    mutationFn: (allocation: Record<string, number>) => {
      if (!query.data) throw new Error("Still loading.");
      const campaign = query.data.campaign;
      return updateCampaign(campaign.id, {
        role_state: withAbilityState(campaign, "combat_awareness", { allocation }) as Json,
      });
    },
    onSuccess: invalidate,
  });

  const backupMutation = useMutation({
    mutationFn: commitBackupCall,
    onSettled: invalidate,
  });

  const storyMutation = useMutation({
    mutationFn: (input: {
      factionId: FactionId;
      result: BelievabilityResult;
      evidencePieces: number;
    }) => {
      if (!query.data) throw new Error("Still loading.");
      return commitPublishedStory(query.data, input);
    },
    onSuccess: invalidate,
  });

  const motorpoolMutation = useMutation({
    mutationFn: (vehicleId: string) => {
      if (!query.data) throw new Error("Still loading.");
      const campaign = query.data.campaign;
      return updateCampaign(campaign.id, {
        role_state: withAbilityState(
          campaign,
          "moto",
          motorpoolSwapState(campaign, query.data.character, vehicleId),
        ) as Json,
      });
    },
    onSuccess: invalidate,
  });

  const specialtyMutation = useMutation({
    mutationFn: (specialties: Record<string, number>) => {
      if (!query.data) throw new Error("Still loading.");
      const campaign = query.data.campaign;
      return updateCampaign(campaign.id, {
        role_state: withAbilityState(campaign, "maker", { specialties }) as Json,
      });
    },
    onSuccess: invalidate,
  });

  // Specialty divisions and team rosters are all one shape: a blob under the
  // ability's own key in role_state.
  const abilityStateMutation = useMutation({
    mutationFn: ({ abilityId, state }: { abilityId: string; state: Record<string, unknown> }) => {
      if (!query.data) throw new Error("Still loading.");
      const campaign = query.data.campaign;
      return updateCampaign(campaign.id, {
        role_state: withAbilityState(campaign, abilityId, state) as Json,
      });
    },
    onSuccess: invalidate,
  });

  const charismaMutation = useMutation({
    mutationFn: (result: CharismaticImpactResult) => {
      if (!query.data) throw new Error("Still loading.");
      return commitCharismaticImpact(query.data, result);
    },
    onSuccess: invalidate,
  });

  const nextJobMutation = useMutation({
    mutationFn: () => {
      if (!query.data) throw new Error("Still loading.");
      return returnToLife(query.data);
    },
    onSuccess: invalidate,
  });

  const canRetryAttack = combat.isError && !(combat.error instanceof EncounterChangedError);
  const canRetryDeath = death.isError && !(death.error instanceof EncounterChangedError);
  const canRetryIntervention =
    intervention.isError && !(intervention.error instanceof EncounterChangedError);
  const canRetryContact = contact.isError && !(contact.error instanceof EncounterChangedError);
  const canRetryHold = hold.isError && !(hold.error instanceof EncounterChangedError);
  const canRetryMove = boardMove.isError && !(boardMove.error instanceof EncounterChangedError);
  const canRetryReload = reload.isError && !(reload.error instanceof EncounterChangedError);
  const failedHandover = endTurn.variables?.encounter;
  const canRetryEndTurn =
    endTurn.isError &&
    !(endTurn.error instanceof EncounterChangedError) &&
    !!failedHandover &&
    failedHandover.id === live?.id &&
    failedHandover.version === live.version;
  const retry = () => {
    if (!bundle) return;
    if (open.error) {
      open.reset();
      open.mutate(bundle);
      return;
    }
    if (turn.error) {
      const last = turn.variables;
      turn.reset();
      if (last) turn.mutate(last);
      return;
    }
    if (choose.error) {
      const last = choose.variables;
      choose.reset();
      if (last) choose.mutate(last);
      return;
    }
    if (canRetryDeath) death.mutate(death.variables);
    else if (canRetryAttack) combat.mutate(combat.variables);
    else if (canRetryCombatCheck && failedCombatCheck) check.mutate(failedCombatCheck);
    else if (canRetryIntervention) intervention.mutate(intervention.variables);
    else if (canRetryContact) contact.mutate(contact.variables);
    else if (canRetryHold) hold.mutate(hold.variables);
    else if (canRetryMove) boardMove.mutate(boardMove.variables);
    else if (canRetryReload) reload.mutate(reload.variables);
    else if (canRetryEndTurn) endTurn.mutate(endTurn.variables);
  };

  const opening = open.isPending || Boolean(bundle && needsOpeningScene(bundle) && !open.error);
  const turnActivity = turn.isPending
    ? { message: "Resolving your action.", action: turn.variables?.input }
    : choose.isPending
      ? { message: "Changing scenes.", action: choose.variables?.label }
      : check.isPending || standoff.busy
        ? {
            message: standoff.busy ? "Seeing what comes of it." : "Resolving the roll.",
            action: undefined,
          }
        : opening
          ? { message: "Opening the scene.", action: undefined }
          : null;

  const dispatchPlan = useDispatchPlan(
    bundle,
    !!(pendingCheck || pendingDeathSave || pendingAttack),
    invalidate,
    playback.begin,
  );
  const evidenceRequest = (bundle: PlayBundle, command: EvacuationCommand | EvidenceCommand) => {
    const prior = evidence.variables;
    if (
      evidence.isError &&
      prior?.command === command &&
      prior.bundle.encounter?.id === bundle.encounter?.id &&
      prior.bundle.encounter?.version === bundle.encounter?.version
    )
      return prior;
    return { bundle, command, commandId: crypto.randomUUID() };
  };
  const inspectDecoy = (
    intent: DecoyIntent = {},
    idea = "",
    resume?: (plan: DecoyPlan | null) => void,
  ) => {
    if (
      !live?.sceneContext?.evacuation ||
      pendingCheck ||
      pendingDeathSave ||
      pendingAttack ||
      decoy.isPending
    )
      return;
    if (decoy.error instanceof EncounterChangedError) decoy.reset();
    setBroadcast({ id: live.id, version: live.version, intent, idea, ...(resume && { resume }) });
  };
  const priorBroadcast =
    decoy.isError &&
    !(decoy.error instanceof EncounterChangedError) &&
    decoy.variables?.live.id === live?.id &&
    decoy.variables?.live.version === live?.version
      ? decoy.variables
      : null;
  const activeBroadcast = broadcast?.id === live?.id ? broadcast : null;

  const inspectTerrain = (control: TerrainControl) => {
    if (!bundle?.encounter) return;
    terrain.reset();
    setTerrainRequest({
      ...control,
      commandId: crypto.randomUUID(),
      id: bundle.encounter.id,
      version: bundle.encounter.version,
    });
  };
  const activeTerrainRequest =
    terrainRequest && bundle?.encounter?.id === terrainRequest.id ? terrainRequest : null;
  const shutterPreview =
    bundle && activeTerrainRequest?.kind === "shutter" ? warehouseShutterPreview(bundle) : null;
  const securityDoorPreview =
    bundle && activeTerrainRequest?.kind === "security-door"
      ? officeSecurityDoorPreview(bundle, activeTerrainRequest.command)
      : null;

  return {
    bundle,
    dispatchPlan,
    fieldControls:
      bundle && live?.origin && dispatchPlan.sheet?.intent.field
        ? {
            voice: voiceFor(bundle),
            perception: perceptionFor(bundle),
            previewRelay: (intent: DecoyPlan) => {
              const sheet = dispatchPlan.sheet;
              if (
                !sheet ||
                sheet.stale ||
                dispatchPlan.pending ||
                pendingCheck ||
                pendingDeathSave ||
                pendingAttack ||
                decoy.isPending
              )
                return;
              if (live.sceneContext?.evacuation)
                inspectDecoy(intent, sheet.idea, sheet.suspendRelay(intent));
            },
            previewProtection: (idea: ProtectionIdea) => {
              if (!canProtect(live) || dispatchPlan.sheet?.stale) return;
              dispatchPlan.sheet?.close();
              setProtectionIdea({ id: live.id, version: live.version, idea });
            },
            commit: (choice: RulingChoice) => {
              if (
                !dispatchPlan.sheet ||
                dispatchPlan.sheet.stale ||
                dispatchPlan.pending ||
                intervention.isPending ||
                pendingCheck ||
                pendingAttack ||
                pendingDeathSave
              )
                return;
              dispatchPlan.sheet.close();
              intervention.mutate({
                bundle,
                choice,
                commandId: crypto.randomUUID(),
                submittedAt: Date.now(),
              });
            },
          }
        : undefined,
    isPending: query.isPending,
    error: query.error as Error | null,
    // Free improvisation has no access to the turn mutation. An unrecognized
    // order goes back to the composer for an explicit, version-bound choice.
    cancelReview: () => {
      dispatchPlan.cancelOpening();
      interpretPlay.reset();
    },
    reviewCombat: async (input: string) => {
      const current = dispatchPlan.guardOpening();
      if (!live || pendingCheck || pendingAttack || pendingDeathSave) return "blocked" as const;
      try {
        if (opensSceneReview(live, input) && (await dispatchPlan.submit(input)))
          return "reviewed" as const;
        if (!current()) return "blocked" as const;
        const idea = contactIntent(input, contactTargets({ ...live, arena: battlefieldFor(live) }));
        if (idea) {
          setContactIdea({ id: live.id, version: live.version, idea });
          return "reviewed" as const;
        }
        if (canProtect(live)) {
          const play = await interpretPlay.mutateAsync({ encounter: live, input });
          if (!current()) return "blocked" as const;
          if (play) {
            setProtectionIdea({ id: live.id, version: live.version, idea: play });
            return "reviewed" as const;
          }
        }
        if (await dispatchPlan.submit(input)) return "reviewed" as const;
        return "order" as const;
      } catch {
        return "blocked" as const;
      }
    },
    /** Outside combat the normal composer sends directly. */
    submit: async (input: string, confirmed?: { id: string; version: number }) => {
      if (live || confirmed) {
        if (
          !live ||
          !confirmed ||
          confirmed.id !== live.id ||
          confirmed.version !== live.version ||
          pendingCheck ||
          pendingAttack ||
          pendingDeathSave
        )
          return false;
      }
      try {
        const exit = bundle && inquiryExit(bundle, input);
        if (exit && !pendingCheck && !pendingAttack && !pendingDeathSave) {
          await choose.mutateAsync(exit);
          return true;
        }
        if (warehouseShutterIntent(input) && warehouseShutterPresent(bundle)) {
          inspectTerrain({ kind: "shutter" });
          return true;
        }
        const rescue = bundle?.encounter?.sceneContext?.evacuation;
        const deception = rescue && decoyIntent(rescue, input);
        if (deception && !pendingCheck && !pendingAttack && !pendingDeathSave) {
          inspectDecoy(deception, input);
          return true;
        }
        const signal = rescue && signalIntent(rescue, input);
        if (bundle && signal && !pendingCheck && !pendingAttack && !pendingDeathSave) {
          await evidence.mutateAsync(evidenceRequest(bundle, signal));
          return true;
        }
        const interaction = evidenceIntent(input);
        if (
          bundle?.encounter?.sceneContext?.evidence &&
          interaction &&
          !pendingCheck &&
          !pendingAttack &&
          !pendingDeathSave
        ) {
          await evidence.mutateAsync(evidenceRequest(bundle, interaction));
          return true;
        }
        const doorCommand = officeSecurityDoorIntent(input);
        if (
          doorCommand &&
          (bundle?.encounter?.layout?.arena.environment?.extraction?.securityDoorZone ||
            bundle?.encounter?.sceneContext?.evidence)
        ) {
          inspectTerrain({ kind: "security-door", command: doorCommand });
          return true;
        }
        const command =
          bundle?.mission?.id === WAREHOUSE_MANIFEST.id &&
          bundle.encounter?.state.requiresExtraction &&
          manifestCommand(input);
        if (command && !pendingCheck && !pendingAttack && !pendingDeathSave) {
          await combatJob.mutateAsync(command);
          return true;
        }
        const retry = turn.isError && turn.variables?.input === input ? turn.variables : undefined;
        const operaAction =
          bundle?.campaign.phase === "job" && !bundle.encounter
            ? operaActionFromText(bundle.runtime, input)
            : undefined;
        await turn.mutateAsync(
          retry ?? {
            input,
            requestId: crypto.randomUUID(),
            submittedAt: Date.now(),
            ...(operaAction ? { operaAction } : {}),
          },
        );
        return true;
      } catch {
        return false;
      }
    },
    evidenceCommand: (command: EvacuationCommand | EvidenceCommand) => {
      if (bundle && !pendingCheck && !pendingDeathSave && !pendingAttack && !evidence.isPending)
        evidence.mutate(evidenceRequest(bundle, command));
    },
    evidenceError: evidence.error,
    dismissEvidenceError: evidence.reset,
    combatJobCommand: (
      command:
        ManifestCommand | GarageCommand | ExtractionCommand | "continue" | "quiet" | "leave-life",
    ) => combatJob.mutate(command),
    combatJobError: combatJob.error,
    clearCombatJobError: combatJob.reset,
    requestDecoy: () => inspectDecoy(),
    broadcast: activeBroadcast && {
      intent: activeBroadcast.intent,
      idea: activeBroadcast.idea,
      stale:
        activeBroadcast.version !== live?.version || decoy.error instanceof EncounterChangedError,
      error: priorBroadcast ? decoy.error : null,
      retry: priorBroadcast?.payload,
      back: (plan: DecoyPlan | null) => {
        if (decoy.isPending) return;
        if (activeBroadcast.version === live?.version && !decoy.isError)
          activeBroadcast.resume?.(plan);
        setBroadcast(null);
      },
      close: () => {
        if (!decoy.isPending) setBroadcast(null);
      },
      confirm: (plan: Parameters<typeof rollDecoy>[2], luck: number) => {
        if (
          !bundle ||
          live?.version !== activeBroadcast.version ||
          pendingCheck ||
          pendingDeathSave ||
          pendingAttack ||
          decoy.isPending
        )
          return;
        decoy.mutate(priorBroadcast ?? rollDecoy(bundle, activeBroadcast.version, plan, luck));
      },
    },
    requestShutter: () => inspectTerrain({ kind: "shutter" }),
    previewDoorClosure: () => inspectTerrain({ kind: "security-door", command: "close" }),
    requestSecurityDoor: () => inspectTerrain({ kind: "security-door" }),
    shutterPreview,
    securityDoorPreview,
    shutterResult:
      bundle && warehouseShutterPresent(bundle) ? warehouseShutterResult(bundle) : undefined,
    terrainError: terrain.error,
    terrainStale:
      !!activeTerrainRequest && activeTerrainRequest.version !== bundle?.encounter?.version,
    closeTerrain: () => {
      if (!terrain.isPending) setTerrainRequest(null);
    },
    confirmTerrain: () => {
      if (!activeTerrainRequest || terrain.isPending) return;
      const control =
        activeTerrainRequest.kind === "shutter" ? "shutter" : securityDoorPreview?.command;
      if (control)
        terrain.mutate({
          control,
          version: activeTerrainRequest.version,
          commandId: activeTerrainRequest.commandId,
        });
    },
    shotChance: (weaponId: string, targetId: string, dv: number | null) => {
      if (!bundle?.encounter) return null;
      const actor = Object.values(bundle.encounter.state.combatants).find((c) => c.isPlayer);
      if (!actor) return null;
      const weapon = weaponProfile(weaponId);
      const factors = weaponAttackFactors(
        weapon,
        effectiveStatsRecord(bundle.character, bundle),
        bundle.character.skills,
      );
      const target = bundle.encounter.state.combatants[targetId];
      const against =
        weapon.melee && target ? evasionFor(target, bundle.encounter.data[targetId]) : dv;
      return against === null
        ? null
        : attackPercent(actor, factors.statValue + factors.skillValue, against);
    },
    choose: (exit: BeatExit) => choose.mutate(exit),
    askOptions: (visibleActions: readonly string[] = []) => {
      if (!scene || (options.isPending && options.variables?.scene === scene)) return;
      options.mutate({
        scene,
        labels: [...visibleActions, ...suggestions.map(({ label }) => label)],
      });
    },
    optionsBusy: options.isPending && options.variables?.scene === scene,
    optionsError: options.variables?.scene === scene && options.isError,
    ideasAdded: recentIdeas?.added,
    suggestions:
      pendingCheck || pendingAttack || pendingDeathSave || standoff.pending ? [] : suggestions,

    /**
     * What the character can actually do right now, so the cards can grey out
     * the impossible instead of letting the player roll for it.
     */
    capability: bundle
      ? snapshotFor(playback.frame ? { ...bundle, encounter: playback.frame.live } : bundle)
      : null,
    playback,

    /** The check waiting on the player's die, if any. */
    pendingCheck,
    /** How many checks are on the table, so the UI can say another is coming. */
    pendingCheckCount: pendingCheck ? checkQueue.length : 0,
    /**
     * Roll the pending check — the engine decides the numbers. An opposed check
     * rolls BOTH sides here, in one call, so the two dice the card reveals are
     * the two the engine actually rolled.
     */
    rollCheck: (pending: PendingCheck, luckSpend = 0): CheckRoll => {
      if (!bundle) throw new Error("Still loading.");
      return rollPendingCheck({
        campaign: bundle.campaign,
        character: bundle.character,
        vitals: bundle.vitals,
        inventory: bundle.inventory,
        cyberware: bundle.cyberware,
        ready: bundle.ready ?? null,
        pending,
        luckSpend,
      });
    },
    /**
     * The chance of a pending check at a given Luck spend. Assembled from the
     * same inputs as `rollCheck`, so the chip on the card is made of what the
     * die is rolled with.
     */
    checkOdds: (pending: PendingCheck, luckSpend = 0): CheckPreview | null => {
      if (!bundle) return null;
      return previewPendingCheck({
        campaign: bundle.campaign,
        character: bundle.character,
        vitals: bundle.vitals,
        inventory: bundle.inventory,
        cyberware: bundle.cyberware,
        ready: bundle.ready ?? null,
        pending,
        luckSpend,
      });
    },
    /** The character's Role Ability and Rank, for the panel that spends it. */
    roleAbility: bundle ? liveRoleAbility(bundle.character) : null,
    /**
     * What a Media has to say that is new, per faction.
     *
     * Evidence is what the character has FOUND OUT since their last story about
     * these people — truths the truth system recorded — rather than a number
     * typed into a box, which is the only version of this that a consequence
     * can hang off honestly.
     */
    storyEvidenceFor: (factionId: FactionId) =>
      bundle
        ? storyEvidence({
            discoveredDays: bundle.truthDays,
            lastStoryDay: lastStoryDayFor(bundle.events, factionId),
          })
        : { pieces: 0, bonus: 0, publishable: false },
    publishStory: (input: {
      factionId: FactionId;
      result: BelievabilityResult;
      evidencePieces: number;
    }) => storyMutation.mutate(input),
    storyBusy: storyMutation.isPending,
    /** A Nomad's Family Motorpool, or null for every other Role. */
    motorpool: bundle ? liveMotorpool(bundle.campaign, bundle.character) : null,
    callForVehicle: (vehicleId: string) => motorpoolMutation.mutate(vehicleId),
    motorpoolBusy: motorpoolMutation.isPending,
    /** A Solo's live Combat Awareness division, or null for every other Role. */
    combatAwareness: bundle ? combatAwarenessFor(bundle.campaign, bundle.character) : null,
    /** The points as currently assigned, for the panel to edit. */
    combatAwarenessAllocation: bundle ? combatAwarenessAllocation(bundle.campaign) : {},
    /** Re-divide the pool. Rejected by the engine if it does not fit. */
    setCombatAwareness: (allocation: Record<string, number>) =>
      awarenessMutation.mutate(allocation),
    combatAwarenessBusy: awarenessMutation.isPending,
    /** Roll a Rockerboy's Charismatic Impact — the engine decides the number. */
    rollCharismaticImpact: (audienceId: string): CharismaticImpactResult => {
      if (!bundle) throw new Error("Still loading.");
      const ability = liveRoleAbility(bundle.character);
      if (!ability || ability.info.abilityId !== "charismatic_impact") {
        throw new Error("That is not your Role Ability.");
      }
      return charismaticImpactCheck(ability.rank, audienceId);
    },
    /** Record it and let the GM narrate the room. */
    commitCharismaticImpact: (result: CharismaticImpactResult) => charismaMutation.mutate(result),
    charismaBusy: charismaMutation.isPending,

    /** Freeze the radio command and dice before the animation. */
    rollBackup: () => {
      if (!bundle) throw new Error("Still loading.");
      const ability = liveRoleAbility(bundle.character);
      if (!ability || ability.info.abilityId !== "backup") {
        throw new Error("That is not your Role Ability.");
      }
      const refusal = backupCallRefusal(bundle);
      if (refusal) throw new Error(refusal);
      const request: RolledBackupCall = {
        bundle,
        call: callBackup(ability.rank),
        commandId: crypto.randomUUID(),
      };
      return { call: request.call, commit: () => backupMutation.mutate(request) };
    },
    backupRefusal:
      bundle && liveRoleAbility(bundle.character)?.info.abilityId === "backup"
        ? backupCallRefusal(bundle)
        : null,
    backupResult:
      backupMutation.isSuccess &&
      backupMutation.variables.bundle.encounter?.id === live?.id &&
      backupMutation.variables.bundle.encounter?.state.round === live?.state.round
        ? backupMutation.variables.call
        : null,
    backupError: backupMutation.error,
    retryBackup:
      backupMutation.isError && !(backupMutation.error instanceof EncounterChangedError)
        ? () => backupMutation.mutate(backupMutation.variables)
        : undefined,
    dismissBackupError:
      backupMutation.error instanceof EncounterChangedError ? backupMutation.reset : undefined,
    backupBusy: backupMutation.isPending,
    /** The group this Rank can call, for the panel to name before the roll. */
    backupTier: bundle ? backupTierFor(liveRoleAbility(bundle.character)?.rank ?? 0) : null,
    /** Help already on its way, if a call has landed. */
    pendingBackup: bundle ? pendingBackup(bundle.campaign) : null,

    /** Tech: the Maker Specialty division and its budget. */
    makerSpecialties: bundle ? makerSpecialties(bundle.campaign) : {},
    makerBudget: bundle ? makerSpecialtyBudget(bundle.campaign, bundle.character) : null,
    setMakerSpecialties: (specialties: Record<string, number>) =>
      specialtyMutation.mutate(specialties),
    makerBusy: specialtyMutation.isPending,

    /** Medtech: Specialty points and the doses they have on hand. */
    medicineSpecialties: bundle ? medicineSpecialties(bundle.campaign) : {},
    medicineDoses: bundle ? medicineDoses(bundle.campaign) : {},
    setMedicineSpecialties: (specialties: Record<string, number>) =>
      abilityStateMutation.mutate({
        abilityId: "medicine",
        state: { specialties, doses: bundle ? medicineDoses(bundle.campaign) : {} },
      }),
    setMedicineDoses: (doses: Record<string, number>) =>
      abilityStateMutation.mutate({
        abilityId: "medicine",
        state: { specialties: bundle ? medicineSpecialties(bundle.campaign) : {}, doses },
      }),

    /** Exec: the team and the slots their Rank supports. */
    execTeam: bundle ? execTeam(bundle.campaign, bundle.character) : null,
    setExecTeam: (members: unknown[]) =>
      abilityStateMutation.mutate({ abilityId: "teamwork", state: { members } }),
    abilityStateBusy: abilityStateMutation.isPending,
    /** The Luck Pool as the table sees it: what is left, and what it holds full. */
    luck: {
      remaining: bundle
        ? luckRemaining(bundle.vitals.luck_current, statsRecord(bundle.character))
        : 0,
      max: bundle ? luckPoolMax(statsRecord(bundle.character)) : 0,
    },
    /** Record the rolled check and let the GM narrate the outcome. */
    commitCheck: (pending: PendingCheck, roll: CheckRoll) =>
      check.mutate({
        pending,
        roll,
        ...(live?.state.status === "active"
          ? { encounter: { id: live.id, version: live.version } }
          : {}),
      }),
    checkBusy: check.isPending,
    checkToNarrate: checkToNarrate?.event ?? null,
    retryCheckNarration: () => {
      if (checkToNarrate && !checkNarration.isPending)
        checkNarration.mutate(checkToNarrate.promptId);
    },
    checkNarrationBusy: checkNarration.isPending,
    checkNarrationFailed:
      checkNarration.isError && checkNarration.variables === checkToNarrate?.promptId,
    dismissCombatError:
      death.error instanceof EncounterChangedError
        ? death.reset
        : combat.isError
          ? combat.reset
          : failedCombatCheck
            ? check.reset
            : reload.isError
              ? reload.reset
              : intervention.isError
                ? intervention.reset
                : contact.isError
                  ? contact.reset
                  : hold.isError
                    ? hold.reset
                    : boardMove.isError
                      ? boardMove.reset
                      : endTurn.isError
                        ? endTurn.reset
                        : undefined,
    attackFailed: combat.isError,
    /** The attack waiting on the player's dice, if any. */
    pendingAttack,
    /** The live fight, for the board and the initiative/status rail. */
    encounter: playback.frame?.live ?? bundle?.encounter ?? null,
    /**
     * Walk to a spot on the board. The engine decides how far they get; a
     * Move does not end the Turn, so the Action is still theirs afterwards.
     */
    protection:
      bundle && live && canProtect(live)
        ? {
            voice: voiceFor(bundle),
            idea:
              protectionIdea?.id === live.id && protectionIdea.version === live.version
                ? protectionIdea.idea
                : undefined,
            close: () => setProtectionIdea(null),
            reviewOffice: dispatchPlan.submit,
            commit: (choice: ProtectionChoice) =>
              intervention.mutate({
                bundle,
                choice,
                commandId: crypto.randomUUID(),
                submittedAt: Date.now(),
              }),
          }
        : undefined,
    contact:
      bundle && live
        ? {
            profile: contactProfile(bundle),
            idea:
              contactIdea?.id === live.id && contactIdea.version === live.version
                ? contactIdea.idea
                : undefined,
            close: () => setContactIdea(null),
            commit: (choice: ContactChoice) =>
              contact.mutate({
                bundle,
                choice,
                commandId: crypto.randomUUID(),
                submittedAt: Date.now(),
              }),
          }
        : undefined,
    holdAction: (choice: HoldChoice) => {
      if (bundle) hold.mutate({ bundle, choice, commandId: crypto.randomUUID() });
    },
    moveTo: (to: Point) => {
      if (bundle)
        boardMove.mutate({ bundle, to, commandId: crypto.randomUUID(), submittedAt: Date.now() });
    },
    /** Put rounds back in a gun, spending the Action the gate prices it at. */
    reload: (weaponItemId: string) => {
      if (bundle) reload.mutate({ bundle, weaponItemId, commandId: crypto.randomUUID() });
    },
    /** Call a shot on somebody, which posts the prompt the card resolves. */
    cancelShot: () => {
      if (pendingAttack) cancelShot.mutate(pendingAttack.eventId);
      else if (bundle?.encounter && openingAttackIntentFrom(bundle.events, bundle.encounter))
        cancelShot.mutate(bundle.encounter.id);
    },
    callShot: (targetId: string, weaponItemId: string) =>
      callShot.mutate({ targetId, weaponItemId }),
    /** Give up the rest of the Turn and let the hostiles take theirs. */
    endTurn: () => {
      if (bundle) endTurn.mutate(bundle);
    },
    /**
     * True while a Turn is being spent or handed over. The board is inert
     * throughout: a click landing mid-narration would be computed against a
     * bundle the server has already moved past, and combatant positions are
     * written last-write-wins.
     */
    turnBusy:
      intervention.isPending ||
      contact.isPending ||
      hold.isPending ||
      boardMove.isPending ||
      endTurn.isPending ||
      reload.isPending ||
      callShot.isPending,
    /** Roll the attack — the engine resolves To-Hit, damage and armor. */
    rollAttack: (pending: PendingAttack, option: AttackOption, luckSpend = 0) => {
      if (!bundle?.encounter) throw new Error("There is no encounter to attack in.");
      if (pending.encounterVersion !== bundle.encounter.version) throw new EncounterChangedError();
      const preview = previewAttack(snapshotFor(bundle), pending.target.id, option.weapon.itemId);
      if (preview.gap) throw new Error(preview.gap);
      if (owesASave(bundle)) throw new Error("Resolve the Death Save first.");
      const luck = clampLuckSpend(
        luckSpend,
        luckRemaining(bundle.vitals.luck_current, statsRecord(bundle.character)),
      );
      // Freeze the version, Luck pool and dice before animation begins.
      const request: RolledAttack = {
        bundle,
        pending,
        option,
        commandId: crypto.randomUUID(),
        result: rollPlayerShot(bundle.encounter.state, pending, option, preview.dv, luck),
      };
      return { result: request.result, commit: () => combat.mutate(request) };
    },
    combatBusy: combat.isPending,
    /** The Death Save the player owes before acting, if any. */
    pendingDeathSave,
    /** Preserve the roll and encounter snapshot from the moment the die was clicked. */
    rollDeathSave: (pending: PendingDeathSave) => {
      if (!bundle?.encounter) throw new Error("There is no encounter to save against.");
      if (pending.encounterVersion !== bundle.encounter.version) throw new EncounterChangedError();
      const request = {
        bundle,
        pending,
        commandId: crypto.randomUUID(),
        result: beginTurn(bundle.encounter.state),
      };
      return { result: request.result, commit: () => death.mutate(request) };
    },
    deathFailed: death.isError,
    deathBusy: death.isPending,
    rolls: bundle ? rollHistory(bundle.events) : [],
    /** Tally the session's Improvement Points once the job is over. */
    tallyIp: (playstyles: { primary: IpPlaystyle; secondary: IpPlaystyle }) =>
      ip.mutate(playstyles),
    ipTally: (ip.data as IpTally | undefined) ?? null,
    ipBusy: ip.isPending,
    ipError: (ip.error as Error | null) ?? null,
    /** The I.P. this job already paid, if it has been tallied. */
    ipAwarded: bundle?.campaign.ip_awarded ?? null,
    /** The job is over: completed, or the character died. Null while playing. */
    finished: bundle ? jobOutcome(bundle.campaign.status, bundle.runtime?.status ?? null) : null,
    /** Take the next job in this campaign, keeping the run's money and wounds. */
    backToLife: () => nextJobMutation.mutate(),
    backToLifeBusy: nextJobMutation.isPending,
    backToLifeError: (nextJobMutation.error as Error | null) ?? null,
    opening,
    turnActivity,
    /** A fight that has not started, and what else there is to do about it. */
    standoff,
    busy:
      playback.locked ||
      standoff.busy ||
      query.isFetching ||
      interpretPlay.isPending ||
      turn.isPending ||
      choose.isPending ||
      open.isPending ||
      check.isPending ||
      checkNarration.isPending ||
      evidence.isPending ||
      decoy.isPending ||
      dispatchPlan.pending ||
      combatJob.isPending ||
      terrain.isPending ||
      combat.isPending ||
      intervention.isPending ||
      contact.isPending ||
      hold.isPending ||
      boardMove.isPending ||
      endTurn.isPending ||
      reload.isPending ||
      callShot.isPending ||
      backupMutation.isPending ||
      cancelShot.isPending ||
      death.isPending,
    actionError,
    retry,
    canRetry:
      Boolean(bundle) &&
      (canRetryDeath ||
        canRetryAttack ||
        canRetryReload ||
        canRetryIntervention ||
        canRetryContact ||
        canRetryHold ||
        canRetryMove ||
        canRetryEndTurn ||
        canRetryCombatCheck ||
        Boolean(open.error ?? turn.error ?? choose.error)),
  };
}
