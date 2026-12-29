import { readTurnProvenance, turnProvenanceDataIfAny } from "@/engine";
import { OpeningWireSchema, normalizeOpening, type OpeningScene } from "./openingResponse";

/** A phone can discard the page while the player is reading. Keep only the
 * unfinished prose in this tab. On return the server still supplies the
 * campaign and the engine rebuilds every action, person and item. */
const key = (id: string) => "nct.night-one." + id;

function keep(id: string, text: string | null) {
  try {
    if (text === null) sessionStorage.removeItem(key(id));
    else sessionStorage.setItem(key(id), text);
  } catch {
    // A private browser can decline storage. The in-memory query still works.
  }
}

export function forgetOpening(id: string) {
  keep(id, null);
}

export async function openingInTab(id: string, write: () => Promise<OpeningScene>) {
  let saved: string | null = null;
  try {
    saved = sessionStorage.getItem(key(id));
  } catch {
    // Same as above.
  }
  if (saved !== null) {
    try {
      const data: unknown = JSON.parse(saved);
      const scene = normalizeOpening(OpeningWireSchema.parse(data));
      const stamp = readTurnProvenance(data);
      if (stamp) scene.provenance = stamp;
      return { scene, restored: true };
    } catch {
      // A refresh during the request must never silently buy a second one.
      throw new Error("Your opening didn’t come through. Try again when you’re ready.");
    }
  }
  keep(id, "pending");
  const scene = await write();
  keep(
    id,
    JSON.stringify({
      title: scene.title,
      opening: scene.paragraphs.join("\n\n"),
      replies: scene.replies,
      ...turnProvenanceDataIfAny(scene.provenance),
    }),
  );
  return { scene, restored: false };
}
