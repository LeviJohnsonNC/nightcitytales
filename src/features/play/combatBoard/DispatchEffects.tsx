import { useId, useLayoutEffect, useRef } from "react";
import type { Point } from "@/engine";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { interiorThresholds } from "../courtyard/interiorThresholds";
import { officeLights } from "../courtyard/officeFinish";
import { dispatchCues, type DispatchFile } from "../dispatchCues";
import type { Project } from "./boardTypes";
import "./dispatchEffects.css";

const names = {
  original: "Signed file",
  sleeve: "Signed file in a plain sleeve",
  empty: "Empty folder",
};

/** A filled jacket, plain sleeve and dashed empty folder remain distinct
 * without colour. The outer group rides the actor's movement ref. */
function Folder({ file }: { file: DispatchFile }) {
  return (
    <g data-folder={file} aria-label={names[file]} role="img" strokeLinejoin="round">
      <title>{names[file]}</title>
      <path d="M-10 -7H-3L0 -5H9V7H-10Z" stroke="#071020" strokeWidth={3} fill="#081224" />
      {file === "sleeve" ? (
        <>
          <path d="M-10 -6H9V7H-10Z" fill="#abb9e1" />
          <path d="M-10 -5L0 2L9 -5" fill="#f1f4ff" stroke="#445482" strokeWidth="1.6" />
          <path d="M-3 3H2" stroke="#36405c" strokeWidth="2" />
        </>
      ) : file === "original" ? (
        <>
          <path d="M-10 -7H-3L0 -5H9V7H-10Z" fill="#cd7928" />
          <path d="M-7 -4L5 -7L7 0L-6 2Z" fill="#fffddd" />
          <path d="M-8 -1H11L9 7H-10Z" fill="#ffdb66" stroke="#442014" strokeWidth="1" />
          <path d="M1 1H6L5 5H0Z" fill="#90421b" />
        </>
      ) : (
        <path
          d="M-10 -7H-3L0 -5H9V7H-10ZM-9 -1H9"
          fill="none"
          stroke="#ff95e3"
          strokeWidth={2}
          strokeDasharray="4 2"
        />
      )}
    </g>
  );
}

export function DispatchFileBadge({
  file,
  desk,
  foot,
  ui,
}: {
  file: DispatchFile | undefined;
  desk: Point | null;
  foot: Point;
  ui: number;
}) {
  const badge = useRef<SVGGElement>(null);
  // Only a new transfer gets a flight. Opening a saved fight, panning the
  // camera or changing renderers must not replay it.
  const previous = useRef(file);
  useLayoutEffect(() => {
    const changed = previous.current !== file;
    previous.current = file;
    if (
      !changed ||
      !file ||
      !desk ||
      !badge.current?.animate ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const dx = file === "empty" ? -14 : (desk.x - foot.x) / ui - 16;
    const dy = file === "empty" ? 0 : (desk.y - foot.y) / ui - 4;
    badge.current.animate(
      [
        { transform: `translate(${dx}px,${dy}px) rotate(-12deg)` },
        { transform: `translate(${dx / 2}px,${dy / 2 - 20}px) rotate(8deg) scale(1.23)` },
        { transform: "none" },
      ],
      { duration: 450, easing: "ease-out" },
    );
  }, [file, desk, foot, ui]);
  return file ? (
    <g transform={`scale(${ui}) translate(16,-13)`}>
      <g ref={badge}>
        <Folder file={file} />
      </g>
    </g>
  ) : null;
}

/** Project the slats between the saved jambs. Never put another hit area
 * over the actual door control or over a square on either side. */
function Shutter({ posts, closed }: { posts: Point[]; closed: boolean }) {
  const a = posts[0]!,
    b = posts[1]!;
  const light = closed ? "#ff7845" : "#68ffe3";
  return (
    <g
      data-shutter={closed ? "closed" : "open"}
      transform={`matrix(${(b.x - a.x) / 100} ${(b.y - a.y) / 100} 0 1 ${a.x} ${a.y})`}
    >
      <path d="M0 0H100" stroke={light} strokeOpacity=".25" strokeWidth="10" />
      <path d="M0 0H100" stroke={light} strokeWidth="2" />
      <g className="dispatch-slats">
        <path d="M0 -29H100V-1H0Z" fill="#142330" stroke="#060c19" strokeWidth="2" />
        <path d="M2 -26H98M2 -20H98M2 -14H98M2 -8H98" stroke="#6a7a83" strokeWidth="3" />
        <path d="M2 -25H98M2 -19H98M2 -13H98M2 -7H98" stroke="#344457" strokeWidth="2" />
        <path d="M1 -24H99" stroke="#ff5434" strokeWidth="8" strokeOpacity=".32" />
        <path d="M1 -24H99" stroke="#ffaf60" strokeWidth="2" />
        <path d="M0 -4H100" stroke="#ffac56" strokeWidth="4" strokeDasharray="6 6" />
        <path d="M41 -23H59V-10H41Z" fill="#1b2034" />
        <path d="M45 -20L55 -13M55 -20L45 -13" stroke="#ff856b" strokeWidth="2.5" />
      </g>
      <path d="M0 -26V0M100 -26V0" stroke={light} strokeWidth="3" />
    </g>
  );
}

export function DispatchEffects({
  live,
  project,
  ui,
  scenic,
}: {
  live: LiveEncounter;
  project: Project;
  ui: number;
  scenic: boolean;
}) {
  const id = useId();
  const cues = dispatchCues(live);
  const arena = live.layout?.arena;
  if (!cues || !arena?.environment) return null;
  const door = interiorThresholds(arena).find((t) => t.id === cues.door);
  const desk = cues.desk && project(cues.desk);
  const signals = new Map([...cues.diverted.values()].map((lure) => [lure.label, lure]));
  return (
    <g data-dispatch-power={cues.blackout ? "backup" : "normal"} pointerEvents="none">
      {cues.blackout && !scenic && (
        <g aria-hidden="true">
          <defs>
            <radialGradient id={id}>
              <stop stopColor="#ff5167" stopOpacity=".38" />
              <stop offset="1" stopColor="#e42345" stopOpacity="0" />
            </radialGradient>
          </defs>
          {officeLights(arena.environment).map((light) => {
            const p = project(light.centre);
            return (
              <ellipse
                key={light.id}
                cx={p.x}
                cy={p.y}
                rx={light.radius * 14}
                ry={light.radius * 8}
                fill={`url(#${id})`}
              />
            );
          })}
        </g>
      )}
      {door && <Shutter posts={door.posts.map(project)} closed={cues.closed} />}
      {desk && (
        <g transform={`translate(${desk.x},${desk.y}) scale(${ui}) translate(0,-18)`}>
          {cues.sleeved && <Folder file="sleeve" />}
        </g>
      )}
      {[...signals.values()].map((lure) => {
        const p = project(lure.at);
        return (
          <g
            key={lure.label}
            data-lure={lure.move}
            transform={`translate(${p.x},${p.y}) scale(${ui})`}
            fill="none"
            strokeLinecap="round"
          >
            <title>Diversion at {lure.label}</title>
            <path d="M-16 -6Q-30 0 -16 6M16 -6Q30 0 16 6" stroke="#111020" strokeWidth={4} />
            <path d="M-16 -6Q-30 0 -16 6M16 -6Q30 0 16 6" stroke="#ff95e3" strokeWidth={2} />
            <path
              className="dispatch-wave"
              d="M-22 -10Q-44 0 -22 10M22 -10Q44 0 22 10"
              stroke="#ff95e3"
              strokeWidth={2}
            />
          </g>
        );
      })}
    </g>
  );
}
