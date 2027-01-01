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
  it("keeps the speaker attached across full stops and distinguishes the person being addressed", () => {
    expect(atHomeLines("Yuri grins. “Deal?” Sal nods. “Go on.”", people)).toEqual([
      { key: "y", line: "Deal?" },
      { key: "s", line: "Go on.", reaction: "nod" },
    ]);
    expect(atHomeLines("“Done,” says Sal.", people)).toEqual([{ key: "s", line: "Done," }]);
    const scene = [{ ...people[0]!, speaking: true }, people[1]!];
    expect(atHomeLines("The stranger asks Yuri, “Cards?”", scene)).toEqual([]);
    expect(atHomeLines("You ask Yuri, “Tea?”", scene)).toEqual([]);
    expect(atHomeLines("“Save me a cup.”", scene)).toEqual([{ key: "y", line: "Save me a cup." }]);
  });
  it("passes over the player's words and quotations with no clear speaker", () => {
    expect(atHomeLines("You ask Yuri, “Sal?”", people)).toEqual([]);
    expect(atHomeLines("“Sal?” “Yeah?”", people)).toEqual([]);
    expect(atHomeLines("“Pass the pepper,” Sal says.", people)).toEqual([
      { key: "s", line: "Pass the pepper," },
    ]);
  });
});
