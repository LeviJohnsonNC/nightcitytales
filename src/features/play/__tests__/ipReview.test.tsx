import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { reviewImprovementPoints } from "@/engine";
import { IpTallyCard } from "../IpTallyCard";

it("shows the actual comparison and keeps the rulebook descriptor separate from the Job account", () => {
  const judgement = {
    groupIp: 30,
    primaryIp: 50,
    secondaryIp: 20,
    standout: { playstyle: "roleplayer" as const, ip: 60, reason: "Recognized for roleplay." },
    reason: "You made no attacks.",
  };
  const review = reviewImprovementPoints({
    ...judgement,
    primary: "warrior",
    secondary: "explorer",
    missionFinished: true,
  });
  const view = renderToStaticMarkup(
    <IpTallyCard
      heading="Last Call"
      busy={false}
      error={null}
      tally={{ ...review, judgement, total: 120 }}
      onTally={() => {
        throw new Error("already awarded");
      }}
    />,
  );
  expect(view).toContain("+60 IP");
  expect(view).toContain("You made no attacks.");
  const detail = view.slice(view.indexOf("<details"), view.indexOf("</details>"));
  expect(detail).toContain("Base · group</dt><dd>30 IP");
  expect(detail).toContain("Standout · roleplayer</dt><dd>60 IP");
  expect(detail).toContain(review.award.descriptor);
  expect(detail).not.toContain("50 IP");
});
