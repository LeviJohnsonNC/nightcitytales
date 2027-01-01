/** Which job comes next, and who out of the player's own life could be in it. */
import { describe, expect, it } from "vitest";
import {
  findFactionIn,
  generateJob,
  isOpenJob,
  isTale,
  JOB_TIERS,
  jobIdForSeed,
  PLOTS,
  readTaleId,
  seededRng,
  seedFromJobId,
  STORIES,
  taleId,
  taleStory,
  truthIn,
  type FactionId,
} from "@/engine";
import type { CampaignEvent, CampaignNpc } from "@/lib/backend";
import { workReferral, wordFrom, lookingFor, referralLine } from "@/engine/tales/reputation";
import { drawJob, heardAbout, kindDue, stillStands, tiesFrom, type Work } from "../nextJob";

const work = (over: Partial<Work> = {}): Work => ({
  offered: [],
  known: new Set(["watson"]),
  filter: { tier: JOB_TIERS[0]!, hostile: new Set() },
  ties: [],
  after: null,
  taken: ["Vega Moss"],
  ...over,
});
/** A quick job somebody has had. */
const QUICK = jobIdForSeed(
  Array.from({ length: 99 }, (_, i) => i).find((i) => !generateJob(i).retired)!,
);
const idOf = (job: number | string) => (typeof job === "number" ? jobIdForSeed(job) : job);

describe("which job comes next", () => {
  it("is a quick one, then two with a story for every quick one, for good", () => {
    const rng = seededRng(8);
    let at = work();
    const kinds: string[] = [];
    for (let i = 0; i < 13; i++) {
      const job = drawJob(at, rng);
      expect(stillStands(job, at)).toBe(true);
      const id = idOf(job);
      if (!i) expect(isOpenJob(generateJob(job as number))).toBe(true);
      kinds.push(isTale(id) ? "tale" : "quick");
      at = { ...at, offered: [...at.offered, id] };
    }
    expect(kinds.join(" ")).toBe(
      "quick tale tale quick tale tale quick tale tale quick tale tale quick",
    );
  });

  it("revalidates a candidate when a character changes tier, needs a reader or has already heard about it", () => {
    const first = drawJob(work(), seededRng(28)) as number;
    const higher = work({ filter: { tier: JOB_TIERS.at(-1)!, hostile: new Set() } });
    expect(stillStands(first, higher)).toBe(false);
    expect(stillStands(drawJob(higher, seededRng(3)), higher)).toBe(true);
    const reader = work({ filter: { ...higher.filter, reader: true } });
    expect(
      stillStands(
        drawJob(reader, () => 0),
        reader,
      ),
    ).toBe(true);
    const posted = work({
      offered: [
        idOf(first),
        taleId({ plot: PLOTS[0]!.id, seed: 1, tier: 0 }),
        taleId({ plot: PLOTS[1]!.id, seed: 2, tier: 0 }),
      ],
    });
    expect(stillStands(first, posted)).toBe(false);
    const previous = drawJob(work(), () => 0);
    const next = drawJob({ ...posted, offered: [idOf(previous), ...posted.offered] }, () => 0);
    expect(next).not.toBe(previous);
  });

  it("grounds the backer, the relationship and the past in current history", () => {
    const tie = { key: "kid", name: "Kid Zero", is: "Met at work", feels: "warm" } as const;
    const at = work({ offered: [QUICK], ties: [tie], after: "That time" });
    const age = { plot: PLOTS[0]!.id, seed: 4, tier: 0 as const, tie, after: "That time" };
    const id = taleId(age);
    expect(stillStands(id, at)).toBe(true);
    expect(stillStands(id, { ...at, after: null })).toBe(false);
    expect(stillStands(id, { ...at, ties: [{ ...tie, feels: "sour" }] })).toBe(false);
    expect(stillStands(id, { ...at, filter: { tier: JOB_TIERS[1]!, hostile: new Set() } })).toBe(
      false,
    );
    expect(stillStands(taleId({ ...age, foe: "arasaka" }), at)).toBe(false);
    const jobs = Array.from({ length: 900 }, (_, seed) => generateJob(seed));
    const q = jobs.find(
      (m) =>
        isOpenJob(m) &&
        stillStands(seedFromJobId(m.id)!, work()) &&
        findFactionIn(m.offer?.patronOrg),
    )!;
    const employer = findFactionIn(q.offer?.patronOrg)!;
    expect(
      stillStands(
        seedFromJobId(q.id)!,
        work({ filter: { ...at.filter, hostile: new Set([employer]) } }),
      ),
    ).toBe(false);
  });

  it("does not count the big ones, which come round when they are ready to", () => {
    const [a, b] = PLOTS.map((p, seed) => taleId({ plot: p.id, seed, tier: 0 }));
    expect(kindDue({ offered: [a!, STORIES[0]!.id] })).toBe("tale");
    expect(kindDue({ offered: [a!, b!, STORIES[0]!.id] })).toBe("quick");
  });

  it("does not count a job the game no longer has", () => {
    const old = ["night-at-the-opera", "warehouse_manifest", jobIdForSeed(4)];
    expect(generateJob(4).retired).toBe(true);
    expect(kindDue({ offered: old })).toBe("quick");
    expect(stillStands(4, work())).toBe(false);
  });

  it("goes through every plot before any comes round again, and then with something else in it", () => {
    const rng = seededRng(21);
    const offered: string[] = [];
    const plots = () => offered.map((id) => readTaleId(id)!.plot);
    for (let i = 0; i < PLOTS.length * 2; i++) {
      // Only what has a story: the quick ones between are neither here nor there.
      const quick = [QUICK];
      offered.push(drawJob(work({ offered: [...offered, ...quick] }), rng) as string);
    }
    const [first, second] = [plots().slice(0, PLOTS.length), plots().slice(PLOTS.length)];
    expect(new Set(first).size).toBe(PLOTS.length);
    expect(new Set(second).size).toBe(PLOTS.length);
    for (const id of offered.slice(PLOTS.length)) {
      const before = offered.find((x) => readTaleId(x)!.plot === readTaleId(id)!.plot)!;
      expect(truthIn(id), id).not.toBe(truthIn(before));
    }
  });

  it("is nobody hostile's, and calls nobody by a name they know already", () => {
    const rng = seededRng(3);
    const hostile = new Set<FactionId>(["arasaka", "militech"]);
    const taken = ["Yusuf Tarkovic", "Petra Zapata"];
    for (let i = 0; i < 18; i++) {
      const filter = { tier: JOB_TIERS[i % JOB_TIERS.length]!, hostile };
      const story = taleStory(drawJob(work({ offered: [QUICK], filter, taken }), rng) as string)!;
      const employer = findFactionIn(story.offer.clientOrg);
      expect(employer && hostile.has(employer)).toBeFalsy();
      for (const { name } of story.people)
        expect(name).not.toMatch(/\b(Yusuf|Tarkovic|Petra|Zapata)\b/);
      expect(readTaleId(story.id)!.tier).toBe(i % JOB_TIERS.length);
    }
  });

  it("is thought of again when somebody in it has died", () => {
    const tie = { feels: "warm", key: "wren", name: "Wren", is: "An old friend" } as const;
    const id = taleId({ plot: PLOTS[0]!.id, seed: 4, tier: 0, tie });
    expect(stillStands(id, work({ offered: [QUICK], ties: [tie] }))).toBe(true);
    expect(stillStands(id, work({ offered: [QUICK] }))).toBe(false);
    expect(stillStands("tale-nowhere-00000001-0", work())).toBe(false);
  });
});

const npc = (npc_id: string | null, name: string, disposition: number, data: object, over = {}) =>
  ({ id: name, npc_id, name, disposition, status: "alive", data, ...over }) as CampaignNpc;
const cast = (role: string) => ({
  role,
  dossier: { wants: "a", fear: "b", secret: "c", breakingPoint: "d" },
});
const met = (is: string) => ({ met: { is, was: { who: "someone", at: "e3" }, day: 2 } });

describe("who could be in it", () => {
  it("is anybody with a feeling about them who is alive, and never whoever is ringing", () => {
    const ties = tiesFrom(
      [
        npc("met_ada", "Ada", 2, met("tends bar at the Vault. Knows a song.")),
        npc("met_bo", "Bo", -2, met("")),
        npc("met_cy", "Cy", 0, met("a stranger")),
        npc("met_dee", "Dee", 3, met("a medtech"), { status: "dead" }),
        npc("met_eve", "Eve", 3, met("a medtech")),
        npc(null, "Fay", 3, met("a medtech")),
        npc("gus", "Gus", 3, {}),
      ],
      ["Eve"],
    );
    expect(ties).toEqual([
      { feels: "warm", key: "met_ada", name: "Ada", is: "Tends bar at the Vault" },
      { feels: "sour", key: "met_bo", name: "Bo", is: "Somebody you have met" },
    ]);
  });

  it("is a friend or an enemy, but not a landlord with a gun", () => {
    const six = (["fixer", "ripperdoc", "landlord", "friend", "enemy"] as const).map((r) =>
      npc(r, r, r === "ripperdoc" || r === "friend" || r === "fixer" ? 2 : -2, cast(r)),
    );
    expect(tiesFrom(six).map((t) => [t.feels, t.key])).toEqual([
      ["warm", "ripperdoc"],
      ["warm", "friend"],
      ["sour", "enemy"],
    ]);
  });

  it("has heard about the last job only if somebody paid for it", () => {
    const { id, title } = STORIES[0]!;
    const row = (paid: number) =>
      ({
        type: "job_settled",
        data: { payment: { paid }, missionId: id },
      }) as never as CampaignEvent;
    expect(heardAbout([row(100)])).toBe(title);
    expect(heardAbout([row(100), row(0)])).toBeNull();
    expect(heardAbout([])).toBeNull();
  });
});

describe("a reputation earned on the last job", () => {
  const record = (missionId: string, end: string, seq = 13, other: object = {}) =>
    ({
      type: "job_settled",
      seq,
      data: {
        day: 5,
        missionId,
        story: { id: end, title: "Closed", after: ["Back home"] },
        ...other,
      },
    }) as unknown as CampaignEvent;
  it("keys every recommendation to a real ending and can forget one", () => {
    expect(Object.keys(wordFrom).sort()).toEqual(STORIES.map((s) => s.id).sort());
    for (const s of STORIES) {
      for (const [word, ids] of Object.entries(wordFrom[s.id]!))
        for (const id of ids) {
          expect(
            s.endings.some((e) => e.id === id),
            s.id + " " + id,
          ).toBe(true);
          expect(workReferral([record(s.id, id)])).toBe(word);
        }
      expect(workReferral([record(s.id, "quit", 16), record(s.id, s.endings[0]!.id)])).toBeNull();
    }
  });
  it("changes unquoted work after a settlement without losing the rotation", () => {
    const previous = work({ offered: [QUICK] });
    const held = drawJob(previous, () => 0) as string;
    expect(stillStands(held, previous)).toBe(true);
    const seen = new Set<string>();
    for (const ending of ["aired", "cured", "patrons"]) {
      const referral = workReferral([record(STORIES[0]!.id, ending)])!;
      const state = { ...previous, referral, since: 13, after: STORIES[0]!.title };
      expect(stillStands(held, state)).toBe(false);
      const id = drawJob(state, () => 0) as string;
      const from = readTaleId(id)!;
      expect(from).toMatchObject({ referral, edition: 2, since: 13 });
      expect(lookingFor(referral, from.plot)).toBe(true);
      expect(taleStory(id)?.offer.pitch).toContain(referralLine(referral));
      expect(taleStory(id)?.offer.pitch).toContain(state.after);
      expect(stillStands(id, state)).toBe(true);
      seen.add(from.plot);
    }
    expect(seen.size).toBe(3);
    const offered = [QUICK];
    while (offered.length < 19)
      offered.push(
        idOf(drawJob(work({ offered, referral: "discretion" }), seededRng(55 + offered.length))),
      );
    const plots = offered.flatMap((id) => readTaleId(id)?.plot ?? []);
    expect(new Set(plots.slice(0, 12)).size).toBe(12);
  });
  it("can bring back the actual person and their memory as help or opposition", () => {
    const name = "Ada",
      key = "met_ada",
      fact = "You got her into the show.";
    const report = record("invitation", "done", 5, {
      people: [{ key, name }],
      jobAfter: { contacts: [{ key, name, fact }], places: [] },
    });
    for (const by of [-2, 2]) {
      const ada = npc(key, name, by, met("Singer"));
      const ties = tiesFrom([ada], [], [report]);
      expect(ties[0]?.memory).toBe(fact);
      const state = work({ offered: [QUICK], ties, since: 5 });
      const id = drawJob(state, () => 0) as string;
      const story = taleStory(id)!;
      expect(story.events.find((e) => e.call?.who === key)?.call?.memory).toBe(fact);
      expect(
        story.steps.some(
          (s) => s.with === key && s.id === (by > 0 ? "friend.tells" : "grudge.settled"),
        ),
      ).toBe(true);
      expect(stillStands(id, { ...state, ties: tiesFrom([ada], [name], [report]) })).toBe(false);
      expect(tiesFrom([{ ...ada, name: "Someone else" }], [], [report])[0]?.memory).toBeUndefined();
    }
  });
});
