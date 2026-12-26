/** Cut the people the fights need into figures that can be moved:
 *
 *     bun tools/art/people/bakeMesh.ts [name ...]
 *
 * One file to an outfit, a head and a weapon, so that any head goes on any body
 * (`features/skirmish/figures`). The names are the same as the sheets'. */
import { mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { REST } from "@/features/play/people/bones";
import { packMesh, PLACE, readMesh, type MeshData } from "@/features/play/people/meshFile";
import { BUILT, FIGURE_PARTS } from "@/features/play/people/figureParts";
import { body, headOn, slightBody, slightHead, weapon, type HeldKind } from "./figure";
import { meshOf, together, type Mesh } from "./mesh";
import { MADE_AT } from "@/features/skirmish/figures/thing";
import { car, drone, hunter, turret } from "./props";
import { headOf, outfit, type HeadName, type OutfitName } from "./wardrobe";

const OUT = "public/images/people/figures";
mkdirSync(OUT, { recursive: true });
const whole = (m: Mesh): MeshData => {
  // The triangles in the order they lie, and the corners in the order they are used.
  const order: number[] = [];
  const to = new Int32Array(m.made.length).fill(-1);
  const tris = m.tris.map((i) => {
    if (to[i]! < 0) {
      to[i] = order.length;
      order.push(i);
    }
    return to[i]!;
  });
  const pick = <T extends Int16Array | Int8Array | Uint8Array>(
    out: T,
    by: number,
    get: (i: number) => number,
  ): T => {
    order.forEach((from, i) => {
      for (let c = 0; c < by; c++) out[i * by + c] = get(from * by + c);
    });
    return out;
  };
  const n = order.length;
  const pull = pick(new Uint8Array(n * 4), 4, (i) => Math.round(m.pull[i]! * 255));
  for (let i = 0; i < n; i++)
    pull[i * 4]! += 255 - (pull[i * 4]! + pull[i * 4 + 1]! + pull[i * 4 + 2]! + pull[i * 4 + 3]!);
  return {
    corners: n,
    place: pick(new Int16Array(n * 3), 3, (i) => Math.round(m.place[i]! * PLACE)),
    normal: pick(new Int8Array(n * 3), 3, (i) => Math.round(m.normal[i]! * 127)),
    made: pick(new Uint8Array(n), 1, (i) => m.made[i]!),
    open: pick(new Uint8Array(n), 1, (i) => Math.round(m.open[i]! * 255)),
    bones: pick(new Uint8Array(n * 4), 4, (i) => m.bones[i]!),
    pull,
    tris,
  };
};
const THINGS = { turret, drone, hunter, car };
/** Every part of it that moves by itself, with the rest of it keeping the light off. */
function thing(id: keyof typeof THINGS): Mesh {
  const parts = THINGS[id]();
  const made = together(
    parts.map(([bone, groups]) =>
      meshOf(
        groups,
        parts.flatMap(([b, g]) => (b === bone ? [] : g)),
        { only: bone, ...(id === "car" && { most: 0.05, least: 0.013 }) },
      ),
    ),
  );
  // A file only reaches so far.
  const by = MADE_AT[id];
  return { ...made, place: made.place.map((v) => v * by) };
}
/** A great deal of thin cloth, cut a little less finely than the rest to keep the file small. */
const COARSER: Record<string, number> = {
  sawbones: 1.32,
  robe: 1.16,
  nurse: 1.16,
  firefighter: 1.1,
};
const only = process.argv.slice(2);
for (const name of FIGURE_PARTS) {
  if (only.length && !only.includes(name)) continue;
  const [kind, id, build] = name.split("-") as [
    "body" | "head" | "held" | "thing",
    string,
    string?,
  ];
  const woman = build === "w";
  if (kind === "body") {
    const worn = outfit(id as OutfitName, woman);
    if ((worn.build ?? 1) !== BUILT[name]?.build || !!worn.woman !== BUILT[name]?.woman)
      throw new Error(`${name} is built ${worn.build ?? 1}, which BUILT does not say`);
  }
  const mesh =
    kind === "body"
      ? meshOf(body(outfit(id as OutfitName, woman), REST, true), slightHead(REST), {
          built: outfit(id as OutfitName, woman),
          fine: COARSER[id] ?? 1,
        })
      : kind === "head"
        ? meshOf(headOn(headOf(id as HeadName, woman), REST), slightBody(REST, woman), {
            most: 0.0058,
          })
        : kind === "thing"
          ? thing(id as keyof typeof THINGS)
          : meshOf(weapon(id as HeldKind, REST), [], {
              // A blade in each arm goes where that arm does, and a shield is strapped to one.
              only:
                id === "claws"
                  ? (p) => (p[0] > 0 ? "handR" : "handL")
                  : id === "shield"
                    ? "foreL"
                    : id === "tank"
                      ? "chest"
                      : "grip",
            });
  const data = whole(mesh);
  const packed = packMesh(data);
  const back = readMesh(packed);
  if (
    back.tris.some((v, i) => v !== data.tris[i]) ||
    back.place.some((v, i) => v !== data.place[i])
  )
    throw new Error(`${name} does not read back`);
  const small = gzipSync(packed, { level: 9 });
  writeFileSync(`${OUT}/${name}.fig`, small);
  console.log(name, data.corners, data.tris.length / 3, `${Math.round(small.length / 1024)} KB`);
}
