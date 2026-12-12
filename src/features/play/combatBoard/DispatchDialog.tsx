import { useState } from "react";
import {
  AudioLines,
  Stamp,
  Check,
  ChevronRight,
  Eye,
  FileStack,
  Folder,
  LightbulbOff,
  RadioTower,
  ScanFace,
  Waypoints,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DISPATCH_MOVES,
  dispatchExitLabel,
  needsDispatchExit,
  type DispatchPlan,
  type DispatchMove,
} from "@/engine/dispatch";
import type { CombatBundle } from "../combatOps";
import { LuckStepper } from "../LuckStepper";
import { previewDispatch } from "../dispatchCombat";
import type { useDispatchPlan } from "../useDispatchPlan";
import { trickNames, fileStatus, dispatchStakes } from "./dispatchCopy";
import "./dispatchDialog.css";

const icons = {
  verify: Stamp,
  handoff: FileStack,
  bluff: Folder,
  intercom: RadioTower,
  blackout: LightbulbOff,
  conceal: FileStack,
  read: ScanFace,
  noise: AudioLines,
};
type Sheet = NonNullable<ReturnType<typeof useDispatchPlan>["sheet"]>;

export function DispatchDialog({
  bundle,
  sheet,
  remaining,
  busy,
}: {
  bundle: CombatBundle;
  sheet: Sheet;
  remaining: number;
  busy: boolean;
}) {
  const { intent, retry, idea, stale, close, confirm } = sheet;
  const live = bundle.encounter;
  const [selected, setSelected] = useState<DispatchMove | undefined>(
    retry?.action ?? intent.move ?? (intent.clarification ? undefined : "handoff"),
  );
  const [exit, setExit] = useState(retry?.exit ?? intent.exit);
  const [luck, setLuck] = useState(retry?.luckSpent ?? 0);
  if (!live) return null;
  const actor = Object.values(live.state.combatants).find(
    (a) => live.data[a.id]?.key === "dispatcher",
  );
  const name = actor?.name ?? "the dispatcher";
  const lock = busy || stale || !!retry;
  const plan: DispatchPlan = { move: selected ?? "handoff", ...(exit ? { exit } : {}) };
  const preview = previewDispatch(bundle, plan, luck);
  if (!preview) return null;
  const { room, check, audience } = preview;
  const needsExit = !!selected && needsDispatchExit(selected);
  const action = room.state[plan.move];
  const reason = stale
    ? "The fight moved on. Reopen the plan to see the current room."
    : retry
      ? "Save interrupted. Retry the same die and Luck."
      : preview.refusal;
  const legal = !!selected && !!check && !busy && !stale && (!reason || !!retry);
  const [method, success, failure] = dispatchStakes(
    action?.exit ? { ...plan, exit: action.exit } : plan,
    name,
  );
  const later = intent.move === selected && intent.exit === exit ? intent.later : null;
  const seen = room.state.handoff?.success && room.state.handoff.observers.length;
  const reveal = room.state.read?.success;
  const diversion = selected === "bluff" || selected === "intercom" || selected === "noise";
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent className="switch-dialog">
        <header>
          <div>
            <Waypoints size={18} /> Dispatch office <span>R{live.state.round}</span>
          </div>
          <DialogTitle>The Switch</DialogTitle>
          <DialogDescription>Original · {fileStatus(room, name)}</DialogDescription>
        </header>
        <div className="switch-body">
          {idea && <blockquote>{idea}</blockquote>}
          {intent.clarification &&
            (!selected || (intent.move === selected && (!needsExit || !!intent.exit || !exit))) && (
              <p className="switch-notice">{intent.clarification}</p>
            )}
          <div className="switch-layout">
            <div role="group" aria-label="Office tactics" className="switch-menu">
              {DISPATCH_MOVES.map((move) => {
                const Icon = icons[move],
                  used = room.state[move];
                return (
                  <button
                    type="button"
                    key={move}
                    aria-pressed={selected === move}
                    disabled={lock}
                    onClick={() => {
                      if (selected !== move) {
                        setSelected(move);
                        setExit(undefined);
                        setLuck(0);
                      }
                    }}
                  >
                    <Icon size={17} />
                    <span>{trickNames[move]}</span>
                    {used ? (
                      used.success ? (
                        <Check aria-label="Succeeded" size={15} />
                      ) : (
                        <X aria-label="Failed" size={15} />
                      )
                    ) : (
                      <ChevronRight size={13} />
                    )}
                  </button>
                );
              })}
            </div>
            {!selected ? (
              <section className="switch-empty">
                Choose a tactic to see who it affects, the odds and what it costs.
              </section>
            ) : (
              <section className="switch-info" aria-live="polite">
                <div className="switch-skill">
                  <h3>{preview.skillName}</h3>
                  {action ? (
                    <b>
                      {action.success ? "Succeeded" : "Failed"} · R{action.round}
                    </b>
                  ) : (
                    <strong>{check?.percent}%</strong>
                  )}
                </div>
                <p>{method}</p>
                {selected === "verify" && audience[0] && !action && (
                  <p className="switch-sight">Nearest guard · {audience[0].name}</p>
                )}
                {needsExit && (
                  <div
                    role="group"
                    aria-label={selected === "handoff" ? "Courier exit" : "False exit"}
                    className="switch-target"
                  >
                    {(["reception", "staff"] as const).map((key) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={(action?.exit ?? exit) === key}
                        disabled={lock || !!action}
                        onClick={() => setExit(key)}
                      >
                        {dispatchExitLabel(key)}
                      </button>
                    ))}
                  </div>
                )}
                {!action && (selected === "handoff" || diversion) && (
                  <div className="switch-sight">
                    <Eye size={16} />
                    <span>
                      {selected === "handoff" ? "Can see the exchange" : "Can be drawn away"} ·{" "}
                      {audience.length
                        ? reveal
                          ? audience.map((g) => g.name).join(", ")
                          : audience.length + " of " + room.guards.length
                        : "Nobody"}
                      {selected === "handoff" &&
                        audience.length > 0 &&
                        (audience.length === room.guards.length
                          ? " · Nobody will fall for a diversion. Hide the file first to keep that option."
                          : " · Witnesses won’t fall for a diversion.")}
                      {diversion && !!seen && " · Eyewitnesses know better"}
                    </span>
                  </div>
                )}
                <div className="switch-stakes">
                  <p>
                    <b>Success</b> {success}
                  </p>
                  <p>
                    <b>Failure</b> {failure}
                  </p>
                </div>
                {!action && check && (
                  <div className="switch-math">
                    {preview.stat} {preview.statValue} + {preview.skillName} {preview.skillLevel}
                    {check.modifiers
                      .map(
                        (m) =>
                          " " + (m.value < 0 ? "−" : "+") + " " + m.label + " " + Math.abs(m.value),
                      )
                      .join("")}{" "}
                    + d10 vs DV{check.against}
                  </div>
                )}
                {!action && !stale && (!reason || retry) && (
                  <LuckStepper
                    value={luck}
                    remaining={remaining}
                    onChange={setLuck}
                    disabled={lock}
                  />
                )}
                {reason && (
                  <p role="status" className="switch-notice">
                    {reason}
                  </p>
                )}
                {!action && !!later?.length && (
                  <p className="switch-later">
                    If this works, preview next ·{" "}
                    {later
                      .map(
                        (p) =>
                          trickNames[p.move] + (p.exit ? " → " + dispatchExitLabel(p.exit) : ""),
                      )
                      .join(" / ")}
                    . Each needs a separate Action.
                  </p>
                )}
              </section>
            )}
          </div>
        </div>
        <footer>
          <span>One try per tactic</span>
          <button type="button" disabled={busy} onClick={close}>
            Back
          </button>
          <button
            type="button"
            disabled={!legal}
            onClick={() => {
              if (legal) confirm(plan, luck);
            }}
          >
            {retry ? "Retry same roll" : "Roll · 1 Action"}
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
