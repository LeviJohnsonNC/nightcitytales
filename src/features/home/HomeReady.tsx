/** Getting ready for a job: one thing done at home that helps once on it. What there is to do
 * goes by what is in the room, and each one that cannot be done says what it wants. */
import { useEffect, useRef } from "react";
import { Check, X } from "lucide-react";
import { formatDuration } from "@/engine";
import {
  goodOf,
  READY_MINUTES,
  type Humanity,
  type Ready,
  type ReadyChoice,
} from "@/engine/homeRoom";
import type { Shelf } from "./HomeCatalog";
import { readyDoes } from "./homeWords";
import type { HomeStage, Seen } from "./stage/stage";

/** What living there does for them, as things stand. */
export type HomeDoes = {
  choices: readonly ReadyChoice[];
  ready: Ready | null;
  /** They have had theirs for the job they are on. */
  had: boolean;
  humanity: Humanity | null;
};

export function HomeReady({
  stage,
  seen,
  does: { choices, ready, had },
  onShop,
  onClose,
}: {
  stage: HomeStage;
  seen: Seen;
  does: HomeDoes;
  onShop: (shelf: Shelf) => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    box.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <section className="hm-ready" aria-labelledby="hm-ready" ref={box} tabIndex={-1}>
      <header>
        <div>
          <h2 id="hm-ready">Get ready for a job</h2>
          <p>
            {had
              ? "You've had your head start on this job. The next one gets its own."
              : ready
                ? `You’ve got “${ready.label}” for a job. Choosing something else takes ${formatDuration(READY_MINUTES)} and replaces it.`
                : `Pick one thing. It takes ${formatDuration(READY_MINUTES)} and helps once on a job. You can also use the furniture directly.`}
          </p>
        </div>
        <button type="button" className="hm-icon" aria-label="Close" onClick={onClose}>
          <X aria-hidden />
        </button>
      </header>
      <ul tabIndex={0} aria-label="What you could do">
        {choices.map((c) => (
          <li key={c.ready.id} data-own={c.ready.id === "role" || undefined}>
            <button
              type="button"
              className="hm-do"
              disabled={!c.how || !!c.short || had || seen.locked || ready?.id === c.ready.id}
              onClick={() => {
                if (stage.getReady(c, ready)) onClose();
              }}
            >
              <strong>
                {c.ready.name}
                {ready?.id === c.ready.id && (
                  <em>
                    <Check aria-hidden /> Done
                  </em>
                )}
              </strong>
              <span>{readyDoes(c.ready)}</span>
              {c.short && <span className="hm-short">{c.short}</span>}
            </button>
            {c.needs && (
              <button type="button" className="hm-need" onClick={() => onShop(shelfOf(c, seen))}>
                {boxed(c, seen)
                  ? `Unpack the ${c.needs.words}`
                  : c.ready.id === "role"
                    ? `Needs the ${c.needs.words}`
                    : `Needs ${c.needs.words}, from ${c.needs.good.price}eb`}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
const boxed = ({ ready, needs }: ReadyChoice, { home }: Seen) =>
  home.boxes.some((b) =>
    ready.id === "role"
      ? b.good === needs!.good.id
      : goodOf(b.good)!.uses?.some((u) => needs!.good.uses?.includes(u)),
  );
const shelfOf = (c: ReadyChoice, seen: Seen): Shelf =>
  boxed(c, seen) || c.ready.id === "role" ? "boxes" : c.needs!.good.cat;

/** What nights there do for whoever has chrome in them. */
export function HumanityLine({ of: { now, upTo, night, lost } }: { of: Humanity }) {
  if (!lost) return null;
  return (
    <p className="hm-human">
      <b>Humanity {now}</b>{" "}
      {night > 0
        ? `A night here gives ${night} back, up to ${upTo}.`
        : "That's all this place can win back. A better home does more."}
    </p>
  );
}
