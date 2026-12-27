import { AudioLines, Cross, MapPin, Radio } from "lucide-react";
import type { Entry } from "./directory";
import type { ActiveLayers } from "./mapLayers";
import { layerIcons, layerColor, layerGlyph } from "./layerStyle";
import type { RouteTrace } from "./itinerary";
import { isCloseup, routePath, mapPins, plot, type Plotted } from "./mapPins";
import { showpiece } from "./scene/landmarks";
import type { Frame, View } from "./scene/camera";

function Mark({ pin }: { pin: Plotted }) {
  if (pin.note) {
    const Glyph = layerGlyph(pin.note);
    return <Glyph aria-hidden />;
  }
  if (pin.kind === "clinic") return <Cross />;
  if (pin.kind === "signal") return <Radio />;
  if (pin.kind === "club") return <AudioLines />;
  if (pin.kind === "stop") return <strong>{pin.number}</strong>;
  if (pin.kind === "you") return <MapPin />;
  return <i />;
}

type OverlayProps = {
  overlay: ActiveLayers | null;
  frame: Frame;
  view: View;
  labels: boolean;
  entries: Map<string, Entry>;
  from: string;
  stops: string[];
  trace: RouteTrace;
  selected: Entry | undefined;
  visible: Map<string, number | null> | null;
  onPick: (key: string) => void;
};

/** A raised address plate points at the exact ground projection. Make its
 * footprint respond to the angle of the camera rather than covering the whole
 * block with a flat pin. The directory still holds the interactive address. */
function AddressPlate({
  entry,
  view,
  frame,
  stop,
}: {
  entry: Entry;
  view: View;
  frame: Frame;
  stop: number;
}) {
  const { x, y, depth } = view.project(entry.point);
  if (depth <= 0) return null;
  const radius = Math.min(86, Math.max(32, (frame.height * view.f * 0.072) / depth));
  const lift = Math.min(radius * view.back[1] + 38, frame.height * 0.24);
  return (
    <div aria-hidden className="nc-plate" style={{ left: x, top: y }}>
      <svg
        viewBox="-100 -100 200 200"
        preserveAspectRatio="none"
        style={{ width: radius * 2.4, height: radius * 2.4 * view.back[1] }}
      >
        <circle r="77" strokeWidth="2" />
        <circle r="70" strokeDasharray="2 5" />
        <circle r="91" strokeDasharray="21 122" strokeWidth="3" />
        <circle r="12" fill="currentColor" />
      </svg>
      <i style={{ height: lift }} />
      <div style={{ bottom: lift }}>
        <b>{entry.key}</b>
        <span>{entry.name}</span>
        {stop > 0 && <em>{String(stop).padStart(2, "0")}</em>}
      </div>
    </div>
  );
}

export function MapOverlay({
  overlay,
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
}: OverlayProps) {
  const pins = plot(
    mapPins(entries, from, stops, trace, selected, visible, view, frame, overlay),
    view,
    frame,
    labels,
  );
  const closeup = isCloseup(selected, view, frame);
  const line = closeup ? "" : routePath(trace.points, view);
  return (
    <>
      <svg
        aria-hidden
        className="nc-route-line"
        data-suggestion={trace.suggestion}
        width={frame.width}
        height={frame.height}
      >
        {line && (
          <>
            <path d={line} className="nc-route-edge" />
            <path d={line} className="nc-route-light" />
            <path d={line} className="nc-route-ticks" />
          </>
        )}
        {pins
          .filter((p) => p.dx || p.dy)
          .map((p) => (
            <line
              key={p.kind + p.key + p.number}
              x1={p.x - p.dx}
              x2={p.x}
              y1={p.y - p.dy}
              y2={p.y}
            />
          ))}
      </svg>
      {closeup && labels && selected && !showpiece(selected.key) && (
        <AddressPlate
          entry={selected}
          view={view}
          frame={frame}
          stop={stops.indexOf(selected.key) + 1}
        />
      )}
      {pins.map((pin) => {
        const style = {
          left: pin.x,
          top: pin.y,
          color: pin.note ? layerColor(pin.note, entries.get(pin.key)!) : undefined,
        };
        const id = pin.kind + "-" + pin.key + "-" + (pin.number ?? "");
        const Also = pin.also && layerIcons[pin.also];
        const contents = (
          <>
            <Mark pin={pin} />
            {Also && (
              <b className="nc-shared" data-layer={pin.also}>
                <Also aria-hidden />
              </b>
            )}
            <span hidden={!pin.text}>
              {pin.minutes !== undefined && <b>{pin.minutes}m</b>}
              {pin.label}
            </span>
          </>
        );
        if (pin.kind === "landmark" || pin.kind === "crossing" || !entries.has(pin.key))
          return (
            <div key={id} aria-hidden className="nc-pin" data-kind={pin.kind} style={style}>
              {contents}
            </div>
          );
        const name = [
          pin.label,
          pin.hint,
          pin.kind === "district" ? "district" : null,
          pin.minutes !== undefined ? pin.minutes + " min" : null,
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <button
            key={id}
            type="button"
            style={style}
            className="nc-pin"
            data-kind={pin.kind}
            data-layer={pin.note?.layer}
            data-known={pin.known || undefined}
            aria-label={pin.kind === "you" ? "Your location" : "Inspect " + name}
            aria-description={pin.kind === "you" ? pin.hint : undefined}
            title={name}
            onClick={() => onPick(pin.key)}
          >
            {contents}
          </button>
        );
      })}
    </>
  );
}
