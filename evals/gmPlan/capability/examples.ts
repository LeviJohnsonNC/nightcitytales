import { amend, type Plan, type Edit, type Restriction } from "./plan";
import { review } from "./review";
import { counterFixture } from "./capabilities";
import type { Room } from "../menu";

// These hand-encoded turns test the new inputs in isolation. The prose is
// documentation for reviewers. It is never parsed or supplied to review().
const stay = { owner: "player", rule: "stationary" } as const;
const quiet = { owner: "player", rule: "private" } as const;
const cap: Restriction = { owner: "player", rule: "budget", maximum: 90 };
export const bargain: Plan = {
  choice: "pause.raider_two",
  purpose: "pause",
  method: "deal",
  place: "here",
  initiator: "player",
  subject: "raider_two",
  beneficiary: "none",
  restrictions: [
    { owner: "respondent", rule: "stationary" },
    { owner: "player", rule: "payment" },
  ],
  alternatives: [],
};
export const page: Plan = {
  choice: "page.reception",
  purpose: "lure",
  method: "page",
  place: "reception",
  initiator: "player",
  subject: "both",
  beneficiary: "none",
  restrictions: [quiet, stay],
  alternatives: [],
};
export const purchase: Plan = {
  choice: "collect",
  purpose: "collect",
  method: "deal",
  place: "here",
  initiator: "player",
  subject: "mara",
  beneficiary: "player",
  restrictions: [cap, { owner: "ivo", rule: "noSpend" }],
  alternatives: [],
};
type Example = {
  room: Room;
  initial: Plan;
  words: string;
  changes: readonly [string, Edit][];
};
const conversations: Example[] = [
  {
    room: "office",
    initial: page,
    words: "I want to trick both guards into going to Reception with a private page. I won't move.",
    changes: [
      ["Change the destination to Staff.", { choice: "page.staff", place: "staff" }],
      [
        "Let the entire office hear it.",
        { lift: [quiet], add: [{ owner: "player", rule: "public" }] },
      ],
      ["I can walk to the desk after all.", { lift: [stay] }],
      ["Luz has to do the announcement herself.", { initiator: "dispatcher" }],
    ],
  },
  {
    room: "garage",
    initial: bargain,
    words: "I offer the lookout cash to stay put briefly. It must be paid.",
    changes: [
      ["I'd consider an unpaid pause, too.", { alternatives: ["unpaid"] }],
      [
        "Try the same proposal with the enforcer.",
        { choice: "pause.raider_one", subject: "raider_one" },
      ],
      ["I also need to stay where I am.", { add: [stay] }],
      ["I can move again. The enforcer still has to stay put.", { lift: [stay] }],
      [
        "Only if that clears the way for Kit.",
        { beneficiary: "shift_kit", add: [{ owner: "player", rule: "noObstruction" }] },
      ],
    ],
  },
  {
    room: "life",
    initial: purchase,
    words: "I want my case from Mara. I'll pay up to 90. Leave Ivo's money alone.",
    changes: [
      [
        "Raise my limit to 100, still nothing from Ivo.",
        { lift: [cap], add: [{ owner: "player", rule: "budget", maximum: 100 }] },
      ],
      ["Actually I need Ivo to pay for it.", { add: [{ owner: "ivo", rule: "payment" }] }],
      [
        "Forget that. I'll pay, but Mara needs to give the case to Ivo.",
        { lift: [{ owner: "ivo", rule: "payment" }], beneficiary: "ivo" },
      ],
      [
        "I can take it myself, as long as this is private.",
        { beneficiary: "player", add: [quiet] },
      ],
      ["Open counter is okay. Keep the spending limits.", { lift: [quiet] }],
    ],
  },
];
export function examples() {
  return conversations.map(({ room, initial, words, changes }) => {
    const counter = room === "life" ? counterFixture() : undefined;
    let plan = initial;
    const entry = (words: string) => ({ room, words, plan, ...review(room, plan, counter) });
    return [
      entry(words),
      ...changes.map(([w, edit]) => {
        plan = amend(plan, edit);
        return entry(w);
      }),
    ];
  });
}
