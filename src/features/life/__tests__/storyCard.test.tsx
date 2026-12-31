/** The card for one of the big jobs: what the player is told, and nothing they have not
 * found out. */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { startMission, storyMission, type StoryMove } from "@/engine";
import { STAYING_VIGILANT as story } from "@/engine/stories/stayingVigilant";
import { callsBy, storyCard, type LifeStory } from "../lifeStory";
import { StoryCard } from "../StoryCard";

const mission = storyMission(story);
const day = 3;
type Did = Omit<StoryMove, "missionId" | "day">;
const run = (...moves: Did[]): LifeStory => ({
  mission,
  runtime: startMission(mission),
  story,
  moves: [{}, ...moves].map((m) => ({ missionId: story.id, day, ...m })),
  broker: { key: "ada", name: "Ada" },
  payout: 1000,
});
const shown = (at: LifeStory, location_key = "g6", today = day) =>
  renderToStaticMarkup(
    <StoryCard
      story={storyCard({ story: at, campaign: { location_key, day: today } })!}
      busy={false}
      faces={() => null}
      cash={500}
      onAsk={() => {}}
      onTravel={() => {}}
      onClose={() => {}}
    />,
  )
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"');

describe("a story on screen", () => {
  it("starts with one place to go and nobody they have not met", () => {
    const html = shown(run());
    expect(html).toContain("1000eb");
    expect(html).toContain("5 days left");
    expect(html.match(/Go · /g)).toHaveLength(1);
    expect(html).not.toContain("Who you have met");
    for (const { is } of story.people) expect(html).not.toContain(is);
  });

  it("keeps the newest of what they know in front, and the rest a button away", () => {
    const did = story.steps.filter((s) => s.note && !s.ends && !s.final).map((s) => s.id);
    const html = shown(run({ did: did.slice(0, 7) }));
    expect(html).toContain("Everything you know (7)");
    expect(html).toContain(story.steps.find((s) => s.id === did[6])!.note);
    expect(html).not.toContain(story.steps.find((s) => s.id === did[0])!.note);
  });

  it("says who is dead, who is out of it, and how loudly they have been asking", () => {
    const html = shown(run({ met: ["trace", "sledge"], dead: ["sledge"], missed: ["ume.saw"] }));
    expect(html).toContain("Trace Santiago");
    expect(html).toContain("Dead.");
    expect(html).toContain("Somebody has noticed you asking.");
  });

  it("says why they came, once they are there", () => {
    const why = story.spots.find((s) => s.id === "afterlife")!.why;
    expect(shown(run(), "b1")).toContain("You are here");
    expect(shown(run(), "b1")).toContain(why);
  });

  it("is one line and a way on once it is over", () => {
    expect(shown(run(), "g6", day + story.days.most + 1)).toContain("See how it ends");
    expect(shown(run({ ended: "aired" }))).toContain("On the air");
  });
});

it("knows a name from a word it is part of", () => {
  expect(callsBy("“Nat,” she says.", "Nat")).toBe(true);
  expect(callsBy("Naturally, the docks are shut.", "Nat")).toBe(false);
  expect(callsBy("They went by the docks.", "Doc")).toBe(false);
  const family = ["Ada Moss", "Ben Moss"];
  expect(callsBy("“Ben Moss,” she says.", "Ada Moss", family)).toBe(false);
  expect(callsBy("“Ben Moss,” she says.", "Ben Moss", family)).toBe(true);
  expect(callsBy("Trace looks up.", "Trace Santiago")).toBe(true);
});
