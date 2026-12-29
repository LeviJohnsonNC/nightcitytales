/**
 * What somebody who trusts the player does for them when they are asked (`engine/closer.ts`).
 *
 * Each goes through something the game already does: a medic's hands (`patchUp`), reading up on
 * the job they are on (`readUpOnJob`), or somebody beside them before a fight starts
 * (`pendingFight` reads the row back). Asked again on fresh rows, like a place's favour, and
 * refused in words when it would be no use, which costs nothing. No React in here.
 */
import {
  advanceClock,
  calledBy,
  favourFor,
  favourWait,
  hintFor,
  isPlayersWord,
  isAbout,
  matterLine,
  momentSays,
  openMatters,
  patchUp,
  stepForGm,
  stepName,
  type Favour,
  type GoodAt,
} from "@/engine";
import { friendly } from "@/engine/homeRoom";
import { goodAt } from "@/engine/stories/partner";
import { LEDGER_EVENTS, friendCameEventData } from "@/engine/ledger";
import { arcSituationKey } from "@/features/campaign/arcs";
import { castMemberFrom } from "@/features/campaign/castSeeding";
import type { Closeness } from "@/features/campaign/closer";
import { goodAtOf } from "@/features/campaign/fromBefore";
import { callersOf } from "@/features/campaign/homeGuests";
import { keyOf, knownAs, peopleRemember } from "@/features/campaign/people";
import { downtimeView, recoveredVitals } from "@/features/downtime/downtimeModel";
import { currentAgentCall } from "./lifeAgentCall";
import { loadDowntime } from "@/features/downtime/downtimeOps";
import { PACKET_BUDGET, withinBudget } from "@/features/narration/packetBudget";
import { appendCampaignEvent, updateCampaignVitals, type Json } from "@/lib/backend";
import { pendingFight } from "./gm/gmFightOps";
import { seenToOn } from "./gm/tonight";
import { moveClock } from "./lifeApplyOps";
import { loadLife, type LifeBundle } from "./lifeBundleOps";
import { onTheJob } from "./lifeJob";
import { readUpOnJob } from "./lifeJobOps";
import { callsBy, onTheStory } from "./lifeStory";

export type FriendOffer = Favour & {
  /** Why not, just now. Null when they would. */
  reason: string | null;
};
export type FriendPage = {
  key: string;
  /** How far the two of them have come, in words. */
  step: string;
  trusts: boolean;
  been: { says: string; day: number }[];
  offer: FriendOffer | null;
  hint: string | null;
};

const waitSays = (name: string, days: number) =>
  `${name} has already come through for you this week. ${days === 1 ? "Tomorrow" : `In ${days} days`}, if you ask.`;

/** What they would do for the player and whether they would now, or null for whoever has not
 * come to trust them. */
export function offerOf(bundle: LifeBundle, friend: Closeness): FriendOffer | null {
  const npc = bundle.npcs.find((n) => keyOf(n) === friend.key);
  if (!npc || friend.step !== "trust") return null;
  const id = friend.key;
  const name = calledBy(friend.name);
  const role = castMemberFrom(npc)?.role ?? "";
  const favour = favourFor(goodAt({ id, role, good: goodAtOf(npc) }) as GoodAt, name);
  const wait = favourWait(friend.lastCame, bundle.clock.day);
  const why = () => {
    if (friend.cold) return `Not while things are like this between you and ${name}.`;
    if (wait) return waitSays(name, wait);
    const facing = pendingFight(bundle.events);
    if (favour.what === "come") return whyNotCome(bundle, facing, friend);
    if (facing) return "Not with this in front of you.";
    if (favour.what === "patch") {
      const { hp_current: hp, hp_max: max } = bundle.vitals;
      if (hp >= max) return "There's nothing wrong with you.";
      return seenToOn(bundle.events, bundle.clock.day)
        ? "You've been patched up once today. There's no more to be done until tomorrow."
        : null;
    }
    return onTheJob(bundle) || onTheStory(bundle) ? null : "You're not on a job.";
  };
  return { ...favour, reason: why() };
}

function whyNotCome(
  bundle: LifeBundle,
  facing: ReturnType<typeof pendingFight>,
  friend: Closeness,
): string | null {
  const { key } = friend;
  const name = calledBy(friend.name);
  if (facing?.stage !== "start") return `Call when it's about to come to a fight.`;
  const { fight, standoff } = facing;
  if (standoff.edge) return "It's too late to call anybody.";
  const there = [...fight.against, ...fight.others, ...(fight.beside ?? [])];
  if (there.some((p) => p.id === key)) return `${name} is right there.`;
  if (fight.beside?.length) return "You've got somebody beside you already.";
  return bundle.guests.here.some((g) => g.key === key) ? `${name} is right there.` : null;
}

/** Somebody the player is talking to, or about, whose own trouble is live: then that is what is
 * going on, however loud the rest of the week is. Their page tells the player to ask, so asking
 * has to reach it. */
export function onTheirTrouble(bundle: LifeBundle, said: string): LifeBundle {
  if (!said.trim()) return bundle;
  const call = currentAgentCall(bundle.events)?.contactKey;
  const last =
    bundle.inScene && [...bundle.events].reverse().find((e) => e.type === "life_narration");
  const meant = bundle.closer.find(
    ({ key, name, inTrouble }) =>
      inTrouble &&
      (callsBy(said, name) ||
        key === call ||
        bundle.guests.here.some((g) => g.key === key) ||
        (last && callsBy(last.summary ?? "", name))),
  );
  const theirs =
    meant &&
    bundle.situations.find((s) => s.key === arcSituationKey(meant.key) && s.status === "live");
  return theirs ? { ...bundle, current: theirs } : bundle;
}

/** Everything their page has to say about where the two of them stand. */
export function friendPage(bundle: LifeBundle, key: string): FriendPage | null {
  const friend = bundle.closer.find((c) => c.key === key);
  const npc = friend && bundle.npcs.find((n) => keyOf(n) === key);
  if (!friend || !npc) return null;
  const promised = openMatters(peopleRemember(bundle), bundle.clock.day).find(
    (m) => isPlayersWord(m.kind) && isAbout(m, knownAs(npc)),
  );
  return {
    key,
    step: stepName(friend.step),
    trusts: friend.step === "trust",
    been: friend.had.map((h) => ({
      says: momentSays(h.moment, calledBy(friend.name)),
      day: h.day,
    })),
    offer: offerOf(bundle, friend),
    hint: hintFor({
      name: calledBy(friend.name),
      disposition: npc.disposition,
      step: friend.step,
      had: friend.had.map((h) => h.moment),
      inTrouble: friend.inTrouble,
      promised: promised ? matterLine(promised) : null,
      wouldVisit: !!bundle.homeRoom && friendly(callersOf([npc])).length > 0,
    }),
  };
}

/** The same for the Game Master: what is true between them, and nothing to do about it. */
export function closenessForGm(bundle: LifeBundle, key: string, together: boolean) {
  const friend = bundle.closer.find((c) => c.key === key);
  const step = friend && !friend.cold && stepForGm(friend.step);
  if (!friend || !step) return undefined;
  const offer = offerOf(bundle, friend);
  return {
    is: step.is,
    been: withinBudget(
      friend.had.map((h) =>
        // "You", to the Game Master, is the Game Master.
        momentSays(h.moment, friend.name)
          .replace(/^You\b/, "The player")
          .replace(/\byou\b/g, "the player")
          .replace(/\byour\b/g, "the player's"),
      ),
      PACKET_BUDGET.closer,
    ),
    ...(offer && {
      would: `${offer.gm}, once a week. ${
        friend.lastCame !== null && favourWait(friend.lastCame, bundle.clock.day)
          ? "They did it this week already."
          : "They have not done it this week."
      }`,
    }),
    ...(together && !friend.shown && { showIt: step.cue }),
  };
}

export type Came = { ok: true; summary: string } | { ok: false; reason: string };

/** They ask, and it is done, or it is not and they are told why. Each thing is worked out from
 * where the campaign stands now, so a second tab is refused by the first one's row. */
export async function callFriend(campaignId: string, key: string): Promise<Came> {
  const bundle = await loadLife(campaignId);
  const friend = bundle.closer.find((c) => c.key === key);
  const offer = friend && offerOf(bundle, friend);
  if (!friend || !offer) return { ok: false, reason: "They don't know you that well yet." };
  if (bundle.campaign.status !== "active") return { ok: false, reason: "It's too late for that." };
  if (offer.reason) return { ok: false, reason: offer.reason };
  const name = calledBy(friend.name);
  const { day } = bundle.clock;
  const came = { who: key, name: friend.name, what: offer.what, day };
  const file = (summary: string, more: object = {}) =>
    appendCampaignEvent({
      campaign_id: campaignId,
      type: LEDGER_EVENTS.friendCame,
      summary,
      data: friendCameEventData({ ...came, ...more }) as unknown as Json,
    });
  let summary: string;
  if (offer.what === "patch") {
    const now = await loadDowntime(campaignId);
    const { vitals } = now;
    const healed = patchUp({
      hpCurrent: vitals.hp_current,
      hpMax: vitals.hp_max,
      body: downtimeView({ ...now, restDays: 0 }).body,
      medic: true,
    });
    if (!healed) return { ok: false, reason: "There's nothing wrong with you." };
    const hp = vitals.hp_current + healed;
    await updateCampaignVitals(campaignId, recoveredVitals(vitals, hp));
    summary = `${name} came out to you and saw to it properly: ${healed} HP back, now ${hp}/${vitals.hp_max}.`;
    await file(summary, { patchedUp: day, healed });
  } else if (offer.what === "look") {
    const found = await readUpOnJob(bundle);
    if (!found)
      return { ok: false, reason: `There's nothing left about this job for ${name} to find out.` };
    summary = `${name} looked the job over. ${found}`;
    await file(summary);
  } else {
    const facing = pendingFight(bundle.events)!;
    summary = `You called ${name}, and ${name} came.`;
    await file(summary, "id" in facing ? { fight: facing.id } : {});
  }
  if (offer.minutes) await moveClock(bundle, advanceClock(bundle.clock, offer.minutes));
  return { ok: true, summary };
}
