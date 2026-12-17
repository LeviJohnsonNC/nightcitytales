import { ArrowRight, Eye } from "lucide-react";
import { battlefieldFor, type Point } from "@/engine";
import { interventionPreview, type Voice } from "@/engine/intervention";
import { observationPreview, socialPosition } from "@/engine/socialAttempt";
import type { SocialChoice } from "../socialOffer";
import { nervePreview, type Perception } from "@/engine/readNerve";
import type { ScenePlan } from "@/engine/scenePlan";
import type { ReachField } from "@/engine/grid";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { delayChoice, type fieldReview } from "../fieldReview";
import { type RulingChoice, interventionStakes } from "../intervention";
import { gripWarning } from "../protectionRoutes";

export type RulingControls = {
  voice: Voice;
  perception: Perception;
  commit: (choice: RulingChoice) => void;
};

type Ruling = ReturnType<typeof fieldReview>;
type Props = {
  live: LiveEncounter;
  controls: RulingControls;
  disabled: boolean;
  open: boolean;
  expand: () => void;
};

export function ReadNerve({ live, controls, disabled, open, expand }: Props) {
  const preview = nervePreview({ ...live, arena: battlefieldFor(live) }, controls.perception);
  if (!preview) return null;
  if (preview.locked) return <p className="protect-note">{preview.locked}</p>;
  if (!open)
    return (
      <button className="field-option" disabled={disabled} onClick={expand}>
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
  open,
  expand,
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
  const choice = delayChoice(delay);
  const target = choice.targetId;
  const method = choice.standstill ? "pause" : choice.method;
  if (delay.direct && (!open || !delay.chosen || !target)) {
    return (
      <section className="field-list" aria-label="Choose a consequence">
        {!delay.listener ? (
          <>
            <b>Who should hear you?</b>
            <div className="field-buttons">
              {delay.guards.map((g) => (
                <button key={g.id} disabled={disabled} onClick={() => select({ listener: g.name })}>
                  {g.name}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <b>{delay.listener.name} · Preview a result on a win</b>
            {delay.motion !== "approach" && (
              <button
                className="field-option"
                disabled={disabled}
                onClick={() => select({ approach: "persuasion", holdPosition: true })}
              >
                Preview a negotiated pause · {delay.listener.name} · Hold position with Persuasion
              </button>
            )}
            {delay.motion !== "hold" && (
              <button
                className="field-option"
                disabled={disabled}
                onClick={() =>
                  select({ approach: delay.method ?? "persuasion", holdPosition: false })
                }
              >
                Preview a diversion · {delay.listener.name} ·{" "}
                {delay.motion === "approach" ? "Draw closer" : "May approach"} with{" "}
                {delay.method === "acting" ? "Acting" : "Persuasion"}
              </button>
            )}
          </>
        )}
      </section>
    );
  }
  if (!open)
    return (
      <button className="field-option" disabled={disabled} onClick={expand}>
        {delay.standstill ? "Preview a negotiated pause" : "Preview a diversion"}
        {delay.listener ? " · " + delay.listener.name : " for one listener"}{" "}
        <ArrowRight size={16} />
      </button>
    );
  const field = { ...live, arena: battlefieldFor(live) };
  const check = target ? interventionPreview(field, controls.voice, choice) : undefined;
  const stop =
    check?.reason && reach
      ? socialPosition(field, reach, controls, choice, delay.conditions)
      : undefined;
  const stakes = interventionStakes(live, target);
  return (
    <section className="field-list" aria-label="One opponent">
      <b>Buy time · One opponent · 1 Action</b>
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
      {delay.motion ? (
        <p>
          Selected ·{" "}
          {method === "pause"
            ? "Persuasion · Pause"
            : method === "acting"
              ? "Acting · Perform"
              : "Persuasion · Challenge"}
        </p>
      ) : (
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
      )}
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
              : "spends their next activation responding to your current square. They can approach. This doesn’t guarantee anyone safe passage."}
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
          {stop && <ApproachPreview stop={stop} disabled={disabled} move={move} />}
          {check.reason && !check.locked && !stop && (
            <p className="protect-note">
              {delay.conditions?.some((c) => c.rule === "stayHere")
                ? "You asked to stay here. This attempt is out of reach."
                : "No legal approach available on this Move."}
            </p>
          )}
        </>
      ) : (
        <p>Choose the person you want to delay.</p>
      )}
    </section>
  );
}
function ApproachPreview({
  stop,
  disabled,
  move,
}: {
  stop: NonNullable<ReturnType<typeof socialPosition>>;
  disabled: boolean;
  move: (at: Point) => void;
}) {
  return (
    <>
      <button className="field-option" disabled={disabled} onClick={() => move(stop.at)}>
        Preview Move · {stop.cost} sq ·{" "}
        {stop.cost === stop.total ? "In reach" : "Still out of reach"}
      </button>
      <small>
        Positioning only. Check the route on the board before moving. Cover and safe passage aren’t
        guaranteed.
      </small>
      {stop.cost < stop.total && (
        <p className="protect-note">
          The full route takes {stop.total} squares on this board. Check again next turn. People may
          move.
        </p>
      )}
    </>
  );
}
export function SocialPreview({
  live,
  choice,
  reach,
  move,
  conditions,
  disabled,
  open,
  expand,
  controls,
}: Props & {
  choice: SocialChoice;
  reach: ReachField | null;
  move: (at: Point, label: string) => void;
  conditions: ScenePlan["conditions"];
}) {
  const field = { ...live, arena: battlefieldFor(live) };
  const observation = "kind" in choice;
  const label = observation
    ? choice.kind === "probe"
      ? "Draw out a reaction"
      : "Study their composure"
    : "Offer a step back";
  if (!open)
    return (
      <button className="field-option" disabled={disabled} onClick={expand}>
        Preview {label} <ArrowRight size={16} />
      </button>
    );
  const check = observation
    ? observationPreview(field, controls.perception, choice)
    : interventionPreview(field, controls.voice, choice);
  if (!check) return <p role="alert">The participants have changed. Review your idea again.</p>;
  const stakes = !observation && interventionStakes(live, choice.targetId);
  const stop =
    check.reason && reach ? socialPosition(field, reach, controls, choice, conditions) : undefined;
  return (
    <section className="field-list" aria-label={label}>
      <b>{label} · 1 Action</b>
      <div className="protect-score">
        <strong>{check.percent}%</strong>
        <span>
          {check.a.roll.statLabel} + {check.a.roll.skillLabel} ({check.a.base})<br />
          {"strongest" in check
            ? check.subjects.length === 1
              ? "vs " + check.strongest.c.name + " · Resolve"
              : "vs strongest Resolve in the selected group"
            : "vs " + check.target.name + " · Resolve (" + check.b.base + ")"}
        </span>
      </div>
      {observation ? (
        <>
          <p>
            <b>Win</b> · Learn how steady each subject is under pressure and their current Resolve.{" "}
            {choice.kind === "observe"
              ? "No one is contacted."
              : "People in earshot may hear the cue. No reply is guaranteed."}
          </p>
          <p>
            <b>Lose or tie</b> · No tell. One social read per encounter, including attempts to
            provoke a reaction.
          </p>
        </>
      ) : (
        <>
          <p>
            <b>Win</b> · If you’re no closer when they next act, they spend that activation stepping
            back one square or waiting if blocked. Come closer and they act normally. Other people
            can still intervene.
          </p>
          {stakes && stakes.watch && <p>A win immediately breaks the watch at {stakes.watch}.</p>}
          {stakes && stakes.intercept && (
            <p>A win immediately stops the interception at {stakes.intercept}.</p>
          )}
          <p>
            <b>Lose or tie</b> · No agreement. One attempt per listener, shared with pauses and
            diversions.
          </p>
        </>
      )}
      <small>No Luck.{gripWarning(live) && " Spending your Action releases your grip."}</small>
      {stop && <ApproachPreview stop={stop} disabled={disabled} move={(at) => move(at, label)} />}
      {observation && choice.ids.length > 1 && check.reason && !check.locked && reach && !stop && (
        <p className="protect-note">
          I can’t suggest a Move for the whole group from here. You can name one person or check
          again when the room changes.
        </p>
      )}
      {check.reason ? (
        <p className="protect-note">{check.reason}</p>
      ) : (
        <button
          className="field-confirm"
          disabled={disabled}
          onClick={() => controls.commit(choice)}
        >
          {label} · 1 Action
        </button>
      )}
    </section>
  );
}
