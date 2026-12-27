import { useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Building2,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Minus,
  Orbit,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Route,
  Scan,
  Locate,
} from "lucide-react";
import type { Entry } from "./directory";
import type { RouteTrace } from "./itinerary";
import { MAP_PICTURE } from "./mapWarp";
import type { ActiveLayers } from "./mapLayers";
import { SecuritySurface } from "./SecuritySurface";
import { isCloseup } from "./mapPins";
import { showpiece } from "./scene/landmarks";
import { MapOverlay } from "./MapOverlay";
import { MapPreferences } from "./MapPreferences";
import type { useMapSettings } from "./mapSettings";
import { TravelFilm } from "./TravelFilm";
import type { Journey } from "./journey";
import { MAP_HEIGHT, MAP_WIDTH, type View } from "./scene/camera";
import type { Focus } from "./scene/framing";
import { ReliefLayer } from "./scene/ReliefLayer";
import { useMapCamera } from "./scene/useMapCamera";

const MAP_MUTE = "saturate(0.8) brightness(0.9)";
type Props = {
  overlay: ActiveLayers | null;
  focus: Focus;
  onFocus: (focus: Focus) => void;
  frameResults: (() => void) | undefined;
  from: string;
  minute: number;
  entries: Map<string, Entry>;
  stops: string[];
  trace: RouteTrace;
  selected: Entry | undefined;
  visible: Map<string, number | null> | null;
  onPick: (key: string) => void;
  flat: boolean;
  onFlat: (flat: boolean) => void;
  onFailure: () => void;
  settings: ReturnType<typeof useMapSettings>;
  journey: Journey | null;
  onSkip: () => void;
  animate: boolean;
  onPause: () => void;
  expanded: boolean;
  onExpand: () => void;
};

export function MapViewport({
  overlay,
  focus,
  onFocus,
  frameResults,
  from,
  minute,
  entries,
  stops,
  trace,
  selected,
  visible,
  onPick,
  flat,
  onFlat,
  onFailure,
  settings,
  journey,
  onSkip,
  animate,
  onPause,
  expanded,
  onExpand,
}: Props) {
  const [labels, setLabels] = useState(true);
  const [failed, setFailed] = useState(false);
  const [rotate, setRotate] = useState(false);
  const { surface, frame, view, camera, zoom, orbit } = useMapCamera(
    focus,
    from,
    flat,
    animate,
    !!journey,
  );
  const paint = useRef<(() => View) | null>(null);
  const paper = useRef<HTMLImageElement>(null);
  const districts = useMemo(() => {
    if (!overlay?.active.includes("security") || !visible) return null;
    return new Set(Array.from(visible.keys(), (key) => entries.get(key)!.district.key));
  }, [entries, visible, overlay]);
  const corner = view?.project({ x: -MAP_WIDTH / 2, z: -MAP_HEIGHT / 2 });
  const far = view?.project({ x: MAP_WIDTH / 2, z: MAP_HEIGHT / 2 });
  return (
    <div className="nc-viewport">
      <div
        className="nc-surface"
        ref={surface}
        onContextMenu={(e) => e.preventDefault()}
        tabIndex={journey ? -1 : 0}
        role="region"
        aria-label="Night City map"
        aria-describedby={journey ? undefined : "nc-camera-instructions"}
      >
        {flat && corner && far && (
          <img
            draggable={false}
            src={MAP_PICTURE.src}
            alt=""
            ref={paper}
            className="nc-paper"
            style={{
              filter: MAP_MUTE,
              ...(journey
                ? {
                    left: 0,
                    top: 0,
                    width: 1024,
                    height: 1024,
                    transformOrigin: "0 0",
                  }
                : {
                    left: corner.x,
                    top: corner.y,
                    width: far.x - corner.x,
                    height: far.y - corner.y,
                  }),
            }}
          />
        )}
        {!flat && view && (
          <ReliefLayer
            view={journey ? () => paint.current?.() ?? view : view}
            driving={!!journey}
            quality={settings.options.quality}
            frame={frame}
            minute={journey?.leg.arrival.minute ?? minute}
            district={journey?.district.key ?? selected?.district.key}
            address={
              !journey && selected && isCloseup(selected, view, frame) && !showpiece(selected.key)
                ? selected.point
                : undefined
            }
            animate={animate}
            onFailure={() => {
              setFailed(true);
              onFailure();
            }}
          />
        )}
        {!journey && view && districts && (
          <SecuritySurface view={view} frame={frame} districts={districts} />
        )}
        {!journey && view && (
          <MapOverlay
            {...{
              frame,
              view,
              labels,
              entries,
              from,
              stops,
              trace,
              selected,
              visible,
              onPick,
              overlay,
            }}
          />
        )}
      </div>
      {journey ? (
        view && <TravelFilm {...{ journey, frame, paint, paper, onSkip }} />
      ) : (
        <>
          <div className="nc-modes nc-dock">
            <button
              aria-pressed={!flat}
              onClick={() => {
                setFailed(false);
                onFlat(false);
              }}
            >
              3D
            </button>
            <button aria-pressed={flat} onClick={() => onFlat(true)}>
              2D
            </button>
            <button
              aria-label={labels ? "Hide labels" : "Show labels"}
              title={labels ? "Hide labels" : "Show labels"}
              onClick={() => setLabels(!labels)}
            >
              {labels ? <Eye /> : <EyeOff />}
            </button>
            <MapPreferences {...{ settings, animate }} />
            <button
              title={animate ? "Pause motion" : "Enable motion"}
              aria-label={animate ? "Pause motion" : "Enable motion"}
              onClick={onPause}
            >
              {animate ? <Pause /> : <Play />}
            </button>
          </div>
          <button
            className="nc-expand nc-dock"
            onClick={onExpand}
            aria-label={expanded ? "Show directory" : "Expand map"}
            title={expanded ? "Show directory" : "Expand map"}
          >
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </button>
          {failed && (
            <div role="status" className="nc-fallback">
              3D unavailable · Using 2D
            </div>
          )}
          <div className="nc-tools">
            {!flat && (
              <div className="nc-dock">
                <button
                  aria-label="Orbit and tilt"
                  title="Orbit and tilt"
                  aria-expanded={rotate}
                  onClick={() => setRotate(!rotate)}
                >
                  <Compass style={{ transform: "rotate(" + camera.az + "deg)" }} />
                </button>
                {rotate && (
                  <div className="nc-rotate nc-dock">
                    <button title="Orbit left" aria-label="Orbit left" onClick={() => orbit(-25)}>
                      <RotateCcw />
                    </button>
                    <button title="Orbit right" aria-label="Orbit right" onClick={() => orbit(25)}>
                      <RotateCw />
                    </button>
                    <button title="Tilt up" aria-label="Tilt up" onClick={() => orbit(0, 12)}>
                      <ArrowUp />
                    </button>
                    <button title="Tilt down" aria-label="Tilt down" onClick={() => orbit(0, -12)}>
                      <ArrowDown />
                    </button>
                    <button
                      title="Face north"
                      aria-label="Face north"
                      onClick={() => orbit(-camera.az)}
                    >
                      <Orbit />
                    </button>
                  </div>
                )}
              </div>
            )}
            <div className="nc-dock nc-zoom">
              <button title="Zoom in" aria-label="Zoom in" onClick={() => zoom(0.71)}>
                <Plus />
              </button>
              <button title="Zoom out" aria-label="Zoom out" onClick={() => zoom(1.4085)}>
                <Minus />
              </button>
            </div>
          </div>
          <div className="nc-shots nc-dock">
            <button onClick={() => onFocus({ kind: "city" })} aria-label="Whole city">
              <Scan />
              City
            </button>
            <button onClick={() => onFocus({ kind: "here" })} aria-label="Centre on me">
              <Crosshair />
              Here
            </button>
            {frameResults && (
              <button onClick={frameResults} aria-label="Fit search results">
                <Locate />
                Results
              </button>
            )}
            {selected && (
              <button
                onClick={() =>
                  onFocus({ kind: selected.isDistrict ? "district" : "place", key: selected.key })
                }
              >
                <Building2 />
                {selected.isDistrict ? "District" : "Venue"}
              </button>
            )}
            {trace.points.length > 1 && (
              <button onClick={() => onFocus({ kind: "route", points: trace.points })}>
                <Route />
                Route
              </button>
            )}
          </div>
          <p id="nc-camera-instructions" className="nc-hints">
            Drag to pan · {flat ? "" : "Shift + drag to orbit · "}Scroll to zoom
            <span className="sr-only">
              . Arrow keys to pan, Shift and arrows to orbit and tilt. Plus and minus zoom. Home
              centers your position. Use the directory for every address.
            </span>
          </p>
        </>
      )}
    </div>
  );
}
