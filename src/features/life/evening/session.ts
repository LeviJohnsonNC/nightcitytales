// This same path runs in the authenticated handler and in the live evaluations.
import { z } from "zod";
import {
  beginEvening,
  eveningRoom,
  finishEvening,
  prepareEvening,
  type EveningMemory,
  type EveningPlan,
  type EveningSnapshot,
} from "@/engine/evening";
import { eveningVenue } from "@/engine/eveningVenue";
import { readingPacket, speakerPacket, type Draft } from "./reader";
import type { EveningView } from "./types";

export type EveningGM = {
  read(packet: ReturnType<typeof readingPacket>): Promise<EveningPlan>;
  voice(packet: ReturnType<typeof speakerPacket>): Promise<string>;
  provenance(): unknown;
};
export type EveningSave = EveningSnapshot & { state: unknown; requestId: string | null };
const natural = z.number().int().nonnegative();
const memorySchema = z.object({
  v: z.literal(1),
  day: natural,
  area: z.string(),
  held: z.array(z.string()),
  history: z
    .array(z.object({ action: z.string(), reply: z.string(), minutes: natural, cost: natural }))
    .max(40),
  witnesses: z
    .array(
      z.object({
        to: z.string(),
        heard: z.array(z.string()),
        words: z.string(),
        answer: z.string(),
      }),
    )
    .max(40),
});
export function eveningSession(s: EveningSave) {
  const venue = eveningVenue(s.location);
  if (!venue) throw Error("No evening at this location.");
  const saved = s.state === null ? undefined : memorySchema.parse(s.state);
  const memory = beginEvening(venue, s.day, saved);
  const { room, people } = eveningRoom(venue, memory.area);
  const view: EveningView = {
    version: [s.location, s.revision, s.seq, s.day, s.minute, s.cash].join("/"),
    venue: venue.name,
    area: room.name,
    description:
      memory.history.length === 0 ? venue.opening + " " + room.description : room.description,
    held: memory.held.map((id) => {
      const product = venue.menu.find((i) => i.id === id);
      if (!product) throw Error("This menu has changed.");
      return product.name;
    }),
    people: people.map(({ name, role, appearance }) => ({
      name,
      appearance: role + " · " + appearance,
    })),
    history: memory.history,
  };
  return { venue, memory, view };
}

export type Pending = { draft: Draft; confirm: string | null; provenance: unknown };
type Result =
  | { pending: Pending }
  | { state: EveningMemory; minutes: number; cost: number; summary: string; provenance: unknown };

export async function resolveEvening(
  s: EveningSave,
  gm: EveningGM,
  command: { text: string; prior?: Pending } | { approve: Pending },
): Promise<Result> {
  const { venue: v, memory: m } = eveningSession(s);
  const approve = "approve" in command;
  if (approve && !command.approve.confirm) throw Error("There’s no order to confirm.");
  const text = approve ? command.approve.draft.original : command.text;
  const plan = approve
    ? command.approve.draft.plan
    : await gm.read(readingPacket(v, m, text, command.prior?.draft));
  const provenance = approve ? command.approve.provenance : gm.provenance();
  const hold = (feedback: string, confirm: string | null = null): Result => ({
    pending: { draft: { original: text, plan, feedback }, confirm, provenance },
  });
  if (!approve && command.prior && plan.mode === "act") {
    // A model omission cannot relax an outstanding financial or privacy
    // restriction. Cancel the old draft to start a less restrictive one.
    const earlier = command.prior.draft.plan.steps;
    const cap = Math.min(Infinity, ...earlier.filter((x) => x.ceiling >= 0).map((x) => x.ceiling));
    for (const step of plan.steps) {
      if (step.kind === "order" && cap < Infinity)
        step.ceiling = step.ceiling < 0 ? cap : Math.min(cap, step.ceiling);
      if ((step.kind === "speak" || step.kind === "offer") && earlier.some((x) => x.quiet))
        step.quiet = true;
    }
  }
  const outcome = prepareEvening(v, s, m, plan);
  if (!outcome.ok) return hold(outcome.reason);
  if (
    plan.mode === "consider" ||
    outcome.approval ||
    (outcome.speech &&
      (outcome.speech.words !== text ||
        plan.steps.length > 1 ||
        plan.steps.some((x) => x.ceiling >= 0) ||
        (!approve && !!command.prior) ||
        approve))
  ) {
    // Never reveal an NPC's response to an unmade offer or discover a
    // hidden surface by simulating a walk into a different part of the scene.
    const preview = plan.steps
      .map((step) => {
        const p = v.people.find((p) => p.id === step.person);
        const item = v.menu.find((i) => i.id === step.item);
        switch (step.kind) {
          case "walk":
            return "Go to " + (v.areas.find((a) => a.id === step.area)?.name ?? p?.name);
          case "speak":
          case "offer":
            return outcome.preview.join(" ");
          case "consume":
            return "Finish your " + item!.name;
          case "quote":
            return "Check the price of " + (item?.name ?? "the menu");
          case "order":
            return "Order " + step.quantity + " × " + item!.name;
          case "wait":
            return "Wait " + step.quantity + " min";
          case "pastime":
            return "Spend " + step.quantity + " min here";
          case "look":
            return "Look around" + (p ? " at " + p.name : "");
        }
      })
      .join(" → ");
    const bill = outcome.cost ? outcome.cost + " eb · " : "";
    const description = preview + " · " + bill + outcome.minutes + " min. Nothing committed.";
    const confirm = outcome.cost
      ? "Pay " + outcome.cost + " eb"
      : outcome.speech
        ? "Say it"
        : "Go ahead";
    if (!approve) return hold(description, plan.mode === "consider" ? null : confirm);
    if (
      plan.mode === "consider" ||
      description !== command.approve.draft.feedback ||
      command.approve.confirm !== confirm
    )
      throw Error("The offer has changed.");
  } else if (approve) throw Error("This preview is no longer valid.");
  const speech = outcome.speech;
  const voice = speech ? await gm.voice(speakerPacket(v, m, speech)) : "";
  if (speech && (!voice.trim() || /\d+\s*(eb|eddies)|[€$]\s*\d/i.test(voice)))
    return hold("I couldn't verify their reply. Try asking again.");
  const { next, row } = finishEvening(m, outcome, text, voice);
  // The campaign ledger is also read by the general narrator. Do not send
  // it local confidences, private limits or unspoken directions.
  const summary = [
    v.name + " · " + eveningRoom(v, next.area).room.name,
    ...outcome.lines,
    speech ? "Spoke with " + speech.speaker.name + "." : "",
  ]
    .filter(Boolean)
    .join(" ");
  return { state: next, minutes: row.minutes, cost: row.cost, summary, provenance };
}
