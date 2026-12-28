import { compositionDescription } from "@/engine/sceneComposition";
import {
  readReviewQuery,
  reviewQuery,
  reviewSeed,
  COMPOSITION_REVIEW_SEEDS,
} from "./sceneReviewQuery";
import {
  battlefieldCameraPreset,
  battlefieldActionCamera,
} from "@/features/play/courtyard/courtyardPresentation";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import {
  composeLifeFight,
  composeScene,
  getPlace,
  coverMaxHp,
  type SceneEnvironment,
} from "@/engine";
import { CourtyardLayer } from "@/features/play/courtyard/CourtyardLayer";
import { readSceneReview, sceneReviewEncounter } from "./sceneReviewModel";
import "./sceneReview.css";
import type { ReflectionMode } from "@/features/play/courtyard/groundReflection";
import { isRoomPlan, PLAN_RECIPE, ROOM_PLANS } from "@/engine/roomPlans";
import { composeRoomPlan } from "@/engine/sceneComposer";
import { groundScene, madeUpScene, placeScene } from "@/engine/placeLayout";
import { PLACE_LOOKS } from "@/features/play/courtyard/placeLook";

const STORAGE = "nct-scene-review-v1";
export function SceneReview() {
  const [initial] = useState(() =>
    readReviewQuery(typeof window === "undefined" ? "" : window.location.search),
  );
  const [kind, setKind] = useState<SceneEnvironment["recipe"]>(initial.kind);
  const [plan, setPlan] = useState(initial.plan);
  const [at, setAt] = useState(initial.at);
  const outside = at ? initial.outside : null;
  const inside = at ? initial.inside : null;
  const fight = at ? initial.fight : null;
  const [seed, setSeed] = useState(initial.seed);
  const sceneryHost = useRef<HTMLDivElement>(null);
  const [scenerySize, setScenerySize] = useState({ width: 1100, height: 680 });
  useEffect(() => {
    const element = sceneryHost.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width && entry.contentRect.height)
        setScenerySize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const [planVisible, setPlanVisible] = useState(false);
  const [entrances, setEntrances] = useState(initial.entrances);
  const [damage, setDamage] = useState(initial.damage);
  const [saved, setSaved] = useState<ReturnType<typeof readSceneReview> | null>(null);
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [rendererAttempt, setRendererAttempt] = useState(0);
  const [revealActivity, setRevealActivity] = useState(initial.revealActivity);
  const [lights, setLights] = useState(initial.lights);
  const [night, setNight] = useState(initial.night);
  const [reflections, setReflections] = useState(initial.reflections);
  const [zoom, setZoom] = useState(1);
  const [structureOnly, setStructureOnly] = useState(initial.structureOnly);
  const [framing, setFraming] = useState<"play" | "overview">(initial.framing);
  const generated = useMemo(() => {
    if (saved) return saved.scene;
    if (plan) return composeRoomPlan(plan, seed);
    if (at && fight)
      return composeLifeFight({
        id: "review",
        locationKey: at,
        name: getPlace(at)?.name ?? "",
        where: fight.where,
        fight: { ...fight.fight, ...(outside && { ground: outside }) },
        room: inside,
        hour: outside?.hour ?? "night",
      });
    if (at && inside) return madeUpScene(at, inside);
    if (at) return outside ? groundScene(at, outside, outside.hour) : placeScene(at);
    return composeScene(kind, seed);
  }, [kind, seed, saved, plan, at, outside, inside, fight]);
  const scene = saved?.scene ?? generated;
  const query = reviewQuery({
    plan,
    at,
    outside,
    inside,
    fight,
    kind,
    seed,
    entrances,
    damage,
    structureOnly,
    revealActivity,
    lights,
    night,
    reflections,
    camera: initial.camera,
    framing,
  });
  useEffect(() => {
    if (!saved)
      window.history.replaceState(window.history.state, "", `${window.location.pathname}?${query}`);
  }, [query, saved]);
  const selection = scene.layout.arena.environment?.composition;
  const reviewSeeds = COMPOSITION_REVIEW_SEEDS[kind];
  const live = useMemo(() => {
    if (saved) return saved.live;
    const fixture = sceneReviewEncounter(scene, entrances, at);
    fixture.cover = Object.fromEntries(
      scene.layout.arena.cover!.map((c, i) => [
        c.id,
        // mixed: every other piece destroyed, so one prop can show an intact section
        // beside a destroyed one, and intact and destroyed props share a frame
        damage === "destroyed" || (damage === "mixed" && i % 2 === 1)
          ? coverMaxHp(c)
          : damage === "damaged"
            ? 1
            : 0,
      ]),
    );
    return fixture;
  }, [scene, entrances, damage, saved, at]);
  const sceneryCamera =
    framing === "overview"
      ? battlefieldCameraPreset(scene.layout.arena, "overview")
      : battlefieldActionCamera(
          scene.layout.arena,
          live.state.order.map((id) => live.data[id]!.position),
          scenerySize,
        );
  const empty = useMemo(
    () => ({ ...live, state: { ...live.state, order: [], combatants: {} }, data: {} }),
    [live],
  );
  const onReady = useCallback((value: boolean) => {
    setReady(value);
    if (value) setFailed(false);
  }, []);
  const onFailure = useCallback(() => {
    setReady(false);
    setFailed(true);
  }, []);
  function reset() {
    setSaved(null);
    setMessage("");
  }
  return (
    <main className="scene-review">
      <header className="scene-review-controls">
        <div>
          <strong>Scene review</strong>
          <p>
            Static fixtures · no campaign writes. Interior doorways are open; exterior facade doors
            are closed.
          </p>
        </div>
        <label>
          Place
          <select
            value={at ? "" : (plan ?? kind)}
            onChange={(e) => {
              reset();
              const room = isRoomPlan(e.target.value) ? e.target.value : null;
              setPlan(room);
              setAt(null);
              setKind(room ? PLAN_RECIPE[room] : (e.target.value as typeof kind));
            }}
          >
            {at && <option value="">A real place</option>}
            <option value="intersection">Intersection</option>
            <option value="alley">Service alley</option>
            <option value="office">Office</option>
            <option value="nightclub">Nightclub</option>
            <option value="residential">Residential street</option>
            <option value="warehouse">Warehouse</option>
            <option value="garage">Garage</option>
            {ROOM_PLANS.map((room) => (
              <option key={room} value={room}>
                {room[0]!.toUpperCase() + room.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Named place{" "}
          <select
            value={at ?? ""}
            onChange={(e) => {
              reset();
              setAt(e.target.value || null);
              setPlan(null);
            }}
          >
            <option value="">No place in particular</option>
            {at && !PLACE_LOOKS[at] && <option value={at}>{at}</option>}
            {Object.entries(PLACE_LOOKS).map(([key, look]) => (
              <option key={key} value={key}>
                {look.name} · {key.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        <label>
          Variation
          <select
            disabled={!!at}
            value={reviewSeeds.includes(seed) ? seed : "custom"}
            onChange={(e) => {
              reset();
              setSeed(Number(e.target.value));
            }}
          >
            {reviewSeeds.map((s, i) => (
              <option key={s} value={s}>
                {i + 1} · Seed {s}
                {s >= 1 && s <= 3 ? " · reference" : " · alternative"}
              </option>
            ))}
            {!reviewSeeds.includes(seed) && <option value="custom">Custom · Seed {seed}</option>}
          </select>
        </label>
        {!at && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const next = reviewSeed(String(new FormData(e.currentTarget).get("seed") ?? ""));
              if (next === null) {
                setMessage("Enter a whole seed from 0 to 4294967295.");
                return;
              }
              reset();
              setSeed(next);
            }}
          >
            <label>
              Seed{" "}
              <input
                key={seed}
                name="seed"
                aria-label="Scene seed"
                inputMode="numeric"
                defaultValue={seed}
                size={10}
              />
            </label>
            <button type="submit">Generate seed</button>
          </form>
        )}
        <label>
          Cover
          <select
            value={damage}
            onChange={(e) => {
              reset();
              setDamage(e.target.value);
            }}
          >
            <option value="intact">Intact</option>
            <option value="damaged">Damaged</option>
            <option value="destroyed">Destroyed</option>
            <option value="mixed">Every other destroyed</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={entrances}
            onChange={(e) => {
              reset();
              setEntrances(e.target.checked);
            }}
          />
          Access positions
        </label>
        {scene.layout.arena.environment?.interior && (
          <label>
            <input
              type="checkbox"
              checked={planVisible}
              onChange={(e) => setPlanVisible(e.target.checked)}
            />
            Room/access plan
          </label>
        )}
        {[
          "intersection",
          "alley",
          "warehouse",
          "garage",
          "office",
          "nightclub",
          "residential",
        ].includes(scene.layout.arena.environment?.recipe ?? "") && (
          <>
            <label>
              <input
                type="checkbox"
                checked={night}
                disabled={structureOnly}
                onChange={(e) => setNight(e.target.checked)}
              />
              Night
            </label>
            <label>
              <input
                type="checkbox"
                checked={lights}
                disabled={structureOnly || !night}
                onChange={(e) => setLights(e.target.checked)}
              />
              Lights
            </label>
            {!scene.layout.arena.environment?.interior && (
              <label>
                Reflections{" "}
                <select
                  value={reflections}
                  disabled={structureOnly || !night || !lights}
                  onChange={(e) => setReflections(e.target.value as ReflectionMode)}
                >
                  <option value="on">on</option>
                  <option value="pictures">pictures only</option>
                  <option value="glints">glints only</option>
                  <option value="hidden">hidden</option>
                  <option value="skip">not built</option>
                </select>
              </label>
            )}
          </>
        )}
        {!scene.layout.arena.environment?.interior && (
          <label>
            <input
              type="checkbox"
              checked={revealActivity}
              disabled={structureOnly}
              onChange={(e) => setRevealActivity(e.target.checked)}
            />
            Reveal activity behind buildings
          </label>
        )}
        <label>
          Composition
          <select
            value={structureOnly ? "structure" : "furnished"}
            onChange={(e) => setStructureOnly(e.target.value === "structure")}
          >
            <option value="furnished">Furniture and detail</option>
            <option value="structure">Structure only</option>
          </select>
        </label>
        <label>
          Framing
          <select
            value={framing}
            onChange={(e) => {
              setFraming(e.target.value as typeof framing);
              setZoom(1);
            }}
          >
            <option value="play">{kind === "intersection" ? "Action area" : "Play area"}</option>
            <option value="overview">Overview</option>
          </select>
        </label>
        <label>
          Zoom
          <input
            aria-label="Scenery zoom"
            type="range"
            min="0.7"
            max="1.6"
            step="0.1"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </label>
        <button
          onClick={() => {
            try {
              localStorage.setItem(
                STORAGE,
                JSON.stringify({
                  scene,
                  reviewSeed: seed,
                  cover: live.cover,
                  positions: live.state.order.map((id) => live.data[id]!.position),
                }),
              );
              setMessage("Review snapshot saved in this browser.");
            } catch {
              setMessage("Browser storage is unavailable.");
            }
          }}
        >
          Save review
        </button>
        <button
          onClick={() => {
            try {
              const raw = localStorage.getItem(STORAGE);
              if (!raw) throw new Error();
              const restored = readSceneReview(JSON.parse(raw));
              const environment = restored.scene.layout.arena.environment!;
              setKind(environment.recipe);
              setSeed(restored.reviewSeed ?? environment.seed);
              const cover = restored.scene.layout.arena.cover ?? [];
              setDamage(
                cover.every((c) => (restored.live.cover[c.id] ?? 0) >= coverMaxHp(c))
                  ? "destroyed"
                  : cover.some((c) => (restored.live.cover[c.id] ?? 0) > 0)
                    ? "damaged"
                    : "intact",
              );
              setEntrances(
                (
                  environment.interior?.access.filter((a) => a.id.endsWith("_approach")) ??
                  environment.entrances ??
                  []
                )
                  .slice(0, restored.live.state.order.length)
                  .some((entry, i) => {
                    const position = restored.live.data[restored.live.state.order[i]!]!.position;
                    return position.x === entry.position.x && position.y === entry.position.y;
                  }),
              );
              setSaved(restored);
              setMessage("Restored saved geometry, positions and damage.");
            } catch {
              setMessage("No valid saved review. Save a fixture first.");
            }
          }}
        >
          Load review
        </button>
        <p role="status">
          {message ||
            (failed
              ? "The art failed to load."
              : ready
                ? "Scenery only · shared shipping renderer"
                : "Loading scenery…")}
        </p>
        {failed && (
          <button
            onClick={() => {
              setFailed(false);
              setReady(false);
              setMessage("");
              setRendererAttempt((n) => n + 1);
            }}
          >
            Retry scenery
          </button>
        )}
      </header>
      <p className="scene-review-summary">
        {selection && !plan ? compositionDescription(kind, selection) : scene.layout.arena.label}
        {" · Recipe v"}
        {scene.layout.arena.environment?.recipeVersion}
        {" · Scene seed "}
        {scene.layout.arena.environment?.seed}
        {saved ? (
          " · Frozen saved scene (not regenerated)"
        ) : (
          <>
            {" "}
            · <a href={`?${query}`}>Link to this seed and view</a>
          </>
        )}
        {selection?.rejected.map((reason, i) => (
          <span key={i}> · {reason}</span>
        ))}
      </p>
      {planVisible && scene.layout.arena.environment?.interior && (
        <figure className="scene-review-plan">
          <figcaption>
            Saved room plan · cyan openings · gold working-space anchors · dark walls remain solid
          </figcaption>
          <svg
            viewBox="0 0 32 32"
            role="img"
            aria-label="Saved room connections and working spaces"
          >
            <rect width="32" height="32" fill="#12212c" />
            {scene.layout.arena.environment.zones.map((z) => (
              <g key={z.id}>
                <rect
                  {...z.rect}
                  fill={
                    z.kind === "doorway" ? "#56cbbb" : z.kind === "dance" ? "#674778" : "#415b68"
                  }
                  stroke="#12212c"
                  strokeWidth=".15"
                />
                <text x={z.rect.x + 0.5} y={z.rect.y + 1.2} fontSize=".7" fill="#eef5f1">
                  {z.kind === "doorway" ? "" : z.id}
                </text>
              </g>
            ))}
            {scene.layout.arena.environment.interior.access.map((a) => (
              <circle key={a.id} cx={a.position.x} cy={a.position.y} r=".23" fill="#f6c777">
                <title>{a.label}</title>
              </circle>
            ))}
          </svg>
        </figure>
      )}
      <div ref={sceneryHost} className="scene-review-canvas">
        <CourtyardLayer
          key={`${scene.layout.arena.key}:${structureOnly}:${rendererAttempt}:${reflections === "skip"}`}
          live={empty}
          structureOnly={structureOnly}
          revealActivity={revealActivity}
          lights={lights}
          night={night}
          reflections={reflections}
          camera={
            initial.camera ?? {
              ...sceneryCamera,
              zoom: sceneryCamera.zoom * zoom,
            }
          }
          onReady={onReady}
          onFailure={onFailure}
        />
      </div>
    </main>
  );
}
