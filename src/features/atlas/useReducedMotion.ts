import { useState, useEffect } from "react";

const REDUCED = "(prefers-reduced-motion: reduce)";
export function useReducedMotion() {
  const [reduce, setReduce] = useState(() => window.matchMedia(REDUCED).matches);
  useEffect(() => {
    const media = window.matchMedia(REDUCED);
    const update = () => setReduce(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduce;
}
