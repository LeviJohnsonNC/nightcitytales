/** One short, ordinary Life exchange. This never creates an encounter or a Job.
 * Every candidate is simulated on a copy before the server asks for a voice.
 * A blocked condition invalidates the whole preview, including earlier costs. */
import { advanceClock, TIME_COSTS } from "./clock";
import type { EveningPerson, EveningVenue } from "./eveningVenue";

export type EveningStep = {
  kind: "walk" | "look" | "wait" | "speak" | "quote" | "order" | "offer" | "consume" | "pastime";
  person: string;
  area: string;
  item: string;
  quantity: number;
  // -1 means no ceiling. Never project this field into a witnessed event.
  ceiling: number;
  quiet: boolean;
  words: string;
};
export type EveningPlan = {
  mode: "act" | "consider" | "clarify" | "outside" | "drop";
  question: string;
  steps: EveningStep[];
};
export type Exchange = { to: string; heard: string[]; words: string; answer: string };
export type EveningRow = {
  action: string;
  reply: string;
  minutes: number;
  cost: number;
};
export type EveningMemory = {
  v: 1;
  day: number;
  area: string;
  held: string[];
  history: EveningRow[];
  witnesses: Exchange[];
};

export type EveningSnapshot = {
  location: string;
  day: number;
  minute: number;
  cash: number;
  seq: number;
  revision: number;
};
export function beginEvening(
  venue: EveningVenue,
  day: number,
  prior?: EveningMemory,
): EveningMemory {
  if (prior && prior.day === day) return prior;
  // A new day starts a new visit. Served food and drinks are local portions.
  return {
    v: 1,
    day,
    area: venue.start,
    held: [],
    history: prior?.history ?? [],
    witnesses: prior?.witnesses ?? [],
  };
}
export function eveningRoom(venue: EveningVenue, area: string) {
  const room = venue.areas.find((x) => x.id === area);
  if (!room) throw Error("This part of the venue has changed.");
  const people = venue.people.filter((x) => x.area === room.id);
  return { room, people };
}
export function witnessesFor(memory: EveningMemory, id: string) {
  return memory.witnesses
    .filter((e) => e.heard.includes(id))
    .slice(-6)
    .map(({ to, words, answer }) => ({ to, words, answer }));
}

export type Speech = {
  speaker: EveningPerson;
  audience: string[];
  words: string;
  instruction: string;
};
export type Prepared = {
  ok: true;
  lines: string[];
  preview: string[];
  minutes: number;
  cost: number;
  approval: boolean;
  speech: Speech | null;
  area: string;
  held: string[];
};
export type Ruling = Prepared | { ok: false; reason: string };
function block(reason: string): Ruling {
  return { ok: false, reason };
}
const pieces = (n: number, name: string) => (n === 1 ? name : n + " × " + name);
function roomName(v: EveningVenue, area: string) {
  return eveningRoom(v, area).room.name;
}

export function prepareEvening(
  v: EveningVenue,
  s: EveningSnapshot,
  m: EveningMemory,
  plan: EveningPlan,
): Ruling {
  if (v.location !== s.location || m.day !== s.day)
    return block("The scene has changed. Take another look.");
  if (plan.mode === "drop") return block("Dropped. Nothing has been said or spent.");
  if (!plan.steps.length || plan.mode === "clarify" || plan.mode === "outside")
    return block(plan.question || "Which part do you want to try first?");
  const ceiling = Math.min(
    Infinity,
    ...plan.steps.filter((s) => s.kind === "order" && s.ceiling >= 0).map((s) => s.ceiling),
  );
  const result: Prepared = {
    ok: true,
    lines: [],
    preview: [],
    minutes: 0,
    cost: 0,
    approval: false,
    speech: null,
    area: m.area,
    held: [...m.held],
  };
  for (const step of plan.steps) {
    if (result.speech)
      return block(
        "Give them a chance to answer first. Which part do you want to do before they speak?",
      );
    const { room, people } = eveningRoom(v, result.area);
    const person = v.people.find((p) => p.id === step.person);
    const target = v.areas.find((a) => a.id === step.area);
    const item = v.menu.find((i) => i.id === step.item);
    const { kind, words, quantity: n } = step;
    if (
      !Number.isSafeInteger(n) ||
      n < 1 ||
      !Number.isSafeInteger(step.ceiling) ||
      step.ceiling < -1
    )
      return block("How much did you mean?");
    const needPerson = kind === "speak" || kind === "offer";
    if ((needPerson || !!step.person) && !person)
      return block(
        "Who do you mean? Here you can see " +
          (people.map((p) => p.name).join(", ") || "no one") +
          ".",
      );
    if (kind !== "walk" && person && person.area !== room.id)
      return block(
        person.name +
          " is in " +
          roomName(v, person.area) +
          ". You’re still in " +
          room.name +
          ". Go over there?",
      );
    if (kind !== "walk" && step.area && step.area !== room.id)
      return block(
        "From " +
          room.name +
          " you can get to " +
          room.exits.map((a) => roomName(v, a)).join(" or ") +
          ". Do you want to move first?",
      );
    const speak = (speaker: EveningPerson, said: string, instruction: string) => {
      const others = people.filter((p) => p.id !== speaker.id);
      if (step.quiet && (!room.private || others.length)) {
        const quiet = v.areas.find((a) => a.private);
        const risk = others.length
          ? others.map((p) => p.name).join(", ") + " could hear you."
          : "The room is open to passersby.";
        return block(
          speaker.name +
            " is in " +
            room.name +
            ". " +
            risk +
            " Nothing said." +
            (quiet ? " " + quiet.name + " is quieter." : ""),
        );
      }
      result.speech = { speaker, audience: people.map((p) => p.id), words: said, instruction };
      result.preview.push(
        "To " + speaker.name + (step.quiet ? " privately" : "") + " · “" + said + "”",
      );
      if (others.length)
        result.preview.push("Also within earshot · " + others.map((p) => p.name).join(", ") + ".");
      result.approval ||= others.length > 0 || step.quiet;
      result.minutes += TIME_COSTS.quick;
      return null;
    };
    switch (kind) {
      case "walk": {
        const destination = target?.id ?? person?.area;
        if (
          !destination ||
          !v.areas.some((a) => a.id === destination) ||
          (step.area && step.area !== destination) ||
          (person && person.area !== destination)
        )
          return block("Where next? You’re in " + room.name + ".");
        if (destination === room.id) {
          result.lines.push("You’re already in " + room.name + ".");
          break;
        }
        if (!room.exits.includes(destination))
          return block(
            "No direct connection between " +
              room.name +
              " and " +
              roomName(v, destination) +
              ". The way leads to " +
              room.exits.map((a) => roomName(v, a)).join(" or ") +
              ".",
          );
        const next = eveningRoom(v, destination);
        result.area = destination;
        result.minutes += TIME_COSTS.quick;
        result.lines.push("You reach " + next.room.name + ". " + next.room.description);
        break;
      }
      case "look": {
        const around = room.exits.map((a) => roomName(v, a)).join(" · ");
        const observation = person
          ? person.name + " · " + person.appearance
          : [room.description, ...room.details, "Ways through · " + around + "."].join(" ");
        result.lines.push(observation);
        break;
      }
      case "wait":
      case "pastime": {
        if (n > TIME_COSTS.evening)
          return block(
            "That’s longer than an evening here. How long do you want to stay before heading out?",
          );
        result.minutes += n;
        result.approval ||= n > TIME_COSTS.quick;
        result.lines.push(
          (kind === "wait" ? "You wait." : "You take some time here.") +
            " " +
            room.details[(s.revision + result.lines.length) % room.details.length],
        );
        break;
      }
      case "speak": {
        if (!words.trim() || !person) return block("What would you like to say?");
        const blocked = speak(
          person,
          words,
          "Reply in character. No transfer, agreement to future work or mechanical outcome.",
        );
        if (blocked) return blocked;
        break;
      }
      case "quote":
      case "order": {
        const server = v.people.find((p) => p.id === item?.server);
        const menu = v.menu.map((i) => i.name + " " + i.price + " eb").join(" · ");
        if (!item || !server) {
          if (kind === "quote" && !step.item) {
            result.lines.push("On offer · " + menu + ".");
            break;
          }
          return block("No price for that here. On offer · " + menu + ". Nothing ordered.");
        }
        if (person && person.id !== server.id)
          return block(server.name + " handles those orders. Ask them?");
        if (server.area !== room.id)
          return block(
            server.name + " serves that in " + roomName(v, server.area) + ". Go there first?",
          );
        const amount = n * item.price;
        if (!Number.isSafeInteger(amount)) return block("How many portions?");
        const bill = pieces(n, item.name) + " · " + amount + " eb";
        if (kind === "quote") {
          result.lines.push(
            server.name + " quotes " + bill + ". " + item.description + " No order placed.",
          );
          break;
        }
        result.cost += amount;
        if (result.cost > ceiling) return block(bill + ". Over your limit. Nothing ordered.");
        if (result.cost > s.cash) return block(bill + ". You can’t cover that. Nothing ordered.");
        if (n + result.held.length > 12)
          return block("There’s no room to carry that order here. Try a smaller round.");
        result.held.push(...Array<string>(n).fill(item.id));
        result.minutes += TIME_COSTS.quick;
        result.approval = true;
        result.lines.push(server.name + " serves you " + bill + ".");
        break;
      }
      case "offer":
      case "consume": {
        if (!item || !result.held.includes(item.id) || n !== 1)
          return block("You need one matching portion on hand. Nothing handed over or consumed.");
        if (kind === "consume") {
          result.held.splice(result.held.indexOf(item.id), 1);
          result.minutes += TIME_COSTS.quick;
          result.approval = true;
          result.lines.push("You finish your " + item.name + ".");
          break;
        }
        if (!person) return block("Who is the offer for?");
        const accepts = person.likes.includes(item.id) && !person.dislikes.includes(item.id);
        const blocked = speak(
          person,
          "I’d like to offer you " + item.name + ".",
          accepts ? "Accept the offer." : "Decline the offer.",
        );
        if (blocked) return blocked;
        result.approval = true;
        if (accepts) result.held.splice(result.held.indexOf(item.id), 1);
        result.lines.push(
          person.name + (accepts ? " takes the " : " passes on the ") + item.name + ".",
        );
        break;
      }
    }
  }
  if (advanceClock({ day: s.day, minute: s.minute }, result.minutes).day !== s.day)
    return block("That would take you into tomorrow. Return to Life to cross midnight.");
  return result;
}

export function finishEvening(memory: EveningMemory, r: Prepared, action: string, answer: string) {
  const speech = r.speech;
  if (speech && !answer.trim()) throw Error("The speaker has not replied.");
  const lines = [...r.lines];
  const witnesses = [...memory.witnesses];
  if (speech) {
    lines.push(speech.speaker.name + " · “" + answer + "”");
    witnesses.push({ to: speech.speaker.id, heard: speech.audience, words: speech.words, answer });
  }
  const row = { action, reply: lines.join(" "), minutes: r.minutes, cost: r.cost };
  const next: EveningMemory = {
    v: 1,
    day: memory.day,
    area: r.area,
    held: r.held,
    history: [...memory.history, row].slice(-40),
    witnesses: witnesses.slice(-40),
  };
  return { next, row };
}
