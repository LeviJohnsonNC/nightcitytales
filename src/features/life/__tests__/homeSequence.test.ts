import { describe, expect, it } from "vitest";
import { moveIn, type HomeRoom } from "@/engine/homeRoom";
import type { AtHome, CompanyMember } from "@/features/home/eveningChoices";
import { sequenceFor } from "../homeSequence";
const yuri: CompanyMember = { name: "Yuri Pastrana", key: "y", disposition: 2, visitor: true };
const sal: CompanyMember = { name: "Sal Ozturk", key: "s", disposition: 0 };
const fern: CompanyMember = { name: "Fern Silva", key: "f", disposition: 3, visitor: true };
const home = moveIn();
const room: HomeRoom = {
  ...home,
  items: ["sign_cat", "cooker", "sink", "coffee_maker", "wallscreen", "bonsai", "jukebox"].map(
    (good, i) => ({ ...home.items[0]!, good, id: i + 1, on: i === 0 }),
  ),
};
const context: AtHome = {
  people: [yuri, sal],
  room,
  pets: [{ name: "Watt", kind: "cat" }],
  occasions: ["job", "friends"],
};
const act = (text: string, narration = "You do.", over: Partial<AtHome> = {}) =>
  sequenceFor(text, narration, { ...context, ...over }, 18);
const what = (text: string, over: Partial<AtHome> = {}) =>
  act(text, undefined, over)?.steps.map((s) => s.kind);
const doorway: Pick<AtHome, "people"> = { people: [{ ...sal, door: true }, yuri] };
const invitation =
  "Sal, come inside. Yuri, can you stretch dinner to three? I switch off the neon cat.";
const company = "Sal steps inside. Yuri splits the noodles into three bowls. The cat goes dark.";
const watching = { visit: 18, day: 5, minute: 1200, kind: "watch" as const, people: [yuri] };
describe("a whole request, with whoever actually said yes", () => {
  it("admits Sal, points Yuri to the stove and switches off the lamp that is there", () => {
    const answer = act(invitation, company, doorway)!;
    expect(answer.steps).toEqual([
      { kind: "welcome", keys: ["s"] },
      { kind: "dinner", host: true, keys: ["y", "s"] },
      { kind: "light", keys: [], lamp: { id: 1, on: false, was: true } },
    ]);
    expect(answer.cast).toEqual([
      { name: sal.name, key: "s", door: true },
      { name: yuri.name, key: "y", visitor: true },
    ]);
    expect(act(invitation, "Sal stays outside. Yuri shakes his head.", doorway)).toBeUndefined();
    expect(what("Sal, come inside.", doorway)).toBeUndefined();
  });
  it("keeps a named request attached to the person who acted", () => {
    const bothOutside: Pick<AtHome, "people"> = {
      people: [
        { ...sal, door: true },
        { ...fern, door: true },
      ],
    };
    expect(act("Sal, come inside.", "Fern steps inside.", bothOutside)).toBeUndefined();
    expect(act("Sal, come inside.", "Sal doesn't step inside.", doorway)).toBeUndefined();
    expect(act("I let Sal in.", "Yuri steps inside. Sal waits.", doorway)).toBeUndefined();
    expect(act("I let Sal in.", "Sal walks into the container.", doorway)?.steps[0]?.keys).toEqual([
      "s",
    ]);
    expect(act("Sal, come inside.", "Fern waits. Sal steps in.", bothOutside)?.steps).toEqual([
      { kind: "welcome", keys: ["s"] },
    ]);
    expect(act("I let Sal in.", "You let Sal in.", doorway)?.steps[0]?.keys).toEqual(["s"]);
    expect(act("Sal, come inside.", "He slips in.", doorway)?.steps[0]?.keys).toEqual(["s"]);
    const request = "Yuri, can you stretch dinner to three?";
    expect(act(request, "Sal divides the noodles. Yuri watches.")).toBeUndefined();
    expect(act(request, "Yuri watches while Sal fills three bowls.")).toBeUndefined();
    expect(act(request, "Yuri turns to the stove and starts cooking.")?.steps[0]).toEqual({
      kind: "dinner",
      keys: ["y", "s"],
      host: true,
    });
    expect(act("Yuri, can you make coffee?", "Yuri brews coffee.")?.steps[0]).toEqual({
      kind: "coffee",
      keys: ["y"],
      host: true,
    });
  });
  it("keeps an independent light switch when somebody else answers the dinner request", () => {
    expect(
      act(invitation, "Sal steps inside. Sal fills the bowls. The sign dims.", doorway)?.steps,
    ).toEqual([
      { kind: "welcome", keys: ["s"] },
      { kind: "light", keys: [], lamp: { id: 1, on: false, was: true } },
    ]);
  });
  it("keeps a named pair together and fills a four-person table only when asked", () => {
    expect(act("I make coffee for Yuri and Sal.")?.steps[0]?.keys).toEqual(["y", "s"]);
    const people = [yuri, sal, fern];
    expect(
      act("I make dinner for everyone and we play cards.", undefined, { people })?.steps,
    ).toEqual([
      { kind: "dinner", keys: ["y", "s", "f"] },
      { kind: "cards", keys: ["y", "s", "f"] },
    ]);
    expect(what("I sit down with Yuri and Sal on the floor.")).toEqual(["sit"]);
    expect(what("We all watch TV. Then we all dance.")).toEqual(["watch", "dance"]);
    expect(what("I introduce Sal to Yuri.")).toEqual(["introduce"]);
    expect(what("I make us all coffee.", doorway)).toBeUndefined();
  });
  it.each([
    ["I give Yuri a hug.", "hug"],
    ["I shake Yuri’s hand.", "handshake"],
    ["I raise a toast to the job.", "toast"],
    ["I give Yuri a fist bump.", "bump"],
    ["I shake hands with Sal.", "handshake"],
    ["I sit closer to Yuri.", "close"],
    ["I put my arm around Yuri and wait.", "comfort"],
    ["I wash the dishes with Yuri.", "wash"],
    ["I help Yuri cook dinner.", "cook"],
    ["I tidy up with Yuri.", "tidy"],
    ["I water the plants with Yuri.", "water"],
    ["I play with Watt and Yuri.", "pet"],
    ["I take a photo of us.", "photo"],
    ["We play cards.", "cards"],
    ["We toast the job.", "toast"],
  ])("reads %s", (words, kind) => expect(what(words)).toEqual([kind]));
  it("pauses and resumes the same TV, and allows unambiguous pronouns", () => {
    const over = { people: [yuri], table: watching };
    expect(what("I pause the show and ask him what’s been bothering him.", over)).toEqual([
      "pause",
    ]);
    expect(what("I put my arm around him and wait.", over)).toEqual(["comfort"]);
    expect(what("I resume the show.", { ...over, table: { ...watching, paused: true } })).toEqual([
      "resume",
    ]);
    expect(what("I pause the show.")).toBeUndefined();
  });
  it("honours consent, privacy and who the reply is to", () => {
    expect(what("I hug Sal.")).toBeUndefined();
    expect(act("I hug Sal.", "Sal hugs you back.")?.steps[0]?.keys).toEqual(["s"]);
    expect(what("I hug him.")).toBeUndefined();
    expect(what("(To Yuri) I hug him.")).toEqual(["hug"]);
    expect(what("I hug Yuri.", { people: [yuri, { ...fern, name: "Yuri Lee" }] })).toBeUndefined();
    expect(what("I hug Yuri Pastrana.", { people: [yuri, { ...fern, name: "Yuri Lee" }] })).toEqual(
      ["hug"],
    );
    for (const kind of ["doze", "shower"] as const) {
      const routine = { ...yuri, kind, from: 0, day: 8, regular: false, variant: 0 };
      expect(what("I hug Yuri.", { routine })).toBeUndefined();
      expect(what("We all watch TV.", { routine })).toBeUndefined();
    }
    for (const refusal of [
      "Yuri steps back.",
      "Yuri refuses.",
      "“No, thanks.”",
      "Yuri pulls away.",
      "Yuri doesn't hug you back.",
      "“Not tonight.”",
      "Yuri flinches.",
    ])
      expect(act("I hug Yuri.", refusal)).toBeUndefined();
  });
  it("never substitutes the only person present for somebody else or borrows a different guest's consent", () => {
    expect(what("I hug Sid.", { people: [yuri] })).toBeUndefined();
    expect(what("I put my arm around Sid.", { people: [yuri] })).toBeUndefined();
    expect(what("I take a photo of the mattress.")).toBeUndefined();
    expect(act("I let Sid in.", "Sal steps inside.", doorway)).toBeUndefined();
    expect(act("I hug Sal.", "Yuri hugs you back. Sal watches.")).toBeUndefined();
    expect(act("I hug Sal.", "Sal hugs you back. Yuri watches.")?.steps[0]?.keys).toEqual(["s"]);
    expect(act("I switch off the neon cat on the wall.")?.steps[0]?.lamp?.on).toBe(false);
  });
  it("uses only real fixtures, pets and milestones", () => {
    expect(what("We toast the job.", { occasions: ["friends"] })).toBeUndefined();
    expect(what("I water the plants with Yuri.", { room: home })).toBeUndefined();
    expect(what("We play with the dog.")).toBeUndefined();
    expect(what("I turn off the neon cat.", { room: home })).toBeUndefined();
    expect(what("I turn off the neon cat and then I switch it on.")).toEqual(["light"]);
  });
  it("stages sequential tasks, without intercepting familiar two-person actions", () => {
    expect(what("We all cook together, then we eat dinner and I wash the dishes.")).toEqual([
      "cook",
      "dinner",
      "wash",
    ]);
    expect(
      what("I make dinner for everyone, then switch off the neon cat and take a photo."),
    ).toEqual(["dinner", "light", "photo"]);
    expect(
      what("I make us both coffee and sit down with Yuri.", { people: [yuri] }),
    ).toBeUndefined();
    expect(what("I make dinner with Yuri.", { people: [yuri] })).toBeUndefined();
    expect(what("I join Yuri on the couch.")).toBeUndefined();
  });
  it.each([
    "I say “I hug Yuri.”",
    "I tell Sal to hug Yuri.",
    "I think about hugging Yuri.",
    "I wish I could hug Yuri.",
    "Don't switch off the neon cat.",
    "I never hug Yuri.",
    "I call Yuri and ask about a hug.",
    "Would you make us dinner?",
    "I hug an absent friend.",
    "I hug Sal.",
    "I play cards with Sid.",
    "I turn off the television.",
    "I show Yuri a photo.",
    "I take the photo off the wall.",
    "I remember the time I hugged Yuri.",
  ])("leaves this in words: %s", (s) => expect(what(s)).toBeUndefined());
});
