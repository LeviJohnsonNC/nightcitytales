/** One request writes the room and three possible first replies. Work has
 * its own real pitch. Only the chosen reply enters the campaign ledger. */
import { z } from "zod";
import type { OpeningDoor, TurnProvenance } from "@/engine";

export const OpeningWireSchema = z.object({
  title: z.string(),
  opening: z.string(),
  replies: z.object({
    see_someone: z.string(),
    just_living: z.string(),
    role_action: z.string(),
  }),
});

export type OpeningWire = z.infer<typeof OpeningWireSchema>;
export type OpeningScene = {
  title: string;
  paragraphs: string[];
  replies: OpeningWire["replies"];
  provenance?: TurnProvenance;
};

export type Opening = Pick<OpeningScene, "title" | "paragraphs"> & {
  doors: OpeningDoor[];
  /** A roster restart goes straight to the doors without buying any prose. */
  scene?: OpeningScene;
};

export class EmptyOpeningError extends Error {
  constructor() {
    super("The opening came back incomplete. Try again.");
    this.name = "EmptyOpeningError";
  }
}

export function paragraphsOf(prose: string): string[] {
  return prose
    .split(/\n\s*\n/)
    .map(clean)
    .filter(Boolean);
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

export function normalizeOpening(wire: OpeningWire): OpeningScene {
  const paragraphs = paragraphsOf(wire.opening ?? "");
  const replies = {
    see_someone: clean(wire.replies?.see_someone),
    just_living: clean(wire.replies?.just_living),
    role_action: clean(wire.replies?.role_action),
  };
  // Never strand one player on an empty branch or substitute a canned story.
  if (!paragraphs.length || Object.values(replies).some((line) => !line))
    throw new EmptyOpeningError();
  return { title: clean(wire.title) || "Night City", paragraphs, replies };
}
