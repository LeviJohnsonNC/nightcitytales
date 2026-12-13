import { useId, useState } from "react";
import { Eye, ScanEye, ShieldAlert, Timer } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  type watchRisk,
  holdRefusal,
  laterThreats,
  TILE_METRES,
  tileOf,
  weaponProfile,
  type Arena,
  type CapabilitySnapshot,
  type HoldChoice,
  type Point,
  type WeaponCapability,
} from "@/engine";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { squaresOutline } from "../overlayModel";
import type { activeWatch } from "../heldAction";

type Danger = NonNullable<ReturnType<typeof activeWatch>>;

export function HoldButton({
  live,
  capability,
  weapon,
  enabled,
  onHold,
}: {
  live: LiveEncounter;
  capability: CapabilitySnapshot;
  weapon: WeaponCapability;
  enabled: boolean;
  onHold: (choice: HoldChoice) => void;
}) {
  const [open, setOpen] = useState(false);
  const targets = laterThreats(live.state);
  const [targetId, setTarget] = useState(targets[0]?.id ?? "");
  const [trigger, setTrigger] = useState<HoldChoice["trigger"]>("step");
  const reason = holdRefusal(live.state, capability, weapon.itemId, targetId);
  const held = Object.values(live.data).find((d) => d.held?.round === live.state.round)?.held;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="combat-hold"
          disabled={!enabled}
          title={reason ?? "Spend your Action on a later opponent’s turn"}
          aria-label={held ? "View held Action" : "Hold Action"}
        >
          <ScanEye />
          <span>
            {held ? "Held" : "Hold"}
            <small>{held ? "Armed" : reason ? "Why unavailable?" : "1 Action"}</small>
          </span>
        </button>
      </DialogTrigger>
      <DialogContent className="hold-dialog">
        <div className="hold-kicker">
          <Timer size={15} /> Round {live.state.round} · initiative
        </div>
        <DialogTitle>Hold Action</DialogTitle>
        {held ? (
          <DialogDescription>
            You’re waiting for {live.state.combatants[held.targetId]?.name} to{" "}
            {held.trigger === "closer" ? "move closer" : "move"}. One{" "}
            {weaponProfile(held.weaponId).name} attack from your final position. Your hold expires
            this round.
          </DialogDescription>
        ) : reason ? (
          <DialogDescription>
            {reason} Holding reserves one attack for a later turn in the same round.
          </DialogDescription>
        ) : (
          <>
            <DialogDescription>
              Spend your Action now. You can still move. When you end your turn, watch from your
              final square.
            </DialogDescription>
            <fieldset>
              <legend>Who to watch</legend>
              {targets.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  aria-pressed={c.id === targetId}
                  onClick={() => setTarget(c.id)}
                >
                  {c.name}
                  <small>Initiative {c.initiative}</small>
                </button>
              ))}
            </fieldset>
            <fieldset>
              <legend>When to react</legend>
              <button
                type="button"
                aria-pressed={trigger === "step"}
                onClick={() => setTrigger("step")}
              >
                First clear step<small>Any direction</small>
              </button>
              <button
                type="button"
                aria-pressed={trigger === "closer"}
                onClick={() => setTrigger("closer")}
              >
                Closes in<small>Closer than where they started</small>
              </button>
            </fieldset>
            <p className="hold-terms">
              One automatic {weapon.name} attack on the first qualifying step{" "}
              {weapon.melee ? "within reach" : "in range"} with a clear line. No Luck.{" "}
              {weapon.magazine !== null ? "One round spent only if triggered. " : ""}No opening by
              round’s end? The Action is lost.
            </p>
            <button
              type="button"
              className="hold-confirm"
              disabled={!enabled}
              onClick={() => {
                setOpen(false);
                onHold({ targetId, trigger, weaponId: weapon.itemId });
              }}
            >
              Hold for {live.state.combatants[targetId]?.name} · 1 Action
            </button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function HoldStrip({
  live,
  watch,
  risk,
  preview,
  onStopShort,
}: {
  live: LiveEncounter;
  watch: Danger | null;
  risk: ReturnType<typeof watchRisk>;
  preview: boolean;
  onStopShort: (() => void) | undefined;
}) {
  const held = Object.values(live.data).find((d) => d.held?.round === live.state.round)?.held;
  const crossing = risk?.step ?? -1;
  const office = live.sceneContext?.evidence;
  const rescue = live.sceneContext?.evacuation;
  return (
    <>
      {watch && (
        <div className="watch-row" data-crossing={crossing > 0}>
          <Dialog>
            <DialogTrigger asChild>
              <button className="watch-strip" data-crossing={crossing > 0} type="button">
                <ShieldAlert size={15} />
                <strong>{watch.actor.name}</strong>
                <span aria-live="polite">
                  {risk
                    ? `Reacts on step ${crossing} · ${risk.chance}% to hit you`
                    : preview
                      ? "Route avoids watch"
                      : `Watching ${watch.label} · this round`}
                </span>
                <u>Details</u>
              </button>
            </DialogTrigger>
            <DialogContent className="hold-dialog">
              <div className="hold-kicker">
                <Eye size={16} /> Enemy intent · Round {live.state.round}
              </div>
              <DialogTitle>
                {watch.actor.name} is watching {watch.label}
              </DialogTitle>
              <DialogDescription>
                They spent their Action to wait. The first striped square you enter with a clear
                line triggers one attack, even if you finish in cover. Standing still is safe from
                this reaction.
              </DialogDescription>
              {risk && (
                <p>
                  Step {risk.step} · DV{risk.dv} · {risk.chance}% to hit you with{" "}
                  {live.data[watch.actor.id]!.weaponName}.
                </p>
              )}
              <p className="hold-terms">
                Preview another route or wait until the next round.{" "}
                {office
                  ? "A successful distraction breaks the watch if this guard falls for it."
                  : rescue
                    ? "A successful false lead at the " + rescue.station + " breaks the watch."
                    : "You can also take the guard out of the fight."}
              </p>
            </DialogContent>
          </Dialog>
          {onStopShort && (
            <button
              type="button"
              className="watch-stop"
              onClick={onStopShort}
              title="Preview the last square before the reaction"
            >
              Stop short
            </button>
          )}
        </div>
      )}
      {held && (
        <div className="watch-strip own" role="status">
          <ScanEye size={15} />
          <strong>Held</strong>
          <span>
            {live.state.combatants[held.targetId]?.name} ·{" "}
            {held.trigger === "closer" ? "Closes in" : "First clear step"} · Round {held.round}
          </span>
        </div>
      )}
    </>
  );
}

/** Ground-only, pointer-transparent, in the same projection as the selectable route. */
export function WatchMap({
  watch,
  from,
  at,
  arena,
  project,
}: {
  watch: Danger;
  from: Point;
  at: Point | undefined;
  arena: Arena;
  project: (p: Point) => Point;
}) {
  const id = useId();
  const half = TILE_METRES / 2;
  const pair = (p: Point) => {
    const s = project(p);
    return s.x + "," + s.y;
  };
  const edges = squaresOutline(watch.zone.map((p) => tileOf(arena, p)));
  return (
    <g className="combat-watch-map" pointerEvents="none" aria-hidden="true">
      <defs>
        <pattern
          id={id}
          patternUnits="userSpaceOnUse"
          width="16"
          height="16"
          patternTransform="rotate(38)"
        >
          <rect width="16" height="16" fill="#a4073029" />
          <rect width="5" height="16" fill="#ff786baa" />
        </pattern>
      </defs>
      {watch.zone.map(({ x, y }) => (
        <polygon
          key={x + "," + y}
          points={[
            { x: x - half, y: y - half },
            { x: x + half, y: y - half },
            { x: x + half, y: y + half },
            { x: x - half, y: y + half },
          ]
            .map(pair)
            .join(" ")}
          fill={`url(#${id})`}
        />
      ))}
      <path
        d={edges.map(([a, b]) => "M" + pair(a) + "L" + pair(b)).join("")}
        stroke="#ff9985"
        fill="none"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
      {at && (
        <g className="combat-reaction-point" stroke="#ffb299" strokeWidth={3} fill="none">
          <path d={"M" + pair(from) + "L" + pair(at)} strokeDasharray="5 5" />
          <circle cx={project(at).x} cy={project(at).y} r={15} stroke="#240812" strokeWidth={8} />
          <circle cx={project(at).x} cy={project(at).y} r={15} />
        </g>
      )}
    </g>
  );
}
