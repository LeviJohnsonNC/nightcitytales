/** Run with Bun. Check the actual uploads used by the three review cameras. */
import { strict as assert } from "node:assert";
import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { BONES } from "@/features/play/people/bones";
import { at, len, sub } from "@/features/play/people/frames";
import { Body, SQUARE } from "@/features/skirmish/figures/body";
import { FINISH, WIDTH } from "./mesh";
import { sculpt } from "./renderer";
import { supporting } from "./rifle";

function checkMesh(label: string, compact: boolean, armed: boolean) {
  const shape = sculpt(compact, armed);
  const { vertices: v, elements, silhouette, pieces } = shape;
  const count = v.length / WIDTH;
  const triangles = elements.length / 3;
  assert.ok(Number.isInteger(count) && count > 0 && count <= (compact ? 23_000 : 150_000));
  assert.ok(triangles <= (compact ? 38_000 : 260_000));
  assert.ok(silhouette.length > 0 && silhouette.length / 3 <= 4_000);
  for (const indices of [elements, silhouette]) {
    assert.equal(indices.length % 3, 0);
    assert.ok(
      indices.every((i) => i < count),
      "Index outside vertex buffer",
    );
  }
  let next = 0;
  assert.equal(pieces.length, armed ? 4 : 3);
  assert.equal(pieces.filter((p) => p.glasses).length, 1);
  assert.equal(pieces.filter((p) => p.rifle).length, Number(armed));
  for (const piece of pieces) {
    assert.equal(piece.first, next);
    assert.ok(piece.count > 0 && piece.count % 3 === 0);
    next += piece.count;
  }
  assert.equal(next, elements.length);
  assert.ok(v.every(Number.isFinite));
  const flexes = new Set<number>(),
    finishes = new Set<number>(Object.values(FINISH));
  for (let i = 0; i < v.length; i += WIDTH) {
    assert.ok(Math.hypot(v[i + 3]!, v[i + 4]!, v[i + 5]!) > 0.5);
    for (const w of [10, 11, 15]) assert.ok(v[i + w]! >= 0 && v[i + w]! <= 1);
    assert.ok(finishes.has(v[i + 12]!));
    for (const bone of [13, 14]) assert.ok(BONES[v[i + bone]!]);
    flexes.add(v[i + 16]!);
  }
  const channels = [-1, 0, 1, 2, 3, 4, 5, 6, 7, 9];
  if (!compact) channels.push(8);
  assert.deepEqual(flexes, new Set(channels));
  const bytes = v.byteLength + elements.byteLength + silhouette.byteLength;
  console.log(label, {
    count,
    triangles,
    shadow: silhouette.length / 3,
    draws: pieces.length,
    bytes,
  });
  return bytes;
}

function checkGrip() {
  for (const direction of [SQUARE, 0, Math.PI]) {
    const actor = new Body(
      { x: 0, y: 0 },
      direction,
      { woman: false, build: 1 },
      "runner",
      "rifle",
      1,
    );
    actor.mode = "aim";
    actor.brace = 1;
    actor.settle();
    for (const ms of [0, 16, 40, 80]) {
      if (ms) actor.update(ms);
      const before = structuredClone(actor.bones);
      const held = supporting(actor.bones);
      assert.deepEqual(actor.bones, before);
      assert.deepEqual(held.grip, before.grip);
      for (const side of ["R", "L"] as const) {
        const wrist = held[`hand${side}`].o;
        const fore = held[`fore${side}`];
        const reach = len(sub(before[`hand${side}`].o, before[`fore${side}`].o));
        assert.ok(len(sub(at(fore, [0, reach, 0]), wrist)) < 0.001, "Detached wrist");
        const grip = at(
          held.grip,
          side === "R" ? [0.025, -0.054, -0.019] : [-0.062, 0.283, -0.012],
        );
        assert.ok(len(sub(grip, wrist)) < 0.001, "Missed the grip");
      }
    }
  }
}

let transfer = 0,
  rgba = 0;
for (const name of ["head", "outfit", "crown", "hide", "hands", "hardware"]) {
  const file = fileURLToPath(new URL(name + ".webp", import.meta.url));
  const info = await sharp(file).metadata();
  const portrait = ["head", "crown", "hide"].includes(name);
  let w = info.width,
    h = info.height;
  assert.deepEqual([w, h], portrait ? [1774, 887] : [1536, 1024]);
  transfer += statSync(file).size;
  for (;;) {
    rgba += w * h * 4;
    if (w === 1 && h === 1) break;
    w = Math.max(1, w >> 1);
    h = Math.max(1, h >> 1);
  }
}
assert.ok(transfer <= 2 * 1024 ** 2);
const room = checkMesh("Room", true, false);
const board = checkMesh("Board", true, true);
const insert = checkMesh("Insert", false, true);
checkGrip();
console.log("OK. Texture files, RGBA8 with mips, estimated GL buffer + texture bytes per context", {
  transfer,
  rgba,
  apartment: room + rgba,
  combat: board + insert + rgba,
});
