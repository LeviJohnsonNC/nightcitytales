/** Interpret a bounded set of deliberate actions after the ordinary Life
 * reply. Requests to other people also need evidence they went along.
 * Unknown clauses, ambiguous targets and refusals stay in words. */
import {
  GUESTS_MOST,
  MAX_STEPS,
  SHARED,
  goodOf,
  isGreeting,
  isSeated,
  readSequence,
  type AtHomeAction,
  type Companion,
  type Cue,
  type HomeSequence,
  type Occasion,
} from "@/engine/homeRoom";
import { available, type AtHome, type CompanyMember } from "@/features/home/eveningChoices";
import { shortName } from "@/features/home/guestWords";
import { acting, mentions, normalized, outsideSpeech, refused, wantsSeat } from "./homeAction";

const verbs = /^(?:(?:i|we(?: all)?|please|then|let's|now|i'll|i will) )+/;
const uncertain =
  /\b(?:don't|not|never|won't|can't|unless|if|later|tomorrow|might|could have|should|wish|would have|want to|plan to|instead|pretend|remember|used to|text|phone|call|message|maybe|imagine|think about|refuse to)\b/;
const unwilling =
  /\b(?:refuses?|declines?|pulls? away|pulls? back|back(?:s|ed)? (?:off|away)|steps? (?:back|away)|shrugs? (?:you|it) off|recoils?|flinches?|shakes? (?:his|her|their) head|turns? away|stays? outside|keeps? (?:his|her|their) distance|(?:doesn't|does not|won't|will not|can't|cannot|never) (?:move|want|let|join|step|come|cross|follow|touch|hug|lean|shake|take|return|accept|go|cook|make|brew|agree)|don't touch|hands off|leave me alone|no thanks|no thank you|not now|not tonight|rather not|no way|i'll pass)\b/;
const comesInside =
  /\b(?:(?:steps?|comes?|walks?|heads?|slips?) (?:inside|in(?! front)|through|into (?:the |your )?(?:home|place|room|container|apartment|kitchen))|crosses? (?:the )?threshold|let\b.*\bin|waves?\b.*\bin|joins? (?:you|them)|takes? a seat|is inside)\b/;
const takesOver =
  /\b(?:agrees?|nods?|gets? (?:up|out)|heads? (?:to|for)|turns? to|cooks?|splits?|divides?|stirs?|pours?|serves?|plates?|brews?|reaches? for|starts? to|puts? (?:the )?(?:kettle|pot) on|(?:fills?|makes?|gets?|grabs?|serves?|sets? out|heats? up)\b.*\b(?:cups?|mugs?|bowls?|supper|dinner|noodles|coffee|food|meal))\b/;
const returned =
  /\b(?:hugs? (?:you|back)|holds? you|returns? (?:it|the (?:hug|gesture|embrace))|embraces? you|opens? (?:both |his |her |their )?arms|leans? (?:in|into|against)|wraps? (?:his|her|their) arms|nods? (?:yes|and leans)|moves? closer|squeezes? (?:you|back)|bumps? (?:your|fists)|meets? your (?:fist|hand)|shakes? your hand)\b/;
const refusedAction = (s: string) =>
  refused(s) ||
  unwilling.test(normalized(s)) ||
  /[“"]\s*(?:no[,.!?”"]|nope\b|stop\b|don['’]t\b|please don['’]t\b)/i.test(s);

function namesIn(words: string, people: CompanyMember[]) {
  let rest = " " + words.replace(/'s\b/g, "") + " ";
  const named: CompanyMember[] = [];
  for (const nameOf of [(p: CompanyMember) => p.name, (p: CompanyMember) => shortName(p.name)]) {
    const choices = people
      .filter((p) => !named.includes(p))
      .sort((a, b) => nameOf(b).length - nameOf(a).length);
    for (const p of choices) {
      const name = normalized(nameOf(p));
      if (!name || !mentions(rest, name)) continue;
      if (choices.some((q) => p !== q && normalized(nameOf(q)) === name)) return;
      // A one-word name shared with somebody's first name is ambiguous.
      if (
        name === normalized(shortName(p.name)) &&
        choices.some((q) => q !== p && normalized(shortName(q.name)) === name)
      )
        return;
      named.push(p);
      rest = rest.replaceAll(" " + name + " ", " ");
    }
  }
  return named.sort(
    (a, b) =>
      words.indexOf(normalized(shortName(a.name))) - words.indexOf(normalized(shortName(b.name))),
  );
}

/** An offer to one person cannot be accepted by someone else. The
 * subject is sometimes implicit when there's only one person there. */
function accepts(
  prose: string,
  who: CompanyMember,
  pool: CompanyMember[],
  evidence: RegExp,
  implicit = pool.length === 1,
) {
  return outsideSpeech(prose)
    .split(/[.!?;\n]+/)
    .some((sentence) => {
      const line = normalized(sentence);
      const found = evidence.exec(line);
      if (!found) return false;
      const named = namesIn(line, pool);
      if (!named) return false;
      const before = namesIn(line.slice(0, found.index).trim(), pool);
      if (before?.length) return before.at(-1)?.key === who.key;
      return named.length ? named.some((p) => p.key === who.key) : implicit;
    });
}

function intent(action: string): AtHomeAction | undefined {
  if (
    /^(?:(?:come|step|go|walk|head|bring|welcome|let|show|wave|ask|invite)\b.*\b(?:inside|in)|open (?:the )?(?:front )?door for)\b/.test(
      action,
    )
  )
    return "welcome";
  if (
    /^(?:turn|switch|shut|flip|click|kill)\b.*\b(?:on|off|lights?)\b/.test(action) &&
    !/\b(?:tv|show|television|movie)\b/.test(action)
  )
    return "light";
  if (
    /^(?:pause|unpause|resume|restart|put .* back on|hit (?:play|pause))\b/.test(action) &&
    /\b(?:it|the show|movie|film|television|screen|tv|episode|play|pause)\b/.test(action)
  )
    return /^(?:pause|hit pause)/.test(action) ? "pause" : "resume";
  if (/^(?:get up|stand up|leave the (?:table|couch|sofa)|stop watching)\b/.test(action))
    return "stand";
  if (/^(?:shake\b.*\bhands?|offer\b.*\bhandshake|give\b.*\bhandshake)\b/.test(action))
    return "handshake";
  if (/^(?:(?:fist[- ]?bump|bump fists)|(?:offer|give)\b.*\bfist[- ]?bump)\b/.test(action))
    return "bump";
  if (/^(?:hug|embrace|(?:give|pull|wrap|take)\b.*\b(?:hug|embrace|my arms))\b/.test(action))
    return "hug";
  if (
    /^(?:comfort|(?:put|slip|wrap|drape|rest|place|lay)\b.*\b(?:arm (?:around|round|over)|hand on\b.*\bshoulder))\b/.test(
      action,
    )
  )
    return "comfort";
  if (
    /^(?:sit|scoot|move|slide|snuggle|curl up)\b.*\b(?:close|closer|against|snuggle)\b/.test(action)
  )
    return "close";
  if (/^(?:introduce|make introductions)\b/.test(action)) return "introduce";
  if (
    /^(?:wash|dry|rinse|do|help\b.*\bwash|do the washing)\b.*\b(?:bowls?|plates?|cups?|dishes|mugs?|washing up)\b/.test(
      action,
    )
  )
    return "wash";
  if (
    /^(?:tidy|clean up|clear the (?:table|dishes)|put (?:the |our )?(?:cards|game|dishes) away|sweep up|pick up (?:the )?mess)\b/.test(
      action,
    )
  )
    return "tidy";
  if (
    /^(?:play with|pet|stroke|make a fuss of|play fetch with|play\b.*\bwith\b.*\b(?:dog|cat))\b/.test(
      action,
    )
  )
    return "pet";
  if (
    /^(?:play|deal|finish|resume|start|set up|get out)\b.*\b(?:hand|poker|cards|card game|blackjack)\b/.test(
      action,
    )
  )
    return "cards";
  if (
    /^(?:(?:make|raise|propose) a toast|toast\b|raise (?:a|my|our|the) (?:glass|mug|glasses|cup)|celebrate|throw (?:a |the )?(?:party|housewarming)|cheers\b|have a housewarming)\b/.test(
      action,
    )
  )
    return "toast";
  if (
    /^(?:take|snap|shoot|get|pose for) (?:a |an |one |another |our |a group )?(?:photo|photograph|picture|selfie|snapshot|group shot)\b/.test(
      action,
    )
  )
    return "photo";
  if (
    /^(?:stretch|dish up|pass (?:out|around))\b.*\b(?:dinner|food|meal|bowls|supper|noodles)\b/.test(
      action,
    )
  )
    return "dinner";
  if (
    /^(?:cook|help\b.*\bcook|help\b.*\bmake (?:dinner|lunch)|make\b.*together|prepare\b.*together)\b/.test(
      action,
    ) &&
    /\b(?:together|with|help|side by side)\b/.test(action) &&
    !/\bcoffee\b/.test(action)
  )
    return "cook";
  const activity = acting(action);
  return activity === "water" ? activity : SHARED.find((s) => s === activity);
}

function celebration(words: string, choices: readonly Occasion[]): Occasion | undefined {
  const named = /\b(?:new (?:apartment|place|home)|housewarming|move)\b/.test(words)
    ? "housewarming"
    : /\b(?:surviv\w*|still alive|made it|making it|got out)\b/.test(words)
      ? "survived"
      : /\b(?:job|gig|payday)\b/.test(words)
        ? "job"
        : undefined;
  if (named) return choices.includes(named) ? named : undefined;
  return choices[0];
}
function clauses(input: string) {
  // A quoted sentence inside a story is not a command. A direct address
  // enclosed in quotes on its own can be an invitation.
  const raw = input.replace(/^\(To [^)]+\)\s*/i, "").trim();
  const direct = /^[“"]([^”"]+)[”"]$/.exec(raw)?.[1];
  return (direct ?? outsideSpeech(raw))
    .split(
      /(?<=[.!?;])\s+|,\s*(?=(?:and |then |i |we ))|\s+(?:and then|and|then|after that|while)\s+(?=(?:(?:i|we)\s+)?(?:turn |switch |make |cook |brew |wash |clear |tidy |water |sit |take |give |hug |pause |resume |play |watch |raise |introduce |put |offer |stand |do the |let |serve |shake |pour |bring |eat |join |set |snap |dance |deal |get up ))/i,
    )
    .map((x) => x.replace(/\s*(?:,|;|\b(?:and|then|and then))\s*$/i, "").trim())
    .filter(Boolean);
}

/** Several clauses may refer back to the same people. Resolve only names
 * in this apartment, including a person who has just stepped inside. */
export function sequenceFor(
  input: string,
  narration: string,
  context: AtHome,
  visit: number,
): HomeSequence | undefined {
  if (refusedAction(narration) || !input.trim()) return;
  const addressed = input.match(/^\(To ([^)]+)\)\s*/i)?.[1];
  const people = context.people.map((p) => ({ ...p }));
  const focus = addressed ? namesIn(normalized(addressed), people) : undefined;
  if (addressed && focus?.length !== 1) return;
  const steps: Cue[] = [];
  const used = new Set<string>();
  let table = context.table;
  let plural = false;
  let last: CompanyMember[] = [];
  let room = context.room;
  const parts = clauses(input);
  for (const clause of parts) {
    if (steps.length >= MAX_STEPS) break;
    const words = normalized(clause);
    if (!words || uncertain.test(words)) continue;
    const named = namesIn(words, people);
    if (!named) continue;
    const first = named[0];
    const start =
      first &&
      [normalized(first.name), normalized(shortName(first.name))].find((n) =>
        words.startsWith(n + " "),
      );
    const joint = start && words.startsWith(start + " and i ");
    const after = start ? words.slice(start.length + 1).replace(/^and i /, "") : words;
    const asked =
      !!start &&
      !joint &&
      /^(?:(?:can|could|would|will) you |please |come |step |stretch |make |cook |pour |bring )/.test(
        after,
      );
    if (clause.includes("?") && !asked) continue;
    if (start && !joint && !asked) continue;
    const does = after.replace(/^(?:can|could|would|will) you /, "").replace(verbs, "");
    const kind = intent(does);
    if (!kind) continue;
    const entering = kind === "welcome";
    const pool = people.filter((p) => !!p.door === entering);
    if (named.some((p) => !pool.includes(p))) continue;
    const all =
      /\b(?:all of us|both of you|everyone|everybody|the three of us|the four of us|the whole room|all together|for (?:us )?(?:three|four|3|4)|to (?:three|four|3|4)|we all)\b/.test(
        words,
      );
    const pluralPronoun = /\b(?:us|we|our|them|together)\b/.test(words);
    const personal = /\b(?:him|her|his|hers|you|them|both|each other)\b/.test(words);
    // Do not turn “hug Sid” or “let the neighbour in” into a gesture
    // towards the only other person who happens to be in this room.
    if (!named.length && !personal) {
      if (
        isGreeting(kind) &&
        !/^(?:(?:shake hands|bump fists|fist[- ]?bump|hug|embrace)|(?:offer|give) (?:a |my )?(?:hug|handshake|fist[- ]?bump))$/.test(
          does,
        )
      )
        continue;
      if (entering && !/^(?:come|step|walk|head|go) (?:in|inside)$/.test(does)) continue;
      if (
        kind === "photo" &&
        /\bof\b/.test(words) &&
        !/\bof (?:us|everyone|everybody|the group|the three of us|the four of us)\b/.test(words)
      )
        continue;
    }
    const alone = /\b(?:by myself|alone|on my own|just me|just for me)\b/.test(words);
    const ordinary = SHARED.some((s) => s === kind);
    let selected = named.length ? named : (focus ?? []);
    if (
      !entering &&
      !alone &&
      (all ||
        (!selected.length &&
          pluralPronoun &&
          !/\b(?:him|her|both)\b/.test(words) &&
          pool.length > 1) ||
        (!selected.length && ["toast", "introduce", "cards", "photo"].includes(kind)))
    )
      selected = [...selected, ...pool.filter((p) => !selected.includes(p))];
    if (
      !selected.length &&
      (entering || personal || pluralPronoun || isGreeting(kind) || kind === "cook")
    ) {
      const options = last.length === 1 && last.every((p) => pool.includes(p)) ? last : pool;
      if (options.length === 1) selected = options;
      else if (!all) continue;
    }
    if (["light", "stand", "pause", "resume"].includes(kind)) selected = [];
    // Check against everyone in the room. Another person's arrival or
    // work at the stove cannot fulfil a request addressed to this one.
    if (
      entering &&
      selected.some((p) => !accepts(narration, p, people, comesInside, pool.length === 1))
    )
      continue;
    if (
      asked &&
      !entering &&
      (!first || !accepts(narration, first, people, takesOver, pool.length === 1))
    )
      continue;
    if (
      kind !== "pet" &&
      !named.length &&
      /\b(?:with|for|next to|beside) (?!(?:him|her|us|them|you|both|everyone|everybody|all|me|three|four|two|dinner|breakfast|lunch|a|some|the)\b)\p{L}/u.test(
        words,
      )
    )
      continue;
    if (selected.some((p) => !pool.includes(p)) || selected.length > GUESTS_MOST) continue;
    if (ordinary && selected.length < 2 && steps.length === 0 && !asked && parts.length === 1)
      continue;
    if (
      ordinary &&
      !selected.length &&
      (kind === "talk" || kind === "sit" || kind === "watch") &&
      table
    )
      selected = pool.filter((p) => table!.people.some((t) => t.key === p.key));
    if (kind === "water" && !selected.length && steps.length === 0 && parts.length === 1) continue;
    if (/\b(?:three|3)\b/.test(words) && all && selected.length !== 2) continue;
    if (/\b(?:four|4)\b/.test(words) && all && selected.length !== 3) continue;
    const keys = selected.map((p) => p.key);
    const step: Cue = { kind, keys };
    const seat = wantsSeat(words);
    if (seat) step.seat = seat;
    if (asked && !entering) step.host = true;
    if (kind === "light") {
      const lamps = room.items.filter((it) => {
        const good = goodOf(it.good);
        return (
          good?.cat === "light" &&
          (mentions(words, good.name) ||
            (it.good === "sign_cat" && /\bcat sign\b/.test(words)) ||
            (/\b(?:light|lights|lamp)\b/.test(words) &&
              !/\b(?:neon|desk|bedside|ceiling|floor|wall)\b/.test(words)))
        );
      });
      if (lamps.length !== 1) continue;
      const lamp = lamps[0]!;
      const change = /\b(on|off|kill)\b/.exec(does)?.[1];
      if (!change) continue;
      const on = change === "on";
      step.lamp = { id: lamp.id, on, was: lamp.on };
      room = { ...room, items: room.items.map((it) => (it === lamp ? { ...it, on } : it)) };
    }
    if (kind === "pet") {
      const targets = context.pets.filter(
        (p) => mentions(words, p.name) || mentions(words, p.kind),
      );
      const target =
        targets.length === 1
          ? targets[0]
          : context.pets.length === 1 && /\bpet\b/.test(words)
            ? context.pets[0]
            : undefined;
      if (!target) continue;
      step.pet = target.kind;
    }
    if (kind === "toast") {
      const occasion = celebration(words, context.occasions);
      if (!occasion) continue;
      step.occasion = occasion;
    }
    const willing =
      isGreeting(kind) && selected.length === 1 && accepts(narration, selected[0]!, pool, returned);
    if (!available(step, { ...context, people, table, room }, willing)) continue;
    if (steps.at(-1)?.kind === kind && kind !== "light") continue;
    // Taking a seat is already part of a shared meal or show.
    if (kind === "sit" && steps.some((c) => isSeated(c.kind))) {
      const previous = [...steps].reverse().find((c) => isSeated(c.kind))!;
      if (previous.keys.length === 0) previous.keys = keys;
      if (seat) previous.seat = seat;
      keys.forEach((k) => used.add(k));
      continue;
    }
    steps.push(step);
    if (entering) selected.forEach((p) => delete p.door);
    if (keys.length) last = selected;
    keys.forEach((k) => used.add(k));
    if (!ordinary || asked || keys.length > 1) plural = true;
    if (kind === "watch") table = { kind, visit, people: selected, day: 0, minute: 0 };
    if (table && kind === "pause") table = { ...table, paused: true };
  }
  if (!steps.length || (!plural && steps.length === 1) || used.size > GUESTS_MOST) return;
  const cast: Companion[] = context.people.filter((p) => used.has(p.key));
  return readSequence({ visit, cast, steps }) ?? undefined;
}
