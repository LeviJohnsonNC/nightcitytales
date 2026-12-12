import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { placeCallout, type CalloutPlacement } from "./calloutPlacement";
import { boxes } from "./useBoardAnchor";

export type CalloutTone = "move" | "shoot" | "blocked";

export function BattlefieldCallout({
  anchor,
  under,
  onDismiss,
  tone,
  title,
  lines,
  hint,
  onConfirm,
  dockMove,
  passThrough,
  children,
}: {
  anchor: { left: number; top: number } | null;
  /** Under the feet or the square: where it hangs when there is no room above. */
  under?: { left: number; top: number } | null;
  /** Steps back one level. Shown where there is no hover or Escape: on touch. */
  onDismiss?: (() => void) | undefined;
  tone: CalloutTone;
  title: string;
  /** Short facts, one per row: cost, cover, DV, range. */
  lines: string[];
  /** What committing would take. Omitted when there is nothing to commit. */
  hint?: string | undefined;
  onConfirm?: (() => void) | undefined;
  /** Keep ground and unit input available through a movement preview. */
  passThrough?: boolean;
  /** Compact layouts keep a dedicated confirm control when the readout is closed. */
  dockMove?: (() => void) | undefined;
  /** Anything extra — the Find Firing Position offer, for instance. */
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  // Kept inside the board and off the person it is about: above them, else under
  // their feet, else beside them (calloutPlacement.ts). Measured after layout.
  const [fit, setFit] = useState<CalloutPlacement | null>(null);
  // Expanding Roll details resizes the hint without changing React state.
  const visible = !!anchor;
  const [, remeasure] = useState(0);
  useLayoutEffect(() => {
    const host = ref.current?.offsetParent;
    const message = host?.querySelector(".combat-map-hint");
    if (!visible || !message || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => remeasure((n) => n + 1));
    observer.observe(message);
    return () => observer.disconnect();
  }, [visible]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- measures every render, settles in one pass
  useLayoutEffect(() => {
    const el = ref.current;
    const host = el?.parentElement?.querySelector<HTMLElement>(".combat-stage");
    if (!el || !host || !anchor) return;
    // A docked card has its own grid cell. Never measure or place it over the board.
    if (getComputedStyle(el).position !== "absolute") return;
    // Keep the entire later leg and its pickup label between the above/below
    // placements. On a phone the label can sit directly beneath this turn's stop.
    const [laterLeg] = boxes(host, ".combat-approach-overlay:has(.combat-later-path)", 6);
    const feet = under ?? anchor;
    const next = placeCallout(
      laterLeg ? { ...anchor, top: Math.min(anchor.top, laterLeg.top) } : anchor,
      laterLeg ? { ...feet, top: Math.max(feet.top, laterLeg.bottom) } : feet,
      { width: el.offsetWidth, height: el.offsetHeight },
      { width: host.clientWidth, height: host.clientHeight },
      // Reserve the printed pin rectangles, not the entire route or their leader lines.
      [
        ...boxes(
          host,
          ".combat-camera > *, .evac-pin, .dispatch-pin, [data-folder], .combat-map-hint, .combat-this-stop, .combat-frame-notice",
          6,
        ),
        ...boxes(host, "g.combat-unit[data-player] > rect", 6),
      ],
      [
        // the people standing on the board: the middle half of each hit area, the figure
        ...boxes(host, "g.combat-unit > rect", 0).map((b) => {
          const quarter = (b.right - b.left) / 4;
          return { ...b, left: b.left + quarter, right: b.right - quarter };
        }),
        // and what is printed over them: names, bars and the blocker's label
        ...boxes(host, "g.combat-marker, g.combat-blocker text, .combat-approach-overlay", 2),
        // the place caption: covered sooner than a person, but not when avoidable
        ...boxes(host, ".combat-map-caption", 4),
      ],
    );
    if (
      !fit ||
      fit.mode !== next.mode ||
      Math.abs(fit.left - next.left) > 0.5 ||
      Math.abs(fit.top - next.top) > 0.5
    )
      setFit(next);
  });
  if (!anchor) return null;
  const body = (
    <>
      <strong>{title}</strong>
      {lines.map((line) => (
        <span key={line}>{line}</span>
      ))}
      {hint && <em>{hint}</em>}
      {children}
    </>
  );
  return (
    <div
      ref={ref}
      data-placed={!!fit}
      className={`combat-callout is-${tone} is-${fit?.mode ?? "above"}${passThrough ? " is-pass-through" : ""}`}
      style={{
        left: `var(--card-x, ${fit?.left ?? anchor.left}px)`,
        top: `var(--card-y, ${fit?.top ?? anchor.top}px)`,
      }}
      // Keep interactive controls from selecting whatever lies beneath them.
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {onConfirm ? (
        <button
          type="button"
          className="combat-callout-act"
          onClick={(e) => {
            e.stopPropagation();
            onConfirm();
          }}
        >
          {body}
        </button>
      ) : (
        <div className="combat-callout-act is-static">{body}</div>
      )}
      {dockMove && (
        <button type="button" className="combat-confirm combat-dock-confirm" onClick={dockMove}>
          Confirm move
        </button>
      )}
      {onDismiss && (
        <button
          type="button"
          className="combat-callout-dismiss"
          aria-label="Dismiss"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss();
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}
