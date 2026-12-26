import { airFor, raining } from "./atmosphere";
import { makeReturns } from "./floorReturns";
import { showFlash } from "./flashBounce";
import { onFigure, obstacles } from "./castLight";
import { shadowHeight } from "../people/lightReach";
import { rainOver } from "./fallingRain";
import { uploadSurface } from "./staticTexture";
import { cartWindows, paintCartWindows } from "./cartOcclusion";
import { isVendorStock, vendorStockTexture } from "./vendorStock";
import {
  foregroundObstructs,
  foregroundRoute,
  retainForegroundSection,
} from "./foregroundSections";
import type { SceneStructure } from "@/engine";
import { CASTER_HEIGHT } from "./lampShadow";
import { SCENE_PERSON_HEIGHT } from "./sceneArtMetrics";
import { sceneryOrder } from "./sceneryOrder";
import { atlasPropRegistration } from "./atlasPropRegistration";
import { containerTexture, isInteriorProp, stationTexture } from "./interiorPropArt";
import { isDead } from "./openFloor";
import { sceneryOccludes } from "./sceneryOcclusion";
import { CLUB_GLINTS, stagePower } from "./clubLighting";
import { createComposedEnvironment, type ComposedEnvironment } from "./composedEnvironment";
import { REFLECTION_MODE_DEFAULT, reflectionView, type ReflectionMode } from "./groundReflection";
import { applyStreetPropArt } from "./streetPropArt";
import { OVERLAY, type OverlayMode } from "../overlayModel";
import {
  figureShadow,
  figureTints,
  lightAt,
  lengthTints,
  propTints,
  tintFor,
} from "./nightLighting";
import { prepareMaterials } from "./surfaceMaterials";
import { STREET_PROPS } from "./scenicPresentation";
import type { SceneSources } from "./sceneSources";
import { buildScene } from "./sceneBuild";
import { createStreetGround } from "./streetGround";
import { bystanderMood } from "@/engine/bystanders";
import type { WeaponKind } from "../people/appearance";
import {
  figureKey,
  frameName,
  paintFigure,
  paintPeople,
  uploadFigure,
} from "../people/peopleAtlas";
import type { Figure } from "../people/peopleAtlas";
import { forgetFaces, showFaces } from "../people/faces";
import { muzzleAt, personPose, viewOf } from "../people/peoplePose";
import { PERSON_CELL, type PoseName } from "../people/peopleSheet";
import { dispatchLighting, emergencyTint } from "./dispatchLighting";
import Phaser from "phaser";
import {
  coverDestroyed,
  coverStatuses,
  playerCombatant,
  tileKey,
  TILE_METRES,
  type Point,
  type Tile,
  type Rect,
} from "@/engine";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { battlefieldProjection } from "../battlefieldProjection";
import { acting } from "../combatBeat";
import {
  frameDuration,
  leadIn,
  moveProgress,
  pathLength,
  pathOf,
  type PlaybackFrame,
} from "../combatPlayback";
import { courtyardCamera, composedUnitMetrics, scenicPixelRatio } from "./courtyardPresentation";
import { facingFor, movementSample, poseFor, SHOT_TIMING, type Facing } from "./characterAnimation";

import type { Stage, StageFrame, StagePatch } from "./boardStage";
import { createPropTextures, propInkBounds } from "./propTextures";
import { CONTACT, contactCanvas, contactPad } from "./contactShade";
import { containerPaints, isContainer } from "./openPropArt";
import { paintedTexture } from "./sedanPaint";
/** Contact shade lies on the ground: over its light and grade, under the cutaway
 * floors, the grid and everything standing. */
const CONTACT_DEPTH = -960;
const STAGE_SHEET = "stage-people";
import {
  GRID_DEPTH,
  propKind,
  propCondition,
  propTexture,
  propPlacement,
} from "./propPresentation";

/** Phaser 4 selects a texture in a batch by exact equality. In WebGL 1
 * even a constant varying can arrive a fraction off when the picture
 * tilts. Snap just that integer index before Phaser samples it. Otherwise
 * pieces of cover can vanish on a slide or a gun kick. Keep the UVs,
 * tint, batching and single-texture path untouched. */
function keepSpritesWhole(game: Phaser.Game) {
  const renderer = game.renderer;
  if (!("renderNodes" in renderer) || renderer.renderNodes.maxParallelTextureUnits < 2) return;
  const batch = renderer.renderNodes.getNode(
    "BatchHandlerQuad",
  ) as Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad | null;
  const shader = batch?.programManager;
  if (!shader || shader.getAddition("CourtyardTextureIndex")) return;
  // A fragment addition survives changes in the number of textures per batch.
  shader.addAddition(
    {
      name: "CourtyardTextureIndex",
      additions: {
        fragmentHeader: `
float courtyardTextureIndex() {
  return floor(outTexDatum + 0.5);
}
#define outTexDatum courtyardTextureIndex()
`,
      },
    },
    0,
  );
}

/**
 * The movement overlay, painted INTO the scene rather than over it.
 *
 * The accessible SVG sits on top of this canvas, so anything it draws is drawn
 * over the art — a lit square would cross a crate and a body standing on the
 * ground behind it. Handing the squares to Phaser instead puts them on the
 * floor at a depth below everything standing on it, and the scene's own
 * painter's sort keeps them there while a unit walks.
 */
export type GridOverlay = {
  /** `firing` can see the target being aimed at; `faded` is reachable context. */
  squares: { tile: Tile; sheltered: boolean; firing?: boolean; faded?: boolean }[];
  /** The square under the cursor, drawn brighter. */
  chosen: Tile | null;
  /** The walked route, in metres. */
  route: Point[] | null;
  /** How loud to be (`overlayModel.ts`): at rest only the edge of reach is drawn. */
  mode?: OverlayMode;
  /** The edge of reachable ground, in metres (`squaresOutline`). */
  edge?: [Point, Point][];
};

export type CourtyardModel = {
  live: LiveEncounter;
  paused?: boolean;
  /** Inspection only; callers remount when switching the composition layer. */
  structureOnly?: boolean;
  /** Presentation only; solid geometry and targeting remain authoritative. */
  revealActivity?: boolean;
  /** The local lights (the shop, the streetlight, lamps and signs). `false` leaves
   * the night's ambient as it is and turns only the lights off. Defaults to on. */
  lights?: boolean;
  /** The night's ambient. `false` is a neutral inspection mode: the materials under
   * plain light, as painted, with no local lights. Defaults to on where a scene has
   * a night (the intersection); other scenes have none either way. */
  night?: boolean;
  /** The shop corner's reflections and glints (`groundReflection.ts`): which are shown,
   * or `hidden`, or `skip` (not built; read once, when the board is made). */
  reflections?: ReflectionMode;
  playback?: PlaybackFrame | null | undefined;
  onMovement?: ((foot: Point) => void) | undefined;
  aimTargetId?: string | null;
  /** What the player has raised, or null for their fists. */
  playerWeapon?: WeaponKind | null;
  camera: { x: number; y: number; zoom: number };
  grid?: GridOverlay | null;
  /** Whoever is running the board instead of the saved fight (`boardStage.ts`). */
  stage?: Stage | undefined;
};
export type CourtyardRenderer = { sync: (model: CourtyardModel) => void; destroy: () => void };

type Unit = {
  /** Who they are drawn as, once somebody has drawn them. */
  figure: Figure | null;
  /** Their sheet, or whose they are borrowing. */
  sheet: string;
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  contacts: Phaser.GameObjects.Image[];
  cast: Phaser.GameObjects.Image | null;
  facing: Facing;
};

export function createCourtyard(
  host: HTMLElement,
  initial: CourtyardModel,
  sources: SceneSources,
  onReady: () => void,
  onFailure: () => void,
): CourtyardRenderer {
  let model = initial;
  let ready = false;
  let disposed = false;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const {
    arena,
    composed,
    street,
    carPaints,
    contactShading,
    kinds,
    streetProps,
    neededProps,
    sheets,
    people,
    tiles,
    storefrontArt,
    architectureArt,
    look,
    signatureArt,
  } = sources;
  /** How much of a drawn person's size they are shown at. */
  let unitScale = (street ? 51 : 78) / PERSON_CELL.tall;
  let unitTop = street ? 58 : 88;
  const { project, unproject, pixelsPerMetre } = battlefieldProjection(
    arena.extent.width,
    arena.extent.height,
  );
  let started = 0;
  let previousLive: LiveEncounter | null = null;
  let previousFrame: PlaybackFrame | null | undefined;
  const units = new Map<string, Unit>();
  /** Whatever belongs to somebody but is not on them, when a stage runs the board. */
  const things = new Map<string, Phaser.GameObjects.Image>();
  const scenery: Phaser.GameObjects.Image[] = [];
  /** Each prop's contact shade: on the ground, never sorted, faded or tinted with it. */
  const contacts: Phaser.GameObjects.Image[] = [];
  const reflections: Phaser.GameObjects.Image[] = [];
  let reflected: ReturnType<typeof makeReturns> = null;
  let air: ReturnType<typeof airFor> | undefined;
  const structures: Phaser.GameObjects.Image[] = [];
  /** Everything the night tints, and the scene's night if it has one. */
  let lit: Phaser.GameObjects.Image[] = [];
  let night: ComposedEnvironment["night"];
  let emergency: ReturnType<typeof dispatchLighting> | undefined;
  let blackout = false;
  let tinted: boolean | null = null;
  let orderKey = "";
  /** Where everything was put when it was last sorted. */
  let sorted: { rect: Rect; depth: number }[] = [];
  let foregroundKey = "";
  let automatic = new Set<string>();
  let coverRevision = 0;
  let solids: ReturnType<typeof obstacles> = [];
  let rig = true;
  const sortScenery = () => {
    if (!composed) return;
    const key = `${foregroundKey}/${coverRevision}/${!!model.revealActivity}/${model.structureOnly}/${[...units.values()].map(({ container: u }) => `${u.x},${u.y},${u.visible}`).join(";")}`;
    if (key === orderKey) return;
    orderKey = key;
    const objects = [
      ...structures,
      ...scenery,
      ...[...units.values()].map((u) =>
        u.container.setData("elevation", {
          bottom: u.container.getData("up") ?? 0,
          top: SCENE_PERSON_HEIGHT,
        }),
      ),
    ].filter((o) => o.visible && o.depth > -500 && !o.getData("destroyed"));
    const items = objects.map((o) => {
      const p = unproject({ x: o.x, y: o.getData("groundY") ?? o.y });
      const rect: Rect = o.getData("sortRect") ?? { x: p.x, y: p.y, width: 0, height: 0 };
      return {
        rect,
        elevation: o.getData("elevation"),
        groundY: project({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }).y,
      };
    });
    const { ordered } = sceneryOrder(items);
    sorted = ordered.map((index, depth) => ({ rect: items[index]!.rect, depth }));
    ordered.forEach((index, depth) => {
      const object = objects[index]!;
      object.setDepth(depth);
      const ink = object.getData("inkBounds");
      if (ink) ink.depth = depth;
    });
    for (const [id, thing] of things) {
      const whose = units.get(staged?.people[id]?.of ?? "");
      if (whose) thing.setDepth(whose.container.depth - 0.5);
    }
  };
  // Phaser's polygon helpers want its own vectors, not plain points.
  const screen = (p: Point) => {
    const q = project(p);
    return new Phaser.Math.Vector2(q.x, q.y);
  };
  const squareCorners = (tile: Tile) => {
    const x = tile.col * TILE_METRES,
      y = tile.row * TILE_METRES;
    return [
      { x, y },
      { x: x + TILE_METRES, y },
      { x: x + TILE_METRES, y: y + TILE_METRES },
      { x, y: y + TILE_METRES },
    ].map(screen);
  };
  const boxPaints = containerPaints(arena.environment?.props ?? []);
  let renderedCover: LiveEncounter["cover"] | null = null;
  /** What whoever is running the board last asked for. */
  let staged: StageFrame | null = null;
  const coverNow = () => staged?.cover ?? model.live.cover;

  class CourtyardScene extends Phaser.Scene {
    grid!: Phaser.GameObjects.Graphics;
    weather!: Phaser.GameObjects.Graphics;
    flash!: Phaser.GameObjects.Graphics;
    create() {
      if (disposed) return;
      this.scene.setVisible(false);
      keepSpritesWhole(this.game);
      void buildScene(this.prepare(), () => disposed).catch(() => {
        if (!disposed) onFailure();
      });
    }
    private *prepare() {
      const start = performance.now();
      const furnish = ["warehouse", "garage", "office", "nightclub", "residential"].includes(
        arena.environment?.recipe ?? "",
      );
      yield* applyStreetPropArt(this, streetProps, sheets);
      yield* createPropTextures(
        this,
        sheets,
        kinds,
        !contactShading,
        furnish ? prepareMaterials(tiles, 74) : undefined,
        arena.environment?.recipe === "office",
        arena.environment?.recipe === "nightclub",
        neededProps,
        look,
      );
      const context = model.live.sceneContext;
      if (!street) this.textures.addImage("source-ground", sheets.get("ground")!);
      sheets.clear();
      for (const [id, figure] of people) {
        uploadFigure(this, model.stage ? id : sheetOf(id, figure.weapon), figure);
        yield;
      }
      forgetFaces();
      showFaces(people);
      performance.measure("courtyard-atlases", { start });
      yield;
      if (composed) {
        const visibleArena = model.structureOnly
          ? { ...arena, environment: { ...arena.environment!, dressing: [] } }
          : arena;
        const environment = performance.mark("courtyard-environment-start");
        const built = yield* createComposedEnvironment(
          this,
          visibleArena,
          project,
          Object.keys(tiles).length ? tiles : undefined,
          Object.keys(storefrontArt).length ? storefrontArt : undefined,
          Object.keys(architectureArt).length ? architectureArt : undefined,
          {
            reflections: (model.reflections ?? REFLECTION_MODE_DEFAULT) !== "skip",
            look,
            signatureArt,
          },
        );
        performance.measure("courtyard-environment", { start: environment.startTime });
        structures.push(...built.objects);
        lit = built.lit;
        night = built.night;
        if (night && model.stage && model.reflections !== "skip")
          reflected = makeReturns(this, arena, look, project, unproject, CONTACT_DEPTH - 1);
        if (night && model.stage && !model.structureOnly)
          air = airFor(this, arena, look, night.lights, project, pixelsPerMetre);
        if (night && context?.evidence) emergency = dispatchLighting(night.config, night.lights);
        if (
          night?.reflection &&
          lightsOn() &&
          reflectionView(model.reflections ?? REFLECTION_MODE_DEFAULT)
        ) {
          yield* night.reflection.layer.renderSteps(destroyedCover());
        }
      } else if (street) createStreetGround(this, project);
      else this.add.image(550, 350, "source-ground").setDisplaySize(1200, 800).setDepth(-1000);
      // Only the legacy illustration needs its baked accent. The composed
      // rooms have actual fixtures, including a neutral inspection mode.
      if (!composed)
        this.add
          .ellipse(295, 330, 300, 170, 0x17cced, 0.025)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(-900);
      // Above the baked ground and its light pools, below everything standing
      // on the floor — which is every prop and every body, all of them sorted
      // by their own projected y.
      this.grid = this.add.graphics().setDepth(GRID_DEPTH);
      this.weather = this.add.graphics().setDepth(2000);
      this.flash = this.add.graphics().setDepth(1500);
      yield;
      ready = true;
      model.stage?.begin({
        scene: this,
        ...(night?.spots ? { glints: CLUB_GLINTS } : {}),
        depth: { floor: GRID_DEPTH, over: 1500 },
        light: (at) => {
          const power = night && (blackout && emergency ? emergency : night);
          if (!power || !dark()) return { low: [0.82, 0.82, 0.86], high: [1, 1, 1] };
          return onFigure(
            arena,
            solids,
            at,
            power.config.ambient,
            lightsOn() ? power.lights : [],
            power.config.gain,
            rig,
          );
        },
        shadowHeight: (from, at) => shadowHeight(solids, from, at),
        shadow: (at) => {
          const lamps = blackout && emergency ? emergency.lights : night?.lights;
          const cast = lamps && lightsOn() ? figureShadow(lamps, at, solids) : null;
          if (!cast) return null;
          const [x, y] = [cast.end.x - at.x, cast.end.y - at.y];
          return { x: x / SCENE_PERSON_HEIGHT, y: y / SCENE_PERSON_HEIGHT, alpha: cast.alpha };
        },
        depthAt: ({ x, y }) => {
          const nearer = sorted.find(
            ({ rect: r }) =>
              (r.x > x + 1e-6 && r.y < y) || (r.y + r.height < y - 1e-6 && r.x + r.width > x),
          );
          return (nearer?.depth ?? sorted.length) - 0.5;
        },
        pictureOf: (id) => scenery.find((prop) => prop.getData("coverId") === id) ?? null,
      });
      reconcile(this);
      resize();
      this.scene.setVisible(true);
      performance.mark("courtyard-ready");
      // Wait for the first completed frame so the playable diagram is never
      // replaced by a partially painted board.
      this.game.events.once(Phaser.Core.Events.POST_RENDER, () => {
        if (disposed) return;
        performance.mark("courtyard-rendered");
        onReady();
      });
    }
    override update(time: number) {
      if (!ready || disposed) return;
      if (model.stage) this.follow(model.stage);
      else this.play(time);
      this.settle();
      this.weather.clear();
      this.flash.clear();
      const pouring = model.stage
        ? raining(arena)
        : arena.environment?.outdoors?.weather === "rain";
      const airTime = staged?.airTime ?? time;
      const level = motion.matches ? 1 : (staged?.airLevel ?? 1);
      air?.(airTime, motion.matches, !!staged?.lean, lightsOn() && !blackout, rig, level);
      if (pouring && !motion.matches)
        rainOver(this.weather, this.cameras.main, airTime, !!model.stage, staged?.lean, level);
      if (!model.stage) this.effects(time);
    }
    /** Put everybody where whoever is running the board says. */
    private follow(stage: Stage) {
      const size = { width: host.clientWidth, height: host.clientHeight };
      staged = stage.frame(performance.now(), size, pixelRatio);
      paintCover(this, staged.cover);
      point(size, staged.camera);
      const { sheet, metre } = staged;
      if (sheet) sheetOnBoard(this, sheet);
      const mine = battlefieldProjection(arena.extent.width, arena.extent.height).pixelsPerMetre;
      // Far away, everybody is drawn larger than they are, as they are on every board.
      const scale = (mine / metre) * (unitTop / (SCENE_PERSON_HEIGHT * mine));
      for (const [id, unit] of units)
        if (!staged.people[id]) {
          unit.container.destroy();
          units.delete(id);
        }
      for (const [id, thing] of things)
        if (!staged.people[id]) {
          thing.destroy();
          things.delete(id);
        }
      for (const [id, person] of Object.entries(staged.people)) {
        const p = project(person.at);
        const patch = person.patch;
        const frame = patch && this.textures.exists(STAGE_SHEET) ? cutOut(this, id, patch) : null;
        if (person.of) {
          let thing = things.get(id);
          if (!thing) {
            // A dropped weapon needs its owner's depth even if nobody moved.
            orderKey = "";
            things.set(id, (thing = this.add.image(p.x, p.y, STAGE_SHEET)));
          }
          thing.setPosition(p.x, p.y).setVisible(!!frame);
          if (frame && patch) dress(thing, frame, patch, scale);
          continue;
        }
        let unit = units.get(id);
        if (!unit) units.set(id, (unit = createUnit(this, frame ? STAGE_SHEET : "__DEFAULT", p)));
        unit.container
          .setPosition(p.x, p.y)
          .setAlpha(person.alpha ?? 1)
          .setData("up", person.up ?? 0);
        if (!composed) unit.container.setDepth(p.y);
        unit.sprite.setVisible(!!frame).setBlendMode(person.echo ? "ADD" : "NORMAL");
        unit.shadow
          .setVisible(!person.echo && !person.shade && !!frame)
          .setSize((person.lying ? 1.25 : 0.72) * mine, (person.lying ? 0.5 : 0.36) * mine);
        // Independent of the projected mesh. The ankles use the same
        // enlargement as the sprite at tactical zoom.
        const bootScale = unitTop / (SCENE_PERSON_HEIGHT * mine);
        if (person.soles?.length && !unit.contacts.length) {
          if (!this.textures.exists("sole-shade")) {
            const c = this.textures.createCanvas("sole-shade", 48, 48)!;
            const g = c.context.createRadialGradient(24, 24, 2, 24, 24, 24);
            g.addColorStop(0, "#030510");
            g.addColorStop(1, "#03051000");
            c.context.fillStyle = g;
            c.context.fillRect(0, 0, 48, 48);
            c.refresh();
          }
          for (let j = 0; j < 2; j++) {
            const stamp = this.add.image(0, 0, "sole-shade");
            unit.container.addAt(stamp, unit.container.getIndex(unit.sprite));
            unit.contacts.push(stamp);
          }
        }
        unit.shadow.setAlpha(person.soles ? 0.24 : 1);
        unit.contacts.forEach((stamp, i) => {
          const sole = person.soles?.[i];
          stamp.setVisible(!!sole && !!frame && sole.alpha > 0);
          if (!sole) return;
          const ground = project(sole);
          const diameter = sole.radius * mine * bootScale * 3;
          stamp
            .setPosition((ground.x - p.x) * bootScale, (ground.y - p.y) * bootScale)
            .setDisplaySize(diameter, diameter * 0.56)
            .setAlpha(sole.alpha);
        });
        if (!frame || !patch) {
          unit.cast?.setVisible(false);
          continue;
        }
        dress(unit.sprite, frame, patch, scale);
        const { shade } = person;
        unit.cast?.setVisible(!!shade);
        if (shade && unit.cast) {
          dress(unit.cast, cutOut(this, `${id} shadow`, shade.patch), shade.patch, scale);
          unit.cast.setAlpha(shade.alpha);
        }
      }
    }
    /** Play the saved fight's own beat. */
    private play(time: number) {
      const frame = model.playback;
      const elapsed = Math.max(0, Date.now() - (frame?.startedAt ?? started));
      const duration = frame ? frameDuration(frame) : 0;
      const beat = motion.matches ? undefined : acting(frame);
      const progress = frame?.kind === "move" ? moveProgress(frame, elapsed) : 0;
      paintCover(
        this,
        frame?.coverBefore &&
          frame.animate !== false &&
          !motion.matches &&
          elapsed < SHOT_TIMING.impact
          ? frame.coverBefore
          : model.live.cover,
      );
      const crewMoving =
        !!model.live.sceneContext?.evacuation &&
        Object.values(model.live.data).some((d) => !!d.evacuationSignal);
      for (const [id, unit] of units) {
        const actor = model.live.state.combatants[id],
          data = model.live.data[id];
        if (!actor || !data) continue;
        const reaction = frame?.actorId === id ? beat : undefined;
        const departure = reaction?.kind === "withdraw" || reaction?.kind === "escape";
        const moving = pathOf(frame, id);
        const fleeing = !!frame?.crowd?.[id];
        const departing = actor.defeated && data.exitReason === "withdrawn" && !fleeing;
        // Hold the registered foot until the walk-off. Never move the saved
        // departure to the edge of the arena or treat a retreat as a death.
        unit.container.setVisible(!departing || departure);
        unit.container.setAlpha(
          departure ? Math.max(0, Math.min(1, (duration - elapsed) / 380)) : 1,
        );
        let position = data.position;
        if (moving) {
          const sample = movementSample(
            moving,
            motion.matches || frame?.animate === false ? 1 : progress,
          );
          if (sample.position) position = sample.position;
          if (sample.from && sample.to && (!reaction || progress > 0))
            unit.facing = facingFor(project(sample.from), project(sample.to), unit.facing);
        }
        const p = project(position);
        unit.container.setPosition(p.x, p.y);
        if (moving && !fleeing) model.onMovement?.(p);
        if (!composed) unit.container.setDepth(p.y);
        let aim =
          actor.isPlayer && model.aimTargetId ? model.live.data[model.aimTargetId]?.position : null;
        if (frame?.actorId === id && (frame.kind === "attack" || frame.kind === "cover"))
          aim = frame.aim ?? (frame.targetId ? model.live.data[frame.targetId]?.position : null);
        if (reaction?.face && (!moving || progress === 0)) {
          unit.facing = facingFor(p, project(reaction.face), unit.facing);
        } else if (aim && !moving) unit.facing = facingFor(p, project(aim), unit.facing);
        const pose = poseFor({
          actor,
          exitReason: data.exitReason,
          frame,
          elapsed,
          movementDuration: duration,
          reducedMotion: motion.matches,
        });
        const crew = !!model.live.sceneContext?.evacuation;
        const staff = data.key.startsWith("worker_");
        const performing = reaction && (!moving || elapsed < leadIn(frame!));
        const shown = personPose({
          pose: performing && pose === "walk" ? "aim" : pose,
          actor,
          weapon: unit.figure?.weapon ?? null,
          aiming: !!aim,
          metres: moving ? pathLength(moving) * progress : 0,
          acting: performing ? reaction.kind : undefined,
          mood:
            actor.side !== "neutral" || model.live.sceneContext?.evidence
              ? undefined
              : crew || staff
                ? crewMoving
                  ? "run"
                  : "hide"
                : bystanderMood(data.key),
          given: !!data.contactOutcome,
        });
        const animated = !motion.matches && frame?.animate !== false;
        // A small recoil/settle supports the authored pose; feet never drive position.
        const recoil =
          pose === "fire" && animated
            ? Math.sin(
                Math.min(
                  1,
                  (elapsed - SHOT_TIMING.fire) / (SHOT_TIMING.recover - SHOT_TIMING.fire),
                ) * Math.PI,
              )
            : 0;
        const side = unit.facing.endsWith("e") ? 1 : -1;
        const fall =
          pose === "fall"
            ? Math.min(
                1,
                (elapsed - SHOT_TIMING.impact) / (SHOT_TIMING.settle - SHOT_TIMING.impact),
              )
            : 1;
        const breathe =
          pose === "aim" && !actor.defeated && animated
            ? Math.sin(time / 650 + id.length) * 0.35
            : 0;
        unit.sprite
          .setPosition(
            -side * recoil * 2,
            -recoil + breathe - (pose === "fall" ? (1 - fall) * 5 : 0),
          )
          .setAngle(pose === "hurt" && animated ? -side * 4 : 0);
        unit.sprite.setAlpha(actor.defeated && !departure && data.exitReason !== "dead" ? 0.6 : 1);
        const under = actor.defeated && data.exitReason !== "dead" ? 0x879aa5 : 0xffffff;
        drawUnit(this, unit, {
          shown,
          position,
          under,
          shadowed: (!actor.defeated || !!departure) && pose !== "fall",
        });
      }
    }
    /** Everything that follows from where people are: what is cut away, what is in front of
     * what, what fades, and the night. */
    private settle() {
      const activeUnits = [...units.values()].filter((u) => u.container.visible);
      const actionPoints = foregroundRoute(model.grid?.route ?? []);
      if (model.grid?.chosen)
        actionPoints.push({
          x: (model.grid.chosen.col + 0.5) * TILE_METRES,
          y: (model.grid.chosen.row + 0.5) * TILE_METRES,
        });
      const points = [
        ...activeUnits.map((u) => unproject({ x: u.container.x, y: u.container.y })),
        ...actionPoints,
      ];
      const key = `${model.structureOnly}/${model.revealActivity}/${points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(";")}`;
      if (key !== foregroundKey) {
        foregroundKey = key;
        automatic = new Set<string>();
        if (!model.structureOnly && !model.revealActivity)
          for (const prop of structures) {
            const s = prop.getData("foregroundStructure") as SceneStructure | undefined;
            if (s && prop.getData("activityLayer") === "full" && foregroundObstructs(s, points))
              automatic.add(s.id);
          }
        for (const prop of structures) {
          const layer = prop.getData("activityLayer");
          const reveal = !model.structureOnly && !!model.revealActivity;
          const s = prop.getData("foregroundStructure") as SceneStructure | undefined;
          const auto = !!s && automatic.has(s.id);
          const role = prop.getData("foregroundRole");
          if (layer === "automatic") {
            // A door stands only while the wall it is set in does: left to itself, a frame 15 cm
            // wide hid nobody, and stayed up alone to the roof.
            const setIn = prop.getData("setIn") as Rect[] | undefined;
            const tall =
              auto &&
              !!prop.getData("hasTallSection") &&
              retainForegroundSection(s!, prop.getData("sectionRect"), points) &&
              (!setIn?.length || setIn.some((r) => retainForegroundSection(s!, r, points)));
            prop.setVisible(auto && (role === "high" ? tall : !tall));
          } else
            prop.setVisible(
              layer === "cutaway"
                ? reveal || (auto && role === "floor")
                : layer === "full"
                  ? !reveal && !auto
                  : layer === "fixture"
                    ? auto
                      ? retainForegroundSection(s!, prop.getData("sectionRect"), points)
                      : !reveal || !prop.getData("revealHide")
                    : layer === "awning"
                      ? auto
                        ? retainForegroundSection(s!, prop.getData("sectionRect"), points)
                        : !reveal || !!prop.getData("revealOk")
                      : !prop.getData("ownerGone"),
            );
        }
      }
      sortScenery();
      for (const prop of [...scenery, ...structures]) {
        const lowCutaway =
          prop.getData("activityLayer") === "cutaway" &&
          (prop.getData("cutawayHeight") ?? 0) <= 0.95;
        const sectional =
          prop.getData("foregroundStructure") &&
          (prop.getData("foregroundRole") === "building" ||
            ["full", "automatic"].includes(prop.getData("activityLayer")));
        if (!prop.visible || prop.getData("destroyed") || prop.getData("solid")) continue;
        if (sectional || lowCutaway) {
          prop.setAlpha(1);
          continue;
        }
        const cart = prop.getData("cartOcclusion") as
          | {
              source: HTMLCanvasElement;
              texture: Phaser.Textures.CanvasTexture;
              stamp: string;
            }
          | undefined;
        if (cart) {
          const windows = cartWindows(
            prop.getData("inkBounds"),
            [...units.values()].map((u) => u.container),
            unitTop,
            prop.getData("occlusionMask"),
          );
          const stamp = windows
            .map((w) => `${Math.round(w.x * 128)},${Math.round(w.y * 128)}`)
            .join(";");
          if (stamp !== cart.stamp) {
            paintCartWindows(
              cart.texture.context,
              cart.source,
              cart.source.width,
              cart.source.height,
              windows,
            );
            cart.texture.refresh();
            cart.stamp = stamp;
          }
          prop.setAlpha(1);
          continue;
        }
        const obstructs = [...units.values()].some(({ container: unit }) =>
          sceneryOccludes(
            prop.getData("inkBounds") ?? prop,
            unit,
            unitTop,
            prop.getData("occlusionMask"),
          ),
        );
        prop.setAlpha(obstructs ? 0.4 : 1);
      }
      // A fixture fades with what it hangs from: a sign on a ghosted wall is ghosted too.
      for (const prop of structures) {
        const parent = prop.getData("fadeWith") as Phaser.GameObjects.Image | undefined;
        if (parent) prop.setAlpha(Math.min(prop.alpha, parent.alpha));
      }
      applyNight();
      if (staged) showFlash(reflections, staged.burst, solids, scenery, structures);
    }
    private effects(time: number) {
      const frame = model.playback;
      const elapsed = Math.max(0, Date.now() - (frame?.startedAt ?? started));
      if (!street && !motion.matches) {
        this.weather.lineStyle(0.65, 0xbad8eb, 0.12);
        const count = host.clientWidth < 600 ? 22 : 48;
        for (let i = 0; i < count; i++) {
          const x = ((i * 139.7 + time * 0.027) % 1200) - 50;
          const y = ((i * 97.3 + time * 0.31) % 800) - 50;
          this.weather.lineBetween(x, y, x - 4, y + 13);
        }
      }
      if (
        frame &&
        ["attack", "cover"].includes(frame.kind) &&
        frame.attackStyle !== "melee" &&
        frame.animate !== false &&
        !motion.matches &&
        elapsed >= SHOT_TIMING.fire &&
        elapsed < SHOT_TIMING.impact + 80 &&
        frame.actorId
      ) {
        const unit = units.get(frame.actorId);
        const aim =
          frame.aim ?? (frame.targetId ? model.live.data[frame.targetId]?.position : null);
        if (unit && aim) {
          const muzzle = muzzleAt(unit.figure?.weapon ?? null, unit.facing),
            size = unitScale * (unit.figure?.look.size ?? 1),
            p = project(aim);
          const x = unit.container.x + unit.sprite.x + muzzle.x * size,
            y = unit.container.y + unit.sprite.y + muzzle.y * size;
          this.flash
            .lineStyle(2, 0xffd599, 0.8)
            .lineBetween(
              x,
              y,
              p.x + (frame.hit === false ? 32 : 0),
              p.y - (frame.kind === "cover" ? 16 : 0.55 * unitTop),
            );
          this.flash.fillStyle(0xffd599, 0.24).fillCircle(x, y, 18);
          this.flash.fillStyle(0xfff4cb, 0.95).fillCircle(x, y, 4);
        }
      }
      if (
        frame?.hit === true &&
        frame.animate !== false &&
        !motion.matches &&
        elapsed >= SHOT_TIMING.impact &&
        elapsed < SHOT_TIMING.impact + 250
      ) {
        const aim =
          frame.aim ?? (frame.targetId ? model.live.data[frame.targetId]?.position : null);
        if (aim) {
          const point = project(aim),
            progress = (elapsed - SHOT_TIMING.impact) / 250;
          const color = frame.kind === "cover" ? 0xffc783 : 0xc69587;
          this.flash.fillStyle(color, (1 - progress) * 0.85);
          for (let i = 0; i < 7; i++) {
            const angle = i * 2.4;
            this.flash.fillCircle(
              point.x + Math.cos(angle) * progress * 22,
              point.y -
                (frame.kind === "cover" ? 16 : 0.55 * unitTop) +
                Math.sin(angle) * progress * 15 +
                progress * progress * 12,
              (1 - progress) * 2.3,
            );
          }
        }
      }
    }
  }
  /** Put one drawing of somebody on their spot, in the light that is there. */
  function drawUnit(
    current: Phaser.Scene,
    unit: Unit,
    how: { shown: PoseName; position: Point; under: number; shadowed: boolean },
  ) {
    const { shown, position, under } = how;
    const { back, flipX: flip } = viewOf(unit.facing);
    const p = project(position);
    // Small on the screen, they are drawn from the smaller sheet: one that is shrunk
    // too far at once goes ragged.
    const size = unitScale * (unit.figure?.look.size ?? 1);
    const small = size * current.cameras.main.zoom < 0.6;
    const texture = figureKey(unit.sheet, small);
    const scale = size * (small ? 2 : 1);
    const poseIndex = frameName(shown, back);
    if (unit.sprite.texture.key !== texture) {
      unit.sprite.setTexture(texture, poseIndex);
      unit.cast?.setTexture(texture, poseIndex);
    }
    unit.sprite.setScale(scale).setFrame(poseIndex).setFlipX(flip);
    const cast =
      night && lightsOn() && how.shadowed
        ? figureShadow(blackout && emergency ? emergency.lights : night.lights, position)
        : null;
    const end = cast && project(cast.end);
    const shade = figureTint(position, under, end ? (end.x - p.x) / unitTop : 0);
    if (shade) unit.sprite.setTint(...shade);
    else if (under !== 0xffffff) unit.sprite.setTint(under);
    else unit.sprite.clearTint();
    if (unit.cast) {
      unit.cast.setVisible(!!cast);
      if (cast && end) {
        const dx = end.x - p.x,
          dy = end.y - p.y;
        unit.cast
          .setFrame(poseIndex)
          .setFlipX(flip)
          .setScale(scale * 0.78, (Math.hypot(dx, dy) / PERSON_CELL.tall) * (small ? 2 : 1))
          .setRotation(Math.atan2(dx, -dy))
          .setAlpha(cast.alpha);
      }
    }
    const metre = size * PERSON_CELL.metre;
    const lying = shown === "dead" || shown === "fall";
    unit.shadow.setSize((lying ? 1.1 : 0.6) * metre, 0.24 * metre);
  }
  /** What everybody was just drawn on, as something the board can cut people out of. */
  function sheetOnBoard(current: Phaser.Scene, sheet: HTMLCanvasElement) {
    const { textures } = current;
    let texture = textures.exists(STAGE_SHEET) ? textures.get(STAGE_SHEET) : null;
    if (
      texture &&
      (texture.source[0]!.width !== sheet.width || texture.source[0]!.height !== sheet.height)
    ) {
      // It only ever grows, and hardly ever.
      for (const thing of things.values()) thing.destroy();
      things.clear();
      for (const unit of units.values()) unit.container.destroy();
      units.clear();
      textures.remove(STAGE_SHEET);
      texture = null;
    }
    if (texture) return void texture.source[0]!.update();
    texture = textures.create(STAGE_SHEET, sheet, sheet.width, sheet.height)!;
    texture.add("__BASE", 0, 0, 0, sheet.width, sheet.height);
  }
  function cutOut(current: Phaser.Scene, id: string, patch: StagePatch) {
    const texture = current.textures.get(STAGE_SHEET);
    const { x, y, width, height } = patch;
    const frame = texture.has(id) ? texture.get(id) : texture.add(id, 0, x, y, width, height)!;
    frame.setSize(width, height, x, y);
    return frame;
  }
  function dress(
    image: Phaser.GameObjects.Image,
    frame: Phaser.Textures.Frame,
    patch: StagePatch,
    scale: number,
  ) {
    image
      .setTexture(STAGE_SHEET, frame.name)
      .setOrigin(patch.footX / patch.width, patch.footY / patch.height)
      .setScale(scale / (patch.fine ?? 1));
  }
  /** Somebody new on the board, drawn from this sheet. */
  function createUnit(current: Phaser.Scene, sheet: string, p: Point): Unit {
    // A closer shot can grow the sheet and replace every sprite in place.
    // The old depths belonged to the old containers. Sort the new ones
    // before deciding which pieces of cover to fade.
    orderKey = "";
    const shadow = current.add.ellipse(0, 0, 30, 12, 0x01050a, 0.6);
    const sprite = current.add
      .image(0, 0, sheet, model.stage ? undefined : frameName("idle", false))
      .setOrigin(0.5, PERSON_CELL.foot / PERSON_CELL.height)
      .setScale(unitScale);
    // Reuse the atlas and the exact pose, anchored at the same foot.
    const cast =
      night || model.stage
        ? current.add
            .image(0, 0, sheet, sprite.frame.name)
            .setOrigin(sprite.originX, sprite.originY)
            .setTint(0x060915)
            .setTintMode(Phaser.TintModes.FILL)
            .setVisible(false)
        : null;
    const container = current.add
      .container(p.x, p.y, cast ? [cast, shadow, sprite] : [shadow, sprite])
      .setDepth(p.y);
    return { figure: null, sheet, container, sprite, shadow, cast, contacts: [], facing: "se" };
  }
  const dark = () => !!night && model.night !== false;
  function destroyedCover() {
    return new Set(
      (arena.cover ?? [])
        .filter((piece) => coverDestroyed(piece, coverNow()))
        .map((piece) => piece.id),
    );
  }
  const lightsOn = () => dark() && model.lights !== false;
  /** The tint for something standing at `p`: the ambient plus the lights reaching it. */
  function figureTint(p: Point, under: number, shadowX: number) {
    if (!night || !dark()) return null;
    const power = blackout && emergency ? emergency : night;
    // The same light the pavement shows, at the same gain; the tint caps it at the art.
    const light = lightsOn()
      ? lightAt(power.lights, arena.environment!.structures, p).map((v) => v * power.config.gain)
      : undefined;
    return figureTints(power.config.ambient, light, under, shadowX);
  }
  /**
   * The night, each frame, after visibility, sorting and fading are settled: every
   * light sprite takes its parent's visibility, alpha and depth, so a light shows
   * only while its surface does, fades with it, and sorts directly above it.
   */
  function applyNight() {
    if (!night) return;
    const on = dark();
    const power = blackout && emergency ? emergency : night;
    if (tinted !== on) {
      tinted = on;
      night.grade?.setVisible(on);
      const ambient = tintFor(power.config.ambient);
      for (const image of lit) {
        if (on) image.setTint(ambient);
        else image.clearTint();
        if (emergency && !image.texture.key.startsWith("threshold-")) {
          const light = image.getData("light") as Phaser.GameObjects.Image | undefined;
          light?.setTint(blackout ? emergencyTint : 0xffffff);
        }
      }
    }
    const lights = lightsOn();
    reflected?.image.setVisible(
      lights &&
        !blackout &&
        (model.reflections === undefined ||
          model.reflections === "on" ||
          model.reflections === "pictures"),
    );
    const strength = night.config.strength ?? 1;
    for (const image of lit) {
      const light = image.getData("light") as Phaser.GameObjects.Image | undefined;
      light
        ?.setVisible(lights && image.visible)
        .setAlpha(image.alpha * strength)
        .setDepth(image.depth + 0.5);
    }
    // the ground's lamp shadows follow the street's complete destruction state
    // (`groundShadows.ts`): never a prop's fading, only what still stands
    const destroyed = destroyedCover();
    night.spots?.(destroyed, lights, motion.matches ? 0 : performance.now(), staged?.lean);
    if (night.shadows) {
      night.shadows.sync(destroyed, lights && strength === 1, blackout ? emergencyTint : 0xffffff);
    }
    // so do the shop corner's reflections (`groundReflection.ts`), and they go with the lights
    if (night.reflection) {
      night.reflection.sync(
        destroyed,
        lights && reflectionView(model.reflections ?? REFLECTION_MODE_DEFAULT),
      );
    }
    for (const prop of scenery) {
      (prop.getData("light") as Phaser.GameObjects.Image | undefined)
        ?.setVisible(lights && prop.visible && (rig || !prop.getData("rig")))
        .setAlpha(prop.alpha * strength)
        .setDepth(prop.depth + 0.5);
      if (!on) prop.clearTint();
      else if (!lights) prop.setTint(tintFor(power.config.ambient));
      else
        prop.setTint(
          ...(prop.getData(blackout ? "emergencyTints" : "localTints") as ReturnType<
            typeof propTints
          >),
        );
    }
  }
  const scene = new CourtyardScene({ key: "courtyard" });
  function reconcile(current: CourtyardScene) {
    if (!ready || model.stage) return;
    if (previousLive === model.live && previousFrame === model.playback) return;
    if (
      previousFrame?.sequence !== model.playback?.sequence ||
      previousFrame?.animate !== model.playback?.animate
    )
      started = Date.now();
    if (previousLive && previousLive.id !== model.live.id) {
      for (const unit of units.values()) unit.container.destroy();
      units.clear();
    }
    previousLive = model.live;
    previousFrame = model.playback;
    if (emergency) {
      const player = playerCombatant(model.live.state);
      const next = !!player && model.live.data[player.id]?.dispatch?.blackout?.success === true;
      if (next !== blackout) tinted = null;
      blackout = next;
    }
    for (const [id, unit] of units)
      if (!model.live.state.combatants[id]) {
        unit.container.destroy();
        units.delete(id);
      }
    const newcomers: string[] = [];
    for (const id of model.live.state.order) {
      const actor = model.live.state.combatants[id];
      const data = model.live.data[id];
      if (!actor || !data) continue;
      if (units.has(id)) continue;
      const p = project(data.position);
      const figure = people.get(id) ?? null;
      const sheet = figure ? sheetOf(id, figure.weapon) : anySheet();
      if (!figure) newcomers.push(id);
      const unit = createUnit(current, sheet, p);
      // Somebody who has just arrived is drawn first and seen after.
      unit.sprite.setVisible(!!figure);
      const other = model.live.state.order.find((otherId) => {
        const otherActor = model.live.state.combatants[otherId];
        return otherActor && !otherActor.defeated && otherActor.side !== actor.side;
      });
      const toward = other ? model.live.data[other]?.position : null;
      const ahead = actor.isPlayer ? "ne" : "sw";
      units.set(id, {
        ...unit,
        figure,
        facing: toward ? facingFor(p, project(toward), ahead) : ahead,
      });
    }
    if (newcomers.length) void drawNewcomers(current, newcomers);
    void rearm(current);
  }
  const sheetOf = (id: string, weapon: WeaponKind | null) => `person:${id}:${weapon ?? "none"}`;
  /** Anybody who is drawn already, to stand in for somebody who could not be. */
  const anySheet = () => {
    const [id, figure] = [...people][0] ?? [];
    return id && figure ? sheetOf(id, figure.weapon) : "__MISSING";
  };
  const put = (unit: Unit, id: string, figure: Figure) => {
    unit.figure = figure;
    unit.sheet = sheetOf(id, figure.weapon);
  };
  /** Somebody who turned up after the board was drawn. */
  async function drawNewcomers(current: CourtyardScene, ids: string[]) {
    const looks = new Map([...people].map(([id, { look }]) => [id, look]));
    const drawn = await paintPeople(model.live, null, looks).catch(() => new Map<string, Figure>());
    if (disposed) return;
    for (const id of ids) {
      const [unit, figure] = [units.get(id), drawn.get(id)];
      if (figure) {
        people.set(id, figure);
        if (!current.textures.exists(sheetOf(id, figure.weapon)))
          uploadFigure(current, sheetOf(id, figure.weapon), figure);
        if (unit) put(unit, id, figure);
      }
      unit?.sprite.setVisible(true);
    }
    showFaces(drawn);
  }
  let arming = false;
  /** Put what the player has raised in their hands. */
  async function rearm(current: CourtyardScene) {
    const player = playerCombatant(model.live.state);
    const unit = player && units.get(player.id);
    const weapon = model.playerWeapon ?? null;
    if (arming || !player || !unit?.figure || unit.figure.weapon === weapon) return;
    const key = sheetOf(player.id, weapon);
    arming = true;
    const { look } = unit.figure;
    const figure = current.textures.exists(key)
      ? { ...unit.figure, weapon }
      : await paintFigure(look, weapon, true).catch(() => null);
    arming = false;
    // Without a picture of it they keep holding what they had.
    if (disposed || !figure) return;
    if (!current.textures.exists(key)) uploadFigure(current, key, figure);
    put(unit, player.id, figure);
    void rearm(current);
  }
  /**
   * The movement overlay on the floor.
   *
   * Repainted on every sync rather than inside reconcile, because hovering a
   * square changes none of the encounter state reconcile watches.
   */
  function paintGrid(current: CourtyardScene) {
    const g = current.grid;
    if (!g) return;
    g.clear();
    const overlay = model.grid;
    if (!overlay) return;
    const fill = (corners: Phaser.Math.Vector2[], colour: number, alpha: number) =>
      g.fillStyle(colour, alpha).fillPoints(corners, true);
    const outline = (corners: Phaser.Math.Vector2[], colour: number, alpha: number, w = 1) =>
      g.lineStyle(w, colour, alpha).strokePoints(corners, true);
    const CYAN = 0x65eee0,
      AMBER = 0xf9bd72,
      GOLD = 0xffd166,
      INK = 0x061118;
    // Lines keep one width on screen at every zoom: a world-unit width scales.
    const px = pixelRatio / Math.max(0.01, current.cameras.main.zoom);
    const mode = overlay.mode ?? "plan";
    const level = OVERLAY[mode];
    const chosen = overlay.chosen ? tileKey(overlay.chosen) : null;
    for (const { tile, sheltered, firing, faded } of overlay.squares) {
      const corners = squareCorners(tile);
      const colour = firing ? GOLD : mode === "plan" && sheltered ? AMBER : CYAN;
      const here = chosen === tileKey(tile);
      // Ground that cannot see the target stays visible as reach, but stops
      // competing with the ground that can.
      const strength = faded ? 0.35 : 1;
      const fillAlpha = here ? 0.26 : firing ? 0.16 : level.fill;
      if (fillAlpha > 0) fill(corners, colour, fillAlpha * strength);
      const lineAlpha = here ? 0.9 : firing ? 0.5 : level.square;
      if (lineAlpha > 0)
        outline(corners, here ? 0xa9fff5 : colour, lineAlpha * strength, (here ? 1.6 : 0.8) * px);
    }
    // The edge of reach: the Move Action's real boundary, dark under light so it
    // reads on asphalt and on pavement alike.
    for (const [a, b] of overlay.edge ?? []) {
      const p = screen(a),
        q = screen(b);
      g.lineStyle(3 * px, INK, 0.35 * level.edge).lineBetween(p.x, p.y, q.x, q.y);
      g.lineStyle(1.3 * px, CYAN, level.edge).lineBetween(p.x, p.y, q.x, q.y);
    }
    if (overlay.route?.length) {
      const path = overlay.route.map(screen);
      g.lineStyle(4.5 * px, INK, 0.45);
      g.strokePoints(path, false);
      g.lineStyle(2.4 * px, CYAN, 0.95);
      g.strokePoints(path, false);
    }
  }

  type PropRegistration = { originX: number; originY: number; groundWidth: number };
  function paintCover(current: CourtyardScene, damage: LiveEncounter["cover"]) {
    if (model.structureOnly) return;
    // Fresh encounter reads can replace the damage record after a move
    // without changing a single piece of scenery or contact shadow.
    if (
      renderedCover === damage ||
      (renderedCover && (arena.cover ?? []).every(({ id }) => renderedCover![id] === damage[id]))
    )
      return;
    renderedCover = damage;
    coverRevision++;
    for (const object of [...scenery, ...contacts]) {
      (object.getData("light") as Phaser.GameObjects.Image | undefined)?.destroy();
      object.destroy();
    }
    scenery.length = 0;
    contacts.length = 0;
    // What hangs over a counter goes with it.
    reflected?.start();
    const gone = destroyedCover();
    if (model.stage) {
      solids = obstacles(arena, gone);
      if (night?.spots)
        rig = stagePower(
          (arena.environment?.props ?? []).filter((p) => p.art === "server").map((p) => p.coverId),
          gone,
        );
    }
    for (const object of structures) {
      const owners = object.getData("ownerCover") as string[] | undefined;
      if (!owners) continue;
      const lost = owners.every((id) => gone.has(id));
      object.setData("ownerGone", lost).setVisible(!lost);
    }
    let counters = 0,
      desks = 0;
    for (const status of coverStatuses(arena, damage)) {
      const condition = propCondition(status);
      const binding = arena.environment?.props.find((p) => p.coverId === status.piece.id);
      const kind =
        binding?.art ??
        (street ? STREET_PROPS[status.piece.id]! : propKind(arena.key, status.piece.id));
      const placement = propPlacement(status, project);
      const procedural = isInteriorProp(kind);
      const own =
        propTexture(kind, condition) + (procedural && binding?.rotation === 90 ? "-90" : "");
      // a sedan's paint is its car's (`sedanPaint.ts`): both sections, any damage
      const paint = binding?.clusterId ? carPaints.get(binding.clusterId) : undefined;
      const painted = paint ? paintedTexture(own, paint) : own;
      let texture = current.textures.exists(painted) ? painted : own;
      if (isContainer(kind) && binding?.clusterId)
        texture = containerTexture(
          current,
          own,
          kind,
          condition,
          binding.rotation === 90 ? 90 : 0,
          boxPaints.get(binding.clusterId)!,
          !contactShading,
          tiles.dock?.freight,
        );
      // Count all stations before testing damage so losing one never
      // transfers its register or cup to a neighbour.
      const station =
        (kind === "bar" && look?.stage && counters++ % 2 === 1) ||
        (kind === "desk" && desks++ % 2 === 1);
      if (station && look && condition === "intact")
        texture = stationTexture(current, own, binding?.rotation === 90, kind, look);
      if (isVendorStock(arena.environment, binding))
        texture = vendorStockTexture(current, texture, condition, storefrontArt.awning);
      const image = current.textures.get(texture).getSourceImage() as HTMLCanvasElement;
      const registration = procedural
        ? ((current.textures.get(texture).customData as { registration?: PropRegistration })
            .registration ?? { originX: 0.5, originY: 1, groundWidth: 1 })
        : atlasPropRegistration(kind, condition);
      const width = placement.width / registration.groundWidth;
      const height = (width * image.height) / image.width;
      const prop = current.add
        .image(placement.x, placement.y, texture)
        .setOrigin(
          !procedural && binding?.rotation === 90 ? 1 - registration.originX : registration.originX,
          registration.originY,
        )
        .setFlipX(!procedural && binding?.rotation === 90)
        .setDisplaySize(width, height)
        .setDepth(placement.depth);
      prop
        .setData("rig", kind === "speaker" || kind === "dj" || kind === "server")
        .setData("destroyed", status.destroyed)
        .setData("sortRect", status.piece.rect)
        .setData("coverId", status.piece.id);
      const body = CASTER_HEIGHT[kind];
      if (body)
        prop.setData("elevation", { bottom: 0, top: status.destroyed ? body.wreck : body.height });
      const cached = current.textures.get(texture).customData as {
        inkBounds?: ReturnType<typeof propInkBounds>;
      };
      const ink = cached.inkBounds ?? (cached.inkBounds = propInkBounds(image));
      if (kind === "food-cart" && !status.destroyed) {
        const key = `cart-occlusion-${status.piece.id}`;
        if (current.textures.exists(key)) current.textures.remove(key);
        const cutout = current.textures.createCanvas(key, image.width, image.height)!;
        cutout.context.drawImage(image, 0, 0);
        cutout.refresh();
        prop.setTexture(key);
        prop.setData("cartOcclusion", { source: image, texture: cutout, stamp: "" });
      }
      const flip = !procedural && binding?.rotation === 90;
      if (kind === "food-cart")
        prop.setData("occlusionMask", {
          cells: ink.cells,
          size: ink.size,
          left: prop.x - prop.originX * width,
          top: prop.y - prop.originY * height,
          width,
          height,
          flipX: flip,
        });
      const left = flip ? 1 - ink.right : ink.left,
        right = flip ? 1 - ink.left : ink.right;
      prop.setData("inkBounds", {
        x: prop.x + ((left + right) / 2 - prop.originX) * width,
        y: prop.y + (ink.bottom - prop.originY) * height,
        displayWidth: (right - left) * width,
        displayHeight: (ink.bottom - ink.top) * height,
        depth: prop.depth,
      });
      // Compute once per saved piece/condition. A lighting toggle only
      // changes which of the cached vertex colours is displayed.
      if (night) {
        const { rect } = status.piece;
        const along = binding?.rotation === 90 ? "y" : "x";
        const next = { x: rect.x, y: rect.y, [along]: rect[along] + TILE_METRES };
        const sample = ({ config, lights }: NonNullable<typeof night>) => {
          const lit = [config, lights, arena.environment!.structures, rect] as const;
          return isContainer(kind)
            ? lengthTints(
                ...lit,
                status.destroyed,
                along,
                (project(next).y - project(rect).y) / height,
              )
            : propTints(...lit, status.destroyed);
        };
        prop.setData("localTints", sample(night));
        if (emergency) prop.setData("emergencyTints", sample(emergency));
      }
      // Light a counter gives off itself: its own picture, laid over the prop at night.
      const glowing = `${station ? own : texture}:glow`;
      if (current.textures.exists(glowing) && !isDead(arena.environment!.outdoors, kind))
        prop.setData(
          "light",
          current.add
            .image(prop.x, prop.y, glowing)
            .setOrigin(prop.originX, prop.originY)
            .setDisplaySize(width, height)
            .setBlendMode("ADD")
            .setVisible(false),
        );
      if (reflected && !status.destroyed) {
        const glow =
          prop.getData("light") && (rig || !prop.getData("rig"))
            ? (current.textures.get(glowing).getSourceImage() as HTMLCanvasElement)
            : undefined;
        reflected.stamp(prop, image, glow, registration.groundWidth);
      }
      scenery.push(prop);
      if (contactShading) {
        // the prop's contact with the ground, from this condition's own picture: a
        // wreck's is the wreck's. Registered, flipped and sized exactly as the prop.
        const key = `${texture}:contact`;
        if (!current.textures.exists(key))
          uploadSurface(
            current,
            key,
            contactCanvas(
              image,
              {
                originX: registration.originX,
                originY: registration.originY,
                groundWidth: registration.groundWidth,
              },
              CONTACT[condition],
            ),
          );
        // the shade's canvas runs `pad` rows below the texture's: same top, same scale
        const pad = contactPad(image.width, registration);
        const grow = (image.height + pad) / image.height;
        contacts.push(
          current.add
            .image(placement.x, placement.y, key)
            .setOrigin(prop.originX, prop.originY / grow)
            .setFlipX(prop.flipX)
            .setDisplaySize(width, height * grow)
            .setDepth(CONTACT_DEPTH),
        );
      }
    }
    reflected?.finish();
  }
  let pixelRatio = 1;
  function resize() {
    if (disposed || !ready || model.paused || !host.clientWidth || !host.clientHeight) return;
    const { clientWidth: w, clientHeight: h } = host;
    pixelRatio = scenicPixelRatio(w, h, window.devicePixelRatio);
    const width = Math.round(w * pixelRatio);
    const height = Math.round(h * pixelRatio);
    if (game.scale.width !== width || game.scale.height !== height) {
      game.scale.resize(width, height);
    }
    game.canvas.style.width = "100%";
    game.canvas.style.height = "100%";
    point({ width: w, height: h }, staged?.camera ?? model.camera);
    paintGrid(scene);
  }
  function point(size: { width: number; height: number }, at: StageFrame["camera"]) {
    const camera = courtyardCamera(size.width, size.height, at);
    if (composed) {
      const metrics = composedUnitMetrics(arena, camera.zoom);
      unitScale = metrics.scale;
      unitTop = metrics.top;
    }
    scene.cameras.main
      .setZoom(camera.zoom * pixelRatio)
      .setRotation(at.roll ?? 0)
      .centerOn(camera.x, camera.y);
  }
  const game = new Phaser.Game({
    type: Phaser.WEBGL,
    parent: host,
    width: Math.max(1, host.clientWidth),
    height: Math.max(1, host.clientHeight),
    backgroundColor: "#050b10",
    transparent: false,
    banner: false,
    audio: { noAudio: true },
    input: { mouse: false, touch: false, keyboard: false, gamepad: false },
    fps: { target: 60 },
    scene,
  });
  const lost = () => {
    ready = false;
    onFailure();
  };
  game.canvas.addEventListener("webglcontextlost", lost);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  // Browser zoom and phone viewport changes can alter backing density while
  // the CSS box stays the same. Re-read it even when ResizeObserver is quiet.
  window.addEventListener("resize", resize);
  window.visualViewport?.addEventListener("resize", resize);
  return {
    sync(next) {
      const wasPaused = model.paused;
      model = next;
      if (model.paused) {
        if (!wasPaused) game.loop.sleep();
        return;
      }
      if (wasPaused) game.loop.wake();
      reconcile(scene);
      resize();
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("resize", resize);
      if (model.paused) game.loop.wake();
      game.canvas.removeEventListener("webglcontextlost", lost);
      // Removing a canvas does not release its WebGL context. Repeated scene
      // reviews otherwise depend on GC and can evict a live renderer. Phaser
      // destroys on its next frame; release only after its GL cleanup finishes.
      const gl = (game.renderer as Phaser.Renderer.WebGL.WebGLRenderer | null)?.gl;
      game.events.once(Phaser.Core.Events.DESTROY, () => {
        queueMicrotask(() => gl?.getExtension("WEBGL_lose_context")?.loseContext());
      });
      game.destroy(true);
    },
  };
}
