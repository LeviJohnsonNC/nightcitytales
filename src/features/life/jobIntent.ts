import type { JobPart } from "@/engine/jobMoves";

/** A GM tag can point at a decision. Only the player's own words can make
 * one. These checks intentionally do not choose a route or guess a target. */
const plain = (s: string) => s.replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
const uncertain =
  /\b(?:if|unless|maybe|whether|perhaps|might|could|would|should|suppose|possibly|consider(?:ing)?|think(?:ing)? about|pretend|almost|instead of|not yet|what about|how much|what happens|wonder|debate|price check|how about|before I|about to|plan to|try to decide)\b/i;
const negative =
  /\b(?:no|not|never|without|refuse|refusing|decline|declining|rather than|avoid|stop|instead|(?:don|didn|won|wouldn|shouldn|can|isn|aren|doesn)'?t|cannot)\b/i;
const reported =
  /\b(?:ask(?:s|ed)? (?:me |them |him |her )?(?:if|whether)|says?|said|heard|suggests?|told me|wants? me to|you should|quote|quotes|text reads)\b/i;
const quoted = /["“”]|(?:^|\s)'[^']+'(?:[.,!\s]|$)/;

/** Don't take a proposed option, somebody else's words or a question for
 * permission. An explicit answer followed by a separate question still counts. */
export function decisionWords(input: string): string {
  const text = plain(input);
  if (quoted.test(text) || /\b(?:or|but|unless|if|on condition)\b/i.test(text)) return "";
  const first = text.split(
    /(?<=[.!])\s+(?=(?:who|what|when|where|how|why|do|can|could|will|is|are)\b)/i,
  )[0]!;
  if (!first || first.includes("?") || uncertain.test(first) || negative.test(first)) return "";
  if (
    /^(?:who|what|where|when|why|how|can|does|do I|will|is|are|has|was|tell me|explain)\b/i.test(
      first,
    )
  )
    return "";
  if (
    reported.test(first) &&
    !/the way (?:she|he|they) said/i.test(first) &&
    !/\bI (?:tell|say|text|call|write|send)\b/i.test(first)
  )
    return "";
  return first;
}

export function acceptsWork(input: string) {
  const s = decisionWords(input);
  if (
    !s ||
    /\b(?:I'?m|we'?re) in (?:the|a|an|my|our|your|their|his|her|some)\b/i.test(s) ||
    /\b(?:too low|walk away|back out|pass on|more money|double it|not enough)\b/i.test(s)
  )
    return false;
  return (
    /(?:^|[.!,:]\s*)(?:(?:yes|yeah|yep|yup|sure|ok(?:ay)?|fine|all ?right|deal|done|works for me|agreed|on board|i accept)\s*(?:[.!,-]|$|and\b)|(?:count (?:me|us) in|sign me up|let'?s (?:do it|go)|shake on it|take the (?:job|work|gig|contract))\b)/i.test(
      s,
    ) ||
    /\b(?:i'?m (?:in(?! (?:the|a|an|my|your|their|his|her|some)\b)|on it|your (?:guy|man|girl|woman|runner))|we'?re in\b|tell (?:them|her|him) yes|got (?:a deal|yourself a (?:deal|runner))|i(?:'ll)? (?:take|do|accept) (?:it|this(?: one)?|the (?:job|work|gig|contract|offer|case))|i agree to (?:it|the (?:terms|job|deal)))\b/i.test(
      s,
    )
  );
}

export function declinesWork(input: string) {
  const s = plain(input);
  if (
    quoted.test(s) ||
    s.includes("?") ||
    uncertain.test(s) ||
    /\b(?:don't|do not|won't|never) (?:say no|decline|refuse|pass|turn down|find|hire|ask|count)\b/i.test(
      s,
    )
  )
    return false;
  return (
    /^(?:no(?:[ ,]+(?:thanks|thank you))?|nah|pass|not (?:tonight|this time|for me))\s*[.,!]*$/i.test(
      s,
    ) ||
    /\b(?:find|ask|hire|get) (?:somebody|someone) else\b|\b(?:I(?:'ll)? (?:decline|pass|refuse (?:it|the job))|turn down (?:the (?:offer|job)|this job)|count me out|I'?m out|I (?:won't|will not|can't|cannot) take (?:it|the job))\b/i.test(
      s,
    )
  );
}

export function leavesWork(input: string) {
  const s = decisionWords(input);
  if (
    !s ||
    /\b(?:drop (?:the )?(?:gun|weapon|item|package|bag)|quit (?:smoking|drinking)|walk away from (?:her|him|them|the (?:door|guard)))\b/i.test(
      s,
    )
  )
    return false;
  return /(?:^|\bI(?:'m|'ll)?\s+|\bwe(?:'re)?\s+)(?:quit(?:ting)?|drop(?:ping)? (?:this|the (?:job|gig|case|contract))|walk(?:ing)? away|give up|giving up|back(?:ing)? out|call(?:ing)? (?:it|the job) off|out|done with (?:the job|this)|bail(?:ing)?|abandon(?:ing)?|cancel (?:the job|it)|wash my hands|keep(?:ing)? it)\b/i.test(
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

/** A different object stays an ordinary interaction even at the exact address. */
export function unrelatedObject(s: string) {
  return /\b(?:borrow|lend|rent|order (?:a|some|another)|buy (?:a|some|another)|trade|pick up my|find my|lost my|where(?:'s| is) my|look(?:ing)? for my|search(?:ing)? (?:\w+ ){0,3}for my|check my (?:phone|agent)|bathroom|restroom)\b/i.test(
    s,
  );
}

type Thing = { after: string; the: string; broker: string; worth?: number | undefined };
export function aboutCargo(job: Thing, input: string) {
  const names = new Set([...objectWords(job.the), ...objectWords(job.after)]);
  return (
    words(input).some((w) => names.has(w)) ||
    /\b(?:it|the (?:goods|package|item|target|cargo|merchandise|thing)|what (?:you|they) (?:asked for|wanted))\b/i.test(
      input,
    )
  );
}

export function transfersCargo(
  job: Thing,
  action: "handed_over" | "sold" | "gone" | "taken",
  input: string,
) {
  const s = decisionWords(input);
  if (
    !s ||
    /\b(?:he|she|they|you|someone|somebody|buyer|broker) (?:will |can |to )?(?:sell|buys?|takes?|give|hand|destroy)\b/i.test(
      s,
    )
  )
    return false;
  if (!aboutCargo(job, s) && !(action === "handed_over" && /^here you go[.!]*$/i.test(s)))
    return false;
  if (action === "sold" && /\b(?:selling price|talk|discuss|price|ask|about)\b/i.test(s))
    return false;
  if (action === "sold")
    return /\b(?:sell(?:ing)?|fence|fencing|take (?:their|the buyer's) (?:offer|money))\b/i.test(s);
  if (action === "taken")
    return /\b(?:pick|lift|swipe|take|grab|snatch|pocket|pull|walk out with|carry|steal|collect|retrieve|get|secure|pack|bag|slip|tuck|remove|free|put)\b/i.test(
      s,
    );
  if (action === "gone")
    return /\b(?:destroy|ditch|dump|trash|smash|wreck|burn|break|throw|shred|toss|crush|give away|give it to|give it back|return it to)\b/i.test(
      s,
    );
  if (
    !/\b(?:hand|deliver|pass|give|slide|drop off|leave|turn in|turn it in|here you go)\b/i.test(s)
  )
    return false;
  const target =
    s.match(/\b(?:to|with)\s+(.+)$/i)?.[1] ??
    s.match(/\b(?:give|hand|pass)\s+([\p{L}]+)\s+it\b/iu)?.[1];
  return (
    !target ||
    /^(?:(?:the |my )?(?:fixer|broker)|him|her|them|you)\b/i.test(target) ||
    objectWords(job.broker).some((w) => words(target).includes(w))
  );
}

/** When the story could end in more than one way, a vague "go ahead"
 * never chooses a person or an outcome for the player. */
export function choosesEnding(input: string, what: string, names: string[], who?: string) {
  // Interpret the command, not a dependent clause ("I tell her that she
  // isn't alone"). Nicknames in the middle of a person's name aren't speech.
  const said = plain(input).replace(/(\p{L}) ["“](\p{L}+)["”] (?=\p{L})/gu, "$1 $2 ");
  if (
    /[?]|\b(?:if|or|unless|maybe|instead of|might|I (?:never|won't|don't|do not|wouldn't))\b/i.test(
      said,
    )
  )
    return false;
  const s =
    decisionWords(said) ||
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
  if (!acceptsWork(s)) return;
  const rest = s.replace(
    /^(?:(?:yes|yeah|yep|sure|ok(?:ay)?|fine|all ?right)[,.! ]+)?(?:i'?m in|count me in|take the job|i(?:'ll)? (?:take|accept) (?:it|the (?:offer|job))|i accept|yes|yeah|yep|deal)\b[.,! ]*/i,
    "",
  );
  if (!rest) return "stay";
  if (
    rest !== s &&
    /^(?:and |then )?(?:i(?:'ll|'m)? )?(?:(?:go|head(?:ing)?|get) (?:there|over|over there)|on my way)(?: now| right away)?[!. ]*$/i.test(
      rest,
    )
  )
    return "go";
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
