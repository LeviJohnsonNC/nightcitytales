/** The card for a job Life runs: what the player is told, and what they are not told yet. */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { generateJob, jobFile, openTheJob, startMission, type JobMove } from "@/engine";
import { LifeJobCard } from "../LifeJobCard";
import { jobMeeting, jobCard, type LifeJob } from "../lifeJob";

const mission = Array.from({ length: 200 }, (_, i) => generateJob(i + 1)).find(jobFile)!;
const file = jobFile(mission)!;
const day = 3;
const job = (moves: Omit<JobMove, "missionId" | "day">[] = []): LifeJob => ({
  mission,
  runtime: openTheJob(mission, startMission(mission)),
  file,
  moves: [{}, ...moves].map((m) => ({ missionId: mission.id, day, ...m })),
  broker: { key: "ada", name: "Ada" },
  payout: 600,
});
const shown = (at: LifeJob, location_key: string, today = day) =>
  renderToStaticMarkup(
    <LifeJobCard
      job={jobCard({ job: at, campaign: { location_key, day: today } })!}
      busy={false}
      onTravel={() => {}}
      onClose={() => {}}
    />,
  )
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"');

describe("the job on screen", () => {
  it("says what it is and how to get there, and not what is waiting", () => {
    const html = shown(job(), "g6");
    expect(html).toContain("600eb");
    expect(html).toContain(`Bring ${file.item} to Ada`);
    expect(html).toContain("4 days left");
    expect(html).not.toContain("In your way");
  });

  it("shows what is in the way at the door, and the way round it once it is known", () => {
    const { way, hold } = file.parts;
    const html = shown(job([{ learned: ["hold"] }]), file.placeKey);
    expect(html).toContain(way.what);
    expect(html).toContain(hold.knack);
    expect(html).not.toContain(way.knack);
    expect(html).not.toContain(file.wrinkle.says);
  });

  it("is the way to the money, or to the end of it, once it is over", () => {
    const taken = { past: ["way", "eyes", "hold"] as const, taken: true as const };
    const got = job([{ ...taken, past: [...taken.past] }]);
    const place = jobMeeting(file.placeKey);
    const html = shown(got, "g6");
    expect(html).toContain(`Deliver ${file.the} to Ada`);
    expect(html).toContain(`Meet Ada at ${place.name}.`);
    expect(place.key).not.toBe(file.placeKey);
    expect(html).not.toContain("Pick up by");
    const done = {
      ...got,
      moves: [...got.moves, { missionId: mission.id, day, ended: "delivered" as const }],
    };
    expect(shown(done, "g6")).toContain("Get paid");
    expect(shown(job(), "g6", day + 5)).toContain("Close the job");
  });
});
