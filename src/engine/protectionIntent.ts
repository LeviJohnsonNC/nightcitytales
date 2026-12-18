import { sceneAim, sceneNames } from "./scenePlan";
import { officePurpose } from "./officePurpose";
import { escapeCorrection, officeReading } from "./officeMeaning";
import { dispatchExitLabel, type DispatchExit } from "./dispatch";
import { participantReply, readCreativePlan, limitReason } from "./creativePlan";
import type { Approach } from "./intervention";

type Person = { id: string; name: string };
export type ProtectionRoster = {
  people: Person[];
  opponents: Person[];
  courier?: string | undefined;
  absent?: Person[];
};
export type ProtectionFocus = {
  personId?: string;
  targetId?: string;
  method?: Approach;
  // Wishes about positioning and escape are context only, never orders.
  positionFirst?: true;
  escape?: DispatchExit;
};
export type ProtectionIdea = ProtectionFocus & {
  text: string;
  via?: "model" | "fallback";
  goal: "position" | "attention" | "options" | "clarify";
  note?: string;
  history?: string[];
};
export type ProtectionSuggestion = {
  method: Approach | "position" | "unknown";
  edit?: "listener" | "beneficiary" | "method" | "detail" | "fresh";
  listener: string | null;
  beneficiary: string | null;
};

function caution(positionFirst?: boolean, escape?: DispatchExit) {
  const note = [
    positionFirst &&
      "Preview a position first. After moving, check the situation and choose whether to spend your Action.",
    escape &&
      dispatchExitLabel(escape) +
        " is the intended way out. This draws attention to you without issuing a route order or promising a clear exit.",
  ]
    .filter(Boolean)
    .join(" ");
  return {
    ...(positionFirst && { positionFirst: true as const }),
    ...(escape && { escape }),
    ...(note && { note }),
  };
}

function mentions(s: string, people: Person[], friendly: boolean, personId?: string) {
  const named = sceneNames(
    s,
    people.map((p) => p.name),
    friendly ? "people" : "opponents",
  );
  return people.filter(
    (p) =>
      named.includes(p.name) ||
      (friendly &&
        people.length === 1 &&
        p.id === personId &&
        /\b(courier|dispatcher|clerk)\b/.test(s)),
  );
}

const position =
  /\b(interpose|shield|screen|escort|put myself between|plant myself between|get out of .{1,30} way|get between|step between|stand between|in between|in the way|out of the way|clear (?:a |the |her |his |their )?(?:way|path|route|lane|exit|doorway)|block (?:the |his |her |their )?(?:way|path|route|approach)|make (?:some )?room|step aside|give .{1,35} room)\b/;
const challenge =
  /\b(argu(?:e|ing)|ask .{1,25} for directions|challeng(?:e|ing)|confront|pick a fight|question|call out|heckle|taunt|yell|demand|shout)\b/;
const breathingRoom = /\bgive .{1,24} (?:a moment|room|time|a second) to breathe\b/;
const performance =
  /\b(wave (?:my |both )?arms|imitat(?:e|ing)|mim(?:e|ing)|impersonat(?:e|ing)|acting (?:hurt|sick|injured)|playing (?:sick|hurt)|pretend|feign|fake|act out|put(?:ting)? on (?:a |an |my )?(?:act|performance|show|display)|put on|(?:slow )?clap|applaud|make a scene|make a show|stage|play dead|stumble|collapse|perform)\b/;
const attention =
  /\b(eyes on me|look(?:ing)? at me|focus on me|attention|occup(?:y|ied)|tie .{1,35} up|draw .{1,40} (?:off|away)|distract|delay|stall|divert|keep .{1,38} busy|distracted)\b/;
const goal =
  /\b(protect|safeguard|give myself up|take the fall|keep .{1,28} off .{1,26}|help .{1,32} (?:escape|get out|through)|guard .{1,22} (?:while|until)|buy .{0,35}time|cover .{1,30}'s (?:escape|retreat)|cover (?:for |their |her |his )?(?:escape|retreat|the courier)|keep .{1,35} safe|hold .{1,38} off|stop .{1,30} (?:from |getting|reaching)|don't let|do not let|take the heat|without exposing myself)\b/;

/** An idea opens a draft. Only names in the original sentence can become
 * selections. The classifier cannot supply an audience, route or order. */
export function protectionIntent(
  text: string,
  roster: ProtectionRoster,
  explicit = false,
  suggestion?: ProtectionSuggestion,
): ProtectionIdea | undefined {
  const witness = roster.people.find((p) => p.id === roster.courier)?.name ?? "dispatcher";
  const office = roster.courier && officeReading(text, witness);
  const idea = office ? office.plan : readCreativePlan(text);
  const s = idea.text;
  if (
    !explicit &&
    office &&
    (office.effect ||
      office.request ||
      office.trade ||
      office.clears ||
      idea.staged ||
      idea.reverse ||
      idea.warning ||
      officePurpose(text, witness))
  )
    return;
  const people = mentions(s, roster.people, true, roster.courier),
    guards =
      idea.audience.length === 1 && !idea.group
        ? mentions(idea.audience[0]!, roster.opponents, false)
        : mentions(s, roster.opponents, false);
  const absent = mentions(s, roster.absent ?? [], true);
  if (
    absent.length &&
    (explicit || goal.test(s) || idea.staged || attention.test(s) || position.test(s))
  ) {
    return {
      text,
      goal: "clarify",
      note:
        absent.map((p) => p.name).join(" and ") +
        " already left the field. Who still needs your help? No order or broadcast went out.",
    };
  }
  const positioning = position.test(s);
  const protecting = goal.test(s) || (people.length === 1 && breathingRoom.test(s));
  // An office distraction without a beneficiary is a pitch to the room.
  // Don't intercept it just because it mentions attention or a whole group.
  if (!explicit && office && !people.length && !positioning && !protecting) return;
  const improvising =
    !roster.courier &&
    people.length > 0 &&
    !/\b(signal|send|call for backup|order|move closer|shoot|hold|route|redirect|shove|grab|intercom|radio the crew)\b/.test(
      s,
    ) &&
    (idea.staged ||
      idea.delay ||
      /\b(breathe|bottleneck|cover|room|time|draw|stall|run interference|interfere|path|clear|clearance|attention|distract|busy|diversion|distracted|cross|block|undetected|escape|get past|slip past|leaves? .{1,24} alone|notices? me|turns? to me)\b/.test(
        s,
      ));
  // A civilian mentioned in a story is not automatically someone we
  // should protect. Require a positive intervention before taking a pitch
  // away from the office interpreter, even when a guard is also named.
  if (
    !explicit &&
    office &&
    !positioning &&
    !protecting &&
    !office.reading.escape &&
    !/\b(?:draw|distract|divert|occupy|buy|delay|stall|away from|busy|looks? at me|eyes on me|focus on me|attention (?:off|away|on|to)|instead of|rather than)\b/.test(
      s,
    )
  )
    return;
  const vocal = challenge.test(s),
    act = performance.test(s),
    draw = attention.test(s);
  // Leave existing direct Contact, courier handoffs, relay calls and pages
  // to their own previews. A request to protect somebody can add a method.
  const delegated =
    /\b(?:tell|ask|have|order|get) (?:the )?(?:[\p{L}\d'-]+ ){1,2}to (?:distract|stop|draw|challenge|occupy|protect|shield|delay|stall)\b/u.test(
      s,
    );
  const existing =
    /\b(hand (?:off|over)|handoff|pass|slip(?! past| away| through)|give .{1,25} (?:the |a )?(?:file|folder|order|document)|empty folder|decoy|intercom|loudspeaker|page|signal|scatter|blackout|fake backup|parking|forged)\b/.test(
      s,
    );
  if (
    !explicit &&
    !protecting &&
    !improvising &&
    !(delegated && people.length && guards.length) &&
    (existing ||
      (!positioning &&
        !/\b(eyes on me|look(?:ing)? at me|focus on me|attention|occupied|draw .{1,40} (?:off|away))\b/.test(
          s,
        ) &&
        !(
          (draw || vocal || act || /\b(while|until|so|as)\b/.test(s)) &&
          people.length &&
          guards.length
        )))
  )
    return;
  // A trailing correction changes the named participants. Keep vetoes
  // and compound instructions intact, including "instead of …".
  const revision =
    explicit && (people.length || guards.length)
      ? idea.positive.replace(/[, ]+instead[.!]*$/, "")
      : idea.positive;
  const base = {
    text,
    ...(people.length === 1 ? { personId: people[0]!.id } : {}),
    ...(guards.length === 1 ? { targetId: guards[0]!.id } : {}),
  };
  if (
    !s ||
    /\b(if|unless|instead(?! of)|maybe|never|not|don't|won't|wouldn't|except)\b/.test(revision) ||
    delegated ||
    idea.delegated ||
    /\b(?:whisper to|signal to|ask|tell|instruct|have) .{1,24} (?:to |that they )(?:run|go|leave|pretend|act|fake|make|feign|hide|stand|stall|move|duck|block)\b/.test(
      s,
    ) ||
    /\b((?:i |and |then )attack|fire at|shoot|shove|grab|drag|restrain)\b/.test(s) ||
    /\b(?:then|and) (?:i )?(?:shove|move|run|grab|fire|shoot|take|pull|send|give|hand|attack)\b/.test(
      s.replace(breathingRoom, ""),
    ) ||
    people.length > 1 ||
    guards.length > 1 ||
    /\b(both|everyone|everybody|all guards|all three|guards|crowd)\b/.test(s)
  )
    return {
      text,
      goal: "clarify",
      note: limitReason(idea),
    };
  if (idea.audience.length && !guards.length)
    return {
      ...base,
      goal: "options",
      note: "That guard isn’t here. Pick a standing opponent, or preview a move without one.",
    };
  if (idea.staged && !roster.courier)
    return {
      ...base,
      goal: "attention",
      method: "acting",
      note:
        guards.length === 1
          ? "Stage a call for " + guards[0]!.name + ". No crew order or actual call goes out."
          : "Act out a call to occupy one listener. No signal goes out. Who should hear you?",
    };
  if (
    existing ||
    /\b(surrender|deal|trade|give myself up|bargain|guarantee|force|hack|smoke|teleport|bullet|invincible|fire alarm|take a hit)\b/.test(
      s,
    )
  )
    return {
      ...base,
      goal: "options",
      note: "That method isn’t available here. You can plan a position or try to draw one person’s attention instead.",
    };
  // A civilian mentioned in a question ("which car belongs to ...?")
  // isn't enough to turn it into a rescue. Let the general reader ask.
  if (!explicit && !protecting && !positioning && !draw && !act && !vocal && s.endsWith("?"))
    return;
  if (s.endsWith("?") || /^(?:could|can|what|would|how|is there)\b/.test(s))
    return {
      ...base,
      goal: "options",
      note: "Explore the route or a diversion. A forecast can change before their turn.",
    };
  if ((vocal || act || draw) && !(vocal && act))
    return {
      ...base,
      goal: "attention",
      ...(vocal ? { method: "persuasion" as const } : act ? { method: "acting" as const } : {}),
      ...caution(positioning, office ? office.reading.escape : undefined),
    };
  if (positioning) return { ...base, goal: "position" };
  if (
    suggestion &&
    suggestion.method !== "unknown" &&
    (!suggestion.beneficiary ||
      (people.length === 1 && suggestion.beneficiary === people[0]!.name)) &&
    (!suggestion.listener || (guards.length === 1 && suggestion.listener === guards[0]!.name))
  ) {
    return {
      ...base,
      goal: suggestion.method === "position" ? "position" : "attention",
      ...(suggestion.method !== "position" ? { method: suggestion.method } : {}),
      note: "Suggested interpretation. Check the people and the method before deciding.",
    };
  }
  return { ...base, goal: "options" };
}

// Edit the actual selections. A story can decorate a correction, but cannot
// change a second role by implication. Fall through on a new objective.
export function reviseProtection(
  text: string,
  roster: ProtectionRoster,
  previous: ProtectionFocus,
  suggestion?: ProtectionSuggestion,
): ProtectionIdea | undefined {
  if (sceneAim(text) === "observe") return;
  if (roster.courier && previous.personId === roster.courier) {
    const courier = roster.people.find((p) => p.id === previous.personId);
    const target = roster.opponents.find((p) => p.id === previous.targetId);
    const exit = courier && escapeCorrection(text, courier.name);
    if (exit && target)
      return {
        text,
        goal: "attention",
        personId: previous.personId,
        targetId: target.id,
        ...(previous.method && { method: previous.method }),
        ...caution(previous.positionFirst, exit),
      };
    // A name and "instead" alone would otherwise count as a listener
    // edit and silently re-arm the old diversion for the wrong route.
    if (
      /\b(?:staff|reception|lobby|entrance|exit|route|door|walks?|go(?:es)?|runs?|heads?|through|via)\b/i.test(
        text,
      )
    )
      return {
        text,
        goal: "clarify",
        note:
          courier && target
            ? "No route order was given. Which exit should I keep in mind for the diversion?"
            : "Describe a new diversion with the people still here. No route order was given.",
      };
  }
  const edit = participantReply(
    text,
    [
      ...roster.people.map((p) => ({
        ...p,
        role: "beneficiary" as const,
        aliases: [p.name.split(" ")[0]!],
      })),
      ...roster.opponents.map((p) => ({
        ...p,
        role: "listener" as const,
        aliases: p.name.split(" ").filter((t) => /^(?:lookout|enforcer)$/i.test(t)),
      })),
    ],
    { beneficiary: previous.personId, listener: previous.targetId },
  );
  if (!edit) {
    const plan = readCreativePlan(text);
    const s = plan.text;
    const people = mentions(s, roster.people, true, roster.courier);
    const guards = mentions(s, roster.opponents, false);
    const act = performance.test(s);
    const talk = challenge.test(s);
    // A model may explain which slot the reply changes, never fill an
    // unmentioned role. Every replacement still comes from this sentence.
    const amendment = suggestion?.edit;
    // Some readers echo unchanged values. Treat an exact match to a
    // live selection as redundant. A second change is never implicit.
    if (suggestion && amendment && amendment !== "fresh") {
      const unchanged = (value: string | null, id: string | undefined, roster: Person[]) =>
        value === null || roster.some((p) => p.id === id && p.name === value);
      if (
        (amendment !== "listener" &&
          !unchanged(suggestion.listener, previous.targetId, roster.opponents)) ||
        (amendment !== "beneficiary" &&
          !unchanged(suggestion.beneficiary, previous.personId, roster.people)) ||
        (amendment !== "method" &&
          suggestion.method !== "unknown" &&
          suggestion.method !== previous.method)
      )
        return;
    }
    const methodEdit =
      amendment === "method" &&
      (suggestion?.method === "acting" || suggestion?.method === "persuasion") &&
      !people.length &&
      !guards.length;
    // A change in delivery can keep an existing method, never supply one.
    const cosmetic =
      !!previous.method &&
      !guards.length &&
      !people.length &&
      !act &&
      !talk &&
      (amendment === "detail" ||
        (/\bsame (audience|people|pair|listener|method|performance|plan)\b/.test(s) &&
          /\bsame (opening|person|target|goal|approach|method|distraction)\b/.test(s)));
    const assisted =
      cosmetic ||
      methodEdit ||
      (amendment === "listener" &&
        !people.length &&
        guards.length === 1 &&
        guards[0]!.name === suggestion?.listener) ||
      (amendment === "beneficiary" &&
        !guards.length &&
        people.length === 1 &&
        people[0]!.name === suggestion?.beneficiary);
    if (
      (!previous.personId && !previous.targetId) ||
      plan.condition ||
      plan.denial ||
      plan.multiple ||
      plan.group ||
      plan.delegated ||
      people.length > 1 ||
      guards.length > 1 ||
      mentions(s, roster.absent ?? [], true).length ||
      position.test(s) ||
      (act && talk) ||
      /\b(another|different|someone else|anyone else|both|everyone|instead of|actually stop|forget|start over|cancel|stop|ignore|drop|new plan|without|move|send|tell|order|attack|shoot|signal|hand|take|leave|grab|shove|protect the|distract the|route|radio|broadcast|intercom|give up|then|ask|read|watch|surrender|door|hide|pocket)\b/.test(
        s,
      ) ||
      (!assisted &&
        (!/\b(same|still|keep|keeping|instead|as before|stick with|this time|only change|swap|switch)\b/.test(
          s,
        ) ||
          !(people.length || guards.length || act || talk)))
    )
      return;
    // If a role name is ambiguous (including across sides), leave it open.
    if (
      people.length &&
      guards.length &&
      people[0]!.name.split(" ")[0] === guards[0]!.name.split(" ")[0]
    )
      return;
    const person = people[0] ?? roster.people.find((p) => p.id === previous.personId);
    const target = guards[0] ?? roster.opponents.find((p) => p.id === previous.targetId);
    const method = act
      ? "acting"
      : talk
        ? "persuasion"
        : methodEdit && (suggestion.method === "acting" || suggestion.method === "persuasion")
          ? suggestion.method
          : previous.method;
    return {
      text,
      goal: "attention",
      ...(person && { personId: person.id }),
      ...(target && { targetId: target.id }),
      ...(method && { method }),
      ...caution(
        previous.positionFirst,
        person?.id === roster.courier ? previous.escape : undefined,
      ),
    };
  }
  const personId =
    edit.role === "beneficiary"
      ? edit.id
      : roster.people.find((p) => p.id === previous.personId)?.id;
  const targetId =
    edit.role === "listener"
      ? edit.id
      : roster.opponents.find((p) => p.id === previous.targetId)?.id;
  return {
    text,
    goal: "attention",
    ...(personId && { personId }),
    ...(targetId && { targetId }),
    ...(previous.method && { method: previous.method }),
    ...caution(previous.positionFirst, personId === roster.courier ? previous.escape : undefined),
  };
}
