/** The paperwork on either side of it. Somebody at a desk ordered this. */
import { useEffect, useRef } from "react";
import type { SetupId, Skirmish } from "@/engine/skirmish";
import { standing, youIn } from "@/engine/skirmish";

const SETUP: Record<SetupId, { name: string; words: string }> = {
  standard: { name: "Three of them", words: "One team. About five minutes." },
  bad_night: { name: "A bad night", words: "Three, then two more through the back." },
};

export function Brief({ onBegin }: { onBegin: (setup: SetupId) => void }) {
  return (
    <div className="sk-memo-wrap">
      <article className="sk-memo">
        <header>
          <p>Asset Recovery</p>
          <p>Work order 77-1140</p>
        </header>
        <dl>
          <div>
            <dt>Item</dt>
            <dd>Neural coprocessor, prototype. One.</dd>
          </div>
          <div>
            <dt>Location</dt>
            <dd>Behind your left ear.</dd>
          </div>
          <div>
            <dt>Client</dt>
            <dd>Withheld.</dd>
          </div>
          <div>
            <dt>Note</dt>
            <dd>Recover the item undamaged. The container is not required.</dd>
          </div>
        </dl>
        <p className="sk-memo-how">
          The team is inside the club and has seen you. You have two actions a turn: move, shoot, or
          both. Keep something between you and each of them, and go round whatever is between them
          and you.
        </p>
        <div className="sk-memo-go">
          {(Object.keys(SETUP) as SetupId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onBegin(id)}
              data-first={id === "standard" || undefined}
            >
              <strong>{SETUP[id].name}</strong>
              <span>{SETUP[id].words}</span>
            </button>
          ))}
        </div>
        <p className="sk-memo-small">
          A test fight. Nothing here is saved, and it touches no campaign.
        </p>
      </article>
    </div>
  );
}

export function Report({
  state,
  setup,
  onAgain,
}: {
  state: Skirmish;
  setup: SetupId;
  onAgain: (setup: SetupId) => void;
}) {
  const won = state.outcome === "won";
  const you = youIn(state);
  const { tally } = state;
  const lost = state.order.length - 1 - standing(state, "them").length;
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus({ preventScroll: true }), []);
  const other: SetupId = setup === "standard" ? "bad_night" : "standard";
  return (
    <div className="sk-memo-wrap sk-memo-late">
      <article className="sk-memo" data-lost={!won || undefined}>
        <header>
          <p>Asset Recovery</p>
          <p>Incident report 77-1140</p>
        </header>
        <h2>{won ? "Item not recovered" : "Item recovered"}</h2>
        <p className="sk-memo-line">
          {won
            ? `Team of ${lost} written off. The item is still in use. A second work order has been raised.`
            : `Container discarded on site. ${lost ? `${lost === 1 ? "One operative" : `${lost} operatives`} written off. Within budget.` : "No losses. Well within budget."}`}
        </p>
        <dl className="sk-memo-tally">
          <div>
            <dt>Rounds</dt>
            <dd>{state.round}</dd>
          </div>
          <div>
            <dt>Shots landed</dt>
            <dd>
              {tally.hits} of {tally.fired}
            </dd>
          </div>
          <div>
            <dt>Hardest hit</dt>
            <dd>{tally.best}</dd>
          </div>
          <div>
            <dt>Damage taken</dt>
            <dd>{tally.taken}</dd>
          </div>
          {won && (
            <div>
              <dt>You walked out with</dt>
              <dd>
                {you.hp} of {you.hpMax} HP
              </dd>
            </div>
          )}
        </dl>
        <div className="sk-memo-go">
          <button ref={first} type="button" data-first onClick={() => onAgain(setup)}>
            <strong>Again</strong>
            <span>{SETUP[setup].name}</span>
          </button>
          <button type="button" onClick={() => onAgain(other)}>
            <strong>{SETUP[other].name}</strong>
            <span>{SETUP[other].words}</span>
          </button>
        </div>
      </article>
    </div>
  );
}
