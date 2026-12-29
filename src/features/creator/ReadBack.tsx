import { useState, type ReactNode } from "react";
import { Pencil, Strikethrough, Undo2 } from "lucide-react";
import { PINS, wantSteps } from "@/engine";
import { useChargenStore } from "@/features/chargen/store";
import { wayOf } from "./answers";
import { Marked } from "./Marked";
import { BigName } from "./Name";
import { originNow, saidNow, wantNow } from "./past";
import { behind } from "./People";
import { Photo } from "./Photo";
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

/** After the last scene: five things the fixer has written down, one at a time, and then you. */
export function ReadBack() {
  const card = CARDS[useSeat((s) => s.card)];
  return card ? <OneCard key={card} card={card} /> : <Everything />;
}

function OneCard({ card }: { card: Card }) {
  const state = useChargenStore();
  const [writing, setWriting] = useState<string | null>(null);
  const line = lineNow(card, state);
  const own = baseLine(card, state);
  const save = (text?: string | null) => {
    state.patch(rewrite(state, card, text));
    setWriting(null);
  };
  return (
    <div className="read" data-card={card}>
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

// Only the named 5:4 tiles need these crops. Key by pin ID so a nickname or
// a different deal can't move the frame. Other portraits keep the CSS default.
const SHEET_FOCUS: Record<string, string> = {
  "Sasha Bright-Ito": "50% 8%",
  "Wren Kovalenko": "50% 18%",
  'Beniamino "Benny" Sarto': "50% 7%",
  "Song Ha-eun": "50% 6%",
  "fixer:Ilsa Bräun": "50% 2%",
  'fixer:Marcus "Tally" Oyelaran': "50% 6%",
  "fixer:Dinh Bao Tran": "50% 18%",
  "fixer:Yuri Pastrana": "50% 4%",
  "fixer:Kit Mwangi": "50% 25%",
  rosa: "50% 26%",
  umeko: "50% 31%",
  sung: "50% 5%",
  vane: "50% 7%",
  "armorer@t2": "50% 43%",
};

/** The four pins in the read-back and on the final sheet. */
export function Crowd({ named }: { named?: boolean }) {
  const state = useChargenStore();
  return (
    <span className="crowd">
      {PINS.map((pin) => {
        const who = behind(pin, state);
        return (
          who && (
            <span key={pin}>
              <img
                {...who.portrait}
                sizes={named ? "25vw" : "(max-aspect-ratio: 4/5) 50vw, max(25vw, 60vh)"}
                style={named ? { objectPosition: SHEET_FOCUS[who.id] } : undefined}
                alt=""
              />
              {named && (
                <>
                  <b>{who.name}</b>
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
  const part = (id: string, title: string, what: ReactNode) => (
    <section data-part={id}>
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
          <BigName name={state.handle.trim()} />
          <p>
            {ROLE_NAME[state.roleId ?? ""]}
            <br />
            {wayOf(state)?.name}
          </p>
          <p className="you-are-from">{originNow(state)?.name}</p>
        </div>
      </div>
      {part("people", "Your people", <Crowd named />)}
      {part(
        "said",
        "What they say about you",
        <ul className="you-are-said">
          {saidNow(state).picked.map((s) => (
            <li key={s.id}>{s.says}</li>
          ))}
        </ul>,
      )}
      {want &&
        part("want", `What you want: ${want.name.toLowerCase()}`, <Rungs of={wantSteps(want)} />)}
    </div>
  );
}
