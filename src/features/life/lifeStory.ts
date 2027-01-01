/** The story a campaign is on, when the job they took is one of the big ones.
 *
 * What is true in it is `engine/stories`, and where it stands is folded out of the job's own
 * `story_moved` rows. This is the two views of that: what the Game Master is told, which is
 * only what is possible from where the player is standing, and what the player's own card
 * says, which is only what they have found out. Pure. */
import {
  allOf,
  weekdayFor,
  type CardId,
  DEFAULT_START,
  eventsHere,
  fightOf,
  firstOf,
  getPlace,
  goodAt,
  LEDGER_EVENTS,
  lookInWords,
  partnerDoes,
  partnerIn,
  partnerKind,
  peopleHere,
  planOf,
  sideOf,
  spentOn,
  spotsHere,
  stepsHere,
  storyNow,
  storyOf,
  travelMinutes,
  whereIs,
  wouldCome,
  worthGoing,
  type Story,
  type StoryEvent,
  type StoryMove,
  type StoryNow,
  type StoryPerson,
  type TravelModeRule,
} from "@/engine";
import { usableForJob } from "@/engine/inventorySlot";
import { availableMethods, secondTries, type Means } from "@/engine/stories/storyWays";
import type { Ready } from "@/engine/homeRoom/ready";
import { readStoryMoved } from "@/engine/ledger";
import { castMemberFrom } from "@/features/campaign/castSeeding";
import { hasTurned, upAndAbout } from "@/features/campaign/friendState";
import { goodAtOf } from "@/features/campaign/fromBefore";
import { acquaintanceOf, keyOf } from "@/features/campaign/people";
import type { Campaign, CampaignEvent, CampaignNpc } from "@/lib/backend";
import { PACKET_BUDGET } from "@/features/narration/packetBudget";
import { feeInWords, runOf, visitedDuring, type HeldRun, type JobRun } from "./lifeJob";

export type LifeStory = JobRun & { story: Story; moves: StoryMove[] };

/** The story, from the campaign and its `mission_started` and `story_moved` rows. */
export function openStoryFrom(
  full: HeldRun,
  rows: readonly Pick<CampaignEvent, "type" | "data">[],
): LifeStory | null {
  const story = storyOf(full.campaign.current_mission_id);
  const run = story && runOf(full, rows);
  if (!run) return null;
  const { since, ...rest } = run;
  const moves = since.flatMap((e) => {
    const move = e.type === LEDGER_EVENTS.storyMoved ? readStoryMoved(e.data) : null;
    return move?.missionId === story.id ? [move] : [];
  });
  // A visit is already durable. Project it onto the freshly decoded move,
  // without a second write which could be lost when the arrival is interrupted.
  const first = moves[0];
  if (
    first?.meetAt &&
    !first.crew &&
    (full.campaign.location_key === first.meetAt || visitedDuring(since, first.meetAt))
  ) {
    const person = story.people.find((p) => p.id === story.brings);
    if (person) first.crew = { id: person.id, name: person.name };
  }
  return { ...rest, story, moves };
}

/** Read only a call actually committed with the opening. Later calls on
 * older saves keep their original timing, narration and notebook entry. */
export function firstCall(run: LifeStory | null) {
  const move = run?.moves[0];
  if (!run || !move?.seen?.length) return null;
  const event = run.story.events.find((e) => e.call && move.seen?.includes(e.id));
  if (!event?.call) return null;
  const person = run.story.people.find((p) => p.id === event.call!.who);
  if (!person) return null;
  return {
    event: event.id,
    id: person.id,
    name: person.name,
    asks: event.call.asks,
    ...(event.call.memory && { memory: event.call.memory }),
    look: person.look,
  };
}

function notesOf(run: LifeStory, now: StoryNow) {
  const call = firstCall(run);
  return now.notes.map((n) =>
    call && n.id === call.event
      ? [call.memory, `${call.name} called. “${call.asks}”`].filter(Boolean).join(" ")
      : n.note,
  );
}

export type AtStory = {
  story: LifeStory | null;
  campaign: Pick<Campaign, "location_key" | "day">;
};

const placeOf = (campaign: AtStory["campaign"]) => campaign.location_key ?? DEFAULT_START;

/** Where it stands, and where they are. Null with none, or once only the wrap-up is left. */
export function onTheStory({ story, campaign }: AtStory) {
  if (!story) return null;
  const now = storyNow(story.story, story.moves, campaign.day);
  if (now.over) return null;
  const at = { placeKey: placeOf(campaign) };
  return { now, at, here: spotsHere(story.story, now, at).length > 0 };
}

type Knows = {
  npcs?: readonly CampaignNpc[];
  cards?: readonly CardId[];
  character?: { character: { role: string } };
  inventory?: readonly {
    item_id: string;
    quantity: number;
    equipped: boolean;
    condition?: string;
  }[];
  cyberware?: readonly { item_id: string }[];
  home?: { ready?: Ready | null };
};

/** The live loadout, never the archived build. Non-wearable tools are
 * carried like the kit on a normal Skill Check. Chrome must be installed. */
export function storyMeans(input: AtStory & Knows): Means {
  const partner = partnerNow(input);
  return {
    ...(input.character && { role: input.character.character.role }),
    carried: input.inventory?.filter(usableForJob).map((i) => i.item_id) ?? [],
    installed: input.cyberware?.map((i) => i.item_id) ?? [],
    ...(partner && { companion: partner.name }),
    ...(partner?.as === "wirehead" && { wirehead: partner.name }),
    ready: input.home?.ready ?? null,
  };
}
const roleOf = (npc: CampaignNpc) => castMemberFrom(npc)?.role ?? "met";
/** Whoever the player could ask along. Not the one who passed the work on, who has never
 * heard of it, and nobody who is in it already. */
export function couldCome({ story: run, npcs = [], campaign, cards }: AtStory & Knows) {
  // On somebody's own night it is the two of them, and nobody else.
  if (!run || run.story.brings || partnerIn(run.moves)) return [];
  const not = new Set([
    run.broker.key,
    ...run.story.people.map((p) => p.id),
    ...spentOn(run.moves),
  ]);
  return wouldCome(
    upAndAbout(npcs, campaign.day)
      .filter((n) => !hasTurned(n) && !not.has(keyOf(n)))
      .map((n) => ({
        id: keyOf(n),
        name: n.name,
        role: roleOf(n),
        feels: n.disposition,
        good: goodAtOf(n),
      })),
    run.payout,
    cards?.includes("with_the_band"),
  );
}
/** Whoever is with them now, and what they are any good at. */
export function partnerNow({
  story: run,
  npcs = [],
  campaign,
}: Pick<AtStory, "story"> & Knows & { campaign?: Pick<Campaign, "day"> }) {
  const partner = run && partnerIn(run.moves);
  const row = partner && npcs.find((n) => keyOf(n) === partner.id && n.status !== "dead");
  if (!partner || !row) return null;
  if (run.story.brings === partner.id) {
    const person = run.story.people.find((p) => p.id === partner.id);
    const state = storyNow(run.story, run.moves, campaign?.day ?? run.moves.at(-1)?.day ?? 0);
    if (!person || whereIs(person, state) !== "with") return null;
  }
  return {
    ...partner,
    row,
    as: goodAt({ id: partner.id, role: roleOf(row), good: goodAtOf(row) }),
  };
}
/** The same for whoever plays them. */
function playedPartner(partner: NonNullable<ReturnType<typeof partnerNow>>) {
  const { row, id, name, as } = partner;
  const member = castMemberFrom(row);
  const met = acquaintanceOf(row);
  const look = met?.look ?? {};
  return {
    id,
    name,
    is: `${member ? `the player’s ${member.role.replace("_", " ")}, ${member.standing}` : met?.is || "somebody the player knows"}. The player’s partner on this job. ${partnerDoes(as)}`,
    voice: "the way they have always talked to the player",
    wants: "to see this through and get them both home",
    shows: "They came because the player asked them to, and they have opinions about it.",
    where: "with" as const,
    looks: met?.look ? lookInWords(met.look) : "as in contacts",
    how: "Beside the player, wherever that is. They watch the door, talk to people, say what they make of it, and do nothing big without being told to",
    kind: partnerKind(as),
    look,
  };
}

/** Whoever brought the player along on a night of their own is somebody in it as well as who
 * they always are, so they are told as one person who is both. */
const ownNight = (
  partner: ReturnType<typeof playedPartner>,
  own: ReturnType<typeof played> | null | undefined,
) =>
  own
    ? { ...partner, is: `${partner.is} ${own.is}.`, wants: own.wants, shows: own.shows }
    : partner;

/** Whether going there is going to something in the story, which gets a scene of its own. */
export function leadsTo(at: AtStory, placeKey: string): boolean {
  const on = onTheStory(at);
  return (
    !!on &&
    on.at.placeKey !== placeKey &&
    at.story!.story.spots.some(
      (s) => s.placeKey === placeKey && worthGoing(at.story!.story, on.now, s),
    )
  );
}

/** Whether a passage brings somebody in, by the name people call them. A family name says
 * nothing of which of the family it is. */
export function callsBy(text: string, name: string, everybody: readonly string[] = []): boolean {
  const escaped = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const [, unnamed] = /^The (.+)/.exec(name) ?? [];
  // Somebody with no name is known by all of what they are called, and anybody else by any of
  // it that is theirs alone.
  if (unnamed) return new RegExp(`(?<!\\p{L})${escaped(unnamed)}(?!\\p{L})`, "iu").test(text);
  const others = new Set(everybody.filter((n) => n !== name).flatMap((n) => n.split(" ")));
  const theirs = name.split(" ").filter((w) => !TITLES.has(w) && !others.has(w));
  if (!theirs.length) return text.includes(name);
  return new RegExp(`(?<!\\p{L})(${theirs.map(escaped).join("|")})(?!\\p{L})`, "u").test(text);
}
const TITLES = new Set([
  "Mr.",
  "Mrs.",
  "Dr.",
  "Ms.",
  "Lieutenant",
  "Corporal",
  "Major",
  "Mother",
  "Big",
]);

const daysLeft = (days: number) =>
  days <= 0 ? "that is tonight" : days === 1 ? "that is tomorrow" : `${days} days from now`;

/** Somebody in it, as whoever plays them needs them. */
function played(
  story: Story,
  now: StoryNow,
  person: StoryPerson,
  where: "here" | "with" | "phone",
) {
  const spot = firstOf(person.where, now);
  return {
    id: person.id,
    name: person.name,
    is: person.is,
    voice: person.voice,
    wants: person.wants,
    shows: firstOf(person.front, now)!.is,
    where,
    looks: lookInWords(person.look),
    ...(where !== "phone" && spot?.as && { how: spot.as }),
    kind: person.kind,
    look: person.look,
    ...(person.resist && { resist: person.resist }),
  };
}

/**
 * What the Game Master is told about it from where the player is standing.
 *
 * `quiet` is a scene the engine has already settled, where nothing new walks in. `warned` is
 * who has made a threat here that has not been answered.
 */
export function storyForGm(
  input: AtStory & Knows & { quiet: boolean; warned: readonly { who: string }[]; cash: number },
) {
  const on = onTheStory(input);
  if (!on || !input.story) return undefined;
  const { story, moves, broker, payout, mission } = input.story;
  const { at } = on;
  const event = input.quiet ? null : eventsHere(story, on.now, at).next;
  // What walks in brings its own people, and whatever it makes so.
  const seen: StoryMove = { missionId: story.id, day: input.campaign.day, seen: [event?.id ?? ""] };
  const now = event ? storyNow(story, [...moves, seen], input.campaign.day) : on.now;
  const stops = !!event && !!(event.threat || event.fight);
  const { going } = eventsHere(story, now, at);
  // Whoever drew a line with nothing else to say when it ends is there until they leave.
  const named = (id: string) => story.people.find((p) => p.id === id)!.name;
  const lingering = story.events.filter(
    (e) =>
      e !== event &&
      e.threat &&
      !e.until &&
      now.flags.has(e.id) &&
      input.warned.some((w) => w.who === named(e.threat!.who)),
  );
  const about = [...(event ? [event] : []), ...going.filter((e) => e !== event), ...lingering];
  const brought = about.flatMap((e: StoryEvent) => {
    const fight = fightOf(story, e);
    return fight ? sideOf(fight.who, now) : [];
  });
  const { here, phone } = peopleHere(story, now, at);
  const caller = story.people.find(
    (p) => p.id === now.waiting?.id && !now.flags.has(p.id + ".out"),
  );
  if (caller && !phone.includes(caller)) phone.push(caller);
  const present = story.people.filter(
    (p) => (here.includes(p) || brought.includes(p.id)) && !now.flags.has(`${p.id}.out`),
  );
  const partner = partnerNow(input);
  const own = partner && present.find((p) => p.id === partner.id);
  const reach = [
    ...(partner ? [ownNight(playedPartner(partner), own && played(story, now, own, "with"))] : []),
    ...present
      .filter((p) => p !== own)
      .map((p) => played(story, now, p, whereIs(p, now) === "with" ? "with" : "here")),
    ...phone.filter((p) => !present.includes(p)).map((p) => played(story, now, p, "phone")),
  ];
  // With somebody in the way, what else could be done here waits for what comes of them.
  const steps = stops ? [] : stepsHere(story, now, at);
  const simply = steps.filter((s) => !s.roll && (s.costs ?? 0) <= input.cash);
  const means = storyMeans(input);
  const again = stops ? [] : secondTries(story, moves, now, at, means);
  const rolls = [...steps.filter((s) => s.roll), ...again.map((a) => a.step)];
  const spots = spotsHere(story, now, at);
  const spotIds = new Set(spots.map((s) => s.id));
  const ids = new Set(present.map((p) => p.id));
  const fights = story.fights
    .filter((f) => !f.at || spotIds.has(f.at))
    .map((f) => ({ fight: f, who: sideOf(f.who, now) }))
    .filter(({ who }) => who.some((id) => ids.has(id)))
    .map(({ fight, who }) => {
      const spot = story.spots.find((s) => s.id === fight.at);
      const beside = [
        ...(partner ? [partner.id] : []),
        ...sideOf(fight.beside, now).filter(
          (id) => !who.includes(id) && id !== partner?.id && id !== now.waiting?.id,
        ),
      ].slice(0, 3);
      // Somebody who is there to be looked after is not also there to be told what to do.
      const guard = planOf(story, fight.id, now)?.goal?.guard;
      const mate = beside.find((id) => id !== guard);
      return {
        id: fight.id,
        who,
        beside,
        ...(mate && { mate }),
        wants: fight.wants,
        crowd: fight.crowd,
        ...(spot?.room && { room: spot.room }),
        ...(spot?.ground && { ground: spot.ground }),
        ...(spot && { where: spot.name }),
      };
    });
  // Not on the page as somebody here, and still somebody the board has to draw.
  const extras = story.people.filter(
    (p) =>
      !reach.some((r) => r.id === p.id) &&
      fights.some((f) => f.who.includes(p.id) || f.beside.includes(p.id)),
  );
  const hints = leadsFor(story, now);
  const learned = [...(input.story.terms ?? []), ...hints.slice(0, 3)];
  const told = {
    title: mission.title,
    goal: firstOf(story.goal, now)!.is,
    ...(caller &&
      now.waiting && {
        waiting: `${caller.name} is waiting at ${getPlace(now.waiting.placeKey)?.name ?? story.offer.spot}. They are on the phone until the player gets there.`,
      }),
    broker: broker.name,
    brokerId: broker.key,
    pays: feeInWords(payout),
    by: `the end of day ${now.due}: ${daysLeft(now.due - input.campaign.day)}`,
    knows: [
      ...learned,
      ...notesOf(input.story, now).slice(learned.length - PACKET_BUDGET.storyNotes),
    ],
    here: spots.map((s) => ({
      name: s.name,
      is: allOf(s.now, now).map((n) => n.is),
      ...(s.room && { room: s.room.name }),
    })),
    people: reach,
    ...(partner && { partner: partner.id }),
    extras: extras.map(({ id, name, kind, look }) => ({ id, name, kind, look })),
    simply: simply.map(({ id, what, says, costs, final, ends, with: who }) => ({
      ...(who && { who }),
      id,
      what,
      gives: says,
      ...(costs && { costs }),
      ...((final || ends) && { final: true as const }),
    })),
    rolls: rolls.map((step) => {
      const { id, what, roll, with: who, final, ends } = step;
      const retry = again.find((a) => a.step === step);
      const ways = retry?.methods ?? availableMethods(step, means, now);
      return {
        ...((final || ends) && { final: true as const }),
        ...(who && { who }),
        id,
        what,
        ...(step.aim && { aim: step.aim }),
        ...(step.miss?.risk && { risk: step.miss.risk }),
        ...(retry && { retry: true as const }),
        ...(ways.length && { ways }),
        ...("dv" in roll! ? { dv: roll.dv } : { against: who! }),
      };
    }),
    ...(now.shut.size && { blocked: [...now.shut] }),
    notAgainToday: story.steps
      .filter((s) => now.shut.has(s.id) && !now.flags.has(s.id))
      .map((s) => s.what),
    ...(event && {
      happens: {
        id: event.id,
        is: event.is,
        ...(event.threat && {
          threat: { who: named(event.threat.who), over: event.threat.over },
        }),
        ...(event.fight && fights.some((f) => f.id === event.fight) && { fight: event.fight }),
      },
    }),
    goingOn: about.filter((e) => e !== event).map((e) => e.is),
    fights,
    places: story.spots
      .filter((s) => worthGoing(story, now, s))
      .map((s) => ({
        at: s.placeKey,
        names: [getPlace(s.placeKey)?.name ?? s.name, s.name, ...(s.room ? [s.room.name] : [])],
      })),
  };
  return {
    told,
    rooms: spots.flatMap((s) => (s.room ? [{ ...s.room, at: s.placeKey }] : [])),
    wary: going.flatMap((e) =>
      e !== event && e.threat ? [{ who: named(e.threat.who), over: e.threat.over }] : [],
    ),
  };
}

const leadsFor = (story: Story, now: StoryNow) =>
  story.steps
    .filter((s) => s.hint && now.hinted.has(s.id) && !now.flags.has(s.id))
    .map((s) => s.hint!);

/** The same story, as its card tells the player: nothing they have not found out. */
export function storyCard(
  input: AtStory & Knows & { vehicle?: TravelModeRule | null | undefined },
) {
  const { story: run, campaign, vehicle, npcs, cards } = input;
  if (!run) return null;
  const { story, moves, broker, payout, mission } = run;
  const now = storyNow(story, moves, campaign.day);
  const from = placeOf(campaign);
  const days = now.due - campaign.day;
  const places = new Map<string, { name: string; why: string[] }>();
  for (const spot of story.spots) {
    if (!worthGoing(story, now, spot)) continue;
    const known = places.get(spot.placeKey);
    const why = (spot.revisit && firstOf(spot.revisit, now)?.why) || spot.why;
    if (known) known.why.push(why);
    else
      places.set(spot.placeKey, {
        name: getPlace(spot.placeKey)?.name ?? spot.name,
        why: [why],
      });
  }
  const goal = firstOf(story.goal, now)!;
  const interrupt = eventsHere(story, now, { placeKey: from }).next;
  const offers =
    interrupt || now.over
      ? []
      : stepsHere(story, now, { placeKey: from }).flatMap((s) =>
          s.offer ? [{ ...s.offer, words: `I ${s.what}.` }] : [],
        );
  const noticed = now.heat >= 3 ? ("a lot" as const) : now.heat ? ("some" as const) : null;
  return {
    title: mission.title,
    ...(now.waiting && { meetingAt: now.waiting.placeKey }),
    objective: now.waiting
      ? `Meet ${broker.name}`
      : (goal.short ?? (goal.when ? goal.is : story.offer.ask)),
    deadline: days <= 0 ? "Due tonight" : `Due ${weekdayFor(now.due)} night`,
    broker: broker.name,
    pays: payout,
    over: now.over && { title: now.over.title, says: now.over.over },
    by:
      days <= 0
        ? "Tonight is the last night"
        : `Due ${weekdayFor(now.due)} night · ${days === 1 ? "tomorrow" : `${days} days left`}`,
    goal: now.waiting ? story.offer.ask : goal.is,
    ...(offers.length && { offers }),
    // Only something they have already tried can offer an alternative.
    ways:
      now.shut.size && !interrupt
        ? secondTries(story, moves, now, { placeKey: from }, storyMeans(input)).flatMap(
            (a) => a.methods,
          )
        : [],
    here: places.get(from)?.why ?? [],
    places: [...places]
      .filter(([key]) => key !== from)
      .map(([placeKey, { name, why }]) => ({
        placeKey,
        name,
        detail: why.join(" "),
        minutes: travelMinutes(from, placeKey, vehicle ?? undefined),
      })),
    /** Whoever is where the player is, met or not. */
    near: peopleHere(story, now, { placeKey: from })
      .here.map((p) => p.id)
      .filter((id) => id !== story.brings),
    /** What they know, newest first. */
    knows: notesOf(run, now).reverse(),
    /** Where somebody has told them to look, until they have. */
    pointers: leadsFor(story, now),
    terms: run.terms ?? [],
    people: story.people
      .filter((p) => now.flags.has(`${p.id}.met`) && p.id !== story.brings)
      .map((p) => ({
        id: p.id,
        name: p.name,
        card: p.card,
        look: p.look,
        state: now.flags.has(`${p.id}.dead`)
          ? ("dead" as const)
          : now.flags.has(`${p.id}.out`)
            ? ("out of it" as const)
            : null,
      })),
    partner: (() => {
      const partner = partnerNow({ story: run, campaign, ...(npcs && { npcs }) });
      return (
        partner && {
          id: partner.id,
          name: partner.name,
          does: partnerDoes(partner.as),
        }
      );
    })(),
    /** Who they know that would come along, and for what. */
    couldAsk: couldCome({
      story: run,
      campaign,
      ...(npcs && { npcs }),
      ...(cards && { cards }),
    }).map((o) => ({
      ...o,
      does: partnerDoes(o.as),
    })),
    noticed,
    warning:
      noticed === "a lot"
        ? "A lot of people know what you are asking about."
        : noticed
          ? "Somebody has noticed you asking."
          : null,
  };
}

/** The same again for whoever suggests what to do next: only what the card already says. */
export function storyInWords(at: AtStory): string[] {
  const card = storyCard(at);
  if (!card || card.over) return [];
  return [
    `${card.goal} ${card.by}.`,
    // A long case file must never crowd the scene or their preparation out of six lines.
    ...(card.here.length
      ? [`Here: ${card.here[0]}`]
      : card.places[0]
        ? [`${card.places[0].name}: ${card.places[0].detail}`]
        : []),
    ...(card.partner ? [`With you: ${card.partner.name}. ${card.partner.does}`] : []),
    ...(card.terms.length ? [card.terms.join(" ")] : []),
    ...card.pointers.slice(0, 1),
    ...card.knows,
    ...card.pointers.slice(1),
    ...card.here.slice(1),
    ...card.places.slice(card.here.length ? 0 : 1).map((p) => `${p.name}: ${p.detail}`),
  ];
}
