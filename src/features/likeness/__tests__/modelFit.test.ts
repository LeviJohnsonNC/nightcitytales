import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { Body } from "@/features/skirmish/figures/body";
import { at, dot, mul, sub, type V } from "@/features/play/people/frames";
import { TROUSER_TAPER } from "../models/tailor";
import { bind } from "../models/hands";
import { BONES } from "@/features/play/people/bones";
import {
  CAP_PI,
  CAP_ROWS,
  COLLAR_FLEX,
  CUFF_FLEX,
  EAR_FLEX,
  SHOULDER_FLEX,
  FINISH,
  readModel,
  STRIDE,
  type Model,
} from "../models/format";
import { boardFile, detailFile } from "../models/packs";
import { SITTINGS } from "../models/sittings";
import { garment, MATERIALS, type Pattern } from "../models/wardrobe";

// Compare the delivered vertices after quantization and compression. Two
// points coincident in REST will separate on motion unless the bone matches.
function meshes(fileOf: (part: string) => string) {
  const loaded = new Map<string, Model>();
  return (name: string) => {
    const file = fileOf(name);
    if (!loaded.has(file)) {
      const bytes = gunzipSync(readFileSync("public/images/people/models/" + file + ".bin"));
      loaded.set(file, readModel(new Uint8Array(bytes).buffer));
    }
    const { vertices, pieces, indices } = loaded.get(file)!;
    // A garment may have separate, non-adjacent draw ranges on each side.
    const used = new Set<number>();
    for (const piece of pieces) {
      if (piece.name !== name) continue;
      for (const i of indices.subarray(piece.first, piece.first + piece.count)) used.add(i);
    }
    if (!used.size) throw new Error("Missing mesh " + name);
    const view = new DataView(vertices.buffer, vertices.byteOffset, vertices.byteLength);
    return [...used].map((i) => {
      const j = i * STRIDE;
      const mm = (offset: number) => view.getInt16(j + offset, true) / 16;
      const w = vertices[j + 23]!;
      return {
        x: mm(0),
        y: mm(2),
        z: mm(4),
        flex: view.getInt8(j + 11),
        weight: w,
        normal: [view.getInt8(j + 8), view.getInt8(j + 9), view.getInt8(j + 10)] as V,
        first: BONES[vertices[j + 6]!],
        next: BONES[vertices[j + 7]!],
        curl: view.getUint16(j + 30, true),
        pad: view.getInt8(j + 30) / 3,
        spread: view.getInt8(j + 31) / 3,
        flexY: view.getInt16(j + 24, true) / 32,
        flexZ: view.getInt16(j + 26, true) / 32,
        flexW: view.getInt16(j + 28, true) / 32,
        finish: vertices[j + 22],
        bone: w === 0 ? BONES[vertices[j + 6]!] : w === 255 ? BONES[vertices[j + 7]!] : undefined,
      };
    });
  };
}
type Point = ReturnType<ReturnType<typeof meshes>>[number];
const fixed = (points: Point[]) =>
  new Set(points.filter((p) => p.bone).map((p) => [p.x, p.y, p.z, p.bone].join(",")));
const shared = (a: Set<string>, b: Set<string>) => [...a].filter((p) => b.has(p)).length;
const cuts = Object.keys(MATERIALS) as Pattern[];

describe("garment fit", () => {
  for (const [name, tier] of [
    ["close", detailFile],
    ["board", boardFile],
  ] as const) {
    it(
      "holds the " + name + " shield above the floor in cover and through an injured stride",
      () => {
        const shield = meshes(tier)("held-shield");
        expect(shield.every((p) => p.bone === "foreL")).toBe(true);
        // Transform the delivered edges, including the lower corners,
        // through the live forearm with the same bind pose as the renderer.
        const f = bind.foreL;
        const edges = shield
          .filter((p) => p.finish === FINISH.frame)
          .map(({ x, y, z }): V => {
            const offset = sub([x / 1000, y / 1000, z / 1000], f.o);
            return [dot(offset, f.x), dot(offset, f.y), dot(offset, f.z)];
          });
        expect(edges.length).toBeGreaterThan(0);
        for (const spec of [
          { woman: true, build: 1 },
          { woman: false, build: 1.2 },
        ]) {
          const rig = new Body({ x: 0, y: 0 }, 0, spec, "runner", "heavyPistol");
          rig.behind = true;
          const clearance = () => {
            const { foreL, handL, head } = rig.bones;
            expect(handL.o[1] - head.o[1]).toBeGreaterThan(0.145);
            let floor = Infinity;
            for (const v of edges) floor = Math.min(floor, at(foreL, v)[2]);
            expect(floor).toBeGreaterThan(0);
          };
          for (const mode of ["ready", "low", "hunker", "tall", "ready"] as const) {
            rig.mode = mode;
            rig.settle();
            clearance();
          }
          rig.pace = 5.5;
          rig.lame = true;
          rig.crouched = 1;
          for (let i = 0; i < 78; i++) {
            rig.at = { x: 0, y: ((i + 1) * rig.pace) / 60 };
            rig.update(1000 / 60);
            clearance();
          }
        }
      },
    );
    it("keeps the " + name + " skirt, trim and waistband on the shared two-leg drape", () => {
      const skirt = meshes(tier)("skirt");
      // The shader blends this pair into the pelvis by the waist. Trim
      // authored as a single leg would peel off on the first long stride.
      expect(skirt.every((p) => p.first === "thighL" && p.next === "thighR")).toBe(true);
      for (const ring of [skirt.filter((p) => p.z > 1020), skirt.filter((p) => p.z < 750)]) {
        expect(ring.some((p) => p.weight < 12)).toBe(true);
        expect(ring.some((p) => p.weight > 243)).toBe(true);
        expect(ring.some((p) => Math.abs(p.weight - 128) < 12)).toBe(true);
      }
    });
    it("finishes the trouser taper before the " + name + " mesh switches to leg fitting", () => {
      const points = meshes(tier);
      for (const part of ["pants", "pressed", "plain", "slim"]) {
        const rows = points(part);
        for (const side of ["R", "L"]) {
          const leg = "thigh" + side;
          const knee = rows.filter((p) => p.first === leg);
          expect(knee.length, part).toBeGreaterThan(0);
          expect(Math.max(...knee.map((p) => p.z)), part).toBeLessThan(TROUSER_TAPER.thigh);
          const taper = rows.filter(
            (p) => p.next === leg && p.z > TROUSER_TAPER.thigh && p.z < TROUSER_TAPER.hip,
          );
          expect(taper.length, part).toBeGreaterThan(0);
          expect(
            taper.every((p) => p.first === "pelvis"),
            part,
          ).toBe(true);
        }
      }
    });
    it("seats each folded cuff inside the tall uppers in the " + name + " mesh", () => {
      const points = meshes(tier);
      for (const side of ["L", "R"]) {
        const tops = ["boots", "platforms", "heels"].map((last) => {
          const upper = points(last + side).filter(
            (p) => p.finish === (last === "heels" ? FINISH.shoe : FINISH.boot),
          );
          const height = Math.max(...upper.map((p) => p.z));
          const lip = upper.filter((p) => p.z === height);
          expect(lip.length).toBeGreaterThan(8);
          expect(lip.every((p) => p.bone === "shin" + side)).toBe(true);
          return height;
        });
        for (const style of ["slim", "plain", "pressed", "cargo"]) {
          const part = "calf-" + style + side;
          const cuff = points(part).filter((p) => p.flex === CUFF_FLEX);
          expect(cuff.length, part).toBeGreaterThan(0);
          expect(
            cuff.every((p) => p.bone === "shin" + side),
            part,
          ).toBe(true);
          // A low shoe needs the whole hem. The same cut in a boot should
          // turn in and finish 2–4 cm under its rim, centred on the shin.
          expect(Math.min(...cuff.map((p) => p.z)), part).toBeLessThan(180);
          const tucked = cuff.map((p) => ({
            x: Math.abs(p.x + p.flexY),
            y: p.y + p.flexZ,
            z: p.z + p.flexW,
          }));
          const hem = Math.min(...tucked.map((p) => p.z));
          for (const top of tops) {
            expect(top - hem, part).toBeGreaterThan(20);
            expect(top - hem, part).toBeLessThan(40);
          }
          const edge = tucked.filter((p) => p.z < hem + 5);
          expect(
            edge.every((p) => Math.abs(p.x - 161) < 38 && Math.abs(p.y - 26) < 44),
            part,
          ).toBe(true);
        }
      }
    });
    it("keeps the zip, pockets and belt on their own joints in the " + name + " mesh", () => {
      const points = meshes(tier);
      const belt = points("belt");
      expect(belt.some((p) => p.finish === FINISH.waistband)).toBe(true);
      expect(belt.every((p) => p.bone === "pelvis")).toBe(true);
      const zip = points("coat-clubber").filter((p) => p.finish === FINISH.zipper);
      expect(zip.some((p) => p.z > 1420 && p.bone === "chest")).toBe(true);
      expect(zip.some((p) => p.z < 1060 && p.weight > 220)).toBe(true);
      const slits = points("slim").filter((p) => p.finish === FINISH.zipper);
      expect(slits.length).toBeGreaterThan(0);
      expect(slits.every((p) => p.flex === 9)).toBe(true);
      // The pocket-facing edge can move out on either hip, including
      // the left one used by a resting Tech or Rockerboy.
      for (const side of [-1, 1]) {
        const edge = slits.filter((p) => p.x * side > 0);
        expect(edge.some((p) => p.flexY * side > 12)).toBe(true);
        expect(edge.every((p) => p.flexY * side >= 0)).toBe(true);
      }
    });
  }
});

describe("shoulder fit", () => {
  for (const [name, tier, stations] of [
    ["close", detailFile, 40],
    ["board", boardFile, 16],
  ] as const) {
    it(
      "joins every sleeveless cut to both natural and artificial arms in the " + name + " mesh",
      () => {
        const points = meshes(tier);
        const garments = cuts
          .filter((c) => MATERIALS[c][2] === "bare")
          .map(
            (c) =>
              [c, fixed(points("coat-" + c).filter((p) => p.finish === FINISH.fabric))] as const,
          );
        for (const side of ["L", "R"])
          for (const skin of ["bare", "bionic"]) {
            const label = skin + "-shoulder" + side;
            const cap = points(label);
            expect(
              cap.some((p) => !p.bone),
              label,
            ).toBe(true);
            // The reach shape can move only the interior of this cap.
            // No displacement is allowed at either stitched boundary.
            const displacement = (p: Point) => Math.hypot(p.flexY, p.flexZ, p.flexW);
            expect(
              cap.every((p) => p.flex === SHOULDER_FLEX),
              label,
            ).toBe(true);
            expect(
              cap.some((p) => displacement(p) > 5),
              label,
            ).toBe(true);
            expect(
              cap.every((p) => !p.bone || displacement(p) === 0),
              label,
            ).toBe(true);
            // Every row and radial station on the arc must survive
            // quantization. Losing either byte twists a raised shoulder.
            const rings = new Set(cap.map((p) => p.pad * 3));
            expect(Math.min(...rings)).toBe(0);
            expect(Math.max(...rings)).toBe(CAP_ROWS);
            expect(rings.size).toBe(tier === detailFile ? 19 : 8);
            const angles = new Set(cap.map((p) => p.spread * 3));
            expect(angles.size).toBe(stations);
            expect(Math.min(...angles)).toBe(-CAP_PI);
            expect(cap.length).toBe(rings.size * angles.size);
            const seams = fixed(cap);
            for (const [cut, cloth] of garments)
              expect(shared(seams, cloth), cut + " " + label).toBe(stations);
            expect(shared(seams, fixed(points(skin + side))), label).toBe(stations);
          }
      },
    );
    it("keeps the " + name + " wristbands facing out and attached during a turn", () => {
      const points = meshes(tier);
      for (const side of ["L", "R"] as const) {
        const fore = bind[side === "L" ? "foreL" : "foreR"];
        const offset = (p: Point) => sub([p.x, p.y, p.z], mul(fore.o, 1000));
        const along = (p: Point) => dot(offset(p), fore.y);
        const band = points("wrist" + side).filter((p) => p.finish === FINISH.jacket);
        expect(band.length).toBeGreaterThan(0);
        const facing = band.map((p) => dot(p.normal, sub(offset(p), mul(fore.y, along(p)))));
        expect(Math.min(...facing)).toBeGreaterThan(0);
        const arm = points("bare" + side).filter((p) => along(p) > 234);
        expect(arm.length).toBeGreaterThan(0);
        const errors = [...band, ...arm].map((p) => {
          const t = Math.max(0, (along(p) - 233) / 57);
          const fraction = p.next === "hand" + side ? p.weight / 255 : 0;
          return Math.abs(fraction - t * t * (3 - 2 * t));
        });
        expect(Math.max(...errors)).toBeLessThan(0.004);
      }
    });
  }

  it("fits the opening only on bare arms and keeps the elbow under a short sleeve", () => {
    for (const special of cuts) {
      const parts = new Set<string>();
      const { fabric } = garment("clubber", undefined, parts, false, true, { special });
      const length = MATERIALS[special][2];
      expect(fabric[2], special).toBe(Number(length === "bare"));
      for (const [arm, side] of [
        ["bare", "L"],
        ["bionic", "R"],
      ] as const) {
        expect(parts.has(arm + "-shoulder" + side), special).toBe(length === "bare");
        expect(parts.has(arm + side), special).toBe(length === "bare" || length === "short");
      }
    }
  });
});

describe("neck fit", () => {
  it("shades only the four throats inside lined stand collars", () => {
    const raised = cuts.filter(
      (special) => garment("clubber", undefined, new Set(), false, false, { special }).highCollar,
    );
    expect(raised.sort()).toEqual(["clubber", "field", "shell", "splice"]);
  });
  for (const [name, tier] of [
    ["close", detailFile],
    ["board", boardFile],
  ] as const) {
    const points = meshes(tier);
    it("mounts the " + name + " ears, hoops and cuff on the same two anchors", () => {
      const ears = points("head").filter((p) => p.finish === FINISH.face);
      const studs = points("earrings");
      for (const surface of [ears, studs]) {
        expect(new Set(surface.map((p) => Math.sign(p.x)))).toEqual(new Set([-1, 1]));
        expect(surface.some((p) => p.z < 1631)).toBe(true);
        expect(surface.some((p) => p.z > 1659)).toBe(true);
        expect(surface.every((p) => p.bone === "head" && p.flex === EAR_FLEX)).toBe(true);
      }
    });
    it("fits the " + name + " optics outside the moving lids and above the cheek", () => {
      for (const id of ["vex", ...SITTINGS]) {
        for (const side of ["L", "R"]) {
          const part = (id === "vex" ? "" : "fitted-" + id + "-") + "optic" + side;
          const rail = points(part);
          const sign = side === "R" ? 1 : -1;
          // The iris centres are 32 mm from midline. Leave the whole
          // orbital rim free, including the blink and the lower lid.
          expect(
            rail.every((p) => p.bone === "head" && sign * p.x > 53 && p.z > 1662),
            part,
          ).toBe(true);
          expect(
            rail.some((p) => p.finish === FINISH.glow && p.z > 1680),
            part,
          ).toBe(true);
        }
      }
    });
    it("blends the " + name + " throat from the head down into the chest", () => {
      const neck = points("head").filter((p) => p.finish === FINISH.neck);
      expect(new Set(neck.map((p) => p.bone))).toEqual(new Set(["head", undefined, "chest"]));
      expect(neck.some((p) => p.flex === COLLAR_FLEX)).toBe(false);
    });
    it("keeps the " + name + " stands clear of the chin and anchored at the clavicles", () => {
      for (const cut of ["clubber", "splice", "shell", "field"]) {
        const coat = points("coat-" + cut);
        const collar = coat.filter((p) => p.flex === COLLAR_FLEX);
        // Positive clearance is also a divisor in the nod deformation.
        expect(
          collar.every(
            (p) => p.bone === "chest" && p.flexY - p.flexZ > 30 && p.finish !== FINISH.fabric,
          ),
          cut,
        ).toBe(true);
        const centre = collar.filter((p) => Math.abs(p.x) < 16);
        const front = centre.filter((p) => p.y > 0);
        const back = centre.filter((p) => p.y < 0);
        expect(front.length, cut).toBeGreaterThan(0);
        expect(back.length, cut).toBeGreaterThan(0);
        const chin = Math.max(...front.map((p) => p.flexY + 1500));
        expect(chin, cut).toBeLessThan(1554);
        expect(Math.min(...back.map((p) => p.flexY + 1500)) - chin, cut).toBeGreaterThan(24);
        if (cut === "clubber") {
          // The buckle and piping move with the collar. The chest
          // plate below them must stay still when the head bows.
          expect(collar.some((p) => p.finish === FINISH.brushed)).toBe(true);
          expect(collar.some((p) => p.finish === FINISH.glow)).toBe(true);
          expect(
            coat.some((p) => p.finish === FINISH.brushed && p.z < 1480 && p.flex !== COLLAR_FLEX),
          ).toBe(true);
        }
      }
    });
  }
});

describe("hair anchors", () => {
  for (const [name, tier] of [
    ["close", detailFile],
    ["board", boardFile],
  ] as const) {
    it("shortens the " + name + " face-framing locks by their fall to the collar", () => {
      const vertices = meshes(tier)("hair-long");
      // Side locks use the forward length adjustment. A fixed tip
      // displacement used to turn the shortest ends back over the jaw.
      const tips = vertices.filter((p) => p.flex === 10 && p.flexZ > 1.1 && p.flexW < -10);
      expect(tips.length).toBeGreaterThan(50);
      const atJaw = tips.filter((p) => p.z > 1535);
      expect(atJaw.length).toBeGreaterThan(10);
      expect(atJaw.every((p) => p.z - p.flexW < 1640)).toBe(true);
      expect(tips.every((p) => -p.flexW <= (1660 - p.z) * 0.35 + 8)).toBe(true);
    });
    it("keeps both pins fixed to the head and the ends loose on the " + name + " mesh", () => {
      const vertices = meshes(tier)("hair-bun");
      // A packed fibre direction keeps the sheen continuous across
      // the low-poly ribbons in a room as well as in a close-up.
      expect(vertices.some((p) => p.finish === FINISH.strand && p.curl !== 0 && p.z > 1780)).toBe(
        true,
      );
      const pins = vertices.filter((p) => p.finish === FINISH.brushed);
      expect(pins.every((p) => p.bone === "head" && p.flex < 0)).toBe(true);
      for (const side of [-1, 1]) {
        expect(pins.some((p) => side * p.x > 65 && p.z > 1810)).toBe(true);
        expect(
          vertices.some(
            (p) =>
              p.finish === FINISH.strand &&
              p.flex === 10 &&
              side * p.x > 55 &&
              p.y > 54 &&
              p.z < 1650,
          ),
        ).toBe(true);
      }
    });
  }
});

describe("knuckles", () => {
  for (const [name, tier, loop] of [
    ["close", detailFile, 16],
    ["board", boardFile, 8],
  ] as const) {
    it("carries three joint lengths and a signed pad on every " + name + " digit", () => {
      const points = meshes(tier);
      for (const material of ["hand", "glove", "alloyHand"])
        for (const side of ["R", "L"]) {
          const hand = points(material + side);
          const offset = side === "R" ? 0 : 4;
          const length: number[] = [];
          for (let i = 0; i < 4; i++) {
            const finger = hand.filter((p) => p.flex === offset + i);
            const root = finger.filter((p) => p.weight === 0);
            const tip = finger.find((p) => p.weight === 255)!;
            const segments = [tip.flexY, tip.flexZ, tip.flexW];
            expect(segments.every((n) => n > 14)).toBe(true);
            expect(root.length).toBeGreaterThan(2);
            expect(root.every((p) => !p.curl && !p.flexY && !p.flexZ && !p.flexW)).toBe(true);
            expect(finger.some((p) => p.pad > 6) && finger.some((p) => p.pad < -6)).toBe(true);
            expect(Math.sign(tip.spread)).toBe(i < 2 ? 1 : -1);
            length.push(segments.reduce((a, b) => a + b, 0));
            for (const p of finger) {
              const links = [p.flexY, p.flexZ, p.flexW];
              if (links.some((n, j) => n < 0 || n > segments[j]!))
                throw Error("Invalid bend on " + material + side + i);
            }
          }
          expect(length[1]).toBeGreaterThan(length[0]!);
          expect(length[2]).toBeGreaterThan(length[3]! + 7);
        }
    });
    it("joins all four moving digits across the " + name + " palm", () => {
      const points = meshes(tier);
      for (const [side, start] of [
        ["R", 0],
        ["L", 4],
      ] as const) {
        const skin = points("hand" + side).filter((p) => p.finish === FINISH.skin);
        const palm = fixed(skin.filter((p) => p.flex === -1));
        const roots = skin.filter((p) => p.flex >= start && p.flex < start + 4 && p.weight === 0);
        // The joint lengths, radius and splay all vanish here so
        // neither a closed fist nor an open hand can move this seam.
        expect(roots.length).toBe(4 * loop);
        expect(
          roots.every((p) => p.curl === 0 && p.flexY === 0 && p.flexZ === 0 && p.flexW === 0),
        ).toBe(true);
        expect(shared(palm, fixed(roots))).toBe(loop * 2.5);
        const row = (i: number) => fixed(roots.filter((p) => p.flex === start + i));
        for (let i = 1; i <= 3; i++) expect(shared(row(i - 1), row(i))).toBe(1 + loop / 4);
      }
    });
  }
});
