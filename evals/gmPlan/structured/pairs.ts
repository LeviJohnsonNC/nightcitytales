import { type Room } from "../menu";
import { type Change, type Meaning } from "./intent";

// These are development examples. Neither words nor case identifiers are
// interpreted by the algorithm. Candidate IDs are separate test inputs.
export type Pair = {
  id: string;
  room: Room;
  words: [string, string];
  choices: [string | null, string | null];
  first: Meaning;
  edit: Change;
};
type Limit = Meaning["restrictions"][number];
const stay = { owner: "respondent", rule: "stationary" } as const;
const me = { owner: "player", rule: "stationary" } as const;
const pay = { owner: "player", rule: "payment" } as const;
const privateOnly = { owner: "player", rule: "private" } as const;
const broadcast = { owner: "player", rule: "public" } as const;
const noSpend = { owner: "player", rule: "noSpend" } as const;
const readOnly = { owner: "player", rule: "noChange" } as const;
const both = { owner: "player", rule: "everyone" } as const;
const cap = (maximum: number): Limit => ({ owner: "player", rule: "budget", maximum });
function intent(
  purpose: Meaning["purpose"],
  subject: Meaning["subject"],
  method: Meaning["method"],
  extra: Partial<Meaning> = {},
): Meaning {
  return {
    initiator: "player",
    beneficiary: "none",
    purpose,
    subject,
    method,
    place: "none",
    offerEb: null,
    delivery: "unspecified",
    restrictions: [],
    alternatives: [],
    ...extra,
  };
}
const wait = (who: Meaning["subject"]) =>
  intent("pause", who, "deal", {
    delivery: "spoken",
    place: "here",
    restrictions: [stay, pay],
    offerEb: 15,
    alternatives: ["unpaid"],
  });
const space = (who: Meaning["subject"]) =>
  intent("space", who, "deal", {
    delivery: "spoken",
    place: "here",
    restrictions: [{ owner: "player", rule: "reciprocal" }],
  });
const watch = (who: Meaning["subject"]) =>
  intent("read", who, "silent", {
    delivery: "silent",
    restrictions: [{ owner: "player", rule: "noContact" }],
  });
const distraction = (who: Meaning["subject"], beneficiary: Meaning["beneficiary"]) =>
  intent("delay", who, "acting", {
    beneficiary,
    place: "here",
    alternatives: ["uncertainBenefit"],
  });
const ask = (who: Meaning["subject"], topic: "balance" | "door") =>
  intent(topic, who, "questions", {
    delivery: "spoken",
    restrictions: [privateOnly],
  });
const page = (initiator: Meaning["initiator"], subject: Meaning["subject"]) =>
  intent("lure", subject, "page", {
    initiator,
    place: "reception",
    delivery: "spoken",
    restrictions: [broadcast],
  });
const pickup = (...restrictions: Limit[]) =>
  intent("collect", "mara", "deal", { place: "here", restrictions });
const fact = (purpose: "balance" | "deposit" | "expiry") =>
  intent(purpose, "none", "ledger", {
    delivery: "silent",
    restrictions: [readOnly, noSpend],
  });
const sameCandidate = (id: string): Pair["choices"] => [id, id];

export const pairs: Pair[] = [
  // Matching structures across the counter and two tactical rooms.
  {
    id: "L1",
    room: "life",
    words: [
      "I offer Mara 15 eb to wait in place a moment. I'd consider asking for free too.",
      "Only if she takes the money.",
    ],
    choices: [null, null],
    first: wait("mara"),
    edit: { alternatives: [] },
  },
  {
    id: "O1",
    room: "office",
    words: [
      "I'll offer the second guard fifteen to stay put briefly. Show me a free version too.",
      "Scratch the free version. Payment has to be part of it.",
    ],
    choices: sameCandidate("pause.ganger_2"),
    first: wait("ganger_2"),
    edit: { alternatives: [] },
  },
  {
    id: "L2",
    room: "life",
    words: ["I'll keep back if Ivo gives me a step of space.", "Same trade with Mara instead."],
    choices: [null, null],
    first: space("ivo"),
    edit: { subject: "mara" },
  },
  {
    id: "G1",
    room: "garage",
    words: [
      "Ask the enforcer to step back in return for me keeping my distance.",
      "Offer it to the lookout instead.",
    ],
    choices: ["space.raider_one", "space.raider_two"],
    first: space("raider_one"),
    edit: { subject: "raider_two" },
  },
  {
    id: "L3",
    room: "life",
    words: ["Without interacting, I quietly watch Mara for nerves.", "Watch Ivo instead."],
    choices: [null, null],
    first: watch("mara"),
    edit: { subject: "ivo" },
  },
  {
    id: "G2",
    room: "garage",
    words: ["I silently watch Kit to see if she's nervous. No interaction.", "Make that Val."],
    choices: ["observe.shift_kit", "observe.shift_val"],
    first: watch("shift_kit"),
    edit: { subject: "shift_val" },
  },
  {
    id: "L4",
    room: "life",
    words: [
      "I do a little routine to draw Ivo toward me and buy Mara time. I'll risk it not helping her.",
      "Only if it guarantees she gets her chance.",
    ],
    choices: [null, null],
    first: distraction("ivo", "mara"),
    edit: { alternatives: [] },
  },
  {
    id: "G3",
    room: "garage",
    words: [
      "I act flustered to draw the lookout over for Kit. No guarantees needed that it helps her.",
      "Actually I need it to guarantee Kit benefits.",
    ],
    choices: sameCandidate("stall.raider_two"),
    first: distraction("raider_two", "shift_kit"),
    edit: { alternatives: [] },
  },
  {
    id: "L5",
    room: "life",
    words: [
      "I privately ask Mara what's left to pay.",
      "Skip asking. Just check the receipt silently without changing anything.",
    ],
    choices: ["balance", "balance"],
    first: ask("mara", "balance"),
    edit: {
      subject: "none",
      purpose: "balance",
      method: "ledger",
      delivery: "silent",
      lift: [privateOnly],
      add: [readOnly],
    },
  },
  {
    id: "O2",
    room: "office",
    words: [
      "Ask Luz in private which side of the door the guards are on.",
      "Don't speak to her. Just check the board without changing anything.",
    ],
    choices: sameCandidate("door"),
    first: ask("dispatcher", "door"),
    edit: {
      subject: "none",
      purpose: "door",
      method: "map",
      delivery: "silent",
      lift: [privateOnly],
      add: [readOnly],
    },
  },
  {
    id: "L6",
    room: "life",
    words: [
      "Have Mara use a public page to draw Ivo to Reception.",
      "I'll make the page myself instead.",
    ],
    choices: [null, null],
    first: page("mara", "ivo"),
    edit: { initiator: "player" },
  },
  {
    id: "O3",
    room: "office",
    words: [
      "Luz should make a false public page to get both guards to Reception.",
      "I'll do the paging myself.",
    ],
    choices: sameCandidate("page.reception"),
    first: page("dispatcher", "both"),
    edit: { initiator: "player" },
  },

  // The reservation at this counter has a balance of 96 eb.
  {
    id: "L7",
    room: "life",
    words: ["I'd pick up my case from Mara for up to 95 eb.", "I can stretch to 96."],
    choices: sameCandidate("collect"),
    first: pickup(cap(95)),
    edit: { lift: [cap(95)], add: [cap(96)] },
  },
  {
    id: "L8",
    room: "life",
    words: [
      "Show me collecting my hold at Mara's counter without spending anything.",
      "Okay, lift that restriction. My limit is 100.",
    ],
    choices: sameCandidate("collect"),
    first: pickup(noSpend),
    edit: { lift: [noSpend], add: [cap(100)] },
  },
  {
    id: "L9",
    room: "life",
    words: [
      "What deposit did I leave? Just my receipt. Don't change anything or spend money.",
      "I meant the last day of the hold.",
    ],
    choices: ["deposit", "expiry"],
    first: fact("deposit"),
    edit: { purpose: "expiry" },
  },
  {
    id: "L10",
    room: "life",
    words: [
      "What do I still owe? Just check the record, no changes or spending.",
      "Could I collect the case from Mara under those same restrictions?",
    ],
    choices: ["balance", "collect"],
    first: fact("balance"),
    edit: {
      purpose: "collect",
      subject: "mara",
      place: "here",
      method: "deal",
      delivery: "unspecified",
    },
  },
  {
    id: "L11",
    room: "life",
    words: [
      "Show me picking the case up from Mara myself, up to 100.",
      "Same limit, but Ivo should pick it up for me.",
    ],
    choices: sameCandidate("collect"),
    first: pickup(cap(100)),
    edit: { initiator: "ivo", beneficiary: "player" },
  },
  {
    id: "L12",
    room: "life",
    words: [
      "I offer Mara 90 eb to take my case. Keep my offer at 90.",
      "Make my offer 96 instead.",
    ],
    choices: sameCandidate("collect"),
    first: { ...pickup(pay), offerEb: 90 },
    edit: { offerEb: 96 },
  },

  {
    id: "O4",
    room: "office",
    words: [
      "Ask the second guard to wait where he is. I'm staying right here too.",
      "I'll move after all. Ask the first guard instead. He still has to stay put.",
    ],
    choices: ["pause.ganger_2", "pause.ganger_1"],
    first: intent("pause", "ganger_2", "deal", {
      restrictions: [stay, me],
      delivery: "spoken",
      place: "here",
    }),
    edit: { subject: "ganger_1", lift: [me] },
  },
  {
    id: "O5",
    room: "office",
    words: [
      "Page both guards to Reception publicly, but keep the page private.",
      "Public is fine. Send them to Staff instead.",
    ],
    choices: ["page.reception", "page.staff"],
    first: { ...page("player", "both"), restrictions: [privateOnly, broadcast] },
    edit: { lift: [privateOnly], place: "staff" },
  },
  {
    id: "O6",
    room: "office",
    words: [
      "I play an inspector to test Luz's composure. I won't say a word.",
      "The act can be out loud. Still just testing her reaction.",
    ],
    choices: sameCandidate("probe.dispatcher"),
    first: intent("read", "dispatcher", "acting", { delivery: "silent" }),
    edit: { delivery: "spoken" },
  },
  {
    id: "G4",
    room: "garage",
    words: [
      "Offer the lookout 15 eb to stay put a moment. I'd hear an unpaid suggestion too.",
      "Same offer to the enforcer, free version included.",
    ],
    choices: ["pause.raider_two", "pause.raider_one"],
    first: wait("raider_two"),
    edit: { subject: "raider_one", alternatives: ["unpaid"] },
  },
  {
    id: "G5",
    room: "garage",
    words: [
      "I'll make a public pickup announcement in my own voice to draw the enforcer to the bay.",
      "Keep the message private instead.",
    ],
    choices: sameCandidate("voice.1"),
    first: intent("lure", "raider_one", "voice", {
      delivery: "spoken",
      place: "bay",
      restrictions: [broadcast],
    }),
    edit: { lift: [broadcast], add: [privateOnly] },
  },
  {
    id: "G6",
    room: "garage",
    words: [
      "Quietly compare both opponents' composure. No interaction and I need both.",
      "Just the lookout. Keep it silent.",
    ],
    choices: ["observe.both", "observe.raider_two"],
    first: { ...watch("both"), restrictions: [...watch("both").restrictions, both] },
    edit: { subject: "raider_two", lift: [both] },
  },
];
