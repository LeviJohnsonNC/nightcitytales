/**
 * What they said they want, where the player can see it: a strip under their own face, and
 * the three rungs at the top of Within reach. Everything on it was measured by the engine
 * (`engine/wants.ts`). It says how far along they are and where the next step might be, and
 * asks for nothing but whose door it is, once, from whoever wants in somewhere.
 */
import { useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import {
  FACTIONS,
  getFaction,
  getPlace,
  type FactionId,
  type WantNext,
  type WantNow,
} from "@/engine";
import { PlaceName } from "@/features/atlas/PlaceName";
import { cn } from "@/lib/utils";
import "./wants.css";

type Bar = NonNullable<WantNext["bar"]>;
function countOf({ at, of, what }: Bar): string {
  if (what === "eb") return `${at.toLocaleString("en-US")} of ${of.toLocaleString("en-US")}eb`;
  if (what === "Reputation") return `Reputation ${at} of ${of}`;
  if (what === "standing") return `Standing ${at} of ${of}`;
  return what === "found" ? `${at} of ${of} found` : `${at} of ${of}`;
}

function Pips({ want }: { want: WantNow }) {
  return (
    <span className="want-pips" aria-hidden>
      {want.rungs.map((rung, i) => (
        <i key={rung.name} data-done={rung.done || undefined} data-next={want.next?.rung === i} />
      ))}
    </span>
  );
}

/** Under their own face: what it is, how much of it is theirs, and the one thing next. */
export function WantStrip({ want, onOpen }: { want: WantNow; onOpen: () => void }) {
  return (
    <button type="button" className="want-strip" onClick={onOpen}>
      <span className="want-strip-top">
        <b>{want.name}</b>
        <span className="sr-only">
          {want.at} of {want.rungs.length} done.
        </span>
        <Pips want={want} />
      </span>
      <span className="want-strip-next">
        {want.next ? want.next.text : "You got what you wanted. People have heard."}
      </span>
      <ChevronRight aria-hidden className="want-strip-more" />
    </button>
  );
}

/** Whose door it is. Only somebody who wants in somewhere is asked, and only once, so the
 * first press says who they are and the second one means it. */
function Doors({ onPick, busy }: { onPick: (id: FactionId) => void; busy: boolean }) {
  const [at, setAt] = useState<FactionId | null>(null);
  const door = at && getFaction(at);
  return (
    <div className="want-doors">
      <ul>
        {FACTIONS.map(({ id, name }) => (
          <li key={id}>
            <button
              type="button"
              aria-pressed={id === at}
              disabled={busy}
              onClick={() => setAt(id)}
            >
              {name}
            </button>
          </li>
        ))}
      </ul>
      <div aria-live="polite">
        {door && (
          <>
            <p>{door.blurb}</p>
            <button
              type="button"
              className="want-knock"
              disabled={busy}
              onClick={() => onPick(door.id)}
            >
              That's the door
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function WantCard({
  want,
  insideWith,
  onPick,
  busy,
}: {
  want: WantNow;
  insideWith: FactionId | null;
  onPick: (id: FactionId) => void;
  busy: boolean;
}) {
  const { next } = want;
  const place = next?.placeKey ? getPlace(next.placeKey)?.name : undefined;
  return (
    <section className="want-card" aria-labelledby="want-name">
      <p className="want-kicker">What you want</p>
      <h3 id="want-name">{want.name}</h3>
      <p className="want-line">
        {want.line}
        {insideWith && <b> At {getFaction(insideWith).name}.</b>}
      </p>
      <ol>
        {want.rungs.map((rung, i) => {
          const now = next?.rung === i;
          return (
            <li key={rung.name} data-done={rung.done || undefined} data-next={now || undefined}>
              <span className="want-mark" aria-hidden>
                {rung.done ? <Check /> : i + 1}
              </span>
              <div>
                <p className="want-rung">
                  {rung.name}
                  {rung.done && <span className="sr-only"> Done.</span>}
                  {rung.day !== null && <small>Day {rung.day}</small>}
                </p>
                {rung.done && <p>{want.landed[i]}</p>}
                {now && <p>{next.text}</p>}
                {now && next.bar && (
                  <p className="want-count">
                    <span aria-hidden>
                      <i
                        style={{ width: `${Math.min(100, (next.bar.at / next.bar.of) * 100)}%` }}
                      />
                    </span>
                    {countOf(next.bar)}
                  </p>
                )}
                {now && place && (
                  <p>
                    <PlaceName name={place}>On the map: {place}</PlaceName>
                  </p>
                )}
                {now && want.pick && <Doors onPick={onPick} busy={busy} />}
              </div>
            </li>
          );
        })}
      </ol>
      {!next && (
        <p className={cn("want-line", "want-got")}>
          All three. It's in the Screamsheet, there's something in a box at home, and people have
          heard.
        </p>
      )}
    </section>
  );
}
