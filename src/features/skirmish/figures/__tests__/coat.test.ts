import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, it } from "vitest";
import { BONES, type Bones } from "@/features/play/people/bones";
import { BUILT } from "@/features/play/people/figureParts";
import { add, at, dot, len, mul, sub, type V } from "@/features/play/people/frames";
import { PLACE, readMesh, type MeshData } from "@/features/play/people/meshFile";
import { MADE } from "@/features/play/people/peopleSheet";
import { CAST } from "../../skirmishCast";
import { bearing } from "../bearing";
import { Body } from "../body";

// Follow the actual skin weights of the coat, including the edges where
// two spring-driven panels meet. A corner alone misses the trouser pocket.
function dressed(mesh: MeshData, i: number, rest: Bones, pose: Bones) {
  const point: V = [
    mesh.place[i * 3]! / PLACE,
    mesh.place[i * 3 + 1]! / PLACE,
    mesh.place[i * 3 + 2]! / PLACE,
  ];
  let sum: V = [0, 0, 0];
  for (let j = 4 * i; j < 4 * i + 4; j++) {
    const weight = mesh.pull[j]! / 255;
    if (!weight) continue;
    const bone = BONES[mesh.bones[j]!]!;
    const base = rest[bone];
    const offset = sub(point, base.o);
    const local = (axis: V) => dot(offset, axis) / dot(axis, axis);
    const p = at(pose[bone], [local(base.x), local(base.y), local(base.z)]);
    sum = add(sum, mul(p, weight));
  }
  return sum;
}

function distance(p: V, from: V, to: V) {
  const axis = sub(to, from);
  const offset = sub(p, from);
  const t = Math.max(0, Math.min(1, dot(offset, axis) / dot(axis, axis)));
  return len(sub(offset, mul(axis, t)));
}

it.each(["body-duster-m", "body-duster-w"] as const)(
  "keeps the lower panels of %s outside both knees on guard and under cover",
  (part) => {
    const mesh = readMesh(gunzipSync(readFileSync(`public/images/people/figures/${part}.fig`)));
    for (const kind of ["heavyPistol", "rifle", "sword"] as const) {
      const body = new Body({ x: 0, y: 0 }, 0, BUILT[part]!, CAST.nomad.manner, kind);
      body.bearing = { ...bearing("nomad"), coat: true, load: 0.11 };
      for (const mode of ["ready", "low", "hunker", "lowAim", "tall"] as const) {
        body.mode = mode;
        body.settle();
        body.update(800);
        const b = body.bones;
        let nearest = Infinity;
        for (let i = 0; i < mesh.corners; i++) {
          if (mesh.made[i] !== MADE.top || mesh.place[i * 3 + 2]! > 0.8 * PLACE) continue;
          const p = dressed(mesh, i, body.rest, b);
          const left = mesh.place[i * 3]! < 0;
          const knee = left ? b.shinL.o : b.shinR.o;
          nearest = Math.min(
            nearest,
            distance(p, left ? b.thighL.o : b.thighR.o, knee),
            distance(p, knee, left ? b.footL.o : b.footR.o),
          );
        }
        // Cargo trousers reach about 70 mm from the knee.
        expect(Number.isFinite(nearest)).toBe(true);
        expect(nearest, `${kind} ${mode}`).toBeGreaterThan(0.08);
      }
    }
  },
);
