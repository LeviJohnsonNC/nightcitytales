import { dockEdge, dockPuddles } from "./heywood";
import { clubLighting } from "./clubLighting";
import { PLACE_LOOKS, mix, shade, usesRoomFinish, type PlaceLook } from "./placeLook";
import { clearOfTall, paintRoomLamp, reflectedLamp } from "./roomLamps";
import { signaturesFor, type SignatureArt } from "./roomSignatures";
import { paintRoomWallLight, paintRoomWallPiece } from "./roomWalls";
import { paintBounds } from "./paintBounds";
import { propLight } from "./spriteLight";
import { paintCellBars } from "./cellBars";
/** World-building art from the same resolved parcels that constrain play. */
import { paintSection, paintWallContact } from "./interiorFinish";
import { nightclubLights } from "./nightclubFinish";
import { officeLights, paintOfficeFixture } from "./officeFinish";
import { industrialLights, paintIndustrialFixture } from "./industrialFinish";
import { hasServiceFrontage } from "./serviceFrontage";
import { marketReturnCanopies } from "./marketCanopy";
import { architecturalCasters } from "./architecturalShadows";
import {
  occupiedUse,
  occupiedLights,
  paintOccupiedBalcony,
  paintOccupiedCanopy,
  paintOccupiedFrontage,
} from "./occupiedFrontage";
import { fixtureExtent } from "./afterRainArt";
import { entranceLights, paintFrontageIdentity } from "./frontageIdentity";
import { createRainSurface } from "./afterRain";
import { backElevation, backFaces, type BackFace } from "./backWalls";
import { wallBroadcast } from "./wallBroadcast";
import { backLights, paintFittingGlow, paintFittings } from "./backFittings";
import { fires, isWet, thingLights, unlit } from "./outdoorLight";
import { paintBackCut, paintBackFace, paintBackGround, paintLitter } from "./backLane";
import { gleams, openAt } from "./openFloor";
import { paintOpenGlow, paintOpenGround } from "./openGroundArt";
import { massOf, paintMassTop, paintSelfGlow, paintSelfLit } from "./openMasses";
import { topsFor } from "./openTops";
import { paintBags } from "./outdoorPropArt";
import { paintRoomWear } from "./roomFloors";
import { fixtureLights, paintCityFixture, streetDirection } from "./cityFixtures";
import { commercialUpperWindows, COMMERCIAL_BASE } from "./commercialUpper";
import { commercialTerrace } from "./commercialTerrace";
import type Phaser from "phaser";
import { paintSurface, uploadSurface } from "./staticTexture";
import { attachmentPoint } from "@/engine";
import { interiorThresholds, lightPassages, thresholdLights } from "./interiorThresholds";
import { activityGroundPoints, activityOccluders } from "./activityReveal";
import { paintGroundFinish } from "./groundFinish";
import {
  lightOnFace,
  paintWallLights,
  paintWindowSurround,
  pointLights,
  storefrontWindows,
} from "./wallLight";
import { streetWindows } from "./streetWindows";
import { USE_WALL, buildingUse, litHomeWindows, facePainter, clipHomeFace } from "./buildingFaces";
import { cutawayWalls } from "./cutawayGeometry";
import {
  neighbourFronts,
  paintNeighbourLight,
  paintReturnLight,
  returnLights,
  shopReturns,
} from "./streetfront";
import { BAY, type ArchitectureArt } from "./architecturePack";
import { shopFace } from "./architectureArt";
import { STOREFRONT_LEVELS } from "./storefrontPack";
import { prepareMaterials, prepareRoomGrain, type MaterialSet } from "./surfaceMaterials";
import type { Arena, Rect, SceneStructure } from "@/engine";
import {
  awningFootprint,
  facePoint,
  paintAwning,
  paintStreetLamp,
  paintStorefrontGround,
  storefrontFor,
  storefrontLights,
  streetLamp,
  bladeSign,
  paintBladeSign,
  BLADE,
  type Pass,
  type StorefrontArt,
} from "./storefront";
import { exposedSpans, paintFrontageGround, type Edge } from "./frontage";
import {
  INTERSECTION_NIGHT,
  nightFor,
  paintGroundLight,
  type GroundLight,
  type NightLighting,
} from "./nightLighting";
import { shadowCasters } from "./lampShadow";
import { type MirrorSource } from "./groundReflection";
import { painter, type Project } from "./composedPainter";
import { paintComposedGround, dressingLights } from "./composedGround";
import { paintCutawayFloor, paintCutawayWall, sectionBounds } from "./composedCutaway";
import { cutRooms, lightCutRooms, paintCutRooms, roomsFootprint } from "./cutRooms";
import { frontagePilot, paintBuilding, type Returns } from "./composedBuilding";
import {
  bladeMirror,
  lampMirror,
  litHomesPainter,
  surfaceLightCanvas,
  buildGroundLight,
  buildNightGrade,
  buildReflection,
  type ComposedShadows,
  type ComposedReflection,
} from "./composedNight";

export {
  paintComposedGround,
  dressingLights,
  paintGroundLights,
  paintSurfaceClasses,
  paintNightGrade,
} from "./composedGround";
export { paintCutawayFloor, paintCutawayWall } from "./composedCutaway";
export { frontagePilot, paintBuilding, type Returns, type BlockDetail } from "./composedBuilding";
export type { ComposedShadows, ComposedReflection } from "./composedNight";

/**
 * What the scene was built from. `objects` sort and fade with the actors; `lit` is
 * every image the night's ambient tints (the ground among them). An image whose
 * surface catches or gives light carries its light as `getData("light")`: an
 * additive sprite of the same size at the same place, which the renderer keeps at
 * its parent's visibility, alpha and depth, so a light can never come loose.
 */
export interface ComposedEnvironment {
  objects: Phaser.GameObjects.Image[];
  lit: Phaser.GameObjects.Image[];
  /** The night, if this scene has one, and what lights stand in it. `grade` is a
   * multiply layer over the ground that tells its materials apart at night. */
  night?: {
    config: NightLighting;
    lights: GroundLight[];
    grade?: Phaser.GameObjects.Image;
    spots?: ReturnType<typeof clubLighting>;
    /** The ground's lamp shadows as the street stands (`groundShadows.ts`). */
    shadows?: ComposedShadows;
    /** The shop corner's reflections in the street (`groundReflection.ts`). */
    reflection?: ComposedReflection;
  };
}

/** Each large mass is a separate sprite so actors can reveal it by occlusion fading. */
/** A material-bearing scene is drawn at twice the pixels, so a tile that covers a
 * few metres has the grain it was made with. The ceiling is the smallest GPU
 * texture limit worth supporting; past it the scene falls back toward 1x. */
const MATERIAL_SUPERSAMPLE = 2;
const MAX_TEXTURE_PIXELS = 4096;

/** Keep a revealed wall's canvas local to the section. Align to the old
 * building's device pixel grid so textures and gradient dithering stay put.
 * The extra gutter holds light bleeding off the wall. */
export function wallPaintBounds(building: Rect, part: Rect, scale: number): Rect {
  const inset = (delta: number) =>
    Math.max(0, (Math.floor(((delta - 16) * scale) / 8) * 8) / scale);
  const x = building.x + inset(part.x - building.x);
  const y = building.y + inset(part.y - building.y);
  return {
    x,
    y,
    width: Math.min(building.x + building.width, part.x + part.width + 16) - x,
    height: Math.min(building.y + building.height, part.y + part.height + 16) - y,
  };
}

export function* createComposedEnvironment(
  scene: Phaser.Scene,
  arena: Arena,
  project: Project,
  /** Decoded tiles for the surfaces the recipe takes; absent means flat fills. */
  tiles?: MaterialSet,
  /** The storefront's returned art. Without it the shop keeps its material-pass look. */
  storefrontArt?: StorefrontArt,
  /** The architectural pilot's art (`architecturePack.ts`). Without it, the drawn boxes and bays. */
  architectureArt?: ArchitectureArt,
  /** `false` builds no reflections at all, for measuring what they cost. */
  options: {
    reflections?: boolean;
    /** The place's own finish (`placeLook.ts`), and the art of its signature. */
    look?: PlaceLook | undefined;
    signatureArt?: SignatureArt;
  } = {},
): Generator<void, ComposedEnvironment> {
  const { look } = options;
  // Ground must extend with saved continuation geometry, not stop at the old
  // 1100x700 art sheet while building sprites float beyond its edge.
  const groundRect = arena.environment!.interior
    ? { x: 0, y: 0, ...arena.extent }
    : { x: -20, y: -20, width: 72, height: 72 };
  const groundCorners = [
    { x: groundRect.x, y: groundRect.y },
    { x: groundRect.x + groundRect.width, y: groundRect.y },
    { x: groundRect.x, y: groundRect.y + groundRect.height },
    { x: groundRect.x + groundRect.width, y: groundRect.y + groundRect.height },
  ].map(project);
  const gx = Math.floor(Math.min(...groundCorners.map((p) => p.x))) - 2;
  const gy = Math.floor(Math.min(...groundCorners.map((p) => p.y))) - 2;
  const gw = Math.ceil(Math.max(...groundCorners.map((p) => p.x))) - gx + 2;
  const gh = Math.ceil(Math.max(...groundCorners.map((p) => p.y))) - gy + 2;
  const metre = Math.hypot(
    project({ x: 1, y: 0 }).x - project({ x: 0, y: 0 }).x,
    project({ x: 1, y: 0 }).y - project({ x: 0, y: 0 }).y,
  );
  const materialised =
    ["intersection", "alley", "warehouse", "garage", "office", "nightclub", "residential"].includes(
      arena.environment!.recipe,
    ) && tiles !== undefined;
  const resolution = materialised
    ? Math.max(1, Math.min(MATERIAL_SUPERSAMPLE, MAX_TEXTURE_PIXELS / Math.max(gw, gh)))
    : 1;
  const materials = materialised ? prepareMaterials(tiles, metre * resolution) : undefined;
  if (tiles?.grain && materials) prepareRoomGrain(tiles.grain, metre * resolution, materials);
  const env = arena.environment!;
  const storefronts =
    materials && storefrontArt
      ? env.structures.flatMap((s) => {
          const sf = storefrontFor(s, env, arena.cover ?? []);
          return sf ? [sf] : [];
        })
      : [];
  // the architectural pilot: each storefront's block, detailed as built
  const pilots = storefronts.map((sf) => frontagePilot(sf, env.structures, env.entrances));
  const detailOf = (s: SceneStructure) =>
    pilots.map((p) => p.detail(s)).find((d) => d !== undefined);
  // the shop's other faces, composed, where it has the art (`streetfront.ts`)
  const pipeAt = (s: SceneStructure, e: Edge) =>
    pilots.flatMap((p) => p.pipes).find((p) => p.structure === s && p.edge === e)?.s;
  const returns: Returns | undefined =
    materials && storefrontArt
      ? {
          faces: shopReturns(env, pipeAt),
          art: {
            ...(storefrontArt.window ? { interior: storefrontArt.window } : {}),
            ...(storefrontArt.paintedInterior ? { interior: storefrontArt.paintedInterior } : {}),
            ...(storefrontArt.paintedFrontage
              ? { paintedFrontage: storefrontArt.paintedFrontage }
              : {}),
            ...(storefrontArt.wall ? { wall: storefrontArt.wall } : {}),
            ...(storefrontArt.kanji ? { kanji: storefrontArt.kanji } : {}),
            ...(storefrontArt.service ? { service: storefrontArt.service } : {}),
          },
          neighbours: pilots.flatMap((p, i) =>
            neighbourFronts(p.neighbours, env.structures, pipeAt, {
              structure: storefronts[i]!.structure,
              edge: storefronts[i]!.edge,
            }),
          ),
        }
      : undefined;
  const returnCanopies = marketReturnCanopies(storefronts, env);
  const allCanopies = [...storefronts, ...returnCanopies];
  const returnsOf = (s: SceneStructure) => returns?.faces.filter((f) => f.structure === s) ?? [];
  const storefrontOf = (s: SceneStructure, pass: Pass = "albedo") => {
    const sf = storefronts.find((f) => f.structure.id === s.id);
    return sf && storefrontArt ? { sf, art: storefrontArt, pass } : undefined;
  };
  // the architectural art pilot, on the scenes that take materials only
  const architecture = materials ? architectureArt : undefined;
  const annexOf = (s: SceneStructure) => {
    const face = materials
      ? shopFace(s, env.entrances, architecture, !!storefrontOf(s), detailOf(s)?.role)
      : undefined;
    if (!face) return undefined;
    // the storefront's own face is its own routine's, on its pieces as on the wall
    const sf = storefrontOf(s)?.sf;
    return {
      ...face,
      edges: face.edges.filter((e) => e !== sf?.edge),
      entrances: env.entrances,
    };
  };
  const night = nightFor(env, look);
  // An alley's own walls (`backWalls.ts`), each painted flat once and hung on every sprite
  // that shows any of it.
  // Open ground is painted by its own hand (`openGroundArt.ts`), and closed in by the same.
  const open = materials ? openAt(env.outdoors) : undefined;
  const backs = materials && (open || env.outdoors?.ground === "alley") ? backFaces(arena) : [];
  if (materials?.dock?.freight)
    for (const face of backs) {
      // Freight stacks have no apartments, laundry or lit windows.
      face.windows.length = 0;
      face.boxes.length = 0;
    }
  const flats = new Map<BackFace, HTMLCanvasElement>();
  const flatOf = (face: BackFace) => {
    const made =
      flats.get(face) ??
      backElevation(face, () => document.createElement("canvas"), materials?.dock?.freight);
    flats.set(face, made);
    return made;
  };
  const backsOf = (s: SceneStructure) => backs.filter((f) => f.structure === s);
  const backLight = backLights(backs);
  const things = thingLights(arena);
  const windows = night && materials && !env.outdoors ? streetWindows(env) : [];
  const headers = thresholdLights(arena, look);
  const hung = [
    ...industrialLights(env, look),
    ...officeLights(env, look),
    ...nightclubLights(env, look),
  ];
  if (usesRoomFinish(look)) {
    for (const light of hung) {
      const room = env.zones.find((z) => z.rect === light.bounds);
      if (!room) continue;
      // Override the recipe's generic sheen only on this newly built fixture.
      delete light.finish;
      Object.assign(light, reflectedLamp(look, room));
    }
  }
  const fixtures = lightPassages(arena, look ? clearOfTall(arena, hung, project) : hung);
  const signatures = signaturesFor(arena, look, project, metre, options.signatureArt);
  const roomLights = [...headers, ...fixtures, ...signatures.flatMap((s) => s.spill ?? [])];
  const lights = night
    ? [
        ...roomLights,
        ...windows.flatMap((w) => (w.pool ? [w.pool] : [])),
        ...storefronts.flatMap((sf) => storefrontLights(sf, night)),
        ...returnLights(returns?.faces ?? [], night),
        ...fixtureLights(env),
        ...entranceLights(env),
        ...occupiedLights(env),
        ...dressingLights(
          env,
          night,
          new Set(storefronts.some((sf) => sf.lamp) ? ["shop_lamp_detail_0"] : []),
        ),
        ...backLight.ground,
        ...things,
      ]
    : [];
  // The same lights at their fixtures' heights, for the walls they reach (`wallLight.ts`).
  const wallLights = night
    ? [...pointLights(env, storefronts, night, roomLights), ...backLight.walls, ...fires(things)]
    : [];
  const reachesWall = (s: SceneStructure) =>
    wallLights.some((l) =>
      (["north", "east"] as const).some((e) => lightOnFace(s, e, l, env.structures)),
    );
  const paintLitHomes = litHomesPainter(night, architecture);
  const lit: Phaser.GameObjects.Image[] = [];
  const lightCanvas = surfaceLightCanvas(night);
  if (env.interior && materials) {
    // Separate low-resolution backing, below every playable square. Keep the
    // larger light/shadow textures cropped to the original ground rectangle.
    const marginX = Math.ceil(gw * 0.4),
      marginY = Math.ceil(gh * 0.52);
    const section = paintSurface(gw + marginX * 2, gh + marginY * 2)!;
    section.context.save();
    section.context.translate(marginX - gx, marginY - gy);
    paintSection(section.context, arena, project, look);
    section.context.restore();
    uploadSurface(scene, "floor-section", section.canvas);
    scene.add.image(gx + gw / 2, gy + gh / 2, "floor-section").setDepth(-1001);
  }
  yield;
  const ground = paintSurface(Math.ceil(gw * resolution), Math.ceil(gh * resolution))!;
  const groundFrame = (ctx: CanvasRenderingContext2D) => {
    ctx.scale(resolution, resolution);
    ctx.translate(-gx, -gy);
  };
  ground.context.save();
  groundFrame(ground.context);
  paintComposedGround(ground.context, arena, project, materials, night, look);
  // the street's wear, where its use puts it (`groundFinish.ts`); the shop's block
  // has its own wall feet and door wear, painted next
  if (materials)
    paintGroundFinish(
      ground.context,
      arena,
      project,
      new Set(pilots.flatMap((p) => p.masses.map((m) => m.id))),
      !!materials.sidewalk,
    );
  for (const sf of storefronts)
    paintStorefrontGround({
      ctx: ground.context,
      sf,
      project,
      ppm: metre,
      structures: env.structures,
      pass: "albedo",
    });
  for (const [k, sf] of storefronts.entries()) {
    const pilot = pilots[k]!;
    const entrance = (env.entrances ?? []).find((e) => e.structureId === sf.structure.id);
    paintFrontageGround({
      ctx: ground.context,
      project,
      ppm: metre,
      block: pilot.masses,
      structures: env.structures,
      pipes: pilot.pipes,
      ...(entrance
        ? {
            door: {
              at:
                sf.edge === "north"
                  ? { x: entrance.position.x, y: sf.structure.rect.y }
                  : { x: sf.structure.rect.x + sf.structure.rect.width, y: entrance.position.y },
              edge: sf.edge,
            },
          }
        : {}),
      // a vendor's stall cooks where it stands: its cover pieces
      stalls: env.props
        .filter((p) => p.art === "food-cart")
        .flatMap((p) => {
          const c = arena.cover?.find((q) => q.id === p.coverId);
          return c ? [c.rect] : [];
        }),
    });
  }
  if (open) paintOpenGround(ground.context, arena, project, metre, materials?.dock?.asphalt);
  else if (backs.length) paintBackGround(ground.context, arena, project);
  if (night && materialised && !env.interior && isWet(env.outdoors)) {
    yield;
    const wet = yield* createRainSurface(env, project, { x: gx, y: gy, width: gw, height: gh });
    ground.context.drawImage(wet, gx, gy, gw, gh);
  }
  if (env.interior && materials) paintWallContact(ground.context, arena, project);
  if (materials && env.indoors)
    paintRoomWear(ground.context, project, env.zones, env.indoors.state, env.seed % 997);
  if (materials && (env.outdoors || env.indoors)) paintLitter(ground.context, env, project);
  if (materials?.dock) {
    dockPuddles(ground.context, arena, project, metre);
    if (materials.dock.water) dockEdge(ground.context, arena, project, materials.dock.water);
  }
  ground.context.restore();
  uploadSurface(scene, "composed-ground", ground.canvas);
  const groundImage = scene.add
    .image(gx + gw / 2, gy + gh / 2, "composed-ground")
    .setDisplaySize(gw, gh)
    .setDepth(-1000);
  lit.push(groundImage);
  // Lamp shadows (`lampShadow.ts`): each prop near a light takes that light's share
  // off the ground behind it, on the intersection with materials.
  const casters =
    night && materialised
      ? [...shadowCasters(arena), ...architecturalCasters(env, allCanopies)]
      : [];
  yield;
  const { shadows, groundLightSetup } = buildGroundLight(scene, {
    ground,
    groundFrame,
    groundImage,
    project,
    env,
    lights,
    casters,
    wallLights,
    night,
    gx,
    gy,
    gw,
    gh,
    resolution,
  });
  yield;
  const grade = buildNightGrade(scene, arena, project, night, gx, gy, gw, gh);
  const objects: Phaser.GameObjects.Image[] = [];
  // The shop corner's lit things, for their reflections in the street (`groundReflection.ts`).
  const mirrorSources: MirrorSource[] = [];
  const mirrorOwners = new Map<string, Phaser.GameObjects.Image>();
  const reflects =
    !!night &&
    materialised &&
    !env.interior &&
    // A dry street gives nothing back, and by day the sky drowns it.
    gleams(env.outdoors) &&
    env.outdoors?.hour !== "day" &&
    options.reflections !== false;
  const occluders = activityOccluders(arena);
  const activity = activityGroundPoints(arena);
  const add = (
    key: string,
    paint: (ctx: CanvasRenderingContext2D) => void,
    depth: number,
    bounds: Rect = { x: 0, y: 0, width: 1100, height: 700 },
    /** Drawn at this many pixels per scene pixel, shown at scene size. */
    scale = 1,
    /** At night: the light this surface catches and gives, as its own sprite. */
    light?: (ctx: CanvasRenderingContext2D, pass: "light" | "glow") => void,
    /** Ground lines this sprite's lit picture is reflected about (`groundReflection.ts`). */
    mirrors?: readonly (Omit<MirrorSource, "paint" | "group"> &
      Partial<Pick<MirrorSource, "paint">>)[],
    /**
     * What of `light` the sprite emits, if not all of it: the passes it is reflected
     * from. Light that only falls on it (a wash on a wall) is not a source.
     */
    emissive?: (ctx: CanvasRenderingContext2D, pass: "light" | "glow") => void,
  ) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(bounds.width * scale);
    canvas.height = Math.ceil(bounds.height * scale);
    const frame = (c: CanvasRenderingContext2D) => {
      c.scale(scale, scale);
      c.translate(-bounds.x, -bounds.y);
    };
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.save();
    frame(ctx);
    paint(ctx);
    ctx.restore();
    const glow = night && light ? lightCanvas(canvas, frame, light) : undefined;
    if (night && mirrors?.length && (emissive || glow)) {
      // what it emits, as the street sees it: its own light and glow passes, never its
      // art under the ambient
      const seen = emissive ? lightCanvas(canvas, frame, emissive) : glow!;
      for (const m of mirrors)
        mirrorSources.push({
          group: key,
          paint: (c) =>
            c.drawImage(seen, bounds.x, bounds.y, canvas.width / scale, canvas.height / scale),
          ...m,
        });
    }
    const { width, height } = canvas;
    const base = paintBounds(ctx.getImageData(0, 0, width, height));
    // Preserve the halo in the base crop. The additive sprite only needs
    // its own lit pixels, even on a facade with just a few lit windows.
    const glowBox =
      glow && paintBounds(glow.getContext("2d")!.getImageData(0, 0, width, height), true);
    const cropBox = {
      left: Math.min(base?.left ?? width, glowBox?.left ?? width),
      right: Math.max(base?.right ?? 0, glowBox?.right ?? 0),
      top: Math.min(base?.top ?? height, glowBox?.top ?? height),
      bottom: Math.max(base?.bottom ?? 0, glowBox?.bottom ?? 0),
    };
    if (cropBox.right <= cropBox.left || cropBox.bottom <= cropBox.top) return;
    const crop = (
      source: HTMLCanvasElement,
      name: string,
      { left, right, top, bottom } = cropBox,
    ) => {
      const texture = paintSurface(right - left + 1, bottom - top + 1);
      texture.context.drawImage(
        source,
        left,
        top,
        right - left + 1,
        bottom - top + 1,
        0,
        0,
        right - left + 1,
        bottom - top + 1,
      );
      uploadSurface(scene, name, texture.canvas);
      return scene.add
        .image(bounds.x + (left + right) / 2 / scale, bounds.y + bottom / scale, name)
        .setOrigin(0.5, 1)
        .setScale(1 / scale);
    };
    const image = crop(canvas, key).setDepth(depth);
    if (mirrorSources.some((m) => m.group === key)) mirrorOwners.set(key, image);
    if (glow && glowBox)
      image.setData(
        "light",
        // Painted onto the surface directly underneath. Keep its depth and
        // fading, but don't flush the sprite batch twice for every wall.
        propLight(crop(glow, `${key}-light`, glowBox))
          .setDepth(depth + 0.5)
          .setVisible(false),
      );
    objects.push(image);
    lit.push(image);
    return image;
  };
  // In Totentanz the overhead truss is above the cutaway. Only the light
  // through the haze and the reflection under each fixture enter the frame.
  const spots =
    night && look === PLACE_LOOKS["d4"]
      ? clubLighting(scene, arena, fixtures, project, metre)
      : undefined;
  // The corporate ceiling is above the cutaway. Keep its lighting on the room.
  for (const light of spots || materials?.continental ? [] : fixtures) {
    yield;
    // A strip or a tube is the light the room already hangs; any other lamp is the place's.
    const own = look && !["strip", "tube"].includes(look.lamp) ? look : undefined;
    const paintFixture: typeof paintIndustrialFixture = own
      ? (ctx, to, ppm, at, glow) => paintRoomLamp(ctx, to, ppm, at, own, glow)
      : env.recipe === "office"
        ? paintOfficeFixture
        : paintIndustrialFixture;
    const p = project(light.centre);
    const lift = light.sourceZ! * metre;
    const fixture = add(
      light.id,
      (ctx) => paintFixture(ctx, project, metre, light),
      p.y + 0.4,
      {
        x: p.x - metre * 1.8,
        y: p.y - lift - 1.6 * metre,
        width: metre * 3.6,
        height: metre * 3.2,
      },
      2,
      (ctx, pass) => {
        if (pass === "glow") paintFixture(ctx, project, metre, light, true);
      },
    );
    // Hanging fixtures sort above their ground position without acting as cover.
    fixture
      ?.setData("groundY", p.y)
      .setData("sortRect", {
        x: light.centre.x - 0.65,
        y: light.centre.y - (env.recipe === "office" ? 0.25 : 0.09),
        width: 1.3,
        height: env.recipe === "office" ? 0.5 : 0.18,
      })
      .setData("elevation", { bottom: light.sourceZ! - 0.1, top: light.sourceZ! + 0.48 });
  }
  if (open && night)
    add(
      "open-ground-lights",
      () => {},
      -960,
      { x: gx, y: gy, width: gw, height: gh },
      1,
      (ctx, pass) => {
        if (pass === "glow") paintOpenGlow(ctx, arena, project, metre);
      },
    );
  for (const s of [...signatures, ...(materials ? topsFor(arena, project, metre) : [])]) {
    yield;
    add(
      s.id,
      (ctx) => s.paint(ctx, "albedo"),
      project({ x: s.rect.x + s.rect.width / 2, y: s.rect.y + s.rect.height / 2 }).y,
      s.bounds,
      // A tree is a big thing and there are a lot of them.
      s.id.startsWith("tree") ? 2 : 3,
      (ctx, pass) => s.paint(ctx, pass),
    )
      ?.setData("sortRect", s.rect)
      .setData("elevation", s.elevation)
      .setData("ownerCover", s.owners.length ? s.owners : undefined)
      .setData("solid", s.thin);
  }
  // Narrow jambs sit at opening boundaries. Each has its own depth so actors
  // remain correctly sorted; these are trim, not new collision objects.
  const jamb = look ? shade(look.walls.lower, 0.6) : "#263439";
  for (const threshold of interiorThresholds(arena)) {
    yield;
    if (threshold.role === "passage") continue;
    const edge = look
      ? mix(look.metal, look.walls.color, 0.4)
      : threshold.role === "primary"
        ? "#c9b284"
        : "#a5b1ac";
    const lamp = headers.find((h) => h.id === threshold.id);
    const frameHeight = (lamp?.sourceZ ?? 2.2) * metre;
    const ends = threshold.posts.map(project);
    const cap = ends.map((p) => ({ x: p.x, y: p.y - frameHeight }));
    add(
      `threshold-${threshold.id}-lintel`,
      (ctx) => {
        const { line } = painter(ctx, project);
        line(cap[0]!, cap[1]!, jamb, 7);
        line(cap[0]!, cap[1]!, edge, 3);
      },
      Math.max(...ends.map((p) => p.y)),
      {
        x: Math.min(...cap.map((p) => p.x)) - 22,
        y: Math.min(...cap.map((p) => p.y)) - 22,
        width: Math.abs(cap[0]!.x - cap[1]!.x) + 44,
        height: Math.abs(cap[0]!.y - cap[1]!.y) + 44,
      },
      2,
      lamp
        ? (ctx, pass) => {
            if (pass !== "glow") return;
            const { line, glow } = painter(ctx, project);
            const rgb = lamp.color.map((n) => Math.round(n * 255)).join(",");
            const at = (t: number) => ({
              x: cap[0]!.x + (cap[1]!.x - cap[0]!.x) * t,
              y: cap[0]!.y + (cap[1]!.y - cap[0]!.y) * t,
            });
            const n = Math.max(
              1,
              Math.round(Math.hypot(cap[0]!.x - cap[1]!.x, cap[0]!.y - cap[1]!.y) / 2 / metre),
            );
            for (let i = 0; i < n; i++) {
              const a = at((i + 0.13) / n),
                b = at((i + 0.87) / n);
              glow(at((i + 0.5) / n), metre * 1.3, `rgba(${rgb},.36)`);
              line(a, b, `rgba(${rgb},.28)`, 7);
              line(a, b, `rgb(${rgb})`, 3);
              line(a, b, "#ffeec8", 1);
            }
          }
        : undefined,
    )?.setData("groundY", Math.max(...ends.map((p) => p.y)));
    for (const [i, post] of threshold.posts.entries()) {
      const p = project(post);
      const height = frameHeight;
      add(
        `threshold-${threshold.id}-${i}`,
        (ctx) => {
          const { line } = painter(ctx, project);
          line(p, { x: p.x, y: p.y - height }, jamb, 6);
          line({ x: p.x + 1, y: p.y }, { x: p.x + 1, y: p.y - height }, edge, 2.5);
        },
        p.y,
        { x: p.x - 5, y: p.y - height - 4, width: 10, height: height + 8 },
      );
    }
  }
  /** A cut-down stretch of an alley wall is the same wall, up to where it was cut. */
  const paintBackPiece = (
    ctx: CanvasRenderingContext2D,
    s: SceneStructure,
    faces: readonly BackFace[],
    part: { rect: Rect; height: number },
  ) => {
    const r = part.rect;
    paintBackCut(ctx, faces[0]!, part, project, metre);
    for (const f of faces) {
      const north = f.edge === "north";
      if (north ? r.y !== s.rect.y : r.x + r.width !== s.rect.x + s.rect.width) continue;
      const s0 = north ? r.x - s.rect.x : r.y - s.rect.y;
      const piece = { s0, s1: s0 + (north ? r.width : r.height), zMax: part.height };
      const at = facePainter(s, f.edge, project, metre).at;
      paintBackFace(ctx, f, flatOf(f), at, piece);
      paintFittings(ctx, f, at, metre, piece);
    }
  };
  for (const structure of arena.environment!.structures) {
    // Split wall painting, not collision, into grid-sized depth slices. A long
    // strip must not sort every section at its nearest corner's depth.
    const pieces: SceneStructure[] = [];
    if (structure.style === "interior-wall" || structure.style === "mesh-fence") {
      for (let y = structure.rect.y; y < structure.rect.y + structure.rect.height; y += 2)
        for (let x = structure.rect.x; x < structure.rect.x + structure.rect.width; x += 2)
          pieces.push({
            ...structure,
            id: `${structure.id}_${x}_${y}`,
            rect: {
              x,
              y,
              width: Math.min(2, structure.rect.x + structure.rect.width - x),
              height: Math.min(2, structure.rect.y + structure.rect.height - y),
            },
          });
    } else pieces.push(structure);
    for (const s of pieces) {
      yield;
      const corners = [
        { x: s.rect.x, y: s.rect.y },
        { x: s.rect.x + s.rect.width, y: s.rect.y },
        { x: s.rect.x, y: s.rect.y + s.rect.height },
        { x: s.rect.x + s.rect.width, y: s.rect.y + s.rect.height },
      ].map(project);
      // A mass occludes from its nearest ground corner. Its centre can move
      // off-map as it grows, incorrectly painting ground props over its roof.
      let depth =
        s.style === "interior-wall" || s.style === "mesh-fence"
          ? project({ x: s.rect.x + s.rect.width / 2, y: s.rect.y + s.rect.height / 2 }).y
          : Math.max(...corners.map((p) => p.y));
      // Keep abutting foreground wings ahead of their parent mass: a long
      // side wall must not paint across the roof of an attached return.
      if (s.style !== "interior-wall" && s.style !== "mesh-fence") {
        const r = s.rect;
        for (const neighbour of arena.environment!.structures) {
          const n = neighbour.rect;
          const east = n.x === r.x + r.width && n.y < r.y + r.height && n.y + n.height > r.y;
          const north = n.y + n.height === r.y && n.x < r.x + r.width && n.x + n.width > r.x;
          if (east || north) depth = Math.min(depth, project({ x: n.x + n.width, y: n.y }).y - 0.1);
        }
      }
      const artCorners = [
        ...corners,
        ...(s.attachments ?? []).flatMap((a) =>
          [0, a.span].map((t) => project(attachmentPoint(s, a, t, a.projection))),
        ),
      ];
      const left = Math.floor(Math.min(...artCorners.map((p) => p.x))) - 8;
      const pixelsPerMetre = Math.hypot(
        project({ x: 1, y: 0 }).x - project({ x: 0, y: 0 }).x,
        project({ x: 1, y: 0 }).y - project({ x: 0, y: 0 }).y,
      );
      const top = Math.floor(Math.min(...corners.map((p) => p.y)) - s.height * pixelsPerMetre) - 16;
      // A fire escape or a floodlight reaches out past the wall it hangs on.
      const reach = backsOf(s).length ? 1.5 * metre : 0;
      const bounds = {
        x: left - reach,
        y: top,
        width: Math.ceil(Math.max(...artCorners.map((p) => p.x))) - left + 8 + 2 * reach,
        height: Math.ceil(Math.max(...artCorners.map((p) => p.y))) - top + 8,
      };
      // Only a building that takes a material is worth drawing at double size; the
      // finished storefront, whose sign and windows are read up close, at more.
      const room = look && s.style === "interior-wall" ? look : undefined;
      const back = backsOf(s);
      const clad = room
        ? 2
        : back.length
          ? Math.min(2.6, MAX_TEXTURE_PIXELS / bounds.width)
          : materials && (s.style === "shop" || buildingUse(s))
            ? resolution * (storefrontOf(s) || returnsOf(s).length ? 1.5 : 1)
            : 1;
      const front = storefrontOf(s);
      const composed = returnsOf(s);
      const boards = (returns?.neighbours ?? []).filter((n) => n.structure === s && n.board);
      // the shop's display round the corner, lit like its shopfront, a little less
      const paintComposedLight = (ctx: CanvasRenderingContext2D, pass: "light" | "glow") => {
        for (const f of composed)
          paintReturnLight(ctx, f, project, metre, returns!.art, night!, pass);
      };
      // the secondary light: a few occupied homes (`litHomeWindows`), each a visible
      // source with its own room, glass, sill and the wall round it
      const upperRooms = materials ? (commercialTerrace(s) ?? s) : s;
      const homes = night
        ? [
            ...windows.filter((w) => w.structure === s),
            ...litHomeWindows(s, arena.environment!.entrances, env.structures),
            ...(["north", "east"] as const).flatMap((edge) =>
              commercialUpperWindows(upperRooms, edge)
                .filter((w) => w.occupancy !== "dark")
                .map((opening) => ({ edge, opening })),
            ),
          ].map((h) => ({
            ...h,
            face: facePainter(
              h.opening.kind === "window" && h.opening.z0 >= COMMERCIAL_BASE ? upperRooms : s,
              h.edge,
              project,
              metre,
            ),
          }))
        : [];
      // the shopfront and its composed returns, each face flipped about its own foot
      const faceMirrors =
        reflects && (front || occupiedUse(s) === "repair" || hasServiceFrontage(s))
          ? [
              ...new Set<Edge>(
                front ? [front.sf.edge, ...composed.map((c) => c.edge)] : ["north", "east"],
              ),
            ].map((edge) => {
              const r = s.rect;
              const lift = (s.height + 1.5) * metre;
              const [a, b] =
                edge === "north"
                  ? [project({ x: r.x, y: r.y }), project({ x: r.x + r.width, y: r.y })]
                  : [
                      project({ x: r.x + r.width, y: r.y }),
                      project({ x: r.x + r.width, y: r.y + r.height }),
                    ];
              return {
                a: a!,
                b: b!,
                gain: front ? 1.6 : 2,
                extent: [a!, b!, { x: b!.x, y: b!.y - lift }, { x: a!.x, y: a!.y - lift }],
              };
            })
          : undefined;
      const building = add(
        `structure-${s.id}`,
        (ctx) => {
          if (room) return paintRoomWallPiece(ctx, s, project, metre, room, materials);
          if (env.interior && s.style === "mesh-fence")
            return paintCellBars(ctx, s, project, metre, look?.metal);
          if (open && massOf(s)) paintMassTop(ctx, s, project, metre);
          else
            paintBuilding(
              ctx,
              s,
              project,
              arena.environment!.entrances,
              materials,
              storefrontOf(s),
              detailOf(structure),
              architecture,
              returns,
              env.recipe,
            );
          for (const f of back) {
            const at = facePainter(s, f.edge, project, metre).at;
            paintBackFace(ctx, f, flatOf(f), at);
            paintFittings(ctx, f, at, metre);
          }
        },
        depth,
        bounds,
        clad,
        front
          ? (ctx, pass) => {
              paintBuilding(
                ctx,
                s,
                project,
                arena.environment!.entrances,
                materials,
                storefrontOf(s, pass),
                detailOf(structure),
                architecture,
              );
              paintComposedLight(ctx, pass);
              paintLitHomes(ctx, pass, homes);
              if (pass !== "light") return;
              paintWallLights(ctx, s, project, metre, wallLights, env.structures);
              // the lit rooms reach their sills, reveals and the wall round them
              const at = facePoint(front.sf, project, metre);
              for (const w of storefrontWindows(front.sf))
                paintWindowSurround(ctx, at, w, night!.window.color, 0.32);
            }
          : night &&
              (room ||
                back.length ||
                reachesWall(s) ||
                homes.length ||
                composed.length ||
                boards.length ||
                occupiedUse(s) ||
                hasServiceFrontage(s) ||
                s.style === "workshop" ||
                s.style === "residential")
            ? (ctx, pass) => {
                if (pass === "light")
                  paintWallLights(ctx, s, project, metre, wallLights, env.structures);
                if (room && pass === "glow") paintRoomWallLight(ctx, s, project, metre, room);
                paintLitHomes(ctx, pass, homes);
                for (const edge of ["north", "east"] as const)
                  paintFrontageIdentity(ctx, s, edge, env, project, metre, pass, architecture);
                paintComposedLight(ctx, pass);
                for (const b of boards) paintNeighbourLight(ctx, b, project, metre, night!, pass);
                for (const f of back) {
                  const at = facePainter(s, f.edge, project, metre).at;
                  if (pass === "light") paintSelfLit(ctx, f, at);
                  else {
                    paintFittingGlow(ctx, f, at, metre);
                    paintSelfGlow(ctx, f, at, metre);
                  }
                }
              }
            : undefined,
        faceMirrors,
        // what the shopfront emits: its glow, and its light inside the lit bays only (the
        // rooms), never the washes on its walls, sills and parapet
        faceMirrors && front
          ? (ctx, pass) => {
              ctx.save();
              if (pass === "light") {
                const bays = [
                  facePainter(s, front.sf.edge, project, metre).quad(
                    front.sf.door - 0.8,
                    front.sf.door + 0.8,
                    0.05,
                    1.84,
                  ),
                  ...storefrontWindows(front.sf).map((w) =>
                    facePainter(s, front.sf.edge, project, metre).quad(w.s0, w.s1, w.z0, w.z1),
                  ),
                  ...composed.flatMap((c) =>
                    c.display.map((s0) =>
                      facePainter(s, c.edge, project, metre).quad(
                        s0,
                        s0 + BAY.width,
                        BAY.sill,
                        BAY.head,
                      ),
                    ),
                  ),
                ];
                ctx.beginPath();
                for (const q of bays)
                  q.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
                ctx.clip();
              }
              paintBuilding(
                ctx,
                s,
                project,
                arena.environment!.entrances,
                materials,
                storefrontOf(s, pass),
                detailOf(structure),
                architecture,
              );
              paintComposedLight(ctx, pass);
              ctx.restore();
            }
          : faceMirrors && (occupiedUse(s) === "repair" || hasServiceFrontage(s))
            ? (ctx, pass) => {
                // Reflect emitters only; never mirror the wall wash as another light source.
                for (const edge of ["north", "east"] as const)
                  paintOccupiedFrontage(
                    ctx,
                    s,
                    edge,
                    env.entrances,
                    project,
                    metre,
                    pass,
                    architecture,
                    true,
                  );
              }
            : undefined,
      )
        ?.setData("activityLayer", occluders.has(structure.id) ? "full" : undefined)
        .setData("foregroundStructure", materialised ? s : undefined)
        .setData("foregroundRole", "building")
        .setData("sortRect", s.rect);
      if (building) {
        for (const f of back)
          for (const panel of f.screens ?? []) {
            const exposed = exposedSpans(s, f.edge, env.structures);
            if (exposed.some(([a, b]) => a <= panel.s - panel.w / 2 && b >= panel.s + panel.w / 2))
              wallBroadcast(
                building,
                panel,
                facePainter(s, f.edge, project, metre).at,
                f.look.hour === "day",
              );
          }
      }
      if (occluders.has(structure.id)) {
        const rooms = env.outdoors ? cutRooms(s, arena.extent) : [];
        add(
          `cutaway-${s.id}-ground`,
          (ctx) =>
            rooms.length
              ? paintCutRooms(ctx, s, rooms, project, metre, arena.extent)
              : paintCutawayFloor(ctx, s, project),
          // Rooms stand between the walls behind them and the ones in front.
          rooms.length
            ? project({ x: s.rect.x + s.rect.width / 2, y: s.rect.y + s.rect.height / 2 }).y
            : -950,
          bounds,
          rooms.length ? clad : 1,
          rooms.some((r) => r.lit)
            ? (ctx, pass) => lightCutRooms(ctx, s, rooms, project, metre, pass)
            : undefined,
        )
          ?.setData("activityLayer", "cutaway")
          .setData("foregroundStructure", materialised ? s : undefined)
          .setData("foregroundRole", "floor")
          .setData("sortRect", rooms.length ? roomsFootprint(s) : undefined)
          .setVisible(false);
        for (const [index, part] of cutawayWalls(
          s,
          arena.environment!.entrances,
          activity,
        ).entries()) {
          const r = part.rect;
          yield;
          add(
            `cutaway-${s.id}-wall-${index}`,
            (ctx) => {
              if (back[0]) return paintBackPiece(ctx, s, back, part);
              paintCutawayWall(
                ctx,
                s,
                part,
                project,
                materials,
                storefrontOf(s),
                buildingUse(s)
                  ? USE_WALL[buildingUse(s)!]
                  : detailOf(structure)?.role === "neighbour"
                    ? "painted-render"
                    : undefined,
                annexOf(s),
                returns,
                { entrances: arena.environment!.entrances, art: architecture },
              );
            },
            project({ x: r.x + r.width / 2, y: r.y + r.height / 2 }).y,
            wallPaintBounds(bounds, sectionBounds(r, part.height, project, metre), clad),
            clad,
            front ||
              (night &&
                (back.length ||
                  reachesWall(s) ||
                  composed.length ||
                  homes.length ||
                  occupiedUse(s) ||
                  hasServiceFrontage(s) ||
                  s.style === "workshop" ||
                  s.style === "residential"))
              ? (ctx, pass) => {
                  if (front)
                    paintCutawayWall(ctx, s, part, project, materials, storefrontOf(s, pass));
                  // a piece of a lit face keeps that face's light, up to its own height
                  const edge =
                    r.y === s.rect.y
                      ? ("north" as const)
                      : r.x + r.width === s.rect.x + s.rect.width
                        ? ("east" as const)
                        : undefined;
                  if (!edge) return;
                  const s0 = edge === "north" ? r.x - s.rect.x : r.y - s.rect.y;
                  const piece = {
                    s0,
                    s1: s0 + (edge === "north" ? r.width : r.height),
                    zMax: part.height,
                  };
                  paintLitHomes(
                    ctx,
                    pass,
                    homes.filter((h) => h.edge === edge),
                    piece,
                  );
                  ctx.save();
                  clipHomeFace(ctx, facePainter(s, edge, project, metre), piece);
                  paintFrontageIdentity(ctx, s, edge, env, project, metre, pass, architecture);
                  ctx.restore();
                  for (const f of composed.filter((c) => c.edge === edge))
                    paintReturnLight(ctx, f, project, metre, returns!.art, night!, pass, piece);
                  if (pass === "glow")
                    for (const f of back.filter((b) => b.edge === edge))
                      paintFittingGlow(
                        ctx,
                        f,
                        facePainter(s, edge, project, metre).at,
                        metre,
                        piece,
                      );
                  if (pass !== "light") return;
                  paintWallLights(ctx, s, project, metre, wallLights, env.structures, {
                    edge,
                    s0,
                    s1: s0 + (edge === "north" ? r.width : r.height),
                    zMax: part.height,
                  });
                }
              : undefined,
          )
            ?.setData("activityLayer", "cutaway")
            .setData("sortRect", r)
            .setData("cutawayHeight", part.height)
            .setVisible(false);
        }
      }
      // Automatic foreground cutaway: cache small wall sections from the exact
      // finished full-building art. No repainting during movement, and no duplicate
      // facade implementation that could drop a shopfront or its light.
      if (materialised && building && occluders.has(s.id)) {
        const parts = cutawayWalls(s, arena.environment!.entrances);
        for (const [index, part] of parts.entries()) {
          yield;
          const r = part.rect;
          const north = r.y === s.rect.y;
          const east = r.x + r.width === s.rect.x + s.rect.width;
          const high = north || east;
          const mark = (image: Phaser.GameObjects.Image | undefined, role: string) =>
            image
              ?.setData("activityLayer", "automatic")
              .setData("foregroundStructure", s)
              .setData("foregroundRole", role)
              .setData("sectionRect", r)
              .setData("setIn", part.setIn)
              .setData("hasTallSection", high)
              .setData("sortRect", r)
              .setVisible(false);
          const edge = north ? "north" : "east";
          const face = facePainter(s, edge, project, metre);
          const s0 = north ? r.x - s.rect.x : r.y - s.rect.y;
          const s1 = s0 + (north ? r.width : r.height);
          const draw = (
            ctx: CanvasRenderingContext2D,
            image: Phaser.GameObjects.Image,
            height = s.height,
          ) => {
            const polygon = face.quad(s0, s1, 0, height);
            ctx.save();
            ctx.beginPath();
            polygon.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(
              image.texture.getSourceImage() as CanvasImageSource,
              image.x - image.displayWidth / 2,
              image.y - image.displayHeight,
              image.displayWidth,
              image.displayHeight,
            );
            ctx.restore();
          };
          const light = building.getData("light") as Phaser.GameObjects.Image | undefined;
          const low = { ...part, height: 0.65 };
          const lowerBounds = sectionBounds(r, 0.65, project, metre);
          mark(
            add(
              `automatic-${s.id}-${index}-low`,
              (ctx) => {
                if (back[0]) return paintBackPiece(ctx, s, back, low);
                paintCutawayWall(
                  ctx,
                  s,
                  low,
                  project,
                  materials,
                  storefrontOf(s),
                  buildingUse(s)
                    ? USE_WALL[buildingUse(s)!]
                    : detailOf(s)?.role === "neighbour"
                      ? "painted-render"
                      : undefined,
                  annexOf(s),
                  returns,
                  { entrances: arena.environment!.entrances, art: architecture },
                );
              },
              project({ x: r.x + r.width / 2, y: r.y + r.height / 2 }).y,
              lowerBounds,
              clad,
              high && light
                ? (ctx, pass) => {
                    if (pass === "glow") draw(ctx, light, low.height);
                  }
                : undefined,
            ),
            "low",
          );
          if (!high) continue;
          mark(
            add(
              `automatic-${s.id}-${index}-high`,
              (ctx) => draw(ctx, building),
              project({ x: r.x + r.width / 2, y: r.y + r.height / 2 }).y,
              sectionBounds(r, s.height, project, metre),
              clad,
              light
                ? (ctx, pass) => {
                    if (pass === "glow") draw(ctx, light);
                  }
                : undefined,
            ),
            "high",
          );
        }
      }
      // Projecting repair fittings are independent volumes. Baking them into the
      // wall made a foreground prop win against the whole balcony, and clipping
      // that image to a revealed wall sliced the canopy in half.
      if (materialised && occupiedUse(s) === "repair") {
        for (const edge of ["north", "east"] as const) {
          const face = facePainter(s, edge, project, metre);
          for (const balcony of edge === "east" ? [false, true] : [false]) {
            const a = balcony ? 0.86 : 0.08;
            const b = balcony ? Math.min(5.14, face.length - 0.08) : face.length - 0.08;
            const reach = balcony ? 0.98 : 0.72;
            const low = balcony ? 3.65 : 2.25; // Include the shade below the projecting fitting.
            const high = balcony ? 6.98 : 3.05;
            const points = [a, b].flatMap((x) =>
              [0, reach].flatMap((out) => [low, high].map((z) => face.at(x, out, z))),
            );
            const x = Math.min(...points.map((p) => p.x)) - 5;
            const y = Math.min(...points.map((p) => p.y)) - 5;
            const footprint =
              edge === "north"
                ? { x: s.rect.x + a, y: s.rect.y - reach, width: b - a, height: reach }
                : { x: s.rect.x + s.rect.width, y: s.rect.y + a, width: reach, height: b - a };
            const section =
              edge === "north"
                ? { x: s.rect.x + a, y: s.rect.y, width: b - a, height: 0.24 }
                : {
                    x: s.rect.x + s.rect.width - 0.24,
                    y: s.rect.y + a,
                    width: 0.24,
                    height: b - a,
                  };
            const supports = cutawayWalls(s, env.entrances, activity).filter(
              (p) =>
                p.rect.x < section.x + section.width &&
                p.rect.x + p.rect.width > section.x &&
                p.rect.y < section.y + section.height &&
                p.rect.y + p.rect.height > section.y,
            );
            add(
              `repair-${balcony ? "balcony" : "canopy"}-${s.id}-${edge}`,
              (ctx) =>
                (balcony ? paintOccupiedBalcony : paintOccupiedCanopy)(
                  ctx,
                  s,
                  edge,
                  project,
                  metre,
                  architecture,
                ),
              Math.max(...points.map((p) => p.y)) + low * metre,
              {
                x,
                y,
                width: Math.max(...points.map((p) => p.x)) - x + 5,
                height: Math.max(...points.map((p) => p.y)) - y + 5,
              },
              clad,
            )
              ?.setData("activityLayer", "awning")
              .setData("foregroundStructure", s)
              .setData("sectionRect", section)
              .setData(
                "revealOk",
                !occluders.has(s.id) ||
                  (supports.length > 0 && supports.every((p) => p.height >= high)),
              )
              .setData("sortRect", footprint)
              .setData("elevation", { bottom: balcony ? 4.27 : 2.45, top: high })
              .setData("fadeWith", building);
          }
        }
      }
      // The canopy is its own sprite: it sorts by its footprint, fades for actors
      // under it, and in the cutaway shows only while the wall it hangs from is kept.
      if (storefrontArt)
        for (const sf of [
          ...(front ? [front.sf] : []),
          ...returnCanopies.filter((c) => c.structure === s),
        ]) {
          const at = facePoint(sf, project, metre);
          const { offset, span, projection } = sf.awning;
          const L = STOREFRONT_LEVELS;
          const edges = [
            at(offset, 0, L.awningWall - 0.7),
            at(offset + span, 0, L.awningWall - 0.7),
            at(offset + span, projection, L.awningOuter - 0.4),
            at(offset, projection, L.awningOuter - 0.4),
            at(offset, 0, L.awningWall),
            at(offset + span, 0, L.awningWall),
          ];
          const awningBounds = {
            x: Math.floor(Math.min(...edges.map((p) => p.x))) - 10,
            y: Math.floor(Math.min(...edges.map((p) => p.y))) - 10,
            width:
              Math.ceil(Math.max(...edges.map((p) => p.x)) - Math.min(...edges.map((p) => p.x))) +
              20,
            height:
              Math.ceil(Math.max(...edges.map((p) => p.y)) - Math.min(...edges.map((p) => p.y))) +
              20,
          };
          const wall = s.rect;
          const supports = cutawayWalls(s, arena.environment!.entrances, activity).filter((p) =>
            sf.edge === "north"
              ? p.rect.y === wall.y &&
                p.rect.x < wall.x + offset + span &&
                p.rect.x + p.rect.width > wall.x + offset
              : p.rect.x + p.rect.width === wall.x + wall.width &&
                p.rect.y < wall.y + offset + span &&
                p.rect.y + p.rect.height > wall.y + offset,
          );
          const kept =
            !occluders.has(s.id) ||
            (supports.length > 0 && supports.every((p) => p.height >= L.awningWall - 1e-9));
          const footprint = awningFootprint(sf);
          const lamp = streetLamp(sf);
          const awning = (ctx: CanvasRenderingContext2D, pass: Pass) => {
            paintAwning({ ctx, sf, project, ppm: metre, art: storefrontArt, materials, pass });
            // the streetlight's pool lands on the canvas before the pavement under it:
            // the same pool, laid on the awning's top at its height, clipped to it
            if (pass !== "light" || !night) return;
            const L = STOREFRONT_LEVELS;
            ctx.save();
            ctx.beginPath();
            [
              at(offset, 0, L.awningWall),
              at(offset + span, 0, L.awningWall),
              at(offset + span, projection, L.awningOuter),
              at(offset, projection, L.awningOuter),
            ].forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
            ctx.closePath();
            ctx.clip();
            if (lamp)
              paintGroundLight(
                ctx,
                project,
                {
                  kind: "pool",
                  centre: lamp.head,
                  radius: night.lamp.radius,
                  color: night.lamp.color,
                  intensity: night.lamp.intensity,
                },
                ((L.awningWall + L.awningOuter) / 2) * metre,
              );
            for (const light of storefrontLights(sf, night))
              if (light.kind === "pool" && light.sourceZ !== undefined)
                paintGroundLight(ctx, project, light, ((L.awningWall + L.awningOuter) / 2) * metre);
            ctx.restore();
          };
          add(
            `awning-${s.id}-${sf.edge}`,
            (ctx) => awning(ctx, "albedo"),
            Math.max(
              ...[
                { x: footprint.x, y: footprint.y },
                { x: footprint.x + footprint.width, y: footprint.y + footprint.height },
              ].map((p) => project(p).y),
            ),
            awningBounds,
            // small, and carrying the valance sign: drawn at four pixels per scene pixel
            4,
            awning,
          )
            ?.setData("activityLayer", "awning")
            .setData("foregroundStructure", materialised ? s : undefined)
            .setData(
              "sectionRect",
              sf.edge === "north"
                ? { x: s.rect.x + offset, y: s.rect.y, width: span, height: 0.24 }
                : {
                    x: s.rect.x + s.rect.width - 0.24,
                    y: s.rect.y + offset,
                    width: 0.24,
                    height: span,
                  },
            )
            .setData("revealOk", kept)
            .setData("sortRect", footprint)
            .setData("elevation", { bottom: L.awningOuter - 0.4, top: L.awningWall });
          // The blade sign hangs on the fascia: it shows only while the full building
          // does, and never stays brighter or more solid than the wall it hangs from.
          const blade = sf === front?.sf ? bladeSign(sf) : undefined;
          if (blade && building && front) {
            const t = BLADE.thickness;
            const ends = [blade.out0, blade.out1].flatMap((out) =>
              [blade.z0 - 0.3, blade.z1 + 0.1].flatMap((z) => [
                at(blade.s - t, out, z),
                at(blade.s + t, out, z),
                at(blade.s, 0, z),
              ]),
            );
            const pad = 0.6 * metre;
            const x0 = Math.min(...ends.map((p) => p.x)) - pad;
            const y0 = Math.min(...ends.map((p) => p.y)) - pad;
            const sign = (ctx: CanvasRenderingContext2D, pass: Pass) =>
              paintBladeSign(ctx, project, metre, sf, front.art, pass);
            const f = blade.footprint;
            add(
              `blade-${s.id}`,
              (ctx) => sign(ctx, "albedo"),
              project({ x: f.x + f.width / 2, y: f.y + f.height / 2 }).y,
              {
                x: Math.floor(x0),
                y: Math.floor(y0),
                width: Math.ceil(Math.max(...ends.map((p) => p.x)) + pad - x0),
                height: Math.ceil(Math.max(...ends.map((p) => p.y)) + pad - y0),
              },
              4,
              sign,
              // the blade stands edge-on across the face: its foot runs out from the wall
              reflects
                ? [
                    bladeMirror(
                      at(blade.s, blade.out0, 0),
                      at(blade.s, blade.out1, 0),
                      x0,
                      y0,
                      ends,
                      pad,
                    ),
                  ]
                : undefined,
            )
              ?.setData("activityLayer", "fixture")
              .setData("revealHide", occluders.has(s.id))
              .setData("foregroundStructure", materialised ? s : undefined)
              .setData(
                "sectionRect",
                cutawayWalls(s, arena.environment!.entrances).find(({ rect: r }) =>
                  sf.edge === "north"
                    ? r.y === s.rect.y &&
                      s.rect.x + blade.s >= r.x &&
                      s.rect.x + blade.s < r.x + r.width
                    : r.x + r.width === s.rect.x + s.rect.width &&
                      s.rect.y + blade.s >= r.y &&
                      s.rect.y + blade.s < r.y + r.height,
                )?.rect ?? s.rect,
              )
              .setData("sortRect", f)
              .setData("fadeWith", building);
          }
        }
    }
  }
  for (const d of arena.environment!.dressing) {
    yield;
    if (d.kind === "litter" || d.kind === "drain") continue;
    const p = project(d.position);
    const shopLamp =
      d.id === "shop_lamp_detail_0" ? storefronts.find((f) => f.lamp !== undefined) : undefined;
    // At night a lamp's lens and glow are its light sprite; by day they are baked in.
    const out = d.kind === "lamp" && unlit(env.outdoors);
    const lampGlow = (ctx: CanvasRenderingContext2D) => {
      painter(ctx, project).glow({ x: p.x + 12, y: p.y - 43 }, 13, "rgba(255,199,115,.35)");
      ctx.fillStyle = "#e1c294";
      ctx.fillRect(p.x + 8, p.y - 44, 7, 2);
    };
    add(
      `dressing-${d.id}`,
      (ctx) => {
        const { line, poly } = painter(ctx, project);
        if (shopLamp) {
          paintStreetLamp(ctx, project, metre, shopLamp, "albedo");
          return;
        }
        if (materialised && (d.kind === "lamp" || d.kind === "sign")) {
          paintCityFixture(ctx, env, d, project, metre, "albedo", architecture);
          return;
        }
        if (d.kind === "bags") {
          paintBags(ctx, p, metre, Math.round(d.position.x * 7 + d.position.y * 13));
          return;
        }
        ctx.fillStyle = "rgba(0,0,0,.24)";
        ctx.beginPath();
        ctx.ellipse(p.x + 3, p.y, 8, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        if (d.kind === "lamp") {
          line(p, { x: p.x, y: p.y - 48 }, "#18232b", 3);
          line({ x: p.x + 1, y: p.y }, { x: p.x + 1, y: p.y - 48 }, "#7e8274", 0.8);
          line({ x: p.x, y: p.y - 48 }, { x: p.x + 12, y: p.y - 43 }, "#7e8274", 2);
          if (night) {
            ctx.fillStyle = "#7f8574";
            ctx.fillRect(p.x + 8, p.y - 44, 7, 2);
          } else lampGlow(ctx);
        } else if (d.kind === "sign") {
          line(p, { x: p.x, y: p.y - 19 }, "#6f7976", 1.5);
          ctx.fillStyle = "#263d44";
          ctx.fillRect(p.x - 5, p.y - 28, 12, 14);
          ctx.fillStyle = "#c49671";
          ctx.fillRect(p.x - 3, p.y - 25, 8, 2);
          ctx.fillStyle = "#69b8b1";
          ctx.fillRect(p.x - 3, p.y - 20, 7, 1);
        } else if (d.kind === "stools") {
          for (const x of [-5, 5]) {
            line({ x: p.x + x, y: p.y }, { x: p.x + x, y: p.y - 5 }, "#707b78", 1);
            ctx.fillStyle = "#947a5c";
            ctx.beginPath();
            ctx.ellipse(p.x + x, p.y - 6, 3, 1.6, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (d.kind === "bollards") {
          for (let i = 0; i < 3; i++) {
            line(
              { x: p.x + i * 5, y: p.y + i * 2 },
              { x: p.x + i * 5, y: p.y + i * 2 - 7 },
              "#a99a65",
              2,
            );
          }
        } else {
          poly(
            [
              { x: p.x - 5, y: p.y - 2 },
              { x: p.x, y: p.y - 5 },
              { x: p.x + 7, y: p.y - 1 },
              { x: p.x + 2, y: p.y + 2 },
            ],
            "#7e725b",
          );
          ctx.fillStyle = "#4a554e";
          ctx.fillRect(p.x - 4, p.y - 7, 6, 6);
          ctx.fillStyle = "#9c8a6b";
          ctx.fillRect(p.x - 3, p.y - 7, 5, 1);
        }
      },
      p.y,
      // the finished streetlight is tall and fine: its own bounds, at three times
      shopLamp
        ? {
            x: p.x - 70,
            y: p.y - (INTERSECTION_NIGHT.lamp.poleHeight + 1.5) * metre,
            width: 140,
            height: (INTERSECTION_NIGHT.lamp.poleHeight + 1.5) * metre + 20,
          }
        : materialised && (d.kind === "lamp" || d.kind === "sign")
          ? { x: p.x - 100, y: p.y - 130, width: 200, height: 180 }
          : d.kind === "bags"
            ? { x: p.x - metre * 1.2, y: p.y - metre, width: metre * 2.4, height: metre * 1.7 }
            : { x: Math.floor(p.x) - 18, y: Math.floor(p.y) - 64, width: 54, height: 80 },
      shopLamp || materialised ? 3 : 1,
      out
        ? undefined
        : shopLamp
          ? (ctx, pass) => paintStreetLamp(ctx, project, metre, shopLamp, pass)
          : materialised && (d.kind === "lamp" || d.kind === "sign")
            ? (ctx, pass) => paintCityFixture(ctx, env, d, project, metre, pass, architecture)
            : d.kind === "lamp"
              ? (ctx, pass) => {
                  if (pass === "glow") lampGlow(ctx);
                }
              : undefined,
      // the streetlight's head reflects about the ground under it
      reflects && !out
        ? shopLamp
          ? lampMirror(project, shopLamp, metre).map((m) => ({ ...m, gain: 1.2 }))
          : materialised && (d.kind === "sign" || d.kind === "lamp")
            ? (() => {
                const dir = streetDirection(env, d.position);
                const a = project({ x: d.position.x - dir.x * 0.5, y: d.position.y - dir.y * 0.5 });
                const b = project({ x: d.position.x + dir.x * 0.5, y: d.position.y + dir.y * 0.5 });
                return [
                  {
                    a,
                    b,
                    extent: fixtureExtent(
                      d.kind === "lamp"
                        ? dir.y > 0 || dir.x < 0
                          ? "signal90"
                          : "signal0"
                        : dir.y > 0 || dir.x < 0
                          ? "transit90"
                          : "transit0",
                      p,
                      metre,
                      dir.x + dir.y < 0,
                    ),
                  },
                ];
              })()
            : undefined
        : undefined,
    )?.setData("sortRect", { ...d.position, width: 0, height: 0 });
  }
  yield;
  const reflection = yield* buildReflection(scene, {
    reflects,
    mirrorSources,
    mirrorOwners,
    ground,
    gx,
    gy,
    resolution,
    project,
    metre,
    casters,
    arena,
    env,
    allCanopies,
    groundLightSetup,
    lights,
  });
  return {
    objects,
    lit,
    ...(night
      ? {
          night: {
            config: night,
            ...(spots ? { spots } : {}),
            // By day a lamp hardly shows, on the ground or on whoever is under it.
            lights: night.strength
              ? lights.map((l) => ({ ...l, intensity: l.intensity * night.strength! }))
              : lights,
            ...(shadows ? { shadows } : {}),
            ...(reflection ? { reflection } : {}),
            ...(grade ? { grade } : {}),
          },
        }
      : {}),
  };
}
