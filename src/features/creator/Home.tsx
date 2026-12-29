import { useEffect, useRef, useState } from "react";
import { Check, MapPin } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { everyDoor, mapPointOf, SHELF, type Door } from "@/engine";
import { useChargenStore } from "@/features/chargen/store";
import { Pic } from "./Pic";
import { addressPicture, doorPicture } from "./pictures";
import { eb } from "./says";
import { doorsNow, homeNow, moveIn, putDown, shelfThingNow } from "./street";

const rentOf = ({ rent }: Door) => (rent ? `${eb(rent)} rent` : "On the company");

/** The city with their three doors on it, turned so the one they picked is in the middle. */
function City({ doors, on, pick }: { doors: Door[]; on: Door; pick: (door: Door) => void }) {
  const at = mapPointOf(on.placeKey)!;
  return (
    <div className="city">
      <div className="city-map" style={{ translate: `${-at.x}% ${-at.y}%` }}>
        <img src="/images/map/night-city-neon.webp" alt="" />
        {doors.map((door) => {
          const { x, y } = mapPointOf(door.placeKey)!;
          return (
            <button
              key={door.placeKey}
              type="button"
              aria-pressed={door.placeKey === on.placeKey}
              aria-label={`${door.place}, ${door.district}`}
              style={{ left: `${x}%`, top: `${y}%` }}
              onClick={() => pick(door)}
            >
              <MapPin aria-hidden />
            </button>
          );
        })}
      </div>
      <p>
        <b>{on.place}</b> {on.district}
      </p>
    </div>
  );
}

/** Scene 14. Which door is theirs, and the first thing they put down behind it. */
export function Home() {
  const state = useChargenStore();
  const [all, setAll] = useState(false);
  const on = homeNow(state);
  const dealt = doorsNow(state);
  // A door they found for themselves takes the place of the one of its kind.
  const doors = dealt.some((d) => d.placeKey === on.placeKey)
    ? dealt
    : dealt.map((d) => (d === (dealt.find((x) => x.kind === on.kind) ?? dealt[0]) ? on : d));
  const thing = shelfThingNow(state);
  const pick = (door: Door) => {
    state.patch(moveIn(door));
    setAll(false);
  };
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = strip.current!;
    const it = row.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (it) row.scrollLeft = it.offsetLeft - (row.clientWidth - it.clientWidth) / 2;
  }, []);

  return (
    <div className="home">
      <City doors={doors} on={on} pick={pick} />
      <div className="doorways" role="group" aria-label="Which door is yours?">
        {doors.map((door) => (
          <button
            key={door.placeKey}
            type="button"
            className="card"
            aria-pressed={door.placeKey === on.placeKey}
            onClick={() => pick(door)}
          >
            <Pic of={doorPicture(door.kind)} sizes="33vw" />
            <span className="card-words">
              <b>{door.name}</b>
              <span>{rentOf(door)}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="home-says">
        <p>{on.says}</p>
        <button type="button" className="quiet" onClick={() => setAll(true)}>
          Somewhere else
        </button>
      </div>
      <div className="home-shelf" data-missing={!thing || undefined}>
        <h2>
          Pick one thing to keep there <small>It's yours, free</small>
        </h2>
        <p aria-live="polite">
          {thing ? (
            <>
              <b>{thing.name}.</b> {thing.says}
            </>
          ) : (
            "Tap one of these. It's on your shelf when you move in."
          )}
        </p>
        <div
          ref={strip}
          className="look-strip"
          role="group"
          aria-label="The first thing on the shelf"
        >
          {SHELF.map((it) => (
            <button
              key={it.value}
              type="button"
              className="shelf-thing plate"
              aria-pressed={thing?.value === it.value}
              aria-label={it.name}
              onClick={() => state.patch(putDown(state, it.value))}
            >
              <img src={`/images/home-goods/${it.stands}.webp`} alt="" />
              {thing?.value === it.value && <Check aria-hidden />}
            </button>
          ))}
        </div>
      </div>

      <Dialog open={all} onOpenChange={setAll}>
        <DialogContent className="chair-sheet home-sheet">
          <DialogTitle>Somewhere else</DialogTitle>
          <DialogDescription>The first month is already paid, wherever it is.</DialogDescription>
          <ul className="swaps">
            {everyDoor(state.roleId).map((door) => (
              <li key={`${door.kind} ${door.placeKey}`}>
                <button
                  type="button"
                  className="swap"
                  aria-pressed={door.placeKey === on.placeKey && door.kind === on.kind}
                  onClick={() => pick(door)}
                >
                  <img
                    className="goods-pic"
                    src={addressPicture(door).small ?? addressPicture(door).src}
                    loading="lazy"
                    alt=""
                  />
                  <span className="goods-words">
                    <b>{door.place}</b>
                    <small>
                      {door.name}, {door.district}
                    </small>
                    <span className="goods-price">{rentOf(door)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}
