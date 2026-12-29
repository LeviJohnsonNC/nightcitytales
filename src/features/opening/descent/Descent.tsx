import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MAP_PICTURE } from "@/features/atlas/mapWarp";
import { usePortraitUrl } from "@/features/chargen/usePortraitUrl";
import { PHOTO_ANCHOR_Y } from "@/features/chargen/polaroidCrop";
import { LandingBackdrop } from "../LandingBackdrop";
import { firstSentence } from "../landingText";
import { cityLights, searchCounts } from "./cityLights";
import {
  acquireDescentAudio,
  landDescentAudio,
  releaseDescentAudio,
  silenceDescentAudio,
} from "./descentAudio";
import { descentArmed, descentElapsed, descentSkipped, skipDescent } from "./descentClock";
import {
  CITY_SEED,
  RAIN_SEED,
  lightCount,
  prefersReducedMotion,
  weakDevice,
} from "./descentDevice";
import type { DescentFacts } from "./descentFacts";
import { LOCK_BUZZ, haptic } from "./descentHaptics";
import { createRain } from "./rain";
import { createRenderer } from "./descentRender";
import {
  CHOICES_MS,
  DIVE_END_MS,
  ROOF_MS,
  SEARCH_END_MS,
  beatAt,
  populationAt,
  virtualTime,
} from "./descentTimeline";
import "./descent.css";

const POPULATION = 7_000_000;
const format = new Intl.NumberFormat("en-US");
const INK_AT = { city: 0, pin: SEARCH_END_MS, roof: ROOF_MS, room: DIVE_END_MS, hold: DIVE_END_MS };

type Props = {
  facts: DescentFacts | null;
  ready?: boolean;
  saving?: boolean;
  paragraph?: string | undefined;
  onDone?: () => void;
};

/** The picture and its paper only appear together, after the actual file loads. */
function Photo({ path }: { path: string | null }) {
  const url = usePortraitUrl(path);
  const [loaded, setLoaded] = useState<string | null>(null);
  return url ? (
    <img
      className="night-photo"
      alt=""
      src={url}
      data-developed={loaded === url}
      onLoad={() => setLoaded(url)}
      style={{ objectPosition: `50% ${PHOTO_ANCHOR_Y}%` }}
    />
  ) : null;
}

/** One press, shared across creator, route and campaign. Only change React
 * state at cuts. Rain and the population counter run on the canvas clock. */
export function Descent({ facts, ready = false, saving = false, paragraph, onDone }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const weather = useRef<HTMLCanvasElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const [still, setStill] = useState(
    () => prefersReducedMotion() || (descentArmed() && descentSkipped()),
  );
  const elapsed = descentArmed() ? descentElapsed() : 0;
  const [entered] = useState(() => virtualTime(elapsed, !!facts));
  const [beat, setBeat] = useState(() => beatAt(entered));
  const [waiting, setWaiting] = useState(elapsed >= SEARCH_END_MS);
  const [painted, setPainted] = useState(false);
  const low = useMemo(weakDevice, []);
  const outside = !still && beat !== "room" && beat !== "hold";
  const city = useMemo(
    () =>
      outside
        ? cityLights({
            count: lightCount(low),
            seed: CITY_SEED,
            placeKey: facts?.placeKey ?? null,
            districtKey: facts?.districtKey ?? null,
          })
        : null,
    [low, outside, facts?.placeKey, facts?.districtKey],
  );
  const counts = useMemo(() => (city ? searchCounts(city, POPULATION) : []), [city]);
  const view = useRef({ facts, city, counts });
  const renderer = useRef<ReturnType<typeof createRenderer> | null>(null);
  useLayoutEffect(() => {
    view.current = { facts, city, counts };
    if (city) renderer.current?.setCity(city, facts?.exterior ?? null);
  }, [facts, city, counts]);

  function skip(tap?: React.MouseEvent) {
    skipDescent(performance.now(), tap?.detail ? tap : undefined);
    setStill(true);
  }
  useEffect(() => {
    if (still) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const changed = () => {
      if (reduce?.matches) setStill(true);
    };
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return;
      if (!["Escape", "Enter", " "].includes(event.key)) return;
      event.preventDefault();
      if (!event.repeat) skip();
    };
    reduce?.addEventListener("change", changed);
    window.addEventListener("keydown", onKey);
    return () => {
      reduce?.removeEventListener("change", changed);
      window.removeEventListener("keydown", onKey);
    };
  }, [still]);

  useLayoutEffect(() => {
    if (still) {
      silenceDescentAudio();
      return;
    }
    const node = canvas.current,
      rainNode = weather.current;
    const cap = low ? 1.25 : 2;
    const sky = view.current.city;
    const draw = sky && node?.getContext("2d") ? createRenderer(node, sky, cap) : null;
    renderer.current = draw;
    if (sky) draw?.setCity(sky, view.current.facts?.exterior ?? null);
    const rain =
      draw && node && rainNode?.getContext("2d")
        ? createRain(rainNode, {
            source: node,
            weak: low,
            seed: RAIN_SEED,
            dprCap: cap,
          })
        : null;
    const resize = () => {
      draw?.resize();
      rain?.resize();
    };
    resize();
    window.addEventListener("resize", resize);
    const audio = acquireDescentAudio();
    let raf = 0;
    let previous = virtualTime(descentElapsed(), !!view.current.facts);
    let lastPaint = -Infinity;
    // The route can mount across a cut. Reconcile the very first frame
    // with the committed DOM, even if the clock already reached the hold.
    let shown: ReturnType<typeof beatAt> | undefined;
    let roof = false;
    let slow = false;
    const frame = (now: number) => {
      const real = descentElapsed(now);
      const { facts, counts } = view.current;
      const t = virtualTime(real, !!facts);
      const next = beatAt(t);
      if (next !== shown) {
        shown = next;
        setBeat(next);
      }
      if (!facts && !slow && real >= SEARCH_END_MS) {
        slow = true;
        setWaiting(true);
      }
      if (t < DIVE_END_MS && (now - lastPaint >= (low ? 31 : 15) || next !== beatAt(previous))) {
        lastPaint = now;
        const lit = draw?.draw(t) ?? false;
        if (roof !== lit) {
          roof = lit;
          setPainted(lit);
        }
        rain?.draw(t, now);
        if (count.current)
          count.current.textContent = format.format(populationAt(t, POPULATION, counts));
      }
      audio?.update(t, previous);
      if (previous < SEARCH_END_MS && t >= SEARCH_END_MS && t - SEARCH_END_MS < 250)
        haptic(LOCK_BUZZ);
      if (previous < DIVE_END_MS && t >= DIVE_END_MS && t - DIVE_END_MS < 250)
        audio?.inside(facts?.shelf?.value);
      previous = t;
      if (t < CHOICES_MS) raf = requestAnimationFrame(frame);
    };
    frame(performance.now());
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      rain?.dispose();
      renderer.current = null;
      releaseDescentAudio();
    };
  }, [low, still]);

  const arrived = still || beat === "hold";
  useLayoutEffect(() => {
    if (!arrived || !ready) return;
    if (!still) landDescentAudio();
    onDone?.();
  }, [arrived, ready, onDone, still]);

  const stage = still ? (facts ? "hold" : "city") : beat;
  const inside = stage === "room" || stage === "hold";
  const roof = stage === "roof" && painted;
  const status =
    !facts && (waiting || still)
      ? saving
        ? "Saving your character…"
        : "Opening your campaign…"
      : inside && !ready
        ? "Writing your opening…"
        : null;
  const who = facts?.name ?? "You";
  const address = facts?.placeName ?? facts?.districtName ?? "Home";
  const line = firstSentence(paragraph) ?? facts?.shelf?.says;
  // Continue the current cut when the route changes under it.
  const resume = (at: number) => ({ animationDelay: `${Math.min(0, at - entered)}ms` });
  return (
    <main
      className="descent"
      data-beat={stage}
      data-painted={roof || undefined}
      data-still={still || undefined}
      aria-label="Entering Night City"
    >
      <div className="dsc-world" aria-hidden>
        <div className="dsc-map" style={{ backgroundImage: `url("${MAP_PICTURE.src}")` }} />
        <canvas ref={canvas} className="dsc-city" />
        <canvas ref={weather} className="dsc-rain" />
        {facts && <LandingBackdrop facts={facts} />}
        <div className="dsc-shade" />
        {(stage === "pin" || stage === "roof") && facts?.placeKey && (
          <div className="dsc-signal">
            <span />
            <svg
              style={resume(ROOF_MS)}
              viewBox="0 0 64 64"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.15"
            >
              <path d="M1 13V1H13 M51 1H63V13 M63 51V63H51 M13 63H1V51" />
            </svg>
          </div>
        )}
        {facts?.portraitPath && <Photo path={facts.portraitPath} />}
      </div>
      <div
        className="dsc-type"
        key={stage === "hold" ? "room" : stage}
        style={resume(INK_AT[stage])}
        aria-hidden
      >
        {stage === "city" ? (
          <>
            <p className="dsc-label">
              Night City <span>/</span> Population
            </p>
            <h1>
              <span ref={count}>7,000,000</span>
            </h1>
          </>
        ) : inside ? (
          <>
            <p className="dsc-label">{address}</p>
            {line && <p className="dsc-line">{line}</p>}
          </>
        ) : (
          <>
            <p className="dsc-label">{facts?.districtName ?? "Night City"}</p>
            {stage === "roof" ? (
              <h1>{address}</h1>
            ) : (
              <>
                <h1 data-long={who.length > 10 || undefined}>{who}</h1>
                <p className="dsc-place">
                  {facts?.role && <em>{facts.role}</em>}
                  {address}
                </p>
              </>
            )}
          </>
        )}
      </div>
      <div className="dsc-controls">
        <p className="dsc-status" role="status">
          {status}
        </p>
        {!arrived && (
          <button
            type="button"
            className="dsc-skip"
            onClick={skip}
            aria-keyshortcuts="Escape Enter Space"
          >
            <kbd aria-hidden>Esc</kbd> Skip intro
            <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden>
              <path d="M1 1 10 7 1 13ZM11 1H13V13H11Z" />
            </svg>
          </button>
        )}
      </div>
    </main>
  );
}
