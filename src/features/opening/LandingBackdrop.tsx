import { useEffect, useRef } from "react";
import type { DescentFacts } from "./descent/descentFacts";
import { CITY_SEED } from "./descent/descentDevice";
import { cityLights } from "./descent/cityLights";
import { drawWindow } from "./descent/descentRender";
import { tintFor } from "./landingTint";
import { useNightPicture } from "./nightPictures";
import "./descent/descent.css";

/** This room is kept through the first reply. If the image doesn't exist or
 * won't load, the out-of-focus lights of their own district are still there. */
export function LandingBackdrop({
  facts,
}: {
  facts: Pick<DescentFacts, "interior" | "placeKey" | "districtKey" | "hour"> | null;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { holder, fallback } = useNightPicture<HTMLDivElement>("room", facts?.interior);
  const districtKey = facts?.districtKey,
    placeKey = facts?.placeKey;
  useEffect(() => {
    const node = canvas.current;
    if (!node || !fallback) return;
    const city = cityLights({
      count: 1,
      seed: CITY_SEED,
      districtKey: districtKey ?? null,
      placeKey: placeKey ?? null,
    });
    const draw = () => drawWindow(node, city);
    draw();
    window.addEventListener("resize", draw);
    return () => window.removeEventListener("resize", draw);
  }, [fallback, districtKey, placeKey]);
  return (
    <div ref={holder} className="night-room" aria-hidden>
      {fallback && (
        <>
          <canvas ref={canvas} />
          <div style={{ background: tintFor(facts?.hour).gradient }} />
        </>
      )}
    </div>
  );
}
