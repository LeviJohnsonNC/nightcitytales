/** The card before a fight, as it first comes up. */
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { standoffAfter, type LifeFight } from "@/engine";
import { StandoffCard } from "../StandoffCard";

const fight: LifeFight = {
  against: [{ id: "foe", name: "Dex", kind: "pistol" }],
  others: [],
  crowd: "empty",
  wants: "beat",
};
const nothing = () => {};
const shown = (said?: string, about?: string) =>
  renderToStaticMarkup(
    <StandoffCard
      facing={{
        stage: "start",
        id: "n",
        at: "g6",
        where: "at the bar",
        fight,
        room: null,
        standoff: standoffAfter(fight, []),
      }}
      job={!!about}
      about={about}
      beside={[]}
      own={[]}
      cash={100}
      said={said}
      busy={false}
      luckRemaining={5}
      check={() => null}
      odds={() => null}
      roll={() => {
        throw new Error("Nobody rolled.");
      }}
      onRolled={nothing}
      unsaved={false}
      onRetry={nothing}
      onEnd={nothing}
      onIdea={async () => null}
      onFight={nothing}
    />,
  );

it("still has what they were in the middle of saying, for them to try", () => {
  expect(shown("Tell them I'm the plumber")).toContain('value="Tell them I&#x27;m the plumber"');
  expect(shown()).toContain('value=""');
});

it("keeps the actual place and objective ahead of the first move", () => {
  const html = shown(undefined, "Keep the exit clear.");
  expect(html).toContain("at the bar");
  expect(html).toContain("Keep the exit clear.</strong>");
  expect(html.indexOf("Keep the exit clear")).toBeLessThan(html.indexOf("life-standoff-moves"));
});
