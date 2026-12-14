// Free text is evidence for a preview, never authority to execute. Both
// planners read the same constraints before considering a method. A receiver
// ("into my bag") is different from the person doing the passing.
export function readCreativePlan(input: string) {
  const text = input.toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ").trim();
  const file = /\b(document|original|file|papers?|evidence|envelope|order|folder|paperwork)\b/.test(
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
  const reverse = file && delivery && recipient && covert;
  const communication =
    /\b(agent|phone|call|phonecall|radio|headset|hotline|earpiece|live stream|livestream|witness statement|on the line|on speaker|calling|calling in|comms)\b/.test(
      text,
    );
  const staged =
    (communication || /\b(imaginary|nonexistent|fake) (?:dispatcher|dispatch)\b/.test(text)) &&
    /\b(pretend(?:ing)?|mim(?:e|ing)|mimic|feign|make (?:it|them) (?:look|think|sound|believe)|fake|act out|imaginary|nonexistent|non-existent|bluff|staged?|simulate|act (?:as if|like)|one.sided|play act|as though|faking|phony|bogus)\b/.test(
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
  const denial =
    /\b(don't|dont|do not|never|won't|cancel|can't|cannot|not|instead of|except|without (?:calling|using|giving|telling|alerting|asking))\b/.test(
      text,
    );
  const condition = /\b(unless|maybe|if|or)\b/.test(text.replace(/\bas if\b/g, ""));
  const multiple =
    /\b(and then|(?:then|and|while|before|after) (?:i |also )?(?:shove|grab|shoot|move|run|give|take|hand|pass|steal|open|close|roll|send|attack|leave|flee|snatch|page|escape))\b/.test(
      text,
    );
  const audience = [
    ...new Set(Array.from(text.matchAll(/\b(?:guard|ganger)\s*(\d+)\b/g), (m) => "Ganger " + m[1])),
  ];
  const group =
    /\b(both|everyone|everybody|all guards|all three|guards|crowd|two guys|pair of)\b/.test(text);
  const delegated =
    /\b(?:tell|ask|have|order|get|make|signal) (?:the )?(?:[\p{L}\d'-]+ ){1,2}(?:to )?(?:distract|stop|draw|challenge|occupy|protect|shield|delay|stall|pretend|fake|call|perform|stage|act)\b/u.test(
      text,
    );
  return {
    text,
    file,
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
