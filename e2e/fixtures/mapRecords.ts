// Playwright substitutes these two functions at the backend boundary.
// Persistence here is per browser test, including across a reload.
import type { CampaignFlag, CampaignEvent } from "@/lib/backend";

const name = (id: string) => "test-map:" + id;
export function flagsFor(id: string): CampaignFlag[] {
  const flags = JSON.parse(sessionStorage.getItem(name(id)) ?? "{}");
  return Object.entries(flags).map(
    ([flag, value]) => ({ flag, value, campaign_id: id }) as CampaignFlag,
  );
}
export async function setCampaignFlag(id: string, flag: string, value: boolean) {
  if (sessionStorage.getItem("test-offline")) throw new Error("Offline");
  const flags = Object.fromEntries(flagsFor(id).map((f) => [f.flag, f.value]));
  sessionStorage.setItem(name(id), JSON.stringify({ ...flags, [flag]: value }));
  return flagsFor(id).find((f) => f.flag === flag);
}

function memory(seq: number, type: string, data: unknown, summary: string) {
  return { id: "old-" + seq, seq, type, data, summary } as CampaignEvent;
}
const records = [
  memory(
    5,
    "life_fight_settled",
    {
      day: 1,
      encounterId: "brawl",
      report: "You walked out through a wall of smoke.",
      marks: { at: "d4", loud: true },
    },
    "The last round at Totentanz",
  ),
  memory(
    6,
    "people_remember",
    {
      people: {
        memories: [
          {
            id: "low",
            day: 1,
            kind: "kindness",
            at: "g6",
            who: "Silk",
            name: "Silk",
            fact: "You smuggled her brother out of the Glen.",
          },
        ],
      },
    },
    "",
  ),
  memory(
    7,
    "job_settled",
    {
      day: 2,
      placeKey: "s4",
      evidenceEnding: "leaked",
      frame: { title: "Broken Circuit" },
      opposition: "private opposition",
    },
    "Job settled",
  ),
  memory(
    8,
    "life_fight_settled",
    { day: 2, marks: { at: "d4", undone: true } },
    "Abandoned timeline",
  ),
  memory(
    9,
    "life_fight_settled",
    { day: 2, encounterId: "bar", report: "No one was hurt.", marks: { at: "g6", quiet: true } },
    "You stood down.",
  ),
];
export async function listLatestCampaignEventsOfTypes(
  _id: string,
  types: string[],
  limit: number,
  before: number | null,
) {
  if (sessionStorage.getItem("test-history-offline")) throw new Error("Offline");
  const older = new URLSearchParams(location.search).has("archive")
    ? Array.from({ length: 150 }, (_, i) =>
        memory(
          10 + i,
          "life_fight_settled",
          { day: 3, marks: { at: "g6", undone: true } },
          "Discarded",
        ),
      )
    : [];
  return [...records, ...older]
    .filter((row) => types.includes(row.type) && (before === null || row.seq < before))
    .slice(-limit);
}
