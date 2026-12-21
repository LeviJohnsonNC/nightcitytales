/** One evening turn, from what the player typed to what is saved.
 *
 * Nothing here asks for confirmation. The message is read once, carried out in
 * order and written up as one scene. This same path runs in the authenticated
 * handler and in tests. */
import { z } from "zod";
import {
  beginEvening,
  beginTurn,
  eveningRoom,
  finishEvening,
  makeOffer,
  openChoice,
  recordExchange,
  takeStep,
  venueNow,
  witnessedOffer,
  type Beat,
  type EveningMemory,
  type EveningPlan,
  type EveningSnapshot,
  type Speech,
  type Turn,
} from "@/engine/evening";
import {
  physicalOffer,
  availableOffers,
  describeOffer,
  localName,
  tasks,
} from "@/engine/eveningInteractions";
import { approaches, isApproach, type Roller } from "@/engine/eveningCheck";
import type { RNG } from "@/engine/types";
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
import { eveningVenue, type EveningVenue } from "@/engine/eveningVenue";
import { faithful } from "./faithful";
import { readingPacket } from "./reader";
import {
  scenePacket,
  sceneProblem,
  theirWords,
  tidy,
  type Scene,
  type SceneRequest,
} from "./scene";
import type { EveningView } from "./types";

export type EveningGM = {
  read(packet: ReturnType<typeof readingPacket>): Promise<EveningPlan>;
  /** `fix` says what was wrong with the last attempt at the same scene. */
  write(packet: ReturnType<typeof scenePacket> & { fix?: string }): Promise<Scene>;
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
      asked: z.array(z.string().max(120)).max(60).optional(),
      check: z
        .object({
          kind: z.enum(approaches),
          person: z.string(),
          area: z.string(),
          item: z.string(),
          task: z.enum(["pass", "view", "none"]),
          detail: z.string().max(240),
          focus: z.string().max(48),
          amount: natural,
          skill: z.string(),
          chance: z.number().int().min(0).max(100),
        })
        .optional(),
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
        // Absent on turns saved before scenes were written. Those are never retold.
        scene: z
          .object({ day: natural, area: z.string(), heard: z.array(z.string()).nullable() })
          .optional(),
        rolls: z
          .array(
            z.object({
              skill: z.string(),
              against: z.string(),
              total: z.number().int(),
              theirs: z.number().int(),
              success: z.boolean(),
              formula: z.string(),
              theirFormula: z.string(),
            }),
          )
          .max(8)
          .optional(),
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

export function eveningSession(s: EveningSave, authored = eveningVenue(s.location)) {
  if (!authored || authored.location !== s.location) throw Error("No evening at this location.");
  const saved = s.state === null ? undefined : memorySchema.parse(s.state);
  const memory = beginEvening(authored, s.day, saved);
  const venue = tonight(s, authored, memory);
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
  const choice = openChoice(venue, memory);
  // The prices are on the page, so ordering something agrees to its price.
  const menu = venue.menu.filter((i) => people.some((p) => p.id === i.server));
  const available = venue.areas.flatMap((a) => a.props ?? []);
  const extras = (memory.moment?.objects ?? [])
    .filter((o) => o.where === "hand")
    .map((o) => {
      const prop = available.find((p) => p.id === o.id);
      if (!prop) throw Error("This local object is no longer available.");
      return localName(prop, o);
    });
  const view: EveningView = {
    ...(choice && {
      ...(choice.line && { offer: choice.line }),
      choice: {
        accept: choice.accept,
        ...(choice.cost > 0 && { cost: choice.cost }),
        ...("roll" in choice && { roll: true, chance: choice.chance }),
      },
    }),
    ...(menu.length && { menu: menu.map(({ name, price }) => ({ name, price })) }),
    // A changed price is a changed scene. The old text cannot buy at the new one.
    version: [
      s.location,
      s.revision,
      s.seq,
      s.day,
      s.minute,
      s.cash,
      menu.map((i) => i.id + i.price).join("+"),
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
    history: memory.history.map(({ action, reply, minutes, cost, rolls }) => ({
      ...(rolls?.length && {
        rolls: rolls.map(({ skill, against, total, theirs, success, formula, theirFormula }) => ({
          skill,
          against,
          total,
          theirs,
          success,
          formula,
          theirFormula,
        })),
      }),
      action,
      reply,
      minutes,
      cost,
    })),
  };
  return { authored, venue, memory, view };
}

/** Bring the evening up to date from facts already settled elsewhere. Reading
 * the same save twice gives the same answer. Nothing is written until a turn is. */
function tonight(s: EveningSave, v: EveningVenue, m: EveningMemory) {
  const def = tensionAt(v.location);
  if (!def) return v;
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
  return tonightVenue(v, t, s.day);
}

type Result = {
  state: EveningMemory;
  minutes: number;
  cost: number;
  summary: string;
  provenance: unknown;
  /** Somebody made it a fight. It has to be committed with this turn. */
  fight?: true;
};

/** The player's answer to the offer or terms in front of them, by button. */
/** Where the dice come from. The sheet is read only when something is rolled. */
export type Dice = { roller?: () => Promise<Roller>; rng?: RNG };

export async function answerChoice(
  s: EveningSave,
  gm: EveningGM,
  accept: boolean,
  authored?: EveningVenue,
  dice: Dice = {},
): Promise<Result> {
  const { venue, memory, ...session } = eveningSession(s, authored);
  const choice = openChoice(venue, memory);
  if (!choice) throw Error("That offer is no longer available.");
  const check = memory.moment?.check;
  if (check) {
    delete memory.moment!.check;
    const step = {
      kind: accept ? check.kind : ("think" as const),
      person: check.person,
      area: "",
      item: check.item,
      task: check.task,
      detail: accept ? check.detail : "You let it go.",
      focus: check.focus,
      quantity: 1,
      ceiling: check.amount || -1,
      quiet: false,
      // Already said, in the scene that led up to the roll.
      words: "",
      rolled: true,
    };
    const roller = accept ? await dice.roller?.() : undefined;
    return play(
      session.authored,
      s,
      memory,
      gm,
      accept ? choice.accept : choice.refuse,
      { steps: [step], unclear: "" },
      { roller, rng: dice.rng },
    );
  }
  const step = {
    kind: accept ? ("accept" as const) : ("decline" as const),
    person: choice.person,
    area: "",
    item: "",
    quantity: 1,
    ceiling: -1,
    quiet: false,
    words: "",
  };
  return play(session.authored, s, memory, gm, accept ? choice.accept : choice.refuse, {
    steps: [step],
    unclear: "",
  });
}

export async function resolveEvening(
  s: EveningSave,
  gm: EveningGM,
  text: string,
  authored?: EveningVenue,
  dice: Dice = {},
): Promise<Result> {
  const { venue, memory, ...session } = eveningSession(s, authored);
  // Typing something else lets a roll that was waiting go.
  if (memory.moment?.check) delete memory.moment.check;
  const read = await gm.read(readingPacket(venue, memory, text));
  const last = memory.history.at(-1);
  const plan = faithful(venue, read, text, {
    before: last && last.action + " " + last.reply,
    demand: openChoice(venue, memory)?.cost,
  });
  const roller = plan.steps.some((x) => isApproach(x.kind)) ? await dice.roller?.() : undefined;
  return play(session.authored, s, memory, gm, text, plan, { roller, rng: dice.rng });
}

async function play(
  authored: EveningVenue,
  s: EveningSave,
  m: EveningMemory,
  gm: EveningGM,
  text: string,
  plan: EveningPlan,
  dice: { roller?: Roller | undefined; rng?: RNG | undefined } = {},
): Promise<Result> {
  const t = beginTurn(authored, s, m, dice);
  const def = tensionAt(authored.location);
  const all: Beat[] = [];
  const sofar: SceneRequest["sofar"] = [];
  let beats: Beat[] = [];
  let speech: Speech | null = null;
  let stopped = false;

  /** What this person could decide to do about it, as things stand. */
  const movesFor = (to: Speech) =>
    tensionMoves(def!, t.now.tension, to.speaker.id, {
      cash: s.cash - t.now.cost,
      challenge: !!to.challenge,
      exchanges: [...m.witnesses, ...t.exchanges].filter((w) => w.to === to.speaker.id).length,
    });

  /** Write up the acts so far. Only one person speaks in a scene, so nobody can
   * be handed what somebody else knows. */
  async function write(more: boolean) {
    if (!beats.length && !(plan.unclear && !more)) return;
    // Somebody has to be there to ask which one they meant.
    const ask = more || t.now.waiting ? "" : plan.unclear;
    if (ask && !speech) {
      const { people } = eveningRoom(venueNow(t), t.now.area);
      const id = t.now.moment.conversation?.person;
      const p =
        people.find((x) => x.id === id) ??
        people.find((x) => venueNow(t).menu.some((i) => i.server === x.id));
      if (p && !beats.some((b) => b.private))
        speech = {
          speaker: p,
          audience: [
            p.id,
            ...people.filter((x) => x.id !== p.id && x.canHear !== false).map((x) => x.id),
          ],
          quiet: false,
          words: "",
          perceived: [],
          visible: [],
        };
    }
    const hang = beats.some((b) => b.hangs);
    const undecided = !!speech && !speech.decided && !hang;
    const moves =
      def && speech && undecided && (speech.words || speech.challenge) ? movesFor(speech) : [];
    const request: SceneRequest = { beats, speech, moves, sofar, text, unclear: ask, more };
    const { passage, scene } = await compose(t, request, gm);
    const lines = [passage];
    if (speech) {
      let answer = theirWords(
        passage,
        beats.map((b) => b.speech?.words ?? ""),
      ).join(" ");
      const move = scene && moves.some((x) => x.id === scene.move) ? scene.move : null;
      let added: string | null = null;
      if (move) {
        const moved = applyMove(def!, t.now.tension!, move, speech.audience);
        added = moved.line;
        if (moved.draws) t.now.escalation = { by: "them" };
        // Terms, a threat or a drawn gun need an answer before anything else.
        // Backing down, or somebody helping, doesn't stop the player.
        if (speech.speaker.id === def!.person.id && move !== "back_down") stopped = true;
      } else if (scene?.offer && undecided && !more) {
        added = makeOffer(t, speech, scene.offer);
      }
      if (added) lines.push(added);
      // An offer they were asked for is remembered by the line that made it.
      const asked = t.now.moment.offer;
      if (!added && physicalOffer(asked) && !asked!.source)
        added = describeOffer(venueNow(t), asked!);
      answer = [answer || (added ? "" : speech.decided), added].filter(Boolean).join(" ");
      if (!hang) recordExchange(t, speech, answer);
    }
    sofar.push({ passage: lines.join("\n\n"), heard: speech?.audience ?? [] });
    all.push(...beats);
    beats = [];
    speech = null;
  }

  const steps = plan.steps.length || plan.unclear ? plan.steps : [idle(text)];
  for (const [index, step] of steps.entries()) {
    const waiting = t.now;
    const beat = takeStep(t, step, index);
    if (beat.speech && speech && beat.speech.speaker.id !== speech.speaker.id) {
      // Somebody new is being spoken to. Finish with the last person first, as
      // the room stood before the player turned away.
      t.now = waiting;
      await write(true);
      if (stopped) break;
      // Their answer may have changed something, so take the act again.
      beats.push(takeStep(t, step, index));
    } else beats.push(beat);
    const current = beats.at(-1)!;
    speech = current.speech ? merged(speech, current.speech) : speech;
    if (t.now.escalation || t.now.waiting) break;
    // Whoever could make a move gets to make it before the player carries on.
    const live =
      def && current.speech && !current.speech.decided ? movesFor(current.speech).length : 0;
    if (live && index < steps.length - 1) {
      await write(true);
      if (stopped || t.now.escalation) break;
    }
  }
  if (!stopped) await write(false);

  const { next, row } = finishEvening(t, all, text, sofar.map((x) => x.passage).join("\n\n"));
  if (def && t.now.escalation) next.tension!.stage = "fight";
  else if (def && next.tension) {
    // The night has its own clock. Whatever the player was doing, it goes on.
    const others = authored.people
      .map((p) => p.id)
      .filter((id) => !next.tension!.absent.includes(id));
    const line = passTension(def, next.tension, advanceClock(s, row.minutes), others);
    if (line) row.reply += "\n\n" + line;
  }
  // The campaign ledger is also read by the general narrator. Do not send
  // it local confidences or private limits.
  const spoke = [...new Set(all.flatMap((b) => (b.speech ? [b.speech.speaker.name] : [])))];
  const summary = [
    authored.name + " · " + eveningRoom(authored, next.area).room.name,
    ...(row.cost ? ["Local purchase · " + row.cost + " eb."] : []),
    ...(spoke.length ? ["Interaction with " + spoke.join(", ") + "."] : []),
    ...t.now.rolls.map((r) => r.skill + " check, " + (r.success ? "success." : "failure.")),
  ].join(" ");
  return {
    state: next,
    minutes: row.minutes,
    cost: row.cost,
    summary,
    provenance: gm.provenance(),
    ...(t.now.escalation && { fight: true as const }),
  };
}

/** Nothing in the message was an act. The player still gets the room back. */
const idle = (text: string): EveningPlan["steps"][number] => ({
  kind: "think",
  person: "",
  area: "",
  item: "",
  quantity: 1,
  ceiling: -1,
  quiet: false,
  words: "",
  detail: text.slice(0, 240),
});

/** One person, addressed more than once in the same breath. */
function merged(before: Speech | null, now: Speech): Speech {
  if (!before) return now;
  const { decided: _, ...rest } = now;
  // An open question stays open, whatever else was settled around it.
  const open = !before.decided || !now.decided;
  return {
    ...rest,
    ...(!open && { decided: [before.decided, now.decided].join(" ") }),
    words: [before.words, now.words].filter(Boolean).join(" "),
    audience: [...new Set([...before.audience, ...now.audience])],
    quiet: before.quiet || now.quiet,
    ...((before.challenge || now.challenge) && { challenge: true }),
  };
}

/** Ask for the scene, once more if it can't be used, and never lose the turn. */
async function compose(t: Turn, request: SceneRequest, gm: EveningGM) {
  const packet = scenePacket(t, request);
  let fix: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const scene = await gm.write({ ...packet, ...(fix && { fix }) });
      const passage = tidy(scene.passage);
      const problem = sceneProblem(t, request, passage);
      if (!problem) return { passage, scene };
      fix = problem;
    } catch {
      // The acts are already settled. A failed call costs the prose, not the turn.
    }
  }
  const plain = request.beats.map((b) => b.plain).filter(Boolean);
  if (request.unclear) plain.push(request.unclear);
  return { passage: plain.join(" "), scene: null };
}
