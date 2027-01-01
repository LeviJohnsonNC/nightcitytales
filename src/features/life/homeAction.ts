/** Read the player's words after the GM answers. homeAction is for the
 * picture alone. householdAnswer also identifies a shared moment at home. */
import { SHARED, type Routine, type Shared, type Seating } from "@/engine/homeRoom";
import type { HomeAction } from "@/features/home/homeActivity";
import { shortName } from "@/features/home/guestWords";

type Present = { key: string; name: string; speaking?: boolean; by?: string };
export const normalized = (s: string) =>
  (
    s
      .toLowerCase()
      .replace(/’/g, "'")
      .match(/[\p{L}\p{N}'-]+/gu) ?? []
  ).join(" ");
export const outsideSpeech = (s: string) => s.replace(/“[^”]*”|"[^"]*"|‘[^’]*’/g, " ");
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
export const mentions = (s: string, name: string) =>
  (" " + s + " ").includes(" " + normalized(name) + " ");

export function wantsSeat(words: string): Seating | undefined {
  if (/\b(?:on (?:the )?floor|on (?:the )?rug)\b/.test(words)) return "floor";
  if (/\b(?:couch|sofa|sectional)\b/.test(words)) return "sofa";
  if (/\b(?:chair|armchair)\b/.test(words)) return "chair";
  return;
}

const declines = (line: string) =>
  /^(?:no(?:pe)?[.!,]?\s*$|no[, ]+(?:thanks|thank you)\b|i(?:’|')ll pass\b|not (?:now|tonight|today)\b|maybe later\b)/i.test(
    line,
  );

export function refused(narration: string) {
  const outcome = normalized(outsideSpeech(narration));
  return /\b(?:you (?:can't|cannot|don't|do not|never|stop|decide against|fail|can't manage)|refuses?|declines?|says? no|turns? (?:you|it) down|out of (?:coffee|food|water|beans)|no (?:water|coffee|food|power|electricity|beans|leftovers)|doesn't work|is broken|before you can|there (?:isn't|aren't) any|(?:machine|maker|cupboard|pot|fridge) (?:is |sits )?(?:empty|broken|dry)|won't start|shakes? (?:her|his|their) head no)\b/.test(
    outcome,
  );
}

/** An action has to be in the player's own voice. Start of command or
 * clause, not the name of a piece of furniture in a long conversation. */
export function acting(s: string): HomeAction["activity"] | null {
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
  if (
    !words ||
    raw.includes("?") ||
    /\b(?:no|not|don't|never|won't|can't|stop|if|maybe|unless|later|tomorrow|might|could|should|would|wish|want to|plan to|instead|pretend|remember|used to|text|phone|call|message)\b/.test(
      words,
    ) ||
    refused(narration)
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
  const seat = wantsSeat(words);
  if (seat) action.seat = seat;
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
  if (line && declines(line)) return;
  if (line) action.reply = line;
  return action;
}

export type HouseholdAnswer = { activity: Shared | "pass"; hosted: boolean; seat?: Seating };

/** Only an unambiguous answer to a current invitation may use a pronoun.
 * Deliberate actions with the person by name also work between invitations.
 * A bare yes could belong to a job, deal or the question in a conversation. */
export function householdAnswer(
  input: string,
  narration: string,
  resident: Present,
  present: readonly Present[],
  routine?: Routine,
): HouseholdAnswer | undefined {
  const addressed = /^\(To ([^)]+)\)\s*/i.exec(input);
  const said = input.slice(addressed?.[0].length ?? 0).trim();
  const words = normalized(said.replace(/^[“"]([^”"]+)[”"]$/, "$1"));
  const names = [normalized(resident.name), normalized(shortName(resident.name))];
  const target = addressed && normalized(addressed[1]!);
  if (!words || said.includes("?") || (target && !names.includes(target))) return;
  const invite = routine?.key === resident.key ? routine.invite : undefined;
  const other = present.filter((p) => p.key !== resident.key);
  // Full names can disambiguate two guests who share a first name.
  const rest = (" " + words + " ").replaceAll(" " + names[0] + " ", " ");
  const mentionsOther = other.some(
    (p) => mentions(words, p.name) || mentions(rest, shortName(p.name)),
  );
  if (mentionsOther) return;
  const named = names.some((name) => mentions(words, name));
  const clear = !other.length || named || !!target;
  // A direct address can make a short spoken answer unambiguous.
  const opening = names.find((n) => n && words.startsWith(n + " "));
  const closing = names.find((n) => n && words.endsWith(" " + n));
  const request = opening ? words.slice(opening.length + 1) : words;
  const reply = closing ? request.slice(0, -closing.length - 1) : request;
  if (
    invite &&
    clear &&
    /^(?:no thank(?:s| you)|not (?:right now|now|tonight|today)|maybe later|another time|i'll pass|i pass|no thanks maybe later|(?:no )?i'm good thanks|i politely decline|i decline(?: the offer)?)(?: thanks)?$/.test(
      reply,
    )
  )
    return { activity: "pass", hosted: false };
  if (refused(narration) || declines(spokenLine(narration) ?? "")) return;
  if (routine && !routine.invite && (routine.kind === "shower" || routine.kind === "doze")) return;
  if (invite && clear) {
    const verb = request.replace(
      /^(?:(?:yes|yeah|sure|okay|ok|thanks|i|i'll|let me|i will|i go and) )+/,
      "",
    );
    // Match the whole companion phrase. "I join Kit" never means Yuri.
    const joined = verb.replace(/^join(?: up with)? /, "");
    const tail = joined.replace(
      / (?:on the (?:sofa|couch|floor|rug)|at the (?:table|counter)|in the kitchen)$/,
      "",
    );
    const person = tail.replace(
      / for (?:some |a )?(?:coffee|dinner|lunch|a movie|the show|a dance|a chat)$/,
      "",
    );
    const joining =
      joined !== verb && (names.includes(person) || ["him", "her", "them", "you"].includes(person));
    const mismatch = /\b(?:lunch|dinner|food)\b/.test(tail)
      ? invite !== "dinner"
      : /\bcoffee\b/.test(tail)
        ? invite !== "coffee"
        : /\b(?:movie|show)\b/.test(tail)
          ? invite !== "watch"
          : /\bdance\b/.test(tail)
            ? invite !== "dance"
            : /\bchat\b/.test(tail) && invite !== "talk";
    const accept =
      /^(?:(?:yes|yeah|sure) please|sure thing|(?:sure |yes )?i'd love (?:some|to|that)|count me in|sounds good|i'm in|i accept (?:the offer|the invitation))$/.test(
        reply,
      ) ||
      (!!(opening || closing || target) && /^(?:sure|yeah|yes|okay|ok)$/.test(reply));
    const take = verb.replace(
      / (?:and |then |and then )sit(?: down)?(?: on the (?:sofa|couch|floor|rug))?$/,
      "",
    );
    const giver = [...names, "him", "her", "them", "you"]
      .map((n) => " from " + n)
      .find((suffix) => take.endsWith(suffix));
    const offered = giver ? take.slice(0, -giver.length) : take;
    const portion = /^(?:take|have|grab|pass me|save me) (?:one|some)(?: please| too)?$/.test(
      offered,
    );
    const takes =
      /^(?:take|accept|grab|reach for|have|pass me|pour me|i'd love) (?:the |a |my |that |the offered |the other )?(?:cup|mug|coffee)(?: of coffee)?$/.test(
        offered,
      );
    const eats = /^(?:take|accept|grab) (?:the |a |my |the offered )?(?:bowl|plate|food)$/.test(
      offered,
    );
    const sits =
      /^(?:sit(?: down)?|take a seat|settle in) (?:beside|next to|with) (?:her|him|them|you)(?: on the (?:couch|sofa|floor|rug))?$/.test(
        verb,
      );
    if (
      (joining && !mismatch) ||
      accept ||
      (portion && (invite === "coffee" || invite === "dinner")) ||
      (takes && invite === "coffee") ||
      (eats && invite === "dinner") ||
      (sits && invite !== "dance")
    ) {
      const seat = wantsSeat(words);
      return { activity: invite, hosted: true, ...(seat && { seat }) };
    }
  }
  if (!clear) return;
  const action = homeAction(input, narration, present);
  if (action?.with !== resident.key) return;
  const requested = SHARED.find((k) => k === action.activity);
  if (!requested) return;
  const join =
    requested === "sit" &&
    invite &&
    invite !== "dance" &&
    /\b(?:join|next to|beside|with)\b/.test(words);
  const activity = join && invite ? invite : requested;
  const hosted =
    activity === invite && !/\b(?:make|cook|prepare|pour|brew|bring|serve|fix|hand)\b/.test(words);
  return { activity, hosted, ...(action.seat && { seat: action.seat }) };
}
