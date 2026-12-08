import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { generateJob, getBeat } from "@/engine";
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
