import { reviewIssues } from "@/features/gm/reviewIssue";
import { useState } from "react";
import {
  BellRing,
  Fingerprint,
  Split,
  DoorClosed,
  VenetianMask,
  Signpost,
  FileCheck,
  AudioLines,
  MessagesSquare,
  Files,
  BadgeCheck,
  CircleHelp,
  Siren,
  Hand,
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
  DISPATCH_OPENINGS,
  dispatchOpening,
  addressesGuard,
  needsListener,
  isStory,
  alibiThrough,
  dispatchRefusal,
  isDiversion,
  dispatchAudience,
  asksWithdrawal,
  dispatchExitLabel,
  needsDispatchExit,
  type DispatchPlan,
  type DispatchMove,
} from "@/engine/dispatch";
import {
  dispatchAlternatives,
  protectHandoff,
  rankOfficeChoices,
  rethinkDispatch,
  type Alternative,
} from "@/engine/dispatchAlternatives";
import { MAX_DISPATCH_STEPS, MAX_DISPATCH_TEXT } from "@/engine/dispatchIntent";
import { officeReading } from "@/engine/officeMeaning";
import type { CombatBundle } from "../combatOps";
import { LuckStepper } from "../LuckStepper";
import { activeWatch } from "../heldAction";
import { previewDispatch } from "../dispatchCombat";
import type { useDispatchPlan } from "../useDispatchPlan";
import { trickNames, fileStatus, dispatchStakes } from "./dispatchCopy";
import { DiversionPreview } from "./DiversionPreview";
import "./dispatchDialog.css";

const icons = {
  sign: Fingerprint,
  rift: Split,
  alibi: VenetianMask,
  lead: Signpost,
  report: RadioTower,
  pocket: FileCheck,
  chime: BellRing,
  talk: MessagesSquare,
  scatter: Files,
  inspect: BadgeCheck,
  doubt: CircleHelp,
  reinforcements: Siren,
  signal: Hand,
  verify: Stamp,
  handoff: FileStack,
  bluff: Folder,
  intercom: RadioTower,
  blackout: LightbulbOff,
  conceal: FileStack,
  read: ScanFace,
  noise: AudioLines,
};
function PlanRevision({
  before,
  plan,
  name,
  proposed,
}: {
  before?: DispatchPlan | undefined;
  plan: DispatchPlan;
  name: string;
  proposed: boolean;
}) {
  const fields = (p: DispatchPlan) => ({
    Method: trickNames[p.move],
    Audience:
      p.guard ??
      (p.move === "intercom" ? "Whole office" : p.move === "bluff" ? "In sight" : undefined),
    Destination: p.exit ? dispatchExitLabel(p.exit) : undefined,
    Carrier:
      p.move === "handoff" ? name : p.move === "pocket" || p.move === "sign" ? "You" : undefined,
  });
  const now = fields(plan);
  const was = before && fields(before);
  const labels = Object.keys(now) as (keyof typeof now)[];
  const changed = was && labels.some((label) => was[label] !== now[label]);
  if (!changed && !now.Carrier) return null;
  return (
    <section aria-label="Plan review" className="switch-diff" aria-live="polite">
      <b>{proposed ? "Proposed change" : changed ? "Revised plan" : "On success"}</b>
      {labels.map((label) => {
        const old = was?.[label];
        const value = now[label];
        if (!value && !old) return null;
        if (!changed && label !== "Carrier") return null;
        return (
          <span key={label}>
            {label}{" "}
            {changed && old && old !== value && (
              <>
                <del>{old}</del> →{" "}
              </>
            )}
            <strong>{value ?? "—"}</strong>
          </span>
        );
      })}
    </section>
  );
}

const isOpening = (move: DispatchMove) => DISPATCH_OPENINGS.some((m) => m === move);
type Sheet = NonNullable<ReturnType<typeof useDispatchPlan>["sheet"]>;

export function DispatchDialog({
  bundle,
  sheet,
  onDoor,
  remaining,
  busy,
}: {
  bundle: CombatBundle;
  sheet: Sheet;
  onDoor?: () => void;
  remaining: number;
  busy: boolean;
}) {
  const { intent, retry, idea, stale, close, confirm } = sheet;
  const live = bundle.encounter;
  const [answer, setAnswer] = useState("");
  const [draft, setDraft] = useState<string | null>(null);
  const [replacement, setReplacement] = useState<Alternative | null>(null);
  const [selected, setSelected] = useState<DispatchMove | undefined>(
    retry?.action ?? intent.move ?? (intent.clarification ? undefined : "handoff"),
  );
  const [exit, setExit] = useState(retry?.exit ?? intent.exit);
  const [guard, setGuard] = useState(() => {
    if (!retry) return intent.guard;
    const id = retry.observers[0];
    return id && retry.observers.length === 1 ? live?.state.combatants[id]?.name : undefined;
  });
  const [expand, setExpand] = useState(!idea || (!intent.move && !intent.advice && !intent.goal));
  const [keepNext, setKeepNext] = useState(true);
  const [luck, setLuck] = useState(retry?.luckSpent ?? 0);
  if (!live) return null;
  const actor = Object.values(live.state.combatants).find(
    (a) => live.data[a.id]?.key === "dispatcher",
  );
  const name = actor?.name ?? "the dispatcher";
  const editing = draft !== null;
  const history = sheet.history ?? [];
  const reading = intent.pitch ?? officeReading(idea, name).reading;
  const correcting = !!answer.trim();
  // Editing the reply must leave its own field and submit button usable.
  // Every control tied to the preceding interpretation is stale meanwhile.
  const replyLocked = busy || stale || !!retry || editing;
  const lock = replyLocked || correcting;
  const plan: DispatchPlan = {
    move: selected ?? "handoff",
    ...(guard && selected && addressesGuard(selected) ? { guard } : {}),
    ...(exit ? { exit } : {}),
  };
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
  const legal =
    !!selected && !!check && !correcting && !editing && !busy && !stale && (!reason || !!retry);
  const [method, success, failure] = dispatchStakes(
    action?.exit ? { ...plan, exit: action.exit } : plan,
    name,
    room.taken,
  );
  const story = !!selected && isStory(selected);
  const pitch =
    !retry &&
    !stale &&
    !editing &&
    idea &&
    selected &&
    (addressesGuard(selected) || selected === "intercom");
  const attention = selected === "report" || selected === "talk" || selected === "scatter";
  const substitute = attention && (intent.move === "talk" || intent.move === "scatter");
  const later = replacement
    ? replacement.later
    : (intent.move === selected || substitute) && (!intent.exit || intent.exit === exit)
      ? intent.later
      : null;
  const followUp = keepNext && later ? later : [];
  const group = selected && isOpening(selected) ? "Openings" : "File & room";
  const choices: Alternative[] = intent.advice
    ? rankOfficeChoices(room, intent.advice.choices)
    : intent.chooseHandoffExit
      ? [
          { first: { move: "handoff", exit: "reception" } },
          { first: { move: "handoff", exit: "staff" } },
        ]
      : intent.goal
        ? dispatchAlternatives(room, intent.goal, intent.destination)
        : [];
  const pivots = selected && !editing && !retry && !stale ? rethinkDispatch(room, plan) : [];
  function alternatives(options: Alternative[], title: string) {
    if (!options.length) return null;
    return (
      <div className="switch-options" role="group" aria-label={title}>
        <strong>{title}</strong>
        {options.map((option) => {
          const { first, later } = option;
          const Icon = icons[first.move];
          const suggestion = !selected && intent.advice;
          const why = suggestion && dispatchRefusal(room, first);
          const summary = suggestion && dispatchStakes(first, name)[0];
          const description = [first, ...(later ?? [])]
            .map(
              (step) =>
                trickNames[step.move] + (step.exit ? " → " + dispatchExitLabel(step.exit) : ""),
            )
            .join(" → ");
          return (
            <button
              key={description + first.guard}
              type="button"
              disabled={lock}
              onClick={() => {
                setSelected(first.move);
                setGuard(first.guard);
                setExit(first.exit);
                setKeepNext(true);
                setReplacement(
                  selected &&
                    followUp.length &&
                    !option.later &&
                    selected !== first.move &&
                    ((isDiversion(selected) && isDiversion(first.move)) ||
                      (attention && (first.move === "talk" || first.move === "scatter")))
                    ? { ...option, later: followUp }
                    : option,
                );
                setExpand(false);
                setLuck(0);
              }}
            >
              <Icon size={16} />
              <span>
                {description}
                {first.guard ? " · " + first.guard : ""}
                {suggestion && (
                  <>
                    <small>{summary}</small>
                    <em>{why || "Ready · 1 Action"}</em>
                  </>
                )}
              </span>
              <ChevronRight size={14} />
            </button>
          );
        })}
      </div>
    );
  }
  function choose(move: DispatchMove) {
    if (selected === move) return;
    setSelected(move);
    setGuard(move === intent.move ? intent.guard : addressesGuard(move) ? guard : undefined);
    setReplacement(null);
    setKeepNext(true);
    setExit(
      move === intent.move
        ? intent.exit
        : isDiversion(move) && needsDispatchExit(move) && selected && isDiversion(selected)
          ? exit
          : undefined,
    );
    setLuck(0);
  }
  const opening = dispatchOpening(room.state, room.round);
  const watchers =
    (attention || selected === "alibi") && !action
      ? dispatchAudience(room, "handoff").filter((g) => !audience.some((a) => a.id === g.id))
      : [];
  const affected = audience.map((g) => g.name).join(", ");
  const watch = activeWatch(live);
  const reveal = room.state.read?.success;
  const diversion = selected && isDiversion(selected);
  const map =
    (!action && (diversion || story || selected === "sign")) || (selected === "read" && reveal) ? (
      <DiversionPreview live={live} room={room} plan={plan} />
    ) : null;
  const canReply = !!idea && !retry && !stale && !editing;
  const reply = canReply && (
    <form
      className="switch-reply"
      onSubmit={(event) => {
        event.preventDefault();
        if (!replyLocked && correcting)
          void sheet.reply(answer, {
            ...(selected && { selected: plan }),
            followUp,
            offers: choices,
            otherOptions: intent.advice?.subject === "passage" && !!onDoor,
          });
      }}
    >
      <input
        aria-label="Answer the GM"
        maxLength={360}
        value={answer}
        onChange={(event) => setAnswer(event.currentTarget.value)}
        disabled={replyLocked}
        placeholder={selected ? "Change who, where or why…" : "Answer in your own words…"}
      />
      <button disabled={replyLocked || !correcting}>{busy ? "Reading…" : "Review reply"}</button>
    </form>
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent className={sheet.edit ? "switch-dialog animate-none!" : "switch-dialog"}>
        <header>
          <div>
            <Waypoints size={18} /> Dispatch office <span>R{live.state.round}</span>
          </div>
          <DialogTitle>The Switch</DialogTitle>
          <DialogDescription>Original · {fileStatus(room, name)}</DialogDescription>
        </header>
        <div className={"switch-body" + (idea && !stale && !retry ? " with-idea" : "")}>
          {!retry &&
            !stale &&
            (editing ? (
              <form
                className="switch-edit"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!busy && draft.trim() && draft.trim() !== idea.trim())
                    void sheet.revise(draft.trim());
                }}
              >
                <textarea
                  autoFocus
                  aria-label="Revise your idea"
                  maxLength={MAX_DISPATCH_TEXT}
                  value={draft}
                  rows={3}
                  disabled={busy}
                  onChange={(e) => setDraft(e.currentTarget.value)}
                />
                <button type="button" disabled={busy} onClick={() => setDraft(null)}>
                  Cancel edit
                </button>
                <button
                  type="submit"
                  disabled={busy || !draft.trim() || draft.trim() === idea.trim()}
                >
                  {busy ? "Reading…" : "Preview changes"}
                </button>
              </form>
            ) : (
              <div className="switch-idea">
                {idea && (
                  <div className="switch-thread">
                    {sheet.undoReview && !retry && !stale && (
                      <button
                        type="button"
                        className="underline text-xs"
                        disabled={lock}
                        onClick={sheet.undoReview}
                      >
                        Restore previous review
                      </button>
                    )}
                    {history.length > 0 && (
                      <details>
                        <summary>Earlier wording · {history.length}</summary>
                        {history.map((word, index) => (
                          <p key={index}>
                            <b>{index ? "Revision " + index : "Original idea"}</b> {word}
                          </p>
                        ))}
                      </details>
                    )}
                    <div className="switch-attribution">
                      Your words
                      <span>
                        {sheet.pinned
                          ? "Pinned"
                          : intent.via === "model"
                            ? "AI assisted"
                            : intent.via === "fallback"
                              ? "Local fallback"
                              : "Local"}
                      </span>
                    </div>
                    <blockquote>{idea}</blockquote>
                  </div>
                )}
                <button
                  type="button"
                  disabled={lock}
                  onClick={() => {
                    setAnswer("");
                    setDraft(idea);
                  }}
                >
                  {idea ? "Refine idea" : "Describe your own plan"}
                </button>
                {reply}
                {canReply && map}
              </div>
            ))}
          {(retry || stale) && idea && <blockquote>{idea}</blockquote>}
          <div className="switch-details" key={replacement?.first.move ?? "draft"}>
            {!stale &&
              !retry &&
              !editing &&
              !correcting &&
              (selected || (sheet.before && choices.length === 1)) && (
                <PlanRevision
                  before={sheet.before}
                  plan={selected ? plan : choices[0]!.first}
                  name={name}
                  proposed={!selected}
                />
              )}
            {intent.limit && !retry && !editing && !stale && (
              <p className="switch-notice">Keep · {intent.limit}</p>
            )}
            {intent.fallbackReason && !retry && !stale && !editing && (
              <small className="switch-reason" role="status">
                {reviewIssues[intent.fallbackReason]} · Local review
              </small>
            )}
            {stale && !selected && <p className="switch-notice">{reason}</p>}
            {intent.evidence &&
              !retry &&
              !editing &&
              !stale &&
              (!selected ||
                selected === intent.move ||
                intent.advice?.choices.some((p) => p.move === selected)) && (
                <section className="switch-pitch" aria-label="How I read your plan">
                  <div>{history.length ? "Original approach" : "Your approach"}</div>
                  <p>“{intent.evidence.method}”</p>
                  {intent.evidence.purpose !== intent.evidence.method && (
                    <small>Your aim · “{intent.evidence.purpose}”</small>
                  )}
                </section>
              )}
            {pitch && (
              <section className="switch-pitch" aria-label="Pitch preview" aria-live="polite">
                <div>
                  <strong>You</strong>
                  <span aria-hidden="true">→</span>
                  <strong>
                    {selected === "intercom"
                      ? "Office speakers"
                      : (plan.guard ??
                        (needsListener(selected)
                          ? "Choose a listener"
                          : selected === "doubt"
                            ? "Nearest eligible guard"
                            : "All eligible guards"))}
                  </strong>
                </div>
                {selected === "alibi" && <p>Take the blame so {name} looks innocent.</p>}
                {selected === "rift" && <p>Put their partner’s loyalty in doubt.</p>}
                {selected === "lead" && (
                  <p>
                    Send one listener to investigate
                    {plan.exit ? " " + dispatchExitLabel(plan.exit) : " a false lead"}.
                  </p>
                )}
                {(selected === "report" || selected === "talk") && (
                  <p>
                    Keep their attention on you
                    {reading.beneficiary === "dispatcher" ? " to give " + name + " time" : ""}.
                  </p>
                )}
                {selected === "intercom" && (
                  <p>
                    Draw eligible guards{" "}
                    {plan.exit ? "to " + dispatchExitLabel(plan.exit) : "away from the desk"}.
                  </p>
                )}
                {selected === "doubt" && <p>Make the job feel like a setup.</p>}
                {reading.speaker === "dispatcher" && (
                  <small>Change of speaker · You do this yourself. {name} gets no order.</small>
                )}
                {reading.escape && (
                  <small>
                    {dispatchExitLabel(reading.escape)} is the intended escape route
                    {reading.beneficiary === "player"
                      ? " for you"
                      : reading.beneficiary === "dispatcher"
                        ? " for " + name
                        : ""}
                    . No route change.
                  </small>
                )}
              </section>
            )}
            {intent.clarification &&
              (!selected ||
                (intent.goal && replacement) ||
                (intent.evidence &&
                  replacement &&
                  intent.advice?.choices.some((p) => p.move === selected)) ||
                (intent.move === selected && (!needsExit || !!intent.exit || !exit))) && (
                <p className="switch-notice">{intent.clarification}</p>
              )}
            {!stale &&
              !retry &&
              !selected &&
              !editing &&
              intent.advice?.subject === "passage" &&
              onDoor && (
                <button
                  className="switch-door"
                  type="button"
                  disabled={lock}
                  onClick={() => {
                    close();
                    onDoor();
                  }}
                >
                  <DoorClosed size={17} /> Preview closing the security door{" "}
                  <ChevronRight size={15} />
                </button>
              )}
            {!stale && !retry && !selected && alternatives(choices, "Alternative previews")}
            {!stale && !retry && !selected && intent.advice && !choices.length && (
              <p className="switch-notice">
                Those options are no longer available in this fight. Try another approach or explore
                the remaining tactics.
              </p>
            )}
            {!action && later?.length ? (
              <div className="switch-sequence">
                <ol aria-label="Your plan">
                  <li>
                    <b>Now</b>
                    {trickNames[plan.move]}
                    {plan.guard && " · " + plan.guard}
                    {exit ? " → " + dispatchExitLabel(exit) : ""}
                  </li>
                  {keepNext &&
                    later.map((p, i) => (
                      <li key={i}>
                        <b>{i ? "Then" : "Next"}</b>
                        {trickNames[p.move]}
                        {p.guard && " · " + p.guard}
                        {p.exit
                          ? " → " + dispatchExitLabel(p.exit)
                          : needsDispatchExit(p.move)
                            ? " · choose exit later"
                            : ""}
                      </li>
                    ))}
                </ol>
                <button type="button" disabled={lock} onClick={() => setKeepNext(!keepNext)}>
                  {keepNext ? "First step only" : "Restore plan"}
                </button>
              </div>
            ) : null}
            {idea && !selected && (intent.advice || intent.goal) && (
              <button
                className="switch-all"
                type="button"
                disabled={lock}
                aria-expanded={expand}
                onClick={() => setExpand(!expand)}
              >
                {expand ? "Hide other tactics" : "Explore other tactics"}
              </button>
            )}
            {idea && selected && (
              <button
                type="button"
                className="switch-change"
                aria-expanded={expand}
                disabled={lock}
                onClick={() => setExpand(!expand)}
              >
                {trickNames[selected]} <span>{expand ? "Hide tactics" : "Change tactic"}</span>
              </button>
            )}
            <div
              hidden={!selected && !!(intent.advice || intent.goal) && !expand}
              className={expand ? "switch-layout" : "switch-layout compact-plan"}
            >
              <div role="group" aria-label="Office tactics" className="switch-menu">
                <div className="switch-groups" role="group" aria-label="Tactic group">
                  {(["File & room", "Openings"] as const).map((label) => (
                    <button
                      key={label}
                      type="button"
                      disabled={lock}
                      aria-pressed={group === label}
                      onClick={() => {
                        if (group !== label || !selected)
                          choose(label === "Openings" ? "talk" : "handoff");
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {DISPATCH_MOVES.filter((move) => isOpening(move) === (group === "Openings")).map(
                  (move) => {
                    const Icon = icons[move],
                      used = room.state[move];
                    return (
                      <button
                        type="button"
                        key={move}
                        aria-pressed={selected === move}
                        disabled={lock}
                        onClick={() => choose(move)}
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
                  },
                )}
              </div>
              {!selected ? (
                <section className="switch-empty">
                  {intent.advice
                    ? "Try a reply or pick a preview. You decide when to spend your Action."
                    : "Choose a tactic to see who it affects, the odds and what it costs."}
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
                  {!(pitch && story) && <p>{method}</p>}
                  {selected === "report" &&
                    !action &&
                    room.guards.some((g) => !audience.includes(g)) && (
                      <p className="switch-sight">
                        Unaffected here ·{" "}
                        {room.guards
                          .filter((g) => !audience.includes(g))
                          .map((g) => g.name)
                          .join(", ")}
                      </p>
                    )}
                  {!action && selected && addressesGuard(selected) && (
                    <label className="switch-sight">
                      Address{" "}
                      <select
                        disabled={lock}
                        value={guard ?? ""}
                        onChange={(e) => setGuard(e.target.value || undefined)}
                        className="bg-slate-950 text-white border border-teal-700 rounded p-2"
                      >
                        <option value="">
                          {needsListener(selected)
                            ? "Choose one guard"
                            : selected !== "doubt"
                              ? "All eligible guards"
                              : "Nearest eligible guard"}
                        </option>
                        {guard && !room.guards.some((g) => g.name === guard) && (
                          <option value={guard} disabled>
                            {guard} · unavailable
                          </option>
                        )}
                        {room.guards.map((g) => (
                          <option key={g.id} value={g.name}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {watch &&
                    !action &&
                    selected &&
                    [
                      "alibi",
                      "lead",
                      "sign",
                      "rift",
                      "report",
                      "talk",
                      "doubt",
                      "scatter",
                      "bluff",
                      "intercom",
                      "noise",
                      "reinforcements",
                    ].includes(selected) && (
                      <p className="switch-sight">
                        {watch.actor.name} ·{" "}
                        {audience.some((g) => g.id === watch.actor.id)
                          ? "Success breaks the watch on " + watch.label
                          : "Still watching " + watch.label}
                      </p>
                    )}
                  {reason && (
                    <p role="status" className="switch-notice">
                      {reason}
                      {idea &&
                        !sheet.pinned &&
                        story &&
                        !stale &&
                        !retry &&
                        room.actionReady &&
                        !audience.length && (
                          <span className="switch-tip">
                            {" "}
                            Pin the plan. If a better square is in reach, Find a spot previews the
                            walk.
                          </span>
                        )}
                    </p>
                  )}
                  {alternatives(pivots, "Try from here")}
                  {(asksWithdrawal(plan.move) || selected === "doubt") &&
                    audience[0] &&
                    !action && (
                      <p className="switch-sight">
                        {plan.guard ? "Selected guard" : "Nearest eligible guard"} ·{" "}
                        {audience[0].name}
                      </p>
                    )}
                  {(attention || selected === "alibi") && !action && !!audience.length && (
                    <div className="switch-opening">
                      <span>In reach · {affected}</span>
                      {!room.taken && !room.state.handoff && room.witness && (
                        <strong>
                          {watchers.length
                            ? "Could still see a handoff · " +
                              watchers.map((g) => g.name).join(", ")
                            : "On success · no witnesses from these positions"}
                        </strong>
                      )}
                    </div>
                  )}
                  {selected === "handoff" && opening && !action && (
                    <p className="switch-sight">
                      Distracted through R{opening.through} ·{" "}
                      {room.guards
                        .filter((g) => opening.guards.includes(g.id))
                        .map((g) => g.name)
                        .join(", ") || "No remaining guard"}
                    </p>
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
                  {!canReply && map}
                  {selected === "handoff" &&
                    !action &&
                    room.guards.map((g) => {
                      const through = alibiThrough(room.state, room.round, g.id);
                      return through ? (
                        <p className="switch-sight" key={g.id}>
                          {g.name} · Watching you through R{through}
                        </p>
                      ) : null;
                    })}

                  {!action && selected === "handoff" && (
                    <div className="switch-sight">
                      <Eye size={16} />
                      <span>
                        Can see the exchange ·{" "}
                        {audience.length
                          ? reveal
                            ? audience.map((g) => g.name).join(", ")
                            : audience.length + " of " + room.guards.length
                          : "Nobody"}
                        {selected === "handoff" &&
                          audience.length > 0 &&
                          (audience.length === room.guards.length
                            ? " · Every guard will see who has the file. Hide it first to bluff with a decoy. You can still occupy a witness with Protect someone."
                            : " · Witnesses won’t fall for a diversion.")}
                      </span>
                    </div>
                  )}
                  {selected === "handoff" &&
                    !lock &&
                    followUp.length + 1 < MAX_DISPATCH_STEPS &&
                    alternatives(protectHandoff(room, plan, followUp), "Set up the handoff first")}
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
                            " " +
                            (m.value < 0 ? "−" : "+") +
                            " " +
                            m.label +
                            " " +
                            Math.abs(m.value),
                        )
                        .join("")}{" "}
                      + d10 · beat DV{check.against}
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
                  {!action && keepNext && !!later?.length && (
                    <p className="switch-later">
                      One Action per step. Preview again next turn. Nothing runs automatically.
                    </p>
                  )}
                </section>
              )}
            </div>
          </div>
        </div>
        <footer>
          {correcting ? (
            <span role="status">Review your reply first</span>
          ) : selected && !action && !lock && (idea || sheet.pinned) ? (
            <button
              className="switch-pin"
              type="button"
              title={
                sheet.pinned
                  ? "Remove the suggestion"
                  : "Keep this suggestion until refresh. No roll or Action."
              }
              onClick={() => sheet.pin(sheet.pinned ? [] : [plan, ...followUp])}
            >
              {sheet.pinned ? "Clear plan" : "Pin plan"}
            </button>
          ) : (
            <span>One try per tactic</span>
          )}
          <button type="button" disabled={busy} onClick={close}>
            Back
          </button>
          <button
            type="button"
            disabled={!legal}
            onClick={() => {
              if (legal) confirm(plan, luck, followUp);
            }}
          >
            {retry ? "Retry same roll" : "Roll · 1 Action"}
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
