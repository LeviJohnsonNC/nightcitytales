import { readFileSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { BASE_FACE, readLikeness } from "@/engine/likeness";
import { playerAppearance } from "@/features/play/people/appearance";
import { CAST } from "@/features/skirmish/skirmishCast";
import { exampleFor, reviewDweller } from "../examples";
import { inMirror } from "../style";
import { AS_WORN } from "@/engine/homeRoom/wardrobe";
import { design } from "../models/design";
import { FINISH, readModel, STRIDE, type Model } from "../models/format";
import { earOffsets } from "../models/library";
import { needsEquipment } from "../models/material";
import { boardFile, detailFile, needsFittings } from "../models/packs";
import { proportions } from "../models/proportions";
import { fittedPiece, SITTINGS } from "../models/sittings";
import { landmarks, type Traced } from "../../../../tools/art/models/landmarks";

const cache = new Map<string, Model>();
function file(name: string) {
  if (!cache.has(name)) {
    const packed = readFileSync("public/images/people/models/" + name + ".bin");
    cache.set(name, readModel(new Uint8Array(gunzipSync(packed)).buffer));
  }
  return cache.get(name)!;
}
const ember = exampleFor("ember")!;

describe("paired portrait fittings", () => {
  it("only compiles the extra eye and cloth treatment for scenes using fitted meshes", () => {
    const original = [design(CAST.solo.look)];
    const fitted = [
      design(CAST.saint.look),
      design(CAST.netrunner.look),
      design(CAST.exec.look),
      design(CAST.nomad.look),
      design(ember.appearance),
    ];
    for (const tier of [boardFile, detailFile]) {
      const standard = original.flatMap((model) => [...model.surfaces].map(tier));
      expect(needsFittings(new Set(standard))).toBe(false);
      for (const model of fitted) {
        const extra = [...model.surfaces].map(tier);
        expect(needsFittings(new Set(extra))).toBe(true);
        expect(needsFittings(new Set([...standard, ...extra]))).toBe(true);
      }
    }
  });
  it("can light a fitted sitting without the equipment branches until the first piece needs one", () => {
    for (const id of [
      "detail",
      "fitted-sol",
      "fitted-koa",
      "footwear",
      "clubber",
      "evening",
      "ties",
    ])
      expect(needsEquipment(file(id).vertices), id).toBe(false);
    for (const id of [
      "board",
      "thing-drone",
      "thing-hunter",
      "thing-turret",
      "cyberlegs",
      "vest-kevlar",
      "guards",
      "visors",
      "faceplates",
      "hats",
      "loadout",
      "spectacles",
    ])
      expect(needsEquipment(file(id).vertices), id).toBe(true);
    // A shared file can contain skin, a garment and just one optional
    // finish at the very end. Ignore the rest of the packed attributes.
    const vertices = new Uint8Array(3 * STRIDE).fill(FINISH.vest);
    for (const [i, id] of [FINISH.skin, FINISH.fabric, FINISH.belting].entries())
      vertices[i * STRIDE + 22] = id;
    expect(needsEquipment(vertices)).toBe(false);
    vertices[2 * STRIDE + 22] = FINISH.titanium;
    expect(needsEquipment(vertices)).toBe(true);
  });
  it("loads only the worn cut and fits each board look inside the pilot's shared body budget", () => {
    const pilotBoard = 1_504_416;
    for (const [id, { look, thing }] of Object.entries(CAST)) {
      if (thing) continue;
      const { surfaces } = design(look);
      const packs = new Set([...surfaces].map(boardFile));
      let bytes = 0;
      for (const pack of packs) {
        bytes += statSync("public/images/people/models/" + pack + ".bin").size;
        for (const piece of file(pack).pieces)
          if (piece.name.startsWith("hair-")) expect(surfaces, id).toContain(piece.name);
      }
      expect(bytes, id).toBeLessThan(pilotBoard);
    }
    expect(detailFile("fitted-oscar-beard-stubble")).not.toBe(
      detailFile("fitted-oscar-beard-full"),
    );
    expect(detailFile("shell-bunker")).toBe(detailFile("sling-bunker"));
    expect(detailFile("shell-bunker")).not.toBe(detailFile("shell-vector"));
  });
  it("mounts a dedicated head for every human, keeping Vex's original", () => {
    for (const [id, { look, thing }] of Object.entries(CAST)) {
      if (thing) continue;
      const d = design({ ...look });
      expect(d.sitting, id).toBe(id === "solo" ? undefined : d.plate);
      if (id === "solo") expect(d.surfaces).toBe(d.parts);
      expect(d.surfaces, id).toContain(id === "solo" ? "solo" : "fitted-" + d.plate + "-base");
    }
    const media = design(CAST.media.look);
    const custom = design(ember.appearance);
    expect(media.plate).toBe(custom.plate);
    expect(media.shape).not.toEqual(custom.shape);
    expect(media.relief).not.toEqual(custom.relief);
    for (const change of [
      { brow: "heavy" },
      { nose: "wide" },
      { eyes: "wide" },
      { age: "mature" },
      { face: "heart" },
      { frame: "straight" },
    ] as const) {
      const other = design(
        playerAppearance(ember.name, { ...ember.look, likeness: { ...ember.traits, ...change } }),
      );
      expect(other.sitting).toBe(other.plate);
      expect([other.plate, other.shape, other.relief]).not.toEqual([
        custom.plate,
        custom.shape,
        custom.relief,
      ]);
    }
    const switched = design({ ...CAST.netrunner.look, likeness: BASE_FACE });
    expect(switched.sitting).toBe(switched.plate);
    expect(switched.surfaces.has("fitted-nia-harness")).toBe(false);
  });
  it("follows a saved structure across identities, dyes and equipped loadouts", () => {
    const traits = readLikeness(JSON.parse(JSON.stringify(ember.traits)))!;
    const appearance = playerAppearance("Somebody else", {
      ...ember.look,
      likeness: {
        ...traits,
        hair: "buzz",
        color: "#241133",
        skin: "#bd7b62",
        optics: "mirrorshades",
        beard: "full",
        metal: "septum",
      },
    });
    const changed = design(appearance);
    expect(changed.sitting).toBe("kaia");
    expect(changed.f.skin).toBe("#bd7b62");
    expect(changed.parts).toContain("shades");
    expect(changed.surfaces).toContain("fitted-kaia-septum");
    const armed = reviewDweller(
      new URLSearchParams(
        "model=ember&body=light_armorjack&head=kevlar&chrome=cybereye,targeting_scope,cyberarm,light_tattoo",
      ),
    )!;
    const inGear = design(armed.appearance);
    expect(inGear.sitting).toBe("kaia");
    expect(inGear.armor).toBeTruthy();
    expect(inGear.surfaces.has("fitted-kaia-hair-braids")).toBe(false);
    expect([...inGear.surfaces]).toContainEqual(expect.stringMatching(/^fitted-kaia-eye[LR]$/));
    for (const plan of [
      changed,
      inGear,
      design(ember.appearance),
      design(CAST.netrunner.look),
      design(CAST.nomad.look),
      design(CAST.exec.look),
    ]) {
      expect(plan.surfaces.has("base")).toBe(false);
      for (const part of plan.surfaces) {
        for (const tier of [boardFile(part), detailFile(part)])
          expect(
            file(tier).pieces.some((p) => p.name === part && p.count > 0),
            part + " in " + tier,
          ).toBe(true);
      }
    }
  });
  it("fits signature hair only to exposed hairstyles and keeps Diesel's cut off shared portraits", () => {
    const nullLook = design(CAST.netrunner.look);
    const sterling = design(CAST.exec.look);
    const diesel = design(CAST.nomad.look);
    const braids = design(ember.appearance);
    expect(braids.surfaces).toContain("fitted-kaia-hair-braids");
    expect(braids.surfaces.has("hair-braids")).toBe(false);
    expect(nullLook.surfaces).toContain("fitted-nia-fringe");
    expect(sterling.surfaces).toContain("fitted-ren-hair-bun");
    expect(sterling.surfaces.has("hair-bun")).toBe(false);
    expect(diesel.surfaces).toContain("fitted-canyon-beard-goatee");
    expect(diesel.surfaces).toContain("fitted-canyon-beard-mustache");
    expect(diesel.marks[3]).toBe(1);
    const custom = design(
      playerAppearance("Any", {
        ...ember.look,
        likeness: { ...ember.traits, beard: "goatee", hair: "bun" },
      }),
    );
    expect(custom.surfaces).toContain("hair-bun");
    expect(custom.marks[15]).not.toBe(sterling.marks[15]);
    expect(custom.surfaces).toContain("fitted-kaia-beard-goatee");
    expect(custom.marks[3]).toBe(0);
    expect([...custom.surfaces].some((s) => s.includes("canyon") || s.includes("ren-"))).toBe(
      false,
    );
  });
  it("keeps the jacket trim, knee shells and strap on their own garments", () => {
    const exec = design(CAST.exec.look);
    expect(exec.trouserSheet).toBe("tailored");
    expect(exec.parts.has("slim")).toBe(false);
    expect(exec.surfaces.has("fitted-ren-lapel")).toBe(true);
    const nomad = design(CAST.nomad.look);
    expect(nomad.parts).toContain("bag");
    expect(nomad.parts).toContain("scarf");
    expect(nomad.surfaces.has("scarf")).toBe(false);
    expect(nomad.surfaces).toContain("fitted-canyon-scarf");
    expect(nomad.surfaces.has("sling-hide")).toBe(false);
    expect(nomad.surfaces).toContain("fitted-canyon-messenger");
    for (const model of [nomad, design(CAST.netrunner.look)]) {
      expect(model.surfaces.has("knees")).toBe(false);
      expect(model.surfaces).toContain("fitted-" + model.sitting + "-knees");
    }
    const { outfits } = reviewDweller(
      new URLSearchParams(
        "model=ember&carry=medtech_bag&chrome=cyberarm,cybereye&body=light_armorjack",
      ),
    )!;
    const street = {
      ...AS_WORN,
      wear: "street",
      cut: "racer",
      color: "cinder",
      print: "jackal",
    } as const;
    const jacket = design(inMirror(outfits, street));
    const racing = "racing-trim";
    // Keep the actual cut through a change of facial source, without
    // making the second wearer load the first one's geometry.
    const other = design({ ...inMirror(outfits, street), likeness: BASE_FACE });
    expect(other.sitting).not.toBe("kaia");
    expect(other.surfaces).toContain(racing);
    expect(boardFile(racing)).toBe("board");
    expect(detailFile(racing)).toBe(detailFile("rider"));
    const suit = design(CAST.lund.look);
    expect(suit.surfaces).toContain("satin-lapels");
    expect(suit.surfaces).not.toContain("fitted-ren-lapel");
    expect(nomad.surfaces).not.toContain(racing);
    expect(design(CAST.solo.look).surfaces).not.toContain(racing);
    expect(jacket.surfaces).toContain(racing);
    for (const tier of [boardFile(racing), detailFile(racing)]) {
      expect(file(tier).pieces.some((part) => part.name === racing && part.count > 0)).toBe(true);
    }
    for (const wear of ["equipped", "home"] as const) {
      const look = design(inMirror(outfits, { ...street, wear }));
      expect(look.surfaces.has(racing)).toBe(false);
      expect(!!look.armor).toBe(wear === "equipped");
      expect(look.sitting).toBe("kaia");
      expect(look.limbs).toEqual(jacket.limbs);
    }
    expect(design(inMirror(outfits, { ...street, cut: "duster" })).surfaces.has(racing)).toBe(
      false,
    );
  });
  it("seats the shared ears at the temple and jaw of every head at both levels", () => {
    const widths = SITTINGS.map((id) => {
      const name = fittedPiece(id, "base")!;
      const high = earOffsets(file(detailFile(name)).vertices);
      const low = earOffsets(file(boardFile(name)).vertices);
      for (const i of [0, 1] as const) {
        expect(Math.abs(high[i]), id).toBeLessThan(9);
        expect(Math.abs(high[i] - low[i]), id).toBeLessThan(0.75);
      }
      return high;
    });
    // In particular the lower anchor must fit both the light Tech's
    // narrow jaw and the square jaw under the same high bun.
    const width = (id: (typeof SITTINGS)[number]) => widths[SITTINGS.indexOf(id)]!;
    expect(width("koa")[0] - width("cy")[0]).toBeGreaterThan(3);
    expect(width("koa")[1] - width("cy")[1]).toBeGreaterThan(8);
  });
  it.each(SITTINGS)("keeps %s's far eye on the face as the head turns", (id) => {
    // Measure the shipped points, including the lower resolution used
    // on the board. A round skull used to pull the outside corners
    // 18–34 mm behind the tear ducts and hide most of the far iris.
    const name = fittedPiece(id, "base")!;
    const yaw = (32 * Math.PI) / 180;
    for (const tier of [detailFile(name), boardFile(name)]) {
      const { vertices } = file(tier);
      const view = new DataView(vertices.buffer, vertices.byteOffset, vertices.byteLength);
      const eyes = [-1, 1].map(() => ({
        inside: { x: 0, depth: 0 },
        outside: { x: 0, depth: 0 },
        lowerRim: false,
        socket: 0,
        samples: 0,
      }));
      for (let i = 0; i < vertices.length; i += STRIDE) {
        const mm = (offset: number) => view.getInt16(i + offset, true) / 16;
        const x = mm(0);
        const eye = eyes[x < 0 ? 0 : 1]!;
        const finish = vertices[i + 22];
        if (finish === FINISH.cornea) {
          const u = view.getInt16(i + 16, true) / 8;
          if (u === 0) eye.inside = { x: Math.abs(x), depth: mm(2) };
          if (u === 256) eye.outside = { x: Math.abs(x), depth: mm(2) };
        } else if (finish === FINISH.lid && view.getInt16(i + 18, true) < 0) {
          eye.lowerRim = true;
        } else if (finish === FINISH.head && mm(2) > 48 && Math.abs(x) > 6 && Math.abs(x) < 36) {
          const row = view.getInt16(i + 14, true) / 8;
          if (row >= 395 && row < 426) {
            eye.socket += vertices[i + 21]! / 255;
            eye.samples++;
          }
        }
      }
      for (const { inside, outside, lowerRim, socket, samples } of eyes) {
        const width = outside.x - inside.x;
        const fall = inside.depth - outside.depth;
        const across = width * Math.cos(yaw);
        const retreat = fall * Math.sin(yaw);
        expect(width, tier).toBeGreaterThan(24);
        expect(fall, tier).toBeGreaterThan(1);
        expect(fall, tier).toBeLessThan(12);
        expect((across - retreat) / (across + retreat), tier).toBeGreaterThan(0.62);
        expect(lowerRim, tier).toBe(true);
        expect(socket / samples, tier).toBeGreaterThan(0.6);
        expect(socket / samples, tier).toBeLessThan(0.94);
      }
    }
  });
  it.each(SITTINGS)("keeps %s on the same landmarks across detail levels", (id) => {
    const name = fittedPiece(id, "base")!;
    function landmarks(tier: string) {
      const { vertices: v, pieces, indices } = file(tier);
      const view = new DataView(v.buffer, v.byteOffset, v.byteLength);
      const piece = pieces.find((p) => p.name === name)!;
      const points = new Set(indices.subarray(piece.first, piece.first + piece.count));
      const eyelids = new Set<number>();
      const eyes = new Map(
        [-1, 1].map((sign): [number, { high: number; low: number; closed: number }] => [
          sign,
          { high: 0, low: Infinity, closed: Infinity },
        ]),
      );
      let chin = Infinity,
        nose = 0,
        crown = 0,
        width = 0;
      let lit = 0,
        front = 0;
      for (const point of points) {
        const offset = point * STRIDE;
        const read = (index: number) => view.getInt16(offset + index, true) / 16;
        const finish = v[offset + 22];
        if (finish === FINISH.lid && v[offset + 11] === 8 && read(28) < -11)
          eyelids.add(Math.sign(read(0)));
        const eye = eyes.get(Math.sign(read(0)));
        if (eye && Math.abs(Math.abs(read(0)) - 32) < 5) {
          if (finish === FINISH.cornea) {
            eye.high = Math.max(eye.high, read(4));
            eye.low = Math.min(eye.low, read(4));
          } else if (finish === FINISH.lid && v[offset + 11] === 8) {
            eye.closed = Math.min(eye.closed, read(4) + read(28) * 0.5);
          }
        }
        if (finish !== FINISH.head) continue;
        chin = Math.min(chin, read(4));
        nose = Math.max(nose, read(2));
        width = Math.max(width, read(0));
        crown = Math.max(crown, read(4));
        if (read(2) > 70 && Math.abs(read(0)) < 38 && Math.abs(read(4) - 1657) < 55) {
          front++;
          if (view.getInt8(offset + 9) > 30) lit++;
        }
      }
      expect(eyelids).toEqual(new Set([-1, 1]));
      for (const eye of eyes.values()) {
        expect(eye.high - eye.low).toBeGreaterThan(5.6);
        expect(eye.closed).toBeLessThan(eye.low);
      }
      expect(lit / front).toBeGreaterThan(0.94);
      expect(crown - chin).toBeGreaterThan(224);
      expect(crown - chin).toBeLessThan(256);
      expect(nose).toBeGreaterThan(104);
      expect(nose).toBeLessThan(118);
      return [chin, nose, width, crown];
    }
    const full = landmarks(detailFile(name)),
      room = landmarks(boardFile(name));
    // A different camera must not give the same person a different profile.
    for (const [i, mm] of full.entries()) expect(Math.abs(room[i]! - mm)).toBeLessThan(1.6);
  });

  const heads = ["solo", ...SITTINGS.map((id) => fittedPiece(id, "base")!)];
  const headPairs = [
    ...heads.map((name) => [detailFile(name), boardFile(name)] as const),
    ["totentanz/krail", "board-totentanz/krail"] as const,
    ["totentanz/ember", "board-totentanz/ember"] as const,
    ["performance/ember", "board-performance/ember"] as const,
  ];
  it.each(["", "board-"])(
    "retains Ember’s topology, fittings, UVs and expression channels in the %sreview mesh",
    (prefix) => {
      const base = file(prefix + "totentanz/ember"),
        sculpt = file(prefix + "performance/ember");
      expect(sculpt.pieces).toEqual(base.pieces);
      expect(sculpt.indices.length).toBe(base.indices.length);
      expect(sculpt.indices.every((index, i) => index === base.indices[i])).toBe(true);
      expect(sculpt.vertices.length).toBe(base.vertices.length);
      let moved = 0;
      for (let i = 0; i < base.vertices.length; i++) {
        if (base.vertices[i] === sculpt.vertices[i]) continue;
        const offset = i % STRIDE;
        if (offset < 6) moved++;
        else if (offset < 8 || offset >= 11) throw Error("Changed a rig or material byte at " + i);
      }
      expect(moved).toBeGreaterThan(100);
    },
  );
  it("keeps the fixed rim and moving lid on separate triangles at both distances", () => {
    // The shader reads the sign of W once per triangle so adjacent pixels
    // use the same texture derivatives all the way to the edge of the rim.
    for (const [near, far] of headPairs) {
      if (near === detailFile("solo")) continue;
      for (const tier of [near, far]) {
        const { vertices, indices } = file(tier);
        const view = new DataView(vertices.buffer, vertices.byteOffset, vertices.byteLength);
        const lid = (i: number) => {
          const start = indices[i]! * STRIDE;
          return vertices[start + 22] === FINISH.lid
            ? Math.sign(view.getInt16(start + 18, true))
            : 0;
        };
        const signs = new Set<number>();
        for (let i = 0; i < indices.length; i += 3) {
          const side = lid(i);
          if (side !== lid(i + 1) || side !== lid(i + 2))
            throw Error(`Mixed eyelid at ${tier} index ${i}`);
          if (side) signs.add(side);
        }
        expect(signs, tier).toEqual(new Set([-1, 1]));
      }
    }
  });
  it("keeps wide noses at their measured width and leaves the other controls available", () => {
    // The runtime doesn't load the tracing tables. Check every registration
    // against them here, including narrow and average starting widths.
    for (const id of SITTINGS) {
      const width = (nose: typeof BASE_FACE.nose) =>
        proportions(id, { ...BASE_FACE, nose }).relief[0]!;
      const broad = id === "canyon" || (id in landmarks && landmarks[id as Traced][4] >= 15);
      expect(width(broad ? "wide" : "straight"), id).toBe(0);
      expect(width("straight")).toBeLessThan(width("wide"));
      expect(width("narrow")).toBeLessThan(width("straight"));
    }
  });
  it("carries each brow's arch and pigment on the forehead at both distances", () => {
    const profiles = new Map<string, number>();
    for (const [near, far] of headPairs) {
      if (near === detailFile("solo")) continue;
      for (const tier of [near, far]) {
        const { vertices } = file(tier);
        const view = new DataView(vertices.buffer, vertices.byteOffset, vertices.byteLength);
        const sides = new Set<number>();
        const heights = new Set<number>();
        let total = 0,
          count = 0;
        for (let i = 0; i < vertices.length; i += STRIDE) {
          if (vertices[i + 22] !== FINISH.head || view.getInt16(i + 2, true) < 48 * 16) continue;
          const x = view.getInt16(i + 12, true) / 8 - 447.5;
          const y = view.getInt16(i + 14, true) / 8;
          if (Math.abs(x) < 56 || Math.abs(x) > 145 || y < 310 || y > 382) continue;
          const rise = view.getInt8(i + 30),
            strength = view.getInt8(i + 31);
          if (rise < 20 || rise > 94 || strength < 0 || strength > 126)
            throw Error("Invalid brow on " + tier);
          heights.add(rise);
          sides.add(Math.sign(x));
          total += strength;
          count++;
        }
        expect(sides, tier).toEqual(new Set([-1, 1]));
        expect(heights.size, tier).toBeGreaterThan(1);
        profiles.set(tier, total / count);
      }
      expect(Math.abs(profiles.get(near)! - profiles.get(far)!), near).toBeLessThan(8);
    }
    // Sparse brows and dark brows shouldn't receive the same amount of pigment.
    expect(profiles.get("fitted-cy")!).toBeLessThan(profiles.get("fitted-nia")!);
  });
  it.each(headPairs)("keeps a smooth bridge, cheek and chin on %s and %s", (near, far) => {
    for (const tier of [near, far]) {
      const { vertices } = file(tier);
      const view = new DataView(vertices.buffer, vertices.byteOffset, vertices.byteLength);
      const pole = new Set<number>();
      const bridge: { row: number; forward: number }[] = [];
      let bottom = Infinity,
        closed = true;
      let ridge = -Infinity,
        pad = -Infinity,
        lip = -Infinity,
        chin = -Infinity,
        fold = Infinity;
      for (let i = 0; i < vertices.length; i += STRIDE) {
        if (vertices[i + 22] !== FINISH.head) continue;
        const row = view.getInt16(i + 14, true) / 8;
        const side = Math.abs(view.getInt16(i, true)) / 16;
        const forward = view.getInt16(i + 2, true) / 16;
        if (!side && forward > 56 && row >= 359 && row <= 430) bridge.push({ row, forward });
        if (row < 454) continue;
        // The last texture row can cover several rings. A split point
        // or a flipped normal on the lowest one is visible from below.
        const up = view.getInt16(i + 4, true);
        if (up < bottom) {
          bottom = up;
          closed = true;
          pole.clear();
        }
        if (up === bottom) {
          closed &&= side === 0 && view.getInt8(i + 10) === -127;
          pole.add(forward);
        }
        // Compare the bone and the cheek beneath it along the same oblique
        // viewing direction. Exclude the nose, lips and the temple.
        if (side > 23 && side < 64) {
          const projection = 0.6 * side + 0.8 * forward;
          if (Math.abs(row - 463) < 9) ridge = Math.max(ridge, projection);
          if (Math.abs(row - 552) < 9) pad = Math.max(pad, projection);
        }
        if (side || forward < 56) continue;
        if (row > 575 && row < 645) lip = Math.max(lip, forward);
        if (row > 649 && row < 681) fold = Math.min(fold, forward);
        if (row > 675 && row < 729) chin = Math.max(chin, forward);
      }
      // Lashes can lead the nose in the side plate. A second peak between
      // the brows and the upper nose produces a hard horizontal glint.
      const depths = bridge.sort((a, b) => a.row - b.row).map((p) => p.forward);
      expect(depths.length, tier).toBeGreaterThanOrEqual(4);
      const peak = depths.map(
        (value, i) =>
          value - Math.max(Math.min(...depths.slice(0, i + 1)), Math.min(...depths.slice(i))),
      );
      expect(Math.max(...peak), tier).toBeLessThan(1);
      expect(pole.size).toBe(1);
      expect(closed).toBe(true);
      expect(ridge - pad).toBeGreaterThan(-3);
      expect(ridge - pad).toBeLessThan(3.5);
      expect(chin - fold).toBeGreaterThan(0.5);
      expect(chin - fold).toBeLessThan(4);
      expect(lip - chin).toBeGreaterThan(2);
      expect(lip - chin).toBeLessThan(11);
    }
  });
});
