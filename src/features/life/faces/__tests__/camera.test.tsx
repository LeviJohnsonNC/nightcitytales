import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { gmNotesEventData, type GmNotes } from "@/engine";
import type { CampaignEvent, CampaignNpc, Json } from "@/lib/backend";
import { stableKey } from "@/engine/mission";
import { sceneFaces } from "../../sceneFaceModel";
import { SceneHero } from "../../SceneHero";
import { sceneArt } from "../../sceneArt";
import { conversationShot } from "../shot";
import { lifeSceneMoment, roomScene } from "../../sceneMoment";
import { faceOfContact } from "../../alsoHere";
import { pilotPerson } from "../../scenePilot";
import { portraitOfCastName, portraitOfContact, speakingPortrait } from "../../scenePortrait";

const row = (seq: number, type: string, data: Json, summary = ""): CampaignEvent => ({
  seq,
  type,
  data,
  summary,
  id: String(seq),
  campaign_id: "fixture",
  created_at: "",
  beat_id: null,
  roll: null,
});
const bar = (
  seq: number,
  speaker: NonNullable<GmNotes["view"]>["speaker"],
  summary = "The bartender answers.",
) =>
  row(
    seq,
    "life_narration",
    {
      at: "g6",
      ...gmNotesEventData({
        where: "Downstairs bar",
        view: { at: "g6", ...(speaker && { speaker }) },
      }),
    } as Json,
    summary,
  );
const earlier = bar(1, undefined);
const player = row(2, "player_input", { requestId: "turn" }, "What’s the story?");
const gio = bar(3, { id: "gio", kind: "person" });
const state = (
  narration = gio,
  events = [earlier, player, narration],
): Parameters<typeof lifeSceneMoment>[0] => ({
  campaignId: "fixture",
  location: "g6",
  day: 1,
  minute: 1315,
  narration,
  events,
  contacts: [],
  dead: [],
  faces: [],
  player: player.summary,
  blocked: false,
  checking: false,
});
const met = {
  npc_id: "gio",
  name: "Gio",
  status: "alive",
  data: { met: { is: "Bartender", was: { at: "g6", who: "gio" }, day: 1 } },
} as unknown as CampaignNpc;

describe("the conversation camera", () => {
  it("prints the venue just once on an illustrated room while keeping the clock", () => {
    const scene = roomScene("g6", earlier, false, 1315);
    const markup = renderToStaticMarkup(
      <SceneHero illustrated locationKey="g6" clock={{ day: 1, minute: 1315 }} scene={scene} />,
    );
    const words = markup.replace(/<[^>]+>/g, " ");
    expect(words.match(/Club Atlantis/g)).toHaveLength(1);
    expect(words).toContain("Downstairs bar");
    expect(words).toContain("9:55 PM");
  });

  it("shows only the name the player earned, including in the expand control", () => {
    for (const [words, label] of [
      ["He answers.", "Bartender"],
      ["Gio answers.", "Gio"],
      ["Gio Katz answers.", "Gio Katz"],
    ] as const) {
      const shot = lifeSceneMoment(state({ ...gio, summary: words }));
      expect(shot.portrait?.name).toBe(label);
      const html = renderToStaticMarkup(
        <SceneHero illustrated locationKey="g6" clock={{ day: 1, minute: 1315 }} {...shot} />,
      );
      expect(html).toContain('alt="' + label + '"');
      expect(html).toContain('aria-label="Expand image of ' + label + '"');
      if (label !== "Gio Katz") expect(html).not.toContain("Katz");
      if (label === "Bartender") expect(html).not.toContain("Gio");
    }
  });

  it("establishes a new room before dialogue and releases the camera for decisions and departures", () => {
    const base = state();
    expect(lifeSceneMoment(base).portrait).toMatchObject({ name: "Bartender", role: "Here" });
    for (const change of [
      { blocked: true },
      { checking: true },
      { events: [player, gio] },
      { location: "t10" },
      { player: "I look around the bar." },
      { player: "I study the room." },
      ...["player_input", "travelled", "agent_call_ended", "encounter_started", "day_began"].map(
        (type) => ({ events: [...base.events, row(4, type, {})] }),
      ),
    ])
      expect(lifeSceneMoment({ ...base, ...change })).toMatchObject({ portrait: null, item: null });
    const acquired = row(4, "inventory_changed", {
      mode: "take",
      request_id: "turn",
      item_id: "braindance_viewer",
      quantity: 1,
    });
    expect(lifeSceneMoment(state(gio, [...base.events, acquired]))).toMatchObject({
      portrait: null,
      item: { role: "Acquired" },
    });
    expect(
      lifeSceneMoment(state(gio, [...base.events, row(4, "downtime_bills", { total: 20 })])),
    ).toMatchObject({ portrait: null, scene: { title: "Bills paid" } });
  });
  it("never upgrades prose, another venue, a dead contact or a missing contact to a local speaker", () => {
    const contact = state(bar(3, { id: "gio", kind: "contact" }));
    expect(lifeSceneMoment({ ...contact, contacts: [met] }).portrait?.name).toBe("Gio");
    expect(lifeSceneMoment(contact).portrait).toBeNull();
    expect(
      lifeSceneMoment({ ...contact, contacts: [{ ...met, status: "dead" }] }).portrait,
    ).toBeNull();
    expect(
      lifeSceneMoment(state(bar(3, undefined, "“Gio Katz,” somebody says."))).portrait,
    ).toBeNull();
    expect(lifeSceneMoment(state(bar(3, { id: "olin", kind: "person" }))).portrait).toBeNull();
    const options = [pilotPerson("g6", "gio")!, pilotPerson("g6", "tavi")!];
    expect(
      speakingPortrait(
        options,
        "I ask Gio Katz and Tavi Yoo.",
        "Gio Katz says, “Yes.” Tavi Yoo answers, “No.”",
      ),
    ).toBeNull();
    expect(
      portraitOfContact("fixture", {
        ...met,
        data: { met: { is: "Bartender", was: { at: "t10", who: "gio" }, day: 1 } },
      }),
    ).toBeNull();
  });
  it("keeps all ten identities on their own alternating frame and stable contact picture", () => {
    const files = new Set<string>();
    for (const [at, ids] of Object.entries({
      g6: ["gio", "tavi", "lenora"],
      t10: ["merle", "olin", "winnie", "zuzu"],
      t9: ["harlan", "ayu", "inez"],
    })) {
      for (const who of ids) {
        const first = pilotPerson(at, who)!;
        const contact = {
          ...met,
          npc_id: who,
          name: first.name,
          data: { met: { is: first.role, was: { at, who }, day: 1 } },
        };
        const second = pilotPerson(at, who, 2)!;
        expect(faceOfContact("fixture", contact)).toBe(
          first.artwork.src.replace(".webp", "-512.webp"),
        );
        expect(portraitOfContact("fixture", contact, 2)).toEqual(second);
        expect(pilotPerson(at, who, 3)).toEqual(first);
        files.add(first.artwork.src);
        files.add(second.artwork.src);
      }
    }
    expect(files.size).toBe(20);
  });
});

describe("silent takes", () => {
  function local(at: string, who: string, where: string, minute = 1315) {
    const event = row(1, "life_narration", {
      at,
      ...gmNotesEventData({ where, view: { at } }),
    } as Json);
    return conversationShot(
      pilotPerson(at, who)!,
      at,
      { day: 1, minute },
      roomScene(at, event, false, minute),
      sceneArt(at),
    );
  }
  it("matches a precise sitting, its surroundings and the game's clock", () => {
    expect(local("g6", "gio", "Downstairs bar").take).toMatch(/\/gio\.webm$/);
    expect(local("t10", "merle", "Rink rail").take).toMatch(/\/merle\.webm$/);
    expect(local("t9", "harlan", "Front stoop", 710).take).toMatch(/\/harlan-day\.webm$/);
    expect(local("t9", "harlan", "Front stoop").take).toMatch(/\/harlan\.webm$/);
    expect(local("g6", "gio", "Dance floor").take).toBeNull();
    expect(local("t10", "merle", "Rinkside bar").take).toMatch(/\/merle\.webm$/);
    expect(local("t10", "merle", "Padded booth").take).toBeNull();
    expect(local("t10", "zuzu", "Padded booth").take).toMatch(/\/zuzu\.webm$/);
    expect(local("t10", "olin", "Rink rail").take).toBeNull();
    expect(local("t10", "winnie", "Rinkside bar").take).toBeNull();
    expect(local("t9", "harlan", "Burning Bright Bodega").take).toBeNull();
    expect(local("g6", "gio", "Street outside the club").take).toBeNull();
  });
  it("keeps a name-only attribution static even when a guest shares a directory name", () => {
    const name = "Kit Mwangi";
    const summary = "Kit Mwangi answers, “A minute.”";
    const old = row(3, "life_narration", { at: "g6" }, summary);
    const input = {
      ...state(old),
      player: "I ask Kit Mwangi to wait.",
      faces: sceneFaces({ text: summary, walkOns: [], present: [name], people: [] }),
    };
    const select = (key: string) =>
      lifeSceneMoment({ ...input, localPerson: { name, key } }).portrait;
    const confirmed = select(stableKey(name));
    expect(confirmed?.castId).toBe("kit-mwangi");
    expect(select("met_kit_mwangi")?.artwork).toEqual(confirmed?.artwork);
    expect(select("met_kit_mwangi")?.castId).toBeUndefined();
    expect(lifeSceneMoment(input).portrait?.castId).toBeUndefined();
  });
  it("keeps an optical closeup on the right identity even when display names collide", () => {
    const cast = { ...met, name: "Ilsa Bräun", npc_id: "ilsa-braun", data: {} };
    const base = sceneArt("g6");
    const select = (id: string) =>
      conversationShot(
        portraitOfContact("local", { ...cast, npc_id: id })!,
        "g6",
        { day: 1, minute: 1315 },
        base,
        base,
      ).take;
    expect(select("ilsa-braun")).toMatch(/\/ilsa\.webm$/);
    expect(select("another-id")).toBeNull();
  });
  it.each([
    ["kit-mwangi", "Kit Mwangi", "kit"],
    ["ilsa-braun", "Ilsa Bräun", "ilsa"],
    ["marcus-tally-oyelaran", 'Marcus "Tally" Oyelaran', "tally"],
    ["dinh-bao-tran", "Dinh Bao Tran", "dinh"],
    ["rosalind-achebe", "Rosalind Achebe", "rosalind"],
    ["yuri-pastrana", "Yuri Pastrana", "yuri"],
    ["dr-ana-srenson", "Dr. Ana Sørenson", "ana"],
    ["boro-two-thumbs-kalinic", 'Boro "Two-Thumbs" Kalinić', "boro"],
    ["meiling-zhou", "Meiling Zhou", "meiling"],
    ["reg-amankwah", "Reg Amankwah", "reg"],
    ["dr-halvor-ness", "Dr. Halvor Ness", "ness"],
    ["priya-raghunathan", "Priya Raghunathan", "priya"],
  ])(
    "follows %s around the portrait rotation but never gives the take to a namesake",
    (key, name, file) => {
      const base = sceneArt("t10");
      for (const day of [1, 2, 3, 4]) {
        const person = { ...met, name, npc_id: key, data: {} };
        const select = (id: string) =>
          conversationShot(
            portraitOfContact("local", { ...person, npc_id: id }, day)!,
            "t10",
            { day, minute: 740 },
            base,
            base,
          );
        const expected = file + (day === 2 || day === 3 ? "-" + day : "");
        expect(select(key).take).toBe("/images/faces-of-night-city/" + expected + ".webm");
        expect(select(stableKey(name)).take).toBe(select(key).take);
        expect(portraitOfCastName(name, day, stableKey(name))?.castId).toBe(key);
        expect(portraitOfCastName(name, day, "another-id")?.castId).toBeUndefined();
        expect(select("met_" + key).take).toBeNull();
      }
    },
  );
  it("keeps another room, an unknown painting and a returned contact elsewhere static", () => {
    const base = sceneArt("g6");
    const choose = (portrait: NonNullable<ReturnType<typeof pilotPerson>>, scene = base) =>
      conversationShot(portrait, "g6", { day: 1, minute: 1250 }, scene, base).take;
    const sitter = pilotPerson("g6", "gio")!;
    expect(choose(sitter)).toMatch(/\/gio\.webm$/);
    expect(
      choose({ ...sitter, artwork: { src: "/images/unfamiliar.webp", srcSet: "" } }),
    ).toBeNull();
    expect(choose(pilotPerson("t9", "harlan")!)).toBeNull();
    expect(choose(sitter, { ...base, viewCaption: "Room illustration" })).toBeNull();
  });
});
