import { isQuietRetrievalPrompt } from "./authoredCombatJob";
import { isAuthoredCombatJob, isSiteCombatBriefing, isRetrievalClimax } from "@/engine";
/**
 * One Job turn and the checks it settles: `narrate` (ask the GM, then apply
 * what it proposed through the engine), the engine rolling what is small, and
 * `commitCheck`/`resolveCheck`/`commitOpposedCheck`. These call one another
 * in a loop (a turn may roll a check, and a settled check narrates another
 * turn), so they share a module rather than importing each other in a circle.
 * Split out of playOps.ts, which re-exports them. No React and no TanStack
 * Query in here.
 */

import { npcsNamedIn } from "@/features/cast/npcMentions";
import type { GmSuggestedAction } from "@/features/gm/gmResponse";
import { listSceneItems } from "@/lib/backend/chatInventory";
import {
  inventoryPlayerInput,
  inventoryRequestOf,
  sceneInventoryPrompt,
  establishSceneItems,
  applyChatInventory,
} from "@/features/campaign/chatInventory";
import { isInventoryAction } from "@/features/narration/chatInventory";
import { operaActionForExit, operaKnownFacts } from "@/engine/missions/nightAtTheOpera";
import { loadCurrentScene, trySceneAttack } from "@/features/scenes/sceneOps";
import { finishCombatAction, owesASave, snapshotFor } from "./combatOps";
import { payLuck } from "./rollCosts";
import { dossierForPrompt } from "@/features/atlas/placeDossiers";
import { checkResolvedInput, critNote } from "@/features/gm/checkResult";
import { sinceWords } from "@/features/life/lifeContextOps";
import { carryOnLine, saidBefore } from "@/features/narration/narratorRules";
import { PACKET_BUDGET, withinBudget } from "@/features/narration/packetBudget";
import { rollPendingCheck } from "./rollCheck";
import {
  BATTLEFIELD_PLAYTEST,
  battlefieldFor,
  composeAdventureScene,
  coverStatuses,
  DEFAULT_START,
  FACEDOWN_CHECK_ID,
  TIME_COSTS,
  advance,
  advanceClock,
  agreedMissionFee,
  areaOf,
  arenaForPlace,
  currentCombatant,
  deductionOffer,
  describePosition,
  directionName,
  getBeat,
  getDistrict,
  getPlace,
  getSkill,
  isCombatZone,
  judgeAction,
  readMoveReceiptData,
  knownTruths,
  mayRollItself,
  neighboursOf,
  partOfDay,
  placeFamiliarity,
  presentPeopleEventData,
  recognitionRoll,
  resolvePosition,
  resolveSkillId,
  truthsInMission,
  turnProvenanceDataIfAny,
  type LegalityVerdict,
  type MissionRuntime,
  type Opposition,
  type WoundStateCode,
  type Observation,
  adventureIdentity,
  goesForSomebody,
  holdJobFight,
  inTheWayLine,
  withoutThem,
} from "@/engine";
import { resolveWalkOns } from "@/features/cast/walkOnMention";
import { knownWalkOnNames } from "@/features/cast/walkOnNames";
import { alsoHereAt } from "@/features/life/alsoHere";
import { chronicleFor } from "@/features/campaign/chronicleModel";
import { saveLiveEncounter } from "@/features/campaign/encounterState";
import { injuryLine } from "@/features/campaign/injury";
import { applyItemUse, gadgetTurn, planItemUse } from "@/features/campaign/itemUse";
import { logBeatAdvanced } from "@/features/campaign/missionLog";
import { saveMissionRuntime } from "@/features/campaign/missionState";
import {
  oppositionProfileOf,
  reconcileFacedown,
  reconcileOpposition,
  rememberOpposition,
} from "@/features/campaign/npcOpposition";
import { pendingAnswer, askOracle } from "@/features/campaign/oracles";
import {
  applyPressure,
  pressureLines,
  readObservations,
  firedClockDue,
} from "@/features/campaign/pressure";
import { recognitionRecord, reputationProp } from "@/features/campaign/recognition";
import {
  combatCheckAwaitingNarration,
  opposedCheckEvent,
  skillCheckEvent,
} from "@/features/campaign/skillCheckLog";
import { applyInsight, insightLine } from "@/features/campaign/socialInsight";
import { buildGmContext, renderGmUserPrompt } from "@/features/gm/gmContext";
import { gmTurnFn } from "@/features/gm/gmTurn.server";
import {
  appendCampaignEvent,
  listCampaignEvents,
  setCampaignClock,
  setCampaignFlag,
  setInventoryQuantity,
  setNpcDisposition,
  type Json,
} from "@/lib/backend";
import { spendReady } from "@/features/campaign/homeReady";
import { distanceToTarget, findTarget } from "./attackPrompt";
import { renderCapabilityLines } from "./capabilityModel";
import {
  dvBandName,
  facedownOutcomeLine,
  facedownPrompt,
  pendingChecksFrom,
  snapToPublishedDv,
  type CheckRoll,
  type PendingCheck,
} from "./checkPrompt";
import { MOVE_EVENT, movePlayer } from "./combatFlow";
import { adventureOpening, beginAdventureEncounter } from "@/features/scenes/adventureEncounter";
import { jobFightEventData } from "@/engine/ledger";
import { spendTurn } from "./encounterModel";
import { jobOpposition, pendingJobFight } from "./jobFightRows";
import {
  characterSummary,
  findNpcByKey,
  localExpertIn,
  npcDispositionAfter,
  npcSummaries,
  recentEventLines,
} from "./playModel";
import { combatRoleEffects } from "./roleAbilityModel";
import { type PlayBundle, loadPlay, needsOpeningScene } from "./playBundleOps";
import { revealBeatTruths, applyJobSearch } from "./playTruthOps";
import { settleMission } from "./playSettleOps";

/**
 * How many checks one turn may put on the table at once. Two lets a compound
 * intent ("pick the lock while she watches the hall") be the two rolls it would
 * be at a table; more than that stops being a turn and starts being a queue.
 */
export const MAX_CHECKS_PER_TURN = 2;

/**
 * The rest of what the player said, for a result turn — empty when they said
 * nothing else, or during a fight, where a Turn is one action and the next is
 * theirs to choose.
 */
function carryOn(bundle: PlayBundle, promptEventId: string | undefined): string {
  if (bundle.encounter?.state.status === "active") return "";
  const { said } = saidBefore(bundle.events, promptEventId);
  return said ? ` ${carryOnLine(said)}` : "";
}

export async function narrate(
  bundle: PlayBundle,
  input: string,
  options: {
    logInput?: boolean;
    optionsRequested?: readonly string[];
    requestId?: string;
    submittedAt?: number;
    inventoryCheckSucceeded?: boolean;
    fixedResult?: boolean;
    resolvedCheckId?: string;
    /** This turn narrates a check the engine rolled itself; see rollWhatIsSmall. */
    autoRolled?: boolean;
  } = {},
): Promise<void | GmSuggestedAction[]> {
  // A typed request whose Move committed can be retried after the turn advances.
  // Recover its position from the loaded encounter and finish only the saved turn.
  const moveId = options.logInput === false ? undefined : options.requestId;
  const priorMove = moveId
    ? bundle.events.find(({ id, type }) => id === moveId && type === MOVE_EVENT)
    : undefined;
  if (priorMove) {
    const saved = readMoveReceiptData(priorMove.data);
    const live = bundle.encounter;
    if (live && saved?.encounterId === live.id && saved.finalVersion === live.version) {
      await finishCombatAction(bundle, live, bundle.beat?.id ?? null);
    }
    return;
  }
  if (
    isSiteCombatBriefing(bundle.mission, bundle.beat?.id) ||
    (bundle.mission?.extraction && !bundle.encounter)
  )
    throw new Error("Choose how to continue from the briefing.");
  if (
    !bundle.encounter &&
    !bundle.mission?.retrieval &&
    !options.fixedResult &&
    !options.optionsRequested &&
    options.logInput !== false &&
    (await trySceneAttack(bundle.campaign.id, input))
  )
    return;
  if (pendingJobFight(bundle.events)?.stage === "start" && !bundle.encounter)
    throw new Error("Decide what to do about them first.");
  const campaignId = bundle.campaign.id;
  const beatId = bundle.beat?.id ?? null;
  const beatFields = beatId ? { beat_id: beatId } : {};
  // Whether a stranger met this turn has heard of them: rolled once, before the
  // packet, and kept beside the narration it informed.
  const recognition = recognitionRoll(bundle.reputation.level);

  let requestId = options.requestId;
  if (!options.optionsRequested && options.logInput !== false) {
    const playerInput = await appendCampaignEvent({
      campaign_id: campaignId,
      type: "player_input",
      summary: input,
      data: (requestId ? { requestId } : {}) as Json,
      ...beatFields,
    });
    requestId ??= playerInput.id;
  }

  if (!bundle.mission || !bundle.runtime || !bundle.beat) {
    throw new Error("There is no active mission to play right now.");
  }
  const battlefieldPlaytest = bundle.mission.id === BATTLEFIELD_PLAYTEST.id;

  // What the character can actually do right now. The GM sees it so it stops
  // proposing the impossible; the gate below still refuses anything that slips
  // through, because a model is not an enforcement layer.
  let capability = snapshotFor(bundle);
  // The kit as it stands part-way through this turn. Using something up
  // changes what the rest of the turn may do with it, and `bundle` is the
  // caller's object — so the change lives here and the snapshot is rebuilt
  // from it rather than the parameter being reassigned under the narrowing
  // that proves the mission, runtime and beat exist.
  let kit = bundle.inventory;

  /**
   * Refuse an impossible action in the fiction rather than silently dropping
   * it: the reason goes on the ledger, so the player is told why and the GM's
   * next turn narrates it instead of proposing it again.
   */
  const refuse = async (verdict: Extract<LegalityVerdict, { ok: false }>): Promise<void> => {
    await appendCampaignEvent({
      campaign_id: campaignId,
      type: "action_refused",
      summary: `Not possible: ${verdict.reason}`,
      data: { code: verdict.code } as unknown as Json,
      ...beatFields,
    });
  };

  // Pressure that has come due arrives NOW, in this scene. Held back while a
  // fight is already running: a second threat walking in mid-firefight is not
  // tension, it is two encounters wearing one coat, and the engine has no way
  // to fold the newcomers into an initiative order that is already turning.
  const liveFight = bundle.encounter?.state.status === "active" ? bundle.encounter : null;
  const fightRunning = liveFight !== null;
  //
  // Read now and SPENT only once the narrator has answered (below): spent
  // first, a failed model call took the threat and the answer with it.
  const due =
    battlefieldPlaytest || fightRunning || options.fixedResult || options.optionsRequested
      ? null
      : await firedClockDue(campaignId, { beatId });
  const arrived = due?.arrived ?? null;

  // Whatever the GM asked last turn, answered by dice it never saw. Skipped on
  // an options turn: the player is thinking, and nobody lived through anything.
  const pending =
    battlefieldPlaytest || options.optionsRequested || options.fixedResult
      ? null
      : await pendingAnswer(campaignId);
  const answered = pending?.answer ?? null;

  const turnMinutes = options.fixedResult || options.optionsRequested ? 0 : TIME_COSTS.quick;
  const jobPosition = resolvePosition(bundle.campaign.location_key ?? DEFAULT_START);
  const jobDistrict = jobPosition ? getDistrict(jobPosition.districtKey) : undefined;
  const current = battlefieldPlaytest ? null : await loadCurrentScene(campaignId);
  const sceneIdentity = adventureIdentity(campaignId, bundle.mission.id, beatId);
  const savedScene = current?.scene.anchor === `adventure-v1:${sceneIdentity}` ? current : null;
  const arena = liveFight ? battlefieldFor(liveFight) : null;
  const cover = arena && liveFight ? coverStatuses(arena, liveFight.cover) : [];
  const encounterStart = battlefieldPlaytest
    ? bundle.events.map((event) => event.type).lastIndexOf("encounter_started")
    : 0;
  const sceneEvents = battlefieldPlaytest
    ? encounterStart === -1
      ? []
      : bundle.events.slice(encounterStart)
    : bundle.events;
  // Who is still in the way here, after every fight the player found another way out of.
  const inTheWay = jobOpposition(bundle.events, beatId);
  const context = buildGmContext({
    ...(inTheWay.cleared && { cleared: inTheWay.cleared }),
    ...(arena
      ? {
          battlefield: {
            label: arena.label,
            standingCover: [
              ...new Set(cover.filter((piece) => !piece.destroyed).map((piece) => piece.label)),
            ],
            destroyedCover: [
              ...new Set(cover.filter((piece) => piece.destroyed).map((piece) => piece.label)),
            ],
            shotBlockingStructures: [
              ...new Set(
                arena.environment?.structures
                  .filter((structure) => structure.blocksShots)
                  .map((structure) => structure.label),
              ),
            ],
          },
        }
      : {}),
    ...(savedScene?.scene.context
      ? {
          savedScene: {
            facts: savedScene.scene.context.facts,
            status: savedScene.status,
            summary: savedScene.summary,
          },
        }
      : {}),
    // Once this beat has been narrated, the scene was set on that turn, and
    // every turn after it is mid-scene.
    ...(needsOpeningScene(bundle) ? {} : { sceneSet: true }),
    ...(!battlefieldPlaytest && jobDistrict
      ? {
          place: {
            where: describePosition(bundle.campaign.location_key ?? DEFAULT_START),
            district: jobDistrict.name,
            area: areaOf(jobDistrict.key)?.name ?? "Night City",
            security: jobDistrict.security,
            // The same canon the Life screen gets. A job at a named building
            // should describe that building, not a plausible one.
            ...(() => {
              const at = resolvePosition(bundle.campaign.location_key ?? DEFAULT_START);
              const blurb = at?.placeKey ? getPlace(at.placeKey)?.blurb?.trim() : undefined;
              const written = dossierForPrompt(at?.placeKey, jobDistrict.key);
              // A job at a building the character has cased before should not
              // be introduced to them as though they had never seen it.
              const read = at?.placeKey
                ? placeFamiliarity(
                    at.placeKey,
                    bundle.places[at.placeKey],
                    bundle.campaign.day,
                    // A job on the character's own ground should not brief them
                    // on the streets they grew up on.
                    localExpertIn(bundle.character, at.districtKey),
                  )
                : null;
              return {
                ...(blurb ? { blurb } : {}),
                ...(written ? { dossier: written.text } : {}),
                ...(read
                  ? {
                      familiarity: {
                        visits: read.visits,
                        standing: read.standing,
                        since: sinceWords(read.daysSince),
                        known: read.known,
                        asALocal: read.asALocal,
                        ...(read.localExpert ? { localExpert: read.localExpert } : {}),
                      },
                    }
                  : {}),
              };
            })(),
            // Who the place has standing in it, with the face the player will be
            // shown, so the picture follows the words (see features/cast/ambientPeople.ts).
            ...(() => {
              const place = bundle.campaign.location_key ?? DEFAULT_START;
              const here = alsoHereAt(
                campaignId,
                place,
                knownWalkOnNames(bundle.events, place),
              ).lines;
              return here.length ? { alsoHere: here } : {};
            })(),
            gangs: jobDistrict.gangs,
            combatZone: isCombatZone(jobDistrict.key),
            nearby: withinBudget(jobDistrict.locations, PACKET_BUDGET.nearby).map((l) => l.name),
            neighbours: neighboursOf(bundle.campaign.location_key ?? DEFAULT_START).map(
              (n) => `${n.name} — ${directionName(n.direction)}, ${n.minutes} min`,
            ),
          },
        }
      : {}),
    mission: bundle.mission,
    ...(bundle.mission.retrieval
      ? {
          agreedFee: agreedMissionFee(bundle.mission, bundle.agreedPayout),
          clock: partOfDay(bundle.campaign.minute),
          turnMinutes,
        }
      : {}),
    beat: bundle.beat,
    // Only what they have found. The rest of what the job is holding is not in
    // the prompt at all.
    //
    // Across the whole job rather than this beat: a thing learned in the office
    // is still known in the warehouse, and a conclusion drawn from it has to be
    // narratable in the scene the character is standing in.
    ...(() => {
      // Nothing to say while `campaign_truths` is unmigrated: with no record of
      // what has been found, every truth reads as undiscovered and every
      // conclusion as unreachable.
      const discovered = bundle.truthsAvailable ? bundle.discoveredTruths : [];
      const all = truthsInMission({
        missionId: bundle.mission.id,
        beats: bundle.mission.beats,
      });
      const found = [
        ...operaKnownFacts(bundle.runtime),
        ...knownTruths(all, discovered).map((truth) => truth.fact),
      ];
      // There is something to be worked out and the pieces are in hand. The
      // model is told THAT and the number, never what the conclusion is: the
      // prerequisites were earned, so the offer is a pay-off rather than a hint.
      const offer = deductionOffer(all, discovered);
      return {
        ...(found.length ? { discoveredBeatTruths: found } : {}),
        ...(offer ? { deduction: offer } : {}),
      };
    })(),
    availableExits: bundle.beat.evidenceDecision
      ? []
      : bundle.availableExits.filter((exit) => !operaActionForExit(bundle.runtime, exit.to)),
    // Where they are standing goes with the sheet, so the Skill list reports
    // Local Expert for this district rather than for whichever one they know.
    character: {
      ...characterSummary(
        bundle.character,
        bundle.vitals,
        bundle.inventory,
        bundle.cyberware,
        jobPosition?.districtKey ?? null,
      ),
      ...reputationProp(bundle.reputation, recognition),
      ...(bundle.injury ? { injury: injuryLine(bundle.injury) } : {}),
    },
    objectives: bundle.runtime.objectives,
    // With the day, so somebody who has closed up plays that way on a job too.
    npcsPresent: battlefieldPlaytest ? [] : npcSummaries(bundle.npcs, bundle.campaign.day),
    recentEvents: recentEventLines(sceneEvents),
    capabilities: renderCapabilityLines(capability),
    ...(!battlefieldPlaytest
      ? {
          pressure: pressureLines(bundle.pressure),
          standings: bundle.standings,
          chronicle: chronicleFor({
            day: bundle.campaign.day,
            events: bundle.events,
            standings: bundle.factionStandings,
            pressure: pressureLines(bundle.pressure),
            npcs: bundle.npcs,
            situationKeys: [],
            tally: bundle.tally,
          }),
        }
      : {}),
    ...(arrived ? { arrived: arrived.payoff } : {}),
    ...(!battlefieldPlaytest && bundle.complication
      ? { complication: bundle.complication.text }
      : {}),
    ...(answered ? { oracle: { question: answered.question, answer: answered.answer } } : {}),
    ...(options.optionsRequested
      ? { optionsRequested: true, visibleActions: options.optionsRequested }
      : {}),
  });

  const inventoryLocation = bundle.campaign.location_key ?? DEFAULT_START;
  const itemsHere =
    !options.fixedResult && !options.optionsRequested
      ? await listSceneItems(campaignId, inventoryLocation)
      : [];
  const gm = await gmTurnFn({
    data: { userPrompt: renderGmUserPrompt(context, input) + sceneInventoryPrompt(itemsHere) },
  });
  // Asking for ideas never records a turn or applies the model’s proposed changes.
  if (options.optionsRequested) return gm.suggestedActions;

  // Validate the same opening we will commit before consuming pending events
  // or posting a narration. Only one battle can own this beat.
  const start = gm.proposedActions.find((action) => action.kind === "start_encounter");
  // A scene introduction or a check result is not a new decision to fight.
  const inquiry = bundle.mission.investigation;
  const swung = options.logInput !== false && goesForSomebody(input);
  const asked =
    start &&
    !options.fixedResult &&
    !(inquiry && options.logInput === false) &&
    !bundle.encounter &&
    !bundle.mission.retrieval &&
    !bundle.mission.extraction &&
    !isAuthoredCombatJob(bundle.mission.id) &&
    // Whoever was seen off here stays seen off, unless the player goes after them.
    (!inTheWay.cleared || swung)
      ? adventureOpening(bundle.mission, bundle.beat, start)
      : null;
  const fewer = asked && withoutThem(asked, inTheWay.gone);
  const opening = fewer?.enemies.length ? fewer : asked;
  if (opening) {
    if (savedScene?.status === "resolved")
      throw new Error("This fight is already over. Continue the Job.");
    const site = jobPosition?.placeKey ?? bundle.mission.offer?.placeKey;
    if (!opening.arena && site) opening.arena = arenaForPlace(site);
    if (!savedScene)
      composeAdventureScene({
        identity: sceneIdentity,
        locationKey: inventoryLocation,
        name: opening.name,
        arena: opening.arena,
        facts: opening.sceneFacts,
        enemies: opening.enemies,
      });
  }
  // Nobody is on the board yet. The player has the chance to do something else about it
  // first, and `startJobFight` starts it if they do not (jobStandoffOps.ts).
  const named = new Set(gm.presentPeople?.map((name) => name.trim().toLowerCase()));
  const present = named.size
    ? npcsNamedIn(gm.narration).filter(
        (npc) => named.has(npc.name.toLowerCase()) || named.has(npc.id),
      )
    : [];
  const held =
    opening && !battlefieldPlaytest
      ? holdJobFight(opening, {
          others: present.map(({ id, name }) => ({ id, name })),
          typed: swung,
          again: inTheWay.again,
        })
      : null;

  const inventoryReady =
    !options.fixedResult &&
    !gm.proposedActions.some(
      (action) =>
        action.kind === "skill_check" ||
        action.kind === "opposed_check" ||
        action.kind === "facedown" ||
        action.kind === "attack" ||
        action.kind === "start_encounter",
    );
  if (inventoryReady) {
    await establishSceneItems({
      campaignId,
      locationKey: inventoryLocation,
      offers: gm.sceneItems ?? [],
      narration: gm.narration,
      events: bundle.events,
      takes: gm.proposedActions.filter(isInventoryAction),
      ...(options.inventoryCheckSucceeded !== undefined
        ? { checkSucceeded: options.inventoryCheckSucceeded }
        : {}),
    });
  }
  // The narrator has what arrived and what the dice answered: now they happened.
  await due?.commit();
  await pending?.commit();

  // Speculative prose written before placement can contradict both the saved positions and the
  // still-unread transfer order, so there the engine says who is in the way and nothing more.
  const withheld = !!(opening && inquiry && bundle.beat.scene);
  if (!withheld || held) {
    const presence = withheld ? [] : present.map((npc) => npc.name);
    await appendCampaignEvent({
      campaign_id: campaignId,
      type: "gm_narration",
      summary: withheld && held ? inTheWayLine(held) : gm.narration,
      data: {
        ...(held && jobFightEventData(held)),
        endsWithDecision: gm.endsWithDecision,
        suggestedActions: options.fixedResult || held ? [] : gm.suggestedActions,
        ...(options.resolvedCheckId ? { resolvedCheckId: options.resolvedCheckId } : {}),
        ...(presence.length && presentPeopleEventData(presence)),
        // Resolved HERE, once, with the campaign+place seed the response schema
        // never sees — never re-picked on a later render, so a walk-on's face
        // stays the same face across scrollback and reload.
        walkOns: (() => {
          const here = alsoHereAt(campaignId, bundle.campaign.location_key ?? DEFAULT_START);
          return resolveWalkOns(gm.walkOns, here.seed, here.subjects, {
            text: gm.narration,
            known: knownWalkOnNames(bundle.events, bundle.campaign.location_key ?? DEFAULT_START),
          });
        })(),
        // Where this was written, which is how a name learned here is found again.
        at: bundle.campaign.location_key ?? DEFAULT_START,
        // Which prompt, at which version, asked which model — and who answered.
        // Built here rather than spelled out, per ledger.ts.
        ...turnProvenanceDataIfAny(gm.provenance),
        ...recognitionRecord(recognition),
      } as unknown as Json,
      ...beatFields,
    });
  }
  if (options.fixedResult) return;

  // Held, not answered: the dice are thrown on the next turn, so the turn that
  // asked was written without knowing.
  if (!options.fixedResult) await askOracle(campaignId, gm.question);

  // The city keeps its own time during a job, not only between them. Each turn
  // costs a few minutes, so rent, bills and the calendar stay real while the
  // player is working. TIME_COSTS are app pacing, not published rules.
  let clock = advanceClock(bundle.campaign, turnMinutes);

  // What the city noticed. The model reported; engine/clocks.ts prices it.
  //
  // One player action narrates more than once (the attempt, then the check it
  // proposed, then the result), and a model describing the same body each time
  // would be charged for it each time. An identical report to the one just
  // recorded is treated as the same event restated, not a second one.
  // A find used this turn has its say before anything is priced
  // (engine/gadgets.ts). A Job's turn costs fixed minutes, so a quick find
  // changes nothing here; quiet and remote ones change what the city noticed.
  const finds = gadgetTurn({
    capability,
    proposed: gm.proposedActions,
    reports: readObservations(gm.observations),
    timed: false,
    report: (observation) => ({ observation: observation as Observation, factionId: null }),
  });
  for (const line of finds.lines) {
    await appendCampaignEvent({
      campaign_id: campaignId,
      type: "life_action",
      summary: line.summary,
      data: (line.roll ? { roll: line.roll } : {}) as unknown as Json,
      ...beatFields,
    });
  }
  const observed = finds.reports;
  if (observed.length) {
    await applyPressure(campaignId, observed, {
      beatId,
      notAgainAfter: bundle.events,
      districtKey:
        resolvePosition(bundle.campaign.location_key ?? DEFAULT_START)?.districtKey ?? null,
    });
  }

  // A proposed check or attack is NOT rolled here: it is posted to the ledger as
  // a prompt and waits for the player's dice (see commitCheck / commitAttack).
  //
  // Up to MAX_CHECKS_PER_TURN checks may be posted, so "pick the lock while she
  // watches the hall" is the two rolls it would be at a table — but only for
  // genuinely distinct skills, and never alongside an attack, which stays
  // strictly one at a time because combat resolves in sequence.
  const postedSkillIds = new Set<string>();
  let attackPosted = false;
  let live = bundle.encounter;

  // Resolving a check narrates again, which can propose more. Budget against the
  // prompts already outstanding so a chain of turns cannot grow the queue without
  // bound — the player should always be able to clear the table.
  const outstanding = pendingChecksFrom(
    bundle.events,
    bundle.character,
    bundle.vitals.wound_state as WoundStateCode,
    {
      vitals: bundle.vitals,
      inventory: bundle.inventory,
      cyberware: bundle.cyberware,
      districtKey: jobPosition?.districtKey ?? null,
      reputation: bundle.reputation.level,
    },
  ).length;
  const checkBudget = Math.max(0, (fightRunning ? 1 : MAX_CHECKS_PER_TURN) - outstanding);

  // A single typed request has one durable movement command ID. A second
  // leg needs another player decision, especially around a pending roll.
  let movementProposed = false;
  for (const action of gm.proposedActions) {
    // What to do about the fight is the only thing on the table.
    if (held && action.kind !== "use_item") continue;
    if (isInventoryAction(action)) {
      if (!inventoryReady || !requestId || options.inventoryCheckSucceeded === false) continue;
      const transferred = await applyChatInventory({
        campaignId,
        locationKey: inventoryLocation,
        requestId,
        beatId,
        action,
        events: bundle.events,
      });
      if (transferred) {
        kit = transferred;
        capability = snapshotFor({ ...bundle, inventory: kit });
      }
    } else if (action.kind === "skill_check") {
      if (attackPosted || postedSkillIds.size >= checkBudget) {
        console.warn(
          `GM proposed a "${action.skillId}" check with no room left this turn ` +
            `(budget ${checkBudget}, ${outstanding} already on the table) — not offered.`,
        );
        continue;
      }
      // The model names skills in prose; the engine only knows printed ids.
      const skillId = resolveSkillId(action.skillId);
      if (!skillId) {
        console.warn(`GM proposed an unknown skill: "${action.skillId}" — no check offered.`);
        continue;
      }
      if (postedSkillIds.has(skillId)) continue; // the same skill twice is one roll
      const legal = judgeAction(capability, {
        kind: "skill_check",
        skillId,
        intent: action.intent,
      });
      if (!legal.ok) {
        await refuse(legal);
        continue;
      }
      const skillName = getSkill(skillId).name;
      const dv = snapToPublishedDv(action.dv);
      const band = dvBandName(dv);
      postedSkillIds.add(skillId);
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "check_prompt",
        summary: `${skillName} check — DV ${dv}${band ? ` (${band})` : ""}`,
        data: {
          skillId,
          skillName,
          dv,
          intent: action.intent,
          // Who it is aimed at, when it is aimed at a person. Without this a
          // Social check against a DV named nobody and so could read nobody.
          ...(action.npcKey ? { npcKey: action.npcKey } : {}),
          ...(action.npcName ? { npcName: action.npcName } : {}),
          // The narrator's half of whether this may roll itself.
          ...(action.stakes === "low" ? { stakes: "low" } : {}),
        } as unknown as Json,
        ...beatFields,
      });
    } else if (action.kind === "facedown") {
      // A standoff is a check like any other: it takes a slot in this turn's
      // budget, and only one is ever on the table at once.
      if (attackPosted || postedSkillIds.size >= checkBudget) {
        console.warn("GM proposed a facedown with no room left this turn — not offered.");
        continue;
      }
      if (postedSkillIds.has(FACEDOWN_CHECK_ID)) continue;
      postedSkillIds.add(FACEDOWN_CHECK_ID);
      // Somebody the campaign has measured stares back with their own COOL and
      // Reputation, not with what the model said tonight.
      const known = reconcileFacedown(
        { cool: action.opposingCool, reputation: action.opposingReputation },
        oppositionProfileOf(findNpcByKey(bundle.npcs, action.npcKey, action.npcName)),
      );
      const prompt = facedownPrompt({
        ...action,
        opposingCool: known.cool,
        opposingReputation: known.reputation,
        remembered: known.remembered,
      });
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "check_prompt",
        summary: prompt.summary,
        data: prompt.data as unknown as Json,
        ...beatFields,
      });
    } else if (action.kind === "opposed_check") {
      if (attackPosted || postedSkillIds.size >= checkBudget) {
        console.warn(
          `GM proposed an opposed "${action.skillId}" check with no room left this turn ` +
            `(budget ${checkBudget}, ${outstanding} already on the table) — not offered.`,
        );
        continue;
      }
      const skillId = resolveSkillId(action.skillId);
      const opposingSkillId = resolveSkillId(action.opposingSkillId);
      if (!skillId || !opposingSkillId) {
        console.warn(
          `GM proposed an opposed check naming an unknown skill ` +
            `("${action.skillId}" vs "${action.opposingSkillId}") — no check offered.`,
        );
        continue;
      }
      if (postedSkillIds.has(skillId)) continue; // the same skill twice is one roll
      const legalOpposed = judgeAction(capability, {
        kind: "opposed_check",
        skillId,
        intent: action.intent,
      });
      if (!legalOpposed.ok) {
        await refuse(legalOpposed);
        continue;
      }
      postedSkillIds.add(skillId);

      // The world remembers: an NPC the campaign has already measured opposes
      // with the numbers it measured, not with whatever the model says today.
      const npc = findNpcByKey(bundle.npcs, action.npcKey, action.npcName);
      const { opposition, remembered } = reconcileOpposition(
        {
          name: action.npcName,
          skillId: opposingSkillId,
          skillLevel: action.opposingSkillLevel,
          statValue: action.opposingStatValue,
        },
        oppositionProfileOf(npc),
      );

      const skillName = getSkill(skillId).name;
      const opposingSkill = getSkill(opposingSkillId);
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "check_prompt",
        summary: `${skillName} check — opposed by ${action.npcName} (${opposingSkill.name})`,
        data: {
          skillId,
          skillName,
          intent: action.intent,
          opposition: {
            npcKey: action.npcKey,
            npcName: action.npcName,
            skillId: opposingSkillId,
            skillLevel: opposition.skillLevel,
            statValue: opposition.statValue,
            remembered,
          },
        } as unknown as Json,
        ...beatFields,
      });
    } else if (action.kind === "use_item") {
      // The same two-step Life runs: legality decides whether they may, and
      // consumables.ts decides what is left afterwards. A Job could not say
      // this at all before, so a mission narrated the last ampoule going in
      // and left it on the sheet.
      const legalUse = judgeAction(capability, {
        kind: "use_item",
        item: action.item,
        quantity: action.quantity,
      });
      if (!legalUse.ok) {
        await refuse(legalUse);
        continue;
      }
      const use = planItemUse({
        capability,
        inventory: kit,
        item: action.item,
        quantity: action.quantity,
      });
      for (const write of use.writes) await setInventoryQuantity(write.id, write.quantity);
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "life_action",
        summary: use.summary,
        data: {
          item: use.itemId,
          quantity: use.consumed ? use.spent : action.quantity,
          intent: action.intent,
          consumed: use.consumed,
          ...(use.consumed ? { remaining: use.remaining } : {}),
        } as unknown as Json,
        ...beatFields,
      });
      // The kit changed under the snapshot the rest of this turn judges
      // against: a second use of the last flare has to be refused, not granted
      // because the check ran against the inventory as it was when we started.
      kit = applyItemUse(kit, use);
      capability = snapshotFor({ ...bundle, inventory: kit });
    } else if (action.kind === "advance_beat") {
      // Inquiry choices go through takeExit. A fight and a beat change
      // cannot share a turn.
      if (
        live ||
        opening ||
        inquiry ||
        bundle.mission.retrieval ||
        bundle.mission.extraction ||
        isAuthoredCombatJob(bundle.mission.id) ||
        bundle.beat.evidenceDecision ||
        operaActionForExit(bundle.runtime, action.to)
      )
        continue;
      // Only the model's proposed advancement is allowed to be wrong. Everything
      // after it is our own bookkeeping, and a failure there must surface — a
      // catch around the settlement is what hid a job silently failing to close.
      let next: MissionRuntime | null = null;
      try {
        next = advance(bundle.mission, bundle.runtime, action.to);
      } catch {
        next = null; // the model named an exit that is not available; stay put
      }
      if (next) {
        await saveMissionRuntime(campaignId, next);
        await revealBeatTruths(bundle, bundle.mission, action.to);
        await logBeatAdvanced(campaignId, {
          mission: bundle.mission,
          fromBeatId: bundle.beat.id,
          toBeat: getBeat(bundle.mission, action.to),
        });
        // Moving between beats is travel, legwork, waiting — an errand's worth
        // of the evening, not a heartbeat.
        clock = advanceClock(clock, TIME_COSTS.errand);
        if (next.status === "completed") {
          await settleMission({ ...bundle, runtime: next }, next, bundle.mission);
        }
      }
    } else if (action.kind === "start_encounter") {
      if (live || !opening) continue;
      const roleEffects = combatRoleEffects(bundle.campaign, bundle.character, bundle.cyberware);
      const opened = await beginAdventureEncounter({
        ...opening,
        campaignId,
        characterId: bundle.campaign.character_id,
        beatId,
        locationKey: inventoryLocation,
        missionId: bundle.mission.id,
        character: bundle.character,
        vitals: bundle.vitals,
        inventory: kit,
        cyberware: bundle.cyberware,
        ...(roleEffects ? { roleEffects } : {}),
      });
      // Anyone who beat the player on Initiative has already acted; what they
      // did is on the encounter_started event, so the GM reads it with the
      // scene rather than having it surface a turn late.
      live = opened.live;
    } else if (action.kind === "attack") {
      if (attackPosted || postedSkillIds.size > 0) continue;
      if (!live || live.state.status !== "active") continue;
      const target = findTarget(live, action.targetId);
      if (!target || target.defeated || target.isPlayer) continue;
      // The range is measured off positions, not taken from the proposal. The
      // model names WHO is being shot at; the engine knows how far away they are.
      const metres = distanceToTarget(live, target.id);
      const legalAttack = judgeAction(capability, {
        kind: "attack",
        targetKey: action.targetId,
        distance: metres,
      });
      if (!legalAttack.ok) {
        await refuse(legalAttack);
        continue;
      }
      attackPosted = true;
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "attack_prompt",
        summary: `Attack ${target.name} at ${metres}m`,
        data: {
          targetId: target.id,
          targetName: target.name,
          distance: metres,
          intent: action.intent,
        } as unknown as Json,
        ...beatFields,
      });
    } else if (action.kind === "move") {
      if (
        movementProposed ||
        attackPosted ||
        postedSkillIds.size ||
        !live ||
        live.state.status !== "active"
      )
        continue;
      movementProposed = true;
      const target = findTarget(live, action.targetId);
      if (!target) continue;
      const moved = await movePlayer({
        commandId: moveId ?? crypto.randomUUID(),
        submittedAt: options.submittedAt,
        campaignId,
        beatId,
        live,
        capability,
        targetId: target.id,
        targetName: target.name,
        towards: action.towards,
        intent: action.intent,
      });
      if (moved.refusal) await refuse(moved.refusal);
      live = moved.live;
      capability = snapshotFor({ ...bundle, inventory: kit, encounter: live });
    }
  }

  // The world remembers. Every one of these was being parsed and thrown away:
  // the GM proposes "the alarm was raised" and "she trusts you less" most turns,
  // and a campaign that forgets them is the reset-button amnesia the brief
  // forbids.
  for (const delta of gm.stateDeltas) {
    if (delta.kind === "note") {
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "gm_note",
        summary: delta.text,
        data: {} as Json,
        ...beatFields,
      });
    } else if (delta.kind === "set_flag") {
      await setCampaignFlag(campaignId, delta.flag);
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "flag_set",
        summary: `Night City noted: ${delta.flag.replace(/_/g, " ")}`,
        data: { flag: delta.flag } as unknown as Json,
        ...beatFields,
      });
    } else if (delta.kind === "npc_disposition") {
      // Only somebody the campaign already knows.
      //
      // This used to file a new row for any key the model named, keyed by the
      // key itself — so the narrator could put a person into campaign_npcs
      // with a machine id for a name. That is the model authoring the cast,
      // which PRODUCT.md rules out twice ("prefer the existing cast", and
      // "infinite procedural NPCs" as an anti-goal), and it landed in the one
      // table AGENTS.md flags as having no uniqueness constraint on
      // (campaign_id, npc_id).
      //
      // Life has always worked this way; the two paths disagreeing was the
      // accident. A person the model wants to matter arrives through the cast
      // and the world tick, which is where people come from.
      const npc = findNpcByKey(bundle.npcs, delta.npcKey);
      if (!npc) {
        console.warn(
          `GM moved the disposition of "${delta.npcKey}", who is not in this campaign's cast — ignored.`,
        );
        continue;
      }
      const { disposition } = npcDispositionAfter(npc, delta.delta);
      await setNpcDisposition(npc.id, disposition);
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "npc_disposition",
        summary:
          `${npc.name} ${delta.delta >= 0 ? "warms to" : "cools on"} you ` +
          `(${delta.delta >= 0 ? "+" : ""}${delta.delta}).`,
        data: { npcKey: delta.npcKey, delta: delta.delta } as unknown as Json,
        ...beatFields,
      });
    }
  }

  await setCampaignClock(campaignId, clock);
  if (live && live !== bundle.encounter && !attackPosted && postedSkillIds.size === 0) {
    await finishCombatAction(bundle, live, beatId);
  }

  // Only worth a reload when the narrator actually marked something small.
  const markedSmall = gm.proposedActions.some(
    (a) => a.kind === "skill_check" && a.stakes === "low",
  );
  if (markedSmall && !options.fixedResult && !options.autoRolled) {
    await rollWhatIsSmall(bundle);
  }
}

/**
 * Roll the one check this turn posted, if it is small enough not to need the
 * player — the Job half of the Life rule of the same name.
 *
 * Never in a fight: a roll there is somebody's Turn. Never when the turn posted
 * two checks: rolling one and leaving the other would reorder what the player
 * was asked. Settled through `resolveCheck`, the path the button takes, so the
 * ledger, the Luck (none) and the follow-up narration are the button's.
 */
async function rollWhatIsSmall(before: PlayBundle): Promise<void> {
  const posted = new Set(before.events.map((e) => e.id));
  const fresh = await loadPlay(before.campaign.id);
  if (fresh.encounter?.state.status === "active") return;
  const newChecks = pendingChecksFrom(
    fresh.events,
    fresh.character,
    fresh.vitals.wound_state as WoundStateCode,
    {
      vitals: fresh.vitals,
      inventory: fresh.inventory,
      cyberware: fresh.cyberware,
      districtKey:
        resolvePosition(fresh.campaign.location_key ?? DEFAULT_START)?.districtKey ?? null,
      reputation: fresh.reputation.level,
    },
  ).filter((p) => !posted.has(p.eventId));
  if (newChecks.length !== 1) return;
  const check = newChecks[0]!;
  const prompt = fresh.events.find((e) => e.id === check.eventId);
  const marked = (prompt?.data as { stakes?: unknown } | null)?.stakes === "low";
  if (
    !mayRollItself({
      lowStakes: marked,
      dv: check.dv,
      opposed: check.opposition !== null,
      inCombat: false,
    })
  ) {
    return;
  }
  const roll = rollPendingCheck({
    campaign: fresh.campaign,
    character: fresh.character,
    vitals: fresh.vitals,
    inventory: fresh.inventory,
    cyberware: fresh.cyberware,
    pending: check,
  });
  await resolveCheck(fresh, check, roll, { auto: true });
}

/** Checks use the same Action budget as shooting and reloading. */
export async function commitCheck(
  bundle: PlayBundle,
  pending: PendingCheck,
  roll: CheckRoll,
): Promise<void> {
  const live = bundle.encounter;
  if (live?.state.status !== "active") return resolveCheck(bundle, pending, roll);

  if (owesASave(bundle)) throw new Error("Resolve the Death Save first.");
  const legal = judgeAction(snapshotFor(bundle), {
    kind: roll.kind === "opposed" ? "opposed_check" : "skill_check",
    skillId: pending.skillId,
    intent: pending.intent,
  });
  if (!legal.ok) throw new Error(legal.reason);
  const input = checkOutcomeInput(pending, roll);
  const event = checkReceipt(bundle, pending, roll, {
    encounterId: live.id,
    combatNarration: input,
  });
  const player = currentCombatant(live.state)!;
  const data = live.data[player.id]!;
  const saved = await saveLiveEncounter(
    {
      ...live,
      data: {
        ...live.data,
        [player.id]: { ...data, turn: spendTurn(data.turn, live.state.round, legal.cost) },
      },
    },
    null,
    [],
    { event, expectedLuck: bundle.vitals.luck_current },
  );
  await payReady(bundle, roll);
  const spent = { ...bundle, encounter: saved };
  try {
    // These consequences are handled once, after the roll. Narration retries
    // read the receipt and never run the search or social effects again.
    const extra = await checkOutcomeDetails(spent, pending, roll);
    const fresh = { ...spent, events: await listCampaignEvents(bundle.campaign.id) };
    try {
      await narrateCombatCheck(fresh, pending.eventId, checkOutcomeInput(pending, roll, extra));
    } catch {
      // The receipt stays visible and offers a narration retry.
    }
  } finally {
    await finishCombatAction(spent, saved, pending.beatId);
  }
}

export async function retryCombatCheckNarration(
  bundle: PlayBundle,
  promptId: string,
): Promise<void> {
  if (bundle.encounter?.state.status !== "active") return;
  const events = await listCampaignEvents(bundle.campaign.id);
  const pending = combatCheckAwaitingNarration(events, bundle.encounter.id);
  if (pending?.promptId === promptId) {
    await narrateCombatCheck({ ...bundle, events }, promptId, pending.input);
  }
}

async function narrateCombatCheck(bundle: PlayBundle, promptId: string, input: string) {
  await narrate(bundle, input, { logInput: false, fixedResult: true, resolvedCheckId: promptId });
}

function checkReceipt(
  bundle: PlayBundle,
  pending: PendingCheck,
  roll: CheckRoll,
  options: { auto?: boolean; encounterId?: string; combatNarration?: string },
) {
  const context = {
    luckSpent: roll.luckSpent,
    skillId: pending.skillId,
    skillName: pending.skillName,
    intent: pending.intent,
    promptEventId: pending.eventId,
    beatId: pending.beatId,
    ...options,
  };
  return roll.kind === "opposed"
    ? opposedCheckEvent(bundle.campaign.id, roll.result, {
        ...context,
        ...(pending.opposition ? { npcKey: pending.opposition.npcKey } : {}),
      })
    : skillCheckEvent(bundle.campaign.id, roll.result, context);
}

/** What they got ready at home was for one roll, and that was it. */
async function payReady({ campaign, ready }: PlayBundle, roll: CheckRoll): Promise<void> {
  if (roll.readied && ready && campaign.current_mission_id)
    await spendReady(campaign.id, ready, campaign.current_mission_id);
}

/** Job checks outside combat can move the scene after narration. */
async function resolveCheck(
  bundle: PlayBundle,
  pending: PendingCheck,
  roll: CheckRoll,
  opts: { auto?: boolean } = {},
): Promise<void> {
  const campaignId = bundle.campaign.id;
  const input = checkOutcomeInput(pending, roll);
  await appendCampaignEvent(checkReceipt(bundle, pending, roll, opts));
  await payLuck(bundle, roll.luckSpent);
  await payReady(bundle, roll);
  if (
    roll.kind === "dv" &&
    isRetrievalClimax(bundle.mission, pending.beatId) &&
    isQuietRetrievalPrompt(bundle.events, pending.eventId)
  )
    return;

  const extra =
    (await checkOutcomeDetails(bundle, pending, roll)) + carryOn(bundle, pending.eventId);
  const fresh = { ...bundle, events: await listCampaignEvents(campaignId) };
  await narrate(fresh, extra ? checkOutcomeInput(pending, roll, extra) : input, {
    logInput: false,
    ...checkInventoryOptions(bundle, pending, roll.result.success === true),
    ...(opts.auto ? { autoRolled: true } : {}),
  });
}

function checkOutcomeInput(pending: PendingCheck, roll: CheckRoll, extra = ""): string {
  if (roll.kind === "opposed") {
    const { result } = roll;
    const opposition = pending.opposition;
    if (!opposition) throw new Error("That check has no opposing side to resolve.");
    const verdict = result.success
      ? `SUCCESS by ${result.margin}`
      : result.tie
        ? "FAILURE on a tie — the totals matched and a tie goes to the one resisting"
        : `FAILURE by ${Math.abs(result.margin)}`;
    return (
      `(ENGINE: the opposed ${pending.skillName} check against ${opposition.npcName} is RESOLVED. ` +
      `Player: ${result.actor.formula} = ${result.actor.total}${critNote(result.actor.critical)}. ` +
      `${opposition.npcName} (${opposition.skillName}): ${result.opponent.formula} = ${result.opponent.total}${critNote(result.opponent.critical)}. ` +
      `Outcome: ${verdict}. Narrate this exact outcome for the intent "${pending.intent}", showing how ${opposition.npcName} met it. ` +
      `Do not re-decide it, do not soften a failure, do not propose the same check again.${facedownOutcomeLine(pending, result.success)}${extra} End on a decision.)`
    );
  }
  if (pending.dv === null) throw new Error("That check has no DV to resolve against.");
  return checkResolvedInput({
    skillName: pending.skillName,
    formula: roll.result.formula,
    critical: roll.result.critical,
    success: roll.result.success === true,
    margin: roll.result.total - pending.dv,
    intent: pending.intent,
    extra,
  });
}

async function checkOutcomeDetails(bundle: PlayBundle, pending: PendingCheck, roll: CheckRoll) {
  const campaignId = bundle.campaign.id;
  const opposition = pending.opposition;
  if (roll.kind === "opposed" && opposition) {
    const engineOpposition: Opposition = {
      name: opposition.npcName,
      skillId: opposition.skillId,
      skillLevel: opposition.skillLevel,
      statValue: opposition.statValue,
    };
    await rememberOpposition({
      campaignId,
      npcKey: opposition.npcKey,
      npcName: opposition.npcName,
      npc: findNpcByKey(bundle.npcs, opposition.npcKey, opposition.npcName),
      opposition: engineOpposition,
    });
  }
  const found =
    roll.kind === "dv" && bundle.mission?.id !== BATTLEFIELD_PLAYTEST.id
      ? await applyJobSearch(bundle, pending, roll.result)
      : null;
  const target = roll.kind === "opposed" ? opposition : pending.target;
  const read = target
    ? await applyInsight({
        campaignId,
        npcKey: target.npcKey,
        skillId: pending.skillId,
        success: roll.result.success === true,
        margin: roll.kind === "opposed" ? roll.result.margin : roll.result.total - pending.dv!,
        today: bundle.campaign.day,
      })
    : null;
  return `${found ? ` ${found}` : ""}${insightLine(read)}`;
}

function checkInventoryOptions(bundle: PlayBundle, pending: PendingCheck, success: boolean) {
  const requestId = inventoryRequestOf(inventoryPlayerInput(bundle.events, pending.eventId));
  return { ...(requestId ? { requestId } : {}), inventoryCheckSucceeded: success };
}
