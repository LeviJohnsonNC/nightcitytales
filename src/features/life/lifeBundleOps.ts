/**
 * Loading a Life turn's bundle: the campaign, the people, the situation funnel,
 * the job on the wire and the climb, plus the small bundle-level writes (pinned
 * goals, a stretch of life's I.P.). Split out of lifeOps.ts, which re-exports
 * what other modules use. No React and no TanStack Query in here.
 */

import { jobHistory, recoverFight } from "./jobHistory";
import { favoritePlaces } from "@/features/campaign/mapRecord";
import { readStoryEnd } from "@/engine/ledger";
import { readNeighborhood, type Neighborhood } from "@/engine/neighborhood";
import {
  OPENING_FLAG,
  incomeOn,
  readGmStakes,
  readLifeFightMarks,
  ageSituations,
  getMission,
  mergeSituations,
  missionOffer,
  selectSituation,
  type GameClock,
  type GamePhase,
  type Mission,
  type FactionStanding,
  type ReputationStanding,
  type TierStanding,
  isHostile,
  jobTierFor,
  reputationFromLedger,
  type RecognitionRoll,
  type Observation,
  type LifeSituation,
  DEFAULT_START,
  type PlaceState,
  resolvePosition,
  goalsPinnedEventData,
  LEDGER_EVENTS,
  MAX_PINNED_GOALS,
  readGoalsPinnedEventData,
  screamsheet,
  type SheetItem,
  type Goal,
  nextStory,
  type StoryEnd,
  type CardId,
  type FactionId,
  type WantNow,
} from "@/engine";
import {
  setCampaignPhase,
  setSituationStatus,
  appendCampaignEvent,
  getCampaign,
  getCharacter,
  lastCampaignEventOfType,
  listCampaignEventsOfTypes,
  listLatestCampaignEventsOfTypes,
  listCampaignEvents,
  lifeIncomeDay,
  listCampaignTruths,
  listCampaignFactions,
  listClocks,
  listSituations,
  resolveTimedHook,
  setCampaignFlag,
  upsertSituations,
  type Campaign,
  type CampaignEvent,
  type CampaignFlag,
  type CampaignInventoryItem,
  type CampaignCyberware,
  type CampaignNpc,
  type CampaignVitals,
  type FullCharacter,
  type Json,
} from "@/lib/backend";
import { TROPHY_EVENTS } from "@/engine/homeRoom";
import { REGULARS_FLAG } from "@/features/campaign/shopping";
import {
  HOME_ROOM_FLAG,
  livedIn,
  settleHomeBill,
  type LivedIn,
} from "@/features/campaign/homeRoom";
import { cardsOf, knownIn } from "@/features/campaign/climbing";
import { petsOf, type AtHomePets } from "@/features/campaign/homePet";
import { guestsIn, guestsNow, type AtHomeGuests } from "@/features/campaign/homeGuests";
import { homeOf } from "@/features/campaign/home";
import { homeDoes, type AtHome } from "@/features/campaign/homeReady";
import { givenTo } from "@/features/campaign/homeGiven";
import { chairWaits, readInjury, type LastingInjury } from "@/features/campaign/injury";
import { latestClosingFrame, type LatestFrame } from "@/features/campaign/previously";
import { localExpertIn } from "@/features/play/playModel";
import type { LifeWireOffer } from "./lifeContext";
import type { LifeActionCard } from "./lifeResponse";
import type { GmAsk } from "./gm/schema";
import { isOpenRun, openJobFrom, type LifeJob } from "./lifeJob";
import { rules as netRules } from "@/engine/netrun/afterHours";
import { openStoryFrom, type LifeStory } from "./lifeStory";
import {
  hookFromSituation,
  hookUpsert,
  liveHookSituation,
  nextJobFrom,
  offerTerms,
  wireOfferFor,
  NEXT_JOB_SEED_FLAG,
  type JobSeedFilter,
  type LifeHook,
} from "./hookOffer";
import { acquaintanceOf } from "@/features/campaign/people";
import {
  drawJob,
  isWritten,
  heardAbout,
  payerIn,
  stillStands,
  theirCall,
  tiesFrom,
  type Work,
} from "./nextJob";
import { workReferral } from "@/engine/tales/reputation";
import { workMessage } from "./jobReturn";
import { canStillAsk, nextTheirNight } from "./theirNight";
import { castMemberInRole, ensureCast } from "@/features/campaign/castSeeding";
import { readTheDead, type Dead } from "@/features/campaign/theDead";
import type { OracleAnswer } from "@/features/campaign/oracles";
import { loadPlaceStates } from "@/features/campaign/placeState";
import { tallyFrom, type CampaignTally } from "@/features/campaign/tally";
import { doorOf } from "@/features/campaign/wants";
import { feudOf, type Feud } from "@/features/campaign/feud";
import { CLOSER_EVENTS, closerNow, leftBy, type Closeness } from "@/features/campaign/closer";
import { tiesNow, type Ties } from "@/features/campaign/ties";
import { homeTurf } from "@/features/campaign/you";
import { wantsNow } from "./wantOps";
import {
  notableFrom,
  standingsFrom,
  pressureFrom,
  type LivePressure,
} from "@/features/campaign/pressure";
import {
  campaignPhase,
  derivedSituations,
  firstMoment,
  placesOf,
  situationFromRow,
  situationToUpsert,
} from "./lifeModel";

export type { LifeHook };

/** How far back people remember, in scenes that left something in somebody's head. */
const MEMORIES_READ = 800;

export type LifeBundle = {
  /** Map data already present in the campaign read. */
  favoritePlaces?: string[];
  mapEvents?: CampaignEvent[];
  /** Only the room and shop relationships, never passed to a narrator. */
  shopWindow?: { flags: CampaignFlag[]; size: number };
  /** What a fight left them with, until a ripperdoc sees to it. */
  injury: LastingInjury | null;
  /** Which ripperdoc has said to come whenever the player likes. */
  chairWaits: string | null;
  neighborhood: Neighborhood;
  /** The room they live in, or null where it has not been drawn yet. */
  homeRoom: LivedIn | null;
  /** What a night there does for them, and what they have got ready for a job. */
  home: AtHome;
  /** Whoever else lives there. */
  pets: AtHomePets;
  /** Whoever has come round to the player's home, and which time at home it is. */
  guests: AtHomeGuests;
  homeVisit: number;
  campaign: Campaign;
  vitals: CampaignVitals;
  character: FullCharacter;
  inventory: CampaignInventoryItem[];
  cyberware: CampaignCyberware[];
  npcs: CampaignNpc[];
  events: CampaignEvent[];
  /** Independent of job history and of the short window used for conversation. */
  localNet?: CampaignEvent | null;
  /** All of today's eligible receipts and any open paid prompt. Null before deployment. */
  income?: import("@/engine").IncomeDay | null;
  barredToday?: string[];
  /** The rows that keep the rooms the GM made up, however long ago. */
  rooms: CampaignEvent[];
  /** The rows that keep what people remember, however long ago (`campaign/people.ts`). */
  memories: CampaignEvent[];
  phase: GamePhase;
  clock: GameClock;
  situations: LifeSituation[];
  /** Every clock the engine recognises, worst first. */
  pressure: LivePressure[];
  /** Every organisation that has formed an opinion. */
  standings: FactionStanding[];
  /** The one situation this turn is about. */
  current: LifeSituation | null;
  /**
   * True when `current` is the scene the player is already in — same place,
   * same day, same situation as the last turn — rather than something arriving.
   * The narrator treats the two differently: one is background, the other
   * walks in.
   */
  inScene: boolean;
  /**
   * True when the character is still where the last turn left them, on the
   * same day, whatever the situation. The place was established on the turn
   * they arrived, and a visit is counted on arrival, so without this every
   * later turn of a first visit was told to establish the room again.
   */
  stillHere: boolean;
  /** The offer on the table, when the campaign is in the hook phase. */
  hook: LifeHook | null;
  /** The job they are on, when it is one this Game Master runs (`lifeJob.ts`). */
  job: LifeJob | null;
  /** The same, when it is one of the big ones (`lifeStory.ts`). Never both. */
  story: LifeStory | null;
  /**
   * The job that already exists, waiting for a moment that reaches for it. The
   * model is shown its public half and may put THIS one on the table; it cannot
   * invent another. Null while an offer is already live.
   */
  wire: LifeWireOffer | null;
  /** The mission id behind that offer, so accepting starts the job that was pitched. */
  wireMissionId: string | null;
  /** What has a say in which job comes after that one (`nextJob.ts`). */
  work: Work;
  /** Running totals that outlive a turn's ledger window. */
  tally: CampaignTally;
  /**
   * What has happened to the places this campaign has touched. Sparse: a place
   * with no entry is a place at its authored starting condition, not a blank
   * one.
   */
  places: Record<string, PlaceState>;
  /** Who has died in this campaign, whether or not they had a number. */
  dead: Dead[];
  /**
   * The hidden truths this campaign has discovered, as engine truth keys.
   *
   * Sparse and one-way: a key is here because somebody found it. What is TRUE
   * is derived from the atlas by `truth.ts`; this is only who knows it.
   */
  discoveredTruths: string[];
  /**
   * False until `campaign_truths` has been migrated. Not the same as "nothing
   * discovered" — one means the feature is off and searching narrates the way
   * it always did, the other means the character has not looked yet.
   */
  truthsAvailable: boolean;
  /** The goals the player has pinned, in the order they pinned them. */
  pinnedGoals: Goal[];
  /** Who has heard of the character, and the work that brings them. */
  climb: { reputation: ReputationStanding; tier: TierStanding };
  /** How the last job closed: its peak and what it left open. Null on a quiet one. */
  lastFrame: LatestFrame | null;
  /** How the big jobs came out, oldest first: something people have heard about. */
  storyEnds: StoryEnd[];
  /** What the city has printed about the character, newest first. Empty on a quiet life. */
  sheet: SheetItem[];
  /** What they said they want and how far along they are. Null for whoever was never asked. */
  want: WantNow | null;
  /** Whose door it is, for whoever wants in somewhere. */
  insideWith: FactionId | null;
  /** Whoever could come to trust them, and how far along that is. */
  closer: Closeness[];
  /** Which of their people know each other, and what they have told each other. */
  ties: Ties;
  /** What they have for good from whoever they were there for. */
  left: ReturnType<typeof leftBy>;
  /** What they picked as they got better (`engine/climb.ts`). */
  cards: CardId[];
  /** What people who have never met them say they do, once anybody does. */
  known: string | null;
  /** Whoever wants them dead, and what has come of it so far. */
  feud: Feud | null;
};

export async function loadLife(campaignId: string, reconcileOffer = true): Promise<LifeBundle> {
  const found = await getCampaign(campaignId);
  if (!found) throw new Error("Campaign not found.");
  const settled = await settleHomeBill(found);
  const character = await getCharacter(settled.campaign.character_id);
  if (!character) throw new Error("This campaign's character no longer exists.");

  // The six the campaign lives among. Seeded once, from the character's own
  // Lifepath, before anything reads the people: a campaign with nobody in it
  // has no fixer to be called by and no friend to have gone quiet on. What they
  // came into it with goes in at the same time, so the rest is read after.
  const cast = await ensureCast({
    campaignId,
    flags: settled.flags,
    character,
    npcs: settled.npcs,
    day: settled.campaign.day,
  });
  const full = (cast.seeded && (await getCampaign(campaignId))) || settled;
  if (!full.vitals) throw new Error("Campaign has no vitals to live with.");

  const [
    recent,
    situationRows,
    clockRows,
    factionRows,
    places,
    truths,
    pinsEvent,
    settledJobs,
    newsRows,
    memoryRows,
    trophyRows,
    wantRows,
    closerRows,
    jobRows,
    localNet,
    incomeRows,
    cards,
    known,
  ] = await Promise.all([
    listCampaignEvents(campaignId).then((rows) => recoverFight(campaignId, rows)),
    listSituations(campaignId),
    listClocks(campaignId),
    listCampaignFactions(campaignId),
    loadPlaceStates(campaignId),
    listCampaignTruths(campaignId),
    lastCampaignEventOfType(campaignId, LEDGER_EVENTS.goalsPinned),
    listCampaignEventsOfTypes(campaignId, [LEDGER_EVENTS.jobSettled]),
    // What the Screamsheet is made from besides the receipts: a flag a place
    // gained, a fight in Life, and which job each receipt belongs to.
    listCampaignEventsOfTypes(campaignId, [
      LEDGER_EVENTS.placeChanged,
      LEDGER_EVENTS.lifeFightSettled,
      "mission_started",
      // And every room the GM has made up, which the Screamsheet has no use for.
      LEDGER_EVENTS.roomMadeUp,
    ]),
    listLatestCampaignEventsOfTypes(campaignId, [LEDGER_EVENTS.peopleRemember], MEMORIES_READ),
    // What turns into something for the shelf at home.
    listCampaignEventsOfTypes(campaignId, [...TROPHY_EVENTS]),
    listCampaignEventsOfTypes(campaignId, [LEDGER_EVENTS.wantReached]),
    listCampaignEventsOfTypes(campaignId, [...CLOSER_EVENTS]),
    // The job they are on: its newest rows, however long the campaign has run.
    isOpenRun(full) ? jobHistory(campaignId) : [],
    character.character.role === "netrunner" &&
    full.campaign.location_key === netRules.stadium.placeKey
      ? lastCampaignEventOfType(campaignId, LEDGER_EVENTS.lifeNetAction)
      : null,
    lifeIncomeDay(campaignId, full.campaign.day),
    cardsOf(campaignId),
    knownIn(campaignId, character.roleAbility?.rank ?? 0),
  ]);

  if (reconcileOffer && full.campaign.phase === "hook") {
    // The offer can be durable a write before opening_choice. A refresh
    // then lands here directly. Finish the marker without posting again.
    if (
      !full.flags.some((flag) => flag.flag === OPENING_FLAG) &&
      firstMoment(recent)?.choice === "take_work"
    ) {
      await setCampaignFlag(campaignId, OPENING_FLAG, "take_work");
    }
    const elapsed = situationRows.find(
      (row) =>
        row.category === "hook" &&
        row.status === "live" &&
        row.due_day !== null &&
        full.campaign.day >= row.due_day,
    );
    if (elapsed) {
      await resolveTimedHook(campaignId, elapsed.situation_key, { command: "expire" });
      // Read back the phase, offer, and receipt together after a concurrent decision.
      return loadLife(campaignId, false);
    }
  }

  const clock: GameClock = { day: full.campaign.day, minute: full.campaign.minute };
  const income = incomeRows && incomeOn(incomeRows, clock.day);
  const barredToday = newsRows.flatMap((row) => {
    const mark = row.type === LEDGER_EVENTS.lifeFightSettled ? readLifeFightMarks(row.data) : null;
    return mark?.day === clock.day && mark.barred && !mark.room ? [mark.at] : [];
  });
  // Another tab may have moved on. Keep historical rolls and the active
  // reservation. An abandoned quote can no longer be rolled at this place/time.
  const events = recent.filter((event) => {
    if (event.type !== "check_prompt" || !incomeRows) return true;
    const quote = readGmStakes(event.data)?.income;
    if (!quote || quote.requestId === income?.pending?.requestId) return true;
    return recent.some(
      (row) =>
        row.type === "skill_check" &&
        (row.data as { prompt_event_id?: string } | null)?.prompt_event_id === event.id,
    );
  });
  // Keep a reserved check reachable even on a very long day.
  for (const row of incomeRows ?? []) {
    if (row.type === "check_prompt" && !events.some((e) => e.id === row.id)) events.unshift(row);
  }
  const input = {
    campaign: full.campaign,
    vitals: full.vitals,
    character,
    inventory: full.inventory,
    cyberware: full.cyberware,
    npcs: cast.npcs,
  };

  // Age what was already on the books, then fold in what is true right now.
  // The result is persisted, so a situation survives a reload rather than being
  // re-invented (or forgotten) each turn.
  const visibleSituations = situationRows.map(situationFromRow).filter((situation) => {
    const from = situation.data?.["availableFromDay"];
    return typeof from !== "number" || clock.day >= from;
  });
  // Retire an obsolete call before selecting the scene, the day's move
  // or the GM context. Like expiry, this follows from existing rows
  // without writing anything back to an old campaign on load.
  const persisted = ageSituations(visibleSituations, clock.day).map((s) =>
    s.status === "live" &&
    s.data?.["why"] === "calls" &&
    !workMessage([s], settledJobs, cast.npcs, clock.day)
      ? { ...s, status: "resolved" as const }
      : s,
  );
  const merged = mergeSituations(persisted, derivedSituations({ ...input, places }));
  const changed = merged.filter((s) => {
    const prior = persisted.find((p) => p.key === s.key);
    return !prior || JSON.stringify(prior) !== JSON.stringify(s);
  });
  if (changed.length) await upsertSituations(campaignId, changed.map(situationToUpsert));

  const lastShownKey = [...events]
    .reverse()
    .map((e) => (e.data as { situationKey?: unknown } | null)?.situationKey)
    .find((k): k is string => typeof k === "string");
  // Still where the last turn left them, on the same day: a scene in progress,
  // which keeps its situation rather than rotating to the next loudest thing.
  const scene = lastSceneOf(events);
  const inScene =
    scene !== null &&
    scene.at === (full.campaign.location_key ?? DEFAULT_START) &&
    scene.day === clock.day;
  const chosen =
    firstMoment(events) && merged.find((s) => s.key === lastShownKey && s.status === "live");
  const current = chosen ?? selectSituation(merged, clock.day, lastShownKey, { inScene });

  // There is always a job somewhere in Night City. Its seed is drawn once and
  // stored, so the same work is still on the wire after a reload, and so the
  // mission behind an offer exists BEFORE anyone pitches it.
  const climb = climbFrom({
    settled: settledJobs,
    jobsFinished: tallyFrom(full.flags).jobsFinished,
    npcs: cast.npcs,
    rank: character.roleAbility?.rank,
  });
  const filter = seedFilterFrom(climb.tier, standingsFrom(factionRows));
  const dead = readTheDead(full.flags);
  const offers = situationRows.flatMap((row) => {
    const { missionId: id, brokerKey: by } = (row.data ?? {}) as Record<string, unknown>;
    return typeof id === "string" ? [{ id, by: typeof by === "string" ? by : "" }] : [];
  });
  if (offers.every((o) => isWritten(o.id)) && character.character.role === "netrunner")
    filter.reader = true;
  const gone = dead.map((d) => d.name);
  const payer = payerIn(cast.npcs, gone);
  const work: Work = {
    offered: offers.map((o) => o.id),
    calls: offers.map((o) => o.by),
    payer,
    known: knownDistrictsOf(full.campaign),
    filter,
    ties: tiesFrom(cast.npcs, gone, settledJobs),
    referral: workReferral(settledJobs),
    ...(settledJobs.length && { since: settledJobs.at(-1)!.seq }),
    after: heardAbout(settledJobs),
    taken: [
      character.character.name,
      character.character.handle ?? "",
      ...cast.npcs.map((n) => n.name),
      ...dead.map((d) => d.name),
    ],
  };
  const next = await ensureNextJob(campaignId, full.flags, work);
  // A day tick records calls in people_remember. Never bring back a call
  // from before the oldest change we can still see. The full receipts
  // remain available for contact history and the map.
  const floor = memoryRows.length < MEMORIES_READ ? -1 : Math.min(...memoryRows.map((r) => r.seq));
  const memories = [
    ...settledJobs.filter((r) => r.seq > floor),
    ...newsRows.filter((row) => row.type === LEDGER_EVENTS.lifeFightSettled),
    ...memoryRows,
  ];
  // Anything two people have now been through together is written down here, once.
  const closer = await closerNow(
    {
      campaignId,
      day: clock.day,
      npcs: cast.npcs,
      memories,
      settledJobs,
      live: merged.filter((s) => s.status === "live").map((s) => s.key),
    },
    closerRows,
  );
  // And whoever wants them dead, off the same rows.
  const live = liveHookSituation(merged);
  const feud = feudOf({
    campaignId,
    npcs: cast.npcs,
    rows: closerRows,
    memories,
    settledJobs,
    offered: work.offered,
    open: [
      full.campaign.current_mission_id,
      (live?.data as { missionId?: string } | null | undefined)?.missionId,
    ],
  });
  // Somebody who would bleed for them, asking them along, comes before anything that pays.
  const asked = nextTheirNight({
    campaignId,
    day: clock.day,
    tier: climb.tier.tier,
    npcs: cast.npcs,
    closer: closer.now,
    worksAt: (role) => placesOf(role, cast.npcs, full.campaign, homeTurf(character), places)[0],
    offered: situationRows.flatMap((row) => {
      const { missionId: id, offeredOn } = (row.data ?? {}) as Record<string, unknown>;
      return typeof id === "string"
        ? [{ id, on: typeof offeredOn === "number" ? offeredOn : null }]
        : [];
    }),
    settledJobs,
    feud,
  });
  // One of the big ones comes round once, when they are ready for it, ahead of whatever
  // else was going. The other one waits its turn.
  const story = nextStory(
    { jobs: tallyFrom(full.flags).jobsFinished, reputation: climb.reputation.level },
    work.offered,
  );
  // Work comes through the fixer the character actually has, not a new name, or through
  // whoever else said they would ring.
  const caller = asked
    ? asked.caller
    : !story && payer && theirCall(work)
      ? {
          key: payer.key,
          name: payer.npc.name,
          standing: acquaintanceOf(payer.npc)?.is ?? "",
        }
      : castMemberInRole(cast.npcs, "fixer");
  const { missionId: wireMissionId, wire } = wireOfferFor(
    asked?.id ?? story?.id ?? next,
    caller,
    places,
    // A job on the character's own streets arrives knowing more than a job
    // across the city, before they have accepted anything.
    (districtKey) => localExpertIn(character, districtKey),
  );

  const hookRow = liveHookSituation(merged);
  let hook = hookRow ? hookFromSituation(hookRow) : null;
  if (hookRow && !hook) {
    // An offer of a job there no longer is, or one written before offers carried a job at all.
    // The offer stands: it is for what was on the wire, and a fresh one is rolled on.
    hook = await bindLegacyHook(campaignId, hookRow, next, work);
  }
  if (reconcileOffer && hook && !canStillAsk(hook.missionId, cast.npcs, gone)) {
    // Whoever asked is past asking.
    await setSituationStatus(campaignId, hook.situationKey, "expired");
    await setCampaignPhase(campaignId, "life");
    return loadLife(campaignId, false);
  }

  // A rung they have come to since anybody last looked is written down here, once.
  const wants = await wantsNow(
    {
      ...input,
      flags: full.flags,
      clock,
      places,
      reputation: climb.reputation.level,
      standings: standingsFrom(factionRows),
      truths: truths.rows.map((row) => row.truth_key),
      memories,
      settledJobs,
      moves: trophyRows.filter((row) => row.type === LEDGER_EVENTS.movedHouse),
      feudOver: feud?.now.at === "over",
    },
    wantRows,
  );
  const since = (now: readonly CampaignEvent[], was: readonly CampaignEvent[]) =>
    now.filter((row) => !was.some((r) => r.id === row.id));
  const sheet = screamsheet({
    events: [...newsRows, ...settledJobs, ...wants.rows],
    handle: character.character.handle?.trim() || character.character.name,
  });
  const home = livedIn(full, character);
  const pets = petsOf(full, home?.room);
  const lives = homeOf({ campaign: full.campaign, character });
  const homeVisit = places[lives.at]?.visits ?? 0;

  return {
    income,
    barredToday,
    favoritePlaces: favoritePlaces(full.flags),
    shopWindow: {
      flags: full.flags.filter((f) => f.flag === REGULARS_FLAG || f.flag === HOME_ROOM_FLAG),
      size: recent.length,
    },
    mapEvents: [
      ...settledJobs,
      ...newsRows.filter((row) => row.type === LEDGER_EVENTS.placeChanged),
    ],
    ...input,
    // What was written down a moment ago belongs in the log like the rest of it.
    events: [...events, ...since(wants.rows, wantRows), ...since(closer.rows, closerRows)],
    closer: closer.now,
    ties: tiesNow({ campaignId, npcs: cast.npcs, closer: closer.now, rows: closer.rows }),
    left: leftBy(settledJobs),
    cards,
    known,
    feud,
    want: wants.now,
    insideWith: wants.now?.id === "inside" ? doorOf(full.flags) : null,
    injury: readInjury(full.flags),
    chairWaits: chairWaits(full.flags),
    home: homeDoes(full, character, home?.room, pets.here),
    pets,
    homeVisit,
    guests: guestsNow(
      guestsIn(full.campaign.id, full.flags),
      { ...lives, visit: homeVisit },
      clock,
      cast.npcs,
    ),
    homeRoom:
      home &&
      givenTo(home, {
        ...input,
        events: [...trophyRows, ...newsRows, ...settledJobs, ...wants.rows],
        flags: full.flags,
        memories,
        sheet,
        reputation: climb.reputation.level,
        truths: truths.rows.length,
        places: knownVenueKeysOf(full.campaign).length,
      }),
    phase: campaignPhase(full.campaign),
    clock,
    situations: merged,
    pressure: pressureFrom(clockRows),
    standings: notableFrom(factionRows),
    current,
    inScene: inScene && current?.key === lastShownKey,
    stillHere: inScene,
    hook,
    job: openJobFrom(full, jobRows),
    localNet,
    story: openStoryFrom(full, jobRows),
    // Nobody rings with work for somebody who is on a job.
    wire: hook || full.campaign.phase === "job" ? null : wire,
    wireMissionId: hook || full.campaign.phase === "job" ? null : wireMissionId,
    work,
    neighborhood: readNeighborhood(full.flags),
    tally: tallyFrom(full.flags),
    places,
    rooms: newsRows.filter((row) => row.type === LEDGER_EVENTS.roomMadeUp),
    memories,
    dead,
    discoveredTruths: truths.rows.map((row) => row.truth_key),
    truthsAvailable: truths.available,
    pinnedGoals: pinsEvent ? readGoalsPinnedEventData(pinsEvent.data) : [],
    climb,
    lastFrame: latestClosingFrame(settledJobs),
    storyEnds: settledJobs.flatMap((row) => readStoryEnd(row.data) ?? []),
    sheet,
  };
}

/**
 * Reputation from every job the campaign has settled, and the tier of work it
 * brings. The fixer is whoever holds that seat in the standing cast: a fixer
 * who has gone cold puts the character up for less than they have earned.
 */
export function climbFrom(input: {
  settled: CampaignEvent[];
  jobsFinished: number;
  npcs: CampaignNpc[];
  rank?: number | undefined;
}): LifeBundle["climb"] {
  const reputation = reputationFromLedger(input.settled);
  const fixer = castMemberInRole(input.npcs, "fixer");
  const tier = jobTierFor({
    reputation: reputation.level,
    jobsFinished: input.jobsFinished,
    fixerDisposition: fixer?.disposition ?? null,
    ...(input.rank !== undefined && { rank: input.rank }),
  });
  return { reputation, tier };
}

/** What the next job has to be: this tier's work, from nobody hostile. */
export function seedFilterFrom(tier: TierStanding, standings: FactionStanding[]): JobSeedFilter {
  return {
    tier: tier.tier,
    hostile: new Set(standings.filter((s) => isHostile(s.standing)).map((s) => s.factionId)),
  };
}

/**
 * Replace the pinned goals. The list is written whole, as one ledger event; the
 * newest is the list. Capped by the engine (`withPinned`), and checked again
 * here, because a list the engine would not have made is not a list to store.
 */
export async function setPinnedGoals(bundle: LifeBundle, goals: Goal[]): Promise<void> {
  if (goals.length > MAX_PINNED_GOALS) {
    throw new Error(`Pin at most ${MAX_PINNED_GOALS} things at once.`);
  }
  await appendCampaignEvent({
    campaign_id: bundle.campaign.id,
    type: LEDGER_EVENTS.goalsPinned,
    summary: goals.length
      ? `Working toward ${goals.length} ${goals.length === 1 ? "thing" : "things"}.`
      : "Nothing pinned.",
    data: goalsPinnedEventData(goals) as unknown as Json,
  });
}

/** The job on the wire, drawing and storing one when there is none, or none that will do. */
async function ensureNextJob(
  campaignId: string,
  flags: CampaignFlag[],
  work: Work,
): Promise<number | string> {
  const stored = nextJobFrom(flags);
  if (stored !== null && stillStands(stored, work)) return stored;
  const job = drawJob(work);
  await setCampaignFlag(campaignId, NEXT_JOB_SEED_FLAG, job as unknown as Json);
  return job;
}

/** Draw the next job onto the wire, so the one just offered is not offered twice. */
export async function rollWireForward(
  campaignId: string,
  work: Work,
  offered: Mission,
): Promise<void> {
  const job = drawJob({
    ...work,
    offered: [...work.offered, offered.id],
    calls: [...(work.calls ?? []), theirCall(work) ? work.payer!.key : ""],
  });
  await setCampaignFlag(campaignId, NEXT_JOB_SEED_FLAG, job as unknown as Json);
}

/** Give an offer that predates offer-time generation the job it will start. */
async function bindLegacyHook(
  campaignId: string,
  situation: LifeSituation,
  job: number | string,
  work: Work,
): Promise<LifeHook> {
  const { missionId } = wireOfferFor(job);
  const mission = getMission(missionId);
  const offer = missionOffer(mission);
  const terms = offerTerms(mission);
  await upsertSituations(campaignId, [hookUpsert(situation.key, mission, offer, terms)]);
  await rollWireForward(campaignId, work, mission);
  return { situationKey: situation.key, missionId, mission, offer, terms };
}

/**
 * The bundle with the campaign as it stands NOW: clock, money, kit, place and
 * people.
 *
 * A turn is built from a snapshot and then waits seconds on the model. Anything
 * that landed meanwhile (a purchase at the Counter, a favour, a second tab) was
 * written back over: the turn wrote the clock and the balance as absolute
 * values from the snapshot, so the purchase was refunded and its time rewound.
 * Applying the reply to the live state shrinks that window from the model call
 * to the few writes of one turn. Nothing the turn writes before the call moves
 * the clock, the money or the kit, so nothing of its own is lost here.
 */
export async function onLiveState(bundle: LifeBundle): Promise<LifeBundle> {
  const live = await getCampaign(bundle.campaign.id);
  if (!live?.vitals) return bundle;
  return {
    ...bundle,
    campaign: live.campaign,
    // A housemate can leave or return the key while the narrator is answering.
    ...(bundle.guests &&
      (bundle.guests.kept.spare?.lives ||
        bundle.guests.here.length ||
        bundle.guests.kept.evening) && {
        guests: guestsNow(
          guestsIn(live.campaign.id, live.flags),
          {
            ...homeOf({ campaign: live.campaign, character: bundle.character }),
            visit: bundle.homeVisit,
          },
          live.campaign,
          live.npcs,
        ),
      }),
    vitals: live.vitals,
    clock: { day: live.campaign.day, minute: live.campaign.minute },
    inventory: live.inventory,
    npcs: live.npcs,
  };
}

/** Everything a second answer is written from, once the dice have spoken. */
export type SettledRoll = {
  before: CampaignEvent[];
  player: string;
  sofar: string;
  rolled: NonNullable<GmAsk["rolled"]>;
  /** What the engine already told the city about it. */
  heard: Observation | null;
};

/** What a single Life turn is: what the player did, and what already happened. */
export type TurnOptions = {
  source?: "typed" | "suggestion" | "button";
  /** The person or vendor the player is directly answering in another view. */
  replyTo?: string;
  counter?: GmAsk["counter"];
  local?: LifeActionCard["local"];
  /** Stable across a retry and throughout this command's follow-ups. */
  requestId?: string;
  inventoryCheckSucceeded?: boolean;
  inventoryLocation?: string;
  /** What the engine already resolved, when this turn narrates a result. */
  resolved?: string;
  /** Prompt whose saved roll this passage follows. */
  resolvedCheckId?: string;
  /** True when the player asked what they could do rather than doing something. */
  options?: boolean;
  /** Minutes the engine has already decided this turn costs. */
  minutes?: number;
  /**
   * Eurobucks the engine has already decided this turn costs, with what for.
   *
   * Applied through the same capability gate the model's own spends go through,
   * so an option the character cannot afford is refused rather than quietly
   * overdrawing them. This exists because an option card printing "10eb" and
   * then leaving the model to decide whether money moved was a number on screen
   * that nothing enforced.
   */
  spend?: { amount: number; reason: string };
  /** Narrate a committed engine result without applying model-authored actions. */
  fixedResult?: boolean;
  /**
   * This turn narrates a check the engine rolled by itself. Another small check
   * it proposes waits for the player, so one turn can never roll a chain.
   */
  autoRolled?: boolean;
  /**
   * What the player typed. Set by `liveTurn` on the turn they typed it, and
   * carried into the follow-up that narrates an engine result — the arrival,
   * the dice — so the rest of what they said still happens.
   */
  said?: string;
  /** How they got here, when a trip has just ended. */
  arrived?: string;
  /** A roll the GM asked for, settled: the second half of the same turn. */
  settled?: SettledRoll;
  /**
   * This turn finishes what an earlier one started: the trip is done and the
   * rest of the player's words are being carried out. It may spend, use kit
   * and propose a check, and it may NOT travel — a second trip is a second
   * request the player never made, and it is also how a follow-up would recurse.
   */
  continuation?: boolean;
  /**
   * Cards the ENGINE is offering on this turn, written as its options. Used
   * when a trip could not be resolved: rather than a refusal and nothing to
   * press, the nearest real places of the kind they asked for.
   */
  cards?: LifeActionCard[];
  /**
   * What the oracles said before this turn ran. The model is handed these as
   * facts; it never learns that a die was involved in producing them.
   */
  oracle?: {
    /** True when tonight's wire roll actually produced work. */
    wireOffers?: boolean;
    /** What the street is doing, when it was rolled for. */
    street?: string;
    /** The answer to whatever the model asked last turn. */
    answer?: OracleAnswer;
  };
  /**
   * Whether a stranger met this turn has heard of the character: one d10 the
   * engine rolls before the packet is built, and keeps beside the narration.
   */
  recognition?: RecognitionRoll;
};

/** Where and on which day the last Life narration was written, if it says. */
function lastSceneOf(events: readonly CampaignEvent[]): { at: string; day: number } | null {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const e = events[i]!;
    if (e.type !== "life_narration") continue;
    const data = e.data as { at?: unknown; day?: unknown } | null;
    return typeof data?.at === "string" && typeof data.day === "number"
      ? { at: data.at, day: data.day }
      : null;
  }
  return null;
}

/** The districts this campaign has actually set foot in. */
export function knownDistrictsOf(campaign: Campaign): Set<string> {
  const out = new Set<string>();
  for (const raw of knownPlacesOf(campaign)) {
    const at = resolvePosition(raw);
    if (at) out.add(at.districtKey);
  }
  return out;
}

export function knownPlacesOf(campaign: Campaign): string[] {
  const known = campaign.known_places;
  if (!Array.isArray(known)) return [];
  return (known as unknown[]).filter((v): v is string => typeof v === "string");
}

/** The venues among the places they have stood, by place key. */
export function knownVenueKeysOf(campaign: Campaign): string[] {
  const out: string[] = [];
  for (const raw of knownPlacesOf(campaign)) {
    const key = resolvePosition(raw)?.placeKey;
    if (key && !out.includes(key)) out.push(key);
  }
  return out;
}
