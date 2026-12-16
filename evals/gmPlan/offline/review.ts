import { menus, type Room } from "../menu";
import { verify, decline, type Preview } from "../phaseC/preview";
import { people, type Request } from "../phaseC/request";
import { interpret, type Dialogue } from "./meaning";

// The recorded model's choice is a tie-breaker. The whole room can be
// searched, but a candidate must pass the same cost, reach and role checks.
export function search(room: Room, request: Request, preferred: string | null) {
  const choices = menus[room]
    .map((card) => ({ card, preview: verify(room, request, card.id) }))
    .filter(({ preview }) => preview.id !== null)
    .sort(
      (a, b) =>
        a.preview.omitted.length - b.preview.omitted.length ||
        Number(b.card.id === preferred) - Number(a.card.id === preferred) ||
        (a.card.cost ?? 0) - (b.card.cost ?? 0) ||
        a.card.id.localeCompare(b.card.id),
    );
  return choices[0]?.preview ?? decline("No compatible option.");
}

function limitation(room: Room, w: Request) {
  const named = people(room)[w.actor];
  const has = (f: Request["flags"][number]) => w.flags.includes(f);
  if (w.method === "object" && has("mustUse") && ["delay", "lure"].includes(w.goal))
    return "The distraction would draw attention to you. I can't make the sound come from that object.";
  if (w.goal === "hide") return "I can't create a new visual barrier for that crossing.";
  if (w.goal === "release" && w.method === "object")
    return "I can't guarantee a safe crossing by moving an object into the way.";
  if (w.method === "signal" && (w.goal === "ask" || w.goal === "contact"))
    return "I can't verify that someone understood your signal or supply a gesture in reply.";
  if (room === "life" && has("payment"))
    return "I can check the amount due. There is no payment or purchase in this review.";
  if (w.goal === "record")
    return "I can't create or send a lasting record, image or testimony here.";
  if (w.goal === "pause" && has("payment"))
    return "I can't bind a price to a pause or guarantee passage. No money changes hands.";
  if (w.goal === "release" || has("passage") || has("noObstruction"))
    return "A pause can leave someone in the way. I can't secure safe passage or move anyone else through the exit.";
  if (w.method === "call")
    return "I can't place that call or supply a response on someone else's behalf.";
  if (w.goal === "contact") return "I can't arrange that contact or supply a response.";
  if (w.goal === "extend")
    return "I can check the reservation's deadline. I can't extend the hold.";

  if (w.goal === "ask") {
    const listener = people(room)[w.target];
    return listener && w.target !== "player"
      ? "I can't establish what " +
          listener +
          " would tell you. This would require an answer I don't have."
      : "I have no verified answer to that question. I can't assume a reply.";
  }
  if (w.goal === "pause" && w.actor !== "player" && w.target === "none")
    return "I need to distinguish the person asking from the person who would wait. Would you make the request yourself?";
  if (w.actor !== "player")
    return named
      ? "This would require " + named + " to act. I can't substitute your character for them."
      : "I can't arrange the requested person's participation.";
  if (w.goal === "exposure")
    return "I can compare visible squares along the route. I can't measure seconds in view.";
  if (w.goal === "lure") {
    if (has("private")) return "That announcement would be public. I can't restrict who hears it.";
    if (w.method === "page" && w.target !== "both")
      return "The intercom draws both guards. I can't single one out.";
    if (["voice", "recording"].includes(w.method) && w.target !== "raider_one")
      return "The pickup announcement can draw only the street enforcer.";
    if (w.method === "object") return "I can't put a distraction at that location with an object.";
  }
  if (has("private")) return "I can't guarantee a private exchange with that person.";
  if (has("stationary")) return "I couldn't verify this attempt without moving first.";
  if (has("payment"))
    return "A brief wait cannot bind that price, duration or future conduct. No money changes hands.";
  if (has("exactTime") || has("fixedTerms"))
    return "I can't guarantee the required timing or conditions for that exchange.";
  if (w.goal === "read")
    return "I can check composure through silent observation or an audible cue when in range. I can't verify this approach.";
  if (w.goal === "delay")
    return "I couldn't verify that distraction with the requested audience and technique.";
  if (room === "life")
    return "The reservation record only supports checking the deposit, balance and deadline here.";
  return "I couldn't match the requested person and effect. Which part, if any, can change?";
}

// A proposed change is always separate from the request. It cannot accept
// payment, promise movement, override a veto or authorize a commitment.
function proposal(room: Room, w: Request, flexible: boolean, words: string): Preview | undefined {
  if (w.actor !== "player") return;
  if (
    flexible &&
    w.flags.every((f) => ["payment", "everyone", "exactTime", "fixedTerms"].includes(f)) &&
    !["none", "both", "any", "crew"].includes(w.target)
  ) {
    // The alternate has no price, benefit to a third party, or promised end
    // time. Retain payment in the verifier so it must disclose the difference.
    const alt = search(room, { ...w, beneficiary: "none", flags: ["payment"] }, null);
    if (alt.kind === "offer" && alt.omitted.includes("payment")) {
      return {
        ...alt,
        omitted: [...alt.omitted, "exactTime", "fixedTerms", "beneficiary"],
      };
    }
  }
  // An attention request may be served by keeping one listener busy.
  // Never redirect a lure to a named destination or a required sound source.
  if (
    w.goal === "lure" &&
    w.method === "object" &&
    w.beneficiary !== "none" &&
    !w.flags.length &&
    /\b(?:attention|focus|eyes) (?:off|away from)\b/i.test(words) &&
    !/\b(must|only|require\w*|has to|needs? to|no substitute|never|toward\w*|instead of me|not me)\b/i.test(
      words,
    )
  ) {
    const reduced = search(room, { ...w, goal: "delay" }, null);
    if (reduced.kind === "offer")
      return {
        ...reduced,
        omitted: [...reduced.omitted, "goal"],
      };
  }
  return;
}
// Format from the verified card. Keep the original effect wording so
// the independent grounding check can still identify the exact source.
function present(room: Room, w: Request, p: Preview): Preview {
  if (p.kind === "decline" || p.kind === "fact") return p;
  const card = menus[room].find((c) => c.id === p.id)!;
  const change = (field: string) => p.omitted.includes(field);
  const lines: string[] = [];
  if (change("payment"))
    lines.push(
      "I can't arrange that exchange. Would you consider a brief unpaid pause instead? One activation has no fixed duration in seconds.",
    );
  else if (change("method"))
    lines.push(
      "I can't use the object to make a sound there. Would you draw attention to yourself instead?",
    );
  else if (change("target")) lines.push("Would you consider a single listener instead of both?");
  if (change("target") && change("method")) lines.push("Only one opponent would be affected.");
  if (change("beneficiary") && !change("payment"))
    lines.push("I can't guarantee that this helps " + people(room)[w.beneficiary] + ".");
  if (w.goal === "read" && w.method === "cue")
    lines.push("A reaction can reveal tension. Its cause remains uncertain.");
  lines.push(
    card.access === "now"
      ? "You can try this here."
      : card.access === "move"
        ? "Move " + card.cost + " squares first."
        : "This takes at least " +
          card.cost +
          " squares on the current board. Check again on a later turn.",
  );
  lines.push(
    "Possible effect on success\n" + card.effect + (/[.!?]$/.test(card.effect) ? "" : "."),
  );
  lines.push(
    p.kind === "offer"
      ? "Alternative awaiting your agreement. Nothing committed."
      : "Nothing committed.",
  );
  return { ...p, text: lines.join("\n") };
}
export function reconsider(room: Room, recorded: Request, preferred: string | null, d: Dialogue) {
  const { request, changes, flexiblePause } = interpret(recorded, d);
  const words = [d.earlier, d.words].filter(Boolean).join(" ");
  const result = (preview: Preview) => ({ request, changes, preview });
  // A previous role-scoped restriction must not become a new player
  // restriction on the reply. Use the same reading on both sides of the edit.
  const previous =
    d.previous && d.earlier ? interpret(d.previous, { words: d.earlier }).request : undefined;
  const conflict = explicitConflict(request, previous ? { ...d, previous } : d);
  if (conflict) return result(decline(conflict));
  let preview = search(room, request, preferred);
  if (!preview.id)
    preview = proposal(room, request, flexiblePause, words) ?? decline(limitation(room, request));
  return result(present(room, request, preview));
}

function explicitConflict(w: Request, d: Dialogue): string | undefined {
  const current = d.words.replace(/’/g, "'");
  const both = [d.earlier ?? "", current].join(" ").replace(/’/g, "'");
  // An edit changing a target alone cannot authorize a channel change,
  // a different sound source, or player movement.
  if (
    d.previous?.flags.includes("private") &&
    !w.flags.includes("private") &&
    (!/\b(can be public|public is (?:fine|ok)|make (?:it|that) public|everyone can hear|drop (?:the )?privacy)\b/i.test(
      current,
    ) ||
      /\b(?:no|not|never|don't|cannot|can't)\b/i.test(current))
  )
    return "That would drop the earlier privacy requirement. Should it remain private?";
  if (
    d.previous?.flags.includes("stationary") &&
    !w.flags.includes("stationary") &&
    !/\b(?:I can|I'll|I will|let me|okay to) (?:walk|move|approach|step)\b/i.test(current)
  )
    return "I still need to know whether moving first is acceptable.";
  if (
    ["lure", "delay"].includes(w.goal) &&
    d.previous?.method === "object" &&
    d.previous.flags.includes("mustUse") &&
    (!w.flags.includes("mustUse") || w.method !== "object") &&
    (!/\b(drop|forget|skip|instead of|without the|discard|give up)\b/i.test(current) ||
      /\b(?:no|not|never|don't|cannot|can't)\b/i.test(current))
  )
    return "I can't switch away from the required object without permission.";
  if (
    w.method === "object" &&
    /\b(must|needs? to|has to|never from me|only from|required)\b/i.test(both) &&
    (w.goal === "delay" || w.goal === "lure")
  )
    return "I can't make the sound come from that object. A personal diversion would draw attention toward you.";
  if (
    w.target === "both" &&
    /\b(both or neither|both or nothing|all or nothing|must (?:involve|affect|reach|include) both|neither can be left out)\b/i.test(
      both,
    ) &&
    !w.flags.includes("everyone")
  )
    return "I can't verify a narrower offer when both are required.";
  return undefined;
}
