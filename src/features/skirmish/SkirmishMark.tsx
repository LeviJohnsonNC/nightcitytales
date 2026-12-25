/** Brackets round whoever the pointer is on, and what clicking on them would do. */
import { useLayoutEffect, useRef } from "react";
import { Ban, Crosshair, Skull, Swords } from "lucide-react";
import { nameOf } from "./skirmishCast";
import { alsoIn } from "./skirmishModel";
import type { Controller } from "./useSkirmish";

const ICON = { finish: Skull, shoot: Crosshair, strike: Swords } as const;
const LABEL = { finish: "Finish", shoot: "Shoot", strike: "Go for them" } as const;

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
  const { does, odds, damage, why, besides } = over;
  const hurts = damage[1] ? `${damage[0]}–${damage[1]} damage` : "";
  const worth = hurts && besides ? `${hurts}, ${besides.toLowerCase()}` : hurts || besides;
  const also = does === "shoot" ? alsoIn(state, over.also) : "";
  const Icon = (does && ICON[does]) ?? Ban;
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
            {does ? LABEL[does] : "No shot"}
            {does && does !== "finish" && odds && <b>{odds.tenths * 10}%</b>}
          </strong>
          <span>
            {does === "finish"
              ? `Ends it for ${nameOf(state.fighters[over.id]!)}`
              : does === "strike"
                ? `${damage[0]}–${damage[1]} damage, by hand`
                : does === "shoot"
                  ? `${worth}${odds?.shield === "none" ? ", in the open" : odds?.shield === "full" ? ", behind full cover" : ", behind half cover"}`
                  : why}
          </span>
          {also && <span>And {also}</span>}
        </div>
      )}
    </div>
  );
}
