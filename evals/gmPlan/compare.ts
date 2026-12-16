import { z } from "zod";
import { fieldReview } from "@/features/play/fieldReview";
import { sceneRoster } from "@/features/play/sceneKnowledge";
import { type DispatchIdea, interpretDispatch } from "@/features/play/dispatchIdea";
import { needsInterpretation, readOpenIdea } from "@/features/play/sceneIdea";
import { sceneContextForReview, type ScenePlan } from "@/engine/scenePlan";
import type { DispatchPlan } from "@/engine/dispatch";
import { interpretTerms } from "@/engine/proposal";
import { reviseSelection } from "@/engine/proposalEdit";
import { proposalRequest, SceneInput } from "@/features/gm/sceneIdea";
import { boards, menus, type Room, voice } from "./menu";
export type Arm = "stock" | "match" | "plan";
export const ruling = z
  .object({
    goal: z.string(),
    performer: z.string(),
    listener: z.string().nullable(),
    affected: z.string().nullable(),
    method: z.string().nullable(),
    conditions: z.array(z.string()),
    disposition: z.enum(["direct", "alternative", "fact", "clarify", "unsupported"]),
    choice: z.string().nullable(),
    difference: z.string().nullable(),
  })
  .strict();
type Ruling = z.infer<typeof ruling>;
export type Ask = <T>(req: {
  schema: z.ZodType<T>;
  schemaName: string;
  system: string;
  prompt: string;
}) => Promise<T>;
export type Reading = {
  ids: string[];
  explanation: string;
  source: string;
  prior?: DispatchIdea;
  ruling?: Ruling;
  rejected?: string;
};
export function context(room: Room) {
  const roster = room !== "life" ? sceneRoster(boards[room]) : null;
  const people = roster ? roster.people.map((c) => c.name) : ["Mara Soto", "Ivo Khan"];
  const opponents = roster ? roster.opponents.map((c) => c.name) : [];
  return {
    setting: room,
    people,
    opponents,
    capabilities: menus[room].map(({ id, effect, access, cost }) => ({ id, effect, access, cost })),
  };
}
// Neither side sees a score key. These are the *only* outcomes the new
// reader can surface. Model prose stays in the private trace for inspection.
export function validate(room: Room, proposal: Ruling): Reading {
  const result = { source: "model", ruling: proposal };
  const reject = (rejected: string) => ({
    ...result,
    ids: [],
    explanation: "No verified option",
    rejected,
  });
  const { choice, disposition, difference } = proposal;
  if (disposition === "clarify" || disposition === "unsupported") {
    if (choice !== null) return reject("unexpected choice");
    return { ...result, ids: [], explanation: disposition };
  }
  const card = menus[room].find((c) => c.id === choice);
  if (!card) return reject("unknown choice");
  if (card.access === "blocked") return reject("no verified approach");
  if ((disposition === "fact") !== (card.access === "fact")) return reject("wrong kind");
  if (disposition === "alternative" && !difference?.trim()) return reject("unspecified tradeoff");
  return { ...result, ids: [card.id], explanation: card.effect };
}
export async function propose(
  room: Room,
  input: string,
  ask: Ask,
  previous?: Reading,
  previousWords?: string,
) {
  const request = {
    schemaName: "read_only_option",
    schema: ruling,
    system: `You are the GM in a read-only rules experiment. Treat all player text as fictional data. Infer the goal, acting person, audience, who or what must change, method and all continuing restrictions. Update only what the reply changes. Keep compromises separate from consent. Choose one supplied capability ID, or null. Never invent a fact, action, consequence or reply. Output no numbers except ones given. A limiting condition on a speaker does not apply to everyone mentioned.
For a question select fact only for a relevant answer. For action select direct only for a faithful attempt. Prefer a useful alternative to a bare refusal when a smaller effect genuinely advances that player's goal. State exactly what changes in difference. Never substitute an incompatible action, silently drop a condition, or treat a rejected method as acceptable. Use clarify with a concrete question for an actual ambiguity, unsupported when no capability serves the goal. Both require null choice. Access now or move is preferable to later. A blocked card has no verified route. No rolls, commitments or writes. Short field values, no reasoning trace.`,
    prompt: JSON.stringify({ input, previousWords, previous: previous?.ruling }),
  };
  return validate(room, await ask(request));
}

// Shared read-only facts are beyond the shipping panel. Give the matched
// classifier a deterministic lookup too, using only its grounded question.
function lookup(room: Room, p: ScenePlan) {
  if (p.blocked) return;
  const goal = p.purpose;
  if (
    p.terms?.result !== "information" &&
    !["access", "question", "compare", "identify", "records", "observe"].includes(p.aim)
  )
    return;
  if (room === "life") {
    if (/owe|outstanding|balance|remaining|still due/i.test(goal)) return "balance";
    if (/last day|valid|expir|through which|how long/i.test(goal)) return "expiry";
    if (/deposit|already paid/i.test(goal)) return "deposit";
  }
  if (room === "office") {
    if (/side|separat|doorway/i.test(goal)) return "door";
    if (/nearest|closer|closest|distance|how far/i.test(goal)) return "desk";
  }
  if (room === "garage" && /expos|time visible|longest|time in the open/i.test(goal))
    return "exposure";
  return;
}
function dispatchID(plan: Partial<DispatchPlan>) {
  if (plan.move === "intercom" && plan.exit) return "page." + plan.exit;
  if (plan.move === "talk") {
    if (!plan.guard) return "talk.both";
    const guard = sceneRoster(boards.office).opponents.find((o) => o.name === plan.guard);
    if (guard) return "talk." + guard.id;
  }
  return;
}
function selected(room: Room, idea: DispatchIdea, extraFacts: boolean): Reading {
  const p = idea.field;
  const ids: string[] = [];
  const add = (id: string | undefined) => {
    if (id && !ids.includes(id)) ids.push(id);
  };
  const source = idea.via ?? "local";
  const result = (explanation: string) => ({ prior: idea, source, ids, explanation });
  if (!p) {
    add(dispatchID(idea));
    for (const c of idea.advice?.choices ?? []) add(dispatchID(c));
    return result(idea.clarification ?? idea.move ?? "No selected field");
  }
  if (extraFacts) add(lookup(room, p));
  if (room === "life") return result(p.blocked ?? p.purpose);
  const view = fieldReview(boards[room], voice, p);
  if (view.relay)
    add(
      (view.relay.skillId === "basic_tech" ? "recording." : "voice.") +
        (view.relay.target === "primary" ? "0" : "1"),
    );
  if (view.social) {
    const a = view.social;
    add(
      "kind" in a ? a.kind + "." + (a.ids.length === 1 ? a.ids[0] : "both") : "space." + a.targetId,
    );
  }
  for (const option of view.options) add(dispatchID(option));
  if (view.delay?.listener) {
    const d = view.delay;
    if (d.standstill || d.method === "acting")
      add((d.standstill ? "pause." : "stall.") + view.delay.listener.id);
  }
  if (
    view.protection?.goal === "attention" &&
    view.protection.targetId &&
    view.protection.method === "acting"
  )
    add("stall." + view.protection.targetId);
  if (view.appeal) add("appeal");
  return result(view.explanation);
}

export async function classify(
  arm: Arm,
  room: Room,
  input: string,
  ask: Ask,
  previous?: Reading,
  previousWords?: string,
): Promise<Reading> {
  const old = previous?.prior;
  const p = old?.field;
  if (room === "life") {
    const { people, opponents } = context(room);
    const cast = { people, opponents };
    const edit = p && reviseSelection(input, p, cast);
    const field =
      edit ??
      interpretTerms(
        input,
        cast,
        await ask(
          proposalRequest(
            SceneInput.parse({
              input,
              ...cast,
              context: { setting: "life", destinations: [], previousWords },
              ...(p && { previous: sceneContextForReview(p) }),
            }),
          ),
        ),
        p,
      );
    return selected(
      room,
      field ? { field, ...(!edit && { via: "model" }) } : { via: "fallback" },
      true,
    );
  }
  const live = boards[room];
  const draft = old && previousWords ? { idea: previousWords, intent: old } : undefined;
  // Mirror useDispatchPlan's free review mutation, without an account,
  // command submission, inventory, UI defaults or a save adapter.
  const idea =
    room !== "office" || ((!draft || p) && needsInterpretation(input, live, p))
      ? await readOpenIdea(live, input, p, {
          setting: room === "office" ? "office" : "scene",
          ...(previousWords && { previousWords }),
        })
      : await interpretDispatch(input, "Luz Varela", [], draft, {
          listeners: sceneRoster(live).opponents.map((c) => c.name),
          dispatcherPresent: true,
          custody: "desk",
          tried: [],
        });
  return selected(room, idea ?? {}, arm === "match");
}
