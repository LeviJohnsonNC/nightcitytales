/** Every story written out whole, and the shape the rest of the game knows a job by. */
import { advance, type Mission, type MissionRuntime } from "../mission";
import { districtOfPlace, getPlace } from "../geography";
import { OPEN_BEAT } from "../missions/generator";
import { taleStory } from "../tales";
import { theirStory } from "../theirs";
import type { Story } from "./storyTypes";
import { A_NIGHT_AT_THE_OPERA } from "./aNightAtTheOpera";
import { AGENTS_OF_DESIRE } from "./agentsOfDesire";
import { BATHED_IN_RED } from "./bathedInRed";
import { DRUMMER_AND_THE_WHALE } from "./drummerAndTheWhale";
import { ONE_RED_NIGHT } from "./oneRedNight";
import { POPCORN_FLAVORED_KIBBLE } from "./popcornFlavoredKibble";
import { REAPING_THE_REAPER } from "./reapingTheReaper";
import { STAYING_VIGILANT } from "./stayingVigilant";
import { STITCH_TO_WEAR } from "./stitchToWear";

export * from "./fightPlan";
export * from "./partner";
export * from "./storyClose";
export * from "./storyMoves";
export * from "./storyNow";
export type * from "./storyTypes";
export { A_NIGHT_AT_THE_OPERA };

export const STORIES: readonly Story[] = [
  A_NIGHT_AT_THE_OPERA,
  STAYING_VIGILANT,
  POPCORN_FLAVORED_KIBBLE,
  REAPING_THE_REAPER,
  STITCH_TO_WEAR,
  AGENTS_OF_DESIRE,
  DRUMMER_AND_THE_WHALE,
  BATHED_IN_RED,
  ONE_RED_NIGHT,
];

/** The same job over and over, so nobody works it out twice. */
const missions = new Map<string, Mission>();

/** The two beats a story can end in. The one it is played in is every open job's. */
const DONE = "resolution";
const LEFT = "withdrawn";

/** A story as the rest of the game sees a job: an offer, a fee, one long beat and an end. */
export function storyMission(story: Story): Mission {
  const made = missions.get(story.id);
  if (made) return made;
  const { offer, pays } = story;
  const spot = story.spots.find((s) => s.id === offer.spot)!;
  const district = districtOfPlace(spot.placeKey);
  const placeName = getPlace(spot.placeKey)?.name ?? spot.name;
  const mission: Mission = {
    id: story.id,
    title: story.title,
    source: "House rule",
    patron: `${offer.client} (${offer.clientOrg})`,
    story: story.id,
    offer: {
      // Whoever this campaign gets its work from says it instead (`offerThrough`).
      brokerName: "A fixer",
      brokerKey: "a-fixer",
      brokerLine: offer.line,
      patronName: offer.client,
      patronOrg: offer.clientOrg,
      ...(offer.introduced && { introduced: true }),
      district: district?.name ?? "",
      districtKey: district?.key ?? "",
      placeKey: spot.placeKey,
      placeName,
      opposition: offer.risk,
      pitch: offer.pitch,
      ask: offer.ask,
    },
    reward: { eurobucksPerHead: pays, upfront: 0 },
    startBeatId: "background",
    beats: [
      {
        id: "background",
        type: "background",
        title: "The Offer",
        playerBrief: offer.pitch,
        gmBrief: offer.pitch,
        objectives: [{ key: story.id, text: offer.ask }],
        exits: [{ to: OPEN_BEAT, label: "Take the job" }],
      },
      {
        id: OPEN_BEAT,
        type: "dev",
        title: "On the job",
        playerBrief: offer.ask,
        gmBrief: offer.ask,
        exits: [
          { to: DONE, label: "It is over", completes: [story.id] },
          { to: LEFT, label: "It came to nothing", fails: [story.id] },
        ],
      },
      { id: DONE, type: "resolution", title: "How it ended", gmBrief: "It is over.", exits: [] },
      { id: LEFT, type: "resolution", title: "How it ended", gmBrief: "It is over.", exits: [] },
    ],
  };
  missions.set(story.id, mission);
  return mission;
}

export const storyOf = (missionId: string | null | undefined): Story | null =>
  STORIES.find((s) => s.id === missionId) ??
  (missionId ? (taleStory(missionId) ?? theirStory(missionId)) : null);

/** Out of it, one way or the other. */
export function closeTheStory(mission: Mission, runtime: MissionRuntime, met: boolean) {
  const exit = met ? DONE : LEFT;
  // Settlement may have stopped after saving this resolution. Resume that exact
  // ending. A conflicting exit still has to pass the normal graph checks.
  if (runtime.status === "completed" && runtime.currentBeatId === exit) return runtime;
  return advance(mission, runtime, exit);
}

/** The next one this character is ready for and has never been offered. */
export const nextStory = (
  { jobs, reputation }: { jobs: number; reputation: number },
  offered: readonly string[],
): Story | null =>
  STORIES.find(
    (s) =>
      !offered.includes(s.id) &&
      !(s.was && offered.includes(s.was)) &&
      jobs >= s.from.jobs &&
      reputation >= s.from.reputation,
  ) ?? null;
