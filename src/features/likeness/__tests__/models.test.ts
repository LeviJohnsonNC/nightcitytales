import { describe, expect, it, vi } from "vitest";
import { modelFile } from "../models/library";
import { opponents } from "@/features/play/people/opponents";
import { buildForce, FORCES, FORCE_SIZES } from "@/engine/threats";
import { findNpc } from "@/features/cast/npcDirectory";
import { residents, residentOf } from "../../../../tools/art/models/residents";
import { personAppearance, playerAppearance } from "@/features/play/people/appearance";
import { stableKey } from "@/engine/mission";
import { NPC_DIRECTORY, isPerson } from "@/features/cast/npcDirectory";
import { readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import sharp from "sharp";
import { compactSheet, ROOM_SHEETS, ROOM_WIDTH, ROOM_HEIGHT } from "../models/room";
import { BASE_FACE, CUTS, TRAITS } from "@/engine/likeness";
import { CAST, type Look } from "@/features/skirmish/skirmishCast";
import { reviewDweller } from "../examples";
import { mountFrame } from "../mounts";
import { bind as restPose } from "../models/hands";
import { dot, at as point } from "@/features/play/people/frames";
import { hardwareMesh } from "../hardware";
import { ARMOR_STYLE } from "../equipment";
import { ARMOR, FASHION_STYLES } from "@/engine/catalog";
import { FIGURE_PARTS } from "@/features/play/people/figureParts";
import { WORN, outfit } from "@/features/play/people/costumes";
import { garment, cuts, type Wear } from "../models/wardrobe";
import { SITTINGS } from "../models/sittings";
import { design, PLATES, plateFor } from "../models/design";
import { BONES } from "@/features/play/people/bones";
import { FANS, ROTORS } from "../../skirmish/figures/thing";
import { finishOf } from "../models/machinery";
import { boardFile, detailFile, heldSurface, isBoardFile, isMachine } from "../models/packs";
import {
  elementBlocks,
  FINISH,
  LIP_FLEX,
  SHOULDER_FLEX,
  CAP_ROWS,
  STRIDE,
  readModel,
} from "../models/format";

function bytes(tier: string) {
  const buffer = gunzipSync(readFileSync("public/images/people/models/" + tier + ".bin"));
  return new Uint8Array(buffer).buffer;
}
const files = readdirSync("public/images/people/models")
  .filter((name) => name.endsWith(".bin"))
  .map((name) => name.slice(0, -4));
const filesFor = (tier: string) => files.filter((id) => isBoardFile(id) === (tier === "board"));
const namesByTier = new Map<string, Set<string>>();
function namesIn(tier: string) {
  if (!namesByTier.has(tier))
    namesByTier.set(
      tier,
      new Set(filesFor(tier).flatMap((id) => readModel(bytes(id)).pieces.map((p) => p.name))),
    );
  return namesByTier.get(tier)!;
}
describe("the models packed for Studio", () => {
  it("shares the body while two renderers start, then releases it and retries failures", async () => {
    vi.useFakeTimers();
    const fetchModel = vi
      .fn(async () => new Response(bytes("board")))
      .mockResolvedValueOnce(new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetchModel);
    try {
      await expect(modelFile("board")).rejects.toThrow("Missing character surfaces");
      const first = modelFile("board");
      expect(modelFile("board")).toBe(first);
      const body = await first;
      vi.advanceTimersByTime(300);
      expect((await modelFile("board")) === body).toBe(true);
      expect(fetchModel).toHaveBeenCalledTimes(2);
      vi.advanceTimersByTime(1000);
      // Compare identity, not all ten million bytes of the two buffers.
      expect((await modelFile("board")) === body).toBe(false);
      expect(fetchModel).toHaveBeenCalledTimes(3);
    } finally {
      vi.runOnlyPendingTimers();
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it("keeps the high resolution materials in portrait and the focal surfaces in phone inserts", () => {
    for (const name of ROOM_SHEETS) {
      expect(compactSheet(name, "room", 1024)).toBe(true);
      expect(compactSheet(name, "portrait", 390)).toBe(false);
      expect(compactSheet(name, "brief", 390)).toBe(compactSheet(name, "board", 390));
      expect(compactSheet(name, "board", 768)).toBe(false);
    }
    for (const name of ["vex", "outfit", "hide", "hardware", ...Object.keys(PLATES)])
      expect(compactSheet(name, "board", 390), name).toBe(false);
    for (const name of ["strand", "crown", "hands", "whiskers", "utility", "footwear"]) {
      expect(ROOM_SHEETS.has(name)).toBe(true);
      expect(compactSheet(name, "board", 390)).toBe(true);
    }
  });
  it("keeps a wide index when one piece crosses WebGL's primitive restart value", () => {
    const pieces = [{ name: "test", first: 0, count: 3, start: 3, shadow: 3 }];
    const vertices = new Uint8Array(65536 * STRIDE);
    const indices = new Uint32Array([0, 1, 2, 1, 2, 65535]);
    const model = { vertices, indices, pieces };
    expect(elementBlocks(model).elements).toBe(indices);
    indices[0] = 1;
    const { elements, blocks } = elementBlocks(model);
    expect(elements).toBeInstanceOf(Uint16Array);
    expect(blocks[0]?.base).toBe(1);
    expect(elements[5]).toBe(65534);
  });
  it("keeps the small room files at the same size and aspect as the browser downsample", async () => {
    const root = "public/images/people/models/";
    for (const name of ROOM_SHEETS) {
      const file = name + ".webp";
      const source = readFileSync(root + file);
      const room = readFileSync(root + "room/" + file);
      const { width, height } = await sharp(source).metadata();
      const scale = Math.min(1, ROOM_WIDTH / width, ROOM_HEIGHT / height);
      expect(await sharp(room).metadata(), name).toMatchObject({
        format: "webp",
        width: Math.round(width * scale),
        height: Math.round(height * scale),
      });
      expect(room.length, name).toBeLessThan(source.length);
    }
  });
  const stock = { ...CAST.netrunner.look };
  delete stock.signature;
  const person: Look = { ...CAST.netrunner.look, likeness: { ...BASE_FACE, frame: "curved" } };
  it("keeps Vex's signature limited to the stock Solo", () => {
    expect(design(CAST.solo.look).plate).toBe("vex");
    expect(design(CAST.solo.look).parts).toContain("metalL");
    expect(design(person).plate).not.toBe("vex");
    expect(design(person).parts).toContain("handL");
    expect(design(person).parts).not.toContain("metalL");
  });
  it("preserves identities when a look is copied and lets personal choices take priority", () => {
    const faces = new Set<string>();
    for (const [id, { look, thing }] of Object.entries(CAST)) {
      if (thing) continue;
      const copy = design({ ...look });
      expect(copy.plate, id).toEqual(design(look).plate);
      expect(copy.f, id).toEqual(design(look).f);
      expect([...copy.shape, ...copy.relief].every(Number.isFinite), id).toBe(true);
      if (!["bulwark", "aegis", "ox", "kiln"].includes(id)) {
        expect(faces.has(copy.plate), id).toBe(false);
        faces.add(copy.plate);
      }
    }
    for (const id of residents) faces.add(design(residentOf(id).appearance).plate);
    expect(faces).toEqual(new Set(Object.keys(PLATES)));
    const personal = design({ ...CAST.solo.look, likeness: BASE_FACE });
    expect(personal.plate).not.toBe("vex");
    expect(personal.parts).toContain("handL");
    expect(personal.cloth).toBe("street");
  });
  it("uses a distinct measured silhouette for every alternate portrait in both tiers", () => {
    expect(new Set([...SITTINGS, "vex"])).toEqual(new Set(Object.keys(PLATES)));
    for (const tier of [boardFile, detailFile]) {
      const shapes = new Set<string>();
      for (const id of SITTINGS) {
        const name = "fitted-" + id + "-base";
        const { vertices, indices, pieces } = readModel(bytes(tier(name)));
        const piece = pieces.find((p) => p.name === name)!;
        const pos = new DataView(vertices.buffer, vertices.byteOffset, vertices.byteLength);
        const points = new Set(indices.subarray(piece.first, piece.first + piece.count));
        const rows = new Map<number, number>();
        for (const i of points) {
          const start = i * STRIDE;
          if (vertices[start + 22] !== FINISH.head) continue;
          const z = Math.round(pos.getInt16(start + 4, true) / 128);
          rows.set(z, Math.max(rows.get(z) ?? 0, pos.getInt16(start + 2, true)));
        }
        expect(rows.size, id).toBeGreaterThan(20);
        shapes.add(JSON.stringify([...rows.entries()]));
      }
      expect(shapes.size).toBe(SITTINGS.length);
    }
  });
  it("casts every resident from a stable drawing and keeps their equipment on both meshes", () => {
    const seen = new Set<string>();
    const models = ["board", "detail"].map(namesIn);
    for (const id of residents) {
      const { appearance: look } = residentOf(id);
      expect(look.sitter?.portrait, id).toBe(id);
      const { plate, f, surfaces } = design(look);
      const identity = [plate, f.face, f.brow, f.nose, f.eyes].join("/");
      expect(plate, id).not.toBe("vex");
      expect(seen.has(identity), id).toBe(false);
      seen.add(identity);
      expect(f.skin).toBe(look.colors.skin);
      expect(f.color).toBe(look.colors.hair);
      for (const set of models)
        for (const part of surfaces) expect(set.has(part), id + "/" + part).toBe(true);
    }
    expect(seen.size).toBe(91);
    expect(design(residentOf("merle").appearance).f.age).toBe("weathered");
    expect(design(residentOf("street@h4").appearance).f.age).toBe("weathered");
  });
  it("keeps the olive cap and silver whiskers with the armorer's portrait", () => {
    const look = residentOf("armorer@m6").appearance;
    const shop = design(look);
    expect(shop.f.age).toBe("weathered");
    expect(shop.parts).toContain("beanie");
    expect(shop.parts).toContain("beard-full");
    expect(shop.marks[7]).toBeGreaterThan(0.75);
    // A custom likeness must never inherit an automatic grey beard.
    const custom = design({ ...look, likeness: { ...BASE_FACE, beard: "full", age: "weathered" } });
    expect(custom.marks[7]).toBe(0);
    expect(custom.parts.has("beanie")).toBe(false);
    expect(detailFile("sunhat")).not.toBe(detailFile("beanie"));
  });
  it("separates the venue costumes from generic trades and follows the illustrated props", () => {
    const dress = (id: Parameters<typeof residentOf>[0]) => design(residentOf(id).appearance);
    expect(dress("gio").cloth).toBe("host");
    const olin = dress("olin");
    expect(olin.cloth).toBe("racer");
    expect(olin.parts).toContain("chain");
    expect(olin.parts).not.toContain("studs");
    expect(dress("harlan").parts).toContain("alloyHandL");
    expect(dress("harlan").parts).not.toContain("metalL");
    const inez = dress("inez");
    expect(inez.cloth).toBe("apron");
    expect(inez.parts).toContain("apronHem");
    expect(inez.parts).not.toContain("apron");
    expect(inez.parts).toContain("handR");
    expect(inez.parts).not.toContain("metalR");
    expect(inez.parts).toContain("handL");
    expect(dress("home@t7").parts).toContain("catEars");
    expect(dress("dr-halvor-ness").parts).toContain("rounds");
    expect(dress("dr-halvor-ness").parts).not.toContain("shades");
    for (const id of ["street@u8", "emil-kovac"] as const) {
      const fit = dress(id);
      expect(fit.parts).toContain("lifted");
      expect(fit.parts).not.toContain("goggles");
    }
    const bea = residentOf("street@u8").appearance;
    const kit = reviewDweller(new URLSearchParams({ model: "ember", head: "metalgear", guns: "" }))!
      .appearance.kit!;
    const protectedHead = design({ ...bea, kit });
    expect(protectedHead.parts).toContain("shield");
    expect(protectedHead.parts).not.toContain("lifted");
    expect(design({ ...bea, likeness: BASE_FACE }).parts).not.toContain("lifted");
  });
  it("matches the painted opponents at buildForce keys and keeps subsequent crew members distinct", () => {
    const banks = ["board", "detail"].map(namesIn);
    for (const id of Object.keys(opponents)) {
      const { appearance } = residentOf(id);
      expect(appearance.sitter?.portrait, id).toBe(id);
      const subject = design(appearance);
      for (const bank of banks)
        for (const part of subject.surfaces) expect(bank.has(part), id + "/" + part).toBe(true);
    }
    const seen = new Set<string>();
    for (const force of FORCES)
      for (const size of FORCE_SIZES) {
        const people = new Set<string>();
        for (const member of buildForce(force, size)) {
          const { key, name } = member;
          const { sitter } = personAppearance({ key, name });
          if (!sitter?.portrait) continue;
          expect(
            [name, name.replace(/ 1$/, "")].map((n) => findNpc(n)?.id),
            name,
          ).toContain(sitter.portrait);
          expect(people.has(sitter.portrait), name).toBe(false);
          people.add(sitter.portrait);
          seen.add(sitter.portrait);
        }
      }
    expect(seen).toEqual(new Set(Object.keys(opponents)));
    for (const [n, id] of [
      [1, "scavver"],
      [2, "scavver-2"],
    ] as const)
      expect(personAppearance({ key: "scavver_" + n, name: "Scavver " + n }).sitter?.portrait).toBe(
        id,
      );
    const chromer = design(residentOf("boostergang-chromer").appearance);
    expect(chromer.parts).toContain("jaw");
    expect(chromer.parts).toContain("metalR");
    expect(chromer.parts).toContain("metalL");
    const ganger = design(residentOf("ganger").appearance);
    expect(ganger.f.ink).toBe("sleeves");
    expect(ganger.parts).not.toContain("metalR");
    const thug = design(residentOf("street-thug").appearance);
    expect(thug.marks[12]).toBe(0);
    expect(thug.marks[13]).toBe(1);
    expect(thug.parts).toContain("eyeL");
    expect(thug.parts).not.toContain("eyeR");
  });
  it("keeps the shaved temple on the portrait side, independent of player hair", () => {
    const thug = design(residentOf("street-thug-2").appearance);
    const regina = design(residentOf("regina-jones").appearance);
    const mirela = design(residentOf("mirela-ionescu").appearance);
    for (const face of [thug, regina, mirela]) expect(face.parts).toContain("hair-sidefall");
    expect(thug.hair[3]).toBe(0);
    expect(mirela.hair[3]).toBe(-1);
    expect(regina.parts).toContain("patch");
    const shorter = design(residentOf("sasha-bright-ito").appearance);
    expect(shorter.parts).toContain("hair-sidecut");
    expect(shorter.hair[3]).toBe(-1);
    const player = design({
      ...residentOf("mirela-ionescu").appearance,
      likeness: { ...BASE_FACE, hair: "undercut", length: "longer" },
    });
    expect(player.parts).toContain("hair-fall");
    expect(player.hair[3]).toBe(0);
  });
  it("keeps the gallery away from written descriptions, namesakes and additional fighters", () => {
    const first = { key: "street_thug_1", name: "Street Thug 1" };
    expect(personAppearance(first).sitter?.portrait).toBe("street-thug-1");
    expect(personAppearance({ ...first, name: "Street Thug" }).sitter?.portrait).toBe(
      "street-thug",
    );
    for (const who of [
      { ...first, key: "guest" },
      { ...first, look: { as: "nurse" as const } },
      { key: "street_thug_3", name: "Street Thug 3" },
      { ...first, look: { hair: "big" as const } },
      { ...first, look: { likeness: BASE_FACE } },
    ]) {
      expect(personAppearance(who).sitter?.portrait).toBeUndefined();
    }
  });
  it("keeps the same person on campaign keys, and keeps strangers distinct from their namesakes", () => {
    for (const actor of NPC_DIRECTORY.filter(isPerson)) {
      const name = actor.name;
      const drawing = residentOf(actor.id).appearance;
      const guest = personAppearance({ key: stableKey(name), name });
      expect(design(guest).f, actor.id).toEqual(design(drawing).f);
      expect(guest.sitter).toEqual(drawing.sitter);
      expect(personAppearance({ key: "different_contact", name }).sitter?.portrait).toBeUndefined();
      expect(playerAppearance(name, {}).sitter?.portrait).toBeUndefined();
    }
    expect(personAppearance({ key: "gio", name: "A stranger" }).sitter?.portrait).toBeUndefined();
  });
  it("varies generated humans under a matching uniform while respecting supplied traits", () => {
    const crowd = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const who = { key: "unknown_" + i, name: "Door security" };
      const look = personAppearance({
        ...who,
        look: { as: "street", gender: "female", head: "cap", wear: "guard", dye: "blue" },
      });
      const original = design(look);
      const { face, eyes, brow, nose } = original.f;
      crowd.add([face, eyes, brow, nose].join("/"));
      const edit = design({
        ...look,
        colors: { ...look.colors, skin: "#fad7c7", hair: "#709ad8", top: "#301709" },
      });
      expect(edit.plate).toBe(original.plate);
      expect(edit.f).toEqual({ ...original.f, skin: "#fad7c7", color: "#709ad8" });
    }
    expect(crowd.size).toBeGreaterThan(40);
    const likeness = {
      ...BASE_FACE,
      frame: "curved" as const,
      hair: "bun" as const,
      height: 161,
      skin: "#997345",
    };
    const custom = personAppearance({
      key: "authored",
      name: "Officer",
      look: { gender: "male", likeness },
    });
    expect(custom.build).toBe("w");
    expect(custom.size).toBe(161 / 180);
    expect(design(custom).f).toEqual(likeness);
    expect(design(custom).parts).toContain("hair-bun");
  });
  it("offers all non-signature sources through the player's actual facial controls", () => {
    const found = new Set<string>();
    for (const frame of TRAITS.frame)
      for (const age of TRAITS.age)
        for (const face of TRAITS.face)
          for (const nose of TRAITS.nose)
            for (const brow of TRAITS.brow)
              for (const eyes of TRAITS.eyes) {
                const likeness = { ...BASE_FACE, frame, age, face, nose, brow, eyes };
                const plate = plateFor(likeness, frame === "curved");
                const actual = design(playerAppearance("Local player", { likeness }));
                expect(actual.sitting).toBe(plate);
                expect(actual.surfaces).toContain("fitted-" + plate + "-base");
                expect(actual.f).toEqual(likeness);
                expect([...actual.shape, ...actual.relief].every(Number.isFinite)).toBe(true);
                found.add(plate);
              }
    expect(found).toEqual(new Set(Object.keys(PLATES).filter((p) => p !== "vex")));
  });
  it("carries the mirror's length and the scene's hair description to both tiers", () => {
    for (const [hair, length, part] of [
      ["crop", "longer", "hair-tousled"],
      ["undercut", "longer", "hair-fall"],
      ["curls", "shorter", "hair-coils"],
      ["curls", "longer", "hair-cascade"],
      ["bun", "longer", "knot"],
    ] as const) {
      const next = design({ ...person, likeness: { ...person.likeness!, hair, length } });
      expect(next.parts).toContain(part);
      expect(next.plate).toBe(design(person).plate);
      for (const tier of ["board", "detail"]) expect(namesIn(tier)).toContain(part);
    }
    const curls = personAppearance({
      key: "guest_curly",
      name: "Dancer",
      look: { hair: "big", gender: "female", head: "messy" },
    });
    expect(design(curls).parts).toContain("hair-curls");
    expect(design(residentOf("merle").appearance).parts).toContain("plait");
    expect(design(residentOf("gio").appearance).parts).toContain("hair-tousled");
  });
  it("keeps the same face through every haircut and a change of clothes", () => {
    const base = design(person);
    const models = ["board", "detail"].map(namesIn);
    for (const hair of CUTS) {
      const next = design({
        ...person,
        wear: "suit",
        likeness: {
          ...person.likeness!,
          hair,
          color: "#eecc55",
          skin: "#4e301f",
          build: "broad",
          optics: "luminous",
        },
      });
      expect(next.plate).toBe(base.plate);
      expect(next.parts.has("hair-" + hair)).toBe(hair !== "bald");
      for (const names of models)
        for (const name of next.surfaces) expect(names.has(name), name).toBe(true);
    }
  });
  it("packs both sides of every sleeve and every named combatant on both tiers", () => {
    const all = new Set<string>();
    for (const { look } of Object.values(CAST)) {
      const model = design(look);
      for (const p of model.surfaces) all.add(p);
      expect(model.palette.every(Number.isFinite)).toBe(true);
      for (const file of [model.plate, model.cloth])
        expect(
          readFileSync("public/images/people/models/" + file + ".webp").toString("ascii", 8, 12),
        ).toBe("WEBP");
    }
    for (const key of FIGURE_PARTS) {
      const [piece, head, build] = key.split("-");
      if (piece !== "head" || !head || (build !== "w" && build !== "m")) continue;
      const { surfaces } = design({ ...CAST.netrunner.look, head, build });
      for (const name of surfaces) all.add(name);
    }
    for (const name of Object.keys(cuts)) {
      expect(Object.hasOwn(WORN, name), name).toBe(true);
      for (const metal of [true, false]) {
        const pieces = new Set<string>();
        const { cloth } = garment(name as Wear, undefined, pieces, metal, !metal);
        for (const p of pieces) all.add(p);
        if (cloth === "formal") {
          expect(pieces).toContain("pressed");
          expect(pieces).not.toContain("satchelL");
          expect(pieces).not.toContain("satchelR");
          expect(pieces.has("cuff-formalL")).toBe(!metal);
          expect(pieces.has("cuff-formalR")).toBe(metal);
        }
      }
    }
    for (const wear of Object.keys(WORN) as Wear[]) {
      for (const build of ["m", "w"] as const) {
        const rig = design({
          ...stock,
          wear: wear as Look["wear"],
          build,
        });
        for (const p of rig.surfaces) all.add(p);
      }
    }
    for (const tier of ["board", "detail"]) {
      const bank = namesIn(tier);
      for (const name of all) expect(bank.has(name), tier + " " + name).toBe(true);
    }
  });
  it("distinguishes the work lenses and race frame and closes the shirt under an evening scarf", () => {
    const tech = design(CAST.tech.look),
      runner = design(CAST.zero.look);
    expect(tech.parts).toContain("goggles");
    expect(runner.parts).toContain("wrap");
    expect(runner.parts).not.toContain("goggles");
    expect(runner.visor).toBe(true);
    // The full visor uses shield glass even in a scene without helmets.
    const visor = design(CAST.wisp.look);
    expect(visor.parts).toContain("screen");
    expect(visor.hard).toBe(true);
    expect(tech.hard).toBe(false);
    const evening = design(CAST.tomas.look);
    expect(evening.parts).toContain("cravat");
    expect(evening.parts).not.toContain("collar-formal");
    expect(design(CAST.exec.look).parts).toContain("collar-formal");
    expect(design(CAST.nomad.look).parts).toContain("scarf");
  });
  it("keeps the four masked fighters distinct on both tiers and clears their fittings on override", () => {
    const player = reviewDweller(
      new URLSearchParams({ model: "ember", head: "metalgear" }),
    )!.appearance;
    if (!player.kit?.head) throw Error("Missing Metalgear fixture");
    const banks = ["board", "detail"].map(namesIn);
    for (const [actor, attachment] of [
      ["bulwark", "helm-sight"],
      ["aegis", "helm-brow"],
      ["ox", "helm-arc"],
      ["kiln", "helm-smoke"],
    ] as const) {
      const look = CAST[actor].look;
      const model = design({ ...look });
      expect([...model.parts].filter((part) => part.startsWith("helm-"))).toEqual([attachment]);
      for (const piece of [attachment, "shield", "respirator"]) {
        expect(model.parts).toContain(piece);
        for (const bank of banks) expect(bank.has(piece)).toBe(true);
      }
      expect(detailFile(attachment)).toBe("faceplates");
      expect(design({ ...look, likeness: BASE_FACE }).parts).not.toContain(attachment);
      const override = design({ ...look, kit: player.kit });
      expect(override.parts).toContain("mandible");
      expect(override.parts).not.toContain(attachment);
    }
  });
  it("fits the issued cranial details without borrowing them for a custom player", () => {
    const plate = design(CAST.deacon.look);
    expect(plate.f.optics).toBe("luminous");
    expect(plate.f.iris).toBe(CAST.deacon.look.colors.glow);
    expect(plate.marks[7]).toBeGreaterThan(0.7);
    expect(plate.parts).toContain("opticR");
    expect(plate.parts).not.toContain("opticL");
    expect(design(CAST.solo.look).parts).not.toContain("arrayR");
    expect(design(CAST.meathook.look).parts).toContain("jaw");
    expect(design(CAST.meathook.look).parts).not.toContain("jawBrace");
    const { kit, chrome } = reviewDweller(
      new URLSearchParams({ model: "echo", guns: "", chrome: "cyberleg" }),
    )!.appearance;
    if (!kit || !chrome) throw Error("Expected a player gear and cyberware fixture");
    for (const [id, piece] of [
      ["saint", "jawBrace"],
      ["rook", "jawBrace"],
      ["rockerboy", "seams"],
      ["netrunner", "temples"],
      ["medtech", "temples"],
      ["deacon", "eyeR"],
      ["boyd", "boom"],
      ["lund", "earR"],
      ["fixer", "arrayR"],
    ] as const) {
      const look = CAST[id].look;
      expect(design(look).parts, id).toContain(piece);
      expect(design({ ...look, likeness: BASE_FACE }).parts, id).not.toContain(piece);
      expect(design({ ...look, kit }).parts, id).not.toContain(piece);
      expect(design({ ...look, chrome }).parts, id).not.toContain(piece);
    }
    const own = design({ ...CAST.deacon.look, likeness: BASE_FACE });
    expect(own.f.optics).toBe(BASE_FACE.optics);
    expect(own.marks[7]).toBe(0);
  });
  it("fits stock implants on the authored side, keeping players free of costume hardware", () => {
    for (const wear of Object.keys(WORN) as Look["wear"][]) {
      for (const build of ["m", "w"] as const) {
        const costume = outfit(wear, build === "w");
        const extras = new Set(costume.extras);
        const named = { ...stock, wear, build };
        const { parts } = design(named);
        const right = extras.has("chromeArms") || extras.has("chromeArm");
        expect(parts.has("metalR"), wear).toBe(right);
        expect(parts.has("alloyHandR"), wear).toBe(right);
        expect(parts.has("metalL"), wear).toBe(extras.has("chromeArms"));
        expect(parts.has("alloyHandL"), wear).toBe(
          extras.has("chromeArms") || extras.has("chromeHand"),
        );
        expect(parts.has("legL"), wear).toBe(extras.has("chromeLeg"));
        expect(parts.has("legR"), wear).toBe(false);
        const shoe = costume.shoes ?? "boots";
        for (const side of ["R", "L"]) {
          const replaced = side === "L" && extras.has("chromeLeg");
          const feet = [...parts].filter(
            (p) => /^(boots|trainers|heels|shoes|platforms)[LR]$/.test(p) && p.endsWith(side),
          );
          expect(feet, wear).toEqual(replaced ? [] : [shoe + side]);
          expect(parts.has("light-" + shoe + side), wear).toBe(
            !replaced && extras.has("glowsoles"),
          );
        }
        const player = design({ ...named, likeness: BASE_FACE });
        expect([...player.limbs]).toEqual([0, 0, 0, 0]);
        expect(player.parts.has("handL") && player.parts.has("handR"), wear).toBe(true);
      }
    }
  });
  it("keeps a uniform cosmetic and differentiates the occupational kits", () => {
    const fitted = (name: keyof typeof CAST) => design(CAST[name].look);
    for (const [name, piece] of [
      ["aegis", "shell-aegis"],
      ["ox", "backpack"],
      ["media", "camera"],
      ["mercy", "medbag"],
      ["medtech", "cross"],
      ["oracle", "mantle"],
      ["vesper", "bag"],
      ["boyd", "insignia"],
      ["reyes", "gloveL"],
      ["noor", "skirt"],
      ["tech", "apron"],
      ["deacon", "cables"],
      ["hound", "studs"],
      ["saint", "chain"],
    ] as const) {
      expect(fitted(name).parts.has(piece), name).toBe(true);
      expect(CAST[name].look.kit).toBeUndefined();
    }
    expect(fitted("mercy").utility).toBe(true);
    expect(fitted("bulwark").utility).toBe(false);
    expect(design({ ...CAST.mercy.look, likeness: BASE_FACE }).parts).not.toContain("apron");
    expect(design({ ...CAST.bulwark.look, likeness: BASE_FACE }).armor).toBeUndefined();
  });
  it("shows the wearer's own ends below headgear on both frames and both mesh tiers", () => {
    const banks = ["board", "detail"].map(namesIn);
    const tails = {
      curls: "hat-curls",
      afro: "hat-curls",
      bob: "hat-bob",
      long: "hat-long",
      ponytail: "tieback",
      braids: "hat-braids",
    };
    const helmet = reviewDweller(
      new URLSearchParams({ model: "ember", head: "kevlar", guns: "" }),
    )!.appearance;
    for (const build of ["m", "w"] as const)
      for (const hair of CUTS) {
        const look = design({
          ...helmet,
          build,
          likeness: { ...helmet.likeness!, hair, frame: build === "m" ? "straight" : "curved" },
        });
        const wanted = Object.hasOwn(tails, hair) ? tails[hair as keyof typeof tails] : undefined;
        expect(
          [...look.parts].filter((k) => Object.values(tails).includes(k)),
          hair,
        ).toEqual(wanted ? [wanted] : []);
        expect(look.marks[0] === 0).toBe(hair === "bald");
        for (const part of look.surfaces)
          for (const bank of banks) expect(bank, part).toContain(part);
      }
    const garden = design(residentOf("ayu").appearance);
    expect(garden.parts).toContain("sunhat");
    expect(garden.parts).toContain("plait-low");
    expect(garden.parts.has("brim")).toBe(false);
    expect(design(CAST.coyote.look).parts).toContain("tieback");
    expect(design(CAST.lawman.look).parts.has("tieback")).toBe(false);
  });
  it("keeps eyewear independent of shells and a medic's cloth together", () => {
    expect(detailFile("glasses")).toBe(detailFile("shades"));
    expect(detailFile("shades")).not.toBe(detailFile("ballistic"));
    expect(detailFile("scrubMask")).toBe(detailFile("scrubcap"));
    expect(detailFile("scrubMask")).not.toBe(detailFile("respirator"));
  });
  it("uses actual head protection and uncovers the same person when it comes off", () => {
    const model = (head: string) =>
      design(reviewDweller(new URLSearchParams({ model: "ember", head, guns: "" }))!.appearance);
    const bare = model("");
    const bodyOnly = design(
      reviewDweller(new URLSearchParams({ model: "ember", body: "bodyweight_suit", guns: "" }))!
        .appearance,
    );
    expect(bodyOnly.parts.has("shell-bodyweight")).toBe(true);
    expect(bodyOnly.parts.has("hair-braids")).toBe(true);
    expect(bodyOnly.covered).toBe(false);
    expect(bare.parts.has("hair-braids")).toBe(true);
    const banks = ["board", "detail"].map(namesIn);
    for (const row of ARMOR.filter((a) => a.sp && a.locations.includes("head"))) {
      const worn = model(row.id);
      expect(worn.plate).toBe(bare.plate);
      expect(worn.parts.has("hair-braids")).toBe(false);
      expect(worn.parts.has("shield")).toBe(row.id === "metalgear");
      for (const piece of worn.surfaces)
        for (const names of banks) expect(names.has(piece), piece).toBe(true);
    }
  });
  it("sews the two shirt collars around the neck opening and reserves the tag rims for the close view", () => {
    for (const cut of ["ribbed", "jersey"]) {
      const name = "coat-" + cut;
      for (const file of ["board", detailFile(name)]) {
        const { vertices, indices, pieces } = readModel(bytes(file));
        const view = new DataView(vertices.buffer, vertices.byteOffset, vertices.byteLength);
        const cloth = pieces.find((p) => p.name === name)!;
        let collar = 0,
          tags = 0,
          firstRow = Infinity;
        for (const index of indices.subarray(cloth.first, cloth.first + cloth.count)) {
          const j = index * STRIDE;
          const z = view.getInt16(j + 4, true) / 16;
          const finish = vertices[j + 22];
          if (finish === FINISH.knit && z > 1520) collar++;
          if (finish === FINISH.nickel && z > 1320) tags++;
          // The black centre at the top of the source panel is empty
          // space. A front-facing triangle there paints a hole on the chest.
          if (
            finish === FINISH.fabric &&
            Math.abs(view.getInt16(j, true) / 16) < 24 &&
            view.getInt16(j + 2, true) > 0
          )
            firstRow = Math.min(firstRow, view.getInt16(j + 14, true) / 8);
        }
        expect(collar, name).toBeGreaterThan(0);
        expect(tags > 0, name).toBe(cut === "ribbed" && file !== "board");
        expect(firstRow, name).toBeGreaterThanOrEqual(97);
        expect(firstRow, name).toBeLessThan(127);
      }
    }
  });
  it("bends the Kevlar shoulder panels with the same two joints as the jacket sleeves", () => {
    for (const file of ["board", detailFile("pad-strap")]) {
      const { vertices, indices, pieces } = readModel(bytes(file));
      const panel = pieces.find((p) => p.name === "pad-strap")!;
      const stitched = new Set<string>(),
        free = new Set<string>();
      for (const i of indices.subarray(panel.first, panel.first + panel.count)) {
        const j = i * STRIDE;
        const arm = BONES[vertices[j + 6]!]!;
        const joint = BONES[vertices[j + 7]!]!;
        const weight = vertices[j + 23]!;
        if (joint === "chest" && weight > 0 && weight < 255) stitched.add(arm);
        if (weight === 0) free.add(arm);
      }
      expect([...stitched].sort()).toEqual(["armL", "armR"]);
      expect([...free].sort()).toEqual(["armL", "armR"]);
    }
  });
  it("fits a separate silhouette for every body protection on both sexes and both tiers", () => {
    const banks = ["board", "detail"].map(namesIn);
    for (const model of ["ember", "rook"]) {
      const variants = new Set<string>();
      for (const body of Object.keys(ARMOR_STYLE)) {
        const look = reviewDweller(new URLSearchParams({ model, body, guns: "" }))!.appearance;
        expect(look.kit?.body?.id).toBe(body);
        const { parts, armor, surfaces } = design(look);
        const tag = [...parts].find((p) => p.startsWith("pad-"));
        expect(tag).toBeDefined();
        variants.add(tag!);
        expect(armor?.dyes.every(Number.isFinite)).toBe(true);
        expect(
          readFileSync("public/images/people/models/" + armor!.sheet + ".webp").toString(
            "ascii",
            8,
            12,
          ),
        ).toBe("WEBP");
        expect(parts.has("knees")).toBe(["heavy_armorjack", "flak", "metalgear"].includes(body));
        expect(parts.has("servo")).toBe(body === "metalgear");
        expect(parts.has("coat-field")).toBe(false);
        for (const n of surfaces) for (const b of banks) expect(b.has(n), n).toBe(true);
      }
      expect(variants.size).toBe(Object.keys(ARMOR_STYLE).length);
    }
  });
  it("uses the actual sling and the matching cloth pattern at every protection level", () => {
    const models = ["board", "detail"].map(namesIn);
    for (const body of ["", ...Object.keys(ARMOR_STYLE)]) {
      const source = new URLSearchParams({ model: "rook", body, guns: "assault_rifle" });
      const look = reviewDweller(source)!.appearance;
      const straps = [...design(look).parts].filter((p) => p.startsWith("sling-"));
      expect(straps).toHaveLength(1);
      for (const names of models) expect(names.has(straps[0]!), straps[0]).toBe(true);
      source.set("guns", "heavy_pistol");
      const sidearm = reviewDweller(source)!.appearance;
      expect([...design(sidearm).parts].some((p) => p.startsWith("sling-"))).toBe(false);
    }
  });
  it("seats each load against the outer layer and keeps both meshes on the proper bone", () => {
    const banks = ["board", "detail"].map(namesIn);
    const lift = (carry: string, guns = "heavy_pistol,heavy_melee,assault_rifle") =>
      design(
        reviewDweller(new URLSearchParams({ model: "ember", body: "metalgear", guns, carry }))!
          .appearance,
      );
    const empty = lift("", "");
    expect(empty.rack?.docks.size).toBe(0);
    expect(empty.utility).toBe(false);
    const joints: Record<string, string> = {
      hipRig: "pelvis",
      backShield: "chest",
      deck: "pelvis",
      comms: "chest",
      scanner: "pelvis",
      medbag: "chest",
      backpack: "chest",
      bag: "chest",
      toolbelt: "pelvis",
      wideLoop: "pelvis",
      bladeLoop: "pelvis",
      railClip: "chest",
    };
    const checked = new Set<string>();
    for (const [bag, name] of [
      ["carryall", "bag"],
      ["tech_bag", "backpack"],
      ["medtech_bag", "medbag"],
    ] as const) {
      const kit = [bag, "cyberdeck", "medscanner", "techtool", "radio_communicator"];
      const setup = lift(kit.join(","));
      const full = lift([...kit, "bulletproof_shield"].join(","));
      expect(full.utility).toBe(true);
      expect(full.rack!.rear).toBeGreaterThan(setup.rack!.rear);
      expect(setup.rack!.rear).toBeGreaterThan(empty.rack!.rear);
      expect(setup.parts.has("backShield")).toBe(false);
      expect(setup.parts.has("bladeLoop")).toBe(true);
      expect(full.parts.has("bladeLoop")).toBe(false);
      for (const part of [
        name,
        "hipRig",
        "deck",
        "comms",
        "railClip",
        "scanner",
        "backShield",
        "wideLoop",
        "toolbelt",
      ]) {
        expect(full.rack!.docks.get(part)?.[3], part).toBe(1);
        expect(full.parts.has(part), part).toBe(true);
        for (const bank of banks) expect(bank.has(part), part).toBe(true);
      }
      const grip = mountFrame(restPose, "sling", full.look.kit!, full.rack, "held-rifle");
      expect(dot(grip.y, restPose.chest.z)).toBeLessThan(-0.9);
      expect(dot(grip.z, restPose.chest.y)).toBeCloseTo(0);
      expect(-grip.o[1] * 1000).toBeCloseTo(full.rack!.rear + 29);
      const hip = mountFrame(restPose, "hip", full.look.kit!, full.rack);
      expect(hip.o[0] * 1000).toBeCloseTo(full.rack!.hip);
      const sword = mountFrame(restPose, "sheath", full.look.kit!, full.rack);
      expect(point(sword, [0, 0.31, 0])[0]).toBeLessThan(-0.27);
    }
    for (const file of new Set(Object.keys(joints).map(detailFile))) {
      const { vertices, indices, pieces } = readModel(bytes(file));
      for (const p of pieces) {
        if (!Object.hasOwn(joints, p.name)) continue;
        checked.add(p.name);
        const bones = new Set<string>();
        for (let j = p.first; j < p.first + p.count; j++)
          bones.add(BONES[vertices[indices[j]! * STRIDE + 6]!]!);
        expect([...bones], p.name).toEqual([joints[p.name]]);
      }
    }
    expect(checked).toEqual(new Set(Object.keys(joints)));
  });
  it("dresses a player from fashion slots until protected by a helmet or suit", () => {
    const carry =
      "fashion:nomad_leathers:Hats,fashion:generic_chic:Glasses,fashion:urban_flash:Jewelry";
    const look = (model: string, head = "", body = "", extra = "") =>
      design(
        reviewDweller(new URLSearchParams({ model, guns: "", carry: carry + extra, head, body }))!
          .appearance,
      );
    for (const id of ["ember", "echo", "rook"]) {
      const street = look(id);
      expect(street.parts).toContain("brim");
      expect(street.parts).not.toContain("rounds");
      expect(street.parts).toContain("glasses");
      expect(street.parts).not.toContain("brimBadge");
      expect(design(CAST.lawman.look).parts).toContain("brimBadge");
      expect(street.parts).toContain("chain");
      const goggles = look(id, "", "", ",virtuality_goggles");
      expect(goggles.parts).not.toContain("glasses");
      expect(goggles.parts).toContain("screen");
      const geared = look(id, "metalgear", "metalgear");
      expect(geared.parts).toContain("shield");
      for (const tag of ["brim", "chain", "rounds", "glasses", "shades"])
        expect(geared.parts).not.toContain(tag);
    }
  });
  it("chooses a cut per purchased slot through the mirror and reuses both meshes", () => {
    const banks = ["board", "detail"].map(namesIn);
    const fits = new Set<string>(),
      shoes = new Set<string>();
    for (const style of FASHION_STYLES) {
      const mixed = reviewDweller(
        new URLSearchParams({
          model: "ember",
          guns: "",
          body: "light_armorjack",
          carry: "fashion:" + style.id + ":Bottoms,fashion:" + style.id + ":Footwear",
        }),
      )!;
      const gear = design(mixed.appearance);
      const street = design(mixed.outfits.street);
      expect(gear.trousers, style.name).toBe(street.trousers);
      expect(gear.shoes, style.name).toBe(street.shoes);
      expect(gear.shoes).toBe(mixed.appearance.kit?.footwear);
      expect(gear.trousers).toBe(mixed.appearance.kit?.bottoms);
      expect(gear.armor).toBeDefined();
      expect(street.armor).toBeUndefined();
      expect(mixed.outfits.casual.kit?.footwear).toBeUndefined();
      fits.add(gear.trousers);
      shoes.add(gear.shoes);
      for (const look of [gear, street])
        for (const part of look.surfaces)
          for (const bank of banks) expect(bank.has(part), part + " on " + style.name).toBe(true);
    }
    expect(fits).toEqual(new Set(["pressed", "plain", "slim", "cargo"]));
    expect(shoes).toEqual(new Set(["shoes", "boots", "heels", "trainers", "platforms"]));
  });
  it("keeps thigh pouches, scabbards, holsters and overlapping plates out of each other’s way", () => {
    function cargo(guns = "", body = "leathers", chrome = "") {
      return design(
        reviewDweller(new URLSearchParams({ model: "ember", body, guns, chrome }))!.appearance,
      ).parts;
    }
    const pouches = (guns: string) =>
      [...cargo(guns)].filter((id) => id.startsWith("satchel")).sort();
    expect(pouches("")).toEqual(["satchelL", "satchelR"]);
    expect(pouches("heavy_pistol")).toEqual(["satchelL"]);
    expect(pouches("heavy_melee")).toEqual(["satchelR"]);
    expect(pouches("heavy_melee,heavy_pistol")).toEqual([]);
    const gaiters = cargo("", "leathers", "cyberleg");
    expect(gaiters).toContain("riderBootL");
    expect(gaiters).not.toContain("riderBootR");
    for (const side of ["L", "R"]) {
      expect(cargo("", "metalgear")).toContain("tasset" + side);
      expect(cargo("", "metalgear")).not.toContain("satchel" + side);
      expect(design(CAST.kiln.look).parts).toContain("reflector" + side);
      expect(design(CAST.coyote.look).parts).toContain("riderBoot" + side);
    }
    const carrier = design(CAST.bulwark.look).parts;
    expect(carrier).toContain("tassetR");
    expect(carrier).toContain("holster");
    expect(carrier).not.toContain("satchelL");
    expect(design(CAST.ox.look).parts).toContain("satchelL");
    expect(carrier).not.toContain("satchelR");
    expect(design(CAST.saint.look).parts).not.toContain("satchelL");
  });
  it("leaves luminous soles on just the dressed leg and gives a full suit priority", () => {
    const carry = "fashion:businesswear:Bottoms,fashion:urban_flash:Footwear";
    const wear = (body: string) =>
      design(
        reviewDweller(
          new URLSearchParams({
            model: "rook",
            carry,
            guns: "",
            chrome: "cyberleg",
            body,
          }),
        )!.appearance,
      );
    const suit = wear("");
    expect(suit.trousers).toBe("pressed");
    expect(suit.parts).toContain("legR");
    expect(suit.parts).toContain("trainersL");
    expect(suit.parts).toContain("light-trainersL");
    expect(suit.parts).not.toContain("trainersR");
    expect(suit.parts).not.toContain("light-trainersR");
    expect(suit.parts).not.toContain("satchelL");
    expect(suit.parts).not.toContain("satchelR");
    expect(wear("bodyweight_suit").trousers).toBe("slim");
    const powered = wear("metalgear");
    expect(powered.parts).toContain("knees");
    expect(powered.parts).toContain("bootsL");
    expect(powered.trousers).toBe("cargo");
  });
  it("uses each purchased trouser material from waist to cuff on both meshes", async () => {
    const bottom = (style: string) =>
      design(
        reviewDweller(
          new URLSearchParams({
            model: "rook",
            carry: "fashion:" + style + ":Bottoms",
            guns: "",
          }),
        )!.appearance,
      );
    expect(bottom("nomad_leathers").trouserSheet).toBeNull();
    const noor = design(CAST.noor.look);
    expect(noor.parts.has("skirt")).toBe(true);
    expect(noor.trouserSheet).toBe("carbon");
    const cache = new Map<string, ReturnType<typeof readModel>>();
    for (const [style, cut, sheet, finish, size] of [
      ["generic_chic", "plain", "denim", FINISH.denim, 1254],
      ["urban_flash", "slim", "carbon", FINISH.carbon, 1254],
      ["businesswear", "pressed", "tailored", FINISH.dress, 1024],
    ] as const) {
      const wear = bottom(style);
      expect(wear.trouserSheet).toBe(sheet);
      expect(
        await sharp(readFileSync("public/images/people/models/" + sheet + ".webp")).metadata(),
      ).toMatchObject({ width: size, height: size });
      for (const name of [cut, "calf-" + cut + "L", "calf-" + cut + "R"]) {
        expect(wear.parts).toContain(name);
        for (const file of ["board", detailFile(name)]) {
          if (!cache.has(file)) cache.set(file, readModel(bytes(file)));
          const { pieces, vertices, indices } = cache.get(file)!;
          const part = pieces.find((p) => p.name === name)!;
          expect(part, name).toBeDefined();
          const surfaces = new Set<number>();
          for (let j = part.first; j < part.first + part.count; j++)
            surfaces.add(vertices[indices[j]! * STRIDE + 22]!);
          expect(surfaces, name).toContain(finish);
        }
      }
    }
  });
  it("selects the sneaker and dress atlas only for feet that actually wear it", async () => {
    const dress = (chrome = "", carry = "", body = "") =>
      design(
        reviewDweller(new URLSearchParams({ model: "ember", chrome, carry, body, guns: "" }))!
          .appearance,
      );
    for (const item of ["fashion:businesswear:Footwear", "fashion:urban_flash:Footwear"]) {
      const plain = dress("", item),
        single = dress("cyberleg", item),
        pair = dress("cyberleg,cyberleg", item);
      expect(plain.footwear).toBe(true);
      expect(single.footwear).toBe(true);
      expect(pair.footwear).toBe(false);
      expect(pair.parts).toContain("legR");
      expect(pair.parts).toContain("legL");
      expect(dress("", item, "metalgear").footwear).toBe(false);
    }
    expect(design(CAST.solo.look).footwear).toBe(false);
    expect(
      await sharp(readFileSync("public/images/people/models/footwear.webp")).metadata(),
    ).toMatchObject({ width: 1536, height: 1024 });
    for (const file of new Set(["board", detailFile("shoesL"), detailFile("trainersL")])) {
      const { pieces, vertices, indices } = readModel(bytes(file));
      for (const side of ["R", "L"])
        for (const [piece, finish] of [
          ["trainers", FINISH.runner],
          ["shoes", FINISH.monk],
        ] as const) {
          if (file !== "board" && detailFile(piece + side) !== file) continue;
          const part = pieces.find((p) => p.name === piece + side)!;
          expect(part, piece + side).toBeDefined();
          const surfaces = new Set<number>();
          for (let j = part.first; j < part.first + part.count; j++)
            surfaces.add(vertices[indices[j]! * STRIDE + 22]!);
          expect(surfaces).toContain(finish);
          expect(surfaces).toContain(FINISH.sock);
          expect(surfaces).toContain(FINISH.tread);
        }
    }
  });
  it("replaces only the occupied calf and hand with fitted chrome", () => {
    const banks = ["board", "detail"].map(namesIn);
    for (const body of ["", "metalgear", "bodyweight_suit", "leathers"]) {
      const example = (chrome: string) =>
        reviewDweller(new URLSearchParams({ model: "echo", guns: "", body, chrome }))!.appearance;
      const covered = design(example("cyberarm,realskinn_covering,cyberleg,realskinn_covering"));
      expect(covered.parts.has("handL")).toBe(true);
      const shoe = body ? "boots" : "trainers";
      expect(covered.parts.has(shoe + "R")).toBe(true);
      expect(covered.parts.has("legR")).toBe(false);
      const plated = example(
        "cyberarm,plastic_covering,cyberarm_cyberdeck,cyberleg,superchrome_covering,skate_foot,jump_booster",
      );
      const { parts, limbs, trousers, surfaces } = design(plated);
      expect(Array.from(limbs)).toEqual([0, 2, 3, 0]);
      for (const tag of [
        "handR",
        "metalL",
        shoe + "L",
        "calf-" + trousers + "L",
        "legR",
        "skateR",
        "thrusterR",
      ])
        expect(parts.has(tag), tag).toBe(true);
      expect(parts.has("readerL")).toBe(body !== "metalgear");
      for (const tag of [
        "handL",
        "metalR",
        shoe + "R",
        "calf-" + trousers + "R",
        "legL",
        "skateL",
        "thrusterL",
      ])
        expect(parts.has(tag), tag).toBe(false);
      for (const names of banks) for (const tag of surfaces) expect(names.has(tag), tag).toBe(true);
      const bare = example("cyberarm,cyberleg").chrome!;
      expect(hardwareMesh(bare, true).tris.length).toBe(0);
      expect(hardwareMesh(bare).tris.length).toBeGreaterThan(0);
      const tools = example("cyberarm,wolvers,interface_plugs").chrome!;
      expect(hardwareMesh(tools, true).tris.length).toBeGreaterThan(0);
    }
  });
  it("places optical rails and audio sockets only at the chosen sites", () => {
    const chrome: NonNullable<Look["chrome"]> = {
      sites: [
        { side: "left", site: "eye", options: ["targeting_scope"], finish: "alloy" },
        { side: "right", site: "ear", options: ["sensor_array"], finish: "alloy" },
        { side: "right", site: "arm", options: [], finish: "superchrome_covering" },
        { side: "left", site: "arm", options: [], finish: "realskinn_covering" },
      ],
      devices: [],
      installed: [],
      techhair: false,
      chemskin: false,
      tattoo: false,
      threading: false,
      links: false,
      watch: false,
      woman: true,
      sleeves: true,
      metalgear: false,
      color: "#fabc54",
    };
    const { parts } = design({ ...person, chrome });
    for (const expectPart of ["eyeL", "scopeL", "earR", "arrayR", "metalR", "handL"])
      expect(parts).toContain(expectPart);
    for (const absent of ["eyeR", "scopeR", "earL", "arrayL", "metalL", "handR"])
      expect(parts).not.toContain(absent);
  });
  it("packs smooth strand directions separately from a hand on both mesh tiers", () => {
    for (const file of [boardFile("hair-long"), detailFile("hair-long")]) {
      const { vertices } = readModel(bytes(file));
      const data = new DataView(vertices.buffer, vertices.byteOffset, vertices.byteLength);
      let encoded = 0,
        geometric = 0;
      const directions = new Set<number>();
      for (let i = 0; i < vertices.length; i += STRIDE) {
        if (vertices[i + 22] !== FINISH.strand) continue;
        const x = data.getInt8(i + 30),
          y = data.getInt8(i + 31);
        if (x === 0 && y === 0) {
          geometric++;
          continue;
        }
        if (vertices[i + 11]! < 8 || vertices[i + 11] === 11)
          throw Error("Hair data interpreted as finger curl");
        encoded++;
        directions.add(data.getUint16(i + 30));
      }
      // Both broad locks with an interpolated direction and single
      // strands using their own geometric tangent are present.
      expect(encoded, file).toBeGreaterThan(0);
      expect(geometric, file).toBeGreaterThan(0);
      expect(directions.size, file).toBeGreaterThan(64);
    }
  });
  it("meets both lips on the same registered crease before the jaw opens", () => {
    const heads = ["solo", ...SITTINGS.map((id) => "fitted-" + id + "-base")];
    for (const file of heads.flatMap((name) => [boardFile(name), detailFile(name)])) {
      const { vertices } = readModel(bytes(file));
      const view = new DataView(vertices.buffer, vertices.byteOffset, vertices.byteLength);
      const upper = new Map<string, number>();
      const lower = new Map<string, number>();
      const bite: number[] = [];
      let depth = 0;
      for (let i = 0; i < vertices.length; i += STRIDE) {
        if (view.getInt8(i + 11) !== LIP_FLEX) continue;
        const mm = (offset: number) => view.getInt16(i + offset, true) / 32;
        const phase = mm(28);
        if (phase < 0 || phase > 1) continue;
        const opening = mm(26);
        if (!opening) continue;
        depth = Math.max(depth, -mm(24));
        // Signed offsets on the curved seam must describe a single
        // upper bite plane within the two channels' packing precision.
        bite.push(view.getInt16(i + 4, true) / 16 - view.getInt8(i + 30) / 3);
        // Both loops must meet even after packing. Match the actual
        // xyz and portrait coordinates, not just the number of points.
        const key = [0, 2, 4, 12, 14].map((k) => view.getInt16(i + k, true)).join("/");
        if (phase === 0) upper.set(key, opening);
        if (phase === 1) lower.set(key, opening);
      }
      expect(upper.size, file).toBeGreaterThan(4);
      expect(Math.max(...bite) - Math.min(...bite), file).toBeLessThanOrEqual(1 / 16 + 1 / 3);
      const gaps = [...upper].map(([point, z]) => z - lower.get(point)!);
      expect(
        gaps.every((g) => g > 0 && g < 7.2),
        file,
      ).toBe(true);
      expect(Math.max(...gaps), file).toBeGreaterThan(6.6);
      if (!isBoardFile(file)) expect(depth, file).toBeGreaterThan(2.8);
    }
  });
  it("closes both eyelids on each mesh and carries the lashes with them in close-ups", () => {
    const heads = ["solo", ...SITTINGS.map((id) => "fitted-" + id + "-base")];
    for (const file of heads.flatMap((name) => [boardFile(name), detailFile(name)])) {
      const { vertices } = readModel(bytes(file));
      const view = new DataView(vertices.buffer, vertices.byteOffset, vertices.byteLength);
      const lids = new Set<number>();
      const lashes = new Set<number>();
      for (let i = 0; i < vertices.length; i += STRIDE) {
        // Flex 8 is the blink. Test the downward stroke in packed millimetres.
        if (vertices[i + 11] !== 8 || view.getInt16(i + 28, true) >= -7 * 32) continue;
        const side = Math.sign(view.getInt16(i, true));
        if (vertices[i + 22] === FINISH.lid) lids.add(side);
        if (vertices[i + 22] === FINISH.ink) lashes.add(side);
      }
      expect(lids, file).toEqual(new Set([-1, 1]));
      expect(lashes, file).toEqual(new Set(isBoardFile(file) ? [] : [-1, 1]));
    }
  });
  it("fits all eight finger curls and both opposing thumbs in the original vertex stride", () => {
    expect(STRIDE).toBe(32);
    for (const file of ["board", detailFile("handR")]) {
      const { vertices } = readModel(bytes(file));
      const nails = new Set<string>();
      const digits = new Set<number>(),
        thumbs = new Set<string>();
      for (let i = 0; i < vertices.length; i += STRIDE) {
        const flex = vertices[i + 11]!;
        const bone = BONES[vertices[i + 6]!]!;
        if (vertices[i + 22] === FINISH.nail) nails.add(bone + ":" + flex);
        if (flex < 8) {
          if (vertices[i + 6] !== vertices[i + 7])
            throw Error("Digit needs an independent bend on " + bone);
          if (vertices[i + 22] === FINISH.nail && vertices[i + 23]! < 192)
            throw Error("Nail outside tip");
        }
        if (flex === 11) {
          thumbs.add(bone);
          // Progress on the thumb lives in the first of the two curl
          // bytes. The other fingers store an offset in their palm plane.
          if (vertices[i + 30]! > 120 || vertices[i + 31])
            throw Error("Invalid thumb axis on " + bone);
        } else if (vertices[i + 22] === FINISH.strand) {
          // On a hair vertex these same bytes carry the direction of
          // the lock. No finger can be driven by that channel.
          if (flex < 8) throw Error("Strand attached to finger " + flex);
        } else if (flex === (SHOULDER_FLEX & 0xff)) {
          // The arc coordinates belong only to the sewn shoulder.
          const arm = BONES[vertices[i + 7]!];
          if (
            bone !== "chest" ||
            (arm !== "armR" && arm !== "armL") ||
            vertices[i + 30]! > CAP_ROWS
          )
            throw Error("Invalid shoulder arc on " + bone);
        } else if (flex === (LIP_FLEX & 0xff)) {
          // Upper bite alignment occupies just one signed curl byte
          // on the head. Neither the hand nor a strand may use it.
          if (bone !== "head" || vertices[i + 22] !== FINISH.head || vertices[i + 31])
            throw Error("Invalid lip offset on " + bone);
        } else if (vertices[i + 30] || vertices[i + 31]) {
          if (flex >= 8 || bone !== (flex < 4 ? "handR" : "handL"))
            throw Error("Invalid finger on " + bone);
          digits.add(flex);
        }
      }
      expect([...thumbs].sort()).toEqual(["handL", "handR"]);
      expect(digits.size).toBe(8);
      expect(nails.size).toBe(file === "board" ? 0 : 10);
    }
  });
  it("preserves independent moving assemblies, weapon tips and Magpie's two visor masks", () => {
    const rigs = FIGURE_PARTS.filter(isMachine);
    expect(rigs).toHaveLength(3);
    expect(isMachine("thing-car")).toBe(false);
    for (const id of rigs) {
      const { vertices, pieces } = readModel(bytes(detailFile(id)));
      const view = new DataView(vertices.buffer, vertices.byteOffset, vertices.byteLength);
      expect(pieces).toHaveLength(1);
      expect(pieces[0]!.name).toBe(id);
      expect(pieces[0]!.shadow).toBeGreaterThan(0);
      const joints = new Map<string, number[][]>();
      for (let i = 0; i < vertices.length; i += STRIDE) {
        const joint = BONES[vertices[i + 6]!]!;
        if (vertices[i + 6] !== vertices[i + 7]) throw Error(id + " flexes at byte " + i);
        const points = joints.get(joint) ?? [];
        points.push([0, 2, 4].map((d) => view.getInt16(i + d, true) / 16));
        joints.set(joint, points);
      }
      const tip = (name: string) => Math.max(...joints.get(name)!.map((p) => p[1]!));
      expect(joints.has("pelvis")).toBe(true);
      if (id === "thing-turret") {
        expect(joints.has("chest")).toBe(true);
        expect(tip("armL")).toBe(600);
        expect(tip("armR")).toBe(600);
        continue;
      }
      const hunter = id === "thing-hunter";
      for (const { bone, at } of hunter ? FANS : ROTORS) {
        const points = joints.get(bone)!;
        const radii = points.map((p) => Math.hypot(p[0]! - at[0] * 1000, p[1]! - at[1] * 1000));
        expect(Math.min(...radii)).toBeLessThan(1);
        expect(Math.max(...radii)).toBeLessThan(hunter ? 212 : 139);
      }
      if (hunter) {
        expect(joints.has("head")).toBe(true);
        expect(tip("grip")).toBe(640);
        expect(tip("foreL")).toBeGreaterThan(490);
        expect(tip("foreR")).toBeGreaterThan(490);
        const red = finishOf(CAST.magpie.look.colors);
        const cyan = finishOf({ ...CAST.magpie.look.colors, glow: "#3affff" });
        expect(cyan[6]).toBeLessThan(red[6]!);
        expect(cyan[7]).toBeGreaterThan(red[7]!);
      }
    }
  });
  for (const tier of ["board", "detail"])
    it("can draw each packed " + tier + " surface and its own shadow", () => {
      const names = namesIn(tier);
      // Logical slots can be shared. The meshes tested here must be
      // the ones the game will bind, including fitted replacements.
      for (const retired of [
        "base",
        "septum",
        "beard-mustache",
        "beard-stubble",
        "beard-goatee",
        "beard-full",
      ])
        expect(names.has(retired), retired).toBe(false);
      for (const name of [
        "head",
        "vex",
        "handL",
        "handR",
        "metalL",
        "metalR",
        "pants",
        "bootsL",
        "bootsR",
        "calf-cargoL",
        "calf-cargoR",
        "rifle",
      ])
        expect(names.has(name), name).toBe(true);
      for (const id of FIGURE_PARTS.filter((k) => k.startsWith("held-")))
        expect(names.has(heldSurface(id)), id).toBe(true);
      for (const file of filesFor(tier)) {
        const { vertices, indices, pieces } = readModel(bytes(file));
        const fileOf = tier === "board" ? boardFile : detailFile;
        for (const part of pieces) expect(fileOf(part.name), part.name).toBe(file);
        for (const id of FIGURE_PARTS.filter((k) => k.startsWith("held-"))) {
          const name = heldSurface(id);
          if (fileOf(name) !== file) continue;
          const ranges = pieces.filter((p) => p.name === name);
          expect(ranges, name).toHaveLength(1);
          const p = ranges[0]!;
          const bones = new Set<string>();
          for (let j = p.first; j < p.first + p.count; j++) {
            const joint = vertices[indices[j]! * STRIDE + 6]!;
            bones.add(BONES[joint]!);
          }
          expect([...bones].sort(), name).toEqual(
            id === "held-shield"
              ? ["foreL"]
              : id === "held-tank"
                ? ["chest"]
                : id === "held-claws"
                  ? ["handL", "handR"]
                  : ["grip"],
          );
        }
        let front = 0,
          shadow = pieces[0]!.start;
        for (const p of pieces) {
          expect(p.first).toBe(front);
          expect(p.start).toBe(shadow);
          front += p.count;
          shadow += p.shadow;
        }
        expect(front).toBe(pieces[0]!.start);
        expect(shadow).toBe(indices.length);
        const { elements, blocks } = elementBlocks({ vertices, indices, pieces });
        expect(
          blocks.flatMap((b) => b.pieces),
          file,
        ).toEqual(pieces);
        // Keep all single-cut portrait packs on the same compact indices as
        // board. A few extra flyaways can otherwise double the element buffer.
        if (tier === "board" || pieces.every((piece) => piece.name.startsWith("hair-"))) {
          expect(elements.byteLength, file).toBe(indices.byteLength / 2);
          expect(blocks.length).toBeLessThan(8);
        }
        for (const block of blocks)
          for (const p of block.pieces) {
            const same = (offset: number, count: number) => {
              for (let i = offset; i < offset + count; i++) {
                const n = elements[i]!;
                if (
                  block.base + n !== indices[i] ||
                  (elements instanceof Uint16Array && n === 65535)
                )
                  throw Error("Incorrect index for " + file + "/" + p.name);
              }
            };
            same(p.first, p.count);
            same(p.start, p.shadow);
          }

        const max = Math.max(...Object.values(FINISH));
        for (let i = 0; i < vertices.length; i += STRIDE) {
          if (
            vertices[i + 6]! >= BONES.length ||
            vertices[i + 7]! >= BONES.length ||
            vertices[i + 22]! > max
          )
            throw Error("Unknown material or bone at " + i);
        }
      }
    });
  it("rejects truncated, incompatible and out-of-bounds geometry before upload", () => {
    const b = bytes("board");
    expect(() => readModel(b.slice(0, -4))).toThrow();
    const u = new DataView(b);
    u.setUint32(b.byteLength - 4, 0x80000000, true);
    expect(() => readModel(b)).toThrow();
    u.setUint32(0, 0, true);
    expect(() => readModel(b)).toThrow();
  });
});
