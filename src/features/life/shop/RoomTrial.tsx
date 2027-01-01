import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import { goodOf, spaceFor, tryAtHome, type CityView, type HomeRoom } from "@/engine/homeRoom";
import { CAST } from "@/features/skirmish/skirmishCast";
import type { HomeStage } from "@/features/home/stage/stage";
import type { StockedItem } from "@/features/campaign/shopping";
import { ItemThumb } from "./ItemThumb";
import { SPACE, pieceCard } from "./shopViewModel";

/** A private canvas. No input bindings, keeper, campaign callbacks, narrator
 * or sound. The player is buying a box, never the position seen here. */
export function RoomTrial({
  room,
  item,
  outside,
}: {
  room: HomeRoom;
  item: StockedItem;
  outside: CityView | undefined;
}) {
  const good = goodOf(item.itemId)!;
  const piece = pieceCard(item.itemId)!;
  const trial = useMemo(
    () => tryAtHome(room, item.itemId, item.panel),
    [room, item.itemId, item.panel],
  );
  const [detail, close] = useState(true);
  const [status, show] = useState<"loading" | "ready" | "failed">("loading");
  const [hour, when] = useState<"night" | "day">("night");
  const [on, power] = useState(true);
  const [withPiece, compare] = useState(true);
  const [again, replay] = useState(0);
  const holder = useRef<HTMLDivElement>(null);
  const owner = useRef<HomeStage | null>(null);
  useEffect(() => {
    if (!trial || !holder.current) return;
    const canvas = document.createElement("canvas");
    const mount = holder.current;
    canvas.setAttribute("aria-hidden", "true");
    mount.append(canvas);
    let gone = false;
    let stop: (() => void) | undefined;
    const watch = new ResizeObserver(() => owner.current?.resize());
    const draw = async () => {
      const { HomeStage } = await import("@/features/home/stage/stage");
      if (gone) return;
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const stage = new HomeStage(
        canvas,
        trial.home,
        CAST.solo,
        "night",
        still,
        outside,
        false,
        undefined,
        undefined,
        room.next,
      );
      owner.current = stage;
      watch.observe(canvas);
      stop = stage.watch(() => {
        if (stage.seen.failed) show("failed");
        else if (stage.seen.ready) show("ready");
      });
    };
    void draw().catch(() => {
      if (!gone) show("failed");
    });
    return () => {
      gone = true;
      stop?.();
      watch.disconnect();
      owner.current?.close();
      owner.current = null;
      canvas.remove();
    };
  }, [trial, room.next, outside, again]);

  const cab = item.itemId === "cab_light";
  const dog = item.itemId === "dock";
  return (
    <section className="counter-trial">
      {trial && status !== "failed" ? (
        <div
          className="counter-canvas"
          ref={holder}
          role="img"
          aria-label={`${withPiece ? item.name + " in your room" : "Current room"} · ${hour}`}
        >
          {status === "loading" && (
            <p className="absolute inset-4 text-sm" role="status">
              Lighting your room…
            </p>
          )}
        </div>
      ) : (
        <ItemThumb kind={item.kind} itemId={item.itemId} className="mx-auto size-44" large />
      )}
      {trial && status === "ready" && (
        <div className="counter-adjust">
          <button
            type="button"
            aria-pressed={withPiece}
            onClick={() => {
              owner.current?.replace(withPiece ? room : trial.home);
              if (!withPiece && !on) owner.current?.flipIt(room.next);
              compare(!withPiece);
            }}
          >
            {withPiece ? "Show without piece" : "Show with piece"}
          </button>
          <button
            type="button"
            disabled={!withPiece}
            onClick={() => {
              owner.current?.displayPiece(!detail);
              close(!detail);
            }}
          >
            {detail ? "Whole room" : "Close up"}
          </button>
          {good.on !== "wall" && (
            <button type="button" disabled={!withPiece} onClick={() => owner.current?.look(1)}>
              <RotateCw aria-hidden size={15} />
              Turn view
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const next = hour === "day" ? "night" : "day";
              owner.current?.hour(next);
              when(next);
            }}
          >
            {hour === "day" ? "At night" : "Daylight"}
          </button>
          {good.light && !dog && (
            <button
              type="button"
              disabled={!withPiece}
              onClick={() => {
                owner.current?.flipIt(room.next);
                power(!on);
              }}
            >
              {cab ? (on ? "Flip to HIRED" : "Flip to VACANT") : on ? "Lights off" : "Lights on"}
            </button>
          )}
          {dog && (
            <button
              type="button"
              onClick={() => {
                show("loading");
                close(true);
                compare(true);
                when("night");
                replay((n) => n + 1);
              }}
            >
              Wake again
            </button>
          )}
        </div>
      )}
      {status === "failed" && (
        <p role="status">The 3D room couldn’t load. The fit check below still uses your room.</p>
      )}
      <p className="text-sm text-text-muted">
        {piece.size} ·{" "}
        {trial
          ? "Preview only. Delivered in a box. You’ll choose the spot at home."
          : SPACE[spaceFor(room, item.itemId)]}
      </p>
    </section>
  );
}
