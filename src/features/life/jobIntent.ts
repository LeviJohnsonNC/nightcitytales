import type { JobPart } from "@/engine/jobMoves";

/** A GM tag can point at a decision. Only the player's own words can make
 * one. These checks intentionally do not choose a route or guess a target. */
const plain = (s: string) => s.replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
const uncertain =
  /\b(?:if|unless|maybe|whether|perhaps|might|could|would|should|suppose|possibly|consider(?:ing)?|think(?:ing)? (?:about|I|we)|pretend|almost|instead of|not yet|what about|how much|what happens|wonder|debate|price check|how about|before I|about to|plan to|try to decide)\b/i;
const negative =
  /\b(?:no|not|never|without|refuse|refusing|decline|declining|rather than|avoid|stop|instead|(?:don|didn|won|wouldn|shouldn|can|isn|aren|doesn|haven|hasn|hadn|wasn|weren)'?t|cannot)\b/i;
const reported =
  /\b(?:ask(?:s|ed)? (?:me |them |him |her )?(?:if|whether)|says?|said|heard|suggests?|(?:tells?|told|asks?|asked|wants?|wanted|orders?|ordered) (?:me|us) to|told me|you should|quote|quotes|text reads)\b/i;
const quoted = /["“”]|(?:^|\s)'[^']+'(?:[.,!\s]|$)/;

// An indirect question has an action in it too ("I ask where I hand
// it over"). Keep a complete instruction before a separate question.
const indirectQuestion =
  /\b(?:ask(?:s|ed|ing)?|check(?:ing)?|find out|let me know|want to know|need to know|show me|tell me|explain|look up|wonder(?:ing)?)\b[^.!?]*\b(?:who|whom|whose|what|when|where|why|how|which)\b/i;
function beforeQuestion(text: string) {
  // Keep delimiters so any earlier commands retain their exact wording.
  const clauses = text.split(/((?<=[.!]) |,? (?:and(?: then)?|then) )/i);
  const at = clauses.findIndex(
    (line) =>
      /^(?:who|what|which|where|when|why|how|can|could|does|(?:do|did|have|must) (?:I|we)|am I|will|is|are|has|was|tell me|explain)\b/i.test(
        line,
      ) || indirectQuestion.test(line),
  );
  return at === -1 ? text : clauses.slice(0, Math.max(0, at - 1)).join("");
}

/** Don't take a proposed option, somebody else's words or a question for
 * permission. An explicit answer followed by a separate question still counts. */
export function decisionWords(input: string): string {
  const text = plain(input);
  if (quoted.test(text) || /\b(?:or|but|unless|if|on condition)\b/i.test(text)) return "";
  const first = beforeQuestion(text);
  if (!first || first.includes("?") || uncertain.test(first) || negative.test(first)) return "";
  if (
    reported.test(first) &&
    !/the way (?:she|he|they) said/i.test(first) &&
    !/\bI (?:tell|say|text|call|write|send)\b/i.test(first)
  )
    return "";
  return first;
}

/** Alternate ways to say what a particular offer does. Keep recipient and
 * object together. "Send" on its own says nothing about who will see it. */
const meetingPhrases: Record<string, RegExp> = {
  "send night roster to payroll":
    /^(?:send|forward|give|hand over|upload) (?:night|night shift) (?:roster|list) to payroll$/,
  "black out borrowed names":
    /^(?:redact|cross out|remove|hide|black out) borrowed names(?: (?:on|from) night roster)?$/,
  "trade shortcut for dispatch tip":
    /^(?:swap|trade|exchange) (?:private )?shortcut for dispatch (?:lead|tip)$/,
  "tear shortcut off route sheet": /^(?:rip|tear|cut|remove) shortcut (?:off|from) route sheet$/,
  "give rent book to reporter":
    /^(?:give|send|hand|pass) (?:reporter rent book|rent book to reporter)$/,
  "lock rent book in cashbox": /^(?:lock|secure) rent book (?:away )?in cash ?box$/,
  "send pain recording to warranty":
    /^(?:send|forward|upload) pain recording to warranty(?: office)?$/,
  "wipe voice from pain recording": /^(?:erase|remove|scrub|strip|wipe) voice from pain recording$/,
  "give bootlegger sound check":
    /^(?:give|send|pass|hand) (?:bootlegger sound ?check|sound ?check to bootlegger)$/,
  "erase bad take from sound check": /^(?:erase|delete|cut|remove) bad take from sound ?check$/,
  "pass weigh-in card to odds clerk":
    /^(?:give|pass|hand|send) (?:weigh[ -]in card to odds clerk|odds clerk weigh[ -]in card)$/,
  "shred private weigh-in card": /^(?:shred|destroy|tear up) (?:private )?weigh[ -]in card$/,
  "trade blackmail sample to dealer":
    /^(?:trade|give|send|pass|hand) (?:blackmail sample to dealer|dealer blackmail sample)$/,
  "blank faces in sample":
    /^(?:blur|mask|blank|hide|redact) faces (?:in|on) (?:blackmail )?sample$/,
  "upload guest register to insurance":
    /^(?:upload|send|give|forward|submit) (?:full |whole |complete )?guest (?:list|register) to (?:insurance(?: company| clerk)?|insurer|claims office)$/,
  "cut names off guest register":
    /^(?:cut|redact|strip|remove|cross) (?:out )?names (?:off|from|on) guest (?:list|register)$/,
  "send portrait to stringer":
    /^(?:give|pass|send|forward) (?:witness )?(?:portrait|photo) to stringer$/,
  "delete witness portrait": /^(?:erase|delete|destroy|wipe) witness(?:'s)? (?:portrait|photo)$/,
  "give lock plan to salvage crew":
    /^(?:give|pass|send|hand) (?:salvage crew lock plan|lock plan to salvage crew)$/,
  "paint over locks on plan": /^(?:black out|paint over|redact|obscure) locks (?:on|in) plan$/,
  "give mourners' addresses to undertaker":
    /^(?:give|send|pass|hand) mourners'? addresses to undertaker$/,
  "seal addresses inside guest book":
    /^(?:seal|hide) (?:mourners'? )?addresses (?:inside|in) guest ?book$/,
  "send seating plan to columnist":
    /^(?:send|give|pass|forward) seating (?:plan|chart) to (?:society )?columnist$/,
  "shred private seating plan": /^(?:shred|destroy|tear up) (?:private )?seating (?:plan|chart)$/,
};

/** Agree on a specific object and what happens to it. Neither “go ahead”
 * nor the right verb with the other party's terms is a decision. */
export function meetingDecision(input: string, what: string) {
  const words = (s: string) =>
    plain(s)
      .toLowerCase()
      .replace(/[.!]+$/, "")
      .replace(/^(?:i(?:'ll| will)? |please )/, "")
      .replace(/^(?:quietly|carefully|now) /, "")
      .replace(/\b(?:the|a|an) /g, "")
      .trim();
  // A full match already requires one direct action, its object and
  // recipient, with no surrounding question or condition. Don't run the
  // general "plan to" hedge over the noun in "send the seating plan to…".
  if (input.includes("?") || quoted.test(plain(input))) return false;
  const action = words(input),
    offer = words(what);
  return (
    action === offer ||
    (Object.hasOwn(meetingPhrases, offer) && meetingPhrases[offer]!.test(action))
  );
}

export function acceptsWork(input: string) {
  if (simpleAgreement(input)) return true;
  const s = decisionWords(input);
  if (!s || /\b(?:too low|walk away|back out|pass on|more money|double it|not enough)\b/i.test(s))
    return false;
  // "I'm in trouble", "I take this photo" and "I'm in the car" are
  // ordinary Life actions even if a model tagged the line as an answer.
  if (
    /^(?:yes|yeah|yep|yup|sure|ok(?:ay)?|fine|all ?right|deal|done|works for me|agreed|on board|i accept)[.!, ]*$/i.test(
      s,
    )
  )
    return true;
  if (
    /^(?:yes|yeah|yep|deal)[.! ,]+(?:and |then )?(?:i(?:'ll|'m)? )?(?:(?:go|head(?:ing)?|get) (?:there|over)|on my way)\b/i.test(
      s,
    )
  )
    return true;
  return /\b(?:count (?:me|us) in|sign me up|let'?s do it|shake on it|(?:^|[.,!] )take the (?:job|work|gig|contract)|(?:i'?m|i am|we'?re|we are) (?:in|on it)|i'?m your (?:guy|man|girl|woman|runner)|tell (?:them|her|him) yes|got (?:a deal|yourself a (?:deal|runner))|i(?:'ll| will)? (?:take|do|accept) (?:it|this(?: one)?|the (?:job|work|gig|contract|offer|case))|i agree to (?:it|the (?:terms|job|deal))|i accept)(?=$|[.,!]| (?:and|then|right now)\b| (?:for|at) [€$]?\d)/i.test(
    s,
  );
}

export function declinesWork(input: string) {
  const s = beforeQuestion(plain(input));
  if (
    quoted.test(s) ||
    /\bor\b/i.test(s) ||
    s.includes("?") ||
    uncertain.test(s) ||
    reported.test(s) ||
    /\b(?:don't|do not|won't|never|refuse to) (?:say no|decline|refuse|pass|turn down|find|hire|ask|count)\b/i.test(
      s,
    )
  )
    return false;
  return (
    /^(?:no(?:[ ,]+(?:thanks|thank you))?|nah|pass|not (?:tonight|this time|for me))\s*[.,!]*$/i.test(
      s,
    ) ||
    // A command can follow another sentence. An instruction to somebody
    // else ("I ask the guard to find someone else") is not our decision.
    /(?:^|[.!] )(?:(?:please|just|go|no)\b,? )?(?:(?:find|ask|hire|get) (?:somebody|someone) else(?: to (?:take|do|handle) (?:it|the (?:job|gig)))?|(?:I )?turn down (?:the (?:offer|job)|this job)|count me out)(?=$|[.!])/i.test(
      s,
    ) ||
    // Refusing in your own voice or telling the other person. An embedded
    // "I'm out" in "Don't assume I'm out" is not a refusal.
    /(?:^|[.!] )(?:(?:no(?: thanks)?|thanks|sorry|fine)[, ]+|(?:I )?(?:tell|text|message) (?:\p{L}+ ){1,3})?(?:I(?:'ll| will)? (?:decline|pass|refuse)(?: on)?(?: (?:it|this one|the (?:offer|job|gig|work)))?|I'?m out|I (?:won't|will not|can't|cannot) take (?:it|the job))(?=$|[.,!])/iu.test(
      s,
    )
  );
}

export function leavesWork(input: string) {
  const s = decisionWords(input);
  if (!s) return false;
  // Leaving a room or keeping an object safe is not leaving the job.
  return /(?:^|\bI(?:'m|'ll| am| will)?\s+|\bwe(?:'re| are)?\s+)(?:(?:quit(?:ting)?|drop(?:ping)?|walk(?:ing)? away from|give up on|giving up on|back(?:ing)? out of|done with|abandon(?:ing)?|cancel(?:ling)?) (?:this|the) (?:job|gig|case|contract|work)|quit(?:ting)?|call(?:ing)? (?:it|the job) off|out|keep(?:ing)? it for myself)(?=$|[.,!])/i.test(
    s,
  );
}

const words = (s: string): string[] => s.toLowerCase().match(/[\p{L}\d]+/gu) ?? [];
const common = new Set(
  "the this that and for her his him you them with from what their into has have one who she out say let get make about there they are was put all will take tell give ask call".split(
    " ",
  ),
);
const objectWords = (s: string) => words(s).filter((w) => w.length > 2 && !common.has(w));

// Only the complete, affirmative instruction printed for this scene. Never
// strip a question mark, a qualification, a quote or a second instruction.
function instruction(s: string) {
  return plain(s)
    .toLowerCase()
    .replace(/^i(?:'ll| will)? /, "")
    .replace(/[.!]$/, "")
    .replace(/, and /g, " and ");
}

/** A different object stays an ordinary interaction even at the exact address.
 * In two investigations the apparent errand IS the subject of the check.
 * Require the person and purpose as well, and only for that open step. */
export function unrelatedObject(s: string, what?: string) {
  if (what) {
    const move = instruction(s);
    const subject = instruction(what);
    if (
      subject === "get magnus haggard to open the bathroom door" &&
      /^(?:ask|get|persuade|convince|talk) (?:magnus )?haggard (?:to open|into opening) the bathroom door$/.test(
        move,
      )
    )
      return false;
    if (
      subject.startsWith("buy a record from ") &&
      move.replace(
        / and (?:ask|talk) about (?:(?:his|her|their) )?family$/,
        " and talk about family",
      ) === subject
    )
      return false;
  }
  return /\b(?:borrow|lend|rent|order (?:a|some|another)|buy (?:a|some|another)|trade|pick up my|find my|lost my|where(?:'s| is) my|look(?:ing)? for my|search(?:ing)? (?:\w+ ){0,3}for my|check my (?:phone|agent)|bathroom|restroom)\b/i.test(
    s,
  );
}

type Thing = {
  after: string;
  target?: string | undefined;
  the: string;
  broker: string;
  worth?: number | undefined;
};
export function aboutCargo(job: Thing, input: string) {
  const names = new Set([...objectWords(job.the), ...objectWords(job.after)]);
  return (
    words(input).some((w) => names.has(w)) ||
    /\b(?:it|the (?:goods|package|item|target|cargo|merchandise|thing)|what (?:you|they) (?:asked for|wanted))\b/i.test(
      input,
    )
  );
}

const noun = (s: string) =>
  words(s)
    .join(" ")
    .replace(/^(?:a|an|the|this|that) /, "");

/** A pronoun counts in direct object position. "I sell my rifle to pay for it"
 * has the right verb and the word "it", but the rifle is what is for sale. */
function cargoObject(job: Thing, text: string) {
  const object = noun(text);
  if (!object) return false;
  if (
    [
      "it",
      "goods",
      "package",
      "item",
      "target",
      "cargo",
      "merchandise",
      "thing",
      "what you asked for",
      "what they wanted",
    ].includes(object)
  )
    return true;
  return [job.the, job.after, job.target].some(
    (name) => name && (noun(name) === object || words(name).at(-1) === object),
  );
}

function recipient(job: Thing, text: string) {
  const id = noun(text);
  return [
    "fixer",
    "broker",
    "my fixer",
    "my broker",
    "him",
    "her",
    "them",
    "you",
    noun(job.broker),
    ...words(job.broker),
  ].includes(id);
}

// Short loans and demonstrations can share every noun and verb with
// permanent handoffs. They must never choose an ending.
const temporary =
  /\b(?:temporarily|a (?:minute|second|moment)|for (?:now|safekeeping|inspection|a while)|as (?:a loan|collateral|security)|to (?:hold|carry|check|inspect|see|look at|keep safe)|just (?:holding|showing)|(?:take|get|want|ask for) (?:it|them) back)\b/i;

export function transfersCargo(
  job: Thing,
  action: "handed_over" | "sold" | "gone" | "taken",
  input: string,
) {
  const s = decisionWords(input);
  if (
    !s ||
    unrelatedObject(s) ||
    temporary.test(s) ||
    /\b(?:think about|discuss|selling price)\b/i.test(s)
  )
    return false;
  if (action === "handed_over" && /^here you go[.!]*$/i.test(s)) return true;
  const verb = {
    sold: "sell|fence",
    taken:
      "pick up|lift|swipe|take|grab|snatch|pocket|pull|walk out with|carry|steal|collect|retrieve|get|secure|pack|bag|slip|tuck|remove|free|put|pick",
    gone: "destroy|ditch|dump|trash|smash|wreck|burn|break|throw away|throw|shred|toss|crush|give away|give|return",
    handed_over: "hand over|hand|deliver|pass|give|slide|drop off|leave|turn in|turn",
  }[action];
  const command = s.match(
    new RegExp(
      String.raw`(?:^|[,.!]\s*|\b(?:i(?:'ll| will)?|we(?:'ll| will)?|then|and)\s+)(${verb})\s+(.+)`,
      "iu",
    ),
  );
  if (!command) return false;
  const move = command[1]!.toLowerCase();
  const rest = command[2]!.trim();
  const object = rest.split(
    /(?:[,.!]| (?:over|off|up|down|away|back|to|for|on|by|with|through|at|across|into|in|out|from|and|loose|free|so|now)\b)/i,
  )[0]!;
  const to = rest.match(/\b(?:to|with) (.+?)(?=[.,!]| (?:for|and|now)\b|$)/i)?.[1];
  if (action === "handed_over") {
    if (to && !recipient(job, to)) return false;
    if (cargoObject(job, object)) return true;
    // "I hand Dana Li the case" names the recipient before the item.
    const parts = object.split(" ");
    return (
      !to &&
      parts.some(
        (_, i) =>
          i > 0 &&
          recipient(job, parts.slice(0, i).join(" ")) &&
          cargoObject(job, parts.slice(i).join(" ")),
      )
    );
  }
  if (!cargoObject(job, object)) return false;
  // A sale represents a different buyer. Naming the broker here is
  // ambiguous, even if a model tags the scene as a sale.
  if (action === "sold" && to && recipient(job, to) && !/^(?:him|her|them|you)$/i.test(to))
    return false;
  if (action === "gone") {
    if (move === "throw" || move === "toss")
      return /\b(?:away|into the (?:sea|water|trash|river|bay|fire))\b/i.test(rest);
    if (move === "give" || move === "return")
      return !!to && !recipient(job, to) && /\b(?:away|back|owner)\b/i.test(rest);
    if (move === "break") return !/\b(?:open|free|loose)\b/i.test(rest);
  }
  if (action === "taken") {
    if (move === "pick") return /\bup\b/i.test(rest);
    if (["slip", "put", "tuck"].includes(move))
      return /\b(?:in|into|under|inside) (?:my |the )?(?:bag|pack|pocket|coat|jacket|backpack|car)\b/i.test(
        rest,
      );
  }
  return true;
}

/** When the story could end in more than one way, a vague "go ahead"
 * never chooses a person or an outcome for the player. */
export function choosesEnding(
  input: string,
  what: string,
  names: string[],
  who?: string,
  available: readonly { what: string }[] = [],
) {
  // A complete printed choice can itself include "say", "never" or
  // "instead". A competing ending with a shared noun can't claim it.
  const command = instruction(input);
  if (command && !command.includes("?")) {
    if (command === instruction(what)) return true;
    if (available.some((s) => command === instruction(s.what))) return false;
  }
  // Interpret the command, not a dependent clause ("I tell her that she
  // isn't alone"). Nicknames in the middle of a person's name aren't speech.
  const said = plain(input).replace(/(\p{L}) ["“](\p{L}+)["”] (?=\p{L})/gu, "$1 $2 ");
  if (
    temporary.test(said) ||
    /[?]|\b(?:if|or|unless|maybe|instead of|might|I (?:never|won't|don't|do not|wouldn't))\b/i.test(
      said,
    )
  )
    return false;
  const s =
    decisionWords(said) ||
    // Keep the whole first statement when a second, dependent clause
    // contains a negative. The first one's subject still has to match.
    decisionWords(said.split(/, (?:and|but) /i)[0]!) ||
    decisionWords(said.split(/(?:, (?:and|but) |\bthat\b| so as | without )/i)[0]!);
  if (
    !s ||
    /\b(?:I ask about|I want to know|I look at|I examine|I check|I watch|tell me|price)\b/i.test(s)
  )
    return false;
  const text = new Set(words(s));
  const mentioned = names.filter((n) => objectWords(n).some((w) => text.has(w)));
  if (
    who &&
    mentioned.length &&
    !mentioned.includes(who) &&
    !mentioned.some((n) => objectWords(n).some((w) => words(what).includes(w)))
  )
    return false;
  const action = words(what)[0];
  const subject = objectWords(what).filter((w) => w !== action);
  const matches = subject.filter((w) => text.has(w)).length;
  // Knowing whom the player spoke to is not enough to hand them an
  // object. "Give Ali a call" must not commit "give Ali the tapes".
  if (action && /^(?:give|hand|sell|destroy|send|tell|ask)$/.test(action)) {
    // If several people are named, the person in the other clause
    // can't be treated as the recipient of this handoff.
    if (who && /^(?:give|hand|sell|send)$/.test(action) && mentioned.some((n) => n !== who)) {
      const clause = s
        .split(/(?:[,.!]| and )/i)
        .find((c) => /\b(?:give|hand|pass|send|deliver|sell|turn|bring|take|leave)\b/i.test(c));
      const line = words(clause ?? "");
      if (!objectWords(who).some((w) => line.includes(w))) return false;
      const others = mentioned.filter((n) => n !== who).flatMap(objectWords);
      if (line.some((w) => others.includes(w) && !words(what).includes(w))) return false;
      if (!subject.some((w) => !words(who).includes(w) && line.includes(w))) return false;
    }
    const people = new Set(names.flatMap(words));
    const subjectWords = subject.filter((w) => !people.has(w));
    if (
      subjectWords.length &&
      !subjectWords.some((w) => text.has(w)) &&
      !/\b(?:pay me|go live|broadcast|publish)\b/i.test(s) &&
      !(/\b(?:give|hand|send|sell) (?:it|them)\b/i.test(s) && !!who && mentioned.includes(who))
    )
      return false;
  }
  const sameAction = !!action && text.has(action);
  if (
    sameAction &&
    (matches > 0 ||
      !subject.length ||
      (words(s).length >= 4 &&
        words(what)
          .slice(0, 3)
          .every((w) => text.has(w))))
  )
    return true;
  if (
    matches > 0 &&
    /\b(?:hand|pass|give|return|bring|walk|deliver|take|put|send|turn|drop|drive|leave)\b/i.test(
      s,
    ) &&
    /\b(?:bring|hand|give|let|take|get|put|send|leave|drop)\b/i.test(what)
  )
    return true;
  if (
    matches > 0 &&
    /\b(?:tell|call|say|ask|order|convince|inform|talk)\b/i.test(s) &&
    /\b(?:tell|call|say|ask|talk|convince|inform)\b/i.test(what)
  )
    return true;
  // A direction can be plain without repeating a name from the last line.
  return (
    (/\bpay me\b/i.test(s) && /\b(?:money|pay|sell)\b/i.test(what)) ||
    (/\b(?:smash|burn|wreck|shred)\b/i.test(s) && /\bdestroy\b/i.test(what)) ||
    (/\b(?:broadcast|publish|go live)\b/i.test(s) && /\b(?:air|names|camera)\b/i.test(what))
  );
}

/** Only an entire unambiguous reply gets the same treatment as tapping
 * Accept. Named stops, other errands and questions belong to the narrator. */
export function simpleAgreement(input: string): "stay" | "go" | undefined {
  const s = plain(input);
  if (!decisionWords(s)) return;
  const rest = s.replace(
    /^(?:(?:yes|yeah|yep|sure|ok(?:ay)?|fine|all ?right)[,.! ]+)?(?:i'?m in|count me in|take the job|i(?:'ll| will)? (?:take|accept) (?:it|(?:the|this) (?:offer|job|gig|contract))|i accept|yes|yeah|yep|deal)\b[.,! ]*/i,
    "",
  );
  if (!rest) return "stay";
  if (
    rest !== s &&
    /^(?:and |then )?(?:(?:i(?:'ll|'m| will)? )?(?:(?:go|head(?:ing)?|get) (?:there|over|over there)|on my way)|let's (?:go|head (?:there|over))|take me there)(?: now| right away)?[!. ]*$/i.test(
      rest,
    )
  )
    return "go";
  return undefined;
}

/** A proposed trip is usually enough. Veto a refusal, a hypothetical or
 * looking up the way. Preserve actual instructions, including to a driver. */
export function holdingOffOnTravel(input: string): "route" | "stay" | undefined {
  const s = plain(input);
  if (!s) return;
  if (
    /\b(?:stay(?:ing)? (?:right )?(?:here|put)|not (?:going|leaving|heading)|(?:don't|do not|won't|never|refuse to) (?:go|head|walk|leave|take|drive|get|travel)|not yet|cancel (?:the )?(?:trip|ride|cab))\b/i.test(
      s,
    )
  )
    return "stay";
  if (
    /^(?:(?:can|could|will|would) you )?(?:please )?(?:take|drive|bring|get) (?:me|us) (?:to|there|home)\b/i.test(
      s,
    )
  )
    return;
  // A question after a clear direction doesn't take it back.
  const first = s.split(/[.!] /)[0]!;
  if (
    !first.includes("?") &&
    !quoted.test(first) &&
    /(?:^|\bthen |\band |, )(?:(?:i|we)(?:'ll|'m|'re| will| am| are)? )?(?:(?:head(?:ing)?|go(?:ing)?|drive|ride|walk|run|travel|return) (?:back |over )?(?:to|there|home|for|out|over)|take (?:a|the) (?:cab|taxi)(?=[,.!]|$| (?:to|there|home|back|over|and|then)))\b/i.test(
      first,
    ) &&
    !/\b(?:if|unless|maybe|whether|or|instead of)\b/i.test(first)
  )
    return;
  if (
    /\b(?:directions|travel time|how (?:long|far)|how (?:(?:do|would|can) (?:i|we)|(?:i|we)(?: can)?|to) get|(?:check|compare|look up|map|plan|plot|pull up|show|see|ask about)\b[^.!?]{0,45}\b(?:routes?|ways?|distance|ride|drive|journey|trip|map|fare|eta))\b/i.test(
      s,
    )
  )
    return "route";
  if (
    reported.test(s) ||
    indirectQuestion.test(s) ||
    s.includes("?") ||
    /\b(?:wait here|stay where|without (?:going|leaving))\b/i.test(s) ||
    /^(?:what|when|where|why|who|how|tell me|if|should|could|would|can i|can we|i wonder)\b/i.test(
      s,
    ) ||
    /\b(?:if|whether|unless|maybe|might|perhaps|consider(?:ing)?|thinking (?:of|about)|before (?:i|we) (?:leave|go|head))\b/i.test(
      s,
    )
  )
    return "stay";
  return undefined;
}

/** A bad negotiation tag must not turn shopping, a bill or a greeting into
 * a costly push. Requests for the quoted price are ordinary questions. */
export function pushesTerms(input: string, ask: "risk" | "pay" | "patron") {
  const s = plain(input);
  if (
    quoted.test(s) ||
    reported.test(s) ||
    negative.test(s) ||
    /\b(?:if|maybe|whether|rather than|instead|thinking about)\b/i.test(s)
  )
    return false;
  if (ask === "pay")
    return /\b(?:double|triple) (?:that|it|the (?:money|pay|rate|fee))\b|\b(?:more|raise|higher|better|increase|bump|up) (?:the )?(?:money|eddies|eb|fee|price|pay(?:ment)?|offer|cut|cash|rate)\b|\b(?:pay me|(?:can|could|will|would) you pay(?: me)?|offer me|give me|make it|need|want|do it for) (?:more|[€$]?[\d,]+(?:eb|k)?)\b|\b(?:that's|is|too) (?:too )?(?:low|cheap|little)\b|\b(?:haggle|negotiate|counteroffer|push (?:back )?on (?:the )?(?:money|fee|pay))\b/i.test(
      s,
    );
  if (ask === "patron")
    return /\b(?:who (?:is|pays|picks up|put|sent|hired)|who's (?:behind|paying|hiring)|employer|client|patron|paying for this|behind the (?:money|offer))\b/i.test(
      s,
    );
  return /\b(?:ask around|work (?:my|the) contacts|check (?:in )?with|call (?:my|a) (?:contact|friend|source)|put out feelers|dig (?:into|up)|word on the street|opposition|what'?s waiting|scout|ask (?:my |the )?(?:contacts|street))\b/i.test(
    s,
  );
}

/** Asking about an entrance, the people watching it and the contents are
 * different requests. A broad survey can reveal a sight line. It never
 * authorizes a transfer, or a free pass through the door. */
export function retrievalQuestion(
  input: string,
  job: Thing & { guards?: { id: string; name: string }[] | undefined; from?: string },
  against?: string,
): JobPart | "site" | null {
  const s = plain(input);
  if (
    !s ||
    unrelatedObject(s) ||
    /\b(?:don't|not|ignore|instead of|never|isn't|without)\s+(?:ask|watch|look|stud|inspect|search|check|scout|cas)/i.test(
      s,
    )
  )
    return null;
  const watching =
    /\b(?:guards?|patrols?|sentries|lookouts?|watchers?|shifts?|who(?:'s| is) (?:watching|on duty)|where (?:they|he|she) (?:look|go)|their (?:timing|schedule|routine|blind spots?))\b/i.test(
      s,
    );
  const entrance =
    /\b(?:entrances?|exits?|[a-z]*door[s]?|keypads?|gates?|badges?|card reader|staff cards?|route in|way (?:inside|in)|front desk|windows?|cameras?|the back|entry|access|perimeter|locks?)\b/i.test(
      s,
    );
  const secured =
    /\b(?:container|bolts?|crat[e]s?|safes?|brackets?|restraints?|latch|seals?|what holds|how (?:it's|it is) (?:kept|secured)|tethers?|tilt alarm)\b/i.test(
      s,
    );
  const curious =
    /\b(?:case|casing|look|ask|watch|tail|find|follow|study|inspect|listen|scout|check|size up|lookout|research|examine|what|who|when|which|how|test|observe|scan|read|learn|investigate|search|anybody|anyone|tell me|check out|stake out|know|spot|pay attention|follow up|walk (?:around|round))\b/i.test(
      s,
    );
  if (!curious) return null;
  if (watching && !/\b(?:ask|question|press)\b.*\b(?:about|how|where|for)\b/i.test(s))
    return "eyes";
  if (secured) return "hold";
  if (entrance) return "way";
  if (
    watching ||
    job.guards?.some((g) => g.id === against || words(s).includes(words(g.name)[0] ?? ""))
  )
    return "eyes";
  if (aboutCargo(job, s) && !/\bit\b/i.test(s)) return "hold";
  if (
    /\b(?:look (?:around|round|about)|take (?:a )?look|survey|scan (?:the )?(?:place|room|surroundings)|work the room|case (?:it|the|this|that)|scout (?:it|out|the|this)|what (?:can |do )?i (?:see|notice)|what stands out|watch (?:them|the place)|check (?:it|this) out|ask around|(?:that|this|the) (?:place|site|job|building|setup|office|warehouse))\b/i.test(
      s,
    ) ||
    (job.from && s.toLowerCase().includes(job.from.split(",")[0]!.toLowerCase()))
  )
    return "site";
  return null;
}

/** Resolve an explicit topic only against this scene's possible requests.
 * Common verbs and a shared surname can't pick a clue. A focused but
 * unrecognised search stays a Life check at the proposed difficulty. */
export function storyInquiry(
  input: string,
  rolls: readonly { id: string; what: string; final?: boolean | undefined }[],
) {
  const neutral = new Set(
    "find look check see search read where here watch spot when how could heard know any out work did been some does around which off went down study examine room behind other really try into".split(
      " ",
    ),
  );
  const topics = new Set(objectWords(input).filter((w) => !neutral.has(w)));
  const named = rolls.filter((r) => !r.final && objectWords(r.what).some((w) => topics.has(w)));
  if (named.length === 1) return named[0]!.id;
  if (
    /\b(?:find|locate|track down|look(?:ing)? for|search(?:ing)? (?:\w+ ){0,3}for|check for|trace)\s+\w+/i.test(
      input,
    ) &&
    !/\b(?:find out|job|case|evidence|clues?|leads?|information|anything|signs?)\b/i.test(input)
  )
    return null;
  return "any";
}

/** A model proposing "fixed" is only credible when the player actually
 * addresses the complication. Going home or phoning a friend keeps it live. */
export function facesProblem(input: string, kind?: string) {
  if (
    kind === "buyer" &&
    /^(?:no (?:deal|thanks|sale|dice|way)|(?:I )?(?:refuse|decline|reject) (?:it|(?:the |your |that )?(?:buyer['’]s )?(?:offer|deal|bid)))[.!]?$/i.test(
      plain(input),
    )
  )
    return true;
  const s = decisionWords(input);
  if (!s || unrelatedObject(s)) return false;
  if (kind === "tag")
    return (
      /\b(?:disable|scramb\w*|jam|block|remove|cut|kill|crush|smash|strip|pry|spoof|rip|pull|ditch|shield|fry|destroy|shut|deactivat\w*)\b/i.test(
        s,
      ) && /\b(?:tag|bug|transmitter|signal|track\w*|beacon|tracer|chip|gps)\b/i.test(s)
    );
  if (kind === "buyer")
    return /\b(?:refuse|decline|turn (?:\w+ )?down|reject|no deal|no thanks|no sale|no dice|no way|keep your money|tell .{1,30} no|send .{1,30} away)\b/i.test(
      s,
    );
  if (kind === "owner")
    return /\b(?:comfort|reassure|pay|convince|help|persuade|send|threaten|lose|promise|cover|protect)\b/i.test(
      s,
    );
  return /\b(?:expose|report|confront|reveal|warn|tell|publish|broadcast|alert|cover up|erase|wipe|hide)\b/i.test(
    s,
  );
}
