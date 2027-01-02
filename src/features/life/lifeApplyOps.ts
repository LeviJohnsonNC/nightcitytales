/**
 * Applying what the Life narrator proposed: the engine's half of a turn —
 * time, money, kit, travel, checks posted, the offer on the wire, pressure and
 * the new day. Split out of lifeOps.ts. No React and no TanStack Query in here.
 */

import { flushGuests, keepGuests } from "@/features/campaign/homeGuests";
import { saveHome } from "@/features/campaign/homeRoom";
import { HomeKeeper } from "@/features/home/homeKeeper";
import { eveningTurn } from "./homeEvening";
import { householdTurn } from "./housemate";
import {
  homeSequenceEventData,
  homeMomentEventData,
  homeSleepEventData,
  type GmNotes,
} from "@/engine/ledger";
import { bedtimeShout } from "@/engine/homeRoom/night";
import {
  agentCallEventData,
  readWalkOnsEventData,
  readNarrationPlace,
  type AgentCall,
  advanceClock,
  ageSituations,
  clampActionMinutes,
  clampDisposition,
  findItem,
  findWeapon,
  getMission,
  getSkill,
  judgeAction,
  missionOffer,
  nextPhase,
  resolveSkillId,
  directionName,
  getLandmark,
  modeLabel,
  resolveTravelIntent,
  turnProvenanceDataIfAny,
  interactionData,
  DEFAULT_START,
  openMatters,
  describePosition,
  type Observation,
  getDistrict,
  resolvePosition,
  nearestWithTag,
  regularOf,
  type NearbyPlace,
  type PlaceTag,
  LEDGER_EVENTS,
  friendCameEventData,
  gmNotesEventData,
  counterTalkEventData,
  gmStakesEventData,
  roomMadeUpEventData,
  shopBrowsedEventData,
  FACEDOWN_CHECK_ID,
  patchUp,
  RECOVERY_RULES,
} from "@/engine";
import { resolveWalkOns } from "@/features/cast/walkOnMention";
import { knownWalkOnNames } from "@/features/cast/walkOnNames";
import { alsoHereAt } from "./alsoHere";
import { roomToKeep } from "./gm/tonight";
import { keyOf, peopleRemember, rememberScene } from "@/features/campaign/people";
import {
  listLatestCampaignEventsOfTypes,
  appendCampaignEvent,
  getCampaign,
  setInventoryQuantity,
  setCampaignClock,
  setCampaignPhase,
  markSituationShown,
  setNpcDisposition,
  setCampaignFlag,
  updateCampaignVitals,
  upsertSituations,
  type CampaignEventInsert,
  type Json,
} from "@/lib/backend";
import { homeOf } from "@/features/campaign/home";
import { nightAtHome } from "@/features/campaign/homeReady";
import {
  applyChatInventory,
  establishSceneItems,
  receiveItem,
} from "@/features/campaign/chatInventory";
import { isInventoryAction } from "@/features/narration/chatInventory";
import { applyItemUse, gadgetTurn, planItemUse } from "@/features/campaign/itemUse";
import { homeTravelDestination } from "@/features/campaign/home";
import { reloadWeapon } from "@/features/campaign/shopping";
import { dvBandName, facedownPrompt, snapToPublishedDv } from "@/features/play/checkPrompt";
import { buildCapabilitySnapshot } from "@/features/play/capabilityModel";
import { findNpcByKey } from "@/features/play/playModel";
import {
  oppositionProfileOf,
  reconcileFacedown,
  reconcileOpposition,
  rememberOpposition,
} from "@/features/campaign/npcOpposition";
import { liveVehicleRule } from "@/features/play/roleAbilityModel";
import {
  loadDowntime,
  payBills,
  repair,
  rest,
  worstArmor,
  type DowntimeBundle,
} from "@/features/downtime/downtimeOps";
import { downtimeView, recoveredVitals } from "@/features/downtime/downtimeModel";
import { castMemberFrom } from "@/features/campaign/castSeeding";
import { seenToOn } from "./gm/tonight";
import type { GmAnswer } from "./gm/schema";
import { planStoryArrival, planStoryScene } from "./lifeStoryOps";
import { planJobScene } from "./lifeJobOps";
import { commitJobAction, travelInLife } from "./jobAction";
import type { LifeTurnResult } from "./lifeTurn.server";
import type { LifeActionCard } from "./lifeResponse";
import { planBrowse } from "./browseIntent";
import { standingAt } from "@/features/campaign/favours";
import { hookKeyFor, hookUpsert, offerTerms } from "./hookOffer";
import { isWritten } from "./nextJob";
import { askOracle, spendWire } from "@/features/campaign/oracles";
import { commitmentsStatus, dayBrief, whatIsNext } from "@/features/status/statusModel";
import { noteCloser } from "@/features/campaign/closer";
import { offerOf } from "./friendOps";
import { applyPlaceObservations, notePlaceVisit } from "@/features/campaign/placeState";
import { recognitionRecord } from "@/features/campaign/recognition";
import { carrySceneRoom } from "./sceneWhereabouts";
import {
  applyPressure,
  readObservations,
  spendFiredClock,
  type LivePressure,
} from "@/features/campaign/pressure";
import { kindOfTrip, placesToOffer, type TurnOutcome } from "./lifeModel";
import {
  type LifeBundle,
  type TurnOptions,
  rollWireForward,
  knownVenueKeysOf,
} from "./lifeBundleOps";

/** A place the engine is offering as somewhere to go, written as an option card. */
function travelCard(place: NearbyPlace, kind: PlaceTag): LifeActionCard {
  const district = getDistrict(place.districtKey)?.name ?? place.districtKey;
  return {
    label: `Go to ${place.name}`,
    description: `The nearest ${kind.replace(/_/g, " ")}, in ${district}.`,
    timeMinutes: place.minutes,
    knownCost: null,
    skillId: null,
  };
}

/**
 * Persist a clock delta and the situations/flags the turn produced.
 *
 * Takes the turn RESULT rather than the bare response: the narration event it
 * writes records which prompt and model produced the turn, and that is known at
 * the call, not in the model's answer.
 */
/** Whether there is a job on, and nothing has gone on expenses since it started. */
async function companyPays({ cards, story, job, campaign }: LifeBundle): Promise<boolean> {
  if (!cards.includes("expenses") || !(story ?? job)) return false;
  const rows = await listLatestCampaignEventsOfTypes(campaign.id, [
    "mission_started",
    "life_action",
  ]);
  const since = rows.map((r) => r.type).lastIndexOf("mission_started");
  return !rows
    .slice(since + 1)
    .some((r) => (r.data as { card?: unknown } | null)?.card === "expenses");
}
/** A fight that has just broken out, with what their cards make of the time before it. */
const asTheyAre = (notes: GmNotes, cards: LifeBundle["cards"], expenses: boolean): GmNotes =>
  notes.fight
    ? {
        ...notes,
        fight: {
          ...notes.fight,
          ...(cards.includes("one_more_word") && { patient: true as const }),
          ...(cards.includes("count_them_off") && { counted: true as const }),
          ...(cards.includes("with_the_band") && { band: true as const }),
          ...(expenses && { expenses: true as const }),
        },
      }
    : notes;

type Action = LifeTurnResult["proposedActions"][number];
type RollAction = Extract<Action, { kind: "skill_check" | "opposed_check" | "facedown" }>;
function isCheck(action: Action): action is RollAction {
  return (
    action.kind === "skill_check" || action.kind === "opposed_check" || action.kind === "facedown"
  );
}

/** Build the same prompt for both phases. A job saves it alongside the scene. */
function checkPrompt(
  bundle: LifeBundle,
  action: RollAction,
  atStake: object,
): CampaignEventInsert | undefined {
  const campaignId = bundle.campaign.id;
  if (action.kind === "facedown") {
    // A person the campaign knows stares back with their own numbers, and the
    // first stare-down writes them down (only for somebody already on file:
    // a row is never filed from a key the model supplied).
    const npc = findNpcByKey(bundle.npcs, action.npcKey, action.npcName);
    const known = reconcileFacedown(
      { cool: action.opposingCool, reputation: action.opposingReputation },
      oppositionProfileOf(npc),
    );
    const prompt = facedownPrompt({
      ...action,
      opposingCool: known.cool,
      opposingReputation: known.reputation,
      remembered: known.remembered,
    });
    return {
      campaign_id: campaignId,
      type: "check_prompt",
      summary: prompt.summary,
      data: { ...prompt.data, ...atStake } as unknown as Json,
    };
  } else {
    const skillId = resolveSkillId(action.skillId);
    if (!skillId) return;
    const skillName = getSkill(skillId).name;
    if (action.kind === "skill_check") {
      const dv = snapToPublishedDv(action.dv);
      const band = dvBandName(dv);
      return {
        campaign_id: campaignId,
        type: "check_prompt",
        summary: `${skillName} check — DV ${dv}${band ? ` (${band})` : ""}`,
        data: {
          skillId,
          skillName,
          dv,
          intent: action.intent,
          // Who it is aimed at, when it is aimed at a person. A Social check
          // against a DV used to carry nobody, so it could not read anybody.
          ...(action.npcKey ? { npcKey: action.npcKey } : {}),
          ...(action.npcName ? { npcName: action.npcName } : {}),
          // The narrator's half of whether this may roll itself.
          ...(action.stakes === "low" ? { stakes: "low" } : {}),
          ...atStake,
        } as unknown as Json,
      };
    } else {
      const opposingSkillId = resolveSkillId(action.opposingSkillId);
      if (!opposingSkillId) return;
      // Somebody the campaign has already seen resist this keeps their own numbers.
      const { opposition } = reconcileOpposition(
        {
          name: action.npcName,
          skillId: opposingSkillId,
          skillLevel: action.opposingSkillLevel,
          statValue: action.opposingStatValue,
        },
        oppositionProfileOf(findNpcByKey(bundle.npcs, action.npcKey, action.npcName)),
      );
      return {
        campaign_id: campaignId,
        type: "check_prompt",
        summary: `${skillName} check — opposed by ${action.npcName}`,
        data: {
          skillId,
          skillName,
          intent: action.intent,
          opposition: {
            npcKey: action.npcKey,
            npcName: action.npcName,
            skillId: opposition.skillId,
            skillLevel: opposition.skillLevel,
            statValue: opposition.statValue,
          },
          ...(action.away && { away: true }),
          ...atStake,
        } as unknown as Json,
      };
    }
  }
}

export async function applyResponse(
  bundle: LifeBundle,
  response: LifeTurnResult,
  turn: TurnOptions,
  agentCall: AgentCall | null = null,
  /** What only the GM brings: what it made up, what changed hands, what is at stake. */
  gm:
    | (Pick<GmAnswer, "notes" | "people" | "hands" | "check" | "unsaid" | "showed"> &
        Partial<Pick<GmAnswer, "story" | "job">>)
    | null = null,
): Promise<TurnOutcome> {
  const campaignId = bundle.campaign.id;
  const outcome: TurnOutcome = {};

  // Time is spent by the engine, never claimed by the model. A turn that moves
  // the character bodily (travel, rest) carries its own duration and is charged
  // where it is applied; anything else costs what the model reports the action
  // took, clamped to something a single Life turn is allowed to eat.
  const carriesOwnTime =
    !turn.options &&
    response.proposedActions.some(
      // Looking over a counter is free: a visit is charged on the first purchase.
      (a) => a.kind === "travel" || a.kind === "rest" || a.kind === "browse",
    );
  // A trip or a night's sleep charges its own duration where it is applied,
  // so it wins even over minutes a card printed: charging both counted the
  // same walk twice.
  // Asking what the options are passes no time, whatever the model claims:
  // this held only because the screen passed `minutes: 0`.
  const spent =
    carriesOwnTime || turn.options
      ? 0
      : turn.minutes !== undefined
        ? clampActionMinutes(turn.minutes)
        : clampActionMinutes(response.timeSpent);

  const inventoryLocation = turn.inventoryLocation ?? bundle.campaign.location_key ?? DEFAULT_START;
  const inventoryReady =
    !turn.counter &&
    !turn.fixedResult &&
    !turn.options &&
    !response.proposedActions.some(
      (action) =>
        action.kind === "skill_check" ||
        action.kind === "opposed_check" ||
        action.kind === "facedown",
    );
  const leaving = response.proposedActions.some((action) => action.kind === "travel");
  const at = bundle.campaign.location_key ?? DEFAULT_START;
  const here = alsoHereAt(campaignId, at, undefined, bundle.dead);
  const knownFaces = new Map<string, ReturnType<typeof readWalkOnsEventData>[number]>();
  for (const event of bundle.events) {
    if (readNarrationPlace(event.data) !== at) continue;
    for (const person of readWalkOnsEventData(event.data))
      if (person.name && person.face && !knownFaces.has(person.subject))
        knownFaces.set(person.subject, person);
  }
  const walkOns = resolveWalkOns(response.walkOns, here.seed, here.subjects, {
    text: response.resolution ?? response.situation.description,
    known: knownWalkOnNames(bundle.events, at),
  }).map((person) => {
    const known = knownFaces.get(person.subject);
    return known && known.name === person.name ? known : person;
  });
  const portraitFaces = new Map<string, string>();
  for (const person of [...knownFaces.values(), ...walkOns])
    if (person.face) portraitFaces.set(person.subject, person.face);

  const home = bundle.campaign.home_place_key ?? bundle.character.finance?.home_place_key;
  const atHome = !!home && standingAt(bundle.campaign) === home;
  const notes =
    !gm || turn.options || leaving
      ? gm?.notes
      : carrySceneRoom(gm.notes, at, atHome, bundle.events);

  const expenses = !!notes?.fight && (await companyPays(bundle));
  // A bedtime spoken in Life and its apartment performance share a single draw.
  const sleep =
    !turn.options && !agentCall && !leaving && bundle.homeRoom && homeOf(bundle).here
      ? response.proposedActions.find((a) => a.kind === "rest")
      : undefined;

  const atTheApartment =
    inventoryReady &&
    turn.said &&
    !agentCall &&
    !carriesOwnTime &&
    !turn.resolved &&
    !turn.resolvedCheckId &&
    !turn.settled &&
    !turn.continuation &&
    !gm?.check &&
    bundle.guests &&
    bundle.homeRoom &&
    inventoryLocation === at;
  const saidAtHome = response.resolution ?? response.situation.description;
  const evening = atTheApartment ? eveningTurn(bundle, turn.said!, saidAtHome, notes) : undefined;
  const sequence = evening && "sequence" in evening ? evening.sequence : undefined;
  const shared =
    atTheApartment && !sequence && bundle.guests.kept.spare?.lives
      ? householdTurn(bundle, turn.said!, saidAtHome, notes)
      : undefined;
  const savedCompany = shared?.kept ?? evening?.kept;
  const lights = sequence?.steps.some((s) => s.lamp);
  const switched =
    !lights ||
    (await HomeKeeper.lights(bundle.homeRoom!, sequence!.steps, (w) => saveHome(campaignId, w)));
  const picture =
    sequence && !switched
      ? { ...sequence, steps: sequence.steps.filter((s) => !s.lamp) }
      : sequence;

  const link = turn.requestId ? interactionData({ requestId: turn.requestId }) : {};
  const scene: CampaignEventInsert = {
    campaign_id: campaignId,
    // Options are answered on a row of their own: the scene has not moved, and
    // restating it in the log would read as the world repeating itself.
    type: turn.options ? "life_options" : "life_narration",
    summary: response.resolution ?? response.situation.description,
    data: {
      situationKey: turn.counter ? null : (bundle.current?.key ?? null),
      // Where and when this was written, which is what makes the next turn a
      // continuation of this scene rather than the opening of a new one.
      at: bundle.campaign.location_key ?? DEFAULT_START,
      day: bundle.clock.day,
      phase: bundle.phase,
      minute: bundle.clock.minute,
      ...link,
      ...(turn.counter &&
        turn.said &&
        counterTalkEventData(turn.counter.vendorId, turn.counter.keeper, turn.said)),
      ...(shared && homeMomentEventData(shared.moment)),
      ...(picture?.steps.length && homeSequenceEventData(picture)),
      ...(sleep &&
        homeSleepEventData({
          ...advanceClock(bundle.clock, clampActionMinutes(sleep.hours * 60)),
          shout: !!bedtimeShout(Math.random),
        })),
      title: response.situation.title,
      ...(!turn.options && agentCall ? agentCallEventData(agentCall) : {}),
      ...(turn.resolvedCheckId ? { resolvedCheckId: turn.resolvedCheckId } : {}),
      actions: turn.cards ?? (turn.fixedResult ? [] : response.actions),
      // Resolved HERE, once, with the campaign+place seed the response schema
      // never sees — never re-picked on a later render, so a walk-on's face
      // stays the same face across scrollback and reload.
      walkOns,
      // Which prompt, at which version, asked which model — and who answered.
      // Built here rather than spelled out, per ledger.ts.
      ...turnProvenanceDataIfAny(response.provenance),
      ...(notes ? gmNotesEventData(asTheyAre(notes, bundle.cards, expenses)) : {}),
      ...(turn.recognition ? recognitionRecord(turn.recognition) : {}),
    } as unknown as Json,
  };

  const atStake = { ...link, ...(gm?.check && gmStakesEventData(gm.check.stakes)) };
  const onJob = !turn.options && (bundle.job || bundle.story);
  const change = (() => {
    if (!onJob) return;
    if (turn.fixedResult)
      return turn.arrived ? planStoryArrival(bundle, gm?.story?.seen) : undefined;
    if (gm?.job) return planJobScene(bundle, gm.job);
    if (gm?.story) return planStoryScene(bundle, gm.story);
    return;
  })();
  const offerRoll = onJob && !turn.fixedResult && response.proposedActions.find(isCheck);
  const jobPrompt = offerRoll ? checkPrompt(bundle, offerRoll, atStake) : undefined;
  let fromScene: { request: string; seq: number } | undefined;
  if (onJob) {
    const id = turn.requestId ?? crypto.randomUUID();
    const request = turn.continuation ? id + ":arrival" : id;
    const saved = await commitJobAction(bundle, {
      kind: "scene",
      scene,
      ...change,
      request,
      ...(jobPrompt && { prompt: { ...jobPrompt, id: crypto.randomUUID() } }),
    });
    if (!saved) return { duplicate: true };
    fromScene = { request, seq: saved };
    if (change?.cash)
      bundle = {
        ...bundle,
        vitals: { ...bundle.vitals, eurobucks: bundle.vitals.eurobucks + change.cash },
      };
  } else await appendCampaignEvent(scene);

  if (
    inventoryReady &&
    (!leaving || turn.inventoryCheckSucceeded) &&
    (bundle.campaign.location_key ?? DEFAULT_START) === inventoryLocation
  ) {
    await establishSceneItems({
      campaignId,
      locationKey: inventoryLocation,
      offers: response.sceneItems ?? [],
      narration: response.resolution ?? response.situation.description,
      events: bundle.events,
      takes: response.proposedActions.filter(isInventoryAction),
      ...(turn.inventoryCheckSucceeded !== undefined
        ? { checkSucceeded: turn.inventoryCheckSucceeded }
        : {}),
    });
  }

  if (savedCompany && savedCompany !== bundle.guests.kept) {
    keepGuests(campaignId, savedCompany);
    await flushGuests(campaignId);
  }

  if (gm?.showed)
    await noteCloser(
      campaignId,
      { who: gm.showed.who, day: bundle.clock.day, shown: gm.showed.step },
      gm.showed.name,
    );

  // Somewhere the GM made up is there for good, on a row that outlives this one.
  const kept = gm?.notes.room && roomToKeep(bundle.rooms, at, gm.notes.room);
  if (kept)
    await appendCampaignEvent({
      campaign_id: campaignId,
      type: LEDGER_EVENTS.roomMadeUp,
      summary: kept.name,
      data: roomMadeUpEventData(kept) as unknown as Json,
    });

  // So is what anybody in it will remember. Prose the engine had already settled changes
  // what people know, never how they feel or what is owed.
  let repaid = 0;
  if (gm && !turn.counter)
    ({ repaid } = await rememberScene({
      campaignId,
      npcs: bundle.npcs,
      before: peopleRemember(bundle),
      said: turn.fixedResult
        ? { remember: gm.people.remember, settled: [], warmer: [], numbers: [] }
        : gm.people,
      at,
      day: bundle.clock.day,
      spoke: !!turn.said,
      names: knownWalkOnNames(bundle.events, at),
      portraitFaces,
    }));

  // The transaction already committed every consequence. The narrator gets
  // prose and nothing else: no question, time, pressure, delta, spend, or phase
  // transition can leak out of a fixed-result follow-up.
  if (turn.fixedResult) return {};

  // A question the turn needed answered and could not answer itself. Held, not
  // answered: the dice get thrown next turn, so the model writes this one
  // genuinely not knowing. An options turn asks nothing — nobody lived it.
  if (!turn.options) await askOracle(campaignId, response.question);

  // --- what the engine, not the model, applies -----------------------------
  let clock = bundle.clock;
  let eurobucks = bundle.vitals.eurobucks + repaid;
  // What the database holds. The downtime operations below price against the
  // live balance, so what this turn has already spent is written first:
  // otherwise "spend 80, then pay 50 of bills" from 100 passed the bills check
  // and the turn wrote back -30.
  let written = bundle.vitals.eurobucks;
  const settleBalance = async () => {
    if (eurobucks === written) return;
    await updateCampaignVitals(campaignId, { eurobucks });
    written = eurobucks;
  };

  // The same gate the job loop runs. Life is not a hole in the wall: money the
  // character does not have and kit they are not carrying are refused here,
  // deterministically, and the refusal is written back as something that
  // happened rather than silently dropped.
  let kit = gm?.hands.length
    ? await changeHands(bundle, gm.hands, turn.requestId)
    : bundle.inventory;
  const capabilityForKit = () =>
    buildCapabilitySnapshot({
      character: bundle.character,
      vitals: bundle.vitals,
      inventory: kit,
      cyberware: bundle.cyberware,
      roleState: bundle.campaign.role_state,
    });
  const startingCapability = capabilityForKit();
  let capability = startingCapability;
  const refuse = async (reason: string, code = "impossible"): Promise<void> => {
    await appendCampaignEvent({
      campaign_id: campaignId,
      type: "action_refused",
      summary: reason,
      data: { ...link, code } as unknown as Json,
    });
  };

  /** The downtime operations, loaded only when a turn actually asks for one. */
  let downtime: DowntimeBundle | null = null;
  const downtimeBundle = async (): Promise<DowntimeBundle> => {
    downtime ??= await loadDowntime(campaignId);
    return downtime;
  };

  // What the option card printed, charged before anything the model proposed.
  // The card said this is what it costs, so this is what it costs.
  // Judged against what is left NOW, not what the turn started with: the
  // snapshot was taken once, so a second spend (or one after the bills) passed
  // and was then quietly cut down to the balance — "Paid 20eb — a hat" for a
  // 50eb hat.
  const holding = () => ({ ...capability, eurobucks });
  if (turn.spend && turn.spend.amount > 0 && !turn.options) {
    const legal = judgeAction(holding(), {
      kind: "spend",
      resource: "eurobucks",
      amount: turn.spend.amount,
    });
    if (!legal.ok) {
      await refuse(legal.reason, legal.code);
    } else {
      const amount = Math.min(turn.spend.amount, eurobucks);
      if (amount > 0) {
        eurobucks -= amount;
        await appendCampaignEvent({
          campaign_id: campaignId,
          type: "life_action",
          summary: `Paid ${amount}eb — ${turn.spend.reason}`,
          data: { ...link, amount, ...(onJob && { spent: true }) } as unknown as Json,
        });
      }
    }
  }

  if (gm?.unsaid) await refuse("No money changed hands. Say how much.", "resource_unavailable");

  // Asking what you could do is not doing it. Nothing mechanical is applied on
  // an options turn, whatever the model attached to it.
  const asked = turn.options ? [] : response.proposedActions;
  // "What have you got?" somewhere that sells nothing is a trip first. The
  // engine picks the shop (the one they named, else the nearest) and the trip
  // goes through the ordinary travel branch below, so it is priced, committed
  // and narrated like any other; the Counter opens once they are there.
  const browse = asked.find((a) => a.kind === "browse");
  const vehicle = liveVehicleRule(bundle.campaign, bundle.character);
  const browsePlanFrom = () =>
    planBrowse({
      placeKey: standingAt(bundle.campaign),
      from: bundle.campaign.location_key ?? DEFAULT_START,
      seller: browse?.kind === "browse" ? browse.seller : undefined,
      ...(vehicle ? { mode: vehicle } : {}),
    });
  const tripToShop = browse && !asked.some((a) => a.kind === "travel") ? browsePlanFrom() : null;
  const proposed: typeof asked =
    tripToShop?.kind === "go"
      ? [{ kind: "travel", destination: tripToShop.name, minutes: 0 }, ...asked]
      : asked;

  const hasReload = asked.some((action) => action.kind === "reload");
  // Older replies can treat filling a magazine as consuming loose rounds.
  const typedReload = turn.said
    ?.trim()
    .match(/^(?:i(?: want to)?\s+)?(?:reload|top off)(?:\s+(?:(?:my|the)\s+)?([^.!?]+?))?[.!]?$/i);
  let recoveredReload = false;
  for (const action of proposed) {
    const reloadAsItemUse =
      action.kind === "use_item" &&
      (hasReload || typedReload) &&
      findItem(capability, action.item)?.kind === "ammunition";
    if (reloadAsItemUse && (hasReload || recoveredReload)) continue;
    if (isInventoryAction(action)) {
      // The arrival turn handles actions after a journey using the new scene.
      if (
        !inventoryReady ||
        !turn.requestId ||
        outcome.travelled ||
        outcome.travelRefused ||
        turn.inventoryCheckSucceeded === false
      )
        continue;
      const transferred = await applyChatInventory({
        campaignId,
        locationKey: inventoryLocation,
        requestId: turn.requestId,
        action,
        events: bundle.events,
      });
      if (transferred) {
        kit = transferred;
        capability = capabilityForKit();
      }
    } else if (action.kind === "spend") {
      const legal = judgeAction(holding(), {
        kind: "spend",
        resource: "eurobucks",
        amount: action.amount,
      });
      if (!legal.ok) {
        await refuse(legal.reason, legal.code);
        continue;
      }
      const amount = Math.min(action.amount, eurobucks);
      if (amount <= 0) continue;
      eurobucks -= amount;
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "life_action",
        summary: `Paid ${amount}eb — ${action.reason}`,
        data: { ...link, amount, ...(onJob && { spent: true }) } as unknown as Json,
      });
    } else if (action.kind === "reload" || reloadAsItemUse) {
      recoveredReload = true;
      const named =
        action.kind === "reload" ? action.weapon : typedReload?.[1]?.split(/\s+with\s+/i)[0];
      const firearms = capability.weapons.filter((weapon) => weapon.magazine !== null);
      const equipped = firearms.filter((weapon) =>
        kit.some((row) => row.item_id === weapon.itemId && row.equipped),
      );
      const defaults = equipped.length ? equipped : firearms;
      const weapon = named
        ? findWeapon(capability, named)
        : defaults.length === 1
          ? defaults[0]
          : null;
      if (!weapon) {
        await refuse(named ? `They are not carrying a ${named}.` : "Name the weapon to reload.");
        continue;
      }
      const legal = judgeAction(capability, { kind: "reload", weapon: weapon.itemId });
      if (!legal.ok) {
        await refuse(legal.reason, legal.code);
        continue;
      }
      const row = kit.find((item) => item.item_id === weapon.itemId && item.slot === "weapon");
      if (!row) {
        await refuse("That weapon is not in your kit.");
        continue;
      }
      const result = await reloadWeapon(campaignId, row.id);
      if (!result.ok) {
        await refuse(result.reason);
        continue;
      }
      kit = (await getCampaign(campaignId))?.inventory ?? kit;
      capability = capabilityForKit();
    } else if (action.kind === "use_item") {
      const legal = judgeAction(capability, {
        kind: "use_item",
        item: action.item,
        quantity: action.quantity,
      });
      if (!legal.ok) {
        await refuse(legal.reason, legal.code);
        continue;
      }
      // The ledger used to say "Used 5× Glow Paint" over an untouched sheet.
      // Whatever it says now is what the rows were actually set to.
      const use = planItemUse({
        capability,
        inventory: kit,
        item: action.item,
        quantity: action.quantity,
      });
      for (const write of use.writes) await setInventoryQuantity(write.id, write.quantity);
      kit = applyItemUse(kit, use);
      capability = capabilityForKit();
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "life_action",
        summary: use.summary,
        data: {
          item: use.itemId,
          quantity: use.consumed ? use.spent : action.quantity,
          consumed: use.consumed,
          ...(use.consumed ? { remaining: use.remaining } : {}),
        } as unknown as Json,
      });
    } else if (action.kind === "pay_bills") {
      // One implementation of rent: the Downtime operation, priced by the engine.
      try {
        await settleBalance();
        const paid = await payBills(await downtimeBundle());
        if (paid.total > 0) eurobucks -= paid.total;
        written = eurobucks;
      } catch (error) {
        await refuse((error as Error).message, "resource_unavailable");
      }
    } else if (action.kind === "repair_armor") {
      const bundleForOps = await downtimeBundle();
      const piece = worstArmor(bundleForOps);
      if (!piece) {
        await refuse("Nothing in the kit needs patching.", "impossible");
      } else {
        try {
          await settleBalance();
          const done = await repair(bundleForOps, piece);
          eurobucks -= done.cost;
          written = eurobucks;
        } catch (error) {
          await refuse((error as Error).message, "resource_unavailable");
        }
      }
    } else if (action.kind === "patch_up") {
      const now = await downtimeBundle();
      const { vitals } = now;
      // Nothing to see to, or seen to already: the scene stands and the numbers do too.
      if (seenToOn(bundle.events, clock.day)) continue;
      const by = action.by ? findNpcByKey(bundle.npcs, action.by, action.by) : null;
      const { bag, roles } = RECOVERY_RULES.patchUp;
      const hands = by ? castMemberFrom(by)?.role : bundle.character.character.role;
      // A friend who knows how, and has not done it for them yet this week, does it properly.
      const friend = by && bundle.closer.find((c) => c.key === keyOf(by));
      const offer = friend && offerOf(bundle, friend);
      const properly = offer?.what === "patch" && !offer.reason;
      const healed = patchUp({
        hpCurrent: vitals.hp_current,
        hpMax: vitals.hp_max,
        body: downtimeView({ ...now, restDays: 0 }).body,
        medic:
          properly ||
          roles.includes(hands ?? "") ||
          kit.some((row) => row.item_id === bag && row.quantity > 0),
      });
      if (!healed) continue;
      const hp = vitals.hp_current + healed;
      await updateCampaignVitals(campaignId, recoveredVitals(vitals, hp));
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: properly ? LEDGER_EVENTS.friendCame : "life_action",
        summary: `Patched up${by ? ` by ${by.name}` : ""}: ${healed} HP back, now ${hp}/${vitals.hp_max}`,
        data: (properly
          ? friendCameEventData({
              ...{ who: friend!.key, name: friend!.name, what: "patch", day: clock.day },
              ...{ patchedUp: clock.day, healed },
            })
          : { patchedUp: clock.day, healed }) as unknown as Json,
      });
      // Whatever this turn does next starts from there.
      downtime = null;
    } else if (action.kind === "travel") {
      const vehicleRule = liveVehicleRule(bundle.campaign, bundle.character);
      const from = bundle.campaign.location_key ?? DEFAULT_START;
      const home = homeTravelDestination(bundle.campaign, bundle.character, action.destination);
      // "Find a bar" is a request for the nearest real bar, not for a place
      // called "a bar". The engine picks it; the narrator never has to.
      const kind = home ? undefined : kindOfTrip(action, turn.said);
      const known = knownVenueKeysOf(bundle.campaign);
      const sought = kind
        ? nearestWithTag(from, kind, { known, limit: 1, regular: regularOf(kind, bundle.places) })
        : [];
      const destination = home ?? sought[0]?.key ?? action.destination;
      // A move in the fiction is a move on the map. The engine resolves the
      // name against the atlas, prices the trip from the house-rule table, and
      // commits the same way the map's own travel button does — so the pin, the
      // header and the ledger all agree with the narration.
      const decision = resolveTravelIntent({
        from,
        ...(destination ? { destination } : {}),
        ...(action.direction ? { direction: action.direction } : {}),
        ...(action.extent ? { extent: action.extent } : {}),
        ...(action.mode ? { mode: action.mode } : {}),
        ...(action.blocks ? { blocks: action.blocks } : {}),
        // Whatever they have out of the Family Motorpool answers for any trip
        // they did not say they were walking. Null for every other Role.
        ...(vehicleRule ? { vehicle: vehicleRule } : {}),
      });
      if (!decision.ok) {
        await refuse(decision.reason, "impossible");
        outcome.travelRefused = decision.reason;
        const offer = placesToOffer(from, kind, known, 3, bundle.places);
        if (offer.length) outcome.travelChoices = offer.map((o) => travelCard(o.place, o.kind));
        continue;
      }
      const before = bundle.campaign.location_key ?? DEFAULT_START;
      const moved = await travelInLife(
        {
          ...bundle,
          clock,
          ...(turn.requestId && { requestId: turn.requestId }),
          to: decision.to,
          minutes: decision.minutes,
          mode: decision.mode,
        },
        fromScene ? { fromScene } : {},
      );
      bundle.campaign = moved.campaign;
      clock = moved.clock;
      // Being somewhere is the beginning of knowing it. Step seven reads these
      // back at a job briefing: the elevator, the way onto the roof, who runs
      // the carwash across the road.
      const arrived = resolvePosition(moved.campaign.location_key);
      if (arrived?.placeKey) {
        await notePlaceVisit({
          campaignId,
          placeKey: arrived.placeKey,
          day: clock.day,
          known: bundle.places,
        });
      }
      outcome.travelled = {
        from: describePosition(before),
        to: describePosition(decision.to),
        ...(home ? { home: true } : {}),
        minutes: moved.minutes,
        ...(decision.direction ? { direction: directionName(decision.direction) } : {}),
        ...(decision.stoppedAt ? { stoppedAt: decision.stoppedAt } : {}),
        ...(decision.blocks ? { blocks: decision.blocks } : {}),
        mode: modeLabel(decision.mode),
        ...(decision.route?.spans.length
          ? { bridges: decision.route.spans.map((k) => getLandmark(k)?.name ?? k) }
          : {}),
      };
    } else if (action.kind === "rest") {
      // Sleeping IS resting: the hours move the clock, and every whole day the
      // character crossed heals at the printed rate through the same Downtime
      // operation the panel uses. The clock is advanced here, so the operation
      // is told not to move the calendar a second time.
      const before = clock;
      clock = advanceClock(clock, clampActionMinutes(action.hours * 60));
      const daysCrossed = clock.day - before.day;
      if (daysCrossed > 0) {
        await rest(await downtimeBundle(), daysCrossed, { advanceCalendar: false });
      }
      // In their own bed it is worth what the button at home is.
      if (homeOf(bundle).here) await nightAtHome(bundle, before, clock);
    } else if (isCheck(action)) {
      if (action.kind === "facedown") {
        const npc = findNpcByKey(bundle.npcs, action.npcKey, action.npcName);
        const known = reconcileFacedown(
          { cool: action.opposingCool, reputation: action.opposingReputation },
          oppositionProfileOf(npc),
        );
        if (npc) {
          await rememberOpposition({
            campaignId,
            npcKey: action.npcKey,
            npcName: npc.name,
            npc,
            opposition: {
              name: npc.name,
              skillId: FACEDOWN_CHECK_ID,
              skillLevel: known.reputation,
              statValue: known.cool,
            },
          });
        }
      }
      if (!jobPrompt) {
        const row = checkPrompt(bundle, action, atStake);
        if (row) await appendCampaignEvent(row);
      }
    } else if (action.kind === "hook_offer") {
      // A job OFFER, never a job — and specifically the job that was already on
      // the wire when this turn started. The model brought nothing to this: the
      // mission, the broker and the fee were generated before it spoke, which is
      // what makes the offer and the job it starts the same thing.
      // And specifically on a night the wire oracle said there was work. The
      // block is withheld from the model on a quiet night, but withholding is
      // not enforcement: a model that offers a job anyway is refused here.
      if (!bundle.wireMissionId || bundle.hook) continue;
      if (turn.oracle?.wireOffers !== true) {
        await refuse("Nobody called tonight. There is no work to put on the table.", "no_work");
        continue;
      }
      const missionId = bundle.wireMissionId;
      const mission = getMission(missionId);
      const source = missionOffer(mission);
      const wire = bundle.wire;
      const offer = wire
        ? {
            ...source,
            brokerName: wire.brokerName,
            brokerKey: wire.brokerKey,
            brokerLine: wire.brokerLine,
          }
        : source;
      const terms = offerTerms(mission);
      const key = hookKeyFor(offer, missionId);
      const row = hookUpsert(key, mission, offer, terms);
      await upsertSituations(campaignId, [
        { ...row, data: { ...(row.data as object), offeredOn: clock.day } as unknown as Json },
      ]);
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "hook_offered",
        summary: terms.payout
          ? `${offer.brokerName} offers work: ${mission.title} (${terms.payout}eb)`
          : `${offer.brokerName} asks you along: ${mission.title}`,
        data: { situationKey: key, missionId, payout: terms.payout } as unknown as Json,
      });
      // The wire moves on, so the same job is never offered twice — and
      // tonight's roll is spent, so the NEXT job does not turn up this evening
      // too if the player walks away from this one.
      // One of the big ones was never on it: what was is still waiting.
      if (!isWritten(missionId)) await rollWireForward(campaignId, bundle.work, mission);
      await spendWire(campaignId, clock.day);
      const to = nextPhase(bundle.phase, "offer_hook");
      if (to) await setCampaignPhase(campaignId, to);
    }
  }

  // The Counter is opened by the screen, which reads this row; written only
  // when there is somebody to show them, and once per thing they said. The
  // arrival after a trip is a continuation of the same words and may propose
  // it a second time; its bundle is fresh, so it can see the first.
  if (browse) {
    const plan = browsePlanFrom();
    let already = false;
    if (turn.continuation) {
      for (let i = bundle.events.length - 1; i >= 0; i--) {
        const type = bundle.events[i]!.type;
        if (type === "player_input") break;
        if (type === LEDGER_EVENTS.shopBrowsed) already = true;
      }
    }
    if (plan.kind === "open" && !already) {
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: LEDGER_EVENTS.shopBrowsed,
        summary: `Looking over what ${plan.vendor.label} has.`,
        data: shopBrowsedEventData({
          vendorId: plan.vendor.id,
          day: clock.day,
        }) as unknown as Json,
      });
      outcome.browsing = plan.vendor.label;
    }
  }

  for (const delta of response.deltas) {
    if (delta.kind === "set_flag") {
      await setCampaignFlag(campaignId, delta.flag);
    } else if (delta.kind === "npc_disposition") {
      const npc = bundle.npcs.find((n) => (n.npc_id ?? n.name) === delta.npcKey);
      if (npc) {
        // The engine, the schema and the column's CHECK all say -3..3. Clamping
        // to a wider range here wrote values the database refuses.
        await setNpcDisposition(npc.id, clampDisposition(npc.disposition + delta.delta));
      }
    } else if (delta.kind === "note") {
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "life_note",
        summary: delta.text,
        data: {} as Json,
      });
    }
  }

  // --- pressure ------------------------------------------------------------
  // The model reported what the fiction noticed; the engine decides what each
  // observation costs, moves the dials, and hands back anything that has come
  // due. Skipped on an options turn, which did not happen.
  // A find used this turn has its say first (engine/gadgets.ts): a working hush
  // wrap means the city did not hear it, a sound puck that you were not there
  // to be seen. Applied here, before anything is priced, and logged as what the
  // sheet actually did.
  let timeFactor = 1;
  if (!turn.options) {
    const finds = gadgetTurn({
      capability: startingCapability,
      proposed,
      reports: readObservations(response.observations),
      report: (observation) => ({ observation: observation as Observation, factionId: null }),
    });
    timeFactor = finds.timeFactor;
    for (const line of finds.lines) {
      await appendCampaignEvent({
        campaign_id: campaignId,
        type: "life_action",
        summary: line.summary,
        data: (line.roll ? { roll: line.roll } : {}) as unknown as Json,
      });
    }
    await cityNotices(bundle, finds.reports, clock.day);
  }

  if (response.newSituation && !turn.options) {
    const s = response.newSituation;
    await upsertSituations(campaignId, [
      {
        situationKey: s.key,
        category: s.category,
        title: s.title,
        summary: s.summary,
        npcKey: s.npcKey,
        status: "live",
        severity: s.severity,
        dueDay: s.dueDay,
      },
    ]);
  }

  // The situation just put to the player does not come round again today.
  if (bundle.current && !turn.counter) {
    await markSituationShown(campaignId, bundle.current.key, bundle.clock.day);
  }

  await settleBalance();

  clock = advanceClock(clock, Math.round(spent * timeFactor));
  await moveClock(bundle, clock);
  return outcome;
}

/**
 * Things that changed hands in the GM's scene, with no roll. Something it handed them
 * is taken up only as far as the engine allows (`receiveItem`); something they gave
 * has to be in the kit. Returns the kit as it now stands.
 */
async function changeHands(
  bundle: LifeBundle,
  hands: GmAnswer["hands"],
  requestId: string | undefined,
): Promise<LifeBundle["inventory"]> {
  if (!requestId) return bundle.inventory;
  const campaignId = bundle.campaign.id;
  const at = {
    campaignId,
    locationKey: bundle.campaign.location_key ?? DEFAULT_START,
    requestId,
    events: bundle.events,
  };
  for (const { item, way, who } of hands) {
    if (way === "got") await receiveItem({ ...at, item, source: who || "here" });
    else
      await applyChatInventory({
        ...at,
        action: who
          ? { kind: "remove_item", item, mode: "give", destination: who }
          : { kind: "remove_item", item, mode: "drop" },
      });
  }
  return (await getCampaign(campaignId))?.inventory ?? bundle.inventory;
}

/**
 * Set the campaign's clock, and open the new day if this turn crossed into one.
 *
 * What they wake up to is written into the log where the night ended. It is the
 * moment "what now?" gets asked, so it gets an answer.
 */
const waitingOn = (bundle: LifeBundle, day: number) =>
  commitmentsStatus({
    day,
    situations: ageSituations(bundle.situations, day),
    clocks: bundle.pressure.map((p) => p.clock).filter((c) => !c.hidden),
    promised: openMatters(peopleRemember(bundle), day),
  });
/** The nearest thing that is really waiting for them, for somebody about to call it a night. */
export const nextFor = (bundle: LifeBundle): string | null =>
  whatIsNext(waitingOn(bundle, bundle.clock.day));

export async function moveClock(bundle: LifeBundle, clock: LifeBundle["clock"]): Promise<void> {
  const campaignId = bundle.campaign.id;
  if (clock.day === bundle.clock.day && clock.minute === bundle.clock.minute) return;
  // Travel already saved its clock. A late second write could put a
  // subsequent turn in another tab back at the arrival time.
  if (clock.day !== bundle.campaign.day || clock.minute !== bundle.campaign.minute)
    await setCampaignClock(campaignId, clock);
  if (clock.day <= bundle.clock.day) return;
  await appendCampaignEvent(dayBegan(bundle, clock.day));
}

export function dayBegan(bundle: LifeBundle, day: number): CampaignEventInsert {
  const brief = dayBrief(day, waitingOn(bundle, day));
  return {
    campaign_id: bundle.campaign.id,
    type: "day_began",
    summary: `Day ${brief.day}`,
    data: brief as unknown as Json,
  };
}

/**
 * Price what the fiction noticed: what it did to the character's standing with
 * the city, what it did to THIS ADDRESS, and anything that has now come due.
 */
export async function cityNotices(
  bundle: LifeBundle,
  reports: Parameters<typeof applyPressure>[1],
  day: number,
  /** Whether the police never hear of it. */
  offTheBooks = false,
): Promise<void> {
  if (!reports.length) return;
  const campaignId = bundle.campaign.id;
  const where = resolvePosition(bundle.campaign.location_key ?? DEFAULT_START);
  if (where?.placeKey) {
    await applyPlaceObservations({
      campaignId,
      placeKey: where.placeKey,
      observations: reports.map((r) => r.observation),
      known: bundle.places,
      day,
    });
  }
  const { pressure } = await applyPressure(campaignId, reports, {
    // Where it happened decides what the city hears. A district with no
    // response profile is the ordinary city; one nobody polices is not.
    districtKey: where?.districtKey ?? null,
    offTheBooks,
  });
  await arrivePressure(campaignId, pressure, day);
}

/**
 * Let a filled clock arrive.
 *
 * The engine spends the clock and writes what came; the situation it raises is a
 * severity-5 pressure, which is loud enough that selectSituation will put it in
 * front of the player next turn. The model narrates it after the fact, exactly
 * as it narrates a resolved check: it does not get to decide whether Maelstrom
 * turned up, only what it looked like when they did.
 */
async function arrivePressure(
  campaignId: string,
  pressure: LivePressure[],
  day: number,
): Promise<void> {
  const arrived = await spendFiredClock(campaignId);
  if (!arrived) return;
  await upsertSituations(campaignId, [
    {
      situationKey: `pressure_${arrived.definition.key}`,
      category: "pressure",
      title: arrived.definition.label.replace(/ (Retaliation|Investigation|Heat)$/, " have come"),
      summary: arrived.payoff,
      status: "live",
      severity: 5,
      data: {
        clockKey: arrived.definition.key,
        factionId: arrived.definition.factionId,
      } as unknown as Json,
    },
  ]);
}
