import { useState } from "react";
import { ArrowRight, Eye } from "lucide-react";
import { battlefieldFor, type Point } from "@/engine";
import {
  interventionPreview,
  protectionStops,
  type ProtectionChoice,
  type Voice,
} from "@/engine/intervention";
import { nervePreview, type Perception } from "@/engine/readNerve";
import type { ScenePlan } from "@/engine/scenePlan";
import type { ReachField } from "@/engine/grid";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import type { fieldReview } from "../fieldReview";
import { interventionStakes } from "../intervention";
import { gripWarning } from "../protectionRoutes";

export type RulingControls = {
  voice: Voice;
  perception: Perception;
  commit: (choice: ProtectionChoice | "appeal" | "nerve") => void;
};

type Ruling = ReturnType<typeof fieldReview>;
type Props = { live: LiveEncounter; controls: RulingControls; disabled: boolean };

export function ReadNerve({ live, controls, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const preview = nervePreview({ ...live, arena: battlefieldFor(live) }, controls.perception);
  if (!preview) return null;
  if (preview.locked) return <p className="protect-note">{preview.locked}</p>;
  if (!open)
    return (
      <button className="field-option" disabled={disabled} onClick={() => setOpen(true)}>
        Preview Read their nerve · 1 Action <Eye size={16} />
      </button>
    );
  const { percent, a, strongest, seen, reason } = preview;
  return (
    <section aria-label="Read their nerve" className="field-list">
      <b>Read their nerve · Human Perception</b>
      {strongest && (
        <>
          <div className="protect-score">
            <strong>{percent}%</strong>
            <span>
              EMP + Human Perception ({a.base})<br />
              vs {strongest.name} · Resolve ({strongest.defense.base})
            </span>
          </div>
          <p>In sight · {seen.map((c) => c.name).join(", ")}</p>
        </>
      )}
      <p>
        <b>Win</b> · Learn when each visible opponent would walk away on a Morale roll. Nobody is
        contacted or forced to leave.
      </p>
      <p>
        <b>Lose or tie</b> · Learn nothing. Either way, one attempt this fight. No Luck.
      </p>
      {gripWarning(live) && (
        <p className="protect-note">Spending your Action releases your grip.</p>
      )}
      {reason ? (
        <p className="protect-note">{reason}</p>
      ) : (
        <button
          className="field-confirm"
          disabled={disabled}
          onClick={() => controls.commit("nerve")}
        >
          Read their nerve · 1 Action
        </button>
      )}
    </section>
  );
}

export function DelayChoice({
  live,
  controls,
  disabled,
  delay,
  select,
  reach,
  move,
}: Props & {
  delay: NonNullable<Ruling["delay"]>;
  select: (selection: Pick<ScenePlan, "listener" | "approach" | "holdPosition">) => void;
  reach: ReachField | null;
  move: (at: Point) => void;
}) {
  const [open, setOpen] = useState(false);
  const target = delay.listener?.id ?? "";
  const method = delay.standstill ? "pause" : (delay.method ?? "persuasion");
  if (!open)
    return (
      <button className="field-option" disabled={disabled} onClick={() => setOpen(true)}>
        {delay.standstill ? "Preview a negotiated pause" : "Preview a diversion"}
        {delay.listener ? " · " + delay.listener.name : " for one listener"}{" "}
        <ArrowRight size={16} />
      </button>
    );
  const choice: ProtectionChoice = {
    personId: delay.personId,
    targetId: target,
    ...(method === "pause" ? { method: "persuasion", standstill: true } : { method }),
  };
  const field = { ...live, arena: battlefieldFor(live) };
  const check = target ? interventionPreview(field, controls.voice, choice) : undefined;
  const stop =
    check?.reason && !check.locked && reach
      ? protectionStops(field, reach, delay.personId, target).find((s) => s.clear || s.approach)
      : undefined;
  const stakes = interventionStakes(live, target);
  return (
    <section className="field-list" aria-label="One opponent">
      <b>Buy time · One opponent</b>
      {(!delay.listener || delay.guards.length > 1) && (
        <div className="field-buttons">
          {delay.guards.map((g) => (
            <button
              key={g.id}
              disabled={disabled}
              aria-pressed={target === g.id}
              onClick={() => select({ listener: g.name })}
            >
              {g.name}
            </button>
          ))}
        </div>
      )}
      <div className="field-buttons">
        <button
          disabled={disabled}
          aria-pressed={method === "acting"}
          onClick={() => select({ approach: "acting", holdPosition: false })}
        >
          Acting · Perform
        </button>
        <button
          disabled={disabled}
          aria-pressed={method === "persuasion"}
          onClick={() => select({ approach: "persuasion", holdPosition: false })}
        >
          Persuasion · Challenge
        </button>
        <button
          disabled={disabled}
          aria-pressed={method === "pause"}
          onClick={() => select({ approach: "persuasion", holdPosition: true })}
        >
          Persuasion · Pause
        </button>
      </div>
      {check ? (
        <>
          <div className="protect-score">
            <strong>{check.percent}%</strong>
            <span>
              COOL + {check.a.roll.skillLabel} ({check.a.base})<br />
              vs {check.target.name} · Resolve ({check.b.base})
            </span>
          </div>
          <p>
            <b>Win</b> · {check.target.name}{" "}
            {choice.standstill
              ? "holds position for their next activation. They can still block the way. No one else agrees to stop. No payment or exchange."
              : "spends their next activation responding where you called. You can move away."}
          </p>
          {stakes.watch && <p>Breaks the watch at {stakes.watch}.</p>}
          {stakes.intercept && <p>Stops the interception at {stakes.intercept}.</p>}
          <p>
            <b>Lose or tie</b> · Their plans stand. One attempt per opponent, shared with protective
            diversions. No Luck.
          </p>
          {gripWarning(live) && (
            <p className="protect-note">Moving or rolling releases your grip.</p>
          )}
          {check.reason ? (
            <p className="protect-note">{check.reason}</p>
          ) : (
            <button
              className="field-confirm"
              disabled={disabled}
              onClick={() => controls.commit(choice)}
            >
              {choice.standstill ? "Negotiate with" : "Distract"} {check.target.name} · 1 Action
            </button>
          )}
          {stop && (
            <button className="field-option" disabled={disabled} onClick={() => move(stop.at)}>
              Preview Move · {stop.cost} sq · {stop.clear ? "In reach" : "Closer, still short"}
            </button>
          )}
        </>
      ) : (
        <p>Choose the person you want to delay.</p>
      )}
    </section>
  );
}
