import { coverStatuses, type Point } from "@/engine";
import {
  dispatchExitLabel,
  dispatchAudience,
  isStory,
  needsListener,
  caughtStory,
  alibiThrough,
  diversionBarrier,
  type DispatchPlan,
  type DispatchSituation,
} from "@/engine/dispatch";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { ShiftBadge } from "../ShiftCharacter";
import { shiftLook } from "../lastCallAppearance";

/** A small floor plan keeps the audience in sight while the modal covers
 * the board. A numbered diamond is a person, never a movement destination. */
export function DiversionPreview({
  live,
  room,
  plan,
}: {
  live: LiveEncounter;
  room: DispatchSituation;
  plan: DispatchPlan;
}) {
  const { arena, guards, layout, state, witness } = room;
  const { width, height } = arena.extent;
  const destination = plan.exit ? dispatchExitLabel(plan.exit) : null;
  const lure = destination
    ? layout.exits.find((e) => e.label === destination)?.squares
    : plan.move === "noise" || plan.move === "alibi"
      ? [room.at]
      : [];
  const observers = plan.move === "read" ? dispatchAudience(room, "handoff") : [];
  const carrier = state.handoff?.success && !state.escaped && witness;
  const people = guards.map((g) => {
    const actor = live.state.combatants[g.id]!;
    const data = live.data[g.id]!;
    const look = shiftLook(false, actor, data.key, live.sceneContext);
    const block = diversionBarrier(room, plan.move, g);
    const addressed = !plan.guard || g.name === plan.guard;
    const direct = isStory(plan.move);
    const selected = addressed && (!needsListener(plan.move) || !!plan.guard);
    const reason = (() => {
      if (plan.move === "sign") return "Will check your signature";
      if (plan.move === "read") {
        if (state.sign?.success) return "Knows you signed for it";
        if (block === "witness") return "Saw the handoff · tracking the courier";
        if (caughtStory(state, g.id)) return "Caught your lie · wary of another story";
        if (alibiThrough(state, room.round, g.id)) return "Watching you instead of the desk";
        if (state.handoff?.success || room.taken) return "Can still follow a decoy";
        return observers.includes(g) ? "Watching the exchange" : "Would miss the handoff from here";
      }
      if (direct && !addressed)
        return plan.move === "rift" ? "Partner · still acts" : "Not addressed";
      if (block === "sight") return "Can’t see the folder";
      if (block === "voice") return "Out of earshot · use the desk";
      if (block === "skeptical") return "Caught your earlier lie";
      if (block === "witness")
        return state.sign?.success
          ? "Knows you signed for it"
          : state.read?.success || data.dispatchResponded?.includes("handoff")
            ? "Saw the switch"
            : "Won’t take the bait";
      if (direct && !selected) return "Available to address";
      if (plan.move === "alibi") return "Will watch you · can still attack";
      if (plan.move === "rift") return "Will challenge their partner";
      return destination
        ? "Can be drawn to " + destination
        : plan.move === "lead"
          ? "Choose a destination"
          : "Can be drawn here";
    })();
    // Keep named numbers stable when an earlier guard leaves.
    const number = g.name.match(/\b(\d+)$/)?.[1];
    return { ...g, look, reason, eligible: selected && !block, number };
  });
  const pin = (point: Point) => `translate(${point.x} ${point.y})`;
  return (
    <div className="switch-audience" aria-label="Diversion preview">
      <svg viewBox={`-1 -1 ${width + 2} ${height + 2}`} aria-hidden="true">
        <rect width={width} height={height} fill="#0d1b27" stroke="#385365" strokeWidth=".3" />
        {arena.environment?.structures.map((s) => (
          <rect key={s.id} {...s.rect} fill="#4e6478" />
        ))}
        {coverStatuses(arena, room.cover)
          .filter((c) => !c.destroyed)
          .map((c) => (
            <rect key={c.piece.id} {...c.piece.rect} fill="#334452" />
          ))}
        {lure?.map((p) => (
          <g key={pin(p)} transform={pin(p)}>
            <circle r="1.6" stroke="#ff91d9" strokeWidth=".4" fill="#572e54" />
            <circle r=".6" fill="#ffb1e9" />
          </g>
        ))}
        <path transform={pin(room.at)} d="M-1 -1H1L0 1Z" fill="#65eee0" />
        {carrier && (
          <path
            transform={pin(carrier.position)}
            d="M-1.3 -1H0L.4 -.5H1.2V1H-1.3Z"
            fill="#ffdc72"
            stroke="#100e14"
            strokeWidth=".2"
          />
        )}
        {people.map((g) => (
          <g key={g.id} transform={pin(g.position)}>
            <path
              d="M0 -1.6L1.6 0L0 1.6L-1.6 0Z"
              fill={g.eligible ? "#ff9ade" : "#778594"}
              stroke="#07101a"
              strokeWidth=".25"
            />
            <text textAnchor="middle" fontSize="1.8" fontWeight="900" y=".62" fill="#0b0c16">
              {g.number ?? g.name.charAt(0)}
            </text>
          </g>
        ))}
      </svg>
      <div>
        {people.map((g) => (
          <div key={g.id} className="switch-person" data-eligible={g.eligible}>
            {g.look && (
              <span>
                <ShiftBadge look={g.look} />
              </span>
            )}
            <div>
              <b>{g.name}</b>
              <div>{g.reason}</div>
            </div>
          </div>
        ))}
        {carrier && <p>Original · {carrier.name}</p>}
        {state.escaped && <p>Original outside · {dispatchExitLabel(state.escaped.exit)}</p>}
      </div>
    </div>
  );
}
