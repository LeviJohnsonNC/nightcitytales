/** A reading for the picture only. No call, invitation, payment, preparation
 * or time passes here. The GM has already answered these words. */
import type { HomeAction } from "@/features/home/homeActivity";
import { shortName } from "@/features/home/guestWords";

type Present = { key: string; name: string; speaking?: boolean; by?: string };
const normalized = (s: string) =>
  (
    s
      .toLowerCase()
      .replace(/’/g, "'")
      .match(/[\p{L}\p{N}'-]+/gu) ?? []
  ).join(" ");
const outsideSpeech = (s: string) => s.replace(/“[^”]*”|"[^"]*"|‘[^’]*’/g, " ");
/** A single line attributed to the speaker, never the player's own words. */
export function spokenLine(narration: string): string | undefined {
  const quotes = [...narration.matchAll(/“([^”]+)”|"([^"]+)"/g)];
  const line = quotes.length === 1 && (quotes[0]?.[1] ?? quotes[0]?.[2])?.trim();
  if (
    line &&
    line.length <= 94 &&
    !/\byou (?:say|ask|tell|reply|whisper|mutter|shout|joke|answer)\b/i.test(narration)
  )
    return line;
  return undefined;
}
const mentions = (s: string, name: string) =>
  (" " + s + " ").includes(" " + normalized(name) + " ");

/** An action has to be in the player's own voice. Start of command or
 * clause, not the name of a piece of furniture in a long conversation. */
function acting(s: string): HomeAction["activity"] | null {
  const does = s.replace(
    /^(?:(?:i|we|let's|please|then|just|now|go ahead and|go (?:over )?to the (?:kitchen|counter|coffee maker) and|start to) )+/,
    "",
  );
  if (/^(?:put|stick) (?:the )?kettle on\b/.test(does)) return "coffee";
  if (
    /^(?:put on|make|brew|pour|fix|serve|prepare|get|grab|share|drink|have|bring|hand|take|sip|start (?:up )?(?:the )?coffee maker)\b/.test(
      does,
    ) &&
    /\b(?:coffees?|espressos?|cappuccinos?|lattes?|tea|cuppas?)\b(?! (?:table|shop|stain|break|money|run|date|order|mug off)\b)/.test(
      does,
    )
  )
    return "coffee";
  if (
    /^(?:cook|make|heat up|serve|fix|eat|prepare|have|bring|share|split|sit down (?:to|for))\b/.test(
      does,
    ) &&
    (/\b(?:dinner|breakfast|lunch|supper|meals?|food|takeout|takeaway|noodles|ramen|pizza|sandwiches|pasta|kibble|stew|soup|rice|eggs|burgers?)\b/.test(
      does,
    ) ||
      /^cook(?: up)?(?: something)?$/.test(does))
  )
    return "dinner";
  if (
    /^(?:watch|turn on|put on|switch on|catch)\b/.test(does) &&
    /\b(?:tv|television|movie|film|news|show|screen|cartoons|series|vids?|match)\b/.test(does)
  )
    return "watch";
  if (/^(?:dance|start dancing|have a dance|put on (?:some )?music and dance)\b/.test(does))
    return "dance";
  if (
    /^(?:sit(?: down)?|take a seat|settle (?:in|down|on)|curl up|join .+ on the (?:sofa|couch))\b/.test(
      does,
    ) &&
    !/^sit (?:this|it|out|tight|still|through|back and wait)\b/.test(does)
  )
    return "sit";
  if (/^(?:talk|speak|chat|catch up|have a chat|have a talk) (?:to|with)\b/.test(does))
    return "talk";
  if (
    /^(?:shower|(?:take|have|get|hop in|step into) (?:a |the )?(?:quick |hot |cold )?shower)\b/.test(
      does,
    )
  )
    return "shower";
  if (
    /^(?:soak in|run|take|have|get in) (?:the |a )?(?:hot |warm )?(?:bath|tub|hot tub)\b/.test(does)
  )
    return "soak";
  if (/^wash (?:up|(?:my )?(?:hands|face))\b/.test(does)) return "wash";
  if (/^(?:read|pick up|open) (?:a |my |the |some )?(?:book|books|novel|paperback)\b/.test(does))
    return "read";
  if (/^water (?:my |the |a )?(?:plants?|flowers|bonsai|cactus)\b/.test(does)) return "water";
  if (/^(?:play|strum|practice) (?:my |the |some )?guitar\b/.test(does)) return "play";
  if (/^(?:play|practice) (?:my |the |some )?(?:piano|keys)\b/.test(does)) return "keys";
  if (/^play (?:a |the |some )?(?:arcade|video games?)\b/.test(does)) return "game";
  if (/^(?:hit|punch|work) (?:my |the |a )?(?:heavy |punching )?bag\b/.test(does)) return "punch";
  return null;
}

export function homeAction(
  input: string,
  narration: string,
  present: readonly Present[],
): HomeAction | undefined {
  const spokenTo = input.match(/^\(To ([^)]+)\)\s*/i);
  const raw = outsideSpeech(input.slice(spokenTo?.[0].length ?? 0)).trim();
  const words = normalized(raw);
  const outcome = normalized(outsideSpeech(narration));
  if (
    !words ||
    raw.includes("?") ||
    /\b(?:no|not|don't|never|won't|can't|stop|if|maybe|unless|later|tomorrow|might|could|should|would|wish|want to|plan to|instead|pretend|remember|used to|text|phone|call|message)\b/.test(
      words,
    ) ||
    /\b(?:you (?:can't|cannot|don't|do not|never|stop|decide against|fail|can't manage)|refuses?|declines?|turns? (?:you|it) down|out of (?:coffee|food|water|beans)|no (?:water|coffee|food|power|electricity|beans|leftovers)|doesn't work|is broken|before you can|there (?:isn't|aren't) any|(?:machine|maker|cupboard|pot|fridge) (?:is |sits )?(?:empty|broken|dry)|won't start|shakes? (?:her|his|their) head no)\b/.test(
      outcome,
    )
  )
    return;
  const full = present.filter(
    (p) => mentions(words, p.name) || (spokenTo && normalized(spokenTo[1]!) === normalized(p.name)),
  );
  const named = full.length
    ? full
    : present.filter(
        (p) =>
          mentions(words, shortName(p.name)) ||
          (spokenTo && normalized(spokenTo[1]!) === normalized(shortName(p.name))),
      );
  // “Yuri and I sit down” is different from “I make coffee and I sit with Yuri”.
  const joint = named.find((p) =>
    [p.name, shortName(p.name)].some((name) => words.startsWith(normalized(name) + " and i ")),
  );
  const withMe = joint ? words.slice(words.indexOf(" and i ") + 7) : words;
  let activity = acting(withMe);
  if (!activity) return;
  // A seat is often the destination, not the whole request.
  if (activity === "sit") {
    const next = acting(
      withMe
        .split(/\b(?:and|then|to)\b/)
        .at(-1)!
        .trim(),
    );
    if (next && ["watch", "coffee", "dinner", "read"].includes(next)) activity = next;
  }
  const action: HomeAction = { activity };
  if (/\b(?:on (?:the )?floor|on (?:the )?rug)\b/.test(words)) action.seat = "floor";
  else if (/\b(?:couch|sofa|sectional)\b/.test(words)) action.seat = "sofa";
  else if (/\b(?:chair|armchair)\b/.test(words)) action.seat = "chair";
  if (!["coffee", "dinner", "watch", "dance", "sit", "talk"].includes(activity)) return action;
  if (/\b(?:just for (?:me|myself)|on my own|by myself|alone)\b/.test(words))
    return activity === "talk" ? undefined : action;
  const shared =
    !!named.length ||
    /\b(?:we|us|ourselves|together|both|for two|two (?:cups|mugs|coffees|bowls|plates|espressos|lattes)|for (?:him|her|them|you)|with(?! (?:milk|sugar|cream))|beside|next to|let's)\b/.test(
      words,
    );
  // Never pick someone else for an absent or ambiguous name.
  if (
    !named.length &&
    /\b(?:with|beside|next to|for) (?!(?:us|both|two|him|her|them|you|me|myself|breakfast|dinner|lunch|milk|sugar|cream)\b)\p{L}/u.test(
      words,
    )
  )
    return;
  if (!shared) return activity === "talk" ? undefined : action;
  const guests = named.length ? named : present.filter((p) => p.by !== "door");
  const friend = guests.length === 1 ? guests[0] : undefined;
  if (!friend || friend.by === "door") return;
  action.with = friend.key;
  const line = friend.speaking && spokenLine(narration);
  if (line && /^(?:no[, ]+(?:thanks|thank you)|i(?:’|')ll pass|not tonight)\b/i.test(line)) return;
  if (line) action.reply = line;
  return action;
}
