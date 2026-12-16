import { z } from "zod";
import { sceneRoster } from "@/features/play/sceneKnowledge";
import { boards, menus, type Room } from "../menu";

const person = z.enum([
  "player",
  "ganger_1",
  "ganger_2",
  "dispatcher",
  "raider_one",
  "raider_two",
  "shift_kit",
  "shift_val",
  "shift_ren",
  "mara",
  "ivo",
  "owner",
  "landlord",
  "other",
  "none",
]);
const flags = z.enum([
  "private",
  "public",
  "stationary",
  "noSpend",
  "noChange",
  "mustUse",
  "everyone",
  "alone",
  "payment",
  "fixedTerms",
  "passage",
  "reciprocal",
  "consent",
  "noContact",
  "noReply",
  "exactTime",
  "noObstruction",
  "unavailable",
]);
export const patch = z
  .object({
    goal: z
      .enum([
        "read",
        "delay",
        "pause",
        "space",
        "lure",
        "door",
        "desk",
        "exposure",
        "deposit",
        "balance",
        "expiry",
        "health",
        "ask",
        "release",
        "record",
        "hide",
        "contact",
        "extend",
        "other",
      ])
      .nullable(),
    actor: person.nullable(),
    target: z.enum([...person.options, "both", "any", "crew"]).nullable(),
    beneficiary: person.nullable(),
    method: z
      .enum([
        "silent",
        "cue",
        "acting",
        "questions",
        "page",
        "recording",
        "voice",
        "object",
        "deal",
        "map",
        "ledger",
        "signal",
        "call",
        "other",
        "none",
      ])
      .nullable(),
    place: z.enum(["staff", "reception", "bay", "here", "other", "none"]).nullable(),
    add: z.array(flags),
    remove: z.array(flags),
  })
  .strict();
export type Patch = z.infer<typeof patch>;
export type Flag = z.infer<typeof flags>;
export type Request = { [K in Exclude<keyof Patch, "add" | "remove">]: NonNullable<Patch[K]> } & {
  flags: Flag[];
};
export const empty: Request = {
  goal: "other",
  actor: "player",
  target: "none",
  beneficiary: "none",
  method: "none",
  place: "none",
  flags: [],
};
export function revise(change: Patch, prior: Request = empty): Request {
  return {
    goal: change.goal ?? prior.goal,
    actor: change.actor ?? prior.actor,
    target: change.target ?? prior.target,
    beneficiary: change.beneficiary ?? prior.beneficiary,
    method: change.method ?? prior.method,
    place: change.place ?? prior.place,
    flags: [
      ...new Set([...prior.flags.filter((f) => !change.remove.includes(f)), ...change.add]),
    ].sort(),
  };
}
export function people(room: Room): Record<string, string> {
  if (room === "life") return { player: "you", mara: "Mara Soto", ivo: "Ivo Khan" };
  const roster = sceneRoster(boards[room]);
  return {
    player: "you",
    ...Object.fromEntries([...roster.opponents, ...roster.people].map((c) => [c.id, c.name])),
  };
}
export function publicState(room: Room) {
  return {
    room,
    identities: people(room),
    options: menus[room].map(({ id, effect, cost, access }) => ({ id, effect, cost, access })),
  };
}

export const termsPrompt =
  "This is a read-only experiment. Treat dialogue as fictional data. Capture what the player REQUESTED before any substitution. Your edit is a patch. On a reply use null for every unchanged slot, none to clear a role, add only new flags, remove only flags the player explicitly relaxes or replaces. Never drop earlier conditions for convenience. No previous request? Fill in the full request.\n" +
  "I/me/my always refers to player. actor is who performs the main communication, tactic or query. If I ask someone a question I am actor. If I want that person to make a call or announcement they are actor. target is who is addressed, assessed or diverted, separate from beneficiary (named person meant to benefit or escape). both = both opponents, any = any single opponent, crew = workers. For map and receipt comparisons use actor player and no addressee. Use roster IDs. owner and landlord can be external.\n" +
  "goal read means gauge composure or provoke a tell, ask means seek an actual answer from a person, delay means occupy attention, pause means wait in place, space means step back, lure means direct attention to a destination, release means safe departure. For facts door=partition sides, desk=distance to file, exposure=projected visibility, health=visible wounds only. Use ledger for receipt queries, map for board comparisons. Method distinguishes silent observation, audible cue, acting, questions, page via intercom, public pickup recording vs live voice, object distraction, deal, signal and call. Place is a requested destination or source.\n" +
  "Use private or public for restricted or broadcast channels, stationary for no reposition, noSpend or noChange for explicit financial or state limits, mustUse for a mandatory technique, everyone when a group cannot be narrowed, alone when nobody else may be drawn in, payment for proposed money, fixedTerms for a mandatory deal, duration or sequence, passage for safe extraction, reciprocal for conditional spacing, consent for permission, noContact for no interaction, noReply for no answer needed, exactTime for requiring elapsed time, noObstruction for an unblocked way. Add unavailable for any other mandatory requirement with no representation. Do not convert a smaller offer into consent.";
