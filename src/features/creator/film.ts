import { MAX_PORTRAIT_GENERATIONS } from "@/features/chargen/portraitPrompt";

/** A painting costs money, and a character has so many of them. */
export const filmLeft = (used: number): number => Math.max(0, MAX_PORTRAIT_GENERATIONS - used);
