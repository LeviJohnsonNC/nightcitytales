import { describe, expect, it } from "vitest";
import { gmNotesEventData, readGmNotes, type GmNotes } from "@/engine";
import { STORIES, storyMission } from "@/engine/stories";
import { HOME_PLANS } from "@/engine/homeRoom/goods";
import { generateJob } from "@/engine/missions/generator";
import type { CampaignEvent, CampaignNpc, Json } from "@/lib/backend";
import { lifeSceneMoment, roomScene } from "../sceneMoment";
import { faceOfContact } from "../alsoHere";
import { portraitOfContact, portraitOfFace } from "../scenePortrait";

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

  it("uses the exact new area painting and rejects another location", () => {
    const row = narration(
      { where: "the rink rail", view: { at: "t10", area: { id: "rail", name: "Rink rail" } } },
      2,
      "t10",
    );
    const scene = roomScene("t10", row);
    expect(scene.title).toBe("Rink rail");
    expect(scene.viewCaption).toBeUndefined();
    expect(scene.artwork?.src).toBe("/images/life-pilot-v1/xanadu-rink-rail.webp");
    expect(roomScene("o3", row).title).not.toBe("Rink rail");
  });

  it("recovers all three pilot venues' qualified area references from older saved scenes", () => {
    for (const [location, where, name, asset] of [
      ["g6", "Club Atlantis, Velvet alcove", "Velvet alcove", "atlantis-velvet-alcove"],
      ["t10", "Xanadu, rink rail", "Rink rail", "xanadu-rink-rail"],
      ["t9", "Woodland Park, Palms courtyard", "Palms courtyard", "woodland-palms-courtyard"],
    ] as const) {
      const row = narration({ where, view: { at: location } }, 2, location);
      expect(roomScene(location, row)).toMatchObject({
        title: name,
        artwork: { src: `/images/life-pilot-v1/${asset}.webp` },
      });
      expect(roomScene("o3", row).title).not.toBe(name);
    }
    // The saved response from the reported scene had a speaker but no area ID.
    const row = narration(
      {
        where: "Club Atlantis, Velvet alcove",
        view: { at: "g6", speaker: { id: "lenora", kind: "person" } },
      },
      2,
      "g6",
    );
    expect(lifeSceneMoment({ ...input(row), location: "g6" }).scene.title).toBe("Velvet alcove");
    expect(
      roomScene("g6", narration({ where: "Club Atlantis, near the Velvet alcove" }, 2, "g6")).title,
    ).toBe("Club Atlantis");
    expect(
      roomScene(
        "g6",
        narration(
          {
            where: "Club Atlantis, Velvet alcove",
            room: { name: "Private room", kind: "den", things: [] },
          },
          2,
          "g6",
        ),
      ).title,
    ).toBe("Private room");
  });

  it("shows the newly entered area before a confirmed speaker, then shows the speaker on follow-up", () => {
    const prior = narration({ where: "Dance floor" }, 1, "g6");
    const notes: GmNotes = {
      where: "Club Atlantis, Velvet alcove",
      view: { at: "g6", speaker: { id: "lenora", kind: "person" } },
    };
    const arrive = { ...narration(notes, 2, "g6"), summary: "Lenora Winn looks up." };
    expect(lifeSceneMoment({ ...input(arrive, [prior, arrive]), location: "g6" })).toMatchObject({
      scene: { title: "Velvet alcove" },
      portrait: null,
    });
    const reply = narration(notes, 3, "g6");
    expect(
      lifeSceneMoment({ ...input(reply, [prior, arrive, reply]), location: "g6" }).portrait,
    ).toMatchObject({
      name: "Lenora Winn",
      artwork: { src: "/images/life-wave-two-v1/venue-g6-lenora-primary.webp" },
    });
    expect(
      roomScene("b1", narration({ where: "The Afterlife, the snug" }, 2, "b1")).artwork?.src,
    ).toBe("/images/life-wave-two-v1/b1-snug.webp");
  });

  it("uses new paintings only for actual financial and job receipts, and rotates old moment sets", () => {
    const row = narration({ where: "counter" }, 2);
    const player = event(1, "player_input", {});
    for (const [receipt, title, id] of [
      [event(3, "life_action", { found: 12, day: 1 }), "Cash gained", "cash-gained-1"],
      [event(3, "downtime_bills", { total: 20 }), "Bills paid", "bills-paid-1"],
      [
        event(3, "job_moved", { job: { missionId: "job", day: 1, taken: true } }),
        "Target recovered",
        "target-recovered-1",
      ],
    ] as const) {
      const state = input(row, [player, row, receipt]);
      expect(lifeSceneMoment(state).scene).toMatchObject({
        title,
        artwork: { src: `/images/life-wave-two-v1/${id}.webp` },
      });
      expect(lifeSceneMoment({ ...state, checking: true }).scene.title).not.toBe(title);
    }
    const plan = event(0, "people_remember", {
      people: {
        memories: [
          {
            id: "plan",
            who: "friend",
            name: "Friend",
            at: "o3",
            day: 1,
            kind: "plan",
            fact: "Meet back here",
          },
        ],
        changes: [],
        warmer: [],
      },
    });
    const completed = event(3, "people_remember", {
      people: { memories: [], changes: [{ id: "plan", how: "kept", day: 1 }], warmer: [] },
    });
    expect(lifeSceneMoment(input(row, [plan, player, row, completed])).scene).toMatchObject({
      title: "Plan completed",
      artwork: { src: "/images/life-wave-two-v1/plan-completed-1.webp" },
    });
    expect(lifeSceneMoment(input(row, [plan, player, row])).scene.title).not.toBe("Plan completed");
    expect(
      lifeSceneMoment({
        ...input(row, [player, row, event(3, "life_action", { repaid: 20 })]),
        day: 2,
      }).scene.artwork?.src,
    ).toBe("/images/life-wave-two-v1/debt-repaid-4.webp");
  });

  it("changes a confirmed walk-on framing without changing the saved identity", () => {
    const walkon = {
      kind: "walkon" as const,
      key: "walkon:noodle-bar-cook",
      subject: "noodle-bar-cook",
      gender: "male" as const,
      label: "Noodle cook",
      name: "Kai",
      face: "noodle-bar-cook-male-older",
    };
    const row = narration({
      where: "counter",
      view: { at: "o3", speaker: { id: "noodle-bar-cook", kind: "walkon" } },
    });
    const state = { ...input(row), faces: [walkon], day: 2 };
    expect(lifeSceneMoment(state).portrait).toMatchObject({
      name: "Kai",
      artwork: { src: "/images/life-wave-five-v1/walkon-noodle-bar-cook-male-older-2.webp" },
    });
    const stranger = narration({
      where: "counter",
      view: { at: "o3", speaker: { id: walkon.subject, kind: "person" } },
    });
    expect(lifeSceneMoment({ ...input(stranger), faces: [walkon] }).portrait).toBeNull();
    expect(lifeSceneMoment({ ...state, day: 1 }).portrait?.artwork.src).toBe(
      "/images/flavor/noodle-bar-cook-male-older.webp",
    );
    expect(lifeSceneMoment({ ...state, checking: true }).portrait).toBeNull();
    const contact = {
      npc_id: "kai",
      name: "Kai",
      status: "alive",
      data: {
        met: { is: "Noodle cook", was: { at: "o3", who: "noodle-bar-cook" }, day: 1 },
        portraitFace: walkon.face,
      },
    } as unknown as CampaignNpc;
    expect(faceOfContact("fixture", contact)).toBe(
      "/images/flavor/noodle-bar-cook-male-older-face.webp",
    );
    expect(portraitOfContact("fixture", contact, 2)?.artwork.src).toBe(
      "/images/life-wave-five-v1/walkon-noodle-bar-cook-male-older-2.webp",
    );
    const { face: savedFace, ...legacyFace } = walkon;
    expect(savedFace).toBe("noodle-bar-cook-male-older");
    expect(portraitOfFace(legacyFace, false, 2)?.artwork.src).toBe(
      "/images/life-wave-five-v1/walkon-noodle-bar-cook-male-2.webp",
    );
  });

  it("selects new turning points only from completed saved job steps and memory outcomes", () => {
    const row = narration({ where: "counter" }, 3);
    const player = event(2, "player_input", {});
    const prior = event(1, "people_remember", {
      people: {
        memories: [
          {
            id: "p",
            who: "friend",
            name: "Friend",
            at: "o3",
            day: 1,
            kind: "promise",
            fact: "Meet by eight",
          },
          {
            id: "d",
            who: "friend",
            name: "Friend",
            at: "o3",
            day: 1,
            kind: "you_owe",
            fact: "Pay them back",
          },
        ],
        changes: [],
        warmer: [],
      },
    });
    const change = (id: string, how: string) =>
      event(4, "people_remember", {
        people: { memories: [], changes: [{ id, how, day: 1 }], warmer: [] },
      });
    const job = (move: Record<string, Json>) =>
      event(4, "job_moved", { job: { missionId: "job", day: 1, ...move } });
    for (const [receipt, title, id] of [
      [change("p", "broken"), "Promise broken", "promise-broken-1"],
      [change("d", "kept"), "Debt settled", "debt-settled-1"],
      [job({ learned: ["eyes"] }), "Lead uncovered", "lead-uncovered-1"],
      [job({ past: ["way"] }), "Obstacle cleared", "obstacle-cleared-1"],
      [job({ lost: true }), "Target lost", "target-lost-1"],
      [job({ ended: "sold" }), "Target sold", "job-sold-1"],
    ] as const) {
      const state = input(row, [prior, player, row, receipt]);
      expect(lifeSceneMoment(state).scene).toMatchObject({
        title,
        artwork: { src: `/images/life-wave-five-v1/${id}.webp` },
      });
      expect(lifeSceneMoment({ ...state, checking: true }).scene.title).not.toBe(title);
      expect(
        lifeSceneMoment(input(row, [prior, player, row, receipt, event(5, "player_input", {})]))
          .scene.title,
      ).not.toBe(title);
    }
    expect(
      lifeSceneMoment(input(row, [prior, player, row, change("p", "raised")])).scene.title,
    ).not.toBe("Promise broken");
    expect(
      lifeSceneMoment(input(row, [prior, player, row, job({ alarm: 1 })])).scene.title,
    ).not.toBe("Obstacle cleared");
    expect(
      lifeSceneMoment({
        ...input(row, [player, row, event(4, "life_action", { found: 12, day: 2 })]),
        day: 2,
      }).scene.artwork?.src,
    ).toBe("/images/life-wave-five-v1/cash-gained-4.webp");
  });

  it("uses the saved lighting for both maintained and ruined workshops", () => {
    const room = {
      name: "Workroom",
      kind: "workshop" as const,
      things: [],
      light: "white" as const,
      state: "kept" as const,
    };
    const row = narration({ where: "Workroom", room });
    expect(roomScene("o3", row)).toMatchObject({
      title: "Workroom",
      viewCaption: "Room illustration",
      artwork: { src: "/images/life-pilot-v1/workshop-white-kept.webp" },
    });
    const ruined = narration({ where: "Workroom", room: { ...room, state: "ruined" } });
    expect(roomScene("o3", ruined)).toMatchObject({
      title: "Workroom",
      viewCaption: "Room illustration",
      artwork: { src: "/images/life-jobs-v2/workshop-white-ruined.webp" },
    });
  });

  it("names the pictured venue when a saved room needs a wider view", () => {
    const area = { id: "service", name: "the washroom and lockers" };
    const row = narration({ where: area.name, view: { at: "a4", area } }, 2, "a4");
    for (const minute of [615, 1200]) {
      const view = roomScene("a4", row, false, minute);
      expect(view.title).toBe("The washroom and lockers");
      expect(view.viewCaption).toBe("View of Cube-A-Rama");
      expect(view.artwork?.src).toBe(roomScene("a4", undefined, false, minute).artwork?.src);
    }
  });

  it("identifies the venue if a precise area painting fails to load", () => {
    const area = { id: "bar", name: "the bar" };
    const row = narration({ where: area.name, view: { at: "a2", area } }, 2, "a2");
    const venue = roomScene("a2", undefined, false, 615);
    const view = roomScene("a2", row, false, 615);
    expect(venue.viewCaption).toBe("Day view");
    expect(view.artwork?.src).not.toBe(venue.artwork?.src);
    expect(view.viewCaption).toBeUndefined();
    expect(view.fallback?.artwork).toEqual(venue.artwork);
    expect(view.fallback?.viewCaption).toBe("View of Chopper’s");
  });

  it("keeps unknown venue speakers anonymous, and changes framing on later days", () => {
    const row = narration(
      { where: "bar", view: { at: "g6", speaker: { id: "gio", kind: "person" } } },
      2,
      "g6",
    );
    const earlier = narration({ where: "bar" }, 1, "g6");
    const scene = { ...input(row, [earlier, row]), location: "g6" };
    expect(lifeSceneMoment(scene).portrait?.name).toBe("Bartender");
    const named = { ...row, summary: "Gio Katz says hello." };
    const known = { ...scene, narration: named, events: [earlier, named] };
    expect(lifeSceneMoment(known).portrait?.name).toBe("Gio Katz");
    const firstName = { ...row, summary: "Gio says hello." };
    expect(
      lifeSceneMoment({ ...scene, narration: firstName, events: [earlier, firstName] }).portrait
        ?.name,
    ).toBe("Gio");

    expect(lifeSceneMoment(known).portrait?.artwork.src).toBe(
      "/images/life-pilot-v1/gio-katz.webp",
    );
    expect(lifeSceneMoment({ ...known, day: 2 }).portrait?.artwork.src).toBe(
      "/images/life-pilot-v1/gio-katz-alternate.webp",
    );
    expect(lifeSceneMoment({ ...known, blocked: true }).portrait).toBeNull();
  });

  it("keeps an authored venue identity on the contact sheet and a later visit", () => {
    const contact = {
      npc_id: "gio",
      name: "Gio Katz",
      status: "alive",
      data: { met: { is: "Bartender", was: { at: "g6", who: "gio" }, day: 1 } },
    } as unknown as CampaignNpc;
    expect(faceOfContact("fixture", contact)).toBe("/images/life-pilot-v1/gio-katz-512.webp");
    expect(faceOfContact("fixture", { ...contact, name: "Gio" })).toBe(
      "/images/life-pilot-v1/gio-katz-512.webp",
    );
    expect(portraitOfContact("fixture", { ...contact, name: "Gio" })?.name).toBe("Gio");

    expect(portraitOfContact("fixture", contact, 2)?.artwork.src).toBe(
      "/images/life-pilot-v1/gio-katz-alternate.webp",
    );
    expect(faceOfContact("fixture", { ...contact, name: "Different Person" })).toBeUndefined();
    expect(portraitOfContact("fixture", { ...contact, status: "dead" })).toBeNull();
  });

  it("only illustrates a completed receipt in the active exchange, never a pending or later one", () => {
    const row = narration({ where: "counter" });
    const player = event(1, "player_input", { requestId: "repair" });
    const receipt = event(3, "downtime_repair", { restoredSp: 3, itemId: "light_armorjack" });
    const events = [player, row, receipt];
    expect(lifeSceneMoment(input(row, events)).scene).toMatchObject({
      title: "Armor repaired",
      viewCaption: "Moment illustration",
      artwork: { src: "/images/life-pilot-v1/repair-1.webp" },
    });
    expect(lifeSceneMoment({ ...input(row, events), checking: true }).scene.title).not.toBe(
      "Armor repaired",
    );
    expect(
      lifeSceneMoment(input(row, [...events, event(4, "player_input", {})])).scene.title,
    ).not.toBe("Armor repaired");
    expect(
      lifeSceneMoment(input(row, [player, row, event(3, "action_refused", {})])).scene.title,
    ).not.toBe("Armor repaired");
  });

  it("recognizes debt, a saved promise and a delivered job, and ignores a bare promise", () => {
    const row = narration({ where: "counter" }, 4);
    const player = event(3, "player_input", { requestId: "turn" });
    const prior = event(1, "people_remember", {
      people: {
        memories: [
          {
            id: "promise",
            who: "friend",
            name: "Friend",
            at: "o3",
            day: 1,
            kind: "promise",
            fact: "Bring the item back",
          },
        ],
        changes: [],
        warmer: [],
      },
    });
    const kept = event(5, "people_remember", {
      people: { memories: [], changes: [{ id: "promise", how: "kept", day: 1 }], warmer: [] },
    });
    expect(lifeSceneMoment(input(row, [prior, player, row, kept])).scene.title).toBe(
      "Promise kept",
    );
    expect(lifeSceneMoment(input(row, [prior, player, row])).scene.title).not.toBe("Promise kept");
    expect(
      lifeSceneMoment(input(row, [player, row, event(5, "life_action", { repaid: 25 })])).scene
        .title,
    ).toBe("Debt repaid");
    expect(
      lifeSceneMoment(
        input(row, [
          player,
          row,
          event(5, "job_moved", { job: { missionId: "job", day: 1, ended: "delivered" } }),
        ]),
      ).scene.title,
    ).toBe("Handoff completed");
    expect(
      lifeSceneMoment(
        input(row, [
          player,
          row,
          event(5, "inventory_changed", {
            request_id: "old",
            item_id: "not_catalogued",
            mode: "give",
            quantity: 1,
          }),
        ]),
      ).scene.title,
    ).not.toBe("Handoff completed");
  });

  it("uses different moment images within an evening and retires them after three", () => {
    const row = narration({ where: "counter" }, 7);
    const player = event(6, "player_input", {});
    const receipts = [1, 2, 3, 8].map((seq) => event(seq, "life_action", { repaid: 5 }));
    const recent = [receipts[0]!, receipts[1]!, player, row, receipts[3]!];
    expect(lifeSceneMoment(input(row, recent)).scene.artwork?.src).toBe(
      "/images/life-pilot-v1/debt-repaid-3.webp",
    );
    expect(
      lifeSceneMoment(
        input(row, [receipts[0]!, receipts[1]!, receipts[2]!, player, row, receipts[3]!]),
      ).scene.title,
    ).not.toBe("Debt repaid");
  });

  it("never depicts the home workbench without a confirmed home location", () => {
    const row = narration(
      {
        where: "workbench",
        view: { at: "p4", area: { id: "home-workbench", name: "Workbench at home" } },
      },
      2,
      "p4",
    );
    expect(roomScene("p4", row).title).not.toBe("Workbench at home");
    expect(roomScene("p4", row, true).artwork?.src).toBe(
      "/images/life-pilot-v1/evergreen-home-workbench.webp",
    );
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

describe("illustrations earned on a job", () => {
  const start = event(1, "player_input", {}, "I take the target.");

  it.each([
    [51, "shard"],
    [65, "braindance"],
    [87, "medical-stock"],
    [118, "flight-recorder"],
    [121, "cyberarm"],
  ] as const)("shows the actual target of job %i only after recovery", (seed, target) => {
    const mission = generateJob(seed);
    const location = mission.offer!.placeKey!;
    const row = narration({ where: "by the door" }, 3, location);
    const move = { missionId: mission.id, day: 1, taken: true };
    const receipt = event(4, "job_moved", { job: move });
    const state = { ...input(row, [start, row, receipt]), mission, location };
    const asset = `/images/life-jobs-v1/recovered-${target}.webp`;
    expect(lifeSceneMoment(state).scene).toMatchObject({
      title: "Target recovered",
      artwork: { src: asset },
      viewCaption: "Moment illustration",
    });
    // A settled roll writes the move before its narration. A direct action writes it after.
    const rolled = { ...state, events: [start, { ...receipt, seq: 2 }, row] };
    expect(lifeSceneMoment(structuredClone(rolled)).scene.artwork?.src).toBe(asset);
    const retaken = { ...state, events: [{ ...receipt, seq: 0 }, start, row, receipt] };
    expect(lifeSceneMoment(retaken).scene.artwork?.src).toContain("target-recovered-2.webp");
    const unknown = structuredClone(mission);
    unknown.retrieval!.open.target = "a future object";
    expect(lifeSceneMoment({ ...state, mission: unknown }).scene.artwork?.src).toContain(
      "target-recovered-1.webp",
    );
    for (const patch of [
      { blocked: true },
      { checking: true },
      { events: [start, row] },
      { events: [start, row, receipt, { ...start, seq: 5 }] },
      { events: [start, row, event(4, "job_moved", { job: { ...move, day: 2 } })] },
      { events: [start, row, event(4, "job_moved", { job: { ...move, missionId: "other" } })] },
      { events: [start, row, event(4, "job_moved", { job: { ...move, taken: false, alarm: 1 } })] },
    ])
      expect(lifeSceneMoment({ ...state, ...patch }).scene.title).not.toBe("Target recovered");
    const away = narration({ where: "at the bar" }, 3, "g6");
    expect(
      lifeSceneMoment({ ...input(away, [start, away, receipt]), mission, location: "g6" }).scene
        .artwork?.src,
    ).not.toBe(asset);
  });

  it("illustrates a direct decision only beside its own saved move", () => {
    const mission = generateJob(51);
    const show = (d: Json, id = mission.id, between: CampaignEvent[] = []) => {
      const row = event(4, "life_narration", d);
      return lifeSceneMoment({
        ...input(row, [
          event(1, "travelled", {}),
          row,
          ...between,
          event(7, "job_moved", { job: { missionId: id, day: 1, ended: "delivered" } }),
        ]),
        mission,
      }).scene.title;
    };
    const data = { at: "o3", decision: "deliver", jobRequest: "deliver-1" };
    expect(show(data)).toBe("Handoff completed");
    expect(show(data, "other")).not.toBe("Handoff completed");
    expect(show(data, mission.id, [event(5, "player_input", {})])).not.toBe("Handoff completed");
    expect(show({ ...data, decision: "leave" })).not.toBe("Handoff completed");
    expect(show({ ...data, jobRequest: "" })).not.toBe("Handoff completed");
  });

  it("uses an authored gain only after that very step, never just on an attempt", () => {
    const mission = storyMission(STORIES[0]!);
    const row = narration({ where: "market" });
    const show = (move: Record<string, Json>) =>
      lifeSceneMoment({
        ...input(row, [
          start,
          row,
          event(3, "story_moved", { story: { missionId: mission.id, day: 1, ...move } }),
        ]),
        mission,
      }).scene.title;
    expect(show({ missed: ["campus.board"] })).not.toBe("Lead uncovered");
    expect(show({ did: ["harrow.meet"] })).not.toBe("Lead uncovered");
    expect(show({ did: ["campus.board"] })).toBe("Lead uncovered");
    expect(show({ did: ["watch.past"] })).toBe("Obstacle cleared");
    expect(STORIES.every((s) => s.steps.some((step) => step.gain))).toBe(true);
  });

  it("keeps a known, local story speaker next to the room unless a check or inspection takes focus", () => {
    const person = STORIES[0]!.people[0]!;
    const face = { ...person, kind: "story" as const, key: person.id };
    const row = narration({
      where: "",
      view: { at: "o3", speaker: { id: person.id, kind: "story" } },
    });
    const scene = { ...input(row, [start, row]), faces: [face] };
    expect(lifeSceneMoment(structuredClone(scene)).storySpeaker?.id).toBe(face.id);
    expect(lifeSceneMoment({ ...scene, faces: [] }).storySpeaker).toBeUndefined();
    expect(lifeSceneMoment({ ...scene, checking: true }).storySpeaker).toBeUndefined();
    expect(lifeSceneMoment({ ...scene, player: "I look around." }).storySpeaker).toBeUndefined();
    expect(
      lifeSceneMoment({ ...scene, events: [...scene.events, event(4, "travelled", {})] })
        .storySpeaker,
    ).toBeUndefined();
  });

  it("reserves Lead uncovered for a story hint, never an arbitrary completed step", () => {
    const row = narration({ where: "market" });
    const title = (move: Record<string, Json>) =>
      lifeSceneMoment(
        input(row, [
          start,
          row,
          event(3, "story_moved", { story: { missionId: "story", day: 1, ...move } }),
        ]),
      ).scene.title;
    expect(title({ did: ["help"] })).not.toBe("Lead uncovered");
    expect(title({ hinted: ["next"] })).toBe("Lead uncovered");
    expect(title({ hinted: ["next"], ended: "quit" })).toBe("Job abandoned");
  });
});

describe("street, travel and hour illustrations", () => {
  it("uses the local meaning of a cemetery, a loading dock and a named shelter", () => {
    const see = (place: string, where: string, minute = 660) =>
      roomScene(place, narration({ where }, 2, place), false, minute);
    expect(see("i1", "in the cemetery among the tents").artwork?.src).toContain("i1-day");
    expect(see("i1", "back in the graveyard").artwork?.src).toContain("i1-day");
    expect(see("i1", "the park", 1320).artwork?.src).toContain("park-night");
    expect(see("i10", "on the dock").artwork?.src).toContain("i10-day");
    expect(see("i10", "by the dock beside the crates").artwork?.src).toContain("i10-day");
    expect(see("i10", "on the waterfront").artwork?.src).toContain("waterfront-day");
    expect(see("l4", "inside the Underground")).toMatchObject({
      artwork: { src: "/images/life-jobs-v1/l4-night.webp" },
      viewCaption: "Sheltered view",
    });
    expect(see("q4", "inside Seral Grove").viewCaption).toBe("Sheltered view");
    expect(see("l4", "inside the maintenance office").artwork?.src).not.toContain("l4-night");
    expect(see("x6", "inside Doc Moss’s Greenhouse").artwork?.src).toContain("x6-day");
    expect(see("x6", "inside the greenhouse", 1240).artwork?.src).toContain("x6-night");
    expect(see("x5", "inside the mall").artwork?.src).toContain("x5-day");
    expect(see("x5", "inside a storage office").artwork?.src).not.toContain("x5-day");
  });

  it("matches the player's named apartment, even when a later turn just carries the room", () => {
    const homePicture = "data:image/jpeg;base64,test";
    const see = (name: string, carry = false) => {
      const first = narration({ where: name, room: { name, kind: "flat", things: [] } });
      const next = narration({ where: "" }, 3);
      const which = carry ? input(next, [first, next]) : input(first);
      return lifeSceneMoment({ ...which, atHome: true, residents: ["Zero"], homePicture }).scene;
    };
    expect(see("Zero’s container")).toMatchObject({
      title: "Zero’s container",
      viewCaption: "Your place",
      artwork: { src: homePicture },
    });
    expect(see("Zero's container", true).artwork?.src).toBe(homePicture);
    expect(see("Your apartment").artwork?.src).toBe(homePicture);
    for (const { name } of Object.values(HOME_PLANS)) {
      expect(see("Zero’s " + name).artwork?.src, name).toBe(homePicture);
      expect(see("Sal’s " + name).artwork?.src, name).not.toBe(homePicture);
    }
    expect(see("Sal’s apartment").artwork?.src).not.toBe(homePicture);
    expect(see("Container lane").artwork?.src).not.toBe(homePicture);
    expect(see("The back office").artwork?.src).not.toBe(homePicture);
    const example = lifeSceneMoment({
      ...input(narration({ where: "Home" })),
      atHome: true,
      homePicture: "/images/homes/container.webp",
    });
    expect(example.scene.viewCaption).toBe("Example layout");
  });
  it("keeps a saved home photo off confirmed outdoor, arrival and named room views", () => {
    const location = "t9";
    const homePicture = "data:image/webp;base64,localhost";
    const see = (where: string, earlier: CampaignEvent[] = []) => {
      const row = narration({ where }, 3, location);
      return lifeSceneMoment({
        ...input(row, [...earlier, row]),
        location,
        minute: 660,
        atHome: true,
        homePicture,
      }).scene;
    };
    expect(see("").artwork?.src).toBe(homePicture);
    expect(see("on the rooftop").artwork?.src).toContain("rooftop-day");
    expect(see("Palms courtyard").artwork?.src).toContain("palms-courtyard-day");
    expect(
      see("by the rail", [narration({ where: "on the rooftop" }, 1, location)]).artwork?.src,
    ).toContain("rooftop-day");
    const trip = event(1, "travelled", { from: "g6", to: location, minutes: 23, mode: "by cab" });
    expect(see("", [trip]).artwork?.src).toMatch(/-cab-day-[123]\.webp$/);
    expect(see("", [trip, event(2, "player_input", {})]).artwork?.src).toBe(homePicture);
  });
  it("responds to the clock and confirmed outdoor location, with a qualified district view", () => {
    const street = narration({ where: "Street outside Camden Court" }, 2, "a1");
    const alley = narration({ where: "the alley behind Camden Court" }, 2, "a1");
    expect(roomScene("a1", street, false, 660)).toMatchObject({
      precision: "district",
      artwork: { src: "/images/life-refresh-v1/little-europe-street-day.webp" },
      viewCaption: "Street illustration · Little Europe",
    });
    expect(roomScene("a1", alley, false, 1320)).toMatchObject({
      artwork: { src: "/images/life-wave-six-v1/little-europe-alley-night.webp" },
      viewCaption: "Alley illustration · Little Europe",
    });
    expect(
      roomScene("a1", narration({ where: "near the street door" }, 2, "a1"), false, 660),
    ).toMatchObject({ artwork: { src: "/images/life-wave-six-v1/a1-camden-court-day.webp" } });
    expect(roomScene("a1", undefined, false, 1320)).toMatchObject({
      artwork: { src: "/images/life-wave-six-v1/a1-camden-court-night.webp" },
      viewCaption: "Night view",
    });
    expect(roomScene("a1", street, false, 1320).artwork?.src).toContain(
      "little-europe-street-night",
    );
    expect(roomScene("little_europe", undefined, false, 660).artwork?.src).toContain(
      "little-europe-street-day",
    );
    expect(
      roomScene("a1", narration({ where: "the alley" }, 2, "g6"), false, 660).artwork?.src,
    ).toContain("a1-camden-court-day");
  });

  it("retains precise area and speaker selection with a time-aware fallback", () => {
    const row = narration(
      {
        where: "the Palms courtyard",
        view: { at: "t9", area: { id: "courtyard", name: "Palms courtyard" } },
      },
      2,
      "t9",
    );
    expect(roomScene("t9", row, false, 660).artwork?.src).toBe(
      "/images/life-outdoor-v1/palms-courtyard-day.webp",
    );
    expect(roomScene("t9", row, false, 1320).artwork?.src).toBe(
      "/images/life-outdoor-v1/palms-courtyard-night.webp",
    );
    const speaker = narration({
      where: "the counter",
      view: { at: "o3", speaker: { id: "street@o3", kind: "person" } },
    });
    expect(lifeSceneMoment({ ...input(speaker), minute: 1320 }).portrait?.name).toBe("Mama Ishii");
  });

  it("keeps the local view when the street is only visible through a window", () => {
    for (const where of [
      "inside the lobby, by a window overlooking the alley",
      "looking outside at the street",
      "alley-facing window",
      "at the street door",
      "the road below, through the lobby window",
    ]) {
      expect(roomScene("a1", narration({ where }, 2, "a1"), false, 660)).toMatchObject({
        precision: "place",
        artwork: { src: "/images/life-wave-six-v1/a1-camden-court-day.webp" },
      });
    }
    expect(
      roomScene(
        "a1",
        narration({ where: "just outside Camden Court by the queue" }, 2, "a1"),
        false,
        660,
      ),
    ).toMatchObject({ artwork: { src: "/images/life-refresh-v1/little-europe-street-day.webp" } });
    expect(
      roomScene("g6", narration({ where: "outside the club by the queue" }, 2, "g6"), false, 1320)
        .artwork?.src,
    ).toBe("/images/life-wave-six-v1/the-glen-street-night.webp");
  });

  it("retires the street when a saved turn establishes that the player is back inside", () => {
    const street = narration({ where: "on the sidewalk outside Camden Court" }, 1, "a1");
    const lobby = narration(
      { where: "inside the lobby, by a window overlooking the alley" },
      2,
      "a1",
    );
    const next = narration({ where: "by the window" }, 3, "a1");
    const state = { ...input(next, [street, lobby, next]), location: "a1", minute: 660 };
    expect(lifeSceneMoment(state).scene.artwork?.src).toBe(
      "/images/life-wave-six-v1/a1-camden-court-day.webp",
    );
    const room = narration(
      {
        where: "inside the clinic by a street-facing window",
        room: {
          name: "Ruined clinic",
          kind: "clinic",
          light: "white",
          state: "ruined",
          things: [],
        },
      },
      2,
      "little_europe",
    );
    expect(roomScene("little_europe", room, false, 660)).toMatchObject({
      title: "Ruined clinic",
      viewCaption: "Room illustration",
      artwork: { src: "/images/life-jobs-v2/clinic-white-ruined.webp" },
    });
  });

  it("uses the confirmed ground and hour when an exact venue view would show the wrong setting", () => {
    for (const [where, ground] of [
      ["on the rooftop", "rooftop"],
      ["in the parking lot", "lot"],
      ["on the waterfront", "waterfront"],
      ["in the street market", "market"],
      ["in the park", "park"],
      ["among the containers", "containers"],
      ["in the camp", "camp"],
    ] as const) {
      const row = narration({ where }, 2, "a1");
      expect(roomScene("a1", row, false, 660).artwork?.src).toBe(
        `/images/life-outdoor-v1/${ground}-day.webp`,
      );
      expect(roomScene("a1", row, false, 1320).artwork?.src).toBe(
        `/images/life-outdoor-v1/${ground}-night.webp`,
      );
    }
    expect(
      roomScene("g6", narration({ where: "the alley behind Club Atlantis" }, 2, "g6"), false, 1320),
    ).toMatchObject({
      artwork: { src: "/images/life-outdoor-v1/alley-night.webp" },
      viewCaption: "Alley illustration",
    });
    expect(roomScene("q4", undefined, false, 660)).toMatchObject({
      artwork: { src: "/images/life-wave-six-v1/q4-seral-grove-night.webp" },
      viewCaption: "Sheltered view",
    });
  });

  it("keeps the exact outdoor area when its light changes or the next reply omits its name", () => {
    const courtyard = narration({ where: "Woodland Park, Palms courtyard" }, 2, "t9");
    const look = narration({ where: "beside the bench" }, 4, "t9");
    const state = {
      ...input(look, [courtyard, event(3, "player_input", {}), look]),
      location: "t9",
    };
    expect(lifeSceneMoment({ ...state, minute: 1079 }).scene).toMatchObject({
      title: "Palms courtyard",
      artwork: { src: "/images/life-outdoor-v1/palms-courtyard-day.webp" },
    });
    expect(lifeSceneMoment({ ...state, minute: 1080 }).scene).toMatchObject({
      title: "Palms courtyard",
      artwork: { src: "/images/life-outdoor-v1/palms-courtyard-night.webp" },
    });

    const stoop = narration({ where: "Front stoop" }, 2, "t9");
    expect(roomScene("t9", stoop, false, 660).artwork?.src).toBe(
      "/images/life-outdoor-v1/woodland-front-stoop-day.webp",
    );
    expect(roomScene("t9", stoop, false, 1320).artwork?.src).toBe(
      "/images/life-outdoor-v1/woodland-front-stoop-night.webp",
    );
    const stall = narration(
      {
        where: "hardware counter",
        view: { at: "o3", area: { id: "mamas-stall", name: "Mama’s stall" } },
      },
      2,
      "o3",
    );
    expect(roomScene("o3", stall, false, 660).artwork?.src).toBe(
      "/images/life-outdoor-v1/mamas-stall-day.webp",
    );
    expect(roomScene("o3", stall, false, 1320).artwork?.src).toBe(
      "/images/life-pilot-v1/ganymede-mamas-stall.webp",
    );
  });

  it("uses the actual arrival region and recorded travel mode until the next action or boundary", () => {
    const row = narration({ where: "the front entrance" }, 3, "a1");
    const trip = (mode: string, to = "a1") =>
      event(2, "travelled", {
        from: "b1",
        to,
        minutes: 17,
        mode,
      });
    for (const [mode, hour, minute] of [
      ["on foot", "day", 660],
      ["by cab", "night", 1320],
    ] as const) {
      const arrival = trip(mode);
      const state = { ...input(row, [arrival, row]), location: "a1", minute };
      const art = lifeSceneMoment(state).scene;
      expect(art.artwork?.src).toMatch(
        new RegExp(`island-${mode === "on foot" ? "foot" : "cab"}-${hour}-[123]\\.webp`),
      );
      expect(art.title).toBe("Camden Court");
      expect(art.viewCaption).toContain(mode);
      expect(lifeSceneMoment({ ...state, narration: undefined }).scene.artwork?.src).toBe(
        art.artwork?.src,
      );
      expect(lifeSceneMoment(structuredClone(state)).scene.artwork?.src).toBe(art.artwork?.src);
      for (const type of ["player_input", "day_began", "neighborhood_action"]) {
        expect(
          lifeSceneMoment({ ...state, events: [...state.events, event(4, type, {})] }).scene.artwork
            ?.src,
        ).toContain(`a1-camden-court-${hour}`);
      }
    }
    const defaultTrip = event(2, "travelled", { from: "b1", to: "a1", minutes: 17 });
    expect(
      lifeSceneMoment({ ...input(row, [defaultTrip, row]), location: "a1", minute: 1320 }).scene
        .artwork?.src,
    ).toMatch(/island-cab-night-[123]/);
    for (const bad of [
      trip("by roadbike"),
      trip("by cab", "g6"),
      event(2, "travelled", { from: "a1", to: "a1", minutes: 0, mode: "on foot" }),
    ]) {
      expect(
        lifeSceneMoment({ ...input(row, [bad, row]), location: "a1", minute: 660 }).scene.artwork
          ?.src,
      ).toContain("a1-camden-court-day");
    }
    const specific = narration(
      {
        where: "the Velvet alcove",
        view: { at: "g6", area: { id: "alcove", name: "Velvet alcove" } },
      },
      3,
      "g6",
    );
    const resolved = lifeSceneMoment({
      ...input(specific, [trip("by cab", "g6"), specific]),
      location: "g6",
      minute: 1320,
    });
    expect(resolved.scene.artwork?.src).toBe("/images/life-pilot-v1/atlantis-velvet-alcove.webp");
  });

  it("selects new completed receipts and rotates prior major outcomes on even days", () => {
    const row = narration({ where: "counter" }, 3);
    const start = event(2, "player_input", {});
    for (const [move, title, id] of [
      [{ ended: "quit" }, "Job abandoned", "job-quit-1"],
      [{ settled: true }, "Complication resolved", "complication-settled-1"],
      [{ lost: true }, "Target lost", "target-lost-4"],
      [{ ended: "sold" }, "Target sold", "job-sold-4"],
    ] as const) {
      const receipt = event(4, "job_moved", { job: { missionId: "job", day: 2, ...move } });
      const state = { ...input(row, [start, row, receipt]), day: 2, minute: 660 };
      expect(lifeSceneMoment(state).scene).toMatchObject({
        title,
        artwork: { src: `/images/life-wave-six-v1/${id}.webp` },
      });
      expect(lifeSceneMoment({ ...state, checking: true }).scene.title).not.toBe(title);
      expect(
        lifeSceneMoment({ ...state, events: [...state.events, event(5, "player_input", {})] }).scene
          .title,
      ).not.toBe(title);
    }
  });
});

describe("room continuity", () => {
  const alcove = "/images/life-pilot-v1/atlantis-velvet-alcove.webp";
  const lenora = { id: "lenora", kind: "person" } as const;
  const arrived = narration({ where: "Club Atlantis, Velvet alcove" }, 1, "g6");
  const dialogue = (seq: number) => ({
    ...narration({ where: "by the crescent seat", view: { at: "g6", speaker: lenora } }, seq, "g6"),
    summary: "Lenora Winn says, “The paper fish keep the place company.”",
  });
  const scene = (row: CampaignEvent, events: CampaignEvent[], player?: string) =>
    lifeSceneMoment({
      ...input(row, events),
      location: "g6",
      minute: 1320,
      player: player ?? null,
    });

  it("keeps the alcove under a conversation and restores it for observations even with incidental speech", () => {
    const ask = event(2, "player_input", {}, "I ask Lenora about the paper fish.");
    const reply = dialogue(3);
    const throughReply = [arrived, ask, reply];
    expect(scene(reply, throughReply, ask.summary ?? "").portrait?.name).toBe("Lenora Winn");
    expect(scene(reply, throughReply).scene.artwork?.src).toBe(alcove);

    const look = event(4, "player_input", {}, "I look out the window.");
    const next = narration(
      { where: "by the window overlooking the alley", view: { at: "g6", speaker: lenora } },
      5,
      "g6",
    );
    expect(scene(reply, [...throughReply, look])).toMatchObject({
      scene: { artwork: { src: alcove } },
      portrait: null,
    });
    for (const words of [
      "I look out the window.",
      "I take a look around.",
      "I scan the room.",
      "What can I see?",
    ]) {
      expect(scene(next, [...throughReply, look, next], words)).toMatchObject({
        scene: { artwork: { src: alcove } },
        portrait: null,
      });
    }

    const noNotes = event(6, "life_narration", { at: "g6" }, "The lights ripple in the glass.");
    const events = [...throughReply, look, next, noNotes];
    expect(scene(noNotes, structuredClone(events))).toMatchObject({
      scene: { artwork: { src: alcove } },
      portrait: null,
    });
    const again = dialogue(8);
    expect(
      scene(again, [...events, event(7, "player_input", {}), again], "I ask Lenora to look around.")
        .portrait?.name,
    ).toBe("Lenora Winn");
  });

  it("replaces the room on confirmed area changes and departures, including re-entry to the same venue", () => {
    const floor = narration(
      {
        where: "the edge of the crowd",
        view: { at: "g6", area: { id: "floor", name: "Dance floor" } },
      },
      2,
      "g6",
    );
    const vague = narration({ where: "by the crowd" }, 3, "g6");
    expect(scene(vague, [arrived, floor, vague]).scene.artwork?.src).toContain(
      "atlantis-dance-floor",
    );

    const outside = narration({ where: "on the street outside Club Atlantis" }, 2, "g6");
    const next = narration({ where: "by a lamppost" }, 3, "g6");
    expect(scene(next, [arrived, outside, next]).scene.artwork?.src).toContain(
      "the-glen-street-night",
    );

    const genericArea = narration(
      {
        where: "the entrance",
        view: { at: "g6", area: { id: "unillustrated-entrance", name: "Entrance" } },
      },
      2,
      "g6",
    );
    expect(scene(vague, [arrived, genericArea, vague]).scene).toMatchObject({
      title: "Entrance",
      artwork: { src: "/images/places/club-atlantis.webp" },
    });
    for (const boundary of [
      event(2, "travelled", { from: "g6", to: "g11" }),
      event(2, "moved_house", {}),
      event(2, "life_fight_settled", { day: 1, marks: { at: "g6", stayed: false } }),
    ]) {
      expect(scene(vague, [arrived, boundary, vague]).scene.title).toBe("Club Atlantis");
    }
    expect(
      scene({ ...vague, seq: 4 }, [
        arrived,
        event(2, "travelled", { from: "g6", to: "g11" }),
        event(3, "travelled", { from: "g11", to: "g6" }),
        { ...vague, seq: 4 },
      ]).scene.title,
    ).toBe("Club Atlantis");
  });

  it("keeps the room through interruptions where the player stayed", () => {
    for (const interruption of [
      event(2, "travelled", { from: "g6", to: "g6", minutes: 0 }),
      event(2, "agent_call_ended", {}),
      event(2, "day_began", {}),
      event(2, "rested", {}),
      event(2, "life_fight_settled", { day: 1, marks: { at: "g6", stayed: true } }),
    ]) {
      expect(scene(arrived, [arrived, interruption])).toMatchObject({
        scene: { artwork: { src: alcove } },
        portrait: null,
      });
    }
  });
});
