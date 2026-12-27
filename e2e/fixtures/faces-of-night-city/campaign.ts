// Loaded only through Playwright's route substitutions. Reuse the Life
// campaign adapter. Both a reload and a new turn start with a real ledger.
import { CAMPAIGN_ID, fakeBackend, freshDb } from "@/features/life/__tests__/lifeTurnHarness";
import { CAST_PLAN_KEY } from "@/engine/cast";
import { stableKey } from "@/engine/mission";
import type { Json } from "@/lib/backend";
import { fixers, ripperdocs } from "./contacts";

const people = {
  ...fixers,
  ...ripperdocs,
  gio: ["g6", "Downstairs bar", "Gio Katz", "You want the story or just the name?"],
  tavi: ["g6", "Dance floor", "Tavi Yoo", "Four beats. Watch the lights."],
  lenora: ["g6", "Velvet alcove", "Lenora Winn", "There’s room. Mind the heels."],
  merle: ["t10", "Rink rail", "Merle Cade", "One lap first. Then we’ll talk."],
  winnie: ["t10", "Rink rail", "Winnie Jet", "Hear it? Right under the wheels."],
  zuzu: ["t10", "Padded booth", "Zuzu Max", "You should see the other wheel."],
  olin: ["t10", "Rinkside bar", "Olin Soto", "You know the words to this one?"],
  harlan: ["t9", "Front stoop", "Harlan Poe", "That one’s for doors. Dogs get the loud one."],
  ayu: ["t9", "Palms courtyard", "Ayu Lin", "Give it a week. You’ll see."],
  inez: ["t9", "Burning Bright Bodega", "Inez Solano", "Leave a little room for the bread."],
  ilsa: ["g6", "Velvet alcove", "Ilsa Bräun", "I can give you a minute."],
  kit: ["g6", "Downstairs bar", "Kit Mwangi", "Buy the name. The story’s free."],
  door: ["g6", "Downstairs bar", "The bouncer", "Those stairs go all the way up."],
  keeper: ["o3", "Counter", "Mama Ishii", "Still warm. You can check."],
} as const;
export type Person = keyof typeof people;
export type Shot = {
  who: Person;
  day?: number;
  minute?: number;
  cut?:
    "anonymous" | "mention" | "ambiguous" | "call" | "look" | "item" | "away" | "dead" | "travel";
};
let db = freshDb();
export const api = fakeBackend(() => db);

function append(type: string, summary: string, data: Json) {
  void api.appendCampaignEvent({ campaign_id: CAMPAIGN_ID, type, summary, data });
}

export function visit({ who, day = 1, minute = 1315, cut }: Shot, words?: string) {
  const [at, where, name, line] = people[who];
  db = freshDb({ location: at, day });
  db.campaign.minute = minute;
  const doc = who in ripperdocs;
  const contact = doc || who in fixers || who === "kit" || who === "ilsa";
  const id = contact ? stableKey(name) : who === "keeper" ? "street@o3" : who;
  // Choose the named fixture in the real campaign seed. For an absent
  // speaker choose someone else in the same role, even if seed 1 drew them.
  const present = contact && cut !== "away";
  const fixer = present && !doc ? name : who === "rosalind" ? "Kit Mwangi" : "Rosalind Achebe";
  const ripperdoc = present && doc ? name : who === "reg" ? "Meiling Zhou" : "Reg Amankwah";
  Object.assign(db.character.lifepath!.general!, {
    [CAST_PLAN_KEY]: { seed: 1, picks: { fixer, ripperdoc } },
  });
  if (contact && cut === "dead") {
    void api.saveCampaignNpc(CAMPAIGN_ID, id, { name });
    db.npcs[0]!.status = "dead";
  }
  const speaker =
    who === "door"
      ? { id: "club-bouncer", kind: "walkon" }
      : { id, kind: contact ? "contact" : "person" };
  append("life_narration", "The lights come on.", {
    title: where,
    at,
    gm_notes: { where, view: { at } },
  });
  const questions: Partial<Record<Person, string>> = {
    merle: "Can we talk?",
    harlan: "What’s with the bells?",
    keeper: "How fresh is it?",
  };
  append(
    "player_input",
    words ?? (cut === "look" ? "I look around." : (questions[who] ?? "What’s the story?")),
    {
      requestId: "local",
    },
  );
  const voice =
    cut === "call"
      ? { contactKey: id, role: doc ? "Ripperdoc" : "Fixer", direction: "incoming", name }
      : null;
  append(
    "life_narration",
    cut === "mention"
      ? "Someone mentions Gio Katz and Tavi Yoo."
      : cut === "ambiguous"
        ? "Gio and Tavi look up. “Who’s asking?”"
        : cut === "look" && who === "gio"
          ? "The ice cracks. Blue light runs under the bar."
          : (cut === "anonymous" ? "The bartender" : name) + " replies, “" + line + "”",
    {
      title: where,
      at,
      gm_notes: {
        where,
        ...(cut !== "ambiguous" && { view: { at, ...(cut === "mention" ? {} : { speaker }) } }),
      },
      ...(voice && { agentCall: voice }),
      ...(who === "door" && {
        walkOns: [{ subject: "club-bouncer", gender: "male", face: "club-bouncer-male-young" }],
      }),
    },
  );
  if (cut === "item")
    append("inventory_changed", "Picked it up.", {
      request_id: "local",
      mode: "take",
      item_id: "braindance_viewer",
      quantity: 1,
    });
  if (cut === "travel") {
    append("travelled", "Across town.", { from: at, to: "p4" });
    db.campaign.location_key = "p4";
  }
}
visit(JSON.parse(new URLSearchParams(location.search).get("shot") ?? '{"who":"gio"}') as Shot);
// Only the remote turn is replaced. Keep LifeScreen submission and invalidation.
export async function liveTurn(_bundle: unknown, words: string) {
  await new Promise<void>((resolve) =>
    window.addEventListener("answer", () => resolve(), { once: true }),
  );
  visit({ who: "gio", cut: "look" }, words);
}
