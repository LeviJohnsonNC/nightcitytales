/** One answer from the GM. Server only: it reads people's private profiles.
 *
 * The browser sends what the campaign knows. This adds what is written about the
 * place, its people and its prices, asks the model, and turns the reply into prose plus things the
 * engine can act on. Prices come off the menu and an amount only from the
 * player's own words, so nothing the model writes can decide what is spent. */
import { generateObject } from "ai";
import {
  describePosition,
  travelMinutes,
  FACEDOWN_CHECK_ID,
  getPlace,
  getSkill,
  isObservation,
  isPlaceTag,
  madeUpNames,
  madeUpRooms,
  madeUpScene,
  ownGround,
  partAt,
  placeKeyOf,
  placeRooms,
  plannedRooms,
  resolveDestination,
  resolveFactionId,
  resolvePosition,
  roomAt,
  roomNames,
  spotOf,
  tagNamed,
  tagsOf,
} from "@/engine";
import { PACKET_BUDGET, withinBudget } from "@/features/narration/packetBudget";
import { venueProfile } from "@/engine/venueProfile";
import {
  everydayPrices,
  ORDINARY_PERSON,
  resistSkill,
  TIP_MOST,
  turnMinutes,
} from "@/engine/lifeGm";
import { readFighters, type LifeFight } from "@/engine/lifeFight";
import {
  isRoomNamed,
  readRoom,
  ROOM_PRICE_TAGS,
  roomKey,
  roomKindSpec,
  roomLine,
  sameRoom,
  type MadeUpRoom,
} from "@/engine/indoors";
import { groundIn, readGround, THINGS_MOST, thingsIn } from "@/engine/outdoors";
import { lookFromWords, lookInWords, readPersonLook } from "@/engine/personLook";
import { isAName, isMatterKind } from "@/engine/memories";
import type { GmSceneView, TurnProvenance } from "@/engine/ledger";
import type { JobPart, JobThing } from "@/engine/jobMoves";
import { isTheThing, LEARN_DV, PAST_MOST } from "@/engine/openJob";
import { isMeetingChoice } from "@/engine/tales/firstMeeting";
import { droppedIt, saidYes, saidNo } from "../hookOffer";
import { inventedNet } from "../netIntent";
import {
  meetingDecision,
  holdingOffOnTravel,
  pushesTerms,
  retrievalQuestion,
  aboutCargo,
  decisionWords,
  transfersCargo,
  facesProblem,
  unrelatedObject,
} from "../jobIntent";
import { snapDv } from "@/features/narration/narratorRules";
import { MAX_TURN_PROMPT_CHARS, meterTurn } from "@/lib/aiMeter";
import { createOpenAIProvider, textGenerationError, textModelFor } from "@/lib/openai.server";
import type { LifeProposedAction } from "../lifeResponse";
import {
  matchSceneArea,
  plannedSceneAreas,
  sceneAreaWords,
  sceneAreasForRooms,
} from "../sceneArea";
import { ONE_GM, ONE_GM_VERSION } from "./prompt";
import { turnSchema, type GmAnswer, type GmAsk, type GmCheck, type GmTurn } from "./schema";
import {
  asStoryFight,
  dueFight,
  partnerIn,
  storyDone,
  storyFightRoom,
  storyFightWith,
  storyPeople,
  storyPlace,
  storyResist,
  storyShown,
  storyStakes,
  storyStops,
  storyThreat,
} from "./storyAnswer";
import { callsBy } from "../lifeStory";
import { offers, tidy } from "./words";

const TIMEOUT_MS = 30_000;
/** A reply that failed this late gets no second try. */
const PATIENCE_MS = 20_000;

export type Reply = { turn: GmTurn; servedModel: string | null };
export type AskModel = (packet: unknown) => Promise<Reply>;

const byName = (key: string) => getPlace(key)?.name ?? describePosition(key);

/** The made-up rooms: by this place, by others, and the one they are in. */
function madeUpHere(ask: GmAsk) {
  const all = (ask.madeUp ?? []).flatMap(({ at, ...said }) => {
    const known = readRoom(said);
    return known ? [{ ...known, at }] : [];
  });
  const here = all.filter((r) => r.at === ask.location);
  const elsewhere = all.filter((r) => r.at !== ask.location);
  const now = ask.inRoom ? here.find((r) => roomKey(r.name) === roomKey(ask.inRoom!)) : undefined;
  return { here, now, elsewhere };
}

/** Who is here, what it charges and what is written about it. Three places have people
 * and rooms of their own; everywhere else has its staff and the city's usual prices. */
function whoAndWhat(ask: GmAsk) {
  const at = resolvePosition(ask.location);
  const written = venueProfile(ask.location);
  const inside = madeUpHere(ask).now;
  const alive = ({ id }: { id: string }) => !ask.dead?.some((d) => d.id === id);
  const feels = (id: string) => ask.feelings[id] && { feelsAboutThem: ask.feelings[id] };
  // Whoever is keeping what a job is after is at work here, beside everybody else.
  const guards = (ask.job?.guards ?? []).map(({ id, name, is, looks }) => ({
    id,
    name,
    role: `there to keep ${ask.job!.the} where it is. ${is}`,
    looks,
  }));
  const usual = written
    ? written.people.filter(alive).map((p) => ({
        id: p.id,
        name: p.name,
        role: p.role,
        usually: written.areas.find((a) => a.id === p.area)?.name,
        looks: p.appearance,
        voice: p.voice,
        wants: p.motive,
        knows: p.knowledge,
        likes: p.likes,
        dislikes: p.dislikes,
        ...feels(p.id),
      }))
    : ask.staff.map((p) => ({ ...p, ...feels(p.id) }));
  return {
    written,
    people: [
      ...(ask.story ? storyPeople(ask.story).map((p) => ({ ...p, ...feels(p.id) })) : []),
      ...guards,
      ...usual,
    ],
    prices: inside
      ? everydayPrices(roomKindSpec(inside.kind).prices)
      : written
        ? written.menu.map(({ id, name, price, server }) => ({ id, name, price, server }))
        : everydayPrices(at?.placeKey ? tagsOf(at.placeKey) : []),
  };
}

/** What a made-up bar, diner or bed charges, beyond what is for sale where they are. */
const usualPrices = (shown: readonly { id: string }[]) =>
  everydayPrices(ROOM_PRICE_TAGS).filter(({ id }) => !shown.some((p) => p.id === id));

/** The job, without what only the engine reads. Its guards are among the people here. */
/** What they can distinguish with their own eyes. Watching the door
 * reveals the watch, never what holds an item in another room. */
function observing(job: OnJob, player: string) {
  if (!job.here || job.inHand) return [];
  const question = retrievalQuestion(player, job);
  if (!question) return [];
  const target = question === "site" ? "eyes" : question;
  return (job.inTheWay ?? []).filter((o) => o.outOfSight && o.id === target).map((o) => o.id);
}

/** Hide off-camera details even in the narration packet. The engine
 * retains all remaining obstacles to validate unusual attempts. */
function jobShown(source: OnJob, player: string) {
  const { guards: _, resist: __, target: ___, problem: ____, inTheWay, ...job } = source;
  if (!inTheWay) return job;
  const seeing = observing(source, player);
  const acting =
    !!decisionWords(player) &&
    !unrelatedObject(player) &&
    !retrievalQuestion(player, source) &&
    aboutCargo(source, player);
  const revealed = inTheWay
    .filter((o) => !o.outOfSight || seeing.includes(o.id) || acting)
    .map(({ outOfSight: _, ...part }) => part);
  return {
    ...job,
    ...(revealed.length && { inTheWay: revealed }),
    ...(revealed.length < inTheWay.length && { more: true }),
  };
}

/** What the model is shown. */
export function gmPacket(ask: GmAsk) {
  const { written, people, prices } = whoAndWhat(ask);
  const { place, you, where, contacts, tonight, player, arrived, happened, ...rest } = ask;
  const { location: _, staff: __, feelings: ___, madeUp: _____, inRoom: ____, ...others } = rest;
  const { paid, sofar, rolled, around, job, story, coming, ...city } = others;
  // Somebody at their own counter is one of the people here, not a voice on the phone.
  const away = contacts
    .filter(({ id }) => !people.some((p) => p.id === id))
    .map(({ alsoId: _______, ...c }) => c);
  const { here, now, elsewhere } = madeUpHere(ask);
  const key = placeKeyOf(ask.location) ?? ask.location;
  // Casing a building can reveal its existing floor plan. Ordinary turns use
  // only a plan whose rooms agree with the public venue description.
  const plan = written ? null : (placeRooms(key) ?? (job?.here ? plannedRooms(key) : null));
  const knownAreas = plan ? sceneAreasForRooms(key, plan) : [];
  const rooms =
    written?.areas.map(({ id, name, description, details }) => ({
      id,
      name,
      description,
      details,
    })) ??
    plan?.map((room) => {
      const area = knownAreas.find(({ name }) => name === room.name);
      return area ? { ...room, id: area.id } : room;
    });
  return {
    you: {
      ...you,
      untrained: "Any other printed Cyberpunk RED Skill can still be tried, by its id.",
    },
    place: {
      ...place,
      ...(rooms && !now && { rooms: withinBudget(rooms, PACKET_BUDGET.rooms) }),
      ...(here.length && { madeUp: withinBudget(here, PACKET_BUDGET.madeUp).map(roomLine) }),
    },
    ...(now && {
      inside: {
        name: now.name,
        rooms: withinBudget(madeUpRooms(ask.location, now), PACKET_BUDGET.rooms),
      },
    }),
    around: {
      ...around,
      ...(elsewhere.length && {
        madeUp: withinBudget(elsewhere, PACKET_BUDGET.madeUp).map(
          (r) => `${r.name}, by ${byName(r.at)}`,
        ),
      }),
    },
    where:
      where || now?.name || written?.areas.find((a) => a.id === written.start)?.name || place.name,
    people,
    prices,
    usualPrices: usualPrices(prices),
    contacts: away,
    ...(job && { job: jobShown(job, arrived || ask.rolled ? "" : player) }),
    ...(story && { story: storyShown(story) }),
    ...city,
    ...(coming && {
      coming: {
        is: coming.is,
        who: coming.against.map(({ name, look }) => {
          const seen = readPersonLook(look);
          return seen ? `${name}: ${lookInWords(seen)}` : name;
        }),
      },
    }),
    tonight,
    player,
    ...(arrived && { arrived }),
    ...(happened && { happened }),
    ...(paid && { paid }),
    ...(sofar && { sofar }),
    ...(rolled && { rolled }),
  };
}

const words = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
/** "Mirrored sunglasses", said of the Sunglasses in their pocket. */
function asCarried(carrying: readonly string[], item: string): string {
  const said = words(item);
  const held = carrying
    .map((name) => name.replace(/ \(\d+\)$/, ""))
    .filter((name) => {
      const known = words(name);
      return known.length > 0 && known.every((w) => said.includes(w));
    });
  // Two things it could be is not one thing it is.
  return held.length === 1 ? held[0]! : item;
}

const short = (text: string, max = 200) => text.trim().slice(0, max);

const clamp = (n: number, from: number, to: number) => Math.max(from, Math.min(to, n));

/** The room nobody had written down that a scene ends in, or null when it ends somewhere
 * that is on the map. One they have been in before comes back the way it was. */
function roomFrom(ask: GmAsk, turn: GmTurn): MadeUpRoom | null {
  if (turn.fight && turn.fight.ground.at !== "here") return null;
  const { here, now } = madeUpHere(ask);
  const asKnown = ({ at: _, ...known }: (typeof here)[number]): MadeUpRoom => known;
  const made = readRoom(turn.room);
  if (made) {
    const taken = [
      ask.place.name,
      ...Object.values(roomNames(ask.location)),
      ...(venueProfile(ask.location)?.areas ?? []).map((a) => a.name),
    ];
    // The place itself, or somewhere the city has already: the map has that one.
    if (
      taken.some(
        (name) =>
          roomKey(name) === roomKey(made.name) ||
          roomKey(name) === sceneAreaWords(made.name, ask.place.name),
      )
    )
      return null;
    if (resolveDestination(made.name)) return null;
    const known =
      here.find((r) => roomKey(r.name) === roomKey(made.name)) ??
      here.find(
        (r) =>
          r.kind === made.kind &&
          (isRoomNamed(r.name, made.name) || isRoomNamed(made.name, r.name)),
      );
    return known ? sameRoom(made, asKnown(known)) : made;
  }
  // Left out, with a scene that is plainly in one, is a slip.
  const named = here.find((r) => isRoomNamed(r.name, turn.where));
  if (named) return asKnown(named);
  if (!now || groundIn(turn.where) !== "here" || roomAt(ask.location, turn.where)) return null;
  const { zones } = madeUpScene(ask.location, now).layout.arena.environment!;
  return partAt(zones, madeUpNames(now), turn.where) ? asKnown(now) : null;
}

/** Where they set off for, as a trip the engine can price. Null when they stay put. */
function tripFrom(ask: GmAsk, go: GmTurn["go"]): LifeProposedAction | null {
  if (!go) return null;
  const said = short(go.to, 80);
  // Somebody's flat is not on the map. The place it is by is.
  const { here, elsewhere } = madeUpHere(ask);
  // "The den" could be anybody's, unless they said which.
  const meant = (r: { name: string; at: string }) =>
    isRoomNamed(r.name, said) && (roomKey(r.name).includes(" ") || isRoomNamed(byName(r.at), said));
  if (!resolveDestination(said) && here.some(meant)) return null;
  const known = !!resolveDestination(said);
  const flat = known ? undefined : elsewhere.find(meant);
  // Somewhere the job goes, by whatever the job calls it.
  const theirs = known || flat ? undefined : storyPlace(ask.story, said);
  if (theirs && theirs === ask.location) return null;
  const place = flat?.at ?? theirs ?? said;
  // "Their home", "home, to bed": the engine knows which door that is.
  const to = !resolveDestination(place) && /\bhome\b/i.test(place) ? "home" : place;
  const kind = go.kind.trim().toLowerCase();
  const tag = isPlaceTag(kind) ? kind : tagNamed(kind);
  // A place the map knows wins over the kind of place it is.
  const onTheMap = to === "home" || (!!to && !!resolveDestination(to));
  const seek = onTheMap ? undefined : tag;
  if (!to && !seek && !go.heading.trim()) return null;
  return {
    kind: "travel",
    ...(to && { destination: to }),
    ...(seek && { seek }),
    ...(go.heading.trim() && { direction: short(go.heading, 20) }),
    ...(go.blocks > 0 && { blocks: Math.min(200, go.blocks) }),
    ...(go.how && { mode: go.how }),
    minutes: 0,
  };
}

function choreFrom({ what, with: thing, much }: GmTurn["does"][number]): LifeProposedAction | null {
  if (what === "reader") return null;
  const item = short(thing, 80);
  if (what === "sleep") return { kind: "rest", hours: clamp(much || 8, 1, 24) };
  if (what === "shop") return { kind: "browse", ...(item && { seller: item }) };
  if (what === "reload") return { kind: "reload", ...(item && { weapon: item }) };
  if (what === "patch_up") return { kind: "patch_up", ...(item && { by: item }) };
  if (what === "use") return item ? { kind: "use_item", item, quantity: clamp(much, 1, 99) } : null;
  return { kind: what };
}

/** An id nobody here answers to, as something to call them: "motel-desk-clerk". */
const spoken = (who: string) =>
  /^[a-z\d]+(?:[-_][a-z\d]+)+$/.test(who) ? `the ${who.replace(/[-_]/g, " ")}` : who;

type Named = { find: (who: string) => { id: string } | undefined; nameOf: (who: string) => string };
const slug = (who: string) => words(who).join("_").slice(0, 60);

/** The one that somebody has been on their way to start, on the turn that they get here. Who is
 * in it was settled days ago, and nobody here gets to say otherwise. */
function feudFight({ coming, happened, player }: GmAsk): LifeFight | null {
  if (!coming || happened || !player.trim()) return null;
  const side = (people: typeof coming.against) =>
    people.map(({ look, ...p }) => ({ ...p, look: readPersonLook(look) ?? {} }));
  const beside = side(coming.beside);
  const ground = readGround({ at: "here" });
  return {
    against: readFighters(side(coming.against)),
    others: [],
    crowd: "few",
    wants: coming.wants,
    feud: coming.n,
    ...(beside.length && { beside, mate: beside[0]!.id }),
    ...(ground && { ground }),
  };
}

/** The fight a scene ended on, if it may start one.
 *
 * Never on the GM's word alone. Either the player's own typed words do it, copied here
 * so they can be checked, or somebody told them what would happen and they went on
 * anyway. What it can be is closed too: see lifeFight.ts. */
function fightFrom(
  ask: GmAsk,
  turn: GmTurn,
  { find, nameOf }: Named,
  room: MadeUpRoom | null,
): LifeFight | null {
  const { fight } = turn;
  const due = dueFight(ask) ?? feudFight(ask);
  if (due) return due;
  if (!fight || ask.happened || !ask.player.trim()) return null;
  // The dead do not get up for another round, by either name they went by.
  const buried = (who: string) =>
    ask.dead?.some((d) => [d.id, d.name.toLowerCase()].includes(who.trim().toLowerCase()));
  const idOf = (who: string) => (buried(who) ? "" : (find(who)?.id ?? slug(who)));
  // "the second bouncer" is a name on the board.
  const called = (who: string) => nameOf(who).replace(/^./u, (c) => c.toUpperCase());
  /** Dressed the way it was written, with anything their own name says filled in. */
  const person = ({ who, by, hair_color: dye, ...said }: (typeof fight.others)[number]) => {
    const look = readPersonLook({
      ...lookFromWords(who),
      ...Object.fromEntries(Object.entries({ ...said, dye }).filter(([, v]) => v)),
    });
    return {
      id: idOf(who),
      name: called(who),
      ...(look && { look }),
      ...(short(by, 60) && { by: short(by, 60) }),
    };
  };
  const named = fight.against
    .filter(({ who }) => idOf(who))
    .map(({ kind, ...seen }) => ({ ...person(seen), kind }));
  // Whoever is keeping the thing they came for is in it together, with what they carry.
  // "The one by the door", swinging a pistol, is one of them.
  const guards = ask.job?.guards ?? [];
  const isGuard = (f: (typeof named)[number]) =>
    guards.length > 0 && (guards.some((g) => g.id === f.id) || (!find(f.id) && f.kind !== "fists"));
  const all = named.some(isGuard);
  const against = readFighters([
    ...(all ? guards : []).map(({ id, name, kind, look }) => {
      const at = named.find((f) => f.id === id)?.by;
      return { id, name, kind, look: readPersonLook(look) ?? {}, ...(at && { by: at }) };
    }),
    ...named.filter((f) => !(all && isGuard(f))),
  ]);
  if (!against.length) return null;
  // Its copy need not be letter perfect, but it may not be of something they never said.
  const typed = words(ask.player);
  const did = words(fight.words).filter((w) => w.length > 2 && w !== "the" && w !== "you");
  const swung =
    fight.because === "attacked" &&
    did.length > 0 &&
    did.every((w) => typed.some((t) => t.startsWith(w.slice(0, 4))));
  const warned = (ask.warned ?? []).length > 0;
  // "Here" with a scene that has plainly moved outside is a slip, and the scene wins.
  const roofed = !!room || !ownGround(ask.location);
  const said =
    fight.ground.at === "here" && roofed && !room ? groundIn(turn.where) : fight.ground.at;
  const at = spotOf(ask.location, said);
  // Indoors the place has its own walls and lights, and nothing said about them counts.
  const ground = readGround(at === "here" && roofed ? { at } : { ...fight.ground, at });
  // What somebody was standing at is there, whether or not the list of things had it.
  if (ground && !(at === "here" && roofed)) {
    const used = [...fight.against, ...fight.others].flatMap(({ by }) => thingsIn(by));
    ground.things = [...new Set([...used, ...ground.things])].slice(0, THINGS_MOST);
  }
  if (!swung && !(fight.because === "defied" && warned)) return null;
  const typedIt = swung && { typed: true as const };
  const others = [...new Map(fight.others.map((seen) => [idOf(seen.who), person(seen)])).values()]
    .filter(({ id }) => id && !against.some((a) => a.id === id))
    .slice(0, 6);
  // Anybody in a story brings whoever they are in it with.
  const theirs = storyFightWith(
    ask.story,
    against.map((a) => a.id),
  );
  if (theirs)
    return asStoryFight(ask.story!, theirs, {
      against,
      others,
      ...(ground && { ground }),
      ...typedIt,
    });
  // Somebody they brought along on a job is in whatever they are in.
  const partner = partnerIn(ask.story, against);
  return {
    against,
    others: others.filter((p) => p.id !== partner?.id),
    ...(partner && { beside: [partner], mate: partner.id }),
    crowd: fight.crowd,
    // Nobody sets out to kill somebody they have not warned.
    wants: fight.wants === "kill" && !warned ? "beat" : fight.wants,
    ...typedIt,
    ...(ground && { ground }),
  };
}

/** A line somebody drew out loud. A fight that may not start yet is still a warning. */
function threatFrom(ask: GmAsk, turn: GmTurn, fight: LifeFight | null, nameOf: Named["nameOf"]) {
  if (fight) return {};
  const drawn = storyThreat(ask);
  if (drawn) return { threat: drawn };
  const said = turn.threat;
  if (said && nameOf(said.who) && short(said.over))
    return { threat: { who: nameOf(said.who), over: short(said.over, 120) } };
  const who = turn.fight?.against[0]?.who;
  return who && nameOf(who) ? { threat: { who: nameOf(who), over: "what they just did" } } : {};
}

type OnJob = NonNullable<GmAsk["job"]>;
const isIt = (job: OnJob, said: string) => isTheThing(job.target ?? job.after, said);

/** What a roll is for on a job: what it gets them past, and how hard that is. The GM says
 * which, and the difficulty belongs to the thing in the way. */
function jobStakes(
  { job, player }: GmAsk,
  roll: NonNullable<GmTurn["roll"]>,
): { past: JobPart[]; learns: boolean; focus?: JobPart; exposed?: true; dv?: number } {
  if (!job || job.inHand || unrelatedObject(player) || (roll.item.trim() && !isIt(job, roll.item)))
    return { past: [], learns: false };
  const question = retrievalQuestion(player, job, roll.against);
  const looking =
    question &&
    (roll.learns || /\b(?:watch|case|inspect|study|look around|scout|observe)\b/i.test(player));
  const left = job.here && !looking ? (job.inTheWay ?? []) : [];
  // Reaching for the thing itself takes in the little that is left between them and it.
  const all =
    aboutCargo(job, player) &&
    isIt(job, roll.item) &&
    !roll.past.length &&
    left.length <= PAST_MOST;
  const past = left.filter((o) => all || roll.past.includes(o.id)).slice(0, PAST_MOST);
  const learns = !!question && roll.learns && !past.length;
  const exposed =
    job.here && job.guards?.some((g) => g.id === roll.against || g.name === roll.against);
  // Something they know the easy way by is no harder than not being noticed doing it.
  const hard = past.filter((o) => !o.easyWay).map((o) => o.dv);
  const dv = learns
    ? Math.max(LEARN_DV, snapDv(roll.dv))
    : past.length
      ? Math.max(LEARN_DV, ...hard)
      : undefined;
  return {
    past: past.map((o) => o.id),
    learns,
    ...(learns && question && question !== "site" && { focus: question }),
    ...(exposed && { exposed: true as const }),
    ...(dv !== undefined && { dv }),
  };
}

// Do not treat "500k" as 500eb or a counteroffer as a sale.
// For an amount we cannot verify, keep the agreement open.
const unpriced =
  /\b(?:a|one|two|three|four|five|six|seven|eight|nine|ten|[\d,]+)\s+(?:grand|thousand|million|billion)\b|\d\s*[kmb]\b/i;
function matchesSale(text: string, worth?: number) {
  const named = offers(text);
  if (unpriced.test(text) || named.some((n) => n !== worth)) return false;
  if (!/\bfor\b/i.test(text) || named.length) return true;
  return /\bfor (?:cash|eddies|what (?:it[’']s worth|they (?:offer|offered))|(?:the |your |their )?(?:agreed |asking )?(?:price|offer))[.! ]*$/i.test(
    text,
  );
}

/** What the scene itself did to the job, held to what they could do from where they are. */
function jobDone(ask: GmAsk, turn: GmTurn): GmAnswer["job"] {
  const { job } = ask;
  const did = turn.job;
  if (!job || ask.rolled || ask.arrived) return null;
  const typed = ask.player.trim();
  const saw = observing(job, typed);
  if (!did)
    return saw.length
      ? { saw, past: [], heard: false, thing: "none", fixed: false, quits: null }
      : null;
  const question = retrievalQuestion(typed, job);
  const acts = !!decisionWords(typed) && !unrelatedObject(typed) && !question;
  const left = job.here ? (job.inTheWay ?? []) : [];
  const past = left.filter((o) => acts && o.easyWay && did.past.includes(o.id)).map((o) => o.id);
  const could: Record<JobThing, boolean> = {
    none: true,
    taken: !!job.here && !job.inHand && left.every((o) => past.includes(o.id)),
    handed_over: !!job.inHand && !job.here && !!job.meeting?.here,
    sold: !!job.inHand && matchesSale(typed, job.worth),
    gone: !!job.inHand,
  };
  const quits = did.quits && droppedIt(typed);
  const done = {
    past: typed ? past : [],
    ...(saw.length && { saw }),
    heard: did.heard && !!job.word && (question === "eyes" || question === "site"),
    thing:
      did.thing !== "none" && could[did.thing] && transfersCargo(job, did.thing, typed)
        ? did.thing
        : ("none" as const),
    fixed: did.fixed && !!job.wrong && facesProblem(typed, job.problem),
    // Walking off with it is not the same as leaving it there.
    quits: quits ? (job.inHand ? ("gone" as const) : ("quit" as const)) : null,
  };
  return saw.length ||
    done.past.length ||
    done.heard ||
    done.thing !== "none" ||
    done.fixed ||
    done.quits
    ? done
    : null;
}

/** Only references to a known area and an established local speaker survive the model. */
function sceneView(
  ask: GmAsk,
  turn: GmTurn,
  room: MadeUpRoom | null,
  travelling: boolean,
): GmSceneView {
  const view: GmSceneView = { at: ask.location };
  if (travelling || turn.fight) return view;
  const { written, people } = whoAndWhat(ask);
  if (!room) {
    const areas = written?.areas ?? plannedSceneAreas(ask.location, !!ask.job?.here);
    const area = matchSceneArea(turn.where, ask.place.name, areas, turn.area);
    if (area) view.area = area;
  }
  // These three visual anchors are not new rooms or exits. They are narrowly
  // matched to the GM's confirmed where description at the exact atlas place.
  const place = placeKeyOf(ask.location);
  const where = sceneAreaWords(turn.where, ask.place.name);
  const starts = (names: readonly string[]) =>
    names.some((name) => where === name || where.startsWith(name + " "));
  if (
    place === "o3" &&
    !room &&
    people.some((person) => person.id === "street@o3") &&
    starts(["mama ishii stall", "mama stall", "hardware counter", "mama ishii counter"])
  ) {
    view.area = { id: "mamas-stall", name: "Mama’s stall" };
  } else if (place === "p4" && !room && starts(["landing", "apartment landing"])) {
    view.area = { id: "landing", name: "Evergreen landing" };
  } else if (
    place === "p4" &&
    (!room ||
      (["flat", "bedsit", "workshop"].includes(room.kind) && room.things.includes("bench"))) &&
    starts(["workbench", "my workbench", "home workbench"])
  ) {
    view.area = { id: "home-workbench", name: "Workbench at home" };
  }
  const id = turn.speaker?.trim();
  if (!id || turn.call || ask.onTheLine || !/["“]/.test(turn.scene)) return view;
  const alive = !ask.dead?.some((dead) => dead.id === id);
  if (!alive) return view;
  const contact = ask.contacts.find((c) => c.id === id && c.hereTonight);
  const cast = ask.story?.people ?? [];
  const subject = cast.find((person) => person.id === id);
  const guard = ask.job?.here && ask.job.guards?.find((person) => person.id === id);
  if (
    (subject &&
      subject.where !== "phone" &&
      callsBy(
        turn.scene,
        subject.name,
        cast.map((person) => person.name),
      )) ||
    (guard && turn.scene.includes(guard.name))
  )
    view.speaker = { id, kind: "story" };
  else if (subject || guard) return view;
  else if (contact) view.speaker = { id, kind: "contact" };
  else if (!room && people.some((p) => p.id === id)) view.speaker = { id, kind: "person" };
  else if (turn.faces.some((f) => f.id === id)) view.speaker = { id, kind: "walkon" };
  return view;
}

/** They are handing money over, in their own words. */
const PAYS_UP = /\b(?:pay|paid|paying|owed?|debts?|settle|squared?|money|cash|eddies|eb)\b/i;

/** Don't repeat an invented departure. A time estimate is only for a
 * place the player named. Never confirm a hidden stop proposed by the GM. */
function heldTrip(ask: GmAsk, go: GmTurn["go"]) {
  if (!go || ask.arrived || !(ask.offered || ask.story || ask.job)) return;
  const hold = holdingOffOnTravel(ask.player);
  if (!hold) return;
  const here = `You stay at ${ask.place.name}.`;
  if (hold === "stay") return here;
  const named = go.to.trim();
  const to =
    named && ask.player.toLowerCase().includes(named.toLowerCase()) && resolveDestination(named);
  if (!to) return `${here} Which destination do you want to check?`;
  if (to === ask.location) return `You're already at ${ask.place.name}.`;
  const cab = travelMinutes(ask.location, to, "cab");
  const foot = travelMinutes(ask.location, to, "foot");
  return `Your Agent shows ${describePosition(to)}. ${cab} min by cab, ${foot} min on foot. ${here}`;
}

/** Don't publish a false ending in the narration or leave its invented
 * receipts and promises behind. A genuine unresolved choice costs nothing. */
function decisionQuestion(
  ask: GmAsk,
  turn: GmTurn,
  move: GmAnswer["job"],
  story: GmAnswer["story"],
  offer: GmAnswer["offer"],
) {
  if (!ask.player.trim()) return;
  if (
    ask.offered &&
    ["risk", "pay", "patron"].includes(turn.offer) &&
    offer === "none" &&
    turn.roll
  )
    return turn.offer === "pay"
      ? `${ask.offered.broker} offered ${ask.offered.pays}. Are you asking for more?`
      : "Are you asking about the offer, or doing something else?";
  if (ask.offered && ["yes", "no"].includes(turn.offer) && offer === "none")
    return `${ask.offered.broker} is still waiting for your answer. What do you tell them?`;
  if (
    ask.job?.inHand &&
    turn.job &&
    ["sold", "handed_over", "gone"].includes(turn.job.thing) &&
    move?.thing !== turn.job.thing &&
    !move?.quits
  ) {
    const { the, broker, worth, meeting } = ask.job;
    if (turn.job.thing === "handed_over" && meeting)
      return meeting.here
        ? `You're at ${meeting.at} to meet ${broker}. You still have ${the}. What do you do?`
        : `You still have ${the}. ${broker} is waiting at ${meeting.at}.`;
    if (
      turn.job.thing === "sold" &&
      worth &&
      (/\b(?:how much|worth|price|what.*pay)\b/i.test(ask.player) ||
        (transfersCargo(ask.job, "sold", ask.player) && !matchesSale(ask.player, worth)))
    )
      return `You could get ${worth}eb for ${the}. It's still yours.`;
    return `You still have ${the}. What do you want to do with it?`;
  }
  if (
    (turn.story?.quits && ask.story && !story?.quits) ||
    (turn.job?.quits && ask.job && !move?.quits)
  )
    return /\b(?:walk(?:ing)? away|back(?:ing)? out|giv(?:e|ing) up)\b/i.test(ask.player)
      ? "You're still on the job. Are you leaving the scene or quitting the job?"
      : "You're still on the job. What do you want to do?";
  const proposed =
    ask.story?.simply.filter((s) => (s.costs || s.final) && turn.story?.did.includes(s.id)) ?? [];
  if (proposed.some((s) => !story?.did.includes(s.id))) {
    const amount = proposed.length === 1 && proposed[0]?.costs;
    return amount
      ? `They're asking for ${amount}eb. No money has changed hands. What do you tell them?`
      : "The decision is still yours. What do you want to happen, and to whom?";
  }
  return undefined;
}

/** An answer already on the page. It cannot bring a guessed purchase,
 * promise, trip, fight or second decision along with it. */
function justTheScene(ask: GmAsk, provenance: TurnProvenance, scene: string): GmAnswer {
  return {
    scene,
    after: "",
    check: null,
    costs: [],
    unsaid: false,
    hands: [],
    does: [],
    call: ask.onTheLine ?? "",
    offer: "none",
    job: null,
    story: null,
    minutes: 0,
    met: [],
    faces: [],
    noticed: [],
    notes: { where: "", view: { at: ask.location } },
    people: { remember: [], settled: [], warmer: [], numbers: [] },
    provenance,
  };
}

/** The reply, held to what the engine owns. */
export function readTurn(ask: GmAsk, turn: GmTurn, provenance: TurnProvenance): GmAnswer {
  if (ask.counter) return counterReply(ask, provenance, turn.scene);
  const { written, people, prices } = whoAndWhat(ask);
  // Only an explicit choice at this point in the job. A scheduled encounter
  // still owns the turn. Free edits go through ordinary intent parsing.
  const open =
    !ask.rolled && !ask.arrived && !ask.story?.happens && !ask.coming ? ask.story : undefined;
  const meeting = open?.simply.find(
    (s) => s.final && isMeetingChoice(s.id) && meetingDecision(ask.player, s.what),
  );
  if (meeting)
    return {
      ...justTheScene(ask, provenance, meeting.gives),
      after: ask.player,
      minutes: turnMinutes("moments"),
      story: { did: [meeting.id], met: [], costs: 0, quits: false },
    };

  const retry = open?.rolls.find(
    (r) => r.retry && r.ways?.some((w) => w.words === ask.player.trim()),
  );
  const way = retry?.ways?.find((w) => w.words === ask.player.trim());
  if (retry?.dv && way)
    turn = {
      ...turn,
      // The printed approaches are not attacks. Crossing a real warning
      // can still start a fight, subject to the normal checks below.
      fight: turn.fight?.because === "defied" ? turn.fight : null,
      roll: {
        skill: way.skill,
        step: retry.id,
        dv: retry.dv,
        against: "",
        cash: "none",
        bet: 0,
        past: [],
        learns: false,
        item: "",
        win: retry.aim ?? `You ${retry.what}.`,
        lose: way.risk,
      },
    };
  const job = ask.work ?? ask.offered ?? ask.job ?? ask.story;
  const known = [...ask.contacts, ...(job ? [{ id: job.brokerId, name: job.broker }] : [])];
  type Somebody = { id: string; name?: string | undefined; alsoId?: string | undefined };
  const everybody: Somebody[] = [...people, ...known, ...(ask.story?.people ?? [])];
  /** One key per person, whichever way they were referred to. */
  const among = (list: typeof everybody, who: string) => {
    const said = who.trim().toLowerCase();
    const goesBy = (p: Somebody) =>
      [p.id, p.name, p.alsoId].some((name) => name?.toLowerCase() === said);
    // "Ines", for Ines Okafor, as long as there is only one of them.
    const first = list.filter((p) => p.name?.toLowerCase().split(" ")[0] === said);
    return said ? (list.find(goesBy) ?? (first.length === 1 ? first[0] : undefined)) : undefined;
  };
  const find = (who: string) => among(everybody, who);
  const nameOf = (who: string) => find(who)?.name ?? spoken(short(who, 60));
  /** A walk-on with no name yet, who has just said what it is. */
  const calledNow = (id: string) => turn.faces.find((f) => f.id === id)?.name.trim();
  const settled = !!ask.rolled;

  /** Money leaves them only at a figure they typed, or a small one. */
  const said = new Set(offers(ask.player));
  const theirs = (amount: number) => said.has(amount) || amount <= TIP_MOST;
  /** Money they already owe has a figure on it. They only have to say they are paying. */
  const debts = ask.between?.filter((b) => b.owed) ?? [];
  const payingUp = PAYS_UP.test(ask.player);
  const isDebt = (amount: number, to: string) =>
    payingUp && debts.some((b) => b.owed === amount && find(b.who) && find(b.who) === find(to));
  let unsaid = false;

  // An answer to a job only counts when there is one, and pushing on it is the
  // game's own roll rather than one of the GM's.
  const namingPrice =
    /\b(?:for|at|price|fee) (?:[$€]?[\d,]+|[\w -]+ hundred)\b|\d\s*(?:k|eb|eddies)\b/i.test(
      ask.player,
    );
  const priceAgrees =
    !unpriced.test(ask.player) &&
    (!namingPrice ||
      (!!ask.offered &&
        said.size > 0 &&
        [...said].every((n) => offers(ask.offered!.pays).includes(n))));
  const negotiation = !!ask.offered && ["risk", "pay", "patron"].includes(turn.offer);
  const pushing =
    ask.offered?.stillToPush.some((push) => push === turn.offer && pushesTerms(ask.player, push)) ??
    false;
  const offer: GmAnswer["offer"] =
    settled || turn.fight
      ? "none"
      : pushing ||
          (ask.offered &&
            !turn.roll &&
            ((turn.offer === "yes" && priceAgrees && saidYes(ask.player)) ||
              (turn.offer === "no" && saidNo(ask.player)))) ||
          (ask.work && !turn.roll && turn.offer === "made")
        ? turn.offer
        : "none";

  const inWords = roomFrom(ask, turn);
  const fight = fightFrom(ask, turn, { find, nameOf }, inWords);
  const own = storyFightRoom(ask, fight);
  const room = own === undefined ? inWords : own;

  let check: GmCheck | null = null;
  let repeated = false;
  if (turn.roll && !settled && !negotiation && !fight && !storyStops(ask)) {
    const { win, lose, item, dv } = turn.roll;
    const inStory = storyStakes(ask, turn.roll, find(turn.roll.against)?.id);
    repeated =
      !!ask.story?.blocked?.includes(turn.roll.step.trim()) &&
      !inStory &&
      !turn.roll.item.trim() &&
      !unrelatedObject(ask.player);
    // The story knows whether it is a person or a lock that is in the way.
    const against = inStory?.against ?? (inStory?.dv === undefined ? turn.roll.against : "");
    const wagered = Math.max(0, turn.roll.bet);
    const bet = theirs(wagered) ? wagered : 0;
    if (wagered && !bet) unsaid = true;
    const cash = wagered ? "none" : turn.roll.cash;
    // An id that is not a printed Skill still gets its roll, on the nearest thing to instinct.
    let skillId = inStory?.skill ?? turn.roll.skill.trim();
    const facedown = skillId === FACEDOWN_CHECK_ID && !!against.trim();
    try {
      if (!facedown) getSkill(skillId);
    } catch {
      skillId = "perception";
    }
    const onJob = jobStakes(ask, turn.roll);
    const stakes = {
      win: short(inStory?.aim ?? win, 600),
      lose: short(inStory?.risk ?? lose, 600),
      cash: ask.job || ask.story ? ("none" as const) : cash,
      bet: ask.job || ask.story ? 0 : bet,
      item:
        inStory ||
        (ask.job &&
          isIt(ask.job, item) &&
          (onJob.learns || !aboutCargo(ask.job, ask.player) || !ask.job.here || ask.job.inHand))
          ? ""
          : short(item, 60),
      ...(inStory && { step: inStory.step }),
      ...(inStory?.lead && { lead: inStory.lead }),
      ...(inStory?.via && { via: inStory.via }),
      ...(onJob.past.length && { past: onJob.past }),
      ...(onJob.learns && { learns: true as const }),
      ...(onJob.focus && { focus: onJob.focus }),
      ...(onJob.exposed && { exposed: onJob.exposed }),
    };
    if (against.trim()) {
      const them = find(against);
      const resist = facedown ? FACEDOWN_CHECK_ID : resistSkill(skillId);
      const written = venueProfile(ask.location)?.people.find((p) => p.id === them?.id);
      const paid = ask.job?.guards?.some((g) => g.id === them?.id)
        ? ask.job.resist
        : storyResist(ask, them?.id);
      const [statValue, skillLevel] = written?.resists[resist] ?? [
        paid?.stat ?? ORDINARY_PERSON.stat,
        facedown ? ORDINARY_PERSON.reputation : (paid?.level ?? ORDINARY_PERSON.level),
      ];
      check = {
        skillId,
        stakes,
        opposition: {
          npcKey: them?.id ?? short(against, 60),
          npcName: nameOf(against),
          skillId: resist,
          skillLevel,
          statValue,
        },
      };
    } else check = { skillId, stakes, dv: inStory?.dv ?? onJob.dv ?? snapDv(dv) };
  }

  // The submitted suggestion gets one correctable preview. No invented
  // transfer, promise, contact, or change of room can ride along with it.
  if (way && check && check.stakes.via === way.via && check.stakes.step === retry?.id)
    return {
      ...justTheScene(ask, provenance, way.reason),
      after: short(way.words, 120),
      minutes: turnMinutes(turn.time),
      check,
    };

  const story = storyDone(ask, turn, { rolling: !!check || pushing, fighting: !!fight, nameOf });
  const moved = check || pushing || fight ? null : jobDone(ask, turn);
  const decision = repeated
    ? "That approach is closed for today. What would you do differently?"
    : decisionQuestion(ask, turn, moved, story, offer);
  const reader = turn.does.some((a) => a.what === "reader") || inventedNet(turn);
  const clarification = reader
    ? (ask.network ?? "No reachable NET access point here.")
    : (decision ?? (!pushing && heldTrip(ask, turn.go)));
  if (clarification && (reader || (!settled && !fight && (!check || repeated))))
    return {
      ...justTheScene(ask, provenance, clarification),
      ...(reader && decisionWords(ask.player) && { reader: true as const }),
      offer: !reader && !decision && (offer === "yes" || offer === "no") ? offer : "none",
    };
  const costs: GmAnswer["costs"] = [];
  if (story?.costs) costs.push({ what: "handed over", amount: story.costs });
  if (!ask.paid && (!(ask.story || ask.job) || !!decisionWords(ask.player))) {
    const menu = room ? [...prices, ...usualPrices(prices)] : prices;
    for (const { item, quantity } of turn.buys) {
      const asked = item.trim().toLowerCase();
      const it = menu.find((i) => i.id === asked || i.name.toLowerCase() === asked);
      const many = clamp(quantity, 1, 8);
      // Fries bought before the dice are not bought again after them.
      if (it && !ask.rolled?.paid?.some((p) => p === it.name || p.endsWith(`× ${it.name}`)))
        costs.push({ what: many > 1 ? `${many} × ${it.name}` : it.name, amount: it.price * many });
    }
    for (const { amount, to } of settled || story?.costs ? [] : turn.pays) {
      if (amount <= 0) continue;
      if (
        (ask.job || ask.story) &&
        !/\b(?:pay|tip|give|hand|slide|transfer|lend|wire|leave|spend|here['’]s|cover|buy|offer|send|settle)\b/i.test(
          ask.player,
        )
      )
        continue;
      if (theirs(amount) || isDebt(amount, to))
        costs.push({ what: nameOf(to) || "handed over", amount });
      else unsaid = true;
    }
  }

  /** Money they handed somebody, if they have it to hand. A loan comes back at the same figure. */
  const lentTo = (who: string) => {
    if (costs.reduce((sum, c) => sum + c.amount, 0) > ask.you.cash) return 0;
    const to = nameOf(who);
    return costs.filter((c) => to && c.what === to).reduce((sum, c) => sum + c.amount, 0);
  };

  /** What they owed somebody and have now paid, all of it. Nothing else settles money. */
  const squared = debts.filter((b) => lentTo(b.who) >= b.owed!);

  // They have only just arrived, or are about to find out whether they get to leave.
  const trip = check || pushing || fight || ask.arrived ? null : tripFrom(ask, turn.go);
  const does = turn.does.flatMap((chore) => {
    const last = chore.what === "sleep" || chore.what === "shop";
    // What ends a turn waits for the dice, and for them to get there.
    if (last ? !!check || !!trip || !!fight : settled) return [];
    // A real counter is a seller the map has. Nobody keeps one in a made-up room.
    if (chore.what === "shop" && room) return [];
    return choreFrom(chore) ?? [];
  });

  const met = [...new Set(turn.met.flatMap((who) => among(ask.contacts, who)?.id ?? []))];
  const phoned = [among(known, turn.call)?.id, ask.onTheLine];
  const beside = met.filter((id) => !phoned.includes(id));
  // The bartender still has the bartender's face once they are a friend.
  const friendly = ask.contacts.flatMap(({ id, name, alsoId }) =>
    alsoId && met.includes(id) ? [{ id: alsoId, gender: "" as const, name }] : [],
  );

  return {
    scene: tidy(turn.scene),
    ...(ask.local &&
      ask.player &&
      !ask.job &&
      !ask.story &&
      !settled &&
      !fight &&
      !trip &&
      turn.earn && {
        earn:
          turn.earn.needs === "borrow"
            ? { ...turn.earn, contact: among(ask.contacts, turn.earn.contact)?.id ?? "" }
            : turn.earn,
      }),
    after: short(turn.after, 120),
    check,
    costs,
    unsaid,
    hands:
      settled || ((ask.job || ask.story) && !decisionWords(ask.player))
        ? []
        : turn.hands
            .map((h) => ({
              ...h,
              item: h.way === "gave" ? asCarried(ask.you.carrying, h.item) : short(h.item, 60),
              who: nameOf(h.who),
            }))
            .filter((h) => h.item),
    does: trip ? [...does, trip] : does,
    call: among(known, turn.call)?.id ?? "",
    offer,
    // What a roll or a fight is still deciding has not happened yet.
    job: moved,
    story,
    // The roll is the end of the turn it settles, not another one.
    minutes: turnMinutes(settled ? "moments" : turn.time),
    met,
    // The three written places have people the player already pictures.
    faces: written && !room ? [] : [...friendly, ...turn.faces].slice(0, 3),
    noticed: turn.noticed.flatMap(({ what, by }) =>
      isObservation(what) ? [{ observation: what, factionId: resolveFactionId(by) }] : [],
    ),
    notes: {
      ...threatFrom(ask, turn, fight, nameOf),
      ...(fight && { fight }),
      ...(room && { room }),
      ...(beside.length && !trip && { with: beside }),
      where: short(turn.where, 80),
      view: sceneView(ask, turn, room, !!trip),
    },
    people: {
      remember: turn.remember
        .map(({ who, what, fact, days }) => ({
          who: find(who)?.id ?? short(who, 60),
          name: nameOf(who),
          kind: what,
          fact: short(fact),
          days: isMatterKind(what) ? days : -1,
          ...(what === "owes_you" &&
            lentTo(who) &&
            !squared.some((b) => find(b.who) === find(who)) && { lent: lentTo(who) }),
        }))
        .filter((r) => r.who && r.fact)
        .slice(0, 6),
      settled: [
        ...turn.settled.filter(({ id }) => ask.between?.some((b) => b.id === id && !b.owed)),
        ...squared.map(({ id }) => ({ id, how: "kept" as const })),
      ],
      warmer: turn.warmer
        .map(({ who, by }) => ({ who: find(who)?.id ?? short(who, 60), by: Math.sign(by) }))
        .filter(({ who, by }) => who && by)
        .slice(0, 4),
      numbers: turn.numbers
        .flatMap(({ who, is }) => {
          const them = find(who);
          if (them && known.some((c) => c.id === them.id)) return [];
          const name = them ? (them.name ?? calledNow(them.id) ?? "") : short(who, 60);
          return isAName(name) ? [{ who: them?.id ?? name, name, is: short(is, 160) }] : [];
        })
        .slice(0, 2),
    },
    provenance,
  };
}

function counterReply(ask: GmAsk, provenance: TurnProvenance, scene: string): GmAnswer {
  return { ...justTheScene(ask, provenance, scene), minutes: turnMinutes("moments") };
}

export async function answerGm(ask: GmAsk, model: string, askModel: AskModel): Promise<GmAnswer> {
  if (ask.counter?.exactReply) {
    return counterReply(
      ask,
      {
        narrator: "life",
        promptVersion: ONE_GM_VERSION,
        model: "counter-stock",
        servedModel: null,
      },
      ask.counter.exactReply,
    );
  }
  const packet = ask.counter
    ? {
        place: ask.place.name,
        player: ask.player,
        counter: {
          keeper: ask.counter.keeper,
          description: ask.counter.description,
          cash: ask.counter.cash,
          shelf: ask.counter.shelf,
          recent: ask.counter.recent,
          mug: ask.counter.mug,
        },
      }
    : gmPacket(ask);
  if (JSON.stringify(packet).length > MAX_TURN_PROMPT_CHARS)
    throw Error("This conversation is too long.");
  const began = Date.now();
  const usable = async () => {
    const reply = await askModel(packet);
    if (!reply.turn.scene.trim()) throw Error("The GM could not finish the response. Try again.");
    return reply;
  };
  const { turn, servedModel } = await usable().catch((e) => {
    if (Date.now() - began > PATIENCE_MS) throw e;
    return usable();
  });
  return readTurn(ask, turn, {
    narrator: "life",
    promptVersion: ONE_GM_VERSION,
    model,
    servedModel,
  });
}

/** The model behind play. `before` meters each call, retries included. */
export function gmModel(key: string, model: string, before: () => Promise<void>): AskModel {
  const provider = createOpenAIProvider(key, "review");
  return async (packet) => {
    await before();
    try {
      const out = await generateObject({
        model: provider(model),
        schema: turnSchema,
        system: ONE_GM,
        prompt: JSON.stringify(packet),
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      });
      return { turn: turnSchema.parse(out.object), servedModel: out.response.modelId };
    } catch (e) {
      throw textGenerationError(e, model);
    }
  };
}

export function liveAnswer(userId: string, ask: GmAsk, key: string | undefined) {
  const model = textModelFor("life");
  return answerGm(ask, model, async (packet) => {
    if (!key) throw Error("AI is not configured for this app.");
    return gmModel(key, model, () => meterTurn("life", userId))(packet);
  });
}
