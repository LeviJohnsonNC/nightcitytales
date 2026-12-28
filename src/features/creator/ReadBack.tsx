import { useState, type ReactNode } from "react";
import { Pencil, Strikethrough, Undo2 } from "lucide-react";
import { nightOf, PINS } from "@/engine";
import { useChargenStore, type ChargenState } from "@/features/chargen/store";
import { wayOf } from "./answers";
import { Marked } from "./Marked";
import { nightNow, originNow, saidNow, wantNow } from "./past";
import { behind } from "./People";
import { Photo } from "./Photo";
import { Pic } from "./Pic";
import { nightPicture, originPicture, rolePicture, wantPicture, type Picture } from "./pictures";
import { baseLine, CARDS, LINE_MAX, lineNow, rewrite, unmarked, type Card } from "./readback";
import { ROLE_NAME } from "./roleCards";
import { PIN_SAYS } from "./scenes";
import { useSeat } from "./seat";
import { Rungs } from "./Want";

const NAMED: Record<Card, string> = {
  you: "You",
  from: "Where you're from",
  people: "Your people",
  night: "The bad night",
  want: "What you want",
};

function pictureOf(card: Card, state: ChargenState): Picture | null {
  const origin = originNow(state);
  const want = wantNow(state);
  const night = nightOf(nightNow(state)?.soFar.id ?? "");
  switch (card) {
    case "you":
      return state.roleId ? rolePicture(state.roleId) : null;
    case "from":
      return origin && originPicture(origin);
    case "night":
      return night && nightPicture(night, 0);
    case "want":
      return want && wantPicture(want);
    case "people":
      return null;
  }
}

/** After the last scene: five things the fixer has written down, one at a time, and then you. */
export function ReadBack() {
  const card = CARDS[useSeat((s) => s.card)];
  return card ? <OneCard key={card} card={card} /> : <Everything />;
}

function OneCard({ card }: { card: Card }) {
  const state = useChargenStore();
  const [writing, setWriting] = useState<string | null>(null);
  const line = lineNow(card, state);
  const picture = pictureOf(card, state);
  const own = baseLine(card, state);
  const save = (text?: string | null) => {
    state.patch(rewrite(state, card, text));
    setWriting(null);
  };
  return (
    <div className="read" data-card={card}>
      {picture && <Pic of={picture} sizes="100vw" />}
      {card === "you" && (
        <span className="read-photo" aria-hidden>
          <Photo />
        </span>
      )}
      {card === "people" && <Crowd />}
      <div className="read-words">
        <p className="read-where">
          {NAMED[card]}
          <span role="img" aria-label={`${CARDS.indexOf(card) + 1} of ${CARDS.length}`}>
            {CARDS.map((c, i) => (
              <i key={c} data-on={i <= CARDS.indexOf(card) || undefined} />
            ))}
          </span>
        </p>
        {writing !== null ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save(writing);
            }}
          >
            <textarea
              value={writing}
              maxLength={LINE_MAX}
              rows={4}
              autoFocus
              aria-label={`${NAMED[card]}, in your words`}
              onChange={(e) => setWriting(e.target.value)}
            />
            <span className="read-tools">
              <button type="submit" className="quiet">
                That's better
              </button>
              <button type="button" className="quiet" onClick={() => setWriting(null)}>
                Never mind
              </button>
            </span>
          </form>
        ) : (
          <>
            <p className="read-line" data-struck={line === null || undefined} aria-live="polite">
              <Marked line={line ?? own} />
            </p>
            <span className="read-tools">
              <button
                type="button"
                className="quiet"
                onClick={() => setWriting(unmarked(line ?? own))}
              >
                <Pencil aria-hidden /> Say it your way
              </button>
              {line === own ? (
                <button type="button" className="quiet" onClick={() => save(null)}>
                  <Strikethrough aria-hidden /> Strike it out
                </button>
              ) : (
                <button type="button" className="quiet" onClick={() => save()}>
                  <Undo2 aria-hidden /> Put it back
                </button>
              )}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

/** Everybody behind a pin, in a row. */
function Crowd({ named }: { named?: boolean }) {
  const state = useChargenStore();
  return (
    <span className="crowd">
      {PINS.map((pin) => {
        const who = behind(pin, state);
        return (
          who && (
            <span key={pin}>
              <img src={who.src} alt="" />
              {named && (
                <>
                  <b>{who.slim ? "Nobody" : who.name}</b>
                  <small>{PIN_SAYS[pin].name}</small>
                </>
              )}
            </span>
          )
        );
      })}
    </span>
  );
}

/** Who they are, all of it on one page. */
function Everything() {
  const state = useChargenStore();
  const want = wantNow(state);
  const part = (title: string, what: ReactNode) => (
    <section>
      <h3>{title}</h3>
      {what}
    </section>
  );
  return (
    <div className="you-are">
      <div className="you-are-top">
        <span className="you-are-photo" aria-hidden>
          <Photo />
        </span>
        <div>
          <h2>{state.handle.trim()}</h2>
          <p>
            {ROLE_NAME[state.roleId ?? ""]} <i>/</i> {wayOf(state)?.name}
          </p>
          <p className="you-are-from">{originNow(state)?.name}</p>
        </div>
      </div>
      {part("Your people", <Crowd named />)}
      {part(
        "What they say about you",
        <ul className="you-are-said">
          {saidNow(state).picked.map((s) => (
            <li key={s.id}>{s.says}</li>
          ))}
        </ul>,
      )}
      {want && part(`What you want: ${want.name.toLowerCase()}`, <Rungs of={want.rungs} />)}
      <p className="you-are-next">That's as far as this goes for now. The rest isn't built yet.</p>
    </div>
  );
}
