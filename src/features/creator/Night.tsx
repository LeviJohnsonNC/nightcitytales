import { useEffect, useRef } from "react";
import { Check, Eye, Moon, Slash, Wallet, type LucideIcon } from "lucide-react";
import {
  nightCame,
  NIGHT_DEBT,
  nightLeft,
  nightOf,
  nightOptions,
  nightWords,
  type NightLeft,
  type Saw,
} from "@/engine";
import { useChargenStore } from "@/features/chargen/store";
import { HoloDie } from "@/features/dice/HoloDie";
import { nightBeat, nightNow } from "./past";
import { Marked } from "./Marked";
import { lineNow } from "./readback";
import { Photo } from "./Photo";
import { act, actLanded, showingNow, useSeat } from "./seat";

/** Who knows, in as few words as go on a button. */
const KNOWS: Record<Saw, string> = {
  friend: "{friend} knows",
  stranger: "A stranger knows",
  enemy: "{enemy^} knows",
};
/** What each moment can leave them with, said before they pick and again once it has. */
const STAKES: { icon: LucideIcon; risk: string; lost: string; kept: string }[] = [
  { icon: Slash, risk: "If it goes wrong: a scar", lost: "You have a scar", kept: "No scar" },
  {
    icon: Wallet,
    risk: `If it goes wrong: you owe ${NIGHT_DEBT}eb`,
    lost: `You owe ${NIGHT_DEBT}eb`,
    kept: "You owe nobody",
  },
  { icon: Eye, risk: "No roll. Pick who knows about it", lost: "", kept: "" },
];

/** What they have come out of it with so far, one mark for each moment that is over. */
function Kept({
  left,
  played,
  say,
}: {
  left: NightLeft;
  played: number;
  say: (t: string) => string;
}) {
  const bad = [left.scar, left.debt > 0, false];
  return (
    <ul className="night-kept" aria-label="What stays with you">
      {STAKES.slice(0, played).map(({ icon: Icon, lost, kept }, i) => (
        <li key={i} data-lost={bad[i] || undefined}>
          {bad[i] || i === 2 ? <Icon aria-hidden /> : <Check aria-hidden />}
          {i === 2 ? say(left.saw ? KNOWS[left.saw] : "") : bad[i] ? lost : kept}
        </li>
      ))}
    </ul>
  );
}

/**
 * Scene 11. The night it went wrong, played: what it is first, then three moments with three
 * things to do in each and one real roll. It has happened once it has been played, and it is
 * not played again.
 */
export function Night() {
  const state = useChargenStore();
  const seat = useSeat();
  const { came, back } = seat;
  const now = nightNow(state);
  const words = useRef<HTMLDivElement>(null);
  const shown = nightBeat(state, !!came);
  useEffect(() => {
    words.current?.scrollTo(0, 0);
  }, [shown, came]);
  const night = now && nightOf(now.soFar.id);
  if (!now || !night) return null;
  const { soFar, cast, actor } = now;
  const say = (text: string) => nightWords(text, cast);

  if (nightLeft(soFar).over && !came) {
    const line = lineNow("night", state);
    return (
      <div className="night" data-over>
        <div className="night-after">
          <Photo />
          <h2>
            {showingNow(state, seat).morning ? "The morning after" : "And then it was morning"}
          </h2>
          {line && (
            <p>
              <Marked line={line} />
            </p>
          )}
          <Kept left={nightLeft(soFar)} played={3} say={say} />
        </div>
      </div>
    );
  }

  if (!back && !soFar.turns.length)
    return (
      <div className="night">
        <div className="night-words night-first">
          <p className="night-where">
            <Moon aria-hidden /> One night from your past
          </p>
          <h2>Everybody has one bad night. This is yours.</h2>
          <p className="night-text">
            It already happened. You decide how. Pick what you did, three times over, and the dice
            say how it went. The number beside each one is your chance.
          </p>
          <p className="night-text">
            You get through it either way. <b>What goes wrong stays with you.</b>
          </p>
        </div>
      </div>
    );

  const beat = night.beats[shown]!;
  const turn = came && soFar.turns[shown];
  const { result = null, landed = false } = came ?? {};
  const { icon: Stake, risk } = STAKES[shown]!;
  return (
    <div className="night">
      <div ref={words} className="night-words" key={`${shown}${!!came}`}>
        <p className="night-where">
          <Moon aria-hidden /> {night.name}
          <span>
            <small>
              Moment {shown + 1} of {night.beats.length}
            </small>
            {night.beats.map((_, i) => (
              <i key={i} data-on={i <= shown || undefined} />
            ))}
          </span>
        </p>
        {turn ? (
          <>
            <h2>{say(nightOptions(night, shown, actor)[turn.pick]?.do ?? "")}</h2>
            {result && (
              <div className="night-roll">
                <HoloDie
                  sides={10}
                  value={result.rolls[0]!}
                  extra={result.rolls[1]}
                  subtract={result.critical === "failure"}
                  autoRoll="mount"
                  size={72}
                  label="The bad night"
                  onSettled={actLanded}
                />
                <p role="status" data-won={landed ? !!result.success : undefined}>
                  {landed && <b>{result.success ? "Made it" : "Not this time"}</b>}
                </p>
              </div>
            )}
            {landed && (
              <p className="night-text" aria-live="polite">
                {say(nightCame(night, shown, turn, actor.roleId))}
              </p>
            )}
            {landed && <Kept left={nightLeft(soFar)} played={shown + 1} say={say} />}
          </>
        ) : (
          <>
            <p className="night-text">{say(beat.text)}</p>
            <p className="night-ask">
              <b>What did you do?</b>
              <span>
                <Stake aria-hidden /> {risk}
              </span>
            </p>
            <div className="night-do" role="group" aria-label="What did you do?" data-missing>
              {nightOptions(night, shown, actor).map((option, i) => (
                <button key={option.do} type="button" onClick={() => act(i)}>
                  <b>{say(option.do)}</b>
                  {option.saw && <small className="night-knows">{say(KNOWS[option.saw])}</small>}
                  {option.roll && (
                    <small>
                      {option.roll.skill}{" "}
                      <strong style={{ "--p": `${option.roll.percent}%` } as object}>
                        {option.roll.percent}%
                      </strong>
                    </small>
                  )}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
