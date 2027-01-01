import { interactionNote } from "./interactionNote";
import { readHomeMoment, readHomeSequence } from "@/engine/ledger";
import { availableCard, workCard } from "./localWork";
import { currentAgentCall } from "./lifeAgentCall";
import { newestBrowse } from "./browseIntent";
import { sceneBeforeTrip } from "./lifeArrival";
import { neighborhoodContext, takeNeighborhoodAction } from "./neighborhoodOps";
import { neighborhoodMoment } from "@/engine/neighborhood";
import { everyMatter, openMatters, readSceneCombatEnd, besideNow } from "@/engine";
import { betweenYou, peopleRemember } from "@/features/campaign/people";
/**
 * The Life loop, bound to React.
 *
 * The turn logic is in lifeOps.ts and knows nothing about React; this is the
 * half that wires it to TanStack Query.
 */
import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { faceOfContact } from "./alsoHere";
import { recentWork } from "@/engine/jobAfter";
import { acquaintanceOf, isStranger } from "@/features/campaign/people";
import { decideJob } from "./lifeJobOps";
import { jobCard } from "./lifeJob";
import { storyCard } from "./lifeStory";
import { bringAlong } from "./lifeStoryOps";
import { lifePeople } from "./lifeModel";
import { MAX_LIFE_OPTIONS, mergeOptions, venueOptions } from "./lifeOptions";
import { type LifeActionCard } from "./lifeResponse";
import {
  DEFAULT_START,
  type FactionId,
  type HookAsk,
  deductionOffer,
  getDistrict,
  resolvePosition,
  truthsAt,
} from "@/engine";
import type { TripRequest } from "@/engine/mapTravel";
import { departInLife } from "./mapDeparture";
import { findSavedLifeCheck, type CampaignEvent } from "@/lib/backend";
import {
  goalKey,
  reachList,
  readWalkOnsEventData,
  withoutPinned,
  withPinned,
  type Goal,
  type Home,
} from "@/engine";
import { goalStateFrom, pinnedProgress } from "@/features/status/goalsModel";
import { commitOffer } from "./lifeHookOps";
import { retractJobCheck } from "./jobAction";
import { type CheckRoll, type PendingCheck } from "@/features/play/checkPrompt";
import { localExpertIn } from "@/features/play/playModel";
import { liveVehicleRule } from "@/features/play/roleAbilityModel";
import {
  type TurnOptions,
  settleOpenJob,
  takeTheJob,
  commitLifeCheck,
  currentLifeCheck,
  retryJobReply,
  declineHook,
  endAgentCall,
  liveTurn,
  loadLife,
  pushHook,
  setPinnedGoals,
  getReadyAtHome,
  sleepAtHome,
} from "./lifeOps";
import { callFriend, friendPage, warnedBy } from "./friendOps";
import type {
  KeptGuests,
  KeptHome,
  KeptPets,
  ReadyRequest,
  Shared,
  Writing,
} from "@/engine/homeRoom";
import {
  flushGuests,
  guestsNow,
  keepGuests,
  noteSharedScene,
  noteVisit,
} from "@/features/campaign/homeGuests";
import { homeOf } from "@/features/campaign/home";
import { pickDoor } from "@/features/campaign/wants";
import { keepPets, petsNow } from "@/features/campaign/homePet";
import { noteHome, saveHome } from "@/features/campaign/homeRoom";
import { commitMove } from "@/features/campaign/moving";
import { askTagFrom } from "./hookOffer";
import {
  chooseFate,
  fateDue,
  feelingsOf,
  pendingFight,
  settleLifeFight,
  startLifeFight,
} from "./gm/gmFightOps";
import { feudPage, feudWarning } from "@/features/campaign/feud";
import { commitStandoffRoll, endStandoff, readStandoffIdea } from "./gm/standoffOps";

type EndedStandoff = Parameters<typeof endStandoff>[1];

export function useLife(campaignId: string) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["life", campaignId],
    queryFn: () => loadLife(campaignId),
    // Night One just loaded this exact reply under the selected door.
    staleTime: ({ state }) => (state.data?.events.at(-1)?.type === "opening_selected" ? 2000 : 0),
  });
  const invalidate = () => {
    return Promise.all(
      ["life", "play", "campaign-phase", "scene"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key, campaignId] }),
      ),
    );
  };

  const bundle = query.data;
  /** Whatever is out of the Family Motorpool, or null for every other Role. */
  const vehicleRule = bundle ? liveVehicleRule(bundle.campaign, bundle.character) : null;

  const turn = useMutation({
    mutationFn: async ({ input, ...rest }: { input: string } & TurnOptions) => {
      if (!bundle) throw new Error("Still loading.");
      // The player can switch back to Life while the room is still saving.
      // Wait for the guest list and read the latest room on that same tick.
      const here = bundle.homeRoom && homeOf(bundle).here;
      if (here && !(await flushGuests(campaignId)))
        throw new Error("The apartment hasn’t saved yet. Try again.");
      const latest = here && queryClient.getQueryData<typeof bundle>(["life", campaignId]);
      const current = latest || bundle;
      const result = await liveTurn(current, input, rest);
      return (
        result && {
          ...result,
          place: current.campaign.location_key,
          day: current.clock.day,
          phase: current.phase,
        }
      );
    },
    onMutate: () => hangUp.reset(),
    onError: (_, { requestId, options }) => {
      if (bundle)
        interactionNote(bundle, {
          failed: options ? "options" : "turn",
          ...(requestId && { requestId }),
        });
    },
    onSettled: invalidate,
  });

  const startFight = useMutation({
    mutationFn: () => startLifeFight(campaignId),
    onSettled: invalidate,
  });
  /** Anything done about one instead of fighting: a roll, or a way out that takes none. */
  const standoff = useMutation({
    mutationFn: (
      did: { roll: Parameters<typeof commitStandoffRoll>[1] } | { end: EndedStandoff },
    ) =>
      "roll" in did ? commitStandoffRoll(campaignId, did.roll) : endStandoff(campaignId, did.end),
    onSettled: invalidate,
  });
  const idea = useMutation({
    mutationFn: ({ id, words }: { id: string; words: string }) =>
      readStandoffIdea(campaignId, id, words),
    onSuccess: (answer, { words }) => {
      if (bundle)
        interactionNote(
          bundle,
          { source: "standoff", ...(answer.is === "said" && { reply: answer.says }) },
          words,
        );
    },
    onError: (_, { words }) => {
      if (bundle) interactionNote(bundle, { source: "standoff", failed: "idea" }, words);
    },
  });
  const settleFight = useMutation({
    mutationFn: () => settleLifeFight(campaignId),
    onSettled: invalidate,
  });

  const fate = useMutation({
    mutationFn: (kill: boolean) => chooseFate(campaignId, kill),
    onSettled: invalidate,
  });

  const neighborhood = useMutation({
    mutationFn: ({ id, requestId }: { id: string; requestId: string }) => {
      if (!bundle) throw new Error("Still loading.");
      return takeNeighborhoodAction(bundle, id, requestId);
    },
    onSettled: async () => {
      await Promise.all(
        ["life", "play", "downtime", "scene"].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key, campaignId] }),
        ),
      );
    },
  });

  const hangUp = useMutation({
    mutationFn: (contactKey: string) => endAgentCall(campaignId, contactKey),
    onSettled: invalidate,
  });

  const check = useMutation({
    mutationFn: async ({
      pending,
      roll,
      verifyOnly = false,
    }: {
      pending: PendingCheck;
      roll: CheckRoll;
      verifyOnly?: boolean;
    }): Promise<{
      state: "complete" | "saved" | "unsaved" | "unknown";
      saved?: CampaignEvent;
      error?: string;
    }> => {
      let error: string | undefined;
      if (!verifyOnly) {
        try {
          if (!bundle) throw new Error("Still loading.");
          await commitLifeCheck(bundle, pending, roll);
          return { state: "complete" };
        } catch (cause) {
          if (bundle) interactionNote(bundle, { failed: "check", requestId: pending.eventId });
          error = cause instanceof Error ? cause.message : "The roll could not be saved.";
        }
      }
      // A continuation can fail after both the result and Luck were committed.
      // Inspect the ledger before enabling either way out of this state.
      try {
        const saved = await findSavedLifeCheck(campaignId, pending.eventId);
        return {
          state: saved ? "saved" : "unsaved",
          ...(saved ? { saved } : {}),
          ...(error ? { error } : {}),
        };
      } catch {
        return { state: "unknown", ...(error ? { error } : {}) };
      }
    },
    onSettled: invalidate,
  });

  const recoverJob = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: "correct" | "reply" }) => {
      if (!bundle) throw new Error("Still loading.");
      if (action === "correct") {
        if (bundle.hook && askTagFrom(bundle.events.find((e) => e.id === id)))
          return commitOffer(bundle, { kind: "retract", id });
        return !!(await retractJobCheck(bundle, id));
      }
      await retryJobReply(campaignId, id);
      return true;
    },
    onError: (_, { id, action }) => {
      if (bundle && action === "reply") interactionNote(bundle, { failed: "reply", requestId: id });
    },
    onSettled: invalidate,
  });

  const accept = useMutation({
    mutationFn: () => {
      if (!bundle) throw new Error("Still loading.");
      return takeTheJob(bundle);
    },
    onSettled: invalidate,
  });

  const decide = useMutation({
    mutationFn: (choice: "leave" | "deliver") => {
      if (!bundle) throw new Error("Still loading.");
      return decideJob(bundle, choice);
    },
    onSettled: invalidate,
  });

  const closeJob = useMutation({
    mutationFn: () => settleOpenJob(campaignId),
    onSettled: invalidate,
  });

  const along = useMutation({
    mutationFn: (id: string) => bringAlong(campaignId, id),
    onSettled: invalidate,
  });

  // What the character could work toward, measured against what they hold now.
  // Derived on render from rows the bundle already has; nothing is stored but
  // the pins themselves.
  const goalState = bundle
    ? goalStateFrom({
        character: bundle.character,
        vitals: bundle.vitals,
        cyberware: bundle.cyberware,
        standings: bundle.standings,
      })
    : null;
  const pinnedGoals = bundle?.pinnedGoals ?? [];

  const pins = useMutation({
    mutationFn: (goals: Goal[]) => {
      if (!bundle) throw new Error("Still loading.");
      return setPinnedGoals(bundle, goals);
    },
    onSuccess: invalidate,
  });

  /** Whose door it is, for whoever wants in somewhere. */
  const door = useMutation({
    mutationFn: (id: FactionId) => pickDoor(campaignId, id),
    onSuccess: invalidate,
  });

  const move = useMutation({
    mutationFn: (target: Home) => {
      if (!bundle) throw new Error("Still loading.");
      if (bundle.phase !== "life") throw new Error("Not with a job on the table.");
      return commitMove(bundle, target);
    },
    onSuccess: invalidate,
  });

  const decline = useMutation({
    mutationFn: (reason: string) => {
      if (!bundle) throw new Error("Still loading.");
      return declineHook(bundle, reason);
    },
    onSuccess: invalidate,
  });

  const push = useMutation({
    mutationFn: (ask: HookAsk) => {
      if (!bundle) throw new Error("Still loading.");
      return pushHook(bundle, ask);
    },
    onSuccess: invalidate,
  });

  const travel = useMutation({
    mutationFn: (choice: string | TripRequest) => {
      if (!bundle) throw new Error("Still loading.");
      return departInLife(bundle, choice);
    },
    // A stale quote needs a fresh clock, position and vehicle even on refusal.
    onSettled: invalidate,
  });

  // Two activations can reach the same handler before React Query publishes
  // isPending. Take the trip immediately and keep it until the new scene loads.
  const departing = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const depart = async (choice: string | TripRequest) => {
    if (departing.current) throw new Error("You're already on your way.");
    departing.current = true;
    setLeaving(true);
    try {
      await travel.mutateAsync(choice);
    } finally {
      departing.current = false;
      setLeaving(false);
    }
  };

  const sharedScene = useMutation({
    mutationFn: ({ name, activity }: { name: string; activity: Shared }) =>
      noteSharedScene(campaignId, name, activity),
    onSuccess: invalidate,
  });
  const sleep = useMutation({
    mutationFn: () => sleepAtHome(campaignId),
    onSettled: invalidate,
  });
  const friend = useMutation({
    mutationFn: (key: string) => callFriend(campaignId, key),
    onSettled: invalidate,
  });
  const getReady = useMutation({
    mutationFn: (request: ReadyRequest) => getReadyAtHome(campaignId, request),
    onSettled: invalidate,
  });
  /** The room at home. It is saved as it is done up, too often to read the campaign back each time. */
  const home = {
    save: (now: Writing) => saveHome(campaignId, now),
    /** What was just saved is what everything else on the page goes by. */
    saved: (kept: KeptHome) =>
      queryClient.setQueryData<typeof bundle>(
        ["life", campaignId],
        (was) =>
          was && {
            ...was,
            vitals: { ...was.vitals, eurobucks: kept.room.eurobucks },
            homeRoom: was.homeRoom && { ...was.homeRoom, room: kept.room, rev: kept.rev },
          },
      ),
    note: async (kept: KeptHome, things: string[]) => {
      const day = queryClient.getQueryData<typeof bundle>(["life", campaignId])?.clock.day ?? 1;
      const next = await noteHome(campaignId, day, kept, things);
      void invalidate();
      return next;
    },
    /** Whoever else lives there, as they are now and as they are to be kept. */
    pets: async (kept: KeptPets) => {
      queryClient.setQueryData<typeof bundle>(
        ["life", campaignId],
        (was) =>
          was && {
            ...was,
            pets: petsNow(kept, { id: campaignId, day: was.clock.day }, was.homeRoom?.room),
          },
      );
      await keepPets(campaignId, kept);
    },
    answeredAfter: (seq: number) => {
      const latest = queryClient.getQueryData<typeof bundle>(["life", campaignId]);
      return latest?.events.some(
        (e) =>
          e.seq > seq &&
          e.type === "life_narration" &&
          (readHomeMoment(e.data) || readHomeSequence(e.data)),
      );
    },
    /** Whoever has come round. */
    guests: (kept: KeptGuests) => {
      queryClient.setQueryData<typeof bundle>(
        ["life", campaignId],
        (was) =>
          was && {
            ...was,
            guests: guestsNow(kept, { ...homeOf(was), visit: was.homeVisit }, was.clock, was.npcs),
          },
      );
      keepGuests(campaignId, kept);
    },
    visit: async (key: string, what: "came" | "good" | "warmer") => {
      const was = queryClient.getQueryData<typeof bundle>(["life", campaignId]);
      if (!was) return;
      await noteVisit(campaignId, was.clock.day, key, what);
      await invalidate();
    },
    /** As the campaign has it now. */
    again: async () => {
      await invalidate();
      return queryClient.getQueryData<typeof bundle>(["life", campaignId])?.homeRoom ?? null;
    },
    shared: (name: string, activity: Shared) => sharedScene.mutateAsync({ name, activity }),
    sleep: () => sleep.mutateAsync(),
    getReady: (request: ReadyRequest) => getReady.mutateAsync(request),
  };

  const fixedNarration = useMutation({
    mutationFn: async (resolved: string) => {
      // Installation has already moved money, Humanity, phase, and the clock.
      // Reload before prompting so the model never sees the pre-op vitals.
      const fresh = await loadLife(campaignId);
      return liveTurn(fresh, "", { minutes: 0, resolved, fixedResult: true });
    },
    onSuccess: invalidate,
  });

  const pendingCheck = bundle ? currentLifeCheck(bundle) : null;

  /** A fight in Life that is about to start, or that has ended and not been told yet. */
  const fight = bundle ? pendingFight(bundle.events) : null;
  const beside =
    bundle && fight?.stage === "start"
      ? besideNow(fight.fight, fight.standoff, feelingsOf(bundle.npcs, bundle.clock.day))
      : [];

  const atNeighborhoodScene =
    bundle?.phase === "life" &&
    !!neighborhoodMoment(bundle.neighborhood, neighborhoodContext(bundle));
  // A new location or authored beat retires the last passage and its options.
  // Its history stays in the Journal, including when travel has no new prose.
  const endsPassage = (type: string | undefined) =>
    type === "neighborhood_action" ||
    type === "travelled" ||
    type === "job_settled" ||
    type === "mission_started";

  /**
   * Options, when the player last asked for them. Empty on an ordinary turn:
   * Life does not hand out a menu, so the next turn clears these by returning
   * none of its own.
   */
  const actions: LifeActionCard[] = (() => {
    if (!bundle) return [];
    let written: LifeActionCard[] = [];
    let requested = false;
    for (let i = bundle.events.length - 1; i >= 0; i -= 1) {
      const event = bundle.events[i];
      if (!event) continue;
      if (endsPassage(event.type)) break;
      if (event.type === "encounter_ended" && readSceneCombatEnd(event.data)) break;
      if (event.type !== "life_options" && event.type !== "life_narration") continue;
      // Whichever came last wins, so acting on anything clears the list: an
      // ordinary turn always answers with none of its own.
      const data = event.data as { actions?: unknown } | null;
      requested = event.type === "life_options";
      written = Array.isArray(data?.actions) ? (data.actions as LifeActionCard[]) : [];
      break;
    }
    // The model wrote what is live; the engine fills the rest with the standing
    // business of the venues. Derived here rather than stored with the event,
    // because where the character is standing can change without the options
    // being asked for again.
    if (!written.length && !requested) return [];
    const lead =
      requested && !atNeighborhoodScene && !fight && !pendingCheck ? workCard(bundle) : null;
    if (lead) written = [lead, ...written.filter((c) => c.label !== lead.label)];
    const position = resolvePosition(bundle.campaign.location_key ?? DEFAULT_START);
    const district = position?.districtKey ? getDistrict(position.districtKey) : undefined;
    if (!district) return written.slice(0, MAX_LIFE_OPTIONS);
    // Whether "Think it through" is on the table: the one approach that is not
    // offered blind, because a conclusion's prerequisites are other discoveries
    // and offering it without them is a button that can only disappoint.
    const conclusionAvailable =
      bundle.truthsAvailable && position?.placeKey
        ? deductionOffer(
            truthsAt(position.placeKey, bundle.places[position.placeKey]),
            bundle.discoveredTruths,
          ) !== null
        : false;
    return mergeOptions(
      written,
      venueOptions({
        districtKey: district.key,
        placeKey: position?.placeKey,
        places: bundle.places,
        localExpertLevel: localExpertIn(bundle.character, district.key),
        conclusionAvailable,
        roleId: bundle.character.character.role,
      }).flatMap((card) => availableCard(bundle, card)),
      district.locations.map((l) => l.name),
      requested,
    );
  })();

  const sharedJobs = useMemo(() => recentWork(bundle?.mapEvents ?? []), [bundle?.mapEvents]);
  const remembers = useMemo(() => (bundle ? peopleRemember(bundle) : null), [bundle]);
  const open = bundle && remembers ? openMatters(remembers, bundle.clock.day) : [];

  const latestNarration = (() => {
    if (!bundle) return null;
    for (let i = bundle.events.length - 1; i >= 0; i -= 1) {
      const event = bundle.events[i];
      if (endsPassage(event?.type)) break;
      const aftermath = event?.type === "encounter_ended" ? readSceneCombatEnd(event.data) : null;
      if (event && (event.type === "life_narration" || aftermath)) {
        const data = event.data as { title?: unknown } | null;
        return {
          title:
            event.type === "encounter_ended"
              ? "After the fight"
              : typeof data?.title === "string"
                ? data.title
                : "Night City",
          text: event.summary ?? "",
          before: aftermath ? null : sceneBeforeTrip(bundle.events, event.seq),
          walkOns: readWalkOnsEventData(event.data),
          event,
        };
      }
    }
    return null;
  })();

  return {
    bundle,
    isPending: query.isPending,
    refreshing: query.isFetching,
    error: query.error as Error | null,
    phase: bundle?.phase ?? "life",
    clock: bundle?.clock ?? { day: 1, minute: 1080 },
    situation: bundle?.current ?? null,
    situations: bundle?.situations.filter((s) => s.status === "live") ?? [],
    /** The people this character actually knows, as the player may see them. */
    people: bundle
      ? lifePeople(bundle.npcs, bundle.clock.day).map((person) => {
          const npc = bundle.npcs.find((n) => (n.npc_id ?? n.name) === person.key);
          const job = sharedJobs.get(person.key);
          const between = betweenYou(open, npc, bundle.clock.day);
          if (
            job?.name === person.name &&
            job.memory !== person.standing &&
            !between.includes(job.memory)
          )
            between.push(job.memory);
          const met = npc && acquaintanceOf(npc);
          return {
            ...person,
            ...(met?.look && met.was.who === person.key && { look: met.look }),
            face: npc && (faceOfContact(campaignId, npc) ?? (isStranger(npc) ? null : undefined)),
            between,
            page: friendPage(bundle, person.key),
            feud: bundle.feud?.key === person.key ? feudPage(bundle.feud, bundle.clock.day) : null,
          };
        })
      : [],
    /** Whoever is about done with the player, and has told them so. */
    warned: bundle
      ? [...[feudWarning(bundle.feud, bundle.clock.day) ?? []].flat(), ...warnedBy(bundle)]
      : [],
    /** Whoever wanted them dead is on the floor, and what becomes of them is the player's to say. */
    fate: bundle ? fateDue(bundle) : null,
    chooseFate: (kill: boolean) => fate.mutate(kill),
    /** Every promise, plan and debt so far, and the ones nothing has come of yet. */
    matters: { every: remembers ? everyMatter(remembers) : [], open },
    clocks: bundle?.pressure.filter((p) => !p.clock.hidden).map((p) => p.clock) ?? [],
    /** Organisations with an opinion, for the Standing panel. */
    standings: bundle?.standings ?? [],
    hook: bundle?.hook ?? null,
    /** The job they are on, when it is played here. */
    job: bundle ? jobCard({ ...bundle, vehicle: vehicleRule, fighting: !!fight }) : null,
    story: bundle ? storyCard({ ...bundle, vehicle: vehicleRule }) : null,
    decideJob: decide.mutate,
    closeJob: () => closeJob.mutate(),
    bringAlong: (id: string) => along.mutate(id),
    narration: latestNarration,
    netNotice:
      bundle &&
      turn.data &&
      !turn.data.approach &&
      turn.data.place === bundle.campaign.location_key &&
      turn.data.day === bundle.clock.day &&
      turn.data.phase === bundle.phase
        ? turn.data.notice
        : undefined,
    agentCall: bundle ? currentAgentCall(bundle.events) : null,
    endingCall: hangUp.isPending,
    hangUp: (contactKey: string) => hangUp.mutateAsync(contactKey),
    atNeighborhoodScene,
    actions,
    pendingCheck,
    /** Ask somebody who trusts them for the thing they do, and what came of asking last. */
    callFriend: (key: string) => friend.mutate(key),
    friendSaid: friend.isPending
      ? null
      : friend.error
        ? { key: friend.variables!, ok: false, text: (friend.error as Error).message }
        : friend.data
          ? {
              key: friend.variables!,
              ok: friend.data.ok,
              text: friend.data.ok ? friend.data.summary : friend.data.reason,
            }
          : null,
    fight,
    beside,
    startFight: () => startFight.mutate(),
    settleFight: () => settleFight.mutate(),
    /** The dice are thrown. Kept until they are saved, so nobody has to throw them again. */
    rollStandoff: (roll: Parameters<typeof commitStandoffRoll>[1]) => standoff.mutate({ roll }),
    endStandoff: (end: EndedStandoff) => standoff.mutate({ end }),
    standoffUnsaved: standoff.isError && !!standoff.variables && "roll" in standoff.variables,
    retryStandoff: () => standoff.variables && standoff.mutate(standoff.variables),
    readIdea: (id: string, words: string) => {
      standoff.reset();
      return idea.mutateAsync({ id, words }).catch(() => null);
    },
    fightError: settleFight.isError || fate.isError,
    /** Something has to be answered before anything else can be done. */
    held: !!pendingCheck || !!fight,
    takeNeighborhoodAction: (id: string) =>
      neighborhood.mutate({ id, requestId: crypto.randomUUID() }),
    busy:
      neighborhood.isPending ||
      turn.isPending ||
      startFight.isPending ||
      settleFight.isPending ||
      fate.isPending ||
      standoff.isPending ||
      hangUp.isPending ||
      check.isPending ||
      recoverJob.isPending ||
      accept.isPending ||
      decide.isPending ||
      closeJob.isPending ||
      along.isPending ||
      decline.isPending ||
      push.isPending ||
      leaving ||
      sharedScene.isPending ||
      sleep.isPending ||
      getReady.isPending ||
      friend.isPending ||
      fixedNarration.isPending,
    awaitingReply: turn.isPending && !!turn.variables.input && !turn.variables.options,
    actionError:
      ((neighborhood.error ??
        turn.error ??
        startFight.error ??
        settleFight.error ??
        standoff.error ??
        idea.error ??
        hangUp.error ??
        recoverJob.error ??
        accept.error ??
        decide.error ??
        closeJob.error ??
        along.error ??
        decline.error ??
        push.error ??
        travel.error ??
        sleep.error ??
        fixedNarration.error) as Error | null) ?? null,
    /**
     * Act on what the player typed. How long it took is the model's report of
     * the action, clamped by the engine: there is no menu entry carrying a
     * duration any more, because there is no menu.
     */
    /**
     * Do something. `costs` is passed when the player picked a card rather than
     * typing, and it is what that card printed: the turn then spends exactly
     * the minutes and eurobucks the player was shown, instead of whatever the
     * model decides afterwards.
     */
    act: async (
      input: string,
      costs?: { minutes?: number; spend?: TurnOptions["spend"]; local?: TurnOptions["local"] },
      replyTo?: string,
    ) => {
      if (departing.current) return false;
      try {
        const requestId =
          turn.isError && turn.variables?.input === input && turn.variables.replyTo === replyTo
            ? (turn.variables.requestId ?? crypto.randomUUID())
            : crypto.randomUUID();
        const result = await turn.mutateAsync({
          input,
          requestId,
          source: costs ? "suggestion" : "typed",
          ...(replyTo && { replyTo }),
          ...(costs?.minutes !== undefined ? { minutes: costs.minutes } : {}),
          ...(costs?.local ? { local: costs.local } : {}),
          ...(costs?.spend ? { spend: costs.spend } : {}),
        });
        if (result?.approach) return "reader" as const;
        const refreshed = queryClient.getQueryData<typeof bundle>(["life", campaignId]);
        if (
          refreshed &&
          newestBrowse(refreshed.events)?.eventId !== newestBrowse(bundle?.events ?? [])?.eventId
        )
          return "counter" as const;
        return true;
      } catch {
        return false;
      }
    },
    openMoment: () => turn.mutate({ input: "", minutes: 0 }),
    /** Ask what the angles are. Thinking about it costs no time. */
    askOptions: () => turn.mutate({ input: "", minutes: 0, options: true }),
    commitCheck: (pending: PendingCheck, roll: CheckRoll) => check.mutate({ pending, roll }),
    checkBusy: check.isPending,
    correctJobCheck: (id: string) => recoverJob.mutateAsync({ id, action: "correct" }),
    retryJobReply: (id: string) => recoverJob.mutate({ id, action: "reply" }),
    checkSettlement: check.data,
    checkAttempt: check.variables,
    recoverCheck: () => {
      if (!check.variables || check.isPending) return;
      check.mutate({ ...check.variables, verifyOnly: check.data?.state !== "unsaved" });
    },
    acceptHook: () => accept.mutate(),
    declineHook: (reason: string) => decline.mutate(reason),
    pushHook: (ask: HookAsk) => push.mutate(ask),
    /** Everything one step out, priced, for the Within Reach sheet. */
    reach: goalState ? reachList(goalState) : null,
    /** The pinned goals' progress, in pin order. */
    pinned: goalState ? pinnedProgress(pinnedGoals, goalState) : [],
    isPinned: (goal: Goal) => pinnedGoals.some((g) => goalKey(g) === goalKey(goal)),
    pin: (goal: Goal) => pins.mutate(withPinned(pinnedGoals, goal)),
    unpin: (key: string) => pins.mutate(withoutPinned(pinnedGoals, key)),
    pinsBusy: pins.isPending,
    pickDoor: (id: FactionId) => door.mutate(id),
    doorBusy: door.isPending,
    /** Move house, or change what you eat. Priced by the engine, one transaction. */
    moveTo: (target: Home) => move.mutateAsync(target),
    moveBusy: move.isPending,
    moveError: (move.error as Error | null) ?? null,
    pinsError: (pins.error as Error | null) ?? null,
    /** Cross the city. The engine prices the trip; the clock pays for it. */
    // The mutation exposes travel errors on the scene.
    travelTo: (to: string) => void depart(to).catch(() => {}),
    depart,
    /** The same, for whoever has something to do when they get there. */
    arriveAt: (to: string) =>
      depart(to).then(
        () => true,
        () => false,
      ),
    home,
    /** Whatever is out of the Family Motorpool, so the map quotes the real minutes. */
    vehicleRule,
    // Nobody leaves between the end of a fight and what it cost them, which would go unpaid,
    // and walking out of one that is about to start is backing down, which is on its card.
    travelBusy: leaving || !!fight,
    narrateFixedResult: async (resolved: string) => {
      try {
        await fixedNarration.mutateAsync(resolved);
        return true;
      } catch {
        return false;
      }
    },
  };
}
