import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getLifepathTable, rollLifepathTable } from "@/engine";
import { roleLifepathSentences, sentenceFor } from "../lifepathNarrative";
import { StorySoFar } from "../StorySoFar";
import { useChargenStore, type ChargenState } from "../store";

const CHAPTERS = [
  { id: "origin" as const, title: "Where you come from", ids: ["family_background"] },
  { id: "self" as const, title: "Who you are", ids: ["personality"] },
];

function draft(entries: Record<string, unknown>): ChargenState {
  const base = useChargenStore.getState();
  const general = { entries, friends: [], enemies: [], tragicLove: [], language: null };
  return {
    ...base,
    lifepath: { ...base.lifepath, general: general as unknown as Record<string, unknown> },
  };
}

const show = (state: ChargenState) =>
  renderToStaticMarkup(
    <StorySoFar state={state} chapters={CHAPTERS} current="origin" onOpen={() => {}} />,
  );

describe("the story so far", () => {
  it("says so when nothing is answered, and names no chapter", () => {
    const html = show(draft({}));
    expect(html).toContain("Nothing on paper yet");
    expect(html).not.toContain("Where you come from");
  });

  it("tells an answered chapter in the sheet's own sentence, and leaves out the rest", () => {
    expect(getLifepathTable("personality")).toBeTruthy();
    const { entry } = rollLifepathTable("personality", () => 0);
    const html = show(draft({ personality: entry }));
    expect(html).toContain("Who you are");
    expect(html).not.toContain("Where you come from");
    expect(html).toContain(renderToStaticMarkup(<>{sentenceFor(entry)}</>));
  });
});

describe("a Role answer as a line", () => {
  it("ends in one full stop whether or not the printed answer has its own", () => {
    const answer = (tableId: string, value: string) => ({ tableId, value }) as never;
    const lines = roleLifepathSentences("tech", {
      what_s_your_workspace_like: answer(
        "what_s_your_workspace_like",
        "Only you understand your filing system.",
      ),
      what_kind_of_tech_are_you: answer("what_kind_of_tech_are_you", "Crazy Inventor"),
    });
    expect(lines).toHaveLength(2);
    for (const line of lines) expect(line).toMatch(/[^.]\.$/);
  });
});
