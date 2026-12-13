import type { Point } from "@/engine";
import { MARKER, type Marker } from "./actorMarkers";
import type { ShiftLook } from "./lastCallAppearance";

/**
 * One person's marker, drawn in screen pixels: `ui` is one screen pixel in scene
 * units, so everything inside is the same size at every camera zoom. `at` is the
 * top of the head in scene units; `shift` is how far `layoutMarkers` moved the box
 * (screen pixels) to keep it on screen and clear of another, with a thin leader
 * back to the head when it moved far.
 */
export function ActorMarker({
  marker,
  look,
  lure,
  standingDown,
  reaction,
  color,
  at,
  shift,
  ui,
}: {
  marker: Marker;
  look?: ShiftLook | undefined;
  lure?: string | undefined;
  standingDown?: boolean;
  reaction?: string | undefined;
  color: string;
  at: Point;
  shift: { dx: number; dy: number };
  ui: number;
}) {
  const G = MARKER.glyph;
  const barTop = -(G + MARKER.gap + MARKER.barHeight);
  const textBase = (marker.bar ? barTop : -G) - MARKER.gap - 1;
  const quiet = marker.role === "bystander" || marker.role === "out";
  return (
    <g
      className={`combat-marker is-${marker.role} ${marker.detail ? "has-detail" : ""}`}
      transform={`translate(${at.x + shift.dx * ui},${at.y + shift.dy * ui}) scale(${ui})`}
      opacity={quiet && !marker.detail && marker.glyph !== "check" ? 0.75 : 1}
    >
      {Math.hypot(shift.dx, shift.dy) > 6 && (
        <line
          x1={0}
          y1={0}
          x2={-shift.dx}
          y2={-shift.dy}
          stroke={color}
          strokeOpacity={0.45}
          strokeWidth={1}
        />
      )}
      <g stroke="#061118" strokeWidth={1.4} strokeLinejoin="round">
        {marker.glyph === "check" && (
          <path d="M-6 -5L-2 -1L6 -10" fill="none" stroke="#73ffe1" strokeWidth={3} />
        )}
        {marker.glyph === "caret" && <path d={`M-6 ${-G - 2}H6L0 -1Z`} fill={color} />}
        {marker.glyph === "diamond" && look?.id === "enforcer" && (
          <path d="M-11 -8L-6 -6L-3 -1L-10 -4ZM11 -8L6 -6L3 -1L10 -4Z" fill={look.color} />
        )}
        {marker.glyph === "diamond" && look?.id === "lookout" && (
          <path d="M-10 -4Q0 -13 10 -4Q0 5 -10 -4Z" fill="#fff1dc" />
        )}
        {marker.glyph === "diamond" && look?.id === "arc" && (
          <path d="M-11 0Q-11 -9 0 -8Q11 -9 11 0L7 -2Q0 -8 -7 -2Z" fill="#fff6dc" />
        )}
        {marker.glyph === "diamond" && look?.id === "cross" && (
          <path
            d="M-11 -8L-6 -4L-11 0L-5 -1L0 -4L-5 -7ZM11 -8L6 -4L11 0L5 -1L0 -4L5 -7Z"
            fill={look.color}
          />
        )}
        {marker.glyph === "diamond" && look?.id === "crest" && (
          <path
            d="M-12 -2L-7 -8L-4 -6L-6 -2ZM-5 -2L-1 -8H3L0 -2ZM3 -2L7 -8H12L8 -2Z"
            fill={look.color}
          />
        )}
        {marker.glyph === "diamond" && (
          <path d={`M0 ${-G - 1}L4.5 ${-G / 2 - 0.5}L0 0L-4.5 ${-G / 2 - 0.5}Z`} fill={color} />
        )}
        {marker.glyph === "disc" && <circle cy={-G / 2} r={3.4} fill={color} />}
        {marker.glyph === "ring" && (
          <circle cy={-G / 2} r={3} fill="none" stroke={color} strokeWidth={1.5} />
        )}
        {marker.glyph === "cross" && (
          <path d={`M-4 ${-G}L4 0M4 ${-G}L-4 0`} stroke={color} strokeWidth={2} />
        )}
        {lure && (
          <g data-diverted={lure}>
            <title>Diverted toward {lure}</title>
            <path
              d="M-12 -8Q-16 -4 -12 0M12 -8Q16 -4 12 0"
              stroke="#061118"
              strokeWidth="4"
              fill="none"
            />
            <path
              d="M-12 -8Q-16 -4 -12 0M12 -8Q16 -4 12 0"
              stroke="#ff95e3"
              strokeWidth="2"
              fill="none"
            />
          </g>
        )}
        {reaction && !standingDown && !lure && (
          <g data-reaction={reaction} transform="translate(15 -7) scale(1.26)">
            <title>{reaction}</title>
            <path d="M-6 -6H7V4H0L-4 8V4H-6Z" fill="#ffe0a3" stroke="#0a131b" strokeWidth="1.5" />
            <path d="M-3 -1H-1M0 -1H2M3 -1H5" stroke="#112132" strokeWidth="2" />
          </g>
        )}
        {standingDown && (
          <g>
            <title>Standing down on their turn</title>
            <path d="M-10 -8H-7V0H-10ZM7 -8H10V0H7Z" fill="#96fff3" />
          </g>
        )}
      </g>
      {marker.bar && (
        <g>
          <rect
            x={-marker.bar.width / 2 - 1}
            y={barTop - 1}
            width={marker.bar.width + 2}
            height={MARKER.barHeight + 2}
            rx={1.5}
            fill="#061118"
            fillOpacity={0.85}
          />
          <rect
            x={-marker.bar.width / 2}
            y={barTop}
            width={marker.bar.width * marker.bar.fraction}
            height={MARKER.barHeight}
            rx={1}
            fill={color}
          />
        </g>
      )}
      {marker.name && (
        <text y={textBase} textAnchor="middle" className="combat-marker-label">
          <tspan fill="#e6efec">{marker.name}</tspan>
          {marker.hp && (
            <tspan fill={color} dx={MARKER.charWidth}>
              {marker.hp}
            </tspan>
          )}
        </text>
      )}
      {marker.status && (
        <text
          y={marker.name ? textBase - MARKER.lineHeight : textBase}
          textAnchor="middle"
          className="combat-marker-label is-status"
          fill={color}
        >
          {marker.status}
        </text>
      )}
    </g>
  );
}
