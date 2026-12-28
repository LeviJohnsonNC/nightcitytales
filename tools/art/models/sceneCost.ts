/** bun tools/art/models/sceneCost.ts
 * Compare the unique mesh files selected at first load, including reinforcements.
 * Downloads use the shipped encoding. Buffer sizes use the GL index width.
 * These totals exclude textures, program data and browser/driver overhead. */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { seededRng } from "@/engine";
import { CHARACTERS, SETUPS, startSkirmish } from "@/engine/skirmish";
import { design } from "@/features/likeness/models/design";
import { elementBlocks, readModel } from "@/features/likeness/models/format";
import { boardFile, detailFile, heldSurface, isMachine } from "@/features/likeness/models/packs";
import { CAST, type Look, wardrobeOf } from "@/features/skirmish/skirmishCast";

const sizes = new Map<string, { compressed: number; buffers: number }>();
function measure(pack: string) {
  const known = sizes.get(pack);
  if (known) return known;
  const bytes = readFileSync("public/images/people/models/" + pack + ".bin");
  const mesh = readModel(new Uint8Array(gunzipSync(bytes)).buffer);
  const size = {
    compressed: bytes.byteLength,
    buffers: mesh.vertices.byteLength + elementBlocks(mesh).elements.byteLength,
  };
  sizes.set(pack, size);
  return size;
}

function scene(id: string, looks: Iterable<Look>, parts?: readonly string[]) {
  const packs = new Set<string>();
  for (const look of looks)
    for (const part of design(look).surfaces) {
      packs.add(boardFile(part));
      if (parts) packs.add(detailFile(part));
    }
  for (const part of parts ?? []) {
    if (isMachine(part) || part.startsWith("held-")) packs.add(detailFile(heldSurface(part)));
  }
  let download = 0,
    upload = 0;
  for (const pack of packs) {
    const { compressed, buffers } = measure(pack);
    download += compressed;
    upload += buffers;
  }
  console.log([id, packs.size, download, upload].join(","));
}

console.log("scene,files,download_bytes,buffer_bytes");
for (const role of CHARACTERS) {
  scene("room." + role, [CAST[role].look]);
  for (const setup of SETUPS) {
    const looks = new Set<Look>();
    const parts = wardrobeOf(startSkirmish(setup, seededRng(5), role), undefined, looks);
    scene(setup + "." + role, looks, parts);
  }
}
