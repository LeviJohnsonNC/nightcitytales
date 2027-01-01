/** Reading a turn of a story job: what the Game Master is shown of it, and what its reply
 * is allowed to have done. Everything it may do was on the list the engine sent
 * (`storyForGm`), and nothing off the list happens. Pure. */
import { usingMethod } from "@/engine/stories/storyWays";
import { isMeetingChoice } from "@/engine/tales/firstMeeting";
import {
  choosesEnding,
  decisionWords,
  meetingDecision,
  storyInquiry,
  unrelatedObject,
} from "../jobIntent";
import { offers } from "./words";
import { readFighters, type LifeFight, type LifeFighter } from "@/engine/lifeFight";
import { isRoomNamed, readRoom, roomKey, type MadeUpRoom } from "@/engine/indoors";
import { LEARN_DV } from "@/engine/openJob";
import { readGround } from "@/engine/outdoors";
import { readPersonLook } from "@/engine/personLook";
import { snapDv } from "@/features/narration/narratorRules";
import { droppedIt } from "../hookOffer";
import { callsBy } from "../lifeStory";
import type { GmAnswer, GmAsk, GmTurn } from "./schema";

type InStory = NonNullable<GmAsk["story"]>;
type Fight = InStory["fights"][number];

/** An available contact is not permission to return a call. A mistaken
 * suggestion cannot turn an ignored message into help or a confrontation. */
function defersPhone(player: string) {
  return /\b(?:(?:ignore|dismiss|mute|reject|decline|silence|delete|screen|skip)(?: the| this| that| my)? (?:incoming |voice )?(?:call|message|voicemail|agent|phone|ringing|it)|hang up|let (?:it|the phone|my agent) ring|go to (?:voice ?mail|messages)|(?:do not|don['’]?t|won['’]?t|without) (?:(?:answer|reply|respond|return|call)(?:ing)?|pick(?:ing)? up)|(?:call|ring|answer|reply).{0,24}\b(?:later|tomorrow))\b/i.test(
    player,
  );
}

/** Whoever it has here, among everybody else who is. */
export const storyPeople = (story: InStory) =>
  story.people
    .filter((p) => p.where !== "phone")
    .map(({ id, name, is, voice, wants, shows, how, looks }) => ({
      id,
      name,
      role: is,
      looks,
      voice,
      wants,
      shows,
      ...(how && { how }),
    }));

/** The story as the Game Master sees it, without what only the engine reads. */
export function storyShown(story: InStory) {
  const { people, extras: _, fights: __, partner: ____, places: _____, ...other } = story;
  const { simply, rolls, happens, goingOn, ...rest } = other;
  const { notAgainToday, blocked: ______, knows, here, brokerId: ___, ...top } = rest;
  const phone = people.filter((p) => p.where === "phone");
  return {
    ...top,
    ...(knows.length && { knows }),
    ...(here.length && { here }),
    ...(phone.length && {
      phone: phone.map(({ id, name, is, voice, wants, shows }) => ({
        id,
        name,
        role: is,
        voice,
        wants,
        shows,
      })),
    }),
    ...(happens && { happens: happens.is }),
    ...(goingOn.length && { goingOn }),
    // The player can discuss either deal without receiving the answer.
    // Its exact result stays in the validated action until readTurn commits it.
    ...(simply.length && {
      simply: simply.map((s) =>
        isMeetingChoice(s.id)
          ? {
              ...s,
              gives:
                "The game will supply the result of an explicit choice. Leave it open otherwise.",
            }
          : s,
      ),
    }),
    ...(rolls.length && {
      rolls: rolls.map(({ id, what, against, retry, ways, risk }) => ({
        id,
        what,
        ...(against && { against }),
        ...(risk && { risk }),
        ...(retry && { onlyWith: ways?.map((w) => w.reason) }),
      })),
    }),
    ...(notAgainToday.length && { notAgainToday }),
  };
}

/** Which of a job's own places they meant: "the chapel", "her cube", "Huntver's office". Only
 * when it could be just the one, or just the one is that: with a chapel and some chapel steps,
 * "the chapel" is the chapel. Going home is always the player's own. */
export function storyPlace(story: InStory | undefined, said: string): string | undefined {
  const key = roomKey(said);
  if (!key || /^(?:(?:my|back) )*home$/.test(key)) return undefined;
  const only = (is: (name: string) => boolean) => {
    const at = new Set((story?.places ?? []).filter((p) => p.names.some(is)).map((p) => p.at));
    return at.size === 1 ? [...at][0] : undefined;
  };
  return (
    only((n) => isRoomNamed(n, said) || isRoomNamed(said, n)) ??
    only((n) => ` ${roomKey(n)}`.endsWith(` ${key}`))
  );
}

/** Whether what walks in stops everything else until it has been answered. */
const stops = (story: InStory | undefined) => !!(story?.happens?.threat || story?.happens?.fight);

/** Whoever the player brought, as somebody in a fight, unless the player has gone for them. */
export function partnerIn(story: InStory | undefined, against: readonly { id: string }[]) {
  const who = story?.people.find((p) => p.id === story.partner);
  if (!who || against.some((a) => a.id === who.id)) return null;
  const { id, name, kind, look } = who;
  return { id, name, kind, look: readPersonLook(look) ?? {} };
}

/** The story's own fight these people belong to, if they belong to one. The one that is in
 * this very place wins over one that could be anywhere. */
export function storyFightWith(story: InStory | undefined, ids: readonly string[]): Fight | null {
  const theirs = (story?.fights ?? []).filter((f) => f.who.some((id) => ids.includes(id)));
  return theirs.find((f) => f.where) ?? theirs[0] ?? null;
}

/** That fight, with everybody who is in it on the side they are on. `said` is whatever the
 * Game Master made of it, for who was standing where. */
export function asStoryFight(
  story: InStory,
  fight: Fight,
  said: Pick<LifeFight, "against" | "others" | "ground" | "typed"> | null,
): LifeFight | null {
  const known = [...story.people, ...story.extras];
  const stood = [...(said?.against ?? []), ...(said?.others ?? [])];
  const side = (ids: readonly string[]): LifeFighter[] =>
    ids.flatMap((id) => {
      const person = known.find((p) => p.id === id);
      if (!person) return [];
      const by = stood.find((p) => p.id === id)?.by;
      return [
        {
          id,
          name: person.name,
          kind: person.kind,
          look: readPersonLook(person.look) ?? {},
          ...(by && { by }),
        },
      ];
    });
  const against = readFighters(side(fight.who));
  if (!against.length) return null;
  const beside = side(fight.beside);
  const taken = new Set([...against, ...beside].map((p) => p.id));
  const ground = fight.ground
    ? readGround(fight.ground)
    : fight.where
      ? readGround({ at: "here" })
      : (said?.ground ?? readGround({ at: "here" }));
  return {
    against,
    others: (said?.others ?? []).filter((p) => !taken.has(p.id)),
    crowd: fight.crowd,
    wants: fight.wants,
    story: fight.id,
    ...(beside.length && { beside }),
    ...(beside.some((p) => p.id === fight.mate) && { mate: fight.mate! }),
    ...(said?.typed && { typed: true as const }),
    ...(ground && { ground }),
  };
}

/** The fight that breaks out by itself in this scene, whoever swings first. */
export function dueFight(ask: GmAsk): LifeFight | null {
  const { story } = ask;
  const fight = story?.fights.find((f) => f.id === story.happens?.fight);
  return story && fight && !ask.happened ? asStoryFight(story, fight, null) : null;
}

/** Where a story's fight is fought, when the story says: the room, or null for none. */
export function storyFightRoom(ask: GmAsk, fight: LifeFight | null): MadeUpRoom | null | undefined {
  const def = fight?.story && ask.story?.fights.find((f) => f.id === fight.story);
  if (!def || !def.where) return undefined;
  return def.room ? readRoom(def.room) : null;
}

/** What a roll is for in the story, and what it is against. Null for one that is nothing to
 * do with it. */
export function storyStakes(
  { story, player }: GmAsk,
  roll: NonNullable<GmTurn["roll"]>,
  /** Whoever it is against, by id. */
  against: string | undefined,
): {
  step: string;
  lead?: string;
  dv?: number;
  against?: string;
  aim?: string;
  risk?: string;
  via?: string;
  skill?: string;
} | null {
  if (!story || stops(story)) return null;
  const said = roll.step.trim();
  const step = story.rolls.find((s) => s.id === said);
  if (!said || !player.trim() || roll.item.trim() || unrelatedObject(player, step?.what))
    return null;
  const names = story.people.map((p) => p.name);
  if (step) {
    const who = story.people.find((p) => p.id === (step.who ?? step.against));
    // A person isn't a shortcut to a particular request. A named target
    // that disagrees with the proposed step is an ordinary interaction.
    if (who?.where === "phone" && defersPhone(player)) return null;
    if (roll.against.trim() && against !== (step.against ?? step.who)) return null;
    if (
      who &&
      !callsBy(player, who.name, names) &&
      story.people.some(
        (p) =>
          p.id !== who.id && callsBy(player, p.name, names) && !callsBy(step.what, p.name, names),
      )
    )
      return null;
    if (
      step.final &&
      !choosesEnding(player, step.what, names, who?.name, [...story.simply, ...story.rolls])
    )
      return null;
    const used = usingMethod(player, step.ways ?? []);
    if (step.retry && !used) return null;
    const risk = used?.risk ?? step.risk;
    return {
      step: step.id,
      ...(step.aim && { aim: step.aim }),
      ...(risk && { risk }),
      ...(used && { via: used.via, skill: used.skill }),
      ...(step.against ? { against: step.against } : { dv: step.dv ?? LEARN_DV }),
    };
  }
  // Only the explicit, open investigation proposal can go off script.
  // The Skill alone says nothing about what is being sought.
  if (
    said !== "any" ||
    !/\b(?:look|check|search|case|investigate|footage|research|leads?|evidence|clues?|ask around|trace|watch|study|examine|analy[sz]e|listen|follow|records?|find out|figure out|dig|work out|track|deduce|investigation|job)\b/i.test(
      player,
    )
  )
    return null;
  const lead = storyInquiry(player, story.rolls);
  if (!lead) return null;
  return {
    step: "any",
    ...(lead !== "any" && { lead }),
    ...(!against && { dv: Math.max(LEARN_DV, snapDv(roll.dv)) }),
  };
}

/** An author's price is the only price. An amount the player actually
 * names must agree, including when the model proposes a payment too. */
function pays(
  player: string,
  amount: number,
  who: string | undefined,
  what: string,
  transfers: GmTurn["pays"],
) {
  const s = decisionWords(player);
  const sums = offers(s);
  // Ordinary purchases and bills do not pay off another obligation just
  // because a proposed price happens to match.
  const interest = s.match(
    /\b(?:buy|cover|pay for|order|pay the|(?:[\d,]+(?: ?eb| eddies)?|fifty|hundred|cash|money) (?:for|on))\s+(.+?)(?:[.,!]| (?:at|for|with|to)\b|$)/iu,
  )?.[1];
  if (
    interest &&
    !/^(?:it|him|her|them|tab|price|fee|toll|fare|cost|bill|what they ask)$/i.test(interest)
  ) {
    const relevant = new Set(
      [what, who ?? ""]
        .join(" ")
        .toLowerCase()
        .match(/[\p{L}]+/gu),
    );
    if (
      !interest
        .toLowerCase()
        .match(/[\p{L}]+/gu)
        ?.some(
          (w) =>
            w.length > 2 &&
            !["the", "for", "his", "her", "and", "from", "that"].includes(w) &&
            relevant.has(w),
        )
    )
      return false;
  }
  const relates = (to: string) => {
    const word = to
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}' -]/gu, "");
    if (
      !word ||
      /^(?:the|them|him|her|you|it|me|these|those|our|my|your|here|up|for|what|a|an|this|that|his|their|somebody|pay|buy|bid|give|hand|cover|stand)$/i.test(
        word,
      )
    )
      return true;
    return [what, who].some(
      (x) =>
        x &&
        (x.toLowerCase() === word ||
          x
            .toLowerCase()
            .split(/[^\p{L}'-]+/u)
            .includes(word)),
    );
  };
  // A beneficiary and amount inconsistent with this story price cannot be
  // quietly rewritten into the one price the storyteller recognises.
  if (transfers.some((t) => t.amount !== amount || (t.to && !relates(t.to)))) return false;
  const target =
    s.match(
      /\b(?:pay|give|hand|wire|send|transfer|slide) (?:the |my )?([\p{L}'-]+)(?= (?:\d|fifty|a hundred|the (?:money|cash|eddies)))/iu,
    )?.[1] ??
    s.match(
      /\b(?:\d+(?:eb| eddies)?|fifty|hundred|money|cash) to (?:the |my )?([\p{L}'-]+)/iu,
    )?.[1];
  if (target && !relates(target)) return false;
  return (
    !!s &&
    (sums.length
      ? sums.every((sum) => sum === amount) &&
        /\b(?:pay|here|hand|give|slide|transfer|send|buy|cover|spend|wire)\b/i.test(s)
      : /\b(?:pay (?:the|it|him|her|them|up|what)|buy|cover the|pick up the tab)\b/i.test(s))
  );
}

/** What the scene itself did to the story, held to what could be done from where they are. */
export function storyDone(
  ask: GmAsk,
  turn: GmTurn,
  {
    rolling,
    fighting,
    nameOf,
  }: { rolling: boolean; fighting: boolean; nameOf: (who: string) => string },
): GmAnswer["story"] {
  const { story } = ask;
  if (!story) return null;
  const said = turn.story?.did.map((id) => id.trim()) ?? [];
  const names = story.people.map((p) => p.name);
  const open = !!ask.player.trim() && !fighting && !stops(story);
  const did = open
    ? story.simply.filter((s) => {
        // Similar prose, including a denial, never grants a fact. The move
        // must be on this scene's list and explicitly selected as completed.
        if (!said.includes(s.id)) return false;
        if ((s.costs || s.final) && (ask.rolled || rolling)) return false;
        const person = story.people.find((p) => p.id === s.who);
        if (person?.where === "phone" && defersPhone(ask.player)) return false;
        const who = person?.name;
        if (
          s.costs &&
          !pays(
            ask.player,
            s.costs,
            who,
            s.what,
            turn.pays.map((t) => ({ ...t, to: nameOf(t.to) })),
          )
        )
          return false;
        // Resolving dice cannot pick up an additional free scene by id.
        // A separately spoken introduction must actually be on the page.
        if ((ask.rolled || rolling) && (!who || !turn.scene.includes(s.gives))) return false;
        if (
          who &&
          !callsBy(ask.player, who, names) &&
          story.people.some(
            (p) =>
              p.name !== who &&
              callsBy(ask.player, p.name, names) &&
              !callsBy(s.what, p.name, names),
          )
        )
          return false;
        if (isMeetingChoice(s.id))
          return !ask.arrived && !story.happens && meetingDecision(ask.player, s.what);
        if (
          s.final &&
          !choosesEnding(ask.player, s.what, names, who, [...story.simply, ...story.rolls])
        )
          return false;
        if (!s.costs && !s.final && unrelatedObject(ask.player)) return false;
        return true;
      })
    : [];
  const decisions = story.simply.filter((s) => said.includes(s.id) && (s.final || s.costs));
  const taken =
    decisions.length > 1 ? [] : decisions.length ? did.filter((s) => s === decisions[0]) : did;
  const met = story.people.filter((p) => callsBy(turn.scene, p.name, names));
  const quits = open && !rolling && !ask.rolled && !!turn.story?.quits && droppedIt(ask.player);
  const costs = taken.reduce((sum, s) => sum + (s.costs ?? 0), 0);
  return {
    did: quits ? [] : taken.map((s) => s.id),
    ...(story.happens && !ask.rolled && { seen: story.happens.id }),
    met: met.map((p) => p.id),
    quits,
    costs: quits ? 0 : costs,
  };
}

/** What somebody in it puts up against being worked on. */
export const storyResist = (ask: GmAsk, id: string | undefined) =>
  ask.story?.people.find((p) => p.id === id)?.resist;

/** The line drawn in this scene, when it is the story that drew it. */
export const storyThreat = (ask: GmAsk) => (ask.rolled ? undefined : ask.story?.happens?.threat);
export const storyStops = (ask: GmAsk) => !ask.rolled && stops(ask.story);
