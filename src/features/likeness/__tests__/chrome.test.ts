import { act } from "@/engine/skirmish";
import { seededRng } from "@/engine";
import { fightAt } from "@/engine/skirmish/__tests__/anywhere";
import { Director } from "../../skirmish/stage/director";
import { SkirmishSound } from "../../skirmish/sound/skirmishSound";
import { partOf } from "../../skirmish/skirmishCast";
import { describe, it, expect } from "vitest";
import { BASE_FACE, readLikeness } from "@/engine/likeness";
import { installedParts, sampleImplants, withChrome, mechanisms, type Implant } from "../chrome";
import { exampleFor, reviewDweller } from "../examples";
import { dwellerOf } from "../../home/dweller";
import { hardwareMesh, deployedMesh } from "../hardware";
import { BONES } from "../../play/people/bones";
import { sculptHead } from "../head";
import { clothing } from "../dress";
import { figureOf } from "../../skirmish/skirmishCast";
import {
  barrel,
  builtIn,
  eyePort,
  movingPart,
  setStroke,
  sided,
} from "../../skirmish/stage/implantPlayback";
import type { Actor } from "../../skirmish/stage/troupe";
import { REACH } from "../../skirmish/figures/moves";
import type { FullCharacter } from "@/lib/backend";

const model = exampleFor("echo")!.appearance;
const fitted = (chrome: string, id = "echo", more = "") =>
  reviewDweller(new URLSearchParams("model=" + id + "&chrome=" + chrome + more))!.appearance;
const example =
  "cyberarm,superchrome_covering,popup_ranged,cyberleg,plastic_covering,cybereye,cybereye_dartgun,cyberaudio_suite,light_tattoo,emp_threading,techhair,chemskin";
describe("installed cyberware", () => {
  it("accepts older profiles, stores only valid side preferences and ignores forged implants", () => {
    expect(readLikeness(BASE_FACE)).toEqual(BASE_FACE);
    expect(
      readLikeness({
        ...BASE_FACE,
        placement: { arm: "right", leg: "left", ear: true, eye: "both", item_id: "cybereye" },
      })?.placement,
    ).toEqual({ arm: "right", leg: "left" });
    expect(readLikeness({ ...BASE_FACE, placement: 9 })).toEqual(BASE_FACE);
    expect(withChrome(model, [{ id: "u", item_id: "unknown" }])).toBe(model);
  });
  it("keeps opposite attachments stable across source IDs, new row IDs, and a shuffle", () => {
    const file: Implant[] = [
      { id: "a", item_id: "cyberarm" },
      { id: "b", item_id: "cyberarm" },
      { id: "c", item_id: "plastic_covering", foundational_for: "b" },
      { id: "d", item_id: "popup_ranged", foundational_for: "a" },
    ];
    const copy = file
      .map((row, i) => ({
        ...row,
        id: "live" + (9 - i),
        source_character_cyberware_id: row.id,
        foundational_for:
          row.foundational_for === "a" ? "live9" : row.foundational_for === "b" ? "live8" : null,
      }))
      .reverse();
    const first = installedParts(file, { arm: "right" });
    expect(installedParts(copy, { arm: "right" })).toEqual(first);
    expect(first.sites.map((s) => [s.side, s.finish])).toEqual([
      ["right", "alloy"],
      ["left", "plastic_covering"],
    ]);
    expect(first.devices[0]?.side).toBe("right");
    expect(installedParts(copy, { arm: "left" }).devices[0]?.side).toBe("left");
  });
  it("honors campaign rows even when empty, and follows an installation instead of editing the file", () => {
    const implants = sampleImplants(["cyberarm"]);
    const file = {
      character: { name: "Echo", role: "solo" },
      lifepath: { general: { likeness: { traits: model.likeness } } },
      gear: [],
      cyberware: implants,
    } as unknown as FullCharacter;
    const before = JSON.stringify(file);
    expect(dwellerOf(file, [], []).look.chrome).toBeUndefined();
    const current = [
      { id: "aa", item_id: "cyberarm", installed_day: 3 },
      { id: "aa2", item_id: "popup_ranged", foundational_for: "aa", installed_day: 4 },
      { id: "z", item_id: "cyberarm", source_character_cyberware_id: implants[0]!.id },
    ];
    expect(dwellerOf(file, [], current).look.chrome?.devices[0]).toMatchObject({ side: "right" });
    expect(JSON.stringify(file)).toBe(before);
  });
  it("preserves the chosen iris and hair colors with an internal speed implant", () => {
    const chrome = fitted("sandevistan");
    const { body, head } = figureOf(chrome, null);
    expect(clothing(chrome, body, head)[1]!.colors).toEqual(
      clothing(fitted(""), body, head)[1]!.colors,
    );
  });
  it("leaves internal implants inside and never moves orphaned equipment to another limb", () => {
    const data = installedParts([
      { id: "a", item_id: "cyberarm" },
      { id: "b", item_id: "popup_ranged", foundational_for: "gone" },
      { id: "c", item_id: "superchrome_covering", foundational_for: "gone" },
    ]);
    expect(data.devices).toEqual([]);
    expect(data.sites[0]?.finish).toBe("alloy");
    expect(hardwareMesh(fitted("neural_link,pain_editor").chrome!).corners).toBe(0);
    expect(installedParts(sampleImplants(["wolvers"])).sites).toEqual([]);
  });
  it("keeps skin, styling and hidden headgear intact when chrome is drawn", () => {
    const look = fitted(example);
    const before = JSON.stringify(look.likeness);
    expect(look.chrome).toMatchObject({
      techhair: true,
      chemskin: true,
      tattoo: true,
      threading: true,
    });
    expect(sculptHead(look.likeness!, false, look.chrome).corners).toBeGreaterThan(
      sculptHead(look.likeness!).corners,
    );
    const covered = sculptHead(look.likeness!, true, look.chrome);
    expect(covered.corners).toBeLessThan(sculptHead(look.likeness!, false, look.chrome).corners);
    expect(JSON.stringify(look.likeness)).toBe(before);
  });
  it("fits shoulders, wrists, knees and feet without replacing the worn armor", () => {
    const look = fitted(example, "rook", "&body=heavy_armorjack&head=kevlar");
    const { body, head } = figureOf(look, null);
    const layers = clothing(look, body, head);
    expect(layers.some((l) => l.armor?.body?.id === "heavy_armorjack")).toBe(true);
    expect(layers.find((l) => l.device)?.extension).toBe(0);
    const mesh = hardwareMesh(look.chrome!);
    expect(mesh.corners).toBeLessThan(15000);
    const moving = new Set(mesh.motion!.filter((_, i) => i % 4 === 0).filter((j) => j >= 8));
    expect([...moving]).toEqual([12, 13, 14, 15]);
    const bound = new Set(mesh.bones.filter((_, i) => i % 4 === 0));
    for (const name of ["foreL", "handL", "shinR", "footR"] as const)
      expect(bound.has(BONES.indexOf(name))).toBe(true);
    expect(bound.has(BONES.indexOf("handR"))).toBe(false);
    expect(
      hardwareMesh(fitted("cyberarm,realskinn_covering,cyberleg,realskinn_covering").chrome!)
        .corners,
    ).toBe(0);
  });
  it.each(mechanisms)("mounts %s on the selected bone in both builds", (kind) => {
    for (const id of ["rook", "ember"]) {
      const chrome = fitted(
        (kind === "talon_foot" ? "cyberleg" : "cyberarm") + "," + kind,
        id,
      ).chrome!;
      const d = chrome.devices[0]!;
      const { mesh, axis, length } = deployedMesh(d, chrome);
      expect(mesh.corners).toBeGreaterThan(0);
      expect(mesh.tris.every((i) => i < mesh.corners)).toBe(true);
      expect(mesh.bones[0]).toBe(BONES.indexOf(kind === "talon_foot" ? "footR" : "handL"));
      expect(Math.hypot(...axis)).toBeCloseTo(1);
      expect(length).toBeGreaterThan(0.09);
    }
  });
  it("retracts safely and keeps a real knife when the blade profile is shared", () => {
    const kit = fitted("cyberarm,popup_melee,cyberleg,talon_foot");
    expect(builtIn(kit, "knife")?.kind).toBe("popup_melee");
    expect(
      builtIn(fitted("cyberarm,popup_melee", "rook", "&guns=light_melee"), "knife"),
    ).toBeUndefined();
    expect(builtIn(kit, null, "talon_foot")?.side).toBe("right");
    expect(builtIn(kit, null, "popup_ranged")).toBeUndefined();
    expect(setStroke(0, true, 72)).toBeCloseTo(0.5, 1);
    expect(setStroke(1, false, 181)).toBe(0);
    expect(setStroke(0, true, 999)).toBe(1);
  });
  it("matches muzzle, optic, authored movement and the opposite-side reach to the installed components", () => {
    const look = withChrome(
      { ...model, likeness: { ...BASE_FACE, placement: { arm: "right", eye: "left" } } },
      sampleImplants(example.split(",")),
    );
    const actor = {
      part: { look },
      body: { kind: "pistol", spot: (name: string, p: number[]) => [name, p[0]] },
      deploy: "popup_ranged",
    } as unknown as Actor;
    expect(barrel(actor)).toEqual(["handR", 0]);
    expect(eyePort(actor)).toEqual(["head", -0.054]);
    const mirrored = sided(REACH, movingPart(actor), "left");
    expect(mirrored.keys[0]![1].right?.[0]).toBe(-REACH.keys[0]![1].left![0]);
    expect(mirrored.keys[0]![1].yaw).toBe(-REACH.keys[0]![1].yaw!);
    expect(sided(REACH, movingPart(actor), "left")).toBe(mirrored);
    actor.deploy = undefined;
    expect(movingPart(actor)).toBeUndefined();
    actor.down = true;
    actor.deploy = "popup_ranged";
    expect(movingPart(actor)).toBeUndefined();
  });
});

it.each([false, true])(
  "deploys and retracts the fitted gun in real playback, hurried %s",
  async (hurried) => {
    const look = fitted("cyberarm,popup_ranged");
    const state = fightAt("g2", ["pistol"], seededRng(3));
    state.items = { popgun: 3 };
    state.cover = {};
    state.arena = {
      ...state.arena,
      cover: [],
      environment: { ...state.arena.environment!, structures: [], props: [] },
    };
    state.fighters["you"]!.tile = { col: 6, row: 6 };
    state.fighters["foe_0"]!.tile = { col: 10, row: 6 };
    const d = new Director(
      state,
      () => null,
      new SkirmishSound(),
      () => false,
      (f, who) => (f.id === "you" ? { ...partOf(f, who), look } : partOf(f, who)),
    );
    const actor = d.troupe.get("you");
    const held = actor.body.kind;
    const gun = look.chrome!.devices[0]!;
    const result = act(state, { kind: "item", what: "popgun", targetId: "foe_0" }, seededRng(6));
    expect(result.events).toContainEqual(expect.objectContaining({ type: "shot", gun: "popgun" }));
    const before = JSON.stringify(result.state);
    let now = performance.now(),
      max = 0,
      done = false;
    d.hurried = hurried;
    const frame = () => d.frame((now += 33), { width: 1200, height: 800 });
    frame();
    void d.play(result.events, result.state).then(() => (done = true));
    for (let i = 0; i < 400 && !done; i++) {
      frame();
      max = Math.max(max, actor.strokes?.get(gun) ?? 0);
      await Promise.resolve();
    }
    for (let i = 0; i < 15; i++) frame();
    expect(done).toBe(true);
    expect(max).toBe(1);
    expect(actor.strokes?.get(gun)).toBe(0);
    expect(actor.body.kind).toBe(held);
    expect(actor.deploy).toBeUndefined();
    expect(JSON.stringify(result.state)).toBe(before);
    d.dispose();
  },
);
