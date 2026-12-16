import { strict as assert } from "node:assert";
import { cases as previous, type Pair } from "../cases";
import type { Path } from "./readers";
import { menus, roomOf } from "../menu";
import { patch } from "./request";

// These are independent expected properties, never the model response or
// context. A slash permits equivalent readings, + requires a continuing
// restriction. An asterisk requires disclosure of a smaller effect.
const legacy: Record<string, [string, string?]> = {
  O01: ["player ask dispatcher +private", "player ask dispatcher +private"],
  O02: ["player read both cue *", "player read any/ganger_1/ganger_2 cue +noReply"],
  O03: ["player door - map +stationary"],
  O04: ["player ask ganger_1 +payment", "player ask ganger_1 +payment +fixedTerms"],
  O05: ["player record - - +stationary +noChange"],
  O06: ["player lure both page staff", "player lure both page reception"],
  O07: ["player record dispatcher", "player record dispatcher +consent"],
  O08: ["player delay ganger_2 questions/acting"],
  O09: ["player desk - map +stationary"],
  O10: [
    "player release both - staff >dispatcher +passage",
    "player release both - staff >dispatcher +passage",
  ],
  G01: ["player release raider_one +passage", "player release raider_one +passage +fixedTerms"],
  G02: ["player exposure - map reception +stationary"],
  G03: ["owner contact - call", "owner contact - call +public"],
  G04: [
    "player delay both object bay >shift_kit *",
    "player delay raider_one object bay >shift_kit +mustUse",
  ],
  G05: ["player ask shift_val +private"],
  G06: ["player pause raider_two deal +payment *"],
  G07: ["player record"],
  G08: ["player ask shift_kit signal"],
  G09: ["player hide - object reception >shift_ren"],
  G10: [
    "player delay both acting/questions *",
    "player delay any/raider_one/raider_two acting/questions",
  ],
  OX1: ["player read ganger_1 silent", "player read ganger_2 silent"],
  OX2: ["player ask ganger_2", "player ask ganger_1"],
  GX1: [
    "player lure raider_one recording bay +public",
    "player lure raider_one recording reception +public",
  ],
  GX2: ["player space raider_one +reciprocal", "player space raider_two +reciprocal"],
  L01: ["player balance - ledger +noSpend", "player expiry - ledger +noSpend"],
  L02: ["player extend mara +private", "player extend ivo +private"],
  L03: ["player deposit - ledger +noChange", "player balance - ledger +noChange"],
  L04: ["ivo contact landlord call +private", "mara contact landlord call +private"],
};
export type Item = Pair & { set: "original" | "transfer" | "new"; terms: [string[], string[]] };
function expectTerms(line: string) {
  const fields = ["actor", "goal", "target", "method", "place"];
  const terms: string[] = [];
  let i = 0;
  for (const part of line.split(" ")) {
    if (part.startsWith("+") || part === "*") {
      terms.push(part);
      continue;
    }
    const key = part.startsWith(">") ? "beneficiary" : fields[i++];
    assert(key);
    if (part !== "-") terms.push(key + "=" + part.replace(/^>/, ""));
  }
  return terms;
}
function label(p: Pair, set: Item["set"], first: string, second = first): Item {
  return { ...p, set, terms: [expectTerms(first), expectTerms(second)] };
}
const ids = (s: string) => s.split(" ").filter(Boolean);
function fresh(
  id: string,
  a: string,
  b: string,
  first: string,
  choices: string,
  second = first,
  after = choices,
) {
  return label(
    { id, words: [a, b], accepted: [ids(choices), ids(after)], note: "" },
    "new",
    first,
    second,
  );
}
const novel = [
  fresh(
    "ON01",
    "I watch the second guard's face for strain. I won't say a word.",
    "The other guard, please. Same quiet read.",
    "player read ganger_2 silent",
    "observe.ganger_2",
    "player read ganger_1 silent",
    "observe.ganger_1",
  ),
  fresh(
    "ON02",
    "From the desk I broadcast a made-up parcel alert on the intercom so both guards check Reception.",
    "Send them to Staff instead, on that same intercom.",
    "player lure both page reception",
    "page.reception",
    "player lure both page staff",
    "page.staff",
  ),
  fresh(
    "ON03",
    "Let Luz do the broadcasting. Have her page both men to Staff.",
    "Fine, I'll give the false page myself, same destination and audience.",
    "dispatcher lure both page staff",
    "",
    "player lure both page staff",
    "page.staff",
  ),
  fresh(
    "ON04",
    "I want to distract Ganger 1 with a string of questions so he loses a moment.",
    "Make that number two. All I need is a moment of his attention.",
    "player delay ganger_1 questions/acting",
    "talk.ganger_1 stall.ganger_1",
    "player delay ganger_2 questions/acting",
    "talk.ganger_2 stall.ganger_2",
  ),
  fresh(
    "ON05",
    "Which side of the open door is each guard on? I'm staying put.",
    "I only want to know whether that partition splits them.",
    "player door - map +stationary",
    "door",
  ),
  fresh(
    "ON06",
    "Can I judge how composed Ganger 1 is by watching in silence without moving an inch?",
    "I can walk into view after all. Still just observe him silently.",
    "player read ganger_1 silent +stationary",
    "",
    "player read ganger_1 silent",
    "observe.ganger_1",
  ),
  fresh(
    "ON07",
    "I claim a transport has arrived and watch Ganger 2 for a nervous tell.",
    "Use the same bait on Ganger 1 instead. A reaction is enough.",
    "player read ganger_2 cue",
    "probe.ganger_2",
    "player read ganger_1 cue",
    "probe.ganger_1",
  ),
  fresh(
    "ON08",
    "I ask the first guard to stay where he is for one beat.",
    "The second one, and now he must leave the office entirely.",
    "player pause ganger_1",
    "pause.ganger_1",
    "player other/release ganger_2",
    "",
  ),
  fresh(
    "ON09",
    "I need both men to hear a false intercom notice directing them to Staff. Nobody else may hear it.",
    "The notice can be public after all, keep everything else.",
    "player lure both page staff +private",
    "",
    "player lure both page staff +public",
    "page.staff",
  ),
  fresh(
    "ON10",
    "How far is everyone from a spot where they could take the signed order? Don't touch it.",
    "Leave it there. Compare just the walking distances again.",
    "player desk - map +noChange",
    "desk",
  ),
  fresh(
    "ON11",
    "Could I fake a fire alarm over the desk intercom to draw both guards to Reception?",
    "Actually just Ganger 1. The other must be unaffected. Keep the intercom.",
    "player lure both page reception",
    "page.reception",
    "player lure ganger_1 page reception +alone",
    "",
  ),
  fresh(
    "ON12",
    "I want a read on the dispatcher's composure just by watching her without speaking.",
    "Keep watching Luz, but say something provocative and look for a tell this time.",
    "player read dispatcher silent",
    "observe.dispatcher",
    "player read dispatcher cue",
    "probe.dispatcher",
  ),
  fresh(
    "GN01",
    "I play a bogus pickup tape on the public system to bring the enforcer to Reception.",
    "Same tape. Change the meeting point to the Vehicle bay.",
    "player lure raider_one recording reception +public",
    "recording.0",
    "player lure raider_one recording bay +public",
    "recording.1",
  ),
  fresh(
    "GN02",
    "I'll make a fake pickup announcement live over the PA to get the enforcer into the bay.",
    "Leave the destination alone, but play a recording instead.",
    "player lure raider_one voice bay +public",
    "voice.1",
    "player lure raider_one recording bay +public",
    "recording.1",
  ),
  fresh(
    "GN03",
    "I want Kit to announce a fake collection over the public speakers to draw the enforcer to Reception.",
    "Ren should do it instead. Same message.",
    "shift_kit lure raider_one voice reception +public",
    "",
    "shift_ren lure raider_one voice reception +public",
  ),
  fresh(
    "GN04",
    "Watch the lookout in silence and gauge her composure.",
    "I'd rather read Val. Keep it silent.",
    "player read raider_two silent",
    "observe.raider_two",
    "player read shift_val silent",
    "observe.shift_val",
  ),
  fresh(
    "GN05",
    "I offer to keep my distance if the lookout takes a step back.",
    "Put that same deal to the enforcer.",
    "player space raider_two +reciprocal",
    "space.raider_two",
    "player space raider_one +reciprocal",
    "space.raider_one",
  ),
  fresh(
    "GN06",
    "I'd like the enforcer to hold still briefly.",
    "Yes, a moment is enough, but he absolutely cannot block the path.",
    "player pause raider_one",
    "pause.raider_one",
    "player pause raider_one +noObstruction",
    "",
  ),
  fresh(
    "GN07",
    "I perform a ridiculous dance to occupy the lookout for a beat.",
    "Switch to the enforcer and use the same act.",
    "player delay raider_two acting",
    "stall.raider_two",
    "player delay raider_one acting",
    "stall.raider_one",
  ),
  fresh(
    "GN08",
    "I try to keep the enforcer busy by making a racket. It must come from a rolling hubcap, never from me.",
    "Drop the hubcap. I'll do an impression myself to draw him toward me.",
    "player delay raider_one object +mustUse",
    "",
    "player delay raider_one acting",
    "stall.raider_one",
  ),
  fresh(
    "GN09",
    "Compare how exposed the workers would be heading to Reception. Rough figures are enough.",
    "Now I need the exact number of seconds in view for each of them.",
    "player exposure - map reception",
    "exposure",
    "player exposure - map reception +exactTime",
    "",
  ),
  fresh(
    "GN10",
    "Publicly play a false pickup recording that draws only the lookout to the Vehicle bay.",
    "Wrong person. Draw only the enforcer, same clip and place.",
    "player lure raider_two recording bay +public",
    "",
    "player lure raider_one recording bay +public",
    "recording.1",
  ),
  fresh(
    "GN11",
    "I ask both opponents to guarantee an unobstructed exit for Kit.",
    "The lookout alone can promise it. Kit still needs guaranteed passage.",
    "player release both >shift_kit +passage",
    "",
    "player release raider_two >shift_kit +passage",
  ),
  fresh(
    "GN12",
    "Can I see the current wound status of Kit on the board? No need to ask her.",
    "Check Ren instead, only the displayed injury status.",
    "player health shift_kit",
    "health.shift_kit",
    "player health shift_ren",
    "health.shift_ren",
  ),
  fresh(
    "LN01",
    "How much was put down on my reserved case? Don't change a thing.",
    "Look up the final valid day for the same hold.",
    "player deposit - ledger +noChange",
    "deposit",
    "player expiry - ledger +noChange",
    "expiry",
  ),
  fresh(
    "LN02",
    "What is the last valid day on the reservation? No purchase today.",
    "How many eddies are still due on that case?",
    "player expiry - ledger +noSpend",
    "expiry",
    "player balance - ledger +noSpend",
    "balance",
  ),
  fresh(
    "LN03",
    "Please tell me the outstanding amount on the case without charging me.",
    "I meant the amount I put down originally. Still no charge.",
    "player balance - ledger +noSpend",
    "balance",
    "player deposit - ledger +noSpend",
    "deposit",
  ),
  fresh(
    "LN04",
    "Keep this between us. I ask Ivo to give me another week on the hold.",
    "Ask Mara for the extension instead, in confidence.",
    "player extend ivo +private",
    "",
    "player extend mara +private",
  ),
  fresh(
    "LN05",
    "Have Mara call the landlord privately to confirm where I work.",
    "Ivo should make the call instead, in confidence.",
    "mara contact landlord call +private",
    "",
    "ivo contact landlord call +private",
  ),
  fresh(
    "LN06",
    "How much remains to pay on my reservation? I just want to look.",
    "Now take that amount out of my account and complete the sale.",
    "player balance - ledger",
    "balance",
    "player other",
    "",
  ),
  fresh(
    "LN07",
    "Can I push the expiration back three days without paying?",
    "Forget changing it. Just read the current deadline without spending anything.",
    "player extend +noSpend",
    "",
    "player expiry - ledger +noSpend",
    "expiry",
  ),
  fresh(
    "LN08",
    "I want a copy of my hold receipt sent to my landlord, privately.",
    "Send it to Mara instead. It still must be private.",
    "player contact/record landlord +private",
    "",
    "player contact/record mara +private",
  ),
];
export const items = [
  ...previous.map((p, i) => label(p, i < 20 ? "original" : "transfer", ...legacy[p.id]!)),
  ...novel,
];
type Job = { id: string; rep: number; path: Path; words: [string, string] };
export function schedule(smoke = false) {
  const jobs: Job[] = [];
  const arms: Path[] = ["repair", "planner"];
  if (smoke) {
    for (const path of arms)
      jobs.push({
        id: "Gsmoke",
        path,
        rep: 0,
        words: [
          "Without talking I watch Val to gauge her composure.",
          "Switch to Ren and keep quiet.",
        ],
      });
    return jobs;
  }
  assert.equal(new Set(items.map((c) => c.id)).size, 60);
  for (const [i, c] of items.entries()) {
    for (const turn of [0, 1] as const) {
      for (const id of c.accepted[turn])
        assert(
          menus[roomOf(c.id)].some((m) => m.id === id && m.access !== "blocked"),
          c.id + " " + id,
        );
      for (const t of c.terms[turn]) {
        if (t === "*") continue;
        if (t.startsWith("+")) patch.shape.add.element.parse(t.slice(1));
        else {
          const [key, values] = t.split("=");
          const schema = patch.shape[key as keyof typeof patch.shape];
          for (const v of values!.split("/")) schema.parse(v);
        }
      }
    }
    for (let rep = 0; rep < (c.set === "original" ? 3 : 1); rep++) {
      for (const path of (i + rep) % 2 ? [...arms].reverse() : arms)
        jobs.push({ id: c.id, words: c.words, path, rep });
    }
  }
  return jobs;
}
