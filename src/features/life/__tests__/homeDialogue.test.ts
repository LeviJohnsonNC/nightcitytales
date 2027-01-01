import { describe, it, expect } from "vitest";
import { atHomeLines } from "../homeDialogue";
const people = [
  { name: "Yuri Pastrana", key: "y" },
  { name: "Sal Ozturk", key: "s" },
];
describe("words overheard at home", () => {
  it("recognizes a named exchange and a physical response", () => {
    expect(
      atHomeLines("Sal asks Yuri, “Your deal?” Yuri laughs, “I won the last one.”", people),
    ).toEqual([
      { key: "s", line: "Your deal?", to: "y" },
      { key: "y", line: "I won the last one.", reaction: "laugh" },
    ]);
    expect(atHomeLines("Sal shrugs. Yuri shakes his head.", people)).toEqual([
      { key: "y", reaction: "disagree" },
      { key: "s", reaction: "shrug" },
    ]);
  });
  it("passes over the player's words and quotations with no clear speaker", () => {
    expect(atHomeLines("You ask Yuri, “Sal?”", people)).toEqual([]);
    expect(atHomeLines("“Sal?” “Yeah?”", people)).toEqual([]);
    expect(atHomeLines("“Pass the pepper,” Sal says.", people)).toEqual([
      { key: "s", line: "Pass the pepper," },
    ]);
  });
});
