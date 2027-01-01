import { expect, it } from "vitest";
import { backAtWorkplace, workMessage } from "../jobReturn";
import { personalHistory } from "@/features/atlas/personalMap";
import { settlementFrom } from "@/features/play/settlementReport";
import { lastWorkTogether } from "@/features/campaign/previously";
import type { CampaignEvent } from "@/lib/backend";

const name = "Fixie";
const npc = { name, npc_id: "fixie", status: "alive" };
const contact = {
  key: "fixie",
  name,
  call: "Can we get our stories straight?",
  fact: "You brought it back.",
  cost: "Your lesson put her on the list.",
};
const places = [
  { at: "a13", sight: "The bicycle bell is back." },
  { at: "u6", sight: "Her badge is on the board." },
];
const job: CampaignEvent = {
  campaign_id: "one",
  created_at: "2026-12-31",
  beat_id: null,
  roll: null,
  id: "one",
  seq: 3,
  type: "job_settled",
  summary: "By hand",
  data: {
    missionId: "suits",
    placeKey: "a13",
    day: 5,
    people: [{ name, key: "fixie", before: null, after: 2 }],
    jobAfter: { contacts: [contact], places },
  },
};
const msg = {
  key: "moved_fixie",
  npcKey: "fixie",
  title: "Fixie",
  summary: "",
  status: "live",
  severity: 3,
  category: "opportunity",
  dueDay: 10,
  data: { why: "calls", matter: "work_one" },
} as const;
it("puts a real consequence at each address, with a single entry at the job's starting place", () => {
  const history = personalHistory([job, job]);
  expect(history.get("a13")).toEqual([
    { kind: "change", day: 5, title: job.summary, detail: places[0]!.sight },
  ]);
  expect(history.get("u6")?.[0]?.detail).toBe(places[1]!.sight);
  expect(history.size).toBe(2);
  expect(settlementFrom([job])?.people[0]?.cost).toBe(contact.cost);
  expect(lastWorkTogether([job], "fixie")).toBe(contact.cost);
  expect(lastWorkTogether([job], "somebody")).toBeNull();
  expect(lastWorkTogether([job], "fixie", "Someone else")).toBeNull();
});
it("shows the change on returning, not from yesterday's trip or on every turn", () => {
  const trip = { type: "travelled", seq: 8, data: { to: "u6" } };
  const opening = { type: "life_narration", seq: 9, data: {} };
  expect(backAtWorkplace([trip, opening], [job], "u6")).toBe(places[1]!.sight);
  expect(backAtWorkplace([trip, opening, opening], [job], "u6")).toBeNull();
  expect(backAtWorkplace([trip, opening], [job], "a13")).toBeNull();
  expect(backAtWorkplace([trip], [{ ...job, seq: 10 }], "u6")).toBeNull();
  expect(backAtWorkplace([job], [job], "u6")).toBeNull();
});
it("only a real, unanswered message from this person can offer a draft", () => {
  const reply = workMessage([msg], [job], [npc], 7);
  expect(reply).toMatchObject({ name, words: contact.call, draft: expect.stringContaining(name) });
  expect(workMessage([], [job], [npc], 7)).toBeNull();
  expect(workMessage([msg], [job], [npc], 5)).toBeNull();
  expect(workMessage([{ ...msg, key: "moved_another" }], [job], [npc], 7)).toBeNull();
  expect(workMessage([msg], [job], [npc], 10)).toBeNull();
  expect(workMessage([msg], [job], [{ ...npc, status: "dead" }], 7)).toBeNull();
  expect(workMessage([msg], [job], [{ ...npc, name: "Someone else" }], 7)).toBeNull();
  expect(workMessage([{ ...msg, npcKey: "someone_else" }], [job], [npc], 7)).toBeNull();
  const next = { ...job, id: "later", seq: 7, data: { brokerKey: "fixie" } };
  expect(workMessage([msg], [next, job], [npc], 7)).toBeNull();
});
