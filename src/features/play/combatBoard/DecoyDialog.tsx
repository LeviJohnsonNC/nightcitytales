import { useState } from "react";
import { AudioLines, Mic2, RadioTower, Repeat2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { LAST_CALL_SITES, onSquare, playerCombatant } from "@/engine";
import type { DecoyPlan } from "@/engine/evacuationDecoy";
import { pickupAt } from "@/engine/evacuationOpposition";
import type { CombatBundle } from "../combatOps";
import { previewDecoy } from "../evacuationDecoy";
import { crewOpposition } from "../crewRoute";
import { LuckStepper } from "../LuckStepper";
import type { usePlay } from "../usePlay";
import "./decoy.css";

export function DecoyDialog({
  bundle,
  channel,
  remaining,
  busy,
}: {
  bundle: CombatBundle;
  channel: NonNullable<ReturnType<typeof usePlay>["broadcast"]>;
  remaining: number;
  busy: boolean;
}) {
  const { intent, idea, retry, stale, error, close, confirm } = channel;
  const [target, setTarget] = useState(retry?.target ?? intent.target);
  const [method, setMethod] = useState(retry?.skillId ?? intent.skillId);
  const [luck, setLuck] = useState(retry?.luckSpent ?? 0);
  const live = bundle.encounter;
  const layout = live?.sceneContext?.evacuation;
  const player = live && playerCombatant(live.state);
  const site = LAST_CALL_SITES.find((s) => s.station === layout?.station);
  if (!layout || !site || !player) return null;
  const data = live.data[player.id]!;
  const order = crewOpposition(live);
  const lock = busy || stale || !!retry;
  const plan = method && target ? { skillId: method, target } : null;
  const choice = (skillId: DecoyPlan["skillId"]) =>
    previewDecoy(bundle, { skillId, target: target ?? "primary" }, luck);
  const voice = choice("acting");
  const sound = choice("basic_tech");
  const selected = method === "acting" ? voice : method === "basic_tech" ? sound : null;
  const odds = selected?.check;
  const label = target && pickupAt(layout, target).label;
  const liveCall = data.evacuationSignal;
  const reason = stale
    ? "The fight moved on. Close this channel and check the board."
    : error
      ? "Save interrupted. Retry the original roll."
      : (selected ?? voice)?.refusal;
  const canRoll = plan && odds && !selected?.refusal && !stale && !busy;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent className="combat-dialog false-call">
        <header>
          <div className="false-call-channel">
            <RadioTower size={15} /> {site.station} / {site.channel}
          </div>
          <DialogTitle>Plant a false lead</DialogTitle>
          <DialogDescription>
            {order && order.phase !== "spent" && (
              <strong>
                The enforcer is {order.phase === "contesting" ? "holding" : "after"} {order.label}
                .{" "}
              </strong>
            )}
            Sell a last-minute pickup change over the public channel. The crew stays on private
            radio.
          </DialogDescription>
        </header>
        {idea && !retry && <blockquote className="false-call-idea">{idea}</blockquote>}
        {intent.clarification && !retry && (
          <p className="false-call-hint">{intent.clarification}</p>
        )}
        <section>
          <h3>False pickup</h3>
          <div className="false-call-options" role="group" aria-label="False pickup">
            {(["primary", "secondary"] as const).map((key) => (
              <button
                key={key}
                type="button"
                disabled={lock}
                aria-pressed={target === key}
                onClick={() => setTarget(key)}
              >
                <b>{pickupAt(layout, key).label}</b>
                {liveCall === key && <small>Also your live pickup</small>}
              </button>
            ))}
          </div>
        </section>
        <section>
          <h3>How do you sell it?</h3>
          <div className="false-call-options" role="group" aria-label="Broadcast method">
            <button
              type="button"
              disabled={lock}
              aria-pressed={method === "acting"}
              onClick={() => setMethod("acting")}
            >
              <b>
                <Mic2 size={15} /> Acting <em>{voice?.check?.percent}%</em>
              </b>
              <small>
                “{label ? label + ". " : ""}
                {site.page}”
              </small>
            </button>
            <button
              type="button"
              disabled={lock}
              aria-pressed={method === "basic_tech"}
              onClick={() => setMethod("basic_tech")}
            >
              <b>
                <Repeat2 size={15} /> Basic Tech <em>{sound?.check?.percent}%</em>
              </b>
              <small>{site.playback}</small>
            </button>
          </div>
        </section>
        <div className="false-call-stakes">
          <p>
            <b>Success</b> The enforcer{" "}
            {order && order.phase !== "spent" ? "drops the intercept and " : ""}spends their next
            turn investigating {label ?? "the false pickup"}. No attack that turn.
          </p>
          <p>
            <b>Failure</b> They see through it and keep their plan. Either way, you get one try.
          </p>
        </div>
        <div>
          {odds && selected && (
            <p className="false-call-math">
              {selected.stat} {selected.statValue} + {selected.skill} {selected.level}
              {odds.modifiers
                .map(
                  ({ label, value }) =>
                    " " + (value < 0 ? "−" : "+") + " " + label + " " + Math.abs(value),
                )
                .join("")}
              {" + d10 vs DV "}
              {odds.against} · {odds.percent}%
            </p>
          )}
          {onSquare(layout.controls, data.position) && !selected?.refusal && (
            <LuckStepper value={luck} remaining={remaining} onChange={setLuck} disabled={lock} />
          )}
        </div>
        {reason && (
          <p role="status" className="false-call-hint">
            {reason}
          </p>
        )}
        <footer>
          <button type="button" disabled={busy} onClick={() => channel.back(plan)}>
            Back
          </button>
          <button
            type="button"
            disabled={!canRoll}
            onClick={() => {
              if (plan && canRoll) confirm(plan, luck);
            }}
          >
            <AudioLines size={17} />{" "}
            {busy ? "Sending…" : retry ? "Retry save" : "Broadcast · 1 Action"}
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
