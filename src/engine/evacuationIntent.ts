import type { EvacuationLayout } from "./evacuation";
import type { DecoyPlan } from "./evacuationDecoy";

export type DecoyIntent = Partial<DecoyPlan> & { clarification?: string };

// Resolve aliases against the two saved pickups. An eastbound van at the market
// can never be inferred from "stage door", even if both are the second exit.
const pickups: Record<EvacuationLayout["exits"][number]["label"], RegExp> = {
  "Front door": /\b(?:front|main) (?:door|entrance|exit|gate|pickup)\b|\bout front\b/,
  "Stage door": /\b(?:stage|backstage|back) (?:door|entrance|exit|pickup)\b|\bout back\b/,
  Receiving: /\breceiving\b/,
  "Loading dock": /\b(?:loading (?:bay|door)|docks?)\b/,
  Reception: /\b(?:reception|front desk|lobby)\b/,
  "Vehicle bay": /\b(?:vehicle|garage|service|repair|car) bay\b/,
  "West pickup": /\b(?:west|western|westbound)\b/,
  "East pickup": /\b(?:east|eastern|eastbound)\b/,
};

const stations: Record<EvacuationLayout["station"], RegExp> = {
  "DJ booth": /\b(?:djs?|decks|club pa|house mic|mixing (?:desk|board))\b/,
  "Dispatch desk": /\b(?:dispatch(?:ers?)?|yard (?:intercom|speakers?))\b/,
  "Shop bench": /\b(?:shop bench|workbench|work bench|service (?:pa|bell))\b/,
  "Vendor relay": /\b(?:vendor|market|stall) (?:relay|pa|mic|(?:loud)?speakers?)\b/,
};

/** The only result of a match is a free preview at the actual relay. Never
 * change the crew's orders or silently pick half of a two-part plan. */
export function decoyIntent(layout: EvacuationLayout, input: string): DecoyIntent | null {
  const text = input
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (
    input.includes("?") ||
    /^(?:who|what|where|when|why|how|can|could|would|should|do i|does|is|are)\b/.test(text) ||
    /\b(?:if|unless|never|dont|wont|cant|cannot|not|avoid|cancel|without|instead of)\b/.test(text)
  )
    return null;

  const [first, second] = layout.exits.map(({ label }) => pickups[label].test(text));
  const namedPickup = first || second;
  const relay =
    stations[layout.station].test(text) ||
    /\b(?:relay|intercom|pa|p a|loudspeakers?|speakers?|mic|microphone|public address|sound system)\b/.test(
      text,
    );
  const lie =
    /\b(?:fake|false|bogus|bluff|decoy|bait|fool|trick|mislead|misdirect|distract|distraction|lure|dupe|deceive|lie to|spoof|feint|believe|pretend|impersonate|pose as|make them think)\b/.test(
      text,
    );
  const opposition = /\b(?:lookout|raider|enforcer|opposition|enemy|enemies)\b/.test(text);
  const voice =
    /\b(?:announce|announcement|impersonate|pose as|pretend|voice|acting|tell|say|claim|page|call|shout)\b/.test(
      text,
    );
  const edit = /\b(?:spoof|loop|splice|rewire|replay|play|patch|rig|basic tech)\b/.test(text);
  const sample = /\b(?:recording|playback|chimes?|beeps?|bells?|tape|tone|arrival signal)\b/.test(
    text,
  );
  const audio =
    sample ||
    /\b(?:broadcast|audio|sound|message|alarm|call|noise|transmission|announcement)\b/.test(text);
  const lead = /\b(?:decoy|false lead|fake pickup|false pickup)\b/.test(text);

  const deception = lie && (lead || relay || opposition || audio || (namedPickup && voice));
  const soundTrick = edit && (audio || relay || (namedPickup && /\bpickup\b/.test(text)));
  const publicCall =
    relay && voice && (opposition || (namedPickup && /\b(?:announce|page)\b/.test(text)));
  if (!deception && !soundTrick && !publicCall) return null;
  if (!lie && /\b(?:tell|page|call|announce to) (?:the )?(?:crew|ren|kit|val)\b/.test(text))
    return null;

  if (Object.entries(stations).some(([name, cue]) => name !== layout.station && cue.test(text)))
    return {
      clarification:
        "This relay is at the " + layout.station + ". Which pickup should it announce?",
    };
  if (
    /\b(?:shoot|attack|open fire|reload|throw|disable|destroy|lock|unlock|end (?:my |the )?turn|take cover|(?:move|walk|dash|run) to)\b/.test(
      text,
    ) ||
    /\b(?:send|direct|signal|redirect|split|reroute) (?:the |my )?(?:crew|shift|ren|val|kit)\b/.test(
      text,
    )
  )
    return {
      clarification: "Only the false lead can be previewed here. Give any other orders separately.",
    };
  const result: DecoyIntent = {};
  if (first !== second) result.target = first ? "primary" : "secondary";
  if (edit || sample) result.skillId = "basic_tech";
  else if (voice) result.skillId = "acting";
  if (!result.target)
    result.clarification =
      "Which pickup should the opposition hear about? Your crew keeps its real orders.";
  else if (!result.skillId)
    result.clarification = "How will you sell the false lead at the " + layout.station + "?";
  return result;
}

// Free reviews can ask about the relay. Only remove a direct request frame.
// The ordinary command reader still refuses questions and mixed orders.
export function reviewRelay(layout: EvacuationLayout, input: string) {
  const request = input
    .trim()
    .replace(/^(?:could|can|may|would) i (?:use |try )?/i, "I ")
    .replace(/\?$/, "");
  if (
    !/\b(?:pa|public address|intercom|announcement|page|broadcast|relay|speakers?|loudspeakers?|pickup|decoy|mic|microphone)\b/i.test(
      request,
    )
  )
    return;
  const intent = decoyIntent(layout, request);
  if (!intent?.target || intent.clarification || !intent.skillId) return;
  return { target: intent.target, skillId: intent.skillId };
}
