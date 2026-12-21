// This same path runs in the authenticated handler and in the live evaluations.
import { z } from "zod";
import {
  answerWithOffer,
  respondWithPerformance,
  type Performance,
  offerResponse,
  witnessedOffer,
  beginEvening,
  eveningRoom,
  finishEvening,
  prepareEvening,
  termsResponse,
  type EveningMemory,
  type EveningPlan,
  type EveningSnapshot,
  type Prepared,
} from "@/engine/evening";
import {
  physicalOffer,
  availableOffers,
  localName,
  describeOffer,
  tasks,
} from "@/engine/eveningInteractions";
import { eveningCues } from "@/engine/eveningPerception";
import { advanceClock } from "@/engine/clock";
import {
  applyMove,
  passTension,
  returnFromFight,
  startTension,
  tensionAt,
  tensionMoves,
  tonightVenue,
  type FightReport,
} from "@/engine/eveningTension";
import { authorizedPurchase, literalSpeech, revisedDraft } from "./draft";
import { eveningVenue, type EveningVenue } from "@/engine/eveningVenue";
import {
  attemptSchema,
  experienceSchema,
  experiencePacket,
  readingPacket,
  speakerPacket,
  type voiceDecision,
  type Draft,
} from "./reader";
import type { EveningView } from "./types";

export type EveningGM = {
  enhanced?: boolean;
  describe?(packet: ReturnType<typeof experiencePacket>): Promise<z.infer<typeof experienceSchema>>;
  read(packet: ReturnType<typeof readingPacket>): Promise<EveningPlan>;
  voice(packet: ReturnType<typeof speakerPacket>): Promise<
    | string
    | (ReturnType<typeof voiceDecision> & {
        performance?: Performance | null;
        move?: string | null;
      })
  >;
  provenance(): unknown;
};
export type EveningSave = EveningSnapshot & {
  state: unknown;
  requestId: string | null;
  /** The receipt of a fight this evening opened, once it has ended. */
  fight?: FightReport | null;
};
const natural = z.number().int().nonnegative();
const tensionSchema = z.object({
  id: z.string(),
  day: natural,
  until: natural,
  stage: z.enum(["open", "warned", "fight", "settled"]),
  ending: z.string().optional(),
  terms: z.object({ id: z.string(), heard: z.array(z.string()) }).optional(),
  noticed: z.array(z.string()).max(40),
  swayed: z.string().optional(),
  drew: z.enum(["player", "them"]).optional(),
  fight: z.string().optional(),
  outcome: z.string().optional(),
  absent: z.array(z.string()).max(20),
  seen: z
    .array(z.object({ day: natural, detail: z.string(), audience: z.array(z.string()) }))
    .max(40),
});
const memorySchema = z.object({
  v: z.literal(1),
  // Written by the pilot and kept unread by the ordinary evening.
  tension: tensionSchema.optional(),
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
          source: z.object({ answer: z.string(), heard: z.array(z.string()) }).optional(),
        })
        .optional(),
      conversation: z
        .object({
          person: z.string(),
          audience: z.array(z.string()),
          through: natural,
          audible: z.boolean().optional(),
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
        perceptions: z
          .array(
            z.object({
              by: z.string(),
              audience: z.array(z.string()),
              sense: z.enum(["sight", "sound"]),
              detail: z.string().max(180),
            }),
          )
          .max(7)
          .optional(),
        experience: z.object({ day: natural, area: z.string() }).optional(),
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
        manner: z.string().max(120).optional(),
        answer: z.string(),
      }),
    )
    .max(40),
});
export function eveningSession(
  s: EveningSave,
  authored = eveningVenue(s.location),
  enhanced = false,
) {
  if (!authored || authored.location !== s.location) throw Error("No evening at this location.");
  const saved = s.state === null ? undefined : memorySchema.parse(s.state);
  const memory = beginEvening(authored, s.day, saved);
  const venue = tonight(s, authored, memory, enhanced);
  const { room, people } = eveningRoom(venue, memory.area);
  const active = memory.moment?.offer;
  if (active && physicalOffer(active)) {
    const owner = people.find((p) => p.id === active.person);
    if (
      !owner ||
      !witnessedOffer(venue, memory) ||
      !availableOffers(memory.moment!, s, room, owner, active.quiet).some(
        (o) => o.task === active.task && o.item === active.item,
      )
    )
      delete memory.moment!.offer;
  }
  const terms = enhanced ? termsResponse(venue, s, memory, true) : null;
  const nod = terms ? null : offerResponse(venue, s, memory, true);
  const seenBy = (ids: string[]) => ids.slice(1).map((id) => people.find((p) => p.id === id)!.name);
  // Visible prices are what a plain "I'll have a beer" agrees to.
  const menu = enhanced
    ? venue.menu.filter((i) => people.some((p) => p.id === i.server))
    : undefined;
  const available = venue.areas.flatMap((a) => a.props ?? []);
  const extras = (memory.moment?.objects ?? [])
    .filter((o) => o.where === "hand")
    .map((o) => {
      const prop = available.find((p) => p.id === o.id);
      if (!prop) throw Error("This local object is no longer available.");
      return localName(prop, o);
    });
  const view: EveningView = {
    ...(terms
      ? { offer: terms.terms.line }
      : memory.moment?.offer
        ? { offer: describeOffer(venue, memory.moment.offer) }
        : {}),
    ...((terms ?? nod) && {
      choice: {
        accept: terms ? terms.terms.label : nod!.label,
        minutes: (terms ?? nod)!.result.minutes,
        observers: seenBy((terms ?? nod)!.result.speech!.audience),
        ...(terms && terms.terms.cost > 0 && { cost: terms.terms.cost }),
      },
    }),
    ...(menu?.length && { menu: menu.map(({ name, price }) => ({ name, price })) }),
    // A changed price is a changed scene. The old text cannot buy at the new one.
    version: [
      s.location,
      s.revision,
      s.seq,
      s.day,
      s.minute,
      s.cash,
      ...(menu ? [menu.map((i) => i.id + i.price).join("+")] : []),
    ].join("/"),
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

/** Bring the evening up to date from facts already settled elsewhere. Reading
 * the same save twice gives the same answer. Nothing is written until a turn is. */
function tonight(s: EveningSave, v: EveningVenue, m: EveningMemory, enhanced: boolean) {
  const def = tensionAt(v.location);
  if (!def || (!enhanced && !m.tension)) return v;
  const t = (m.tension ??= startTension(def, s));
  if (t.id !== def.id) return v;
  const ids = v.people.map((p) => p.id);
  if (t.stage === "fight") {
    if (!s.fight) throw Error("Finish the fight before continuing this evening.");
    const near = v.people.filter((p) => p.area === def.person.area).map((p) => p.id);
    const row = returnFromFight(def, t, s.fight, near, ids);
    m.history = [...m.history, { ...row, minutes: 0, cost: 0 }].slice(-40);
    if (m.moment) {
      delete m.moment.offer;
      delete m.moment.conversation;
    }
  } else passTension(def, t, s, ids);
  const room = tonightVenue(v, t, s.day);
  // Somebody hurt stays gone in either mode. The rest belongs to the pilot.
  return enhanced ? room : { ...v, people: v.people.filter((p) => !t.absent.includes(p.id)) };
}

export type Pending = { draft: Draft; confirm: string | null; provenance: unknown };
type Result =
  | { pending: Pending }
  | {
      state: EveningMemory;
      minutes: number;
      cost: number;
      summary: string;
      provenance: unknown;
      /** The engine accepted an escalation. It must be committed with this turn. */
      fight?: true;
    };

/** Explicit UI consent to one visible offer. No text or GM call. */
export function respondToOffer(
  s: EveningSave,
  accept: boolean,
  venue?: EveningVenue,
  enhanced = false,
) {
  const { memory, venue: v } = eveningSession(s, venue, enhanced);
  const response =
    (enhanced && termsResponse(v, s, memory, accept)) || offerResponse(v, s, memory, accept);
  if (!response) throw Error("That offer is no longer available.");
  const { result, action } = response;
  return savedTurn(v, s, memory, result, action, result.speech!.decided!, {}, undefined);
}

export async function resolveEvening(
  s: EveningSave,
  gm: EveningGM,
  command: { text: string; prior?: Pending } | { approve: Pending },
  venue?: EveningVenue,
): Promise<Result> {
  const { venue: v, memory: m } = eveningSession(s, venue, gm.enhanced);
  const approve = "approve" in command;
  if (approve && !command.approve.confirm) throw Error("There’s no order to confirm.");
  const text = approve ? command.approve.draft.original : command.text;
  const priorDraft =
    !approve && command.prior?.draft.plan.mode !== "drop" ? command.prior?.draft : undefined;
  const draft = approve
    ? command.approve.draft
    : revisedDraft(
        await gm.read(readingPacket(v, m, text, priorDraft, gm.enhanced)),
        text,
        priorDraft,
        gm.enhanced,
      );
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
    if (step.detail && !sources.some((s) => s.toLowerCase().includes(step.detail!.toLowerCase()))) {
      // A player-only experience can use the actual submission if the reader
      // reworded it. Object labels and anything heard require exact spans.
      if (
        gm.describe &&
        ["pastime", "gesture", "notice", "recall"].includes(step.kind) &&
        !step.person &&
        text.length <= 180 &&
        !plan.steps.some((x) => x.words)
      )
        step.detail = text;
      else return hold("Which part did you mean? Nothing has changed.");
    }
  }
  const outcome = prepareEvening(v, s, m, plan, gm.enhanced);
  if (!outcome.ok) return hold(outcome.reason);
  const last =
    plan.steps.find((x) =>
      ["speak", "farewell", "request", "accept", "decline", "offer", "challenge"].includes(x.kind),
    ) ?? plan.steps.at(-1)!;
  const speech = outcome.speech;
  // Squaring up to somebody, or answering terms they can see, is the act the
  // player described. Only words they never wrote need reading back to them.
  const owned =
    speech &&
    (speech.challenge ||
      (!!m.tension?.terms && !outcome.tension?.terms && /^(accept|decline)$/.test(last.kind))) &&
    (!last.words || text.includes(last.words));
  const purchase = !approve && !priorDraft && !!gm.enhanced && authorizedPurchase(v, plan, text);
  const literal =
    owned ||
    (speech &&
      literalSpeech(
        last,
        text,
        speech.speaker.name,
        m.moment?.conversation?.person === speech.speaker.id &&
          m.moment.conversation.through === s.minute,
        gm.enhanced,
      ));
  const prior = !!draft.history?.length;
  if (
    plan.mode === "consider" ||
    outcome.approval ||
    (outcome.spend && !purchase) ||
    draft.review ||
    (speech &&
      !purchase &&
      (!literal ||
        prior ||
        plan.steps.some(
          (x) =>
            x.ceiling >= 0 ||
            (x !== last && !(owned ? ["gesture", "walk", "look"] : ["gesture"]).includes(x.kind)),
        ))) ||
    // Changing your mind about a fight is always allowed before it starts.
    (outcome.escalation && prior)
  ) {
    // Never reveal an NPC's response to an unmade offer or discover a
    // hidden surface by simulating a walk into a different part of the scene.
    const preview = plan.steps
      .map((step, index) => {
        const p = v.people.find((p) => p.id === step.person);
        const item = v.menu.find((i) => i.id === step.item);
        const audience = outcome.observedAt[index];
        const observed = audience ? " · " + audience : "";
        switch (step.kind) {
          case "walk":
            return (
              "Go to " +
              (v.areas.find((a) => a.id === step.area)?.name ?? p?.name) +
              (step.manner ? " · " + step.manner : "")
            );
          case "recall":
            return "Clarify the previous moment · " + step.detail;
          case "notice":
            return "Notice · " + step.detail;
          case "gesture":
            return (
              (step.item ? "Sample " + item?.name : "Gesture") + " · " + step.detail + observed
            );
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
          case "farewell":
          case "speak":
          case "offer":
            return outcome.preview.join(" ");
          case "attack":
            return "Go for " + p?.name + " · " + step.detail;
          case "challenge":
            return outcome.preview.join(" ");
          case "consume":
            return "Finish your " + item!.name;
          case "quote":
            return "Check the price of " + (item?.name ?? "the menu");
          case "order":
            return (
              (gm.enhanced && step.words ? outcome.preview.join(" ") + " → " : "") +
              "Order " +
              step.quantity +
              " × " +
              item!.name
            );
          case "wait":
            return plan.steps.length === 1 ? "Wait" : "Wait " + step.quantity + " min";
          case "pastime":
            return plan.steps.length === 1
              ? step.detail + observed
              : step.detail + observed + " · " + step.quantity + " min";
          case "look":
            return (
              "Observe " +
              (p?.name ||
                v.areas.find((a) => a.id === step.area)?.name ||
                eveningCues(v, m.area).find((c) => c.id === step.focus)?.subject ||
                step.detail ||
                "here")
            );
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
      (plan.steps.length > 1 && plan.steps.some((x) => x.kind === "wait" || x.kind === "pastime")
        ? "total "
        : "") +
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
            : last.kind === "challenge"
              ? "Go ahead"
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
  // Describe before inviting a response. Never expose the player's private
  // direction to a speaking NPC. A closing remark has no generated answer.
  const actions = outcome.experiences;
  if (actions.length && (gm.enhanced || !speech || speech.decided) && gm.describe) {
    const first = actions[0]!;
    if (actions.some((a, i) => a.area !== first.area || a.index !== first.index + i))
      return hold("Which moment should we stay with first? Nothing has changed.");
    const portions = gm.enhanced
      ? v.menu
          .filter((item) => outcome.held.includes(item.id))
          .map((i) => i.name + " · " + i.description)
      : undefined;
    const impression = experienceSchema.parse(
      await gm.describe(experiencePacket(v, m, draft, actions, portions)),
    );
    const line = impression.line.trim();
    if (!safeImpression(line)) return hold("I couldn’t verify that account. Nothing has changed.");
    if (impression.status === "revise")
      return hold(gm.enhanced ? "Which part should happen first? Nothing has changed." : line);
    if (
      impression.status === "obstructed" &&
      (outcome.perceptions.length ||
        speech ||
        outcome.cost ||
        (gm.enhanced && plan.steps.length > 1))
    )
      return hold("That part may be blocked. What should you try first? Nothing has changed.");
    outcome.lines.splice(first.index, actions.length, line);
  }
  const def = outcome.tension ? tensionAt(v.location) : null;
  const moves =
    def && speech && !speech.decided
      ? tensionMoves(def, outcome.tension, speech.speaker.id, {
          cash: s.cash - outcome.cost,
          challenge: !!speech.challenge,
          exchanges: m.witnesses.filter((w) => w.to === speech.speaker.id).length,
        })
      : [];
  const response =
    speech && !speech.decided
      ? await gm.voice(speakerPacket(v, m, speech, s, outcome.moment, moves, outcome.tension))
      : "";
  let voice = speech?.decided ?? (typeof response === "string" ? response : response.line.trim());
  if (
    typeof response !== "string" &&
    (response.effect === "unsupported" || (response.effect === "conversation" && response.item))
  )
    return hold("I couldn’t verify a safe reply. Nothing was said or spent. Rephrase or cancel.");
  if (speech && !speech.decided && (!voice.trim() || /\d+\s*(eb|eddies)|[€$]\s*\d/i.test(voice)))
    return hold("I couldn't verify their reply. Try asking again.");
  // A move is the speaker's own decision, checked against what was legal when
  // they made it. The engine writes what happens. Their line is only a line.
  const move = typeof response === "string" ? null : response.move;
  if (move) {
    if (!moves.some((x) => x.id === move) || response === "" || typeof response === "string")
      return hold("I couldn’t verify a safe reply. Nothing was said or spent. Rephrase or cancel.");
    if (response.effect !== "conversation")
      return hold("I couldn’t verify a safe reply. Nothing was said or spent. Rephrase or cancel.");
    const moved = applyMove(def!, outcome.tension!, move, speech!.audience);
    if (moved.draws) outcome.escalation = { by: "them" };
    speech!.decided = voice = speech!.speaker.name + " · “" + voice + "” " + moved.line;
  }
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
  if (
    typeof response !== "string" &&
    response.effect !== "conversation" &&
    response.effect !== "unsupported"
  ) {
    const reply = answerWithOffer(
      v,
      s,
      outcome,
      { effect: response.effect, item: response.item },
      voice,
    );
    if (!reply) return hold("They can’t offer that here. Nothing agreed.");
    speech!.decided = reply;
    voice = reply;
  }
  // The checked answer stands on its own. An optional flourish has no
  // authority to cancel it, widen its audience, or create an obligation.
  if (
    gm.enhanced &&
    !move &&
    typeof response !== "string" &&
    response.effect === "conversation" &&
    response.performance &&
    safeImpression(response.performance.detail.trim())
  ) {
    respondWithPerformance(v, outcome, response.performance);
  }
  return savedTurn(v, s, m, outcome, text, voice, provenance, plan.attempt);
}

// No commercial, mechanical or volunteered NPC outcome belongs in a
// sensory passage. The passage is never parsed back into mechanical state.
function safeImpression(line: string) {
  return (
    !!line &&
    !/["“”€$]|\b(?:eb|eddies|HP|luck points?|inventory|reputation|roll(?:ed)? a d\d+|you (?:buy|bought|sell|sold|pay|paid|receive|gain|lose|spend|spent|acquire)|(?:gives?|hands?|passes?|offers?|promises?) you|agrees? to|grants? you|you carry out the movement|available cue|nothing committed)\b/i.test(
      line,
    )
  );
}

function savedTurn(
  v: EveningVenue,
  s: EveningSave,
  m: EveningMemory,
  outcome: Prepared,
  text: string,
  voice: string,
  provenance: unknown,
  attempt: EveningPlan["attempt"],
) {
  const speech = outcome.speech;
  const { next, row } = finishEvening(m, outcome, text, voice, attempt);
  const def = next.tension && outcome.tension ? tensionAt(v.location) : null;
  if (def && outcome.escalation) next.tension!.stage = "fight";
  else if (def) {
    // The night has its own clock. Whatever the player was doing, it goes on.
    const others = v.people.map((p) => p.id).filter((id) => id !== def.person.id);
    const line = passTension(def, next.tension!, advanceClock(s, row.minutes), others);
    if (line) row.reply += " " + line;
  }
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
  return {
    state: next,
    minutes: row.minutes,
    cost: row.cost,
    summary,
    provenance,
    ...(outcome.escalation && { fight: true as const }),
  };
}
