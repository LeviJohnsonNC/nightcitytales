import { AsyncLocalStorage } from "node:async_hooks";
import { z } from "zod";
import { type Ask, type Reading, classify } from "../compare";
import { menus, type Room } from "../menu";
import { patch, publicState, revise, termsPrompt, type Patch, type Request } from "./request";
import { decline, verify, type Preview } from "./preview";

export const counter = new AsyncLocalStorage<Ask>();
export type Path = "repair" | "planner";
export type Review = {
  requested?: Request;
  native?: Reading;
  edit?: Patch;
  candidates: string[];
  preview: Preview;
  from: string;
};

// The repaired reader expands the existing review's proposed action families.
// It cannot search other families just because a target or goal would fit.
// An unbound action may suggest one specific subject for a separate preview.
export function complete(room: Room, native: Reading, w: Request) {
  const p = native.prior?.field;
  const groups = new Set(native.ids.map((id) => id.split(".")[0]));
  if (p && !p.blocked) {
    if (p.aim === "diversion" || p.aim === "stall") groups.add("stall");
    if (p.aim === "pause" || p.aim === "payment" || p.aim === "terms") groups.add("pause");
    if (p.aim === "terms") groups.add("space");
    if (
      p.aim === "observe" ||
      p.terms?.result === "reaction" ||
      p.terms?.result === "observation"
    ) {
      groups.add("probe");
      groups.add("observe");
    }
    if (p.aim === "redirect") {
      groups.add("page");
      groups.add("voice");
      groups.add("recording");
    }
    if (p.aim === "welfare") groups.add("health");
    if (
      p.terms?.result === "information" ||
      ["question", "compare", "observe", "records", "access"].includes(p.aim)
    ) {
      for (const card of menus[room]) if (card.access === "fact") groups.add(card.id.split(".")[0]);
    }
  }
  for (const option of [native.prior, ...(native.prior?.advice?.choices ?? [])]) {
    if (option?.move === "lead" || option?.move === "intercom") groups.add("page");
    if (option?.move === "talk") groups.add("talk");
  }
  const cards = menus[room].filter((card) => groups.has(card.id.split(".")[0]));
  const reviewed = cards.map((card) => ({ card, preview: verify(room, w, card.id) }));
  const good = reviewed
    .filter((x) => x.preview.id)
    .sort(
      (a, b) =>
        a.preview.omitted.length - b.preview.omitted.length ||
        (a.card.cost ?? 0) - (b.card.cost ?? 0),
    );
  const selected =
    good[0]?.preview ?? reviewed[0]?.preview ?? decline("No verified option from this reading.");
  return {
    candidates: cards.map((c) => c.id),
    preview: selected,
    from: selected.id ? (native.ids.includes(selected.id) ? "native" : "completed") : "declined",
  };
}

export async function read(
  path: Path,
  room: Room,
  input: string,
  ask: Ask,
  prior?: Review,
  previousWords?: string,
): Promise<Review> {
  const shared = JSON.stringify({
    state: publicState(room),
    previousWords,
    previousRequest: prior?.requested,
    previousPreview: prior?.preview.id,
    input,
  });
  if (path === "planner") {
    const proposal = await ask({
      schemaName: "choose_preview",
      schema: z.object({ edit: patch, choice: z.string().nullable() }).strict(),
      system:
        termsPrompt +
        "\nChoose one supplied option ID for the updated request. Prefer a faithful legal attempt, then a useful smaller offer with the same purpose if the player's constraints permit. A partial distraction, read of one subject or short unpaid pause can be proposed only when compatible. Never substitute for a mandatory condition. Null for no match. Prefer less travel. No actions or invented facts.",
      prompt: shared,
    });
    const requested = revise(proposal.edit, prior?.requested);
    const preview = verify(room, requested, proposal.choice);
    return {
      edit: proposal.edit,
      requested,
      candidates: proposal.choice ? [proposal.choice] : [],
      preview,
      from: preview.id ? "chosen" : proposal.choice ? "veto" : "declined",
    };
  }
  let edit: Patch | undefined;
  const withEdit: Ask = async (req) => {
    const response = await ask({
      schemaName: req.schemaName + "_checked",
      schema: z.object({ original: req.schema, edit: patch }).strict(),
      system:
        req.system +
        "\nPlace the existing reading in original. In the separate edit field follow these instructions.\n" +
        termsPrompt,
      prompt: req.prompt + "\nShared state and edit context\n" + shared,
    });
    edit = response.edit;
    return req.schema.parse(response.original);
  };
  const native = await counter.run(withEdit, () =>
    classify("match", room, input, withEdit, prior?.native, previousWords),
  );
  // The local shortcut has no model call. It still needs the same independent
  // terms for validation. Never retry a failed classifier with a second call.
  if (!edit && native.source === "local")
    edit = await ask({
      schemaName: "local_check",
      schema: patch,
      system: termsPrompt,
      prompt: shared,
    });
  if (!edit)
    return { native, candidates: [], preview: decline("No verified reading."), from: "error" };
  const requested = revise(edit, prior?.requested);
  return { native, requested, edit, ...complete(room, native, requested) };
}
