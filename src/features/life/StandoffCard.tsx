import { useEffect, useRef, useState } from "react";
import {
  listed,
  standoffAfter,
  standoffLine,
  standoffMoves,
  type StandoffChoice,
  type StandoffIdea,
  type StandoffRoll,
} from "@/engine";
import type { CheckRoll, PendingCheck } from "@/features/play/checkPrompt";
import type { CheckPreview } from "@/features/play/rollCheck";
import { MOST_WORDS, type IdeaRead } from "./gm/ideaSchema";
import type { Facing } from "./gm/standoffOps";
import { LifeCheckCard, LifeCheckResult } from "./LifeCheckCard";
import { howLong, isChoice, isRoll, moveWords, theyWant } from "./standoffWords";

export type StandoffRolled = {
  move: StandoffRoll;
  idea?: StandoffIdea;
  pending: PendingCheck;
  roll: CheckRoll;
};
export type StandoffEnding =
  { move: StandoffChoice } | { move: "idea"; idea: Pick<StandoffIdea, "said" | "win" | "end"> };

/** The scene stopped on the first blow, and there is still everything to do about it. */
export function StandoffCard({
  facing,
  beside,
  cash,
  busy,
  luckRemaining,
  check,
  odds,
  roll,
  onRolled,
  unsaved,
  onRetry,
  onEnd,
  onIdea,
  onFight,
}: {
  facing: Facing;
  /** Whoever is about to step in on their side. */
  beside: string | undefined;
  cash: number;
  busy: boolean;
  luckRemaining: number;
  /** What one of them would be, as a check. */
  check: (move: StandoffRoll, idea?: StandoffIdea) => PendingCheck | null;
  odds: (pending: PendingCheck, luck: number) => CheckPreview | null;
  roll: (pending: PendingCheck, luck: number) => CheckRoll;
  onRolled: (rolled: StandoffRolled) => void;
  /** The dice landed and saving them failed. */
  unsaved: boolean;
  onRetry: () => void;
  onEnd: (ending: StandoffEnding) => void;
  onIdea: (words: string) => Promise<IdeaRead | null>;
  onFight: () => void;
}) {
  const { fight, standoff } = facing;
  const { against, tries, edge, patience, left } = standoff;
  const [chosen, setChosen] = useState<{ move: StandoffRoll; idea?: StandoffIdea } | null>(null);
  const [asked, setAsked] = useState<StandoffChoice | null>(null);
  const [words, setWords] = useState("");
  const [answer, setAnswer] = useState("");
  const [reading, setReading] = useState(false);
  const [landed, setLanded] = useState<(StandoffRolled & { n: number }) | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const moves = standoffMoves(fight, standoff, cash);
  const waiting = busy || reading;

  // A roll that settled nothing brings the player back here, with one less to spend.
  const seen = useRef(tries.length);
  useEffect(() => {
    if (seen.current === tries.length) return;
    seen.current = tries.length;
    setChosen(null);
    setAsked(null);
    setAnswer("");
    result.current?.focus();
  }, [tries.length]);

  const pending = chosen ? check(chosen.move, chosen.idea) : null;
  const saving = !!landed && landed.n === tries.length;
  const line = tries.length ? standoffLine(standoffAfter(fight, tries.slice(0, -1)), standoff) : "";

  if (chosen && pending && !saving)
    return (
      <div>
        <LifeCheckCard
          key={pending.eventId + pending.skillId}
          pending={pending}
          focusHeading
          busy={waiting}
          luckRemaining={luckRemaining}
          odds={(luck) => odds(pending, luck)}
          roll={(luck) => roll(pending, luck)}
          onLanded={(rolled) => {
            const now = { ...chosen, pending, roll: rolled };
            setLanded({ ...now, n: tries.length });
            onRolled(now);
          }}
          onBack={() => setChosen(null)}
        />
      </div>
    );

  const try_ = async () => {
    const said = words.trim();
    if (!said || waiting) return;
    setAnswer("");
    setAsked(null);
    setReading(true);
    const read = await onIdea(said).finally(() => setReading(false));
    if (!read) return;
    if (read.is === "said") setAnswer(read.says);
    else if (read.is === "works") onEnd({ move: "idea", idea: read.idea });
    else if (read.is === "roll") setChosen({ move: "idea", idea: read.idea });
    else if (isRoll(read.move)) setChosen({ move: read.move });
    else setAsked(read.move);
  };

  const offers = moves
    .filter((move) => move !== "leave" && move !== "undo")
    .map((move) => {
      const as = isRoll(move) ? check(move) : null;
      return {
        move,
        ...moveWords(move, facing, cash, as?.skillName ?? ""),
        percent: as ? odds(as, 0)?.percent : undefined,
      };
    });
  const quiet = moves.filter((move) => move === "leave" || move === "undo");
  const picked = asked && moveWords(asked, facing, cash, "");
  const last = landed && (saving || landed.n === tries.length - 1) ? landed : null;

  return (
    <section className="life-check life-standoff" aria-labelledby="life-standoff">
      {last && (
        <LifeCheckResult
          roll={last.roll}
          skillName={last.pending.skillName}
          summaryRef={result}
          status={saving && busy ? "Seeing what they make of it." : null}
          outcome={!saving && line && <p className="life-check-outcome">{line}</p>}
          recovery={
            saving &&
            unsaved &&
            !busy && (
              <div className="life-check-recovery">
                <p role="alert">That roll was not saved.</p>
                <button type="button" className="life-check-button" onClick={onRetry}>
                  Save the roll
                </button>
              </div>
            )
          }
        />
      )}
      {!saving && (
        <>
          <div className="life-check-heading">
            <h2 id="life-standoff" ref={heading} tabIndex={-1}>
              You against {listed(against.map((f) => f.name))}
            </h2>
            <p>
              {theyWant(facing)} {beside ? `${beside} is with you.` : ""}
            </p>
            {!last && line && <p className="life-check-outcome">{line}</p>}
          </div>
          {!edge && (
            <>
              <p className="life-standoff-patience">
                <span aria-hidden="true" className="life-standoff-dots">
                  {Array.from({ length: patience }, (_, i) => (
                    <i key={i} data-left={i < left} />
                  ))}
                </span>
                {howLong(facing)}
              </p>
              <ul className="life-standoff-moves">
                {offers.map(({ move, name, says, can, percent }) => (
                  <li key={move}>
                    <button
                      type="button"
                      disabled={waiting || !can}
                      onClick={() => {
                        if (isRoll(move)) setChosen({ move });
                        else if (isChoice(move)) onEnd({ move });
                      }}
                    >
                      <strong>{name}</strong>
                      <span>{says}</span>
                      {percent !== undefined && (
                        <b>
                          {percent}%<span className="sr-only"> chance</span>
                        </b>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
              <form
                className="life-standoff-own"
                onSubmit={(e) => {
                  e.preventDefault();
                  void try_();
                }}
              >
                <label htmlFor="life-standoff-words">Or do something else entirely</label>
                <div>
                  <input
                    id="life-standoff-words"
                    value={words}
                    maxLength={MOST_WORDS}
                    readOnly={waiting}
                    autoComplete="off"
                    placeholder="Tell him his boss owes you. Kill the lights. Start singing."
                    onChange={(e) => setWords(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="life-check-button"
                    disabled={waiting || !words.trim()}
                  >
                    {reading ? "Thinking…" : "Try it"}
                  </button>
                </div>
                <p role="status">{answer}</p>
              </form>
            </>
          )}
          {picked && asked && (
            <div className="life-standoff-asked">
              <p>{picked.says}.</p>
              <button
                type="button"
                className="life-check-button"
                disabled={waiting || !picked.can}
                onClick={() => onEnd({ move: asked })}
              >
                {picked.name}
              </button>
            </div>
          )}
          <div className="life-standoff-foot">
            <button
              type="button"
              className="life-check-button"
              disabled={waiting}
              onClick={onFight}
            >
              Fight
            </button>
            {quiet.map((move) => {
              const { name, says } = moveWords(move, facing, cash, "");
              return (
                <button
                  key={move}
                  type="button"
                  className="life-link"
                  disabled={waiting}
                  title={says}
                  onClick={() => isChoice(move) && onEnd({ move })}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
