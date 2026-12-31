import { useEffect, useId, useRef, useState, type ReactNode, type Ref } from "react";
import type { GmStakes } from "@/engine/ledger";
import type { CheckResult } from "@/engine/dice";
import { clampLuckSpend } from "@/engine/luck";
import { GlassDie } from "@/features/dice/GlassDie";
import { unlockDiceSound } from "@/features/dice/fx";
import { LuckStepper } from "@/features/play/LuckStepper";
import type { CheckRoll, PendingCheck } from "@/features/play/checkPrompt";
import type { CheckPreview } from "@/features/play/rollCheck";
import { lifeCheckVerdict } from "./lifeCheckView";
import type { RollDetails } from "./useRollDetails";
import "./lifeCheckCard.css";

const signed = (value: number) => (value < 0 ? `−${Math.abs(value)}` : `+${value}`);
const term = (value: number) => (value < 0 ? `− ${Math.abs(value)}` : `+ ${value}`);

/** Keep the skill, intent and disclosure in place when the result takes over. */
function Plate({
  skillName,
  intent,
  base,
  target,
  heading,
  note,
  details,
  disclosure: { expanded, toggle },
  status,
  children,
  landed = false,
  compact = false,
}: {
  skillName: string;
  intent?: string | undefined;
  base: number;
  target: string;
  heading?: Ref<HTMLHeadingElement>;
  note?: ReactNode;
  details: ReactNode;
  disclosure: RollDetails;
  status?: string | null;
  children: ReactNode;
  landed?: boolean;
  compact?: boolean;
}) {
  const id = useId();
  const card = useRef<HTMLElement>(null);
  // A receipt or a new line above the check can move the verdict offscreen.
  // Only follow a card already in view. Never jump past unread narration.
  useEffect(() => {
    const node = card.current;
    if (!node?.closest(".life-main")) return;
    const frame = requestAnimationFrame(() => {
      const rect = node.getBoundingClientRect();
      if (rect.top < 0 || rect.top > innerHeight - 64 || rect.bottom <= innerHeight - 16) return;
      const target = rect.height <= innerHeight - 108 ? node : node.querySelector(".gc-stripe");
      target?.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [status, expanded]);
  const title = intent?.trim();
  return (
    <section
      ref={card}
      className={`life-check gc-card${landed ? " life-check-result" : ""}${landed && compact ? " job-result" : ""}`}
      aria-label={landed ? `${skillName} check result` : "Required check"}
      data-state={landed ? "landed" : "pending"}
    >
      <div className="gc-shell">
        <div className="gc-plate">
          <header className="gc-header">
            <div className="gc-meta">
              <svg
                viewBox="0 0 24 24"
                width="22"
                height="22"
                aria-hidden
                fill="none"
                stroke="currentColor"
                strokeWidth="2.15"
              >
                <rect x="5" y="5" width="14" height="14" rx="1.25" />
                <path d="M8 1v4m4-4v4m4-4v4M8 19v4m4-4v4m4-4v4M1 8h4m-4 4h4m-4 4h4m14-8h4m-4 4h4m-4 4h4" />
              </svg>
              <span>{skillName}</span>
              {Number.isFinite(base) && <b>{signed(base)}</b>}
              <i aria-hidden />
              <b>{target}</b>
              <button
                className="gc-info"
                type="button"
                aria-expanded={expanded}
                aria-controls={id}
                aria-label="Roll details"
                onClick={toggle}
              >
                <span>Roll </span>details
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden
                >
                  <path d="M2 5.5 8 11.5 14 5.5" />
                </svg>
              </button>
            </div>
            <h2 ref={heading} tabIndex={-1} className={compact ? "sr-only" : undefined}>
              {title ? title[0]!.toUpperCase() + title.slice(1) : `${skillName} check`}
            </h2>
            {note}
          </header>
          {children}
          <div id={id} className="gc-terms" hidden={!expanded}>
            {details}
          </div>
        </div>
      </div>
    </section>
  );
}

function Formula({
  label,
  terms,
  total,
  die,
}: {
  label?: string;
  terms: { label: string; value: number }[];
  total: number;
  die?: number | undefined;
}) {
  const parts = terms.map(
    ({ label, value }, i) =>
      `${value < 0 ? "− " : i === 0 && die === undefined ? "" : "+ "}${label} ${Math.abs(value)}`,
  );
  return (
    <div className="gc-formula">
      {label && <b>{label} · </b>}
      {die !== undefined && `d10 ${die} `}
      {parts.join(" ")} = {die === undefined ? signed(total) : total}
    </div>
  );
}

function Equation({ result }: { result: CheckResult }) {
  const [base, extra] = result.rolls;
  if (!Number.isFinite(result.modifier)) return <>{result.formula}</>;
  return (
    <>
      {base}
      {extra !== undefined && ` ${result.critical === "failure" ? "−" : "+"} ${extra}`}{" "}
      {term(result.modifier)} = {result.total}
    </>
  );
}

function RollFace({
  result,
  animate,
  onSettled,
}: {
  result?: CheckResult | undefined;
  animate?: boolean;
  onSettled?: () => void;
}) {
  return (
    <GlassDie
      sides={10}
      inspect
      warm={!result}
      value={result?.rolls[0] ?? null}
      extra={result?.rolls[1]}
      subtract={result?.critical === "failure"}
      animate={animate}
      onSettled={onSettled}
    />
  );
}

type Reveal =
  | { stage: "actor"; roll: CheckRoll }
  | { stage: "opponent-ready" | "opponent"; roll: Extract<CheckRoll, { kind: "opposed" }> };

export function LifeCheckCard({
  disclosure,
  pending,
  job = false,
  stakes,
  backLabel = "Something else",
  focusHeading = false,
  busy,
  luckRemaining,
  odds,
  roll,
  onLanded,
  onBack,
}: {
  disclosure: RollDetails;
  pending: PendingCheck;
  job?: boolean;
  stakes?: Pick<GmStakes, "win" | "lose"> | null;
  backLabel?: string;
  focusHeading?: boolean;
  busy: boolean;
  luckRemaining: number;
  odds: (luck: number) => CheckPreview | null;
  roll: (luck: number) => CheckRoll;
  onLanded: (roll: CheckRoll, restoreFocus: boolean) => void;
  onBack?: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const locked = useRef(false);
  const [dedicated, setDedicated] = useState(0);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const luck = clampLuckSpend(dedicated, luckRemaining);
  const preview = odds(luck);
  const next = luck < luckRemaining ? odds(luck + 1) : null;
  const opposition = pending.opposition;
  const risks = job && (stakes?.win || stakes?.lose) ? stakes : null;
  const rolling = reveal?.stage === "actor" || reveal?.stage === "opponent";
  const actor = reveal?.roll.kind === "opposed" ? reveal.roll.result.actor : reveal?.roll.result;
  const theirs = reveal && reveal.stage !== "actor" ? reveal : null;
  const base = preview?.base ?? pending.base;

  useEffect(() => {
    if (focusHeading) heading.current?.focus();
  }, [focusHeading, pending.eventId]);
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const node = button.current;
      if (
        !node ||
        e.defaultPrevented ||
        e.key !== "Enter" ||
        e.isComposing ||
        e.altKey ||
        e.shiftKey ||
        e.metaKey ||
        e.ctrlKey
      )
        return;
      if (e.target !== node && e.target !== heading.current && e.target !== document.body) return;
      if (
        document.querySelector("dialog[open], [aria-modal=true]") ||
        !node.getClientRects().length
      )
        return;
      if (e.target === document.body) {
        const rect = node.getBoundingClientRect();
        if (
          rect.top >= innerHeight ||
          rect.bottom <= 0 ||
          document.querySelectorAll(".gc-roll").length !== 1
        )
          return;
      }
      e.preventDefault();
      if (e.repeat || node.getAttribute("aria-disabled") === "true") return;
      node.focus({ preventScroll: true });
      node.click();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);

  const start = () => {
    if (busy || rolling || locked.current) return;
    unlockDiceSound();
    locked.current = true;
    // Jobs commit both sides and the Luck spend at the first press.
    // The receipt plays those faces, even if the narration is still loading.
    if (job) {
      onLanded(roll(luck), document.activeElement === button.current);
      return;
    }
    if (theirs) setReveal({ ...theirs, stage: "opponent" });
    else if (!reveal) setReveal({ stage: "actor", roll: roll(luck) });
  };
  const land = () => {
    if (!reveal || !rolling) return;
    if (reveal.stage === "actor" && reveal.roll.kind === "opposed") {
      locked.current = false;
      setReveal({ stage: "opponent-ready", roll: reveal.roll });
    } else onLanded(reveal.roll, document.activeElement === button.current);
  };
  const target = opposition
    ? `${opposition.npcName} ${signed(preview?.against ?? opposition.base)}`
    : `DV ${pending.dv}`;
  const action = rolling ? "Rolling…" : theirs ? `Roll ${opposition?.npcName}’s d10` : "Roll d10";
  return (
    <Plate
      disclosure={disclosure}
      compact={!!risks}
      skillName={pending.skillName}
      intent={pending.intent}
      base={base}
      target={target}
      heading={heading}
      note={
        <>
          {risks && (
            <div className="job-stakes">
              {risks.win && (
                <p>
                  <strong>Success</strong> {risks.win}
                </p>
              )}
              {risks.lose && (
                <p>
                  <strong className="job-risk">Risk</strong> {risks.lose}
                </p>
              )}
            </div>
          )}
          {!!preview?.helps.length && (
            <p className="gc-helps">
              On your side · {preview.helps.map((e) => `${e.label} ${signed(e.value)}`).join(", ")}
            </p>
          )}
          {pending.woundPenalty !== 0 && (
            <p className="gc-caution">Wounds {signed(pending.woundPenalty)} on this check.</p>
          )}
          {pending.reads && (
            <p>
              {pending.reads.label}. {pending.reads.blurb}{" "}
              {pending.reads.costsTrust && "They will be more guarded, win or lose."}
            </p>
          )}
          {opposition && (
            <p>
              {job ? "One throw rolls both sides." : "Roll yours first, then theirs."} Ties go to
              the defender.
            </p>
          )}
        </>
      }
      details={
        <>
          {risks && pending.intent && <p>{pending.intent}</p>}
          <Formula
            terms={[
              { label: pending.stat.toUpperCase(), value: pending.statValue },
              { label: pending.skillName, value: pending.skillLevel },
              ...(preview?.modifiers ?? []),
            ]}
            total={base}
          />
          {opposition && (
            <Formula
              label={opposition.npcName}
              terms={[
                { label: opposition.stat.toUpperCase(), value: opposition.statValue },
                { label: opposition.skillName, value: opposition.skillLevel },
              ]}
              total={preview?.against ?? opposition.base}
            />
          )}
          <p>
            {opposition ? "Beat the opposing total." : "Beat the DV. A tie fails."} A natural 10
            adds one more d10. A natural 1 subtracts one.
          </p>
          <p>Each point of Luck adds 1. You spend it when you roll.</p>
        </>
      }
    >
      <div className="gc-stripe">
        <RollFace result={actor} animate={reveal?.stage === "actor"} onSettled={land} />
        <div className="gc-readout">
          <div className="gc-digits">
            <strong className="gc-number">
              {theirs ? actor?.total : preview ? `${preview.percent}%` : signed(base)}
            </strong>
            <span className="gc-unit">
              {theirs ? "your total" : preview ? "chance" : "modifier"}
            </span>
          </div>
          <div className="gc-equation">
            {theirs && actor ? (
              <Equation result={actor} />
            ) : next ? (
              `${luck ? "1 more" : "1 Luck"} → ${next.percent}%`
            ) : luckRemaining === 0 ? (
              "Luck pool empty"
            ) : luck === luckRemaining ? (
              "All Luck selected"
            ) : (
              "Roll to resolve"
            )}
          </div>
        </div>
        <div className={`gc-choice${theirs ? " gc-opposing" : ""}`}>
          {theirs ? (
            <RollFace
              result={theirs.stage === "opponent" ? theirs.roll.result.opponent : undefined}
              animate={theirs.stage === "opponent"}
              onSettled={land}
            />
          ) : (
            <LuckStepper
              value={luck}
              remaining={luckRemaining}
              onChange={setDedicated}
              disabled={busy || !!reveal}
            />
          )}
          <div className="gc-action">
            <button
              type="button"
              ref={button}
              className="gc-roll"
              aria-keyshortcuts="Enter"
              aria-disabled={busy || rolling}
              aria-label={luck && !reveal ? `Roll d10 with ${luck} Luck` : action}
              onClick={start}
            >
              <span>{action}</span>
              <svg
                width="21"
                height="21"
                viewBox="0 0 22 22"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                aria-hidden
              >
                <path d="M19 3v9q0 2-2 2H3m5-5-5 5 5 5" />
              </svg>
            </button>
          </div>
        </div>
      </div>
      <span role="status" aria-atomic="true" className="sr-only">
        {rolling
          ? "Rolling."
          : theirs
            ? `Your total is ${actor?.total}. Roll the opposing die.`
            : `${luck} Luck selected. ${luckRemaining - luck} remaining. ${preview ? preview.percent + "% chance." : ""}`}
      </span>
      {onBack && !reveal && (
        <button type="button" className="life-link gc-back" onClick={onBack} disabled={busy}>
          {backLabel}
        </button>
      )}
    </Plate>
  );
}

export function LifeCheckResult({
  disclosure,
  roll,
  skillName,
  intent,
  outcome,
  status,
  recovery,
  summaryRef,
  luckLeft,
  compact = false,
  live = false,
  setup,
}: {
  disclosure: RollDetails;
  roll: CheckRoll;
  skillName: string;
  intent?: string | undefined;
  outcome: ReactNode;
  status: string | null;
  recovery: ReactNode;
  summaryRef: Ref<HTMLDivElement>;
  luckLeft?: number | undefined;
  compact?: boolean;
  live?: boolean;
  setup?: string | undefined;
}) {
  const actor = roll.kind === "opposed" ? roll.result.actor : roll.result;
  const rival = roll.kind === "opposed" ? roll.result.opponent : null;
  const name = roll.kind === "opposed" ? roll.result.opponentSide.name : undefined;
  const target = rival
    ? Number.isFinite(rival.modifier)
      ? `${name} ${signed(rival.modifier)}`
      : (name ?? "Opponent")
    : `DV ${actor.dv}`;
  const verdict = lifeCheckVerdict(roll);
  // A newly committed Job throw arrives here immediately. A reloaded
  // receipt, or a Life die already shown on the prompt, is always quiet.
  const [showing, setShowing] = useState<"actor" | "rival" | null>(
    compact && live ? "actor" : null,
  );
  return (
    <Plate
      disclosure={disclosure}
      status={status}
      landed
      compact={compact}
      skillName={skillName}
      intent={intent}
      base={actor.modifier}
      target={target}
      details={
        <>
          {compact && intent && <p>{intent}</p>}
          {setup && <p>{setup}</p>}
          <Formula
            {...(rival ? { label: "You" } : {})}
            die={actor.rolls[0]}
            terms={actor.modifiers ?? []}
            total={actor.total}
          />
          {rival && (
            <Formula
              label={name!}
              die={rival.rolls[0]}
              terms={rival.modifiers ?? []}
              total={rival.total}
            />
          )}
        </>
      }
    >
      <div className={`gc-stripe${rival ? " gc-versus" : ""}`} data-showing={showing ?? undefined}>
        <RollFace
          result={actor}
          animate={showing === "actor"}
          onSettled={() => setShowing(rival ? "rival" : null)}
        />
        <div className="gc-readout">
          <div className="gc-digits">
            <strong className="gc-number">{actor.total}</strong>
            <span className="gc-unit">{rival ? "You" : `vs ${target}`}</span>
          </div>
          <div className="gc-equation">
            <Equation result={actor} />
          </div>
        </div>
        {rival && (
          <>
            <RollFace
              result={rival}
              animate={showing === "rival"}
              onSettled={() => setShowing(null)}
            />
            <div className="gc-readout">
              <div className="gc-digits">
                <strong className="gc-number">{rival.total}</strong>
                <span className="gc-unit">{name}</span>
              </div>
              <div className="gc-equation">
                <Equation result={rival} />
              </div>
            </div>
          </>
        )}
        <div className="gc-mark">
          <div
            className="gc-stamp"
            ref={summaryRef}
            tabIndex={-1}
            data-success={roll.result.success}
            data-long={verdict.length > 14 || undefined}
          >
            {verdict}
          </div>
        </div>
      </div>
      {(status || outcome || recovery || roll.luckSpent > 0) && (
        <div className="gc-scene">
          <svg
            aria-hidden
            viewBox="0 0 55 26"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M1 14h4c2 0 2 4 4 4s3-10 5-10 4 15 6 15S24 2 27 2s4 23 7 23S38 8 41 8s2 10 5 10 2-4 5-4h3" />
          </svg>
          <div>
            {status && <p>{status}</p>}
            {outcome}
            {recovery}
            {roll.luckSpent > 0 && (
              <div className="gc-cost">
                −{roll.luckSpent} Luck{luckLeft !== undefined && ` · ${luckLeft} left`}
              </div>
            )}
          </div>
        </div>
      )}
    </Plate>
  );
}
