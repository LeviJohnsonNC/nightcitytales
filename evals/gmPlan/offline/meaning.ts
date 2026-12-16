import type { Request, Flag } from "../phaseC/request";

// Only evidence that can resolve a specific ambiguity in the recorded request.
// No model prompt, scoring labels, option IDs, setting names or example lookup.
export type Dialogue = { words: string; earlier?: string; previous?: Request };
export type Meaning = {
  request: Request;
  changes: string[];
  spoken: boolean;
  flexiblePause: boolean;
};

const speech =
  /\b(say|tell them|tell him|tell her|claim|announce|call out|yell|brag|boast|shout|speak|aloud|out loud|audible|taunt|accuse|pretend to say)\b/i;
const quiet =
  /\b(silent(?:ly)?|no speech|in silence|without (?:a word|talking|saying|speaking)|(?:won't|don't|do not|never) (?:say|speak|address|talk)|keep (?:it )?quiet|just mime|mouth the words)\b/i;
const precision =
  /\b(exact(?:ly)?|at least|at most|no more than|precise(?:ly)?|minimum|maximum|guarantee\w*|until|before|after|unless|only if|must|has to|have to|seconds?|minutes?|hours?|rounds?|activations?)\b|\d/i;
const brief =
  /\b(briefly|momentarily|(?:a|one) (?:brief )?(?:beat|moment|instant)|a little while)\b/i;
const physicalLimit =
  /\b(without (?:walking|moving)|don't move|do not move|stay(?:ing)? (?:here|put)|from (?:here|this square)|can't move|stand still|where I (?:am|stand)|no movement)\b/i;
const activeSpeech = (s: string) => speech.test(s) && !quiet.test(s);

export function interpret(recorded: Request, d: Dialogue): Meaning {
  const w = structuredClone(recorded);
  const changes: string[] = [];
  const all = [d.earlier, d.words].filter(Boolean).join(" ").replace(/’/g, "'");
  const current = d.words.replace(/’/g, "'");
  const has = (flag: Flag) => w.flags.includes(flag);
  const drop = (flag: Flag, why: string) => {
    if (!has(flag)) return;
    w.flags = w.flags.filter((f) => f !== flag);
    changes.push(why);
  };
  const add = (flag: Flag, why: string) => {
    if (!has(flag)) {
      w.flags.push(flag);
      changes.push(why);
    }
  };
  const method = (value: Request["method"], why: string) => {
    if (w.method === value) return;
    w.method = value;
    changes.push(why);
  };

  // Silence is about the performer. A target not being asked to reply
  // does not by itself bar the player from speaking.
  const spoken =
    activeSpeech(current) ||
    (!quiet.test(current) &&
      !!d.earlier &&
      d.previous?.goal === "read" &&
      d.previous.method === "acting" &&
      activeSpeech(d.earlier));
  if (
    w.goal === "read" &&
    w.method === "acting" &&
    spoken &&
    !has("private") &&
    !has("noContact")
  ) {
    method("cue", "Spoken performance supplies the audible cue for a composure read.");
  }

  // A fact lookup can be silent or phrased as a question. A named
  // interaction, outside contact or a requested record stays distinct.
  const selfQuery = ["none", "player"].includes(w.target) && w.actor === "player";
  if (
    ["balance", "expiry", "deposit"].includes(w.goal) &&
    selfQuery &&
    !has("mustUse") &&
    ["questions", "none", "silent"].includes(w.method) &&
    !has("public") &&
    !has("private")
  ) {
    method("ledger", "Read the reservation directly without contacting anyone.");
  }
  if (
    w.goal === "health" &&
    w.method === "silent" &&
    has("noContact") &&
    /\b(board|shown|visible|display(?:ed)?|status|readout|on screen)\b/i.test(all)
  ) {
    method("map", "Visible status is read without an interaction.");
  }
  if (
    ["map", "ledger"].includes(w.method) &&
    /\b(?:don't|do not|without) (?:touch|chang|alter)|\bleave (?:it|them) (?:alone|there|untouched)\b/i.test(
      all,
    )
  )
    add("noChange", "Keep the explicit instruction to leave the object unchanged.");

  // This mechanism implements the requested reciprocal condition itself.
  // A further requirement must not be silently folded into that exchange.
  if (
    w.goal === "space" &&
    has("reciprocal") &&
    /\b(keep(?:ing)? (?:my |our )?(?:distance|away)|stay(?:ing)? (?:away|back)|give (?:him|her|them) space)\b/i.test(
      all,
    ) &&
    !precision.test(all) &&
    !/\b(and|or|unless|provided|also|pay\w*|promise\w*|money|cash|eddies|extra|other condition|through|release|let)\b/i.test(
      all,
    )
  )
    drop("fixedTerms", "The step already depends on the player keeping their distance.");

  // Soft timing is compatible with a single activation. A measured duration,
  // deadline or continuing commitment remains an independent requirement.
  if (
    (w.goal === "delay" || w.goal === "pause") &&
    brief.test(all) &&
    !precision.test(all) &&
    !has("payment")
  ) {
    drop("exactTime", "Brief hesitation has no measured duration.");
    if (
      w.goal === "pause" &&
      w.actor === "player" &&
      w.target !== "none" &&
      /\b(stay where (?:he|she|they)|hold (?:his|her|their) position|stay in place)\b/i.test(all) &&
      !physicalLimit.test(all)
    ) {
      drop("stationary", "It is the listener who would wait in place.");
    }
  }
  if (w.goal === "pause" && w.method === "voice" && !has("mustUse") && !has("public"))
    method("questions", "An ordinary spoken request can ask the opponent to wait.");

  // A named starting point for operating a station is an approach, unless
  // the user restricted movement. Keep the movement cost visible.
  if (
    w.goal === "lure" &&
    w.method === "page" &&
    /\bfrom (?:the )?(?:desk|console|station)\b/i.test(all) &&
    !physicalLimit.test(all) &&
    !/\b(can't|cannot|must|only|never|already|right now|no |without|don't|do not)\b/i.test(all)
  )
    drop("stationary", "Use the station from its required position after moving there.");

  // Price and time remain in the recorded proposal. Flexibility about
  // duration permits ASKING about a different deal, never accepting it.
  const flexiblePause =
    w.actor === "player" &&
    w.goal === "pause" &&
    w.method === "deal" &&
    has("payment") &&
    /\b(?:I'd|I would|I could|I'll|I can) (?:take|consider|accept|settle for|live with)\b/i.test(
      current,
    ) &&
    /\b(pause|wait|brief|moment|shorter)\b/i.test(current) &&
    !/\b(must|only if|provided|unless|exactly|binding|non.?negotiable|has to|no substitutions?|no alternatives?|no unpaid|won't|still (?:needs?|requires?))\b/i.test(
      all,
    );
  return { request: w, changes, spoken, flexiblePause };
}
