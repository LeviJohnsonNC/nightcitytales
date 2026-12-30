/**
 * What they want, measured against the campaign as it is (`engine/wants.ts`), and the two
 * things about an enemy that only happen once: finding out where they are, and facing them.
 */
import {
  BLOOD_AHEAD,
  BLOOD_PEACE,
  DISTRICTS,
  everyMatter,
  getPlace,
  isPlayersWord,
  newlyReached,
  openMatters,
  partOfDay,
  readHousingText,
  startingLifestylePlan,
  truthsAt,
  wantNow,
  whoIsAt,
  type GameClock,
  type PlaceState,
  type WantFacts,
  type WantNow,
} from "@/engine";
import {
  LEDGER_EVENTS,
  readMovedHouseEventData,
  readStoryEnd,
  readWantReachedEventData,
  type WantReached,
} from "@/engine/ledger";
import type {
  Campaign,
  CampaignEvent,
  CampaignFlag,
  CampaignNpc,
  CampaignVitals,
  FullCharacter,
} from "@/lib/backend";
import { listCampaignEventsOfTypes } from "@/lib/backend";
import { arcPeopleFor } from "@/features/campaign/arcs";
import { castFrom } from "@/features/campaign/castSeeding";
import { firstHousing } from "@/features/campaign/home";
import { peopleIn } from "@/features/campaign/people";
import { doorOf, noteRung, wantOfTheirs } from "@/features/campaign/wants";
import { homeTurf } from "@/features/campaign/you";
import { hauntPeople } from "./lifeModel";

type Known = {
  campaign: Campaign;
  character: FullCharacter;
  vitals: Pick<CampaignVitals, "eurobucks">;
  npcs: CampaignNpc[];
  flags: readonly CampaignFlag[];
  clock: GameClock;
  places: Record<string, PlaceState>;
  reputation: number;
  standings: readonly { factionId: string; standing: number }[];
  truths: readonly string[];
  /** Rows of `peopleRemember`, and of settled fights. */
  memories: CampaignEvent[];
  settledJobs: readonly CampaignEvent[];
  moves: readonly CampaignEvent[];
  /** Whoever wants them dead is done with it, one way or another (`feud.ts`). */
  feudOver?: boolean;
};

/** A time in each part of a day, in order. */
const PARTS = [8, 14, 19, 23].map((hour) => hour * 60);
type Sighting = NonNullable<NonNullable<WantFacts["enemy"]>["next"]>;
/** "tonight", "tomorrow evening", "the evening of day 9". */
function whenIs(part: string, day: number, today: number): string {
  const same = part === "night" ? "tonight" : `this ${part}`;
  if (day === today) return same;
  return day === today + 1 ? `tomorrow ${part}` : `the ${part} of day ${day}`;
}

/** The next time somebody will be in one of the places they keep, as the city has it. */
export function nextSighting(
  bundle: Pick<Known, "campaign" | "character" | "npcs" | "places" | "clock">,
  key: string,
): { keeps: string[]; next: Sighting | null } {
  const { campaign, character, npcs, places, clock } = bundle;
  const people = hauntPeople(npcs, campaign, homeTurf(character), places);
  const haunts = people.find((p) => p.key === key)?.haunts ?? [];
  const keeps = haunts.flatMap((h) => getPlace(h)?.name ?? []);
  const there = (placeKey: string, day: number, minute: number) =>
    whoIsAt({ placeKey, people, day, minute, seed: campaign.id })?.key === key;
  const sight = (placeKey: string, day: number, minute: number, now = false) => ({
    keeps,
    next: {
      placeKey,
      place: getPlace(placeKey)!.name,
      when: now ? null : whenIs(partOfDay(minute), day, clock.day),
    },
  });
  for (const at of haunts)
    if (getPlace(at) && there(at, clock.day, clock.minute))
      return sight(at, clock.day, clock.minute, true);
  for (let day = clock.day; day <= clock.day + BLOOD_AHEAD; day++)
    for (const minute of PARTS) {
      if (day === clock.day && minute <= clock.minute) continue;
      for (const at of haunts)
        if (getPlace(at) && there(at, day, minute)) return sight(at, day, minute);
    }
  return { keeps, next: null };
}

const keyOf = (n: CampaignNpc) => n.npc_id ?? n.name;
/** Whoever wants them dead, alive or not. */
const enemyOf = (npcs: CampaignNpc[]) => castFrom(npcs).find((m) => m.role === "enemy");
export const enemyKeyOf = (npcs: CampaignNpc[]): string | undefined => enemyOf(npcs)?.key;
/** Everything a rung is measured from, off rows that are there for reasons of their own. */
export function wantFacts(known: Known): WantFacts {
  const { campaign, character, npcs, flags, clock } = known;
  const role = character.character.role ?? null;
  const first = startingLifestylePlan(role, firstHousing(character)).housingOption;
  const enemy = enemyOf(npcs) ?? null;
  const seenThrough = arcPeopleFor(npcs, campaign.id).some(
    (p) => p.key === enemy?.key && p.state.branch === "involved",
  );
  const row = npcs.find((n) => keyOf(n) === enemy?.key);
  const door = doorOf(flags);
  const found = new Set(known.truths);
  const people = peopleIn(known.memories);
  const living = npcs.filter((n) => n.status !== "dead" && keyOf(n) !== enemy?.key);
  const closest = [...living].sort(
    (a, b) => b.disposition - a.disposition || keyOf(a).localeCompare(keyOf(b)),
  )[0];
  return {
    reputation: known.reputation,
    cash: known.vitals.eurobucks,
    home: {
      first: first?.id ?? "cargo_container",
      granted: !!first && !first.rent,
      since: known.moves.flatMap((r) => {
        const moved = readMovedHouseEventData(r.data);
        return moved ? [readHousingText(moved.toHousing)] : [];
      }),
    },
    enemy: enemy && {
      name: enemy.name,
      ended:
        !row ||
        row.status === "dead" ||
        row.disposition >= BLOOD_PEACE ||
        seenThrough ||
        !!known.feudOver,
      ...nextSighting(known, enemy.key),
    },
    door: door && {
      id: door,
      standing: known.standings.find((s) => s.factionId === door)?.standing ?? 0,
    },
    truths: {
      found: known.truths.length,
      districts: DISTRICTS.map((d) => {
        const all = d.locations.flatMap((p) => truthsAt(p.key, known.places[p.key]));
        return {
          name: d.name,
          all: all.length,
          found: all.filter((t) => found.has(t.key)).length,
        };
      }),
    },
    people: {
      closest: closest ? { name: closest.name, disposition: closest.disposition } : null,
      allHome: known.settledJobs.some((r) => readStoryEnd(r.data)?.home),
      open: openMatters(people, clock.day).filter((m) => isPlayersWord(m.kind)).length,
      kept: everyMatter(people).filter((m) => isPlayersWord(m.kind) && m.how === "kept").length,
    },
  };
}

/** Where they stand with it, with every rung they have come to written down the first time it
 * is true. Null for a character who was never asked, and nothing is read for them. */
export async function wantsNow(
  known: Known,
  rows: readonly CampaignEvent[],
): Promise<{ now: WantNow | null; rows: readonly CampaignEvent[] }> {
  const want = wantOfTheirs(known.character);
  if (!want) return { now: null, rows };
  const kept = keptOf(rows);
  const facts = wantFacts(known);
  const now = wantNow(want, facts, kept);
  const fresh = now ? newlyReached(now, kept, known.clock.day) : [];
  if (!fresh.length) return { now, rows };
  for (const reached of fresh) await noteRung(known.campaign.id, reached);
  const written = await listCampaignEventsOfTypes(known.campaign.id, [LEDGER_EVENTS.wantReached]);
  return { now: wantNow(want, facts, keptOf(written)), rows: written };
}
const keptOf = (rows: readonly CampaignEvent[]): WantReached[] =>
  rows.flatMap((r) => readWantReachedEventData(r.data) ?? []);

/** Finding or facing whoever they came here for, when it happens: each once, and only for
 * somebody who said that is what they want. The rung it was, or null when it was nothing new. */
type Hunt = Pick<Known, "campaign" | "character" | "npcs" | "clock"> & { want: WantNow | null };
const HUNT = { found: 0, faced: 1, beaten: 2 } as const;
export async function noteHunt(bundle: Hunt, what: keyof typeof HUNT): Promise<boolean> {
  const { want } = bundle;
  const rung = HUNT[what];
  if (want?.id !== "blood" || !want.next || want.next.rung > rung) return false;
  await noteRung(bundle.campaign.id, {
    want: "blood",
    rung,
    day: bundle.clock.day,
    says: want.landed[rung]!,
    ...(rung === 2 && { all: true as const }),
  });
  return true;
}
/** Words as well as names. Asking for a song is not asking after Song Ha-eun, unless it is
 * written the way a name is in the middle of what they said. */
const ALSO_A_WORD = ["the", "von", "van", "der", "song"];
/** Whether this is about whoever they are after: by any of their names, or in so many words. */
export function aboutEnemy(bundle: Pick<Hunt, "npcs">, words: string): boolean {
  const name = enemyOf(bundle.npcs)?.name;
  if (!name) return false;
  if (/\bmy enem(y|ies)\b/i.test(words)) return true;
  const said = words.toLowerCase();
  if (said.includes(name.toLowerCase())) return true;
  return name
    .split(/[^\p{L}\p{N}]+/u)
    .filter((part) => part.length > 2)
    .some((part) =>
      ALSO_A_WORD.includes(part.toLowerCase())
        ? new RegExp(`\\p{Ll}[ ,]+${part}([^\\p{L}]|$)`, "u").test(words)
        : new RegExp(`(^|[^\\p{L}])${part.toLowerCase()}([^\\p{L}]|$)`, "u").test(said),
    );
}
/** A won roll that was about finding them turns up where they go. What the player learns by it,
 * as the Game Master is told it. */
export async function huntRoll(
  bundle: Hunt & Pick<Known, "places">,
  words: string,
): Promise<string[]> {
  const enemy = enemyOf(bundle.npcs);
  if (!enemy || bundle.want?.next?.rung !== 0 || !aboutEnemy(bundle, words)) return [];
  if (!(await noteHunt(bundle, "found"))) return [];
  const { keeps, next } = nextSighting(bundle, enemy.key);
  const where = next
    ? `${enemy.name} ${next.when ? `will be at ${next.place} ${next.when}` : `is at ${next.place} right now`}.`
    : "";
  return [`Where ${enemy.name} goes: ${keeps.join(" and ")}. ${where}`.trim()];
}
