/** The card for a job Life runs: what the player is told, and what they are not told yet. */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { generateJob, jobFile, openTheJob, startMission, type JobMove } from "@/engine";
import { LifeJobCard } from "../LifeJobCard";
import { JobReminder } from "../JobShell";
import { jobMeeting, jobCard, lastJobChange, type LifeJob } from "../lifeJob";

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

describe("a job after time away", () => {
  it("recalls the current agreement only and never uses GM notes as a summary", () => {
    const move = { missionId: mission.id, day, taken: true };
    const row = { type: "job_moved", data: { job: move }, summary: "You have it." };
    const starts = { type: "mission_started", data: { missionId: mission.id } };
    const secret = {
      type: "life_narration",
      summary: "Unseen.",
      data: { gm_notes: { job: move } },
    };
    const old = { ...row, data: { job: { ...move, missionId: "other" } } };
    expect(lastJobChange([row, starts, secret, old], mission.id)).toBeNull();
    expect(lastJobChange([starts, row, secret, old, { ...row, data: {} }], mission.id)).toBe(
      "You have it.",
    );
    const spent = {
      type: "story_moved",
      data: { story: { missionId: "a", day, missed: ["t"] } },
      summary: "The window closed.",
    };
    expect(lastJobChange([spent, ...Array(405).fill(secret)], "a")).toBe(spent.summary);
  });

  it("distinguishes what was seen from current danger without giving away any method", () => {
    const known = job([{ saw: ["way"] }]);
    const at = jobCard({
      job: { ...known, visited: true },
      campaign: { location_key: null, day },
    })!;
    const frame = renderToStaticMarkup(
      <JobReminder change="You left to get ready." story={null} job={at} />,
    );
    expect(frame).toContain("Last seen at the site");
    expect(frame).toContain("You left to get ready.");
    for (const part of Object.values(file.parts)) expect(frame).not.toContain(part.knack);
    expect(frame).not.toContain(file.parts.hold.what);
  });
});
