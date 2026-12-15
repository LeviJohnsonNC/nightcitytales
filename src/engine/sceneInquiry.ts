// Questions are classified by what an answer would establish. A hypothetical
// transfer is often the subject of a question, never permission to carry it.
export const inquiries = [
  "leadership",
  "witnesses",
  "routine",
  "access",
  "welfare",
  "compare",
  "records",
  "terms",
  "stall",
] as const;
export type Inquiry = (typeof inquiries)[number];

export function inquiryAim(s: string): Inquiry | undefined {
  const investigate =
    /\b(who|which|whose|what|whether|where|anyone|how|ask|hear from|check|read|figure out|find out|learn|study|observe|notice|spot|determine|tell me|gauge|size up|work out|show me|look for|compare|see if|test|suspect|watch|talk me through|question)\b/.test(
      s,
    );
  if (
    investigate &&
    /\b(in charge|leads? (the|this|their|these)|leading|leader|boss here|calling the shots|calls the shots|takes? orders|giving orders|chain of command|resolve|morale|nerve|(?:likely|ready|first|about) to (?:bolt|run|fold|break|leave|cave|crack|give up|quit|call it quits|stand down|withdraw|back down)|(?:closest|close|nearest) to (?:giving up|quitting|breaking|folding|leaving|backing down|withdrawing)|who .{0,18}defers? to|take(?:s)? (?:their |his |her )?cues? from)\b/.test(
      s,
    ) &&
    !/\b(?:convince|pretend|persuade|claim|impersonate|make them believe)\b/.test(s)
  )
    return "leadership";
  if (
    investigate &&
    /\b(?:notice|catch|spot|see|watch|witness|recognize|detect|overlook|observ\w*|watching)\b/.test(
      s,
    ) &&
    /\b(?:hand[ -]?off|transfer|passing|slip\w*|pass(?:es)? (?:me|the|him|her)|exchange|switch|chang\w* hands)\b/.test(
      s,
    ) &&
    /\b(?:who|which|whether|could|would|can .+ (?:see|notice)|if anyone)\b/.test(s) &&
    !/\b(?:keep|make|convince|persuade|distract|ensure|stop|so nobody|without|pretend|deny|never happened|didn't|can't|no one|hide|prevent|draw)\b/.test(
      s,
    )
  )
    return "witnesses";
  // "Ask her to send a routine message" requests an action. The
  // adjective alone doesn't make it a question about normal practice.
  if (
    investigate &&
    /\b(?:routine(?=$|[?.!,]| (?:is|was|here|at|for|like|so|when|before|after|on)\b)|normal(?:ly)? (?:happens?|happened|here|at|for)|(?:usual|normal|typical) (?:day|night|practice|schedule|procedure|shift|process)|procedure|protocol|out of place|what.s different|closing time|end of (?:the )?shift|supposed to happen)\b/.test(
      s,
    ) &&
    !/\b(?:pretend|fake|claim|impersonate|bluff|tell them|innocent|convince|vouch)\b/.test(s)
  )
    return "routine";
  if (
    investigate &&
    /\b(?:spare|duplicate|another|only|copy|copies|key(?:s|cards?)?|code|access)\b/.test(s) &&
    /\b(?:key(?:s|cards?)?|passes|access code|badge|only set|spare remote|duplicate remote)\b/.test(
      s,
    ) &&
    !/\b(?:give me|take|steal|hand me|turn over|fake|pretend|confiscate|bait|jingle|rattl\w*|lure|distract|decoy)\b/.test(
      s,
    )
  )
    return "access";
  if (
    investigate &&
    /\b(?:injur\w*|hurt|wounded|limp\w*|bleeding|needs? (?:help|a hand|assistance)|can.t walk|walk (?:alone|unaided)|able to (?:walk|move|run)|can (?:still )?(?:walk|run)|slowest|keep up|on their own)\b/.test(
      s,
    )
  )
    return "welfare";
  if (
    investigate &&
    /\b(?:separately|stories|compare (?:their |the |both )?(?:stories|statements|accounts|answers|notes|versions)|corroborat\w*|contradict\w*|stories match|cross[- ]check|same story|accounts? (?:match|agree)|confirm (?:who|what)|verify who)\b/.test(
      s,
    ) &&
    !/\b(?:convince|distrust|cheating|pretend|make them)\b/.test(s)
  )
    return "compare";
  if (
    investigate &&
    /\b(?:logs?|records|database|paper trail|ledger|entries|archive|roster|destination|supposed to go)\b/.test(
      s,
    ) &&
    !/\b(?:register|sign for|put (?:me|my)|alter|delete|forge|fake|take|convince)\b/.test(s)
  )
    return "records";
  if (
    /\b(?:broker|negotiate|negotiating|collateral|in exchange for|neutral custody|on condition|in return for|paid introduction|better (?:job|employer)|stand in for|offer .{0,40}(?:once|after|until)|nobody gets .{0,40}before)\b/.test(
      s,
    ) &&
    !/\b(?:fee|bribe|pay (?:them|him|her)|eddies|eurobucks)\b/.test(s)
  )
    return "terms";
  if (
    /\b(?:hesitat\w*|keep .{0,30}occupied|buy (?:me |us |some )?time|stall (?:him|her|them|the)|buy (?:me |us )?(?:a|one) (?:moment|round)|for (?:one|a single) round|give (?:me|us) a (?:moment|round)|waste .{1,15} time|humou?r me|delay (?:him|her|the|them)|make a scene|play for time)\b/.test(
      s,
    ) ||
    (/\b(?:impersonate|put on .{1,40} voice|pose as|posing as|pretend (?:i am|i.m)|pass myself off|play the part)\b/.test(
      s,
    ) &&
      /\b(?:ask|question|demand|insist|attention|distract|occupy)\b/.test(s) &&
      !/\b(?:orders|credentials|inspection|inspector|warrant|desk|handoff|intercom)\b/.test(s))
  )
    return "stall";
  return;
}

// A restriction on movement or possession describes what should stay
// true. Its subjects aren't additional listeners. Keep the original words.
const restriction =
  /\b(?:(?:while |and |with )?(?:(?:the |my |their |our )?(?:signed |original )?[\p{L}'-]+ (?:still )?(?:stays?|staying|remains?|remaining) (?:put|right |where |on |at |in |with |here|there)|(?:nobody|no one) (?:takes?|taking|moves?|moving|carries|carrying|touches|touching|leaves|picks up|picking up|is taking)\b))[^.!?,]*/iu;

export function separateRestriction(input: string) {
  const match = input.match(restriction);
  if (!match) return { speech: input };
  const start = match.index!;
  const rest = input.slice(start + match[0].length);
  const next = rest.match(
    /^[.,]\s*(?:nobody|no one) (?:takes?|taking|moves?|moving|carries|carrying|touches|touching|leaves|picks up|picking up)\b[^.!?,]*/i,
  );
  const end = start + match[0].length + (next?.[0].length ?? 0);
  return {
    speech: input.slice(0, start) + " " + input.slice(end),
    restriction: input.slice(start, end).trim().slice(0, 220),
  };
}

// Keep a player's condition verbatim. It constrains the ruling and is never
// parsed as permission to schedule a second action.
export function statedLimit(input: string) {
  return input
    .match(
      /\b(?:only (?:once|if|after|when)|once|until|after|before|without|even if|provided|on condition|as long as|unless|but (?:no|never|don.t))\b[^.!?]{1,193}/i,
    )?.[0]
    ?.trim();
}
