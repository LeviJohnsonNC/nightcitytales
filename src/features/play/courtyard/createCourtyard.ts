import { airFor, raining } from "./atmosphere";
import { makeReturns } from "./floorReturns";
import { showFlash } from "./flashBounce";
import { prepareSprites, propLight } from "./spriteLight";
import { onFigure, obstacles } from "./castLight";
import { shadowHeight } from "../people/lightReach";
import { rainOver } from "./fallingRain";
import { uploadSurface } from "./staticTexture";
import { cartWindows, paintCartWindows } from "./cartOcclusion";
import { isVendorStock, vendorStockTexture } from "./vendorStock";
import { foregroundObstructs, retainForegroundSection } from "./foregroundSections";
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
import { figureShadow, lengthTints, propTints, tintFor } from "./nightLighting";
import { prepareMaterials } from "./surfaceMaterials";
import type { SceneSources } from "./sceneSources";
import { buildScene } from "./sceneBuild";
import Phaser from "phaser";
import { coverDestroyed, coverStatuses, TILE_METRES, type Point, type Rect } from "@/engine";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { battlefieldProjection } from "../battlefieldProjection";
import { courtyardCamera, composedUnitMetrics, scenicPixelRatio } from "./courtyardPresentation";
import type { Stage, StageFrame, StagePatch } from "./boardStage";
import { createPropTextures, propInkBounds } from "./propTextures";
import { CONTACT, contactCanvas, contactPad } from "./contactShade";
import { containerPaints, isContainer } from "./openPropArt";
import { paintedTexture } from "./sedanPaint";
/** Contact shade lies on the ground: over its light and grade, under the cutaway
 * floors, the grid and everything standing. */
const CONTACT_DEPTH = -960;
const STAGE_SHEET = "stage-people";
import { GRID_DEPTH, propCondition, propTexture, propPlacement } from "./propPresentation";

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
  camera: { x: number; y: number; zoom: number };
  /** Whoever is running the board (`boardStage.ts`). Without one it is an empty room. */
  stage?: Stage | undefined;
};
export type CourtyardRenderer = { sync: (model: CourtyardModel) => void; destroy: () => void };

type Unit = {
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  contacts: Phaser.GameObjects.Image[];
  cast: Phaser.GameObjects.Image;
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
    carPaints,
    contactShading,
    kinds,
    streetProps,
    neededProps,
    sheets,
    tiles,
    storefrontArt,
    architectureArt,
    look,
    signatureArt,
  } = sources;
  /** How tall somebody is drawn, in the board's own units. */
  let unitTop = 0;
  const { project, unproject, pixelsPerMetre, soleEllipse } = battlefieldProjection(
    arena.extent.width,
    arena.extent.height,
  );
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
  const boxPaints = containerPaints(arena.environment?.props ?? []);
  let renderedCover: LiveEncounter["cover"] | null = null;
  /** What whoever is running the board last asked for. */
  let staged: StageFrame | null = null;
  const coverNow = () => staged?.cover ?? model.live.cover;

  class CourtyardScene extends Phaser.Scene {
    weather!: Phaser.GameObjects.Graphics;
    create() {
      if (disposed) return;
      this.scene.setVisible(false);
      prepareSprites(this.game);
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
      sheets.clear();
      performance.measure("courtyard-atlases", { start });
      yield;
      {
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
        if (
          night?.reflection &&
          lightsOn() &&
          reflectionView(model.reflections ?? REFLECTION_MODE_DEFAULT)
        ) {
          yield* night.reflection.layer.renderSteps(destroyedCover());
        }
      }
      this.weather = this.add.graphics().setDepth(2000);
      yield;
      ready = true;
      model.stage?.begin({
        scene: this,
        ...(night?.spots ? { glints: CLUB_GLINTS } : {}),
        depth: { floor: GRID_DEPTH, over: 1500 },
        light: (at) => {
          if (!night || !dark()) return { low: [0.82, 0.82, 0.86], high: [1, 1, 1] };
          return onFigure(
            arena,
            solids,
            at,
            night.config.ambient,
            lightsOn() ? night.lights : [],
            night.config.gain,
            rig,
          );
        },
        shadowHeight: (from, at) => shadowHeight(solids, from, at),
        shadow: (at) => {
          const cast = night && lightsOn() ? figureShadow(night.lights, at, solids) : null;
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
      paintCover(this, coverNow());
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
      else paintCover(this, model.live.cover);
      this.settle();
      this.weather.clear();
      const pouring = model.stage
        ? raining(arena)
        : arena.environment?.outdoors?.weather === "rain";
      const airTime = staged?.airTime ?? time;
      const level = motion.matches ? 1 : (staged?.airLevel ?? 1);
      air?.(airTime, motion.matches, !!staged?.lean, lightsOn(), rig, level);
      if (pouring && !motion.matches)
        rainOver(this.weather, this.cameras.main, airTime, !!model.stage, staged?.lean, level);
    }
    /** Put everybody where whoever is running the board says. */
    private follow(stage: Stage) {
      const size = { width: host.clientWidth, height: host.clientHeight };
      const compact = staged?.compact;
      staged = stage.frame(performance.now(), size, pixelRatio);
      if (!!staged.compact !== !!compact) resize();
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
        if (!unit) units.set(id, (unit = createUnit(this, p)));
        unit.container
          .setPosition(p.x, p.y)
          .setAlpha(person.alpha ?? 1)
          .setData("up", person.up ?? 0);
        unit.sprite.setVisible(!!frame).setBlendMode(person.echo ? "ADD" : "NORMAL");
        unit.shadow
          .setVisible(!person.echo && !person.shade && !!frame)
          .setSize((person.lying ? 1.25 : 0.72) * mine, (person.lying ? 0.5 : 0.36) * mine);
        // Independent of the projected mesh. The soles use the same
        // enlargement as the sprite at tactical zoom.
        const bootScale = unitTop / (SCENE_PERSON_HEIGHT * mine);
        if (person.soles?.length && !unit.contacts.length) {
          if (!this.textures.exists("sole-shade")) {
            const c = this.textures.createCanvas("sole-shade", 48, 48)!;
            const g = c.context.createRadialGradient(24, 24, 2, 24, 24, 24);
            g.addColorStop(0, "#030510");
            g.addColorStop(0.26, "#030510ef");
            g.addColorStop(0.62, "#03051057");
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
          const { angle, width, height } = soleEllipse(sole);
          stamp
            .setPosition((ground.x - p.x) * bootScale, (ground.y - p.y) * bootScale)
            .setRotation(angle)
            .setDisplaySize(width * bootScale, height * bootScale)
            .setAlpha(sole.alpha);
        });
        if (!frame || !patch) {
          unit.cast.setVisible(false);
          continue;
        }
        dress(unit.sprite, frame, patch, scale);
        const { shade } = person;
        unit.cast.setVisible(!!shade);
        if (shade) {
          dress(unit.cast, cutOut(this, `${id} shadow`, shade.patch), shade.patch, scale);
          unit.cast.setAlpha(shade.alpha);
        }
      }
    }
    /** Everything that follows from where people are: what is cut away, what is in front of
     * what, what fades, and the night. */
    private settle() {
      const activeUnits = [...units.values()].filter((u) => u.container.visible);
      const points = activeUnits.map((u) => unproject({ x: u.container.x, y: u.container.y }));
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
      const subject = staged?.subject && units.get(staged.subject)?.container;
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
          // In a staged room, the short foreground wall can still hide a fall.
          // Only fade the sections in front of the current subject.
          const wall = prop.getData("foregroundStructure") as SceneStructure | undefined;
          const hidden =
            subject && wall?.style === "interior-wall" && sceneryOccludes(prop, subject, unitTop);
          prop.setAlpha(hidden ? 0.27 : 1);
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
        const inFront = (unit: Phaser.GameObjects.Container) =>
          sceneryOccludes(
            prop.getData("inkBounds") ?? prop,
            unit,
            unitTop,
            prop.getData("occlusionMask"),
          );
        const watching = subject && inFront(subject);
        const obstructs = watching || activeUnits.some(({ container }) => inFront(container));
        prop.setAlpha(watching ? 0.2 : obstructs ? 0.4 : 1);
      }
      // A fixture fades with what it hangs from: a sign on a ghosted wall is ghosted too.
      for (const prop of structures) {
        const parent = prop.getData("fadeWith") as Phaser.GameObjects.Image | undefined;
        if (parent) prop.setAlpha(Math.min(prop.alpha, parent.alpha));
      }
      applyNight();
      if (staged) showFlash(reflections, staged.burst, solids, scenery, structures);
    }
  }
  /** What everybody was just drawn on, as something the board can cut people out of. */
  function sheetOnBoard(current: Phaser.Scene, sheet: HTMLCanvasElement) {
    const { textures } = current;
    let texture = textures.exists(STAGE_SHEET) ? textures.get(STAGE_SHEET) : null;
    if (
      texture &&
      (texture.source[0]!.width !== sheet.width || texture.source[0]!.height !== sheet.height)
    ) {
      // Growth or a smaller graphics budget can change the backing size.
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
  /** Somebody new on the board. */
  function createUnit(current: Phaser.Scene, p: Point): Unit {
    // A closer shot can grow the sheet and replace every sprite in place.
    // The old depths belonged to the old containers. Sort the new ones
    // before deciding which pieces of cover to fade.
    orderKey = "";
    const shadow = current.add.ellipse(0, 0, 30, 12, 0x01050a, 0.6);
    const sprite = current.add.image(0, 0, STAGE_SHEET);
    const cast = current.add
      .image(0, 0, STAGE_SHEET)
      .setTint(0x060915)
      .setTintMode(Phaser.TintModes.FILL)
      .setVisible(false);
    const container = current.add.container(p.x, p.y, [cast, shadow, sprite]).setDepth(p.y);
    return { container, sprite, shadow, cast, contacts: [] };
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
  /**
   * The night, each frame, after visibility, sorting and fading are settled: every
   * light sprite takes its parent's visibility, alpha and depth, so a light shows
   * only while its surface does, fades with it, and sorts directly above it.
   */
  function applyNight() {
    if (!night) return;
    const on = dark();
    if (tinted !== on) {
      tinted = on;
      night.grade?.setVisible(on);
      const ambient = tintFor(night.config.ambient);
      for (const image of lit) {
        if (on) image.setTint(ambient);
        else image.clearTint();
      }
    }
    const lights = lightsOn();
    reflected?.image.setVisible(
      lights &&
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
      night.shadows.sync(destroyed, lights && strength === 1, 0xffffff);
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
      else if (!lights) prop.setTint(tintFor(night.config.ambient));
      else prop.setTint(...(prop.getData("localTints") as ReturnType<typeof propTints>));
    }
  }
  const scene = new CourtyardScene({ key: "courtyard" });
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
      if (!binding) continue;
      const kind = binding.art;
      const placement = propPlacement(status, project);
      const procedural = isInteriorProp(kind);
      const own =
        propTexture(kind, condition) + (procedural && binding.rotation === 90 ? "-90" : "");
      // a sedan's paint is its car's (`sedanPaint.ts`): both sections, any damage
      const paint = binding.clusterId ? carPaints.get(binding.clusterId) : undefined;
      const painted = paint ? paintedTexture(own, paint) : own;
      let texture = current.textures.exists(painted) ? painted : own;
      if (isContainer(kind) && binding.clusterId)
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
        texture = stationTexture(current, own, binding.rotation === 90, kind, look);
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
          !procedural && binding.rotation === 90 ? 1 - registration.originX : registration.originX,
          registration.originY,
        )
        .setFlipX(!procedural && binding.rotation === 90)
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
      const flip = !procedural && binding.rotation === 90;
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
        const along = binding.rotation === 90 ? "y" : "x";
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
      }
      // Light a counter gives off itself: its own picture, laid over the prop at night.
      const glowing = `${station ? own : texture}:glow`;
      if (current.textures.exists(glowing) && !isDead(arena.environment!.outdoors, kind))
        prop.setData(
          "light",
          propLight(current.add.image(prop.x, prop.y, glowing))
            .setOrigin(prop.originX, prop.originY)
            .setDisplaySize(width, height)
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
    pixelRatio = scenicPixelRatio(w, h, window.devicePixelRatio, staged?.compact);
    const width = Math.round(w * pixelRatio);
    const height = Math.round(h * pixelRatio);
    if (game.scale.width !== width || game.scale.height !== height) {
      game.scale.resize(width, height);
    }
    game.canvas.style.width = "100%";
    game.canvas.style.height = "100%";
    point({ width: w, height: h }, staged?.camera ?? model.camera);
  }
  function point(size: { width: number; height: number }, at: StageFrame["camera"]) {
    const camera = courtyardCamera(size.width, size.height, at);
    unitTop = composedUnitMetrics(arena, camera.zoom).top;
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
  const resetClock = () => model.stage?.resetClock?.();
  document.addEventListener("visibilitychange", resetClock);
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
      if (wasPaused) {
        resetClock();
        game.loop.wake();
      }
      resize();
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      observer.disconnect();
      document.removeEventListener("visibilitychange", resetClock);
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
