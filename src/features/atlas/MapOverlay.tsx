import { AudioLines, Cross, MapPin, Radio } from "lucide-react";
import type { Entry } from "./directory";
import type { RouteTrace } from "./itinerary";
import { isCloseup, routePath, mapPins, plot, type Plotted } from "./mapPins";
import type { Frame, View } from "./scene/camera";

function Mark({ pin }: { pin: Plotted }) {
  if (pin.kind === "clinic") return <Cross />;
  if (pin.kind === "signal") return <Radio />;
  if (pin.kind === "club") return <AudioLines />;
  if (pin.kind === "stop") return <strong>{pin.number}</strong>;
  if (pin.kind === "you") return <MapPin />;
  return <i />;
}

type OverlayProps = {
  frame: Frame;
  view: View;
  labels: boolean;
  entries: Map<string, Entry>;
  from: string;
  stops: string[];
  trace: RouteTrace;
  selected: Entry | undefined;
  visible: Set<string> | null;
  onPick: (key: string) => void;
};

export function MapOverlay({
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
    mapPins(entries, from, stops, trace, selected, visible, view, frame),
    view,
    frame,
    labels,
  );
  const line = isCloseup(selected, view, frame) ? "" : routePath(trace.points, view);
  return (
    <>
      <svg aria-hidden className="nc-route-line" width={frame.width} height={frame.height}>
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
      {pins.map((pin) => {
        const style = { left: pin.x, top: pin.y };
        const id = pin.kind + "-" + pin.key + "-" + (pin.number ?? "");
        const contents = (
          <>
            <Mark pin={pin} />
            <span hidden={!pin.text}>{pin.label}</span>
          </>
        );
        if (pin.kind === "landmark" || pin.kind === "crossing" || !entries.has(pin.key))
          return (
            <div key={id} aria-hidden className="nc-pin" data-kind={pin.kind} style={style}>
              {contents}
            </div>
          );
        const name = [pin.label, pin.hint, pin.kind === "district" ? "district" : null]
          .filter(Boolean)
          .join(" · ");
        return (
          <button
            key={id}
            type="button"
            style={style}
            className="nc-pin"
            data-kind={pin.kind}
            data-known={pin.known || undefined}
            aria-label={pin.kind === "you" ? "Your location" : "Inspect " + name}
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
