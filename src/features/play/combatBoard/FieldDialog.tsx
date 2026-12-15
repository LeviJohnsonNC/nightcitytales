import { reviewIssues } from "@/features/gm/reviewIssue";
import { battlefieldFor, type Point } from "@/engine";
import { appealPosition } from "@/engine/appeal";
import type { ReachField } from "@/engine/grid";
import { useMemo, useRef, useState } from "react";
import { Radio, ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { MAX_DISPATCH_TEXT } from "@/engine/dispatchIntent";
import type { ProtectionIdea } from "@/engine/protectionIntent";
import { DelayChoice, ReadNerve, type RulingControls } from "./RulingChoices";
import type { useDispatchPlan } from "../useDispatchPlan";
import { fieldChanges, fieldReview } from "../fieldReview";
import { trickNames } from "./dispatchCopy";
import "./protection.css";
import "./fieldDialog.css";

const participantRole = {
  audience: "Listening",
  performer: "Asked to act",
  beneficiary: "For",
  unspecified: "Involved",
};

type Sheet = NonNullable<ReturnType<typeof useDispatchPlan>["sheet"]>;
export function FieldDialog({
  live,
  reach,
  previewStop,
  controls,
  sheet,
  busy,
}: {
  live: LiveEncounter;
  reach: ReachField | null;
  previewStop: (at: Point) => void;
  sheet: Sheet;
  controls: RulingControls & { previewProtection: (idea: ProtectionIdea) => void };
  busy: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [reply, setReply] = useState("");
  const [review, setReview] = useState(false);
  const plan = sheet.intent.field!;
  const changes = fieldChanges(sheet.undo?.at(-1)?.intent.field, plan);
  const { cool, acting, persuasion } = controls.voice;
  const oldWords = sheet.history ?? [];
  const {
    title,
    explanation,
    alternatives,
    options,
    protection,
    appeal,
    sight,
    subject,
    exits,
    knowledge,
    intel,
    delay,
  } = useMemo(
    () => fieldReview(live, { cool, acting, persuasion }, plan),
    [live, cool, acting, persuasion, plan],
  );
  const position =
    review && appeal && reach
      ? appealPosition({ ...live, arena: battlefieldFor(live) }, appeal, reach)
      : undefined;
  const locked = busy || sheet.stale;
  const editing = !!reply.trim();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) sheet.close();
      }}
    >
      <DialogContent
        className={
          sheet.edit ? "protect-dialog field-dialog animate-none!" : "protect-dialog field-dialog"
        }
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          heading.current?.focus({ preventScroll: true });
        }}
      >
        <div className="protect-scroll">
          <header>
            <div className="protect-label">
              <Radio size={15} /> ROUND {live.state.round} / YOUR PLAN ·{" "}
              {sheet.intent.via === "model"
                ? "AI assisted"
                : sheet.intent.via === "fallback"
                  ? "Local fallback"
                  : "Local"}
            </div>
            <DialogTitle ref={heading} tabIndex={-1}>
              {title}
            </DialogTitle>
            <DialogDescription>Free review · Nothing spent</DialogDescription>
          </header>
          <section className="field-intent" aria-label="Your words">
            <p>“{sheet.idea}”</p>
            {plan.method && plan.method !== sheet.idea && !oldWords.includes(plan.method) && (
              <small>Method · {plan.method}</small>
            )}
            {!sheet.idea.endsWith(plan.purpose) && !oldWords.includes(plan.purpose) && (
              <small>Goal · {plan.purpose}</small>
            )}
            {changes.length > 0 && <small role="status">{changes.join(" · ")}</small>}
            {plan.limit && <small>Keep · {plan.limit}</small>}
            {(plan.listener || plan.participant || plan.scope === "group") && (
              <div className="field-roles">
                {plan.scope === "group" ? (
                  <span>
                    {intel || plan.aim === "witnesses" || plan.aim === "observe"
                      ? "Studying"
                      : "Intended audience"}{" "}
                    · whole group
                  </span>
                ) : (
                  plan.listener && <span>Opponent · {plan.listener}</span>
                )}
                {plan.participant && (
                  <span>
                    {participantRole[plan.participant.role]} · {plan.participant.name}
                  </span>
                )}
              </div>
            )}
            {sheet.undoReview && !locked && (
              <button type="button" className="field-option" onClick={sheet.undoReview}>
                Restore previous review
              </button>
            )}
            {!!sheet.history?.length && (
              <details className="protect-history">
                <summary>Earlier wording · {sheet.history.length}</summary>
                {sheet.history.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </details>
            )}
          </section>
          {sheet.stale ? (
            <p role="alert" className="protect-note">
              The battlefield changed. Close this plan and check the new situation.
            </p>
          ) : (
            <>
              {sheet.intent.fallbackReason && (
                <small role="status">
                  {reviewIssues[sheet.intent.fallbackReason]} · Local review
                </small>
              )}
              {sheet.intent.clarification && <p role="status">{sheet.intent.clarification}</p>}
              <p className="field-ruling">{explanation}</p>
              {alternatives.map(({ label, field }) => (
                <button
                  key={field.aim}
                  className="field-option"
                  disabled={locked || editing}
                  onClick={() => sheet.showAlternative({ field })}
                >
                  {label} <ArrowRight size={16} />
                </button>
              ))}
              {!!knowledge.length && (
                <section className="field-facts" aria-label="What you know">
                  <b>What you know</b>
                  <dl>
                    {knowledge.map(({ source, text }, i) => (
                      <div key={i}>
                        <dt>{source}</dt>
                        <dd>{text}</dd>
                      </div>
                    ))}
                  </dl>
                  {live.sceneContext?.evacuation &&
                    knowledge.some((k) => k.source === "Crew channel") && (
                      <small>
                        Nearest open pickups on this board, before anyone moves. No signal sent.
                      </small>
                    )}
                </section>
              )}
              {intel && <ReadNerve live={live} controls={controls} disabled={locked || editing} />}
              {delay && (
                <DelayChoice
                  live={live}
                  controls={controls}
                  disabled={locked || editing}
                  delay={delay}
                  select={sheet.selectDelay}
                  reach={reach}
                  move={(at) => {
                    sheet.walkUp();
                    previewStop(at);
                  }}
                />
              )}
              {!!sight.length && (
                <section aria-label="Current sightlines" className="field-list">
                  <b>{subject}</b>
                  {sight.map((person) => (
                    <div key={person.id}>
                      <span>
                        {person.name} · {person.metres} m
                      </span>
                      <span>
                        {person.obstructed ? "Obstructed · " + person.blocker : "Clear sightline"}
                      </span>
                    </div>
                  ))}
                </section>
              )}
              {!!exits?.length && (
                <section className="field-list" aria-label="Pickup visibility">
                  <b>Screened pickup squares</b>
                  {exits.map((exit) => (
                    <div key={exit.label}>
                      <span>{exit.label}</span>
                      <span>
                        {exit.screened} of {exit.squares}
                      </span>
                    </div>
                  ))}
                </section>
              )}
              {protection && (
                <button
                  className="field-option"
                  disabled={locked || editing}
                  onClick={() => {
                    controls.previewProtection({
                      ...protection,
                      text: sheet.idea,
                      history: sheet.history ?? [],
                    });
                  }}
                >
                  {protection.goal === "position"
                    ? "Preview protective positions"
                    : "Preview a diversion for one listener"}
                  <ArrowRight size={16} />
                </button>
              )}
              {options.map((option) => (
                <button
                  key={option.move}
                  className="field-option"
                  disabled={locked || editing}
                  onClick={() => sheet.showAlternative(option)}
                >
                  Preview {trickNames[option.move]}
                  {option.guard && " · " + option.guard}
                  <ArrowRight size={16} />
                </button>
              ))}
              {appeal && !review && (
                <button
                  className="field-option"
                  disabled={locked || editing}
                  onClick={() => setReview(true)}
                >
                  Preview a public appeal · 1 Action
                  <ArrowRight size={16} />
                </button>
              )}
              {appeal && review && (
                <section className="field-list" aria-label="Public appeal">
                  <b>
                    Public appeal · {appeal.listeners.length} of {appeal.crowd.length} in reach
                  </b>
                  {appeal.crowd.map((c) => (
                    <div key={c.id}>
                      <span>{c.name}</span>
                      <span>{c.reason ?? "Can hear you"}</span>
                    </div>
                  ))}
                  {position && (
                    <button
                      disabled={locked || editing}
                      className="field-option"
                      onClick={() => {
                        sheet.walkUp();
                        previewStop(position.at);
                      }}
                    >
                      Preview Move · {position.cost} {position.cost === 1 ? "square" : "squares"} ·{" "}
                      {position.listeners.length
                        ? "In reach of " + position.listeners.map((c) => c.name).join(", ")
                        : "Closer, still out of reach"}
                    </button>
                  )}
                  {position && (
                    <small>
                      Confirm movement separately. Return to Try something this round to check who
                      can hear you.
                    </small>
                  )}
                  {appeal.strongest && (
                    <div className="protect-score">
                      <strong>{appeal.percent}%</strong>
                      <span>
                        Chance to prompt Morale
                        <br />
                        COOL + Persuasion ({appeal.a.base})<br />
                        vs {appeal.strongest.name} · Resolve ({appeal.strongest.defense.base})
                      </span>
                    </div>
                  )}
                  <p>
                    <b>Win</b> · Each listener still fighting tests Morale on their turn. They may
                    leave or fight on. Until then, their plans still stand.
                  </p>
                  <p>
                    <b>Lose or tie</b> · They refuse. Either way you spend your Action and your one
                    appeal this fight. No Luck.
                  </p>
                  {appeal.reason ? (
                    <p className="protect-note">{appeal.reason}</p>
                  ) : (
                    <button
                      disabled={locked || editing}
                      className="field-confirm"
                      onClick={() => controls.commit("appeal")}
                    >
                      Make the appeal · 1 Action
                    </button>
                  )}
                </section>
              )}
              <div className="field-reply">
                <form
                  className="protect-edit"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (editing && !locked)
                      void sheet.reply(reply.trim(), {
                        offers: options.map((first) => ({ first })),
                        otherOptions: !!(
                          alternatives.length ||
                          intel ||
                          delay ||
                          protection ||
                          appeal
                        ),
                      });
                  }}
                >
                  <input
                    aria-label="Revise your plan"
                    placeholder="What did I miss?"
                    maxLength={MAX_DISPATCH_TEXT}
                    value={reply}
                    disabled={locked}
                    onChange={(e) => setReply(e.target.value)}
                  />
                  <button disabled={locked || !editing}>Review change</button>
                </form>
              </div>
              {editing && <small role="status">Review the change before choosing a step.</small>}
            </>
          )}
          <button className="field-back" onClick={sheet.close}>
            Back to the board
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
