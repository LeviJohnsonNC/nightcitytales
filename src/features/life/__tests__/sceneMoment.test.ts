import { describe, expect, it } from "vitest";
import { gmNotesEventData, readGmNotes, type GmNotes } from "@/engine";
import type { CampaignEvent, Json } from "@/lib/backend";
import { lifeSceneMoment, roomScene } from "../sceneMoment";

const event = (seq: number, type: string, data: Json, summary = ""): CampaignEvent => ({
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
const narration = (notes: GmNotes, seq = 2, at = "o3") =>
  event(
    seq,
    "life_narration",
    {
      at,
      ...gmNotesEventData(notes),
    } as Json,
    "Mama Ishii replies, “Sure.”",
  );

const input = (row: CampaignEvent, events = [row]) => ({
  campaignId: "fixture",
  location: "o3",
  day: 1,
  events,
  narration: row,
  faces: [],
  contacts: [],
  dead: [],
  player: "What else?",
  blocked: false,
  checking: false,
});

describe("saved scene illustration", () => {
  it("keeps a confirmed speaker through follow-up dialogue and reload", () => {
    const row = narration({
      where: "counter",
      view: { at: "o3", speaker: { id: "street@o3", kind: "person" } },
    });
    expect(lifeSceneMoment(input(row)).portrait?.name).toBe("Mama Ishii");
    expect(lifeSceneMoment(structuredClone(input(row))).portrait?.artwork.src).toBe(
      "/images/keepers/street-o3.webp",
    );
  });

  it("can feature a locally confirmed cast member even when the reply uses a pronoun", () => {
    const row = narration({
      where: "counter",
      view: { at: "o3", speaker: { id: "yuri", kind: "contact" } },
    });
    expect(
      lifeSceneMoment({ ...input(row), localPerson: { key: "yuri", name: "Yuri Pastrana" } })
        .portrait?.artwork.src,
    ).toBe("/images/cast/yuri-pastrana.webp");
    expect(lifeSceneMoment(input(row)).portrait).toBeNull();
  });

  it("keeps the place on calls, pending checks, ambiguous attribution and stale scenes", () => {
    const row = narration({
      where: "counter",
      view: { at: "o3", speaker: { id: "street@o3", kind: "person" } },
    });
    expect(lifeSceneMoment({ ...input(row), blocked: true }).portrait).toBeNull();
    expect(lifeSceneMoment({ ...input(row), checking: true }).portrait).toBeNull();
    expect(lifeSceneMoment(input(row, [row, event(3, "travelled", {})])).portrait).toBeNull();
    expect(lifeSceneMoment({ ...input(row), location: "p4" }).portrait).toBeNull();
    const ambiguous = narration({ where: "counter", view: { at: "o3" } });
    expect(
      lifeSceneMoment({ ...input(ambiguous), player: "I ask Mama Ishii" }).portrait,
    ).toBeNull();
  });

  it("labels a known area with the real venue view and rejects another location", () => {
    const row = narration(
      { where: "the rink rail", view: { at: "t10", area: { id: "rail", name: "Rink rail" } } },
      2,
      "t10",
    );
    const scene = roomScene("t10", row);
    expect(scene.title).toBe("Rink rail");
    expect(scene.viewCaption).toMatch(/^View of .*Xanadu/);
    expect(scene.artwork).toEqual(roomScene("t10", undefined).artwork);
    expect(roomScene("o3", row).title).not.toBe("Rink rail");
  });

  it("only illustrates saved single-item transfers tied to the active request", () => {
    const row = narration({ where: "counter" });
    const player = event(1, "player_input", { requestId: "request" });
    const receipt = event(3, "inventory_changed", {
      request_id: "request",
      mode: "take",
      item_id: "braindance_viewer",
      quantity: 1,
    });
    const events = [player, row, receipt];
    expect(lifeSceneMoment(input(row, events)).item).toMatchObject({
      name: "Braindance Viewer",
      role: "Acquired",
      artwork: { src: "/images/gear/braindance_viewer.webp" },
    });
    expect(lifeSceneMoment({ ...input(row, events), checking: true }).item).toBeNull();
    expect(lifeSceneMoment(input(row, [...events, event(4, "player_input", {})])).item).toBeNull();
    expect(
      lifeSceneMoment(
        input(row, [
          player,
          row,
          { ...receipt, data: { ...(receipt.data as object), request_id: "old" } },
        ]),
      ).item,
    ).toBeNull();
  });

  it("reads legacy notes, and drops malformed references without losing the narration", () => {
    expect(readGmNotes({ gm_notes: { where: "counter" } })).toEqual({ where: "counter" });
    expect(
      readGmNotes({
        gm_notes: { where: "counter", view: { at: "o3", speaker: { id: "x", kind: "file" } } },
      }),
    ).toEqual({ where: "counter", view: { at: "o3" } });
  });
});
