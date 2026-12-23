import { FileCheck2 } from "lucide-react";
import type { CSSProperties } from "react";
import type { Point } from "@/engine";
import type { PlaybackFrame } from "../combatPlayback";
import { acting } from "../combatBeat";
import { CombatPortrait } from "../CombatPortrait";
import type { BoardActor, Project } from "./boardTypes";
import "./reaction.css";

/** Kept under the moving marker ref. The ring, voice strokes and file
 * cross renderer changes together and never claim a second occupied tile. */
export function SpeakerMark({ color, top, ui }: { color: string; top: number; ui: number }) {
  return (
    <g className="combat-speaker" stroke={color} fill="none" pointerEvents="none">
      <ellipse className="speaker-pulse" rx={25 * ui} ry={11 * ui} strokeWidth={2 * ui} />
      <g transform={`translate(0,${-top}) scale(${ui})`} strokeWidth="2.5" strokeLinecap="round">
        <path d="M14 -8Q19 -4 14 0M20 -11Q28 -4 20 3" stroke="#09101c" strokeWidth="5" />
        <path d="M14 -8Q19 -4 14 0M20 -11Q28 -4 20 3" />
      </g>
    </g>
  );
}

export function ReactionShot({
  frame,
  actors,
  portrait,
}: {
  frame: PlaybackFrame;
  actors: BoardActor[];
  portrait?: string | null | undefined;
}) {
  const who = actors.find((a) => a.actor.id === frame.actorId);
  const player = actors.find((a) => a.actor.isPlayer);
  const beat = acting(frame);
  if (!who || !beat) return null;
  const { actor, look } = who;
  const color = beat.kind === "divert" ? "#ffa1e3" : (look?.color ?? "#70f6db");
  const returnFile = beat.kind === "recover" && player;
  return (
    <div
      data-beat={beat.kind}
      className="reaction"
      role="status"
      style={{ "--voice": color } as CSSProperties}
    >
      <div className="reaction-strip">
        <CombatPortrait
          of={actor.id}
          name={actor.name}
          hostile={actor.side === "hostile"}
          look={look}
          src={actor.isPlayer ? portrait : undefined}
        />
        {returnFile && (
          <div className="reaction-exchange">
            <FileCheck2 size={18} />
            <CombatPortrait
              of={player.actor.id}
              name={player.actor.name}
              look={player.look}
              src={portrait}
            />
          </div>
        )}
        <div className="reaction-copy">
          <div>
            <strong>{actor.isPlayer ? "You" : actor.name}</strong> <span>{beat.label}</span>
          </div>
          <p>{beat.speech ? "“" + beat.speech + "”" : frame.text}</p>
        </div>
      </div>
    </div>
  );
}

/** An echo of a move that just committed, never a predicted path through a
 * wall. Match the empty folder, original and radio colours in both views. */
export function ReactionTrail({
  frame,
  project,
  ui,
}: {
  frame: PlaybackFrame;
  project: Project;
  ui: number;
}) {
  const kind = acting(frame)?.kind;
  if (
    frame.kind !== "move" ||
    !frame.path ||
    frame.path.length < 2 ||
    (kind !== "divert" && kind !== "carry" && kind !== "intercept")
  )
    return null;
  const points = frame.path.map(project);
  const end = points.at(-1)!;
  const line = points.map((p) => p.x + "," + p.y).join(" ");
  const color = kind === "carry" ? "#ffdf7a" : kind === "divert" ? "#ff9add" : "#ff8266";
  return (
    <g
      data-response-route={kind}
      pointerEvents="none"
      aria-hidden="true"
      strokeLinejoin="round"
      fill="none"
    >
      <polyline points={line} stroke="#061426" strokeWidth={5 * ui} opacity=".76" />
      <polyline points={line} stroke={color} strokeWidth={1.8 * ui} />
      <polyline
        className="reaction-trail"
        points={line}
        pathLength="100"
        stroke={color}
        strokeDasharray="4 8"
        strokeWidth={4 * ui}
      />
      <path
        transform={`translate(${end.x} ${end.y}) scale(${ui})`}
        d="M-11 0L0 -6L11 0L0 6Z"
        fill="#081627"
        stroke={color}
        strokeWidth="2"
      />
    </g>
  );
}
