import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import {
  LAST_CALL_SITES,
  lastCallMission,
  generateJob,
  getBeat,
  NIGHT_AT_THE_OPERA,
} from "@/engine";
import { JobCard } from "../JobCard";

it("shows the negotiated retrieval total as one delivery fee", () => {
  const mission = generateJob(51);
  const briefing = renderToStaticMarkup(
    <JobCard mission={mission} beat={getBeat(mission, "background")} agreedPayout={1375} />,
  );
  expect(briefing).toContain("1,375 eb");
  expect(briefing).toContain("on delivery");
  expect(briefing).toContain("Cortex Complex");
  expect(briefing).not.toMatch(/per head|up front|on the handshake/);
});

it.each([
  ["600", null],
  ["750", 750],
] as const)("shows the inquiry's %s eb delivery fee", (expected, agreedPayout) => {
  const mission = generateJob(4);
  expect(mission.investigation).toBeDefined();
  const briefing = renderToStaticMarkup(
    <JobCard mission={mission} beat={getBeat(mission, "background")} agreedPayout={agreedPayout} />,
  );
  expect(briefing).toContain(`${expected} eb`);
  expect(briefing).toContain("on delivery");
  expect(briefing).not.toMatch(/per head|up front|on the handshake/);
});

it("keeps the authored Opera advance and per-head terms", () => {
  const mission = NIGHT_AT_THE_OPERA;
  const briefing = renderToStaticMarkup(
    <JobCard mission={mission} beat={getBeat(mission, "background")} agreedPayout={2500} />,
  );
  expect(briefing).toContain("per head · 500eb up front");
});
it.each(LAST_CALL_SITES)("shows one agreed rescue fee at $name", (site) => {
  const mission = lastCallMission(site);
  const html = renderToStaticMarkup(
    <JobCard mission={mission} beat={getBeat(mission, mission.startBeatId)} agreedPayout={1250} />,
  );
  expect(html).toContain("1,250 eb");
  expect(html).toContain("total");
  expect(html).not.toMatch(/per head/);
});
