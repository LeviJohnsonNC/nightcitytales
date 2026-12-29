import { useState } from "react";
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
import {
  chromeNow,
  haveDone,
  haveNone,
  jobsNow,
  liarsCaught,
  putIn,
  takeOut,
  weigh,
} from "./street";
import { PART_ICONS, Thing } from "./Thing";

const LEFT: BodyPart[] = ["mind", "eyes", "ears", "skin"];
const RIGHT: BodyPart[] = ["arms", "inside", "legs"];
const nameOf = (part: BodyPart) => BODY_PARTS.find((p) => p.id === part)!.name;
const LOCKED = { money: "Costs too much", soul: "Not enough of you" };
/** As many as fit in a corner of a button. */
const SHOWN = 3;

/** Scene 12. The ripperdoc's chair: three jobs, or one piece at a time, and what it takes. */
export function Chrome() {
  const state = useChargenStore();
  const [part, setPart] = useState<BodyPart | null>(null);
  const chrome = chromeNow(state);
  const { toll, cold, spare } = weigh(state);
  const jobs = jobsNow(state);
  const liars = liarsCaught(state);
  const { friend } = peopleNow(state);
  const { chair } = youOf(state);
  const done = jobs.find((job) => job.done);

  const chip = (id: BodyPart) => {
    const Icon = PART_ICONS[id];
    const inside = [...new Set(chrome.map((l) => l.itemId))].filter((i) => partOf(i) === id);
    return (
      <button
        key={id}
        type="button"
        className="chip"
        data-has={inside.length > 0 || undefined}
        aria-label={`${nameOf(id)}: ${inside.length ? `${inside.length} in` : "nothing in"}`}
        onClick={() => setPart(id)}
      >
        <Icon aria-hidden />
        <span>{nameOf(id)}</span>
        {inside.length > 0 && (
          <span className="chip-in">
            {inside.slice(0, SHOWN).map((itemId) => (
              <Thing key={itemId} kind="cyberware" itemId={itemId} />
            ))}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="chrome" data-missing={!chair || undefined}>
      <div className="numbers-you">
        <div className="stat-column">{LEFT.map(chip)}</div>
        <Figure close={false} />
        <div className="stat-column">
          {RIGHT.map(chip)}
          <button
            type="button"
            className="chip chip-none"
            aria-pressed={!!chair && !chrome.length}
            onClick={() => state.patch(haveNone(state))}
          >
            <span>Nothing today</span>
          </button>
        </div>
      </div>

      <div className="toll" data-cold={cold || undefined} role="status">
        <p>
          Humanity{" "}
          <b>
            {toll.humanityBefore}
            {toll.humanityLost > 0 && ` → ${toll.humanitySheet}`}
          </b>
          <span>{eb(spare)} left for this</span>
        </p>
        <i>
          <i style={{ scale: `${toll.humanitySheet / toll.humanityBefore} 1` }} />
        </i>
        <p>
          You catch a liar <b>{liars.before} times in 10</b>
          {chrome.length > 0 &&
            (liars.after === liars.before ? (
              ". Still."
            ) : (
              <>
                , now <b data-worse={liars.after < liars.before || undefined}>{liars.after}</b>
              </>
            ))}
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
              Humanity <b>{toll.humanitySheet}</b>. {eb(spare)} left for this, with a gun and armor
              kept back.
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
