import { finishStreetProp } from "./propFinish";
import { vehicleTrim } from "./vehicleTrim";
import { paintSurface, uploadSurface } from "./staticTexture";
/**
 * The street-prop art (`docs/street-props-pack.md`) in the renderer: painted
 * replacements for the procedural sedan, planter, mailbox cabinet and merchandise stand.
 *
 * Each file is one frame per saved 2 m section, made by `tools/art/street-props.ts` at
 * twice the procedural frame's 256 x 320. A sedan's art is padded past its frame
 * (`SEDAN_ART_PAD`) so each half of the car fits whole; the texture carries where its
 * frame sits (`customData.registration`), and the board places, sorts, fades and
 * damages it by its 2 m footprint exactly as before. It replaces the procedural
 * texture under the SAME key. A file that is missing or
 * fails to load leaves the procedural kit in place. Presentation only.
 */
import type Phaser from "phaser";
import { propTexture, type PropCondition, type PropKind } from "./propPresentation";
import { atlasPropRegistration } from "./atlasPropRegistration";
import { propArtRegistration } from "./streetPropPack";
import { paintedTexture, SEDAN_PAINT_ORDER, type SedanPaint } from "./sedanPaint";

const CONDITIONS: readonly PropCondition[] = ["intact", "damaged", "wrecked"];

/**
 * What exists, and which texture keys each file serves. Every kind has its own art per
 * rotation (never mirrored), except the planter: it is square and symmetric, so one
 * image serves both. The cabinet's and the stand's r90 are round two
 * (`docs/street-props-pack/round-2.md`).
 */
const COVERAGE: Record<string, readonly (0 | 90)[]> = {
  "sedan-engine": [0, 90],
  "sedan-cabin": [0, 90],
  planter: [0, 90],
  mailboxes: [0, 90],
  "shop-display": [0, 90],
  // The repair workbench has one authored orientation; other rotations retain the kit.
  workbench: [0],
};

export interface StreetPropFile {
  /** Loader key, and the file under /images/street-props/. */
  key: string;
  url: string;
  /** The prop kind, which says how far its art is padded past its 2 m frame. */
  kind: PropKind;
  /** The texture keys this file replaces. */
  textures: string[];
  /** Equal-width cell in a horizontal three-state atlas, when supplied. */
  atlasCell?: number;
  condition?: PropCondition;
}

/** Keep every damage state, but only orientations and car paints in this
 * layout. Always retain the unpainted keys for missing art and wrecks. */
export function scenePropKeys(
  props: readonly { art: PropKind; rotation?: number; clusterId?: string }[],
  paints: ReadonlyMap<string, SedanPaint>,
) {
  const keys = new Set<string>();
  for (const prop of props) {
    const paint = prop.clusterId && paints.get(prop.clusterId);
    for (const state of CONDITIONS) {
      const own = propTexture(prop.art, state) + (prop.rotation === 90 ? "-90" : "");
      keys.add(own);
      if (paint && state !== "wrecked") keys.add(paintedTexture(own, paint));
    }
  }
  return keys;
}

/** The files a scene with these prop kinds can use. */
export function streetPropFiles(
  kinds: readonly PropKind[],
  needed?: ReadonlySet<string>,
): StreetPropFile[] {
  const files: StreetPropFile[] = [];
  for (const kind of new Set(kinds)) {
    const rotations = COVERAGE[kind];
    if (!rotations) continue;
    for (const condition of CONDITIONS) {
      const own90 = kind !== "planter";
      for (const rotation of rotations) {
        // the planter's single file serves rotation 90 too
        if (rotation === 90 && !own90) continue;
        const name = `${kind}-${condition}${rotation === 90 ? "-90" : ""}`;
        const textures = [propTexture(kind, condition) + (rotation === 90 ? "-90" : "")];
        if (!own90 && rotations.includes(90)) textures.push(propTexture(kind, condition) + "-90");
        files.push({
          kind,
          key: `streetprop-${name}`,
          url:
            kind === "workbench"
              ? "/images/street-props/workbench-states-v1.webp"
              : `/images/street-props/${name}.webp`,
          ...(kind === "workbench" ? { atlasCell: CONDITIONS.indexOf(condition), condition } : {}),
          textures,
        });
        // the sedan's other paints (`sedanPaint.ts`), baked from this file; a wreck is
        // burned to bare metal and keeps the one picture
        if (kind.startsWith("sedan-") && condition !== "wrecked")
          for (const paint of SEDAN_PAINT_ORDER.filter((p) => p !== "beige"))
            files.push({
              kind,
              key: `streetprop-${name}-${paint}`,
              url: `/images/street-props/${name}-${paint}.webp`,
              textures: textures.map((t) => paintedTexture(t, paint)),
            });
      }
    }
  }
  if (!needed) return files;
  return files
    .map((file) => ({ ...file, textures: file.textures.filter((key) => needed.has(key)) }))
    .filter((file) => file.textures.length);
}

/**
 * Apply available paintings before generating any missing procedural textures. The frame is drawn
 * at twice the procedural size. Its contact with the ground is the board's contact
 * shade (`contactShade.ts`), made from the art itself: never a shadow in the artwork,
 * and no longer a flat footprint under it.
 */
export function* applyStreetPropArt(
  scene: Phaser.Scene,
  files: readonly StreetPropFile[],
  sources: ReadonlyMap<string, HTMLImageElement>,
) {
  for (const file of files) {
    const image = sources.get(file.key);
    if (!image) continue;
    const sx = file.atlasCell === undefined ? 0 : Math.round((image.width * file.atlasCell) / 3);
    const width =
      file.atlasCell === undefined
        ? image.width
        : Math.round((image.width * (file.atlasCell + 1)) / 3) - sx;
    for (const key of file.textures) {
      if (scene.textures.exists(key)) scene.textures.remove(key);
      const { canvas, context: ctx } = paintSurface(width, image.height);
      ctx.drawImage(image, sx, 0, width, image.height, 0, 0, width, image.height);
      vehicleTrim(ctx, file.kind, key);
      finishStreetProp(key, ctx);
      const texture = uploadSurface(scene, key, canvas);
      // where the 2 m frame sits in padded art: the board reads this to place it
      texture.customData = {
        ...texture.customData,
        registration:
          file.atlasCell === undefined
            ? propArtRegistration(file.kind)
            : atlasPropRegistration(file.kind, file.condition!),
      };
    }
    yield;
  }
}
