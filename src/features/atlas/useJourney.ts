import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { confirmedJourney, type Journey, type Leg } from "./journey";

export function useJourney(open: boolean, enabled: boolean, close: () => void) {
  const [journey, setJourney] = useState<Journey | null>(null);
  const visit = useRef<object | null>(null);
  useLayoutEffect(() => {
    visit.current = open ? {} : null;
    if (!open) setJourney(null);
    return () => {
      visit.current = null;
    };
  }, [open]);
  useEffect(() => {
    if (!open || !journey) return;
    if (!enabled || document.hidden) {
      close();
      return;
    }
    // Wall time bounds presentation even when the renderer stops delivering frames.
    const id = window.setTimeout(
      close,
      Math.max(0, journey.started + journey.duration - performance.now()),
    );
    const hidden = () => {
      if (document.hidden) close();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      clearTimeout(id);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [open, enabled, journey, close]);

  function afterTravel(leg: Leg) {
    const owner = visit.current;
    return () => {
      if (!owner || owner !== visit.current) return;
      const film = enabled && !document.hidden ? confirmedJourney(leg, performance.now()) : null;
      if (film) setJourney(film);
      else close();
    };
  }
  return { journey, afterTravel };
}
