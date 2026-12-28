import { placeDossier, PLACE_IMAGE_WIDTHS } from "@/features/atlas/placeDossiers";
import { battlefieldFor } from "@/engine";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { scenicTheme, STREET_PROPS } from "./scenicPresentation";
import { PROP_KINDS, hasYardProps } from "./propPresentation";
import { parkedAt, sedanPaints } from "./sedanPaint";
import { propSource } from "./propTextures";
import { scenePropKeys, streetPropFiles } from "./streetPropArt";
import { MATERIAL_KEYS, ROOM_GRAIN_URL, materialUrl, type MaterialSet } from "./surfaceMaterials";
import { STOREFRONT_ART_FILES, type StorefrontArt } from "./storefront";
import { ARCHITECTURE_ART_FILES, type ArchitectureArt } from "./architecturePack";
import { fightPlace, lookFor, PLACE_LOOKS, usesRoomFinish } from "./placeLook";
import type { WeaponKind } from "../people/appearance";
import { paintPeople, type Figure } from "../people/peopleAtlas";
import { BEAR_ART, type SignatureArt } from "./roomSignatures";

/** These images are inputs to 2D painters. Decode alongside the Phaser import,
 * without ever uploading the source sheets to WebGL. Only the finished
 * textures are drawn. The same file may supply several damage states. */
export async function loadSceneSources(
  live: LiveEncounter,
  playerWeapon: WeaponKind | null = null,
  /** Whoever is running the board brings its own people (`boardStage.ts`). */
  cast?: () => Promise<unknown>,
  playerOutfit?: import("@/features/play/people/boardOutfit").BoardOutfit | undefined,
  board?: AbortSignal,
) {
  const arena = live.layout?.arena ?? battlefieldFor(live);
  const theme = scenicTheme(arena);
  if (!theme) throw new Error("No scenic art for this layout");
  const composed = theme === "composed";
  const street = theme === "street" || composed;
  const env = arena.environment;
  const look = lookFor(arena, live.origin);
  const signatureArt: SignatureArt = {};
  const parked = (env?.props ?? []).filter((p) => p.art.startsWith("sedan-") && p.clusterId);
  const carPaints = sedanPaints(
    parked.map((p) => p.clusterId!),
    parkedAt(parked.flatMap((p) => arena.cover?.find((c) => c.id === p.coverId)?.rect ?? [])),
  );
  const kinds = composed
    ? env!.props.map((p) => p.art)
    : street
      ? Object.values(STREET_PROPS)
      : hasYardProps(arena.key)
        ? PROP_KINDS
        : ["cargo" as const];
  const assets = [
    ...(street ? [] : ["ground"]),
    ...new Set(kinds.map(propSource).filter((source) => source !== "procedural-interior")),
  ];
  const contactShading =
    composed &&
    !!env &&
    ["intersection", "alley", "warehouse", "garage", "office", "nightclub", "residential"].includes(
      env.recipe,
    );
  const neededProps = composed ? scenePropKeys(env!.props, carPaints) : undefined;
  const streetProps = contactShading ? streetPropFiles(kinds, neededProps) : [];

  const files = new Map<string, Promise<HTMLImageElement>>();
  function decode(url: string) {
    let file = files.get(url);
    if (!file) {
      const image = new Image();
      image.src = url;
      file = image.decode().then(() => image);
      files.set(url, file);
    }
    return file;
  }

  const sheets = new Map<string, HTMLImageElement>();
  const tiles: MaterialSet = {};
  const storefrontArt: StorefrontArt = {};
  const architectureArt: ArchitectureArt = {};
  const requests = assets.map(async (key) => {
    const folder = key === "street-props" ? "north-heywood" : "night-shift";
    const name = key === "cargo-states" ? "cargo-states-v2" : key;
    sheets.set(key, await decode(`/images/combat/${folder}/${name}.webp`));
  });
  // A missing optional paint retains the material or procedural fallback.
  function optional(url: string, accept: (image: HTMLImageElement) => void) {
    requests.push(decode(url).then(accept, () => {}));
  }
  if (contactShading) {
    for (const key of MATERIAL_KEYS)
      optional(materialUrl(key), (image) => {
        tiles[key] = image;
      });
    if (!env?.interior) {
      for (const key of Object.keys(STOREFRONT_ART_FILES) as (keyof StorefrontArt)[])
        optional(STOREFRONT_ART_FILES[key], (image) => {
          storefrontArt[key] = image;
        });
      for (const key of Object.keys(ARCHITECTURE_ART_FILES) as (keyof ArchitectureArt)[])
        optional(ARCHITECTURE_ART_FILES[key], (image) => {
          architectureArt[key] = image;
        });
    }
    for (const file of streetProps)
      optional(file.url, (image) => {
        sheets.set(file.key, image);
      });
  }
  if (arena.key === "skirmish:yard") {
    tiles.dock = {};
    const dock = tiles.dock;
    for (const key of ["asphalt", "water", "freight"] as const)
      optional("/images/combat/heywood/" + key + ".webp", (image) => {
        dock[key] = image;
      });
  }
  if (usesRoomFinish(look)) {
    optional(ROOM_GRAIN_URL, (image) => {
      tiles.grain = image;
    });
    // A generated room at a known address has its own finish. Only the
    // venue itself gets its picture, from the same source as the dossier.
    const key = fightPlace(live.origin);
    const image = key && PLACE_LOOKS[key] === look && placeDossier(key)?.image;
    if (image)
      optional(`/images/places/${image}-${PLACE_IMAGE_WIDTHS.small}.webp`, (art) => {
        signatureArt.gallery = art;
      });
  }
  if (look === PLACE_LOOKS["c2"]) {
    optional("/images/combat/continental/windows.webp", (image) => {
      signatureArt.windows = image;
    });
    optional("/images/combat/continental/sunrise.webp", (image) => {
      signatureArt.continental = image;
    });
    optional("/images/combat/continental/surfaces.webp", (image) => {
      tiles.continental = image;
    });
  }
  if (look === PLACE_LOOKS["d4"]) {
    optional("/images/combat/totentanz/windows.webp", (image) => {
      signatureArt.windows = image;
    });
    optional("/images/combat/totentanz/wall.webp", (image) => {
      signatureArt.totentanz = image;
    });
    optional("/images/combat/totentanz/surfaces.webp", (image) => {
      tiles.totentanz = image;
    });
  }
  if (look?.signature === "bear")
    optional(BEAR_ART, (image) => {
      signatureArt.bear = image;
    });
  const people = cast
    ? cast().then(() => new Map<string, Figure>())
    : paintPeople(live, playerWeapon, undefined, playerOutfit, board);
  await Promise.all([...requests, people]);
  return {
    people: await people,
    board,
    arena,
    composed,
    street,
    kinds: [...new Set(kinds)],
    carPaints,
    contactShading,
    neededProps,
    streetProps,
    sheets,
    tiles,
    storefrontArt,
    architectureArt,
    look,
    signatureArt,
  };
}

export type SceneSources = Awaited<ReturnType<typeof loadSceneSources>>;
