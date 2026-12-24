/** Brackets round whoever the pointer is on, and what clicking on them would do. */
import { useLayoutEffect, useRef } from "react";
import { Ban, Crosshair, Skull } from "lucide-react";
import { nameOf } from "./skirmishCast";
import type { Controller } from "./useSkirmish";

export function Mark({ game: { director, look, busy, state, at } }: { game: Controller }) {
  const node = useRef<HTMLDivElement>(null);
  const over = busy ? null : look?.over;
  const id = over?.id;
  useLayoutEffect(() => {
    if (!id) return;
    const place = () => {
      const box = director.boxOf(id);
      if (!box || !node.current) return;
      const { style } = node.current;
      style.transform = `translate(${box.x}px, ${box.y}px)`;
      style.width = `${box.width}px`;
      style.height = `${box.height}px`;
      node.current.toggleAttribute("data-flip", box.x + box.width + 190 > innerWidth);
    };
    place();
    return director.onFrame(place);
  }, [director, id]);
  if (!over) return null;
  const { does, odds, damage, why } = over;
  const Icon = does === "finish" ? Skull : does === "shoot" ? Crosshair : Ban;
  return (
    <div ref={node} key={over.id} className="sk-mark" data-does={does ?? "nothing"} aria-hidden>
      <i />
      <i />
      <i />
      <i />
      {at.mode !== "aim" && (
        <div className="sk-offer">
          <strong>
            <Icon />
            {does === "finish" ? "Finish" : does === "shoot" ? "Shoot" : "No shot"}
            {does === "shoot" && odds && <b>{odds.tenths * 10}%</b>}
          </strong>
          <span>
            {does === "finish"
              ? `Ends it for ${nameOf(state.fighters[over.id]!)}`
              : does === "shoot"
                ? `${damage[0]}–${damage[1]} damage${odds?.shield === "none" ? ", in the open" : odds?.shield === "full" ? ", behind full cover" : ", behind half cover"}`
                : why}
          </span>
        </div>
      )}
    </div>
  );
}
