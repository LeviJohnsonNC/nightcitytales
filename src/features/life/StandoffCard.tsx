import { useEffect, useRef, useState } from "react";
import {
  listed,
  standoffAfter,
  standoffLine,
  standoffMoves,
  type OwnMove,
  type StandoffChoice,
  type StandoffIdea,
  type StandoffRoll,
} from "@/engine";
import type { CheckRoll, PendingCheck } from "@/features/play/checkPrompt";
import type { CheckPreview } from "@/features/play/rollCheck";
import { MOST_WORDS, type IdeaRead } from "./gm/ideaSchema";
import type { Facing } from "./gm/standoffOps";
import { useRollDetails } from "@/features/life/useRollDetails";
import { LifeCheckCard, LifeCheckResult } from "./LifeCheckCard";
import { howLong, isChoice, isRoll, moveWords, stakesOf, theyWant } from "./standoffWords";

export type StandoffRolled = {
  move: StandoffRoll;
  idea?: StandoffIdea;
  own?: OwnMove;
  pending: PendingCheck;
  roll: CheckRoll;
};
export type StandoffEnding =
  { move: StandoffChoice } | { move: "idea"; idea: Pick<StandoffIdea, "said" | "win" | "end"> };

/** How many ways out are laid out at once. The rest are one press away. */
const SHOWN = 4;
const worth = (edges: CheckPreview["helps"] = []) =>
  edges.map((e) => `${e.label} +${e.value}`).join(", ");

/** The scene stopped on the first blow, and there is still everything to do about it. */
export function StandoffCard({
  facing,
  job = false,
  beside,
  about,
  theirs,
  mate,
  own,
  calls = [],
  onCall,
  cash,
  said = "",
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
  job?: boolean;
  /** Whoever is about to step in on their side. */
  beside: string[];
  /** What a fight in a story would be about, and which of their own does as they say in it. */
  about?: string | undefined;
  mate?: string | undefined;
  /** Whoever these came for, who stays whether the player does or not. */
  theirs?: string | undefined;
  /** What only they could do about it: their Role's move, a friend, something in the room. */
  own: readonly OwnMove[];
  /** Whoever would come if they were called, which takes no roll. */
  calls?: readonly { key: string; name: string; says: string }[];
  onCall?: (key: string) => void;
  cash: number;
  /** What they had just typed when it came to this, which nobody has answered yet. */
  said?: string | undefined;
  busy: boolean;
  luckRemaining: number;
  /** What one of them would be, as a check. */
  check: (move: StandoffRoll, idea?: StandoffIdea, own?: OwnMove) => PendingCheck | null;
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
  const [chosen, setChosen] = useState<Omit<StandoffRolled, "pending" | "roll"> | null>(null);
  const [all, setAll] = useState(false);
  const more = useRef<HTMLUListElement>(null);
  const [asked, setAsked] = useState<StandoffChoice | null>(null);
  const [words, setWords] = useState(said.slice(0, MOST_WORDS));
  const [answer, setAnswer] = useState("");
  const [reading, setReading] = useState(false);
  const [landed, setLanded] = useState<(StandoffRolled & { n: number }) | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const detailsFor = useRollDetails();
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

  const pending = chosen ? check(chosen.move, chosen.idea, chosen.own) : null;
  const saving = !!landed && landed.n === tries.length;
  const line = tries.length ? standoffLine(standoffAfter(fight, tries.slice(0, -1)), standoff) : "";

  if (chosen && pending && !saving) {
    const stakes = stakesOf(
      chosen.move,
      listed([standoff.against[0]!.name]),
      chosen.own?.idea ?? chosen.idea,
    );
    const directly = (s: string) =>
      s
        .replace(/^the player gets/, "you get")
        .replace(
          /, and there is less patience left$/,
          standoff.left === 1 ? " and they swing first" : " and lose patience",
        );
    return (
      <div>
        <LifeCheckCard
          disclosure={detailsFor(pending.eventId + pending.skillId + tries.length)}
          key={pending.eventId + pending.skillId}
          pending={pending}
          job={job}
          stakes={{ win: directly(stakes.win), lose: directly(stakes.lose) }}
          focusHeading
          busy={waiting}
          luckRemaining={luckRemaining}
          odds={(luck) => odds(pending, luck)}
          roll={(luck) => roll(pending, luck)}
          onLanded={(rolled) => {
            const now = { ...chosen, pending, roll: rolled };
            // A fast save can advance tries before the effect clears the
            // choice. Keep the receipt mounted through both dice.
            setChosen(null);
            setLanded({ ...now, n: tries.length });
            onRolled(now);
          }}
          backLabel={job ? "Not what I meant" : "Something else"}
          onBack={() => {
            setChosen(null);
            requestAnimationFrame(() => heading.current?.focus());
          }}
        />
      </div>
    );
  }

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

  const offer = (as: PendingCheck | null) => {
    const seen = as && odds(as, 0);
    return { percent: seen?.percent, helps: worth(seen?.helps) };
  };
  const usual = moves
    .filter((move) => move !== "leave" && move !== "undo")
    .map((move) => {
      const as = isRoll(move) ? check(move) : null;
      return {
        key: move as string,
        ...moveWords(move, facing, cash, as?.skillName ?? ""),
        ...offer(as),
        pick: () => {
          if (isRoll(move)) setChosen({ move });
          else if (isChoice(move)) onEnd({ move });
        },
      };
    });
  const coming = calls.map(({ key, name, says }) => ({
    ...{ key: `call:${key}`, name, says, can: true, percent: undefined, helps: undefined },
    pick: () => onCall?.(key),
  }));
  const mine = own.flatMap((o) => {
    const as = check(o.move, undefined, o);
    return as
      ? [
          {
            key: o.move as string,
            name: o.name,
            says: `${as.skillName}. ${o.says}`,
            can: true,
            ...offer(as),
            pick: () => setChosen({ move: o.move, own: o }),
          },
        ]
      : [];
  });
  // What only they could do comes first, and then whatever is most likely to work.
  const likely = (o: (typeof usual)[number]) => (o.can ? (o.percent ?? 100) : -1);
  const offers = [...coming, ...mine, ...usual.sort((a, b) => likely(b) - likely(a))];
  const limit = job ? 2 : SHOWN;
  const hidden = offers.length > limit + 1 && !all ? offers.length - limit : 0;
  const quiet = moves.filter((move) => move === "leave" || move === "undo");
  const picked = asked && moveWords(asked, facing, cash, "");
  const last = landed && (saving || landed.n === tries.length - 1) ? landed : null;

  const choices = (
    <div className="life-standoff-foot">
      <button type="button" className="life-check-button" disabled={waiting} onClick={onFight}>
        Fight
      </button>
      {job && !edge && (
        <button
          type="button"
          className="life-link"
          disabled={waiting}
          onClick={() => document.getElementById("life-standoff-words")?.focus()}
        >
          My own idea
        </button>
      )}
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
  );
  return (
    <section
      className="life-check life-standoff"
      aria-labelledby={!saving ? "life-standoff" : undefined}
      aria-label={saving ? "Saving the roll" : undefined}
    >
      {last && (
        <LifeCheckResult
          disclosure={detailsFor(last.pending.eventId + last.pending.skillId + last.n)}
          roll={last.roll}
          compact={job}
          live={job}
          skillName={last.pending.skillName}
          intent={last.pending.intent}
          luckLeft={saving ? undefined : luckRemaining}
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
            {job && (facing.room?.name || facing.where) && (
              <p className="job-fight-place">{facing.room?.name || facing.where}</p>
            )}
            <h2 id="life-standoff" ref={heading} tabIndex={-1}>
              You against {listed(against.map((f) => f.name))}
            </h2>
            <p>
              {theyWant(facing)}{" "}
              {beside.length ? `On your side if it starts: ${listed(beside)}.` : ""}
              {mate && ` ${mate} does what you say.`}
            </p>
            {theirs && (
              <p>
                They came for {theirs}. Walk away from this and {theirs} is on their own with it.
              </p>
            )}
            {about && (
              <p>
                <strong>{about.replace(/([^.?!])$/, "$1.")}</strong>
              </p>
            )}
            {!last && line && <p className="life-check-outcome">{line}</p>}
          </div>
          {job && choices}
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
              <ul className="life-standoff-moves" ref={more}>
                {offers.slice(0, offers.length - hidden).map((o, i) => (
                  <li key={o.key}>
                    <button
                      type="button"
                      data-own={i < coming.length + mine.length}
                      disabled={waiting || !o.can}
                      onClick={o.pick}
                    >
                      <strong>{o.name}</strong>
                      <span>
                        {o.says}
                        {o.helps && <em> {o.helps}</em>}
                      </span>
                      {o.percent !== undefined && (
                        <b>
                          {o.percent}%<span className="sr-only"> chance</span>
                        </b>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
              {hidden > 0 && (
                <button
                  type="button"
                  className="life-link life-standoff-more"
                  onClick={() => {
                    setAll(true);
                    // The button is about to go, and the first of what it brought is next.
                    requestAnimationFrame(() =>
                      more.current?.children[limit]?.querySelector("button")?.focus(),
                    );
                  }}
                >
                  {hidden} more ways out
                </button>
              )}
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
                    placeholder="Kill the lights. Start singing. Lie."
                    onChange={(e) => setWords(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="life-check-button life-standoff-try"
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
          {!job && choices}
        </>
      )}
    </section>
  );
}
