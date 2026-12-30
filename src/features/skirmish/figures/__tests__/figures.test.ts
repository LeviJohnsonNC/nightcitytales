import { readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { seededRng } from "@/engine";
import { CHARACTERS, SETUPS, startSkirmish } from "@/engine/skirmish";
import { BONES, REST } from "@/features/play/people/bones";
import { BUILT, FIGURE_PARTS } from "@/features/play/people/figureParts";
import { PLACE, readMesh } from "@/features/play/people/meshFile";
import { MADE } from "@/features/play/people/peopleSheet";
import { wardrobeOf } from "../../skirmishCast";
import { Body } from "../body";
import { fitSheet, nextSheetHeight } from "../studio";
import { Flying } from "../flying";
import { changeHands } from "../handling";
import * as moves from "../moves";

const DIR = "public/images/people/figures";

describe("the figures' files", () => {
  it("are one for everything anybody is made of, and no others", () => {
    expect(readdirSync(DIR).sort()).toEqual(FIGURE_PARTS.map((p) => `${p}.fig`).sort());
  });
  it("have somebody to wear them: a fight never asks for one that is not there", () => {
    for (const setup of SETUPS)
      for (const who of CHARACTERS)
        for (const part of wardrobeOf(startSkirmish(setup, seededRng(1), who)))
          expect(FIGURE_PARTS).toContain(part);
  });
  it("read back as something that can be drawn and moved", () => {
    const matter = new Set<number>(Object.values(MADE));
    for (const part of FIGURE_PARTS) {
      const packed = readFileSync(`${DIR}/${part}.fig`);
      expect(packed.length, part).toBeLessThan(275_000);
      const m = readMesh(gunzipSync(packed));
      expect(m.corners, part).toBeGreaterThan(200);
      expect(m.tris.length % 3, part).toBe(0);
      expect(
        m.tris.every((i) => i < m.corners),
        part,
      ).toBe(true);
      expect(
        m.made.every((k) => matter.has(k)),
        part,
      ).toBe(true);
      expect(
        m.bones.every((b) => b < BONES.length),
        part,
      ).toBe(true);
      // Every corner is held by its bones exactly once over, or it drifts off as they move.
      let held = true;
      for (let i = 0; i < m.corners; i++)
        held &&=
          m.pull[i * 4]! + m.pull[i * 4 + 1]! + m.pull[i * 4 + 2]! + m.pull[i * 4 + 3]! === 255;
      expect(held, part).toBe(true);
      if (!/^(held|thing)/.test(part))
        for (let i = 2; i < m.place.length; i += 3) {
          const z = m.place[i]! / PLACE;
          if (z < -0.05 || z > 2.3) throw new Error(`${part} has a corner at ${z} m`);
        }
    }
  });
});

const MANNERS = ["runner", "rusher", "heavy", "ghost", "suit"] as const;
const KINDS = ["heavyPistol", "smg", "shotgun", "rifle", "sword"] as const;
const MODES = ["ready", "aim", "low", "lowAim", "tall", "hunker", "stagger", "calm"] as const;
const bodies = MANNERS.map((manner, i) => {
  const kind = KINDS[i]!;
  return new Body({ x: 3, y: 5 }, i, Object.values(BUILT)[i]!, manner, kind);
});
/** Nobody's joints fly off, their feet stay out of the floor and their head stays on. */
function whole(body: Body, doing: string) {
  for (const bone of BONES)
    for (const n of [...body.bones[bone].o, ...body.bones[bone].y])
      if (!Number.isFinite(n) || Math.abs(n) > 2.6) throw new Error(`${doing}: ${bone} at ${n}`);
  const head = body.bones.head.o[2];
  if (head < 0.35 || head > 2) throw new Error(`${doing}: a head at ${head} m`);
}

describe("something flying", () => {
  it("keeps over the furniture until it is shot down, and then does not", () => {
    const drone = new Flying({ x: 3, y: 5 }, 0);
    for (let i = 0; i < 60; i++) {
      drone.at = { x: 3 + i * 0.1, y: 5 };
      drone.update(33);
      expect(drone.mouth().z).toBeGreaterThan(1);
      expect(drone.mouth().z).toBeLessThan(2.6);
    }
    const up = drone.mouth().z;
    drone.crash(1);
    drone.update(33);
    expect(drone.mouth().z).toBeLessThan(Math.min(0.6, up));
  });
});

describe("fitting moving figures on the combat sheet", () => {
  it("fits short shadows between tall rows without reassigning their cutouts", () => {
    const previous = { width: 512, height: 512 };
    const patches = Array.from({ length: 8 }, (_, i) => [
      { width: 54, height: 22 + i },
      { width: 100 + i, height: 182 + i },
    ]).flat();
    const fit = fitSheet(patches, previous, "phone");
    expect(fit).toMatchObject({ ...previous, scale: 1 });
    expect(fit.spots.map(({ width, height }) => [width, height])).toEqual(
      patches.map(({ width, height }) => [width + 2, height + 2]),
    );
    expect(fit.spots[0]!.y).toBeGreaterThan(fit.spots[1]!.y);
  });
  it.each(["phone", "compact"] as const)(
    "bounds an enlarged sheet on %s and keeps every patch inside with a gutter",
    (budget) => {
      const big = { width: 2048, height: 1024 };
      const group = Array.from({ length: 12 }, (_, i) => ({
        width: i % 2 ? 206 + i * 5 : 89 + i * 2,
        height: i % 2 ? 395 + i * 9 : 70,
      }));
      for (const sizes of [group, [{ width: 1400, height: 45 }], [...group, ...group]]) {
        const fit = fitSheet(sizes, big, budget);
        expect(fit.width).toBeLessThanOrEqual(1024);
        expect(fit.height).toBeLessThanOrEqual(budget === "compact" ? 640 : 768);
        expect(fit.scale).toBeGreaterThan(0);
        expect(fit.scale).toBeLessThan(1);
        expect(fit.spots).toHaveLength(sizes.length);
        for (const [i, a] of fit.spots.entries()) {
          expect(a.x + a.width).toBeLessThanOrEqual(fit.width);
          expect(a.y + a.height).toBeLessThanOrEqual(fit.height);
          expect(a.width).toBe(Math.ceil(sizes[i]!.width * fit.scale) + 2);
          expect(a.height).toBe(Math.ceil(sizes[i]!.height * fit.scale) + 2);
          for (const b of fit.spots.slice(i + 1))
            expect(
              a.x + a.width < b.x ||
                b.x + b.width < a.x ||
                a.y + a.height < b.y ||
                b.y + b.height < a.y,
            ).toBe(true);
        }
      }
      expect(fitSheet(group, big)).toMatchObject({ ...big, scale: 1 });
    },
  );
  it("allows for a raised boot or elbow without doubling the upload", () => {
    expect(nextSheetHeight(512, 516)).toBe(640);
    expect(nextSheetHeight(512, 721)).toBe(1024);
    expect(nextSheetHeight(1024, 1047)).toBe(1280);
  });
  it("reaches the normal cap in bounded steps even when only the width overflows", () => {
    for (const extra of [-1, 1, 355, 1664]) {
      let size = 256;
      for (let i = 0; i < 5; i++) {
        const next = nextSheetHeight(size, size + extra);
        if (size < 2048) expect(next).toBeGreaterThan(size);
        expect(next).toBeLessThanOrEqual(2048);
        size = next;
      }
      expect(size).toBe(2048);
    }
  });
});

describe("somebody moving", () => {
  afterEach(() => vi.restoreAllMocks());
  it("holds together however they stand and whatever they do", () => {
    const { SLIDE, THROW, CUT, FINISH, RELOAD, JACK, STUMBLE } = moves;
    const all = { SLIDE, THROW, CUT, JACK, STUMBLE, ...FINISH, load: RELOAD.pistol };
    for (const body of bodies) {
      for (const mode of MODES) {
        body.mode = mode;
        for (let i = 0; i < 40; i++) {
          body.update(33);
          whole(body, mode);
        }
      }
      body.mode = "ready";
      for (const [name, move] of Object.entries({
        ...all,
        draw: changeHands(body.kind, "pistol", body.behind),
      })) {
        body.play(move);
        for (let i = 0; i < 90; i++) {
          body.update(33);
          whole(body, name);
        }
        expect(body.playing, name).toBe(false);
      }
    }
  });
  it("runs with one foot or the other near the floor, at any speed", () => {
    const body = new Body({ x: 0, y: 0 }, 0, BUILT["body-runner-w"]!, "runner", "heavyPistol");
    for (const speed of [2, 4, 7]) {
      let lifted = 0;
      body.pace = speed;
      for (let i = 0; i < 120; i++) {
        body.at = { x: body.at.x + speed * 0.016, y: 0 };
        body.update(16);
        whole(body, `at ${speed} m/s`);
        const [r, l] = [body.bones.footR.o[2], body.bones.footL.o[2]];
        expect(Math.min(r, l)).toBeGreaterThan(-0.05);
        lifted = Math.max(lifted, r, l);
      }
      expect(lifted, `${speed} m/s`).toBeGreaterThan(0.2);
    }
  });
  it("falls down and stays down, and so does what they were holding", () => {
    vi.spyOn(Math, "random").mockImplementation(seededRng(21));
    for (const [i, kind] of KINDS.entries())
      for (let turn = 0; turn < 6; turn++) {
        const body = new Body({ x: 3, y: 5 }, turn, Object.values(BUILT)[i]!, MANNERS[i]!, kind);
        body.update(200);
        body.drop(() => null, [Math.cos(turn) * 5, Math.sin(turn) * 5, 1], [0, 0, 1.3]);
        body.update(3200);
        const at = Object.entries(body.rag!.at);
        for (const [name, p] of at) {
          expect(p.every(Number.isFinite), name).toBe(true);
          expect(p[2], `${kind} ${turn} ${name}`).toBeLessThan(0.75);
          expect(p[2], `${kind} ${turn} ${name}`).toBeGreaterThan(-0.05);
        }
        // Nothing they held is left standing on its end, on the floor or on the screen.
        const { down, frame } = body.dropped!;
        expect(down, `${kind} ${turn}`).toBe(true);
        expect(Math.abs(frame.y[2])).toBeLessThan(0.05);
        expect(Math.abs(frame.y[0] - frame.y[1]) * Math.SQRT1_2).toBeLessThan(0.81);
      }
  }, 30_000);
  it("comes to rest, whichever way it falls, and is not still kicking seconds later", () => {
    for (const seed of [10041, 10048, 10051, 11048, 12042, 12045]) {
      vi.spyOn(Math, "random").mockImplementation(seededRng(seed));
      for (const [i, kind] of KINDS.entries())
        for (let turn = 0; turn < 6; turn++) {
          const body = new Body({ x: 3, y: 5 }, turn, Object.values(BUILT)[i]!, MANNERS[i]!, kind);
          body.update(200);
          body.drop(() => null, [Math.cos(turn) * 5, Math.sin(turn) * 5, 1], [0, 0, 1.3]);
          body.update(4200);
          expect(body.rag!.asleep, `${seed} ${kind} ${turn}`).toBe(true);
          expect(Math.max(...Object.values(body.rag!.at).map((p) => p[2]))).toBeLessThan(0.75);
        }
    }
  }, 30_000);
  it("gets back up from however they fell, in one piece, with what they were holding", () => {
    for (const [i, kind] of KINDS.entries())
      for (let turn = 0; turn < 6; turn++) {
        const body = new Body({ x: 3, y: 5 }, turn, Object.values(BUILT)[i]!, MANNERS[i]!, kind);
        const long = (b: Body, a: "thighR" | "armL" | "pelvis", c: "shinR" | "foreL" | "chest") =>
          Math.hypot(...b.bones[a].o.map((v, k) => v - b.bones[c].o[k]!));
        body.update(200);
        body.drop(() => null, [Math.cos(turn) * 5, Math.sin(turn) * 5, 1], [0, 0, 1.3]);
        body.update(2600);
        const thigh = long(body, "thighR", "shinR");
        body.rise(turn + 2, 1200);
        for (let ms = 0; ms < 1500; ms += 33) {
          body.update(33);
          for (const bone of BONES) expect(body.bones[bone].o.every(Number.isFinite)).toBe(true);
          expect(long(body, "thighR", "shinR"), `${kind} ${turn} ${ms}`).toBeCloseTo(thigh, 1);
          // A hand is always on what is in it.
          const { handR, grip } = body.bones;
          expect(Math.hypot(...handR.o.map((v, k) => v - grip.o[k]!))).toBeLessThan(0.3);
        }
        expect(body.rag).toBeNull();
        whole(body, `${kind} up again`);
        expect(body.bones.head.o[2]).toBeGreaterThan(0.8);
      }
  }, 30_000);
  it("starts from the shape the figures were cut in", () => {
    expect(REST).toBeTruthy();
    for (const body of bodies) expect(body.rest.head.o[2]).toBeGreaterThan(1.3);
  });
});
describe("combat gear", () => {
  it("mounts the visor housing, single eye and split eye separately on the hunter", () => {
    const mesh = readMesh(gunzipSync(readFileSync(DIR + "/thing-hunter.fig")));
    const bones = new Set(
      Array.from(
        mesh.bones.filter((_, i) => mesh.pull[i]! > 0),
        (i) => BONES[i],
      ),
    );
    for (const part of ["head", "foreR", "foreL", "grip"]) expect(bones).toContain(part);
  });

  it.each([-1, 1])("trails a turn through the heading wrap in direction %i and settles", (side) => {
    const drone = new Flying({ x: 2, y: 3 }, side * (Math.PI - 0.03));
    drone.face = -side * (Math.PI - 1.4);
    drone.update(50);
    const { grip, head, foreL, foreR, pelvis } = drone.bones;
    expect(head).toBe(foreL);
    expect(head).toBe(foreR);
    // Local +Y is forward. During a left turn the gun stays to its right.
    expect(grip.y[0] * side).toBeGreaterThan(0.1);
    expect(head.y).toEqual(grip.y);
    expect(pelvis.y[0]).toBe(0);
    expect(drone.at).toEqual({ x: 2, y: 3 });
    for (let i = 0; i < 60; i++) drone.update(20);
    expect(drone.bones.grip.y[0]).toBeCloseTo(0, 2);
  });

  it("locks back onto the chassis for reduced motion, a fresh placement or a crash", () => {
    const drone = new Flying({ x: 1, y: 4 }, 0);
    drone.face = 1.5;
    drone.update(32, false);
    expect(drone.bones.head.y).toEqual(drone.bones.pelvis.y);
    drone.update(32);
    expect(drone.bones.grip.y).not.toEqual(drone.bones.pelvis.y);
    drone.put({ x: 5, y: 6 }, Math.PI);
    expect(drone.bones.head.y).toEqual(drone.bones.pelvis.y);
    drone.face = 0;
    drone.update(32);
    drone.crash(0.4);
    drone.update(32);
    expect(drone.bones.grip.y).toEqual(drone.bones.pelvis.y);
  });

  it.each(["aim", "lowAim"] as const)("sets Ox's boots before the first burst in %s", (mode) => {
    const ox = new Body({ x: 0, y: 0 }, 0, BUILT["body-hauler-m"]!, "heavy", "gatling");
    ox.settle();
    const base = ox.spot("pelvis").z;
    ox.mode = mode;
    ox.update(540);
    const rear = ox.spot("footR"),
      front = ox.spot("footL");
    expect(front.x - rear.x).toBeGreaterThan(0.52);
    expect(ox.spot("pelvis").z).toBeLessThan(base - 0.08);
    const muzzle = () => ox.spot("grip", [0, 0.94, moves.GATLING_AXIS]);
    const start = muzzle();
    ox.recoil(1);
    ox.update(45);
    expect(muzzle().z).toBeGreaterThan(start.z + 0.04);
    for (const [foot, before] of [
      ["footR", rear],
      ["footL", front],
    ] as const) {
      const after = ox.spot(foot);
      expect(after.x).toBeCloseTo(before.x, 2);
      expect(after.y).toBeCloseTo(before.y, 2);
      expect(after.z).toBeCloseTo(before.z, 2);
    }
  });
});
