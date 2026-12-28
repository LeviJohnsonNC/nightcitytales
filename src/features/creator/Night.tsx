import { useEffect, useRef } from "react";
import { Moon } from "lucide-react";
import { nightCame, nightLeft, nightOf, nightOptions, nightWords } from "@/engine";
import { useChargenStore } from "@/features/chargen/store";
import { HoloDie } from "@/features/dice/HoloDie";
import { nightNow } from "./past";
import { Pic } from "./Pic";
import { nightPicture } from "./pictures";
import { Marked } from "./Marked";
import { lineNow } from "./readback";
import { Photo } from "./Photo";
import { act, actLanded, showingNow, useSeat } from "./seat";

/**
 * Scene 11. The night it went wrong, played: three moments, three things to do in each, and
 * one real roll. It has happened once it has been played, and it is not played again.
 */
export function Night() {
  const state = useChargenStore();
  const seat = useSeat();
  const { came } = seat;
  const now = nightNow(state);
  const words = useRef<HTMLDivElement>(null);
  const shown = now && (came ? now.soFar.turns.length - 1 : now.soFar.turns.length);
  useEffect(() => {
    words.current?.scrollTo(0, 0);
  }, [shown, came]);
  const night = now && nightOf(now.soFar.id);
  if (!now || !night || shown === null) return null;
  const { soFar, cast, actor } = now;
  const say = (text: string) => nightWords(text, cast);

  if (nightLeft(soFar).over && !came) {
    const line = lineNow("night", state);
    return (
      <div className="night" data-over>
        <Pic of={nightPicture(night, night.beats.length - 1)} sizes="100vw" />
        <div className="night-after">
          <Photo caption={state.handle.trim()} />
          <h2>
            {showingNow(state, seat).morning ? "The morning after" : "And then it was morning"}
          </h2>
          {line && (
            <p>
              <Marked line={line} />
            </p>
          )}
        </div>
      </div>
    );
  }

  const beat = night.beats[shown]!;
  const turn = came && soFar.turns[shown];
  const { result = null, landed = false } = came ?? {};
  // What it cost, which is only ever the first two of them: a mark, and then money.
  const { debt } = nightLeft(soFar);
  const cost = shown === 0 ? "This one leaves a scar." : `That's ${debt}eb you owe.`;
  return (
    <div className="night">
      <Pic key={shown} of={nightPicture(night, shown)} sizes="100vw" />
      <div ref={words} className="night-words" key={`${shown}${!!came}`}>
        <p className="night-where">
          <Moon aria-hidden /> {night.name}
          <span aria-label={`Part ${shown + 1} of ${night.beats.length}`} role="img">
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
                  autoRoll="mount"
                  size={72}
                  label="The bad night"
                  onSettled={actLanded}
                />
                <p role="status" data-won={landed ? !!result.success : undefined}>
                  {landed && (
                    <>
                      <b>{result.success ? "Made it" : "Not this time"}</b>
                      <small>{result.formula}</small>
                    </>
                  )}
                </p>
              </div>
            )}
            {landed && (
              <p className="night-text" aria-live="polite">
                {say(nightCame(night, shown, turn, actor.roleId))}
                {turn.won === false && <b> {cost}</b>}
              </p>
            )}
          </>
        ) : (
          <>
            <p className="night-text">{say(beat.text)}</p>
            <div className="night-do" role="group" aria-label="What do you do?" data-missing>
              {nightOptions(night, shown, actor).map((option, i) => (
                <button key={option.do} type="button" onClick={() => act(i)}>
                  <b>{say(option.do)}</b>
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
