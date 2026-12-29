/**
 * How wide words are, in ems of the type they are set in.
 *
 * Somebody can be called anything up to twenty-four letters, and their name is set big. What
 * the page needs to know is how big it can go before it runs out of room, and the only thing
 * that knows is the typeface. The stylesheet does the rest: `calc(100cqw / var(--ems))`.
 */
import { useEffect, useReducer } from "react";

let paper: CanvasRenderingContext2D | null = null;
/** `font` as CSS writes it, at 100px. */
export function emsOf(words: string, font: string): number {
  paper ??= document.createElement("canvas").getContext("2d");
  if (!paper) return words.length * 0.6;
  paper.font = font;
  return Math.max(0.6, paper.measureText(words).width / 100);
}

/** The same, measured again when the real typeface turns up. */
export function useEms(words: string, font: string): number {
  const [, again] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    document.fonts?.addEventListener("loadingdone", again);
    return () => document.fonts?.removeEventListener("loadingdone", again);
  }, []);
  return emsOf(words, font);
}
