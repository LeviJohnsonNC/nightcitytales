import { describe, expect, it } from "vitest";
import {
  DISTRICTS,
  LEDGER_EVENTS,
  MAX_SIGNALS,
  NIGHT_AT_THE_OPERA,
  advance,
  districtProfile,
  generateJob,
  getBeat,
  getDistrict,
  holdPlacedEventData,
  jobFile,
  openTheJob,
  peopleAtHaunts,
  positionKey,
  runtimeAtBeat,
  shopStock,
  shopsAt,
  startMission,
  startingState,
  type LifeSituation,
} from "@/engine";
import { operaApproaches } from "@/engine/missions/nightAtTheOpera";
import { freshDb } from "@/features/life/__tests__/lifeTurnHarness";
import { hauntPeople } from "@/features/life/lifeModel";
import type { CampaignEvent, CampaignNpc } from "@/lib/backend";
import { campaignAtlas, type MapCampaign } from "../campaignAtlas";
import { activeLayers, type Layer } from "../mapLayers";
import { mapJob } from "../mapJob";
import {
  coverageOf,
  districtSecurity,
  fieldHeight,
  fieldWidth,
  fieldMatrix,
  securityField,
} from "../mapSecurity";
import { atAddress, cameraView } from "../scene/camera";
import { placeOnMap } from "../mapWarp";

function make(): MapCampaign {
  const { campaign, character, events, npcs } = freshDb({ location: "s1" });
  return {
    campaign,
    character,
    events,
    npcs,
    places: {},
    neighborhood: {},
    memories: [],
    dead: [],
  };
}
function view(bundle: MapCampaign, ...on: Layer[]) {
  return activeLayers(campaignAtlas(bundle).layers(), on);
}
function row(type: string, data: unknown, seq = 1) {
  return { id: String(seq), seq, type, data } as CampaignEvent;
}
function market(placeKey: string, severity = 4): LifeSituation {
  return {
    key: placeKey,
    category: "opportunity",
    title: "Market at " + placeKey,
    summary: "",
    severity,
    status: "live",
    data: { placeKey, signal: "market" },
  };
}
function npc(name: string, role: string): CampaignNpc {
  return {
    npc_id: name,
    name,
    status: "alive",
    disposition: 0,
    data: {
      role,
      standing: "",
      dossier: {
        wants: "out",
        fear: "being found",
        secret: "secret plans",
        breakingPoint: "a name",
      },
    },
  } as unknown as CampaignNpc;
}

describe("information on the Agent map", () => {
  it("keeps one live city budget, suppresses shuttered markets and never pins the district copy", () => {
    const bundle = make();
    bundle.places["o3"] = { ...startingState("o3"), flags: ["shut"] };
    bundle.situations = [
      market("o3", 5),
      market("a1", 5),
      market("a2", 4),
      market("s1", 5),
      market("g6", 5),
      market("d4", 2),
      { ...market("t10"), status: "expired" },
    ];
    const before = structuredClone(bundle);
    const street = view(bundle, "street");
    expect(street.notes.size).toBe(MAX_SIGNALS);
    expect([...street.notes.keys()].sort()).toEqual(["a1", "g6", "s1"]);
    expect(bundle).toEqual(before);
    expect(view(bundle, "business").notes.has("o3")).toBe(false);
    expect(view(make(), "street", "contacts").notes.size).toBe(0);
  });

  it("allows one report in a known district without broadcasting everyone's current location", () => {
    const bundle = make();
    bundle.npcs = [npc("Echo", "fixer"), npc("Violet", "friend")];
    const people = hauntPeople(bundle.npcs, bundle.campaign);
    const seed = bundle.campaign.id;
    let day = 1;
    const seen = () => peopleAtHaunts({ people, day, minute: bundle.campaign.minute, seed });
    while (seen().length < 2 && day < 100) day++;
    expect(seen()).toHaveLength(2);
    bundle.campaign.day = day;
    const [first] = seen();
    expect(view(bundle, "contacts").notes.size).toBe(0);
    expect(campaignAtlas(bundle).placeHere(first!.placeKey)?.people).toEqual([]);
    bundle.campaign.known_places = people.flatMap((p) => p.haunts);
    const contacts = view(bundle, "contacts");
    expect(
      [...contacts.notes.values()].flat().filter((r) => r.detail === "Reported now"),
    ).toHaveLength(1);
    expect([...contacts.terms.values()].join(" ")).not.toMatch(/secret plans/);
    bundle.npcs[0]!.status = "dead";
    expect([...view(bundle, "contacts").terms.values()].join(" ")).not.toMatch(/echo/);
  });

  it("distinguishes visited haunts and your own practice from unvisited addresses", () => {
    const bundle = make();
    bundle.campaign.minute = 9 * 60;
    bundle.npcs = [npc("Echo", "fixer"), npc("Wires", "ripperdoc")];
    const [fixer, doc] = hauntPeople(bundle.npcs, bundle.campaign);
    const [bar, second] = fixer!.haunts;
    bundle.campaign.known_places = [bar!];
    const contacts = view(bundle, "contacts");
    expect(contacts.notes.get(bar!)).toContainEqual({
      layer: "contacts",
      title: "Echo",
      detail: "Regular haunt",
    });
    expect(contacts.terms.get(second!) ?? "").not.toContain("echo");
    expect(contacts.terms.get(doc!.haunts[0]!)).toContain("wires");
    expect([...view(bundle, "business").terms.values()].join(" ")).not.toContain("echo");
    expect(campaignAtlas(bundle).entries.get(bar!)?.keywords).not.toContain("echo");
  });

  it("keeps public coverage separate from visit and Local Expert knowledge", () => {
    for (const d of DISTRICTS) {
      expect(coverageOf(d)).toBeDefined();
      expect(districtSecurity(d, {}, 0).title).toContain(d.security);
      expect(districtSecurity(d, {}, 0).detail).toBe("");
    }
    const d = getDistrict("heywood_docks")!;
    const security = (visits: number) =>
      districtSecurity(d, { s1: { ...startingState("s1"), visits } }, 0);
    expect(security(1).detail).toBe("");
    expect(security(2).detail).toContain(d.gangs[0]);
    expect(security(2).detail).not.toContain("Response");
    expect(security(4).detail).toContain(districtProfile(d.key)!.response.label);
    expect(districtSecurity(d, {}, 4)).toEqual(security(4));
    expect(view(make(), "security").notes.size).toBe(DISTRICTS.length);
  });

  it("advertises exactly uncounted staple stock and lists every seller once at shared addresses", () => {
    const bundle = make();
    const shops = view(bundle, "business");
    const key = "w1";
    const sellers = shopsAt(key);
    expect(sellers.length).toBeGreaterThan(1);
    for (const vendor of sellers) {
      const stock = shopStock({ vendor, day: 1, seed: bundle.campaign.id, backRoomOpen: true });
      const lines = shops.notes.get(key)!.filter((n) => n.detail === vendor.label);
      expect(lines).toHaveLength(1);
      expect(lines[0]!.stock).toEqual(stock.filter((i) => i.layer === "staple").map((i) => i.name));
    }
    expect(shops.terms.get(key)).toContain("basic ammunition");
    expect(shops.terms.get(key)).not.toContain("secret");
  });

  it("follows a move, recognizes a regular and only shows a live hold where it was placed", () => {
    const bundle = make();
    bundle.campaign.home_place_key = "p4";
    bundle.places["g6"] = { ...startingState("g6"), visits: 12, lastVisitDay: 2 };
    const seller = shopsAt("o3")[0]!;
    const held = holdPlacedEventData({
      vendorId: seller.id,
      vendorLabel: seller.label,
      day: 3,
      name: "Special kit",
      kind: "gear",
      itemId: "case",
      deposit: 50,
      price: 200,
    });
    bundle.events = [row("hold_placed", held)];
    const mine = view(bundle, "personal");
    expect(mine.terms.get("p4")).toContain("home");
    expect(mine.terms.get("g6")).toContain("regular");
    expect(mine.terms.get("o3")).toContain("special kit 150eb");
    for (const pair of [
      ["business", "personal"],
      ["personal", "business"],
    ] as const) {
      const notes = view(bundle, ...pair).notes.get("o3")!;
      expect(notes.length).toBeGreaterThan(1);
      expect(notes.filter((n) => n.title.includes("Special kit"))).toHaveLength(1);
    }
    bundle.campaign.day = held.until + 1;
    expect(view(bundle, "personal").notes.has("o3")).toBe(false);
  });

  it("links a promise to its conversation, never to a guessed destination, and removes it on settlement", () => {
    const bundle = make();
    const memory = {
      id: "m",
      name: "Kei",
      who: "kei",
      fact: "meet at Totentanz",
      kind: "plan",
      day: 2,
      due: 4,
      at: positionKey("g6", { x: 42, y: 39 }),
    };
    bundle.memories = [row(LEDGER_EVENTS.peopleRemember, { people: { memories: [memory] } })];
    const mine = view(bundle, "personal");
    expect(mine.terms.get("g6")).toContain("discussed here due day 4");
    expect(mine.notes.has("d4")).toBe(false);
    bundle.events.push(
      row(
        LEDGER_EVENTS.peopleRemember,
        { people: { changes: [{ id: "m", how: "kept", day: 3 }] } },
        2,
      ),
    );
    expect(view(bundle, "personal").notes.has("g6")).toBe(false);
  });

  it("uses the open job card without exposing the room, obstacles or a fictitious hand-in", () => {
    const b = make();
    const mission = Array.from({ length: 200 }, (_, i) => generateJob(i + 1)).find(jobFile)!;
    const file = jobFile(mission)!;
    b.campaign.phase = "job";
    b.campaign.current_mission_id = mission.id;
    const start = { missionId: mission.id, day: b.campaign.day };
    b.job = {
      mission,
      file,
      runtime: openTheJob(mission, startMission(mission)),
      moves: [start],
      broker: { key: "ada", name: "Ada" },
      payout: 500,
    };
    b.campaign.location_key = file.placeKey === "s1" ? "g6" : "s1";
    expect(mapJob(b)?.site).toBe(file.placeKey);
    expect(mapJob(b)?.detail).not.toContain(file.room);
    expect(mapJob(b)?.detail).not.toContain(file.parts.way.knack);
    b.campaign.location_key = file.placeKey;
    expect(mapJob(b)?.detail).toContain(file.room);
    expect(mapJob(b)?.site).toBe(file.placeKey);
    b.job.moves.push({ ...start, taken: true, past: ["way", "eyes", "hold"] });
    expect(view(b, "jobs").notes.size).toBe(0);
    expect(view(b, "jobs").unplaced[0]!.detail).toContain("Get it to Ada");
    b.job.moves.push({ ...start, ended: "delivered" });
    expect(mapJob(b)).toBeNull();
  });

  it("stops at a disclosed district if the offer never named its building", () => {
    const b = make();
    const m = generateJob(7);
    b.campaign.phase = "job";
    b.campaign.current_mission_id = m.id;
    const offer = {
      ...m.offer!,
      district: "Heywood Docks",
      districtKey: "heywood_docks",
      placeKey: "s4",
      placeName: "",
      patronName: "Hidden patron",
      opposition: "Secret guards",
    };
    b.mission = { ...m, offer };
    b.runtime = startMission(m);
    b.beat = getBeat(m, b.runtime.currentBeatId);
    expect(mapJob(b)?.site).toBe("heywood_docks");
    expect([...view(b, "jobs").terms.values()].join(" ")).not.toMatch(
      /hidden patron|secret guards/,
    );
    offer.placeName = "Skiv's Counter";
    expect(mapJob(b)?.site).toBe("s4");
    b.runtime.missionId = "old-job";
    expect(mapJob(b)).toBeNull();
  });

  it("waits for the Opera handbill, never follows a future exit, and drops inactive objectives", () => {
    const b = make();
    const m = NIGHT_AT_THE_OPERA;
    b.campaign.phase = "job";
    b.campaign.current_mission_id = m.id;
    b.mission = m;
    b.runtime = advance(m, startMission(m), "hook");
    b.beat = getBeat(m, b.runtime.currentBeatId);
    b.runtime.objectives.push({ id: "gone", text: "Hidden target", status: "done" });
    expect(mapJob(b)?.site).toBeNull();
    expect(mapJob(b)?.detail).not.toContain("Hidden target");
    b.runtime = advance(m, b.runtime, operaApproaches[0].to);
    b.beat = getBeat(m, b.runtime.currentBeatId);
    expect(mapJob(b)?.site).toBe("f3");
    b.runtime = runtimeAtBeat(m, "empty_office_hours");
    b.beat = getBeat(m, b.runtime.currentBeatId);
    expect(mapJob(b)?.site).toBe("f4");
    b.runtime.status = "completed";
    expect(mapJob(b)).toBeNull();
    b.campaign.phase = "aftermath";
    expect(mapJob(b)).toBeNull();
  });
});

describe("security on the city grid", () => {
  it("paints all 24 district centers the color of the legend, even where a model surface is offset", () => {
    const field = securityField();
    expect(field.length).toBe(fieldWidth * fieldHeight * 4);
    for (const d of DISTRICTS) {
      const { left, top } = placeOnMap(d.map.x, d.map.y);
      const x = Math.floor((left * fieldWidth) / 100);
      const y = Math.floor((top * fieldHeight) / 100);
      const index = 4 * (y * fieldWidth + x);
      expect("#" + Buffer.from(field.slice(index, index + 3)).toString("hex"), d.name).toBe(
        coverageOf(d).color,
      );
      expect(field[index + 3]).toBeGreaterThan(0);
    }
  });

  it("isolates a search result without changing any district boundaries", () => {
    const field = securityField(new Set(["heywood_docks"]));
    const full = securityField();
    const empty = securityField(new Set());
    expect(empty.some(Boolean)).toBe(false);
    for (const d of DISTRICTS) {
      const { left, top } = placeOnMap(d.map.x, d.map.y);
      const index =
        4 *
        (Math.floor((top * fieldHeight) / 100) * fieldWidth +
          Math.floor((left * fieldWidth) / 100));
      expect(field[index + 3], d.name).toBe(d.key === "heywood_docks" ? full[index + 3] : 0);
    }
  });

  it.each([true, false])(
    "aligns the overlay with projected addresses after orbit and zoom (flat %s)",
    (flat) => {
      const frame = { width: 383, height: 313, flat };
      for (const dist of [8, 47]) {
        const view = cameraView({ x: 1.5, y: 0.32, z: -1, az: 43, el: 33, dist }, frame);
        const m = fieldMatrix(view);
        for (const d of DISTRICTS) {
          const { left, top } = placeOnMap(d.map.x, d.map.y);
          const x = (left * fieldWidth) / 100,
            y = (top * fieldHeight) / 100;
          const p = view.project(atAddress(d.key)!);
          const v = (i: number) => x * m[i]! + y * m[i + 4]! + m[i + 12]!;
          expect(v(3)).toBeCloseTo(p.depth, 7);
          if (p.depth > 0.05) {
            expect(v(0) / v(3)).toBeCloseTo(p.x, 5);
            expect(v(1) / v(3)).toBeCloseTo(p.y, 5);
          }
        }
      }
    },
  );
});
