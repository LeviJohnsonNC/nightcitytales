// A mention isn't necessarily a listener. Keep the full sentence for review
// and for finding a beneficiary, even when an aside isn't an instruction.
function socialRoles(text: string, witness: string) {
  const excluded: string[] = [];
  // Only consume a contrast between objects of attention or blame. "Don't
  // blame her", "not now" and "instead of calling" still veto the action.
  const positive = text.replace(
    /\b(me|myself|(?:guard|ganger)\s*\d+)\s*,?\s+(?:not|instead of|rather than)\s+(her|him|them|(?:the )?(?:clerk|dispatcher|courier)|(?:guard|ganger)\s*\d+|[\p{L}'-]+)(?=[.!?,]|$|\s+(?:so|while|because)\b)/gu,
    (phrase, focus: string, other: string, offset: number) => {
      const prefix = text.slice(0, offset);
      if (
        focus === other ||
        !/\b(?:watch\w*|focus\w*|eyes|listen\w*|look\w*|blam\w+|suspect\w*|attention|follow\w*|accus\w+|tell|ask|address|distract|convince|for|at|to|on|hear\w*)\b[^.!?]{0,42}$/.test(
          prefix,
        )
      )
        return phrase;
      if (/^(?:guard|ganger)/.test(focus) !== /^(?:guard|ganger)/.test(other)) return phrase;
      if (
        !/^(?:her|him|them|(?:the )?(?:clerk|courier|dispatcher)|(?:guard|ganger)\s*\d+)$/.test(
          other,
        ) &&
        other !== witness.toLowerCase().split(" ")[0]
      )
        return phrase;
      excluded.push(other);
      return focus;
    },
  );
  const names = (s: string) => [
    ...new Set(Array.from(s.matchAll(/\b(?:guard|ganger)\s*(\d+)\b/g), (m) => "Ganger " + m[1])),
  ];
  const mentioned = names(positive);
  // Resolve a background observer or the subject of a story only when
  // there's positive evidence for a single, separately addressed listener.
  const addresses =
    /\b(?:tell|convince|ask|inform|distract|occupy|persuade|warn|address|whisper to|call out to|shout (?:at|to)|say to|yell (?:at|to)|speak to|talk to|keep|want|get|make|have|give|for|so) (?:only |just )?(?:guard|ganger)\s*\d+\b/g;
  const directed = names((positive.match(addresses) ?? []).join(" "));
  const context = names(
    (
      positive.match(
        /\b(?:guard|ganger)\s*\d+ (?:had |already |just )?(?:saw|caught|noticed|witnessed|knows|is|was|has|kept|took|stole|pocketed|skimmed|betrayed|sold|didn't|doesn't)\b/g,
      ) ?? []
    ).join(" "),
  );
  const joint =
    /\b(?:and|or|both|plus|also|then|except) (?:the )?(?:guard|ganger)\s*\d+|(?:guard|ganger)\s*\d+\s*,\s*(?:guard|ganger)\s*\d+/.test(
      positive,
    );
  const audience =
    directed.length === 1 &&
    !joint &&
    mentioned.every((name) => directed.includes(name) || context.includes(name))
      ? directed
      : mentioned;
  return { positive, audience, mentioned, excluded };
}

// Free text is evidence for a preview, never authority to execute. Both
// planners read the same constraints before considering a method. A receiver
// ("into my bag") is different from the person doing the passing.
export function readCreativePlan(input: string, witness = "") {
  const text = input.toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ").trim();
  const file =
    /\b(document|original|file|sheets?|papers?|evidence|envelope|order|folder|paperwork)\b/.test(
      text,
    );
  const delivery =
    /\b(feed|pass|give|slide|hand|send|slip|drop|sneak|tuck|push|palm|transfer|put|take|receive|get|hide|carry|stuff|plant|leave)\b/.test(
      text,
    );
  const recipient =
    /\b((?:to|for) me|me the|me (?:a|that)|my (?:open |waiting |coat |inside |jacket )?(bag|pocket|satchel|case|briefcase|sleeve|backpack|hands?|pack|jacket|coat)|i (?:discreetly |quietly |secretly )?(?:take|receive|carry) (?:it|the))\b/.test(
      text,
    );
  const covert =
    /\b(quietly|covertly|discreetly|secretly|palm|sneak|slip|unseen|unnoticed|under(?:neath)? (?:the )?(?:desk|counter|table)|without (?:looking|being|anyone)|sleight of hand|surreptitiously|subtly|on the sly|hide|hidden|my (?:open )?(?:bag|pocket))\b/.test(
      text,
    );
  // The direction of an exchange survives even when the player has
  // described a cover story rather than named the exact hiding place.
  const receive =
    file &&
    /\b(?:(?:pass|give|hand|slide|slip|tuck|push|palm|send|feed|transfer)(?:s|ing)? (?:me\b|[^.!?]{0,46}\bto me\b)|i (?:want to )?(?:receive|collect) (?:it|the)|let me sign for)\b/.test(
      text,
    );
  const disguised =
    /\b(under (?:the )?cover of|in (?:among|between)|hidden (?:in|among)|(?:in|inside|among|between|with) (?:the |a |some )?(?:(?:stack|pile|bundle) of )?(?:other |ordinary |routine |unrelated )?(?:paperwork|forms|sheets|papers)|nobody (?:sees|notices|spots)|out of sight|camouflage|disguise)\b/.test(
      text,
    );
  const reverse = file && ((delivery && recipient && covert) || (receive && (disguised || covert)));
  const communication =
    /\b(agent|phone|call|phonecall|radio|headset|hotline|earpiece|live stream|livestream|witness statement|on the line|on speaker|calling|calling in|comms)\b/.test(
      text,
    );
  const staged =
    (communication || /\b(imaginary|nonexistent|fake) (?:dispatcher|dispatch)\b/.test(text)) &&
    /\b(pretend(?:ing)?|mim(?:e|ing)|mimic|feign|make (?:it|them) (?:look|think|sound|believe)|make (?:my|the) [^.!?]{1,45} (?:sound|look|seem) like|fake|act out|imaginary|nonexistent|non-existent|bluff|staged?|simulate|act (?:as if|like)|one.sided|play act|as though|faking|phony|bogus)\b/.test(
      text,
    ) &&
    !/\b(backup|reinforcements|arriving|intercom|page|loudspeaker|siren|recording|alarm|signal|broadcast|pickup)\b/.test(
      text,
    );
  const warning =
    /\b(door|doorway|threshold|hall|entry|entrance|approach|corridor|pursuit|come through|tripwire)\b/.test(
      text,
    ) &&
    /\b(alert|alarm|hear|chime|rattle|rattles|ring|rings|noisemaker|early warning|warn|scrape|tripwire|know when|notify|squeak|telltale|trip wire)\b/.test(
      text,
    );
  const delay =
    /\b(buy .{0,28}time|delay|occupy|stall|distract|distracted|attention|eyes (?:off|on)|look (?:at|away)|keep .{1,28} busy|buy .{0,22}seconds|keep .{1,30} (?:looking|listening|talking)|focus on me)\b/.test(
      text,
    );
  const { positive, audience, mentioned, excluded } = socialRoles(text, witness);
  const denial =
    /\b(don't|dont|do not|never|won't|cancel|can't|cannot|not|instead of|except|without (?:calling|using|giving|telling|alerting|asking))\b/.test(
      positive,
    );
  const condition = /\b(unless|maybe|if|or)\b/.test(text.replace(/\bas if\b/g, ""));
  const multiple =
    /\b(and then|(?:then|and|while|before|after) (?:i |also )?(?:shove|grab|shoot|move|run|give(?! (?:me|us|them|her|him) (?:room|space)\b)|take|hand|pass|steal|open|close|roll|send|attack|leave|flee|snatch|page|escape))\b/.test(
      text,
    );
  const group =
    /\b(both|everyone|everybody|all guards|all three|guards|crowd|two guys|pair of)\b/.test(text);
  // In "make a live call" the object is the call. In "make her call"
  // there is a different speaker. Keep every real delegation in the
  // sentence even if a performance also mentions making a call.
  const actors = text.replace(/\bmake (?:a|an|the) (?:[\p{L}-]+ )?call\b/gu, "place a call");
  const delegated =
    /\b(?:tell|ask|have|order|get|make|signal) (?:the )?(?:[\p{L}\d'-]+ ){1,2}(?:to )?(?:distract|stop|draw|challenge|occupy|protect|shield|delay|stall|pretend|fake|call|perform|stage|act)\b/u.test(
      actors,
    );
  return {
    text,
    positive,
    excluded,
    mentioned,
    file,
    receive,
    reverse,
    staged,
    warning,
    delay,
    denial,
    condition,
    multiple,
    audience,
    group,
    delegated,
  };
}

export function limitReason(plan: ReturnType<typeof readCreativePlan>) {
  if (plan.denial)
    return "I’ve left that action out. Who should stay clear, and whose attention do you want?";
  if (plan.delegated)
    return "That asks someone else to make the distraction. You can draw attention yourself or make room for them. Which do you want?";
  if (plan.condition && /\b(give myself up|surrender|trade|bargain)\b/.test(plan.text))
    return "There’s no binding deal for safe passage. Keep your freedom and buy someone time, or try to get a guard to stand down?";
  if (plan.condition)
    return "I can’t queue a conditional action. Which part do you want to preview now?";
  if (plan.group || plan.audience.length > 1)
    return "A personal diversion occupies one opponent. Which one is getting there first? Choose who to draw away.";
  return "Which person needs time, and who should you distract? Review one step at a time. No orders will be sent.";
}

// A short correction can change one participant. Require the whole remaining
// phrase to name a unique person in the current scene, never just a mention.
// Callers supply the live cast and their aliases, and own all action legality.
type NamedOption = {
  id: string;
  name: string;
  aliases?: readonly string[];
};
type Participant = NamedOption & { role: "beneficiary" | "listener" };
const normalizeName = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^the /, "")
    .replace(
      /^(first|second) (guard|ganger)$/,
      (_, order, role) => role + (order === "first" ? " 1" : " 2"),
    );
// A command resets the conversation only when addressed to the GM.
// “Ask him to forget” and “forget the secrecy” still describe the proposal.
export function reviewControl(input: string) {
  const text = input
    .trim()
    .toLowerCase()
    .replace(/[.!]+$/, "")
    .replace(/,? please$/, "");
  if (
    /^(?:please )?(?:no|stop|cancel|forget|never ?mind|start over|new plan|change of plan|(?:forget|cancel|drop|scrap) (?:it|that|this|(?:the |my |that |this )?(?:plan|idea|proposal|review)))$/.test(
      text,
    )
  )
    return "cancel";
  if (
    /^(?:new plan|start over|change of plan|forget (?:it|that plan)|cancel that)[.,: —]+/.test(text)
  )
    return "replace";
  return;
}

export function participantReply(
  input: string,
  cast: readonly Participant[],
  current?: { beneficiary?: string | undefined; listener?: string | undefined },
) {
  const phrase = normalizeName(input)
    .replace(/[.!]+$/, "")
    .replace(/,? please$/, "")
    .replace(/^(?:actually,? |no,? )/, "")
    .replace(
      /[.,; —]+(?:keep )?(?:everything else|the rest|all else) (?:stays? |remains? )?(?:the same|unchanged|as is)$/,
      "",
    )
    .replace(/(?: instead| only)$/, "");
  const beneficiary = /^(?:protect|help|buy time for|keep safe) /;
  const listener =
    /^(?:distract|address|aim (?:it|that) at|change (?:the )?(?:listener|target) to) /;
  const role = beneficiary.test(phrase)
    ? "beneficiary"
    : listener.test(phrase)
      ? "listener"
      : undefined;
  const prefix =
    role === "beneficiary"
      ? beneficiary
      : role === "listener"
        ? listener
        : /^(?:make (?:it|that)|change (?:it|that) to|switch to|same (?:story|idea|plan) (?:but )?(?:for|with)|i (?:meant|mean)|for|just|only) /;
  const [name, outgoing, extra] = normalizeName(phrase.replace(prefix, ""))
    .split(/ (?:instead of|rather than) /)
    .map(normalizeName);
  if (extra !== undefined) return;
  if (!name) return;
  const matches = cast.filter(
    (p) =>
      (!role || role === p.role) &&
      [p.name, ...(p.aliases ?? [])].some((alias) => normalizeName(alias) === name),
  );
  if (matches.length !== 1) return;
  const replacement = matches[0]!;
  if (outgoing !== undefined) {
    const old = cast.filter(
      (p) =>
        p.role === replacement.role &&
        [p.name, ...(p.aliases ?? [])].some((alias) => normalizeName(alias) === outgoing),
    );
    if (
      old.length !== 1 ||
      old[0]!.id !== current?.[replacement.role] ||
      old[0]!.id === replacement.id
    )
      return;
  }
  return replacement;
}

// A listener's diversion is different from a route the player wants to take.
// Only recognize a complete instruction with one destination supplied by the
// scene. The caller still checks whether the selected tactic can use it.
export function diversionReply<T extends NamedOption>(
  input: string,
  destinations: readonly T[],
): T | undefined {
  const text = normalizeName(input)
    .replace(/’/g, "'")
    .replace(/[.!]+$/, "")
    .replace(/ instead$/, "")
    .replace(/^(?:actually,? |no,? )/, "")
    .replace(/^(?:i want |i'd like |i mean |let's |i )/, "");
  const matches = destinations.filter((place) =>
    [place.name, ...(place.aliases ?? [])].some((alias) => {
      const suffix = " " + normalizeName(alias);
      if (!text.endsWith(suffix)) return false;
      const stem = text.slice(0, -suffix.length).replace(/ the$/, "");
      return [
        /^(?:them|him|her|the guards) (?:to )?follow(?:ing)? (?:me|that|the|this|my)(?: [\p{L}'-]+){0,3} (?:to|at|towards?|through|by)$/u,
        /^(?:lead|lure|draw|send|direct|divert|steer|bring) (?:him|her|them|the guards) (?:to|towards?|through|by)$/,
        /^(?:tell|let) (?:him|her|them) (?:it's|it is|the [\p{L}'-]+ is|to look) (?:to|towards?|at|by)$/u,
        /^(?:the )?(?:destination|lure|diversion|decoy) (?:is|to|goes to)$/,
        /^change (?:the )?(?:destination|exit) to$/,
      ].some((pattern) => pattern.test(stem));
    }),
  );
  return matches.length === 1 ? matches[0] : undefined;
}
