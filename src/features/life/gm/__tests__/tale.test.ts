/**
 * The jobs the game puts together, one of every plot, played from the call to the wrap-up by
 * somebody who does whatever comes to hand. Reads no plot out loud.
 *
 * Only the model is scripted, as in `story.test.ts`.
 */
import { describe, expect, it, vi } from "vitest";
import {
  eventsHere,
  generateJob,
  getMission,
  isTale,
  PLOTS,
  seededRng,
  STORIES,
  stepsHere,
  storyNow,
  taleId,
  worthGoing,
  type TaleTier,
} from "@/engine";
import { readStoryEnd } from "@/engine/ledger";
import { pendingChecksFrom } from "@/features/play/checkPrompt";
import { rollPendingCheck } from "@/features/play/rollCheck";
import type { Ground } from "../../__tests__/fightHarness";
import { CAMPAIGN_ID, freshDb, type Db } from "../../__tests__/lifeTurnHarness";
import { postHookOffer } from "../../postHookOffer";
import { NEXT_JOB_SEED_FLAG } from "../../hookOffer";
import { firstCall, storyCard, storyForGm, storyInWords } from "../../lifeStory";
import type { GmAsk, GmTurn } from "../schema";

let db: Db = freshDb();
let turns: (GmTurn | Error)[] = [];
let packets: Record<string, unknown>[] = [];
let ground: Ground = { scene: null, fight: null };

const backend = vi.hoisted(() => async () => {
  const { withFights } = await import("../../__tests__/fightHarness");
  return withFights(
    () => db,
    () => ground,
  );
});
vi.mock("@/lib/backend", () => backend());
vi.mock("@/lib/backend/campaigns", () => backend());
vi.mock("@/lib/backend/life", () => backend());
vi.mock("@/lib/backend/chatInventory", () => ({ listSceneItems: async () => [] }));
vi.mock("../../lifeTurn.server", () => ({ lifeTurnFn: vi.fn() }));
vi.mock("../gmTurn.server", async () => {
  const { answerGm } = await import("../answer.server");
  const { askSchema } = await import("../schema");
  return {
    gmLifeTurnFn: ({ data }: { data: GmAsk }) =>
      answerGm(askSchema.parse(data), "test-model", async (packet) => {
        packets.push(packet as Record<string, unknown>);
        const turn = turns.shift();
        if (!turn) throw new Error("The GM was asked for a turn the test did not script.");
        if (turn instanceof Error) throw turn;
        return { turn, servedModel: "served" };
      }),
  };
});
vi.mock("@/features/campaign/oracles", async (original) => ({
  ...(await original<object>()),
  askOracle: vi.fn(async () => {}),
  answerPendingQuestion: vi.fn(async () => null),
  consultWire: vi.fn(async () => ({ offered: true })),
  consultStreet: vi.fn(async () => null),
  spendWire: vi.fn(async () => {}),
}));
vi.mock("@/features/campaign/worldTick", async (original) => ({
  ...(await original<object>()),
  runWorldTick: vi.fn(async () => {}),
}));

const { commitLifeCheck, liveTurn, loadLife, settleOpenJob, takeTheJob } =
  await import("../../lifeOps");
const { pendingFight, settleLifeFight, startLifeFight } = await import("../gmFightOps");
const { loadLiveEncounter } = await import("../../__tests__/fightHarness");
const { saveLiveEncounter } = await import("@/features/campaign/encounterState");

const said = (over: Partial<GmTurn> = {}): GmTurn => ({
  speaker: "",
  area: "",
  after: "the job",
  scene: "Rain ticks on the glass.",
  roll: null,
  earn: null,
  go: null,
  does: [],
  buys: [],
  pays: [],
  hands: [],
  call: "",
  offer: "none",
  job: null,
  story: null,
  time: "moments",
  where: "the front",
  met: [],
  remember: [],
  settled: [],
  numbers: [],
  warmer: [],
  room: null,
  faces: [],
  noticed: [],
  threat: null,
  fight: null,
  ...over,
});
const doing = (...did: string[]) => said({ story: { did, quits: false } });
const trying = (step: string, over: Partial<NonNullable<GmTurn["roll"]>> = {}) =>
  said({
    roll: {
      skill: "persuasion",
      against: "",
      dv: 9,
      win: "It comes out.",
      lose: "It does not.",
      cash: "none",
      bet: 0,
      item: "",
      past: [],
      learns: false,
      step,
      ...over,
    },
  });

const say = async (text: string, ...replies: GmTurn[]) => {
  turns.push(...replies);
  await liveTurn(await loadLife(CAMPAIGN_ID), text);
};
/** Press Roll on what is waiting, with this on their own die and a 5 on any other. */
async function press(face: number) {
  let first = true;
  const bundle = await loadLife(CAMPAIGN_ID);
  const [pending] = pendingChecksFrom(bundle.events, bundle.character, "none", {
    vitals: bundle.vitals,
    inventory: [],
    cyberware: [],
    districtKey: null,
    reputation: 0,
  });
  const roll = rollPendingCheck(
    { ...bundle, ready: bundle.home.ready, pending: pending!, luckSpend: 0 } as never,
    () => {
      const shows = first ? face : 5;
      first = false;
      return (shows - 0.5) / 10;
    },
  );
  turns = [said()];
  await commitLifeCheck(bundle, pending!, roll);
  return pending!;
}

async function end(status: "friendlies_won" | "friendlies_lost") {
  const live = (await loadLiveEncounter())!;
  const beaten = status === "friendlies_won" ? "hostile" : "friendly";
  for (const c of Object.values(live.state.combatants))
    if (c.side === beaten) Object.assign(c, { hp: 0, defeated: true });
  await saveLiveEncounter({ ...live, state: { ...live.state, status } });
  turns = [said()];
  await settleLifeFight(CAMPAIGN_ID);
}

const flag = (name: string, value: unknown) =>
  void db.flags.push({ id: name, campaign_id: CAMPAIGN_ID, flag: name, value } as never);

vi.setConfig({ testTimeout: 30_000 });
/** An evening with one of them already on the wire, and somebody they know in it. */
async function onTheWire(
  plot: string,
  n: number,
  quoted: boolean | "highest",
  feels?: "warm" | "sour",
  current = false,
) {
  vi.spyOn(Math, "random").mockImplementation(seededRng(700 + n));
  db = freshDb({ location: "e3", day: 5 });
  turns = [];
  packets = [];
  ground = { scene: null, fight: null };
  // Two of these come after a quick one, so they have had a quick one.
  const quick = Array.from({ length: 200 }, (_, i) => generateJob(i)).find((m) => !m.retired)!;
  db.situations.push({
    ...({} as (typeof db.situations)[number]),
    id: "had",
    campaign_id: CAMPAIGN_ID,
    situation_key: "hook_had",
    category: "hook",
    title: quick.title,
    status: "resolved",
    data: { missionId: quick.id },
  });
  const { work } = await loadLife(CAMPAIGN_ID);
  const tie = feels ? work.ties.find((t) => t.feels === feels)! : work.ties[n % work.ties.length]!;
  const id = taleId({
    plot,
    seed: 5000 + n * 77,
    ...(current && { edition: 2 as const }),
    tie,
    ...(quoted
      ? { tier: (quoted === "highest" ? 3 : n % 3) as TaleTier, after: "Glass" }
      : { tier: 0 as const }),
  });
  db.flags = db.flags.filter((f) => f.flag !== NEXT_JOB_SEED_FLAG);
  flag(NEXT_JOB_SEED_FLAG, id);
  // Written quotes stand even if today's character wouldn't draw that tier.
  if (quoted) await postHookOffer(CAMPAIGN_ID, "life", getMission(id));
  return { id, tie };
}

it("lets the player leave a message unanswered without cashing in the connection", async () => {
  const { tie } = await onTheWire("nights", 1, true, "warm");
  await takeTheJob(await loadLife(CAMPAIGN_ID));
  await say("I ignore the call and wash my hands.", doing("friend.tells"));
  const after = await loadLife(CAMPAIGN_ID);
  const known = (run: typeof after.story) =>
    run!.moves.filter((m) => m.did?.includes("friend.tells")).length;
  expect(known(after.story)).toBe(0);
  await say(`I call ${tie.name} back. I’m alone. What do you know?`, doing("friend.tells"));
  const next = await loadLife(CAMPAIGN_ID);
  expect(known(next.story)).toBe(1);
  expect(storyCard(next)!.knows.length).toBeGreaterThan(storyCard(after)!.knows.length);
});

describe.each(PLOTS.map((p, i) => [i + 1, p.id] as const))("the %ith of them", (n, plot) => {
  it.each([false, true, "highest", "new"] as const)(
    "is offered, taken, played to an end and settled (already quoted %s)",
    async (quoted) => {
      const { id, tie } = await onTheWire(
        plot,
        n,
        quoted === "new" ? true : quoted,
        undefined,
        quoted === "new",
      );
      if (!quoted) await say("I call my fixer and ask what's going", said({ offer: "made" }));
      const offered = await loadLife(CAMPAIGN_ID);
      expect(offered.hook!.missionId).toBe(id);
      if (quoted) expect(offered.hook!.offer.pitch).toContain("“Glass”");
      const before = packets.length;
      await takeTheJob(offered);
      expect(packets.length).toBe(before);
      const accepted = await loadLife(CAMPAIGN_ID);
      const opening = firstCall(accepted.story)!;
      expect(opening.id).toBe(tie.key);
      const { moves, story } = accepted.story!;
      expect(moves[0]?.seen).toEqual([opening.event]);
      expect(moves[0]?.did).toBeUndefined();
      const card = storyCard(accepted)!;
      expect(card.knows[0]).toContain(opening.asks);
      expect(storyInWords(accepted).slice(0, 6).join(" ")).toContain(opening.asks);
      const call = storyForGm({ ...accepted, cash: 0, quiet: false, warned: [] })!.told;
      expect(call.people.find((p) => p.id === tie.key)?.where).toBe("phone");
      expect(call.knows.join(" ")).toContain(opening.asks);
      const option = story.steps.find((s) => s.with === tie.key)!;
      expect(card.knows.join(" ")).not.toContain(option.says);
      expect(call.happens?.id).not.toBe(opening.event);
      // Existing work in progress cannot acquire an earlier invitation on reload.
      const legacy = { ...accepted.story!, moves: [{ missionId: story.id, day: moves[0]!.day }] };
      expect(firstCall(legacy)).toBeNull();
      expect(storyCard({ ...accepted, story: legacy })!.knows.join(" ")).not.toContain(
        opening.asks,
      );
      const rng = seededRng(n);
      const pick = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)]!;
      let turnsTaken = 0;
      for (; turnsTaken < 160; turnsTaken++) {
        if (pendingFight(db.events)?.stage === "start") {
          await startLifeFight(CAMPAIGN_ID);
          await end("friendlies_won");
          continue;
        }
        const { story: run } = await loadLife(CAMPAIGN_ID);
        const { story, moves } = run!;
        const now = storyNow(story, moves, db.campaign.day);
        if (now.over) break;
        const spots = story.spots.filter((s) => worthGoing(story, now, s));
        if (!spots.length) {
          db.campaign.day += 1;
          continue;
        }
        const spot = pick(spots);
        const here = { placeKey: (db.campaign.location_key = spot.placeKey) };
        if (eventsHere(story, now, here).next) await say("I look around", said());
        else {
          const steps = stepsHere(story, now, here);
          const least = steps.filter((s) => !s.final && !s.ends);
          // How it ends is chosen when there is nothing else left to do, or on a whim.
          const from = least.length && rng() > 0.1 ? least : steps;
          if (!from.length) continue;
          const step = pick(from);
          db.vitals.eurobucks = 5000;
          if (step.roll) {
            await say(`I ${step.what}`, trying(step.id, step.with ? { against: step.with } : {}));
            if (pendingFight(db.events)) continue;
            await press(9);
          } else
            await say(
              step.costs ? `I pay ${step.costs}eb to ${step.what}` : `I ${step.what}`,
              doing(step.id),
            );
        }
        const people = (packets.at(-1)!["people"] as { id: string }[] | undefined) ?? [];
        const ids = people.map((p) => p.id);
        expect(ids.filter((x, i) => ids.indexOf(x) !== i)).toEqual([]);
      }
      const { over, title, pays } = storyCard(await loadLife(CAMPAIGN_ID))!;
      expect(over, `${turnsTaken} turns`).toBeTruthy();
      expect(turnsTaken).toBeGreaterThan(5);
      expect(
        (await loadLife(CAMPAIGN_ID))
          .story!.moves.flatMap((m) => m.seen ?? [])
          .filter((id) => id === opening.event),
      ).toHaveLength(1);

      db.vitals.eurobucks = 0;
      await settleOpenJob(CAMPAIGN_ID);
      expect(db.campaign.phase).toBe("aftermath");
      expect(db.vitals.eurobucks).toBeLessThanOrEqual(pays * 3);
      const { jobMix } = await import("@/features/dev/jobMix");
      expect(jobMix(db.events).generated).toMatchObject({ offered: 1, accepted: 1, settled: 1 });
      const ending = readStoryEnd(db.events.find((e) => e.type === "job_settled")!.data)!;
      expect(ending.after.length).toBeGreaterThan(0);
      // Whoever they knew already is the same person afterwards, and there is one of them.
      expect(db.npcs.filter((p) => p.npc_id === tie.key)).toHaveLength(1);

      db.campaign.phase = "life";
      db.campaign.current_mission_id = null;
      const { wireMissionId, work } = await loadLife(CAMPAIGN_ID);
      expect(wireMissionId).not.toBe(id);
      if (!STORIES.some((s) => s.id === wireMissionId)) expect(isTale(wireMissionId)).toBe(true);
      expect(work.after).toBe(db.vitals.eurobucks > 0 ? title : null);
    },
  );
});

it.each(["trade", "refuse"])(
  "keeps the meeting optional and commits only the player's side (%s)",
  async (choice) => {
    await onTheWire("sickness", 3, true, "warm", true);
    await takeTheJob(await loadLife(CAMPAIGN_ID));
    const accepted = await loadLife(CAMPAIGN_ID);
    const job = accepted.story!.story;
    db.campaign.location_key = job.spots.find((s) => s.id === job.offer.spot)!.placeKey;
    expect(storyCard(await loadLife(CAMPAIGN_ID))!.offers).toBeUndefined();
    await say("I go through the notebook with the maid.", doing("maid.meet"));
    const ready = await loadLife(CAMPAIGN_ID);
    const offers = storyCard(ready)!.offers!;
    expect(offers).toHaveLength(2);
    const picked = choice === "trade" ? 0 : 1;
    const message = offers[picked]!.words;
    const other = offers[1 - picked]!.words;
    const selected = "offer." + choice;
    const rejected = choice === "trade" ? "offer.refuse" : "offer.trade";
    const proof = job.steps.find((s) => s.id === "offer.trade")!.note!;
    expect(storyCard(ready)!.knows).not.toContain(proof);
    for (const line of [
      `What if ${message}?`,
      `I won't ${message.slice(2)}`,
      `${message} Or ${other}`,
      "Go ahead.",
      "I send the guest register to the press.",
      "I send the insurance company a blank list.",
    ]) {
      await say(line, doing(selected));
      expect(storyCard(await loadLife(CAMPAIGN_ID))!.offers).toHaveLength(2);
    }
    const before = packets.at(-1)!;
    const confidential = job.steps.find((s) => s.id === "offer.trade")!.says;
    expect(JSON.stringify(before)).not.toContain(confidential);
    // A clear rewrite still commits only the chosen action, even if the GM
    // tried to add a second decision, money, or an unearned memory.
    await say(choice === "trade" ? "I send the guest list to the claims office." : message, {
      ...doing(rejected),
      pays: [{ to: "clerk", amount: 5 }],
      remember: [{ who: "clerk", what: "fact", fact: "You bought a newspaper.", days: -1 }],
    });
    expect(JSON.stringify(db.events)).not.toContain("You bought a newspaper.");
    const saved = await loadLife(CAMPAIGN_ID);
    const after = storyCard(saved)!;
    expect(after.offers).toBeUndefined();
    expect(
      saved.story!.moves.flatMap((m) => m.did ?? []).filter((s) => s.startsWith("offer.")),
    ).toEqual([selected]);
    expect(after.knows.includes(proof)).toBe(choice === "trade");
    expect(saved.vitals.eurobucks).toBe(ready.vitals.eurobucks);
    const { planStoryScene } = await import("../../lifeStoryOps");
    expect(
      planStoryScene(saved, { did: [rejected], costs: 0, met: [], quits: false }),
    ).toBeUndefined();
    expect(
      planStoryScene(ready, { did: [selected, rejected], costs: 0, met: [], quits: false }),
    ).toBeUndefined();
  },
);
