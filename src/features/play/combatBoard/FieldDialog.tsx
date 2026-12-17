import { reviewIssues } from "@/features/gm/reviewIssue";
import { battlefieldFor, type Point } from "@/engine";
import { appealPosition } from "@/engine/appeal";
import type { ReachField } from "@/engine/grid";
import { useMemo, useRef, useState } from "react";
import { Radio, ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { MAX_DISPATCH_TEXT } from "@/engine/dispatchIntent";
import type { DecoyPlan } from "@/engine/evacuationDecoy";
import type { ProtectionIdea } from "@/engine/protectionIntent";
import { SocialPreview, DelayChoice, ReadNerve, type RulingControls } from "./RulingChoices";
import type { useDispatchPlan } from "../useDispatchPlan";
import { acceptsPreview } from "../dispatchIdea";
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
  controls: RulingControls & {
    previewRelay: (intent: DecoyPlan) => void;
    previewProtection: (idea: ProtectionIdea) => void;
  };
  busy: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [reply, setReply] = useState("");
  const [dismissed, setDismissed] = useState<typeof sheet.intent.field>();
  const revision = useRef<HTMLInputElement>(null);
  const review = sheet.expanded === "appeal";
  const [choose, setChoose] = useState(false);
  const plan = sheet.intent.field!;
  // Approval belongs to this preview only. Revising, restoring, or
  // changing the selected listener requires a fresh choice.
  const [unpaid, setUnpaid] = useState<typeof plan>();
  const changes = fieldChanges(sheet.undo?.at(-1)?.intent.field, plan);
  const { cool, acting, persuasion } = controls.voice;
  const {
    title,
    explanation,
    alternatives,
    options,
    relay,
    protection,
    appeal,
    sight,
    subject,
    exits,
    knowledge,
    intel,
    social,
    delay,
  } = useMemo(
    () => fieldReview(live, { cool, acting, persuasion }, plan),
    [live, cool, acting, persuasion, plan],
  );
  const position =
    review && appeal && reach && !plan.conditions?.some((c) => c.rule === "stayHere")
      ? appealPosition({ ...live, arena: battlefieldFor(live) }, appeal, reach)
      : undefined;
  const locked = busy || sheet.stale;
  const rejected = dismissed === plan;
  const editing = !!reply.trim();
  const needsConsent =
    plan !== unpaid &&
    plan.conditions?.some((c) => c.rule === "incentive") &&
    !!(social || delay || protection || appeal);
  const protect = () =>
    protection &&
    controls.previewProtection({
      ...protection,
      text: sheet.idea,
      history: sheet.history ?? [],
    });
  // Count the controls actually offered on this board. An ambiguous
  // "yes" never picks one by rank, including across different readers.
  function accept() {
    const previews = [
      ...alternatives.map(
        ({ field }) =>
          () =>
            sheet.showAlternative({ field }),
      ),
      ...options.map((option) => () => sheet.showAlternative(option)),
      ...(relay ? [() => controls.previewRelay(relay)] : []),
      ...(protection ? [protect] : []),
      ...(social ? [() => sheet.expand("social")] : []),
      ...(intel ? [() => sheet.expand("nerve")] : []),
      ...(delay ? [() => sheet.expand("delay")] : []),
      ...(appeal ? [() => sheet.expand("appeal")] : []),
    ];
    setReply("");
    if (!rejected && !delay?.direct && !needsConsent && previews.length === 1) previews[0]!();
    else setChoose(true);
  }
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
            {!plan.blocked && plan.method && plan.method !== sheet.idea && (
              <small>Method · {plan.method}</small>
            )}
            {!plan.blocked && !sheet.idea.endsWith(plan.purpose) && (
              <small>Goal · {plan.purpose}</small>
            )}
            {relay && (
              <small>
                Broadcast method · {relay.skillId === "acting" ? "Acting" : "Basic Tech"}
              </small>
            )}
            {changes.length > 0 && <small role="status">{changes.join(" · ")}</small>}
            {plan.limit && <small>Keep · {plan.limit}</small>}
            {plan.conditions
              ?.filter((c) => c.rule === "payment" || !plan.limit?.includes(c.quote))
              .map((c) => (
                <small key={c.rule}>
                  {c.rule === "incentive"
                    ? "Offered"
                    : c.rule === "payment"
                      ? "Required payment"
                      : "Keep"}{" "}
                  · {c.quote}
                </small>
              ))}
            {plan.terms && !plan.blocked && (
              <div className="field-roles">
                {plan.terms.performer && <span>Asked to act · {plan.terms.performer}</span>}
                {plan.terms.recipient && (
                  <span>
                    {social && "kind" in social ? "Studying" : "Listening"} · {plan.terms.recipient}
                  </span>
                )}
                {plan.terms.beneficiary && <span>For · {plan.terms.beneficiary}</span>}
                {plan.terms.channel !== "unspecified" && (
                  <span>Channel · {plan.terms.channel}</span>
                )}
                {plan.destination && <span>Destination · {plan.destination}</span>}
                {plan.scope === "group" && <span>Whole group</span>}
              </div>
            )}
            {!plan.terms && (plan.listener || plan.participant || plan.scope === "group") && (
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
              {choose && (
                <p role="status">
                  {plan.blocked
                    ? "Restore a review or describe what to change."
                    : "Which preview would you like? Choose one below or name it."}
                </p>
              )}
              {sheet.intent.clarification && <p role="status">{sheet.intent.clarification}</p>}
              <p className="field-ruling">{explanation}</p>
              {rejected ? (
                <p role="status">
                  Options dismissed. Keep the same plan and tell me what to change.
                </p>
              ) : needsConsent ? (
                <button
                  className="field-option"
                  type="button"
                  disabled={locked || editing}
                  onClick={() => {
                    setUnpaid(plan);
                    setChoose(false);
                  }}
                >
                  Preview without payment
                </button>
              ) : (
                <>
                  {plan === unpaid && <p>Preview only · No payment will be made.</p>}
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
                  {social && (
                    <SocialPreview
                      live={live}
                      controls={controls}
                      choice={social}
                      conditions={plan.conditions}
                      reach={reach}
                      move={(at, label) => {
                        sheet.walkUp("Resume · " + label);
                        previewStop(at);
                      }}
                      open={sheet.expanded === "social"}
                      expand={() => sheet.expand("social")}
                      disabled={locked || editing}
                    />
                  )}
                  {intel && (
                    <ReadNerve
                      open={sheet.expanded === "nerve"}
                      expand={() => sheet.expand("nerve")}
                      live={live}
                      controls={controls}
                      disabled={locked || editing}
                    />
                  )}
                  {delay && (
                    <DelayChoice
                      live={live}
                      controls={controls}
                      disabled={locked || editing}
                      delay={delay}
                      open={sheet.expanded === "delay"}
                      expand={() => sheet.expand("delay")}
                      select={sheet.selectDelay}
                      reach={reach}
                      move={(at) => {
                        sheet.walkUp(
                          delay.standstill ? "Resume negotiation" : "Resume distraction",
                        );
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
                            {person.obstructed
                              ? "Obstructed · " + person.blocker
                              : "Clear sightline"}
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
                  {relay && (
                    <button
                      type="button"
                      className="field-option"
                      disabled={locked || editing}
                      onClick={() => controls.previewRelay(relay)}
                    >
                      Preview false pickup · {plan.destination} <ArrowRight size={16} />
                    </button>
                  )}
                  {protection && (
                    <button className="field-option" disabled={locked || editing} onClick={protect}>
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
                      onClick={() => sheet.expand("appeal")}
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
                            sheet.walkUp("Resume public appeal");
                            previewStop(position.at);
                          }}
                        >
                          Preview Move · {position.cost}{" "}
                          {position.cost === 1 ? "square" : "squares"} ·{" "}
                          {position.listeners.length
                            ? "In reach of " + position.listeners.map((c) => c.name).join(", ")
                            : "Closer, still out of reach"}
                        </button>
                      )}
                      {position && (
                        <small>
                          Confirm movement separately. Return to Try something this round to check
                          who can hear you.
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
                        <b>Win</b> · Each listener still fighting tests Morale on their turn. They
                        may leave or fight on. Until then, their plans still stand.
                      </p>
                      <p>
                        <b>Lose or tie</b> · They refuse. Either way you spend your Action and your
                        one appeal this fight. No Luck.
                      </p>
                      {plan.conditions?.some((c) => c.rule === "wholeGroup") &&
                      appeal.listeners.length !== appeal.crowd.length ? (
                        <p className="protect-note">Everyone must be in reach for your appeal.</p>
                      ) : appeal.reason ? (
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
                </>
              )}
              {!rejected &&
                (social ||
                  delay ||
                  protection ||
                  appeal ||
                  intel ||
                  alternatives.length > 0 ||
                  options.length > 0 ||
                  relay) && (
                  <button
                    type="button"
                    className="field-option"
                    disabled={locked}
                    onClick={() => {
                      setDismissed(plan);
                      setUnpaid(undefined);
                      setChoose(false);
                      revision.current?.focus();
                    }}
                  >
                    Neither fits · Revise
                  </button>
                )}
              <div className="field-reply">
                <form
                  className="protect-edit"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!editing || locked) return;
                    if (acceptsPreview(reply)) return accept();
                    void sheet.reply(reply.trim(), {
                      offers: rejected ? [] : options.map((first) => ({ first })),
                      otherOptions:
                        rejected ||
                        !!(alternatives.length || social || intel || delay || protection || appeal),
                    });
                  }}
                >
                  <input
                    ref={revision}
                    aria-label="Revise your plan"
                    placeholder="What did I miss?"
                    maxLength={MAX_DISPATCH_TEXT}
                    value={reply}
                    disabled={locked}
                    onChange={(e) => {
                      setChoose(false);
                      setReply(e.target.value);
                    }}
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
