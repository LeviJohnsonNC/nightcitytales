import { type RefObject, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  Crosshair,
  House,
  Layers3,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Star,
} from "lucide-react";
import { DISTRICTS, describePosition, getPlace, getDistrict } from "@/engine/geography";
import { MAP_PICTURE } from "./mapWarp";
import { atAddress, clamp, MAP_HEIGHT, MAP_WIDTH, type Point, type View } from "./scene/camera";
import { projectionOrbit } from "./scene/projection";
import { readMapSettings } from "./mapSettings";
import { ReliefLayer } from "./scene/ReliefLayer";
import { useReducedMotion } from "./useReducedMotion";

const count = DISTRICTS.reduce((n, d) => n + d.locations.length, 0);
const districts = [...DISTRICTS].sort((a, b) => a.name.localeCompare(b.name));

type Obstacle = { left: number; right: number; bottom: number };

type Props = {
  closeButton: RefObject<HTMLButtonElement | null>;
  from?: string | null | undefined;
  favorites?: string[] | undefined;
  minute: number;
  onPlan?: ((key: string | null, bearing: number) => void) | undefined;
};

function locate(key: string) {
  return getPlace(key)?.name ?? getDistrict(key)?.name ?? describePosition(key);
}

function FlatCity({ view }: { view: View }) {
  const nw = view.project({ x: -MAP_WIDTH / 2, z: -MAP_HEIGHT / 2 });
  const se = view.project({ x: MAP_WIDTH / 2, z: MAP_HEIGHT / 2 });
  return (
    <img
      src={MAP_PICTURE.src}
      alt=""
      draggable={false}
      className="hm-flat-city"
      style={{ left: nw.x, top: nw.y, width: se.x - nw.x, height: se.y - nw.y }}
    />
  );
}

function Emitter() {
  return (
    <div className="hm-emitter" aria-hidden>
      <div className="hm-shaft" />
      <svg
        className="hm-disc"
        viewBox="-190 -190 380 380"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle r="178" strokeDasharray="2 4 25 6 6 2 34 14" />
        <circle r="169" strokeWidth="1" />
        <circle r="163" strokeDasharray=".7 2.5" strokeWidth="6" />
        <g className="hm-orbit">
          <circle r="147" strokeDasharray="185 40 5 8 10 4 118 96" strokeWidth="6" />
          <circle r="134" strokeDasharray="58 15 80 39" strokeWidth="2" />
          <circle r="119" strokeWidth="7" strokeDasharray="1 12" />
          <circle r="103" strokeWidth="3" strokeDasharray="4 2" />
        </g>
        <circle r="94" />
        <circle r="72" strokeWidth="7" strokeDasharray="52 24" />
        <circle r="46" strokeWidth="13" />
      </svg>
    </div>
  );
}

/** Each pin and building moves through the same lens on the renderer's
 * clock, including when a slow device drops the ambient animation. */
export default function CityProjection({
  from,
  minute,
  favorites = [],
  onPlan,
  closeButton,
}: Props) {
  const owner = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const bounds = useRef({ half: 0, height: 0, controls: [] as Obstacle[] });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [settings] = useState(readMapSettings);
  const [flat, setFlat] = useState(settings.flat);
  const still = useReducedMotion();
  const [paused, setPaused] = useState<boolean | null>(null);
  const moving = !flat && !(paused ?? still);
  const turning = useRef<number | null>(null);
  const bearing = useRef(-22);
  const [, redraw] = useState(0);
  const [key, select] = useState("");
  const target = key || from;
  const frame = useMemo(() => ({ ...size, flat }), [size, flat]);
  const orbit = useMemo(
    () => (frame.width && frame.height ? projectionOrbit(frame) : null),
    [frame],
  );
  const beacon = useRef<HTMLDivElement>(null);
  const dots = useRef<HTMLDivElement>(null);
  const starred = favorites.filter((k) => k !== from);
  const lit = useMemo(() => (target ? atAddress(target) : undefined), [target]);
  const marks = starred
    .filter((k) => k !== target)
    .slice(0, 16)
    .map((k) => atAddress(k));
  const label = key ? locate(key) : from ? "Home" : "Night City";
  const Icon = key ? (starred.includes(key) ? Star : Crosshair) : from ? House : Layers3;
  const place = useCallback(
    (el: Element | null | undefined, p: Point | undefined, view: View) => {
      if (!(el instanceof HTMLElement) || !p) return;
      const { x, y } = view.project(p);
      el.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
      if (el === beacon.current) {
        const box = bounds.current;
        const center = clamp(x, box.half + 5, frame.width - box.half - 5);
        let ceiling = 5;
        for (const control of box.controls) {
          if (center - box.half < control.right && center + box.half > control.left)
            ceiling = Math.max(ceiling, control.bottom);
        }
        const above = y - ceiling - box.height;
        const below = above < 12;
        const stem = below
          ? Math.min(Math.max(25, ceiling - y), frame.height - y - box.height - 5)
          : Math.min(36, above);
        el.toggleAttribute("data-below", below);
        el.style.setProperty("--stem", Math.max(0, stem) + "px");
        el.style.setProperty("--shift", center - x + "px");
      }
    },
    [frame],
  );

  // Text can reflow after a resize or a font swap, even on a paused
  // projector. Reposition just the tag without polling layout on orbit frames.
  useLayoutEffect(() => {
    const el = beacon.current;
    const tag = el?.firstElementChild;
    if (!tag || !orbit) return;
    const scene = owner.current!;
    const controls = [title.current, closeButton.current].filter((el) => el !== null);
    const fit = () => {
      const rect = scene.getBoundingClientRect();
      const box = tag.getBoundingClientRect();
      bounds.current = {
        half: box.width * 0.5,
        height: box.height,
        controls: controls.map((control) => {
          const { left, right, bottom } = control.getBoundingClientRect();
          return {
            left: left - rect.left - 8,
            right: right - rect.left + 8,
            bottom: bottom - rect.top + 8,
          };
        }),
      };
      place(el, lit, orbit(bearing.current));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(tag);
    controls.forEach((control) => observer.observe(control));
    return () => observer.disconnect();
  }, [orbit, lit, place, closeButton]);

  function camera(delta: number) {
    bearing.current = (bearing.current + delta * 0.0045) % 360;
    const view = orbit!(bearing.current);
    place(beacon.current, lit, view);
    marks.forEach((p, i) => place(dots.current?.children[i], p, view));
    return view;
  }
  useLayoutEffect(() => {
    const el = owner.current!;
    const observer = new ResizeObserver(([e]) => {
      if (!e) return;
      const { width, height } = e.contentRect;
      setSize({ width, height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (orbit && flat) camera(0);
  });
  const turn = (n: number) => {
    setPaused(true);
    bearing.current = (bearing.current + n) % 360;
    redraw((i) => i + 1);
  };
  return (
    <>
      <div className="hm-holo-title" ref={title}>
        <small>
          <Layers3 aria-hidden /> Apartment projection
        </small>
        <strong>
          Night <i>City</i>
        </strong>
        <p>
          {DISTRICTS.length} districts <span>/</span> {count} places
          {onPlan && (
            <>
              {" "}
              <span>/</span> {favorites.length} saved
            </>
          )}
        </p>
      </div>
      <div className="hm-holo" data-moving={moving || undefined} data-flat={flat || undefined}>
        <Emitter />
        <div
          ref={owner}
          className="hm-model"
          role="region"
          aria-label={
            flat ? "Night City print" : "Holographic Night City, drag or use arrow keys to rotate"
          }
          tabIndex={flat ? -1 : 0}
          onKeyDown={(e) => {
            if (!flat && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
              e.preventDefault();
              turn(e.key === "ArrowLeft" ? -15 : 15);
            }
          }}
          onPointerDown={(e) => {
            if (flat || !e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            turning.current = e.clientX;
          }}
          onPointerMove={(e) => {
            if (turning.current === null || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const dx = e.clientX - turning.current;
            if (Math.abs(dx) < 1) return;
            turning.current = e.clientX;
            turn((-dx * 260) / frame.width);
          }}
          onLostPointerCapture={() => {
            turning.current = null;
          }}
        >
          {orbit &&
            (flat ? (
              <FlatCity view={orbit(0)} />
            ) : (
              <ReliefLayer
                hologram
                quality={settings.quality}
                frame={frame}
                view={camera}
                minute={minute}
                district={undefined}
                address={lit}
                animate={moving}
                onFailure={() => setFlat(true)}
              />
            ))}
          <div ref={dots} aria-hidden className="hm-stars">
            {marks.map((_, i) => (
              <i key={i}>
                <Star />
              </i>
            ))}
          </div>
          {lit && (
            <div aria-hidden className="hm-beacon" ref={beacon}>
              <b>
                <Icon />
                {label}
              </b>
            </div>
          )}
        </div>
      </div>
      <div className="hm-holo-panel">
        <div className="hm-dial">
          {flat ? (
            <span role="status">2D projection</span>
          ) : (
            <>
              <button
                type="button"
                aria-label="Rotate left"
                title="Rotate left"
                onClick={() => turn(-30)}
              >
                <RotateCcw />
              </button>
              <button
                type="button"
                aria-label={moving ? "Pause hologram" : "Animate hologram"}
                title={moving ? "Pause hologram" : "Animate hologram"}
                onClick={() => setPaused(moving)}
              >
                {moving ? <Pause /> : <Play />}
              </button>
              <button
                type="button"
                aria-label="Rotate right"
                title="Rotate right"
                onClick={() => turn(30)}
              >
                <RotateCw />
              </button>
            </>
          )}
        </div>
        <div className="hm-holo-picker">
          <Icon aria-hidden />
          <select
            data-native-picker
            aria-label="Highlight a place"
            value={key}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">{from ? "Home · " + locate(from) : "Whole city"}</option>
            {starred.length > 0 && (
              <optgroup label="Favorites">
                {starred.map((k) => (
                  <option key={k} value={k}>
                    {locate(k)}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Districts">
              {districts
                .filter((d) => !starred.includes(d.key) && d.key !== from)
                .map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.name}
                  </option>
                ))}
            </optgroup>
          </select>
          <ChevronDown aria-hidden />
        </div>
        {onPlan && (
          <button
            type="button"
            className="hm-plan"
            onClick={() => onPlan(key || null, bearing.current)}
          >
            {key ? "Preview trip" : "Open city map"}
            <ArrowUpRight />
          </button>
        )}
      </div>
    </>
  );
}
