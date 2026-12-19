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
import { localName, describeOffer, tasks } from "@/engine/eveningInteractions";
import { literalSpeech, revisedDraft } from "./draft";
import { eveningVenue, type EveningVenue } from "@/engine/eveningVenue";
import { attemptSchema, readingPacket, speakerPacket, type Draft } from "./reader";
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
  moment: z
    .object({
      objects: z
        .array(
          z.object({
            id: z.string(),
            area: z.string(),
            where: z.enum(["hand", "surface", "container"]),
            container: z.string().optional(),
            shape: z.string().max(40),
          }),
        )
        .max(40),
      rulings: z
        .array(z.object({ key: z.string().max(140), face: z.number().int().min(1).max(10) }))
        .max(80),
      offer: z
        .object({
          task: z.enum(tasks),
          person: z.string(),
          area: z.string(),
          item: z.string(),
          detail: z.string(),
          focus: z.string(),
          quiet: z.boolean(),
        })
        .optional(),
      conversation: z
        .object({
          person: z.string(),
          audience: z.array(z.string()),
          through: natural,
          lines: natural,
        })
        .optional(),
      partner: z.string().optional(),
    })
    .optional(),
  history: z
    .array(
      z.object({
        action: z.string(),
        attempt: attemptSchema.optional(),
        reply: z.string(),
        minutes: natural,
        cost: natural,
      }),
    )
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
export function eveningSession(s: EveningSave, venue = eveningVenue(s.location)) {
  if (!venue || venue.location !== s.location) throw Error("No evening at this location.");
  const saved = s.state === null ? undefined : memorySchema.parse(s.state);
  const memory = beginEvening(venue, s.day, saved);
  const { room, people } = eveningRoom(venue, memory.area);
  const available = venue.areas.flatMap((a) => a.props ?? []);
  const extras = (memory.moment?.objects ?? [])
    .filter((o) => o.where === "hand")
    .map((o) => {
      const prop = available.find((p) => p.id === o.id);
      if (!prop) throw Error("This local object is no longer available.");
      return localName(prop, o);
    });
  const view: EveningView = {
    ...(memory.moment?.offer ? { offer: describeOffer(venue, memory.moment.offer) } : {}),
    version: [s.location, s.revision, s.seq, s.day, s.minute, s.cash].join("/"),
    venue: venue.name,
    area: room.name,
    description:
      memory.history.length === 0 ? venue.opening + " " + room.description : room.description,
    held: memory.held
      .map((id) => {
        const product = venue.menu.find((i) => i.id === id);
        if (!product) throw Error("This menu has changed.");
        return product.name;
      })
      .concat(extras),
    people: people.map(({ name, role, appearance }) => ({
      name,
      appearance: role + " · " + appearance,
    })),
    history: memory.history.map(({ action, reply, minutes, cost }) => ({
      action,
      reply,
      minutes,
      cost,
    })),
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
  venue?: EveningVenue,
): Promise<Result> {
  const { venue: v, memory: m } = eveningSession(s, venue);
  const approve = "approve" in command;
  if (approve && !command.approve.confirm) throw Error("There’s no order to confirm.");
  const text = approve ? command.approve.draft.original : command.text;
  const priorDraft =
    !approve && command.prior?.draft.plan.mode !== "drop" ? command.prior?.draft : undefined;
  const draft = approve
    ? command.approve.draft
    : revisedDraft(await gm.read(readingPacket(v, m, text, priorDraft)), text, priorDraft);
  const plan = draft.plan;
  const provenance = approve ? command.approve.provenance : gm.provenance();
  const hold = (feedback: string, confirm: string | null = null): Result => ({
    pending: { draft: { ...draft, feedback }, confirm, provenance },
  });
  if (plan.mode === "drop")
    return {
      pending: {
        confirm: null,
        provenance,
        draft: {
          original: "",
          plan: { mode: "drop", question: "", steps: [] },
          feedback: "Dropped. Nothing has been said or spent.",
        },
      },
    };
  if (draft.missing?.length && plan.mode === "act")
    return hold(
      "I’m still holding these conditions · " +
        draft.missing.join(" · ") +
        ". How should they apply? Cancel to start over.",
    );
  const sources = [text, ...(draft.history ?? [])];
  for (const step of plan.steps) {
    if (step.detail && !sources.some((s) => s.toLowerCase().includes(step.detail!.toLowerCase())))
      return hold("Which part did you mean? Nothing has changed.");
  }
  const outcome = prepareEvening(v, s, m, plan);
  if (!outcome.ok) return hold(outcome.reason);
  const last =
    plan.steps.find((x) => ["speak", "request", "accept", "decline", "offer"].includes(x.kind)) ??
    plan.steps.at(-1)!;
  const speech = outcome.speech;
  const literal =
    speech &&
    literalSpeech(
      last,
      text,
      speech.speaker.name,
      m.moment?.conversation?.person === speech.speaker.id &&
        m.moment.conversation.through === s.minute,
    );
  const prior = !!draft.history?.length;
  if (
    plan.mode === "consider" ||
    outcome.approval ||
    (speech &&
      (!literal ||
        prior ||
        plan.steps.some((x) => x.ceiling >= 0 || (x !== last && x.kind !== "gesture"))))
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
          case "gesture":
            return "Gesture · " + step.detail;
          case "shape":
            return "Fold " + step.item + " into " + step.detail;
          case "inspect":
            return "Check " + (step.item || step.detail);
          case "show":
            return "Show " + step.item + " to " + p?.name;
          case "place":
            return (
              "Set down " +
              (step.item || step.detail) +
              (step.focus ? " in " + step.focus : "") +
              (p ? " by " + p.name : "")
            );
          case "request":
          case "accept":
          case "decline":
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
            return step.detail + " · " + step.quantity + " min";
          case "look":
            return "Observe " + (step.focus || p?.name || step.area || "here");
        }
      })
      .join(" → ");
    const bill = outcome.cost ? outcome.cost + " eb · " : "";
    const unresolved = plan.attempt?.remaining;
    const prices = outcome.prices.length ? outcome.prices.join(" · ") + " · " : "";
    const description =
      prices +
      preview +
      " · " +
      bill +
      outcome.minutes +
      " min. Nothing committed." +
      (unresolved ? " Only these steps are possible. Still unresolved · " + unresolved : "");
    const confirm = outcome.cost
      ? "Pay " + outcome.cost + " eb"
      : outcome.speech
        ? last.kind === "accept"
          ? "Accept offer"
          : last.kind === "decline"
            ? "Decline offer"
            : "Say it"
        : "Go ahead";
    if (!approve) return hold(description, plan.mode === "consider" ? null : confirm);
    if (
      plan.mode === "consider" ||
      description !== command.approve.draft.feedback ||
      command.approve.confirm !== confirm
    )
      throw Error("The offer has changed.");
  } else if (approve) throw Error("This preview is no longer valid.");
  const voice = speech ? (speech.decided ?? (await gm.voice(speakerPacket(v, m, speech)))) : "";
  if (speech && !speech.decided && (!voice.trim() || /\d+\s*(eb|eddies)|[€$]\s*\d/i.test(voice)))
    return hold("I couldn't verify their reply. Try asking again.");
  // Generated speech never creates an action. A material promise or
  // asserted handoff without an authorized decision can't become memory.
  if (
    speech &&
    !speech.decided &&
    /\b(?:I(?:’|')ll|I will|I can|let me|we(?:’|')ll|I just|I(?:’|')ve)\s+(?:go |just |already )?(?:check|pass|give|bring|fetch|get you|hold|lend|hand|sell|send|play|show|put|tell|take|grab|save|reserve|make|look up)\b|\b(?:here you (?:are|go)|deal[.!]|consider it done|it's yours)\b/i.test(
      voice,
    )
  )
    return hold("They haven’t committed to that. What do you want to ask them to do?");
  const { next, row } = finishEvening(m, outcome, text, voice, plan.attempt);
  // The campaign ledger is also read by the general narrator. Do not send
  // it local confidences, private limits or unspoken directions.
  const summary = [
    v.name + " · " + eveningRoom(v, next.area).room.name,
    // Only receipts, never observations, personal labels or private limits.
    ...(outcome.cost ? ["Local purchase · " + outcome.cost + " eb."] : []),
    speech ? "Interaction with " + speech.speaker.name + "." : "",
  ]
    .filter(Boolean)
    .join(" ");
  return { state: next, minutes: row.minutes, cost: row.cost, summary, provenance };
}
