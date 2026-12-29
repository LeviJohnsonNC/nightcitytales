import { useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { BODY_PARTS, chromeFor, partOf, type BodyPart } from "@/engine";
import { fixerShortName } from "@/features/chargen/interview";
import { useChargenStore } from "@/features/chargen/store";
import { youOf } from "./answers";
import { Figure } from "./Figure";
import { Goods } from "./Goods";
import { friendSays } from "./lines";
import { peopleNow } from "./past";
import { eb, minus } from "./says";
import { chromeNow, haveDone, haveNone, jobsNow, putIn, takeOut, weigh } from "./street";
import { Thing } from "./Thing";

const LEFT: BodyPart[] = ["mind", "eyes", "ears", "skin"];
const RIGHT: BodyPart[] = ["arms", "inside", "legs"];
const nameOf = (part: BodyPart) => BODY_PARTS.find((p) => p.id === part)!.name;
const LOCKED = { money: "Costs too much", soul: "Not enough of you" };
/** Where each of them is on somebody standing up, as shares of the figure's place. */
const ON_YOU: Record<BodyPart, [number, number]> = {
  mind: [0.5, 0.06],
  eyes: [0.49, 0.11],
  ears: [0.45, 0.115],
  skin: [0.47, 0.2],
  arms: [0.64, 0.33],
  inside: [0.51, 0.3],
  legs: [0.57, 0.68],
};
type Line = { d: string; from: { x: number; y: number }; to: { x: number; y: number } };
/** As many as fit in a corner of a button. */
const SHOWN = 3;

/** Scene 12. The ripperdoc's chair: three jobs, or one piece at a time, and what it takes. */
export function Chrome() {
  const state = useChargenStore();
  const [part, setPart] = useState<BodyPart | null>(null);
  const room = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState<Line | null>(null);
  /** Draw a line from a plate to the part of them it is about. */
  const point = (id: BodyPart, plate: HTMLElement) => {
    const all = room.current!.getBoundingClientRect();
    const you = room.current!.querySelector(".figure")!.getBoundingClientRect();
    const box = plate.getBoundingClientRect();
    const left = LEFT.includes(id);
    const from = {
      x: (left ? box.right : box.left) - all.left,
      y: box.top + box.height / 2 - all.top,
    };
    const [across, down] = ON_YOU[id];
    const to = {
      x: you.left - all.left + you.width * across,
      y: you.top - all.top + you.height * down,
    };
    const bend = (to.x - from.x) * 0.55;
    setLine({
      from,
      to,
      d: `M${from.x} ${from.y}C${from.x + bend} ${from.y - 6} ${to.x - bend * 0.7} ${to.y} ${to.x} ${to.y}`,
    });
  };
  const chrome = chromeNow(state);
  const { toll, cold, spare } = weigh(state);
  const jobs = jobsNow(state);
  const { friend } = peopleNow(state);
  const { chair } = youOf(state);
  const done = jobs.find((job) => job.done);

  const plate = (id: BodyPart) => {
    const inside = [...new Set(chrome.map((l) => l.itemId))].filter((i) => partOf(i) === id);
    return (
      <button
        key={id}
        type="button"
        className="part"
        data-has={inside.length > 0 || undefined}
        data-on={part === id || undefined}
        aria-label={`${nameOf(id)}: ${inside.length ? `${inside.length} in` : "nothing in"}`}
        onClick={() => setPart(id)}
        onPointerEnter={(e) => point(id, e.currentTarget)}
        onPointerLeave={() => setLine(null)}
        onFocus={(e) => point(id, e.currentTarget)}
        onBlur={() => setLine(null)}
      >
        {inside.length > 0 && (
          <span className="part-in">
            {inside.slice(0, SHOWN).map((itemId) => (
              <Thing key={itemId} kind="cyberware" itemId={itemId} />
            ))}
            {inside.length > 1 && <small>{inside.length}</small>}
          </span>
        )}
        <b>{nameOf(id)}</b>
        <ChevronRight aria-hidden />
      </button>
    );
  };

  return (
    <div className="chrome" data-missing={!chair || undefined}>
      <div className="numbers-you" ref={room}>
        <div className="stat-column">{LEFT.map(plate)}</div>
        <Figure close={false} />
        <div className="stat-column">
          {RIGHT.map(plate)}
          <button
            type="button"
            className="part part-none"
            aria-pressed={!!chair && !chrome.length}
            onClick={() => state.patch(haveNone(state))}
          >
            <b>Nothing today</b>
            <ChevronRight aria-hidden />
          </button>
        </div>
        {line && (
          <svg className="part-line" aria-hidden>
            <path d={line.d} pathLength={1} />
            <circle cx={line.from.x} cy={line.from.y} r="4" />
            <circle cx={line.to.x} cy={line.to.y} r="7" data-ring />
          </svg>
        )}
      </div>

      <div className="toll" data-cold={cold || undefined} role="status">
        <p className="toll-soul">
          Humanity{" "}
          <b>
            {toll.humanityBefore}
            {toll.humanityLost > 0 && ` → ${toll.humanitySheet}`}
          </b>
        </p>
        <i>
          <i style={{ scale: `${toll.humanitySheet / toll.humanityBefore} 1` }} />
        </i>
        <p className="toll-money">
          <b>{eb(spare)}</b> to spend
        </p>
        <p className="toll-keep">
          A gun and armor are already set aside. What you don't spend here buys better gear next,
          and it's what you live on after that.
        </p>
        <p className="toll-said">
          {cold && friend ? (
            <>
              <b>{fixerShortName(friend)}:</b> “{friendSays(state)}”
            </>
          ) : (
            (done?.says ?? "Take one of these, or touch a part of you.")
          )}
        </p>
      </div>

      <div className="jobs" role="group" aria-label="Three jobs">
        {jobs.map((job) => (
          <button
            key={job.id}
            type="button"
            className="job"
            aria-pressed={job.done}
            disabled={!!job.locked}
            onClick={() => state.patch(haveDone(state, job))}
          >
            <b>{job.name}</b>
            <span>
              {job.locked
                ? LOCKED[job.locked]
                : `${eb(job.cost)}, ${minus(job.toll.humanityLost)} Humanity`}
            </span>
          </button>
        ))}
      </div>

      <Dialog open={part !== null} onOpenChange={(open) => !open && setPart(null)}>
        {part && (
          <DialogContent className="chair-sheet goods-sheet">
            <DialogTitle>{nameOf(part)}</DialogTitle>
            <DialogDescription>
              <b className="money">{eb(spare)}</b> to spend, with a gun and armor already set aside.
              Humanity <b>{toll.humanitySheet}</b>.
            </DialogDescription>
            <ul className="goods-list">
              {chromeFor(part).map((c) => {
                const put = putIn(state, c.id);
                return (
                  <Goods
                    key={c.id}
                    kind="cyberware"
                    itemId={c.id}
                    name={c.name}
                    price={`${eb(c.cost)}, ${minus(c.humanityLoss)} Humanity`}
                    count={chrome.filter((l) => l.itemId === c.id).length}
                    why={"why" in put ? put.why : null}
                    less={() => state.patch(takeOut(state, c.id))}
                    more={() => "patch" in put && state.patch(put.patch)}
                  />
                );
              })}
            </ul>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
