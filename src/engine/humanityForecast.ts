import { humanityDice } from "./cyberwareInstall";
import { applyCyberwareHumanityLoss } from "./humanity";

// Index is the loss. Values count ways of making that loss. Keep each
// implant separate until rounding and the doctor's second roll are settled.
function combine(a: number[], b: number[]) {
  const result = Array<number>(a.length + b.length - 1).fill(0);
  a.forEach((n, x) =>
    b.forEach((m, y) => {
      result[x + y] = result[x + y]! + n * m;
    }),
  );
  return result;
}

function oneImplant(expression: string | null, steady: boolean) {
  if (!expression) return [1];
  const { count, sides, divisor } = humanityDice(expression);
  const die = [0, ...Array<number>(sides).fill(1)];
  let sums = [1];
  for (let i = 0; i < count; i++) sums = combine(sums, die);
  const ways = Array<number>(Math.ceil((sums.length - 1) / divisor) + 1).fill(0);
  sums.forEach((n, sum) => {
    const loss = Math.ceil(sum / divisor);
    ways[loss] = ways[loss]! + n;
  });
  if (!steady) return ways;
  // min(a, b) = x when both are >= x but not both > x.
  let greater = 0;
  return ways
    .reverse()
    .map((n) => {
      const cases = n * (n + 2 * greater);
      greater += n;
      return cases;
    })
    .reverse();
}

export function humanityForecast(
  current: number,
  losses: readonly (string | number | null)[],
  steady = false,
) {
  const counts = losses.reduce<number[]>(
    (all, expression) => {
      const one =
        typeof expression === "number"
          ? [...Array<number>(expression).fill(0), 1]
          : oneImplant(expression, steady);
      return combine(all, one);
    },
    [1],
  );
  const total = counts.reduce((sum, x) => sum + x, 0);
  const peak = Math.max(...counts);
  const before = applyCyberwareHumanityLoss(current, []);
  const outcomes = counts.flatMap((ways, loss) => {
    if (!ways) return [];
    const after = applyCyberwareHumanityLoss(current, [loss]);
    return [
      {
        loss,
        ways,
        share: ways / total,
        height: ways / peak,
        humanity: after.humanitySheet,
        emp: after.emp,
        risk: after.cyberpsychosisRisk,
      },
    ];
  });
  const firstDrop = outcomes.find((o) => o.emp < before.emp);
  const ways = (event: (o: (typeof outcomes)[number]) => boolean) =>
    outcomes.reduce((sum, o) => sum + (event(o) ? o.ways : 0), 0);
  const empWays = ways((o) => o.emp < before.emp);
  const worst = outcomes[outcomes.length - 1]!;
  return {
    before,
    outcomes,
    total,
    firstDrop,
    best: outcomes[0]!,
    worst,
    empWays,
    empLost: before.emp - worst.emp,
    likely: outcomes.find((o) => o.ways === peak)!,
    empChance: empWays / total,
    riskChance: ways((o) => o.risk === true) / total,
  };
}
export type HumanityForecast = ReturnType<typeof humanityForecast>;
