/**
 * bun run tools/pacing/life-income.ts
 *
 * Matched calendars, not recorded play. The wire, offers, progression, dice,
 * fares, fees, recovery rates and bills are real. Availability to play, skill
 * bases, risk, duration and turns to complete a Job are explicit assumptions.
 * Net deducts incurred costs even if the character still owes them. No credit
 * for starting assets, resale, loans, or unpaid work in progress.
 */
import {
  DOWNTIME_MONTH_DAYS,
  LIFE_INCOME_LIMIT,
  WIRE_ASKED_AROUND_BONUS,
  WIRE_BROKE_BONUS,
  WORK_ON_THE_WIRE,
  armorRepairCost,
  billsDue,
  findMission,
  generateJob,
  healingPerDay,
  incomeForRoll,
  jobPayment,
  jobTierFor,
  missionPayout,
  nextStory,
  pricePitch,
  purchaseCost,
  quoteFor,
  reputationAfter,
  reputationFrom,
  rollOracle,
  seededRng,
  shiftNear,
  startingLifestylePlan,
  statSkillCheck,
  storyMission,
  travelMinutes,
  unavailable,
  wireOffersWork,
  type WorkHere,
} from "@/engine";
import { BROKE_BELOW } from "@/features/campaign/oracles";
import { drawJob } from "@/features/life/nextJob";

const home = "p4";
const club = "g6";
const living = startingLifestylePlan(null);
const repair = armorRepairCost({
  kind: "armor",
  itemId: "light_armorjack",
  maxSp: 11,
  currentSp: 9,
}).cost;
const ammunition = purchaseCost("ammunition", "basic_ammo", 1);
const policies = ["Life", "Jobs", "Mixed", "Repeat", "Expert Jobs", "Hard Jobs"] as const;
type Policy = (typeof policies)[number];

function run(seed: number, policy: Policy) {
  // Separate random streams so extra local rolls cannot reroll the wire.
  const expert = policy === "Repeat" || policy === "Expert Jobs";
  const skillBase = expert ? 14 : policy === "Hard Jobs" ? 8 : 10;
  const calendar = seededRng(seed * 10 + 1);
  const jobs = seededRng(seed * 10 + 2);
  const outcomes = seededRng(seed * 10 + 3);
  const pitches = seededRng(seed * 10 + 4);
  const offered: string[] = [];
  const known = new Set(["the_glen"]);
  const snapshots = [];
  let reputation = reputationFrom([]).level;
  let pending: { days: number; fee: number } | null = null;
  let rest = 0;
  let gross = 0,
    costs = 0,
    net = 0,
    turns = 0,
    walks = 0,
    shifts = 0,
    attempts = 0;
  let quiet = 0,
    wins = 0,
    failures = 0,
    idle = 0,
    recovery = 0;
  let short = 0;
  let first100 = Infinity,
    first500 = Infinity;

  function local(day: number) {
    const here: WorkHere = {
      from: home,
      clock: { day, minute: 600 },
      today: { day, earned: 0, used: [] },
      places: {},
      barred: () => false,
    };
    const shift = shiftNear(here)!;
    if (unavailable(here.today, shift)) throw Error("no starting shift");
    shifts++;
    turns++; // named shift includes the walk
    walks += shift.walk;
    here.clock.minute += shift.walk + shift.minutes;
    here.today.earned += shift.fee;
    here.today.used.push(shift.key);
    const walk = travelMinutes(shift.at, club, "foot");
    walks += walk;
    turns++;
    here.clock.minute = Math.max(1080, here.clock.minute + walk);
    here.from = club;
    for (const payer of ["house", "crowd"] as const) {
      const quote = pricePitch(
        here,
        {
          payer,
          skill: "acting",
          fits: true,
          needs: "none",
          contact: "",
        },
        { friends: [], kit: [] },
      );
      if ("refused" in quote) continue;
      const { need, dv } = quote;
      attempts++;
      turns += 2;
      const income = quoteFor(need, here.clock, String(attempts));
      const { change } = incomeForRoll({
        stakes: { income, win: "", lose: "", cash: "none", bet: 0, item: "" },
        today: here.today,
        cash: net + here.today.earned,
        clock: here.clock,
        promptId: String(attempts),
        at: club,
        rng: pitches,
        won: !!statSkillCheck(skillBase, pitches, { dv }).success,
      });
      here.today.earned += change;
      here.today.used.push(need.key);
      here.clock.minute += need.minutes;
      if (policy !== "Repeat" || change) break;
    }
    const back = travelMinutes(club, home, "foot");
    walks += back;
    turns++;
    if (here.clock.minute + back >= 1440 || here.today.earned > LIFE_INCOME_LIMIT)
      throw Error("Impossible Life schedule");
    gross += here.today.earned;
  }

  for (let day = 1; day <= 90; day++) {
    const busy = calendar() < 0.2;
    const wire = seededRng(seed * 1000 + day);
    const modifiers = [{ label: "Asked around", value: WIRE_ASKED_AROUND_BONUS }];
    if (net < BROKE_BELOW) modifiers.push({ label: "Broke", value: WIRE_BROKE_BONUS });
    if (rest) {
      recovery++;
      rest--;
      turns++;
    } else if (busy && !expert) {
      idle++;
    } else if (policy === "Life" || policy === "Repeat") {
      local(day);
    } else {
      if (!pending) {
        turns++; // ask around once on an available day
        if (wireOffersWork(rollOracle(WORK_ON_THE_WIRE, wire, { modifiers }))) {
          const jobsFinished = wins + failures;
          const story = nextStory({ jobs: jobsFinished, reputation }, offered);
          const { tier } = jobTierFor({ reputation, jobsFinished, fixerDisposition: null });
          const id =
            story?.id ??
            drawJob(
              {
                offered,
                known,
                filter: { tier, hostile: new Set() },
                ties: [],
                taken: [],
                after: null,
              },
              jobs,
            );
          const mission = story
            ? storyMission(story)
            : typeof id === "number"
              ? generateJob(id)
              : findMission(id)!;
          offered.push(mission.id);
          const site = mission.offer?.placeKey ?? home;
          walks += travelMinutes(home, site, "foot") + travelMinutes(site, home, "foot");
          // Includes accepting, walking both ways and the wrap. Charge all
          // turns on acceptance even if the payout is beyond the horizon.
          turns += story ? 35 : typeof id === "number" ? 10 : 18;
          pending = {
            days: story ? 4 : typeof id === "number" ? 1 : 2,
            fee: missionPayout(mission)!.total,
          };
        } else {
          quiet++;
          if (policy === "Mixed") local(day);
        }
      }
      if (pending && --pending.days === 0) {
        const agreed = pending.fee;
        const met = !!statSkillCheck(skillBase, outcomes, { dv: 13 }).success;
        gross += jobPayment({
          agreed,
          met,
          closing: { summary: null, payment: null, brokerStanding: 0 },
        }).paid;
        if (met) wins++;
        else failures++;
        reputation = reputationAfter(reputation, {
          agreed,
          noticed: met ? { seen: 1 } : { clean: 1 },
        });
        costs += ammunition;
        if (outcomes() < (met ? 0.25 : 0.5)) {
          costs += repair;
          rest = Math.ceil((met ? 6 : 12) / healingPerDay(6));
        }
        pending = null;
      }
    }
    const bills = billsDue({
      day,
      paidThroughDay: living.firstMonthFree ? DOWNTIME_MONTH_DAYS : 0,
      rent: living.rent,
      lifestyleCost: living.lifestyleCost,
    }).total;
    net = gross - costs - bills;
    if (day >= 60 && day % 30 === 0 && net < 0) short++;
    if (net >= 100) first100 = Math.min(first100, day);
    if (net >= 500) first500 = Math.min(first500, day);
    if (day % 30 === 0)
      snapshots.push({
        day,
        net,
        perDay: net / day,
        perTurn: net / turns,
        first100,
        first500,
        offers: offered.length,
        wins,
        failures,
        quiet,
        shifts,
        attempts,
        idle,
        recovery,
        costs,
        bills,
        short,
        walks,
        turns,
      });
  }
  return snapshots;
}

type Row = ReturnType<typeof run>[number];
function median(rows: Row[], key: keyof Row) {
  const sorted = rows.map((r) => r[key]).sort((a, b) => a - b);
  return Number(((sorted[(sorted.length - 1) >> 1]! + sorted[sorted.length >> 1]!) / 2).toFixed(2));
}
const runs = policies.map((policy) => Array.from({ length: 192 }, (_, i) => run(i + 1, policy)));
for (const i of [0, 1, 2]) {
  const table = runs.map((group, index) => {
    const rows = group.map((s) => s[i]!);
    const values = Object.keys(rows[0]!).map((key) => [key, median(rows, key as keyof Row)]);
    return {
      policy: policies[index],
      ...Object.fromEntries(values),
      behind: rows.filter((row) => row.short > 0).length,
      missed500: rows.filter((row) => !Number.isFinite(row.first500)).length,
    };
  });
  console.table(table);
  const rate = (policy: Policy) =>
    median(
      runs[policies.indexOf(policy)]!.map((s) => s[i]!),
      "perDay",
    );
  if (
    rate("Jobs") <= rate("Life") ||
    rate("Expert Jobs") <= rate("Repeat") ||
    600 < 4 * LIFE_INCOME_LIMIT
  )
    throw Error("Jobs lost the daily earnings lead or the four-day floor");
}
