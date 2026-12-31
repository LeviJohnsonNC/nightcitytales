/**
 * How often fights are won, by Role, Rank, Skill and gun. No model, no money.
 *
 *   bun run tools/pacing/fights.ts --roles fixer,solo --ranks 4,5,6,7 --n 200
 *   bun run tools/pacing/fights.ts --cards none,easy_throw --plays blast --frags 2
 *
 * `--plays` is how they like to fight, with or without a card for it, and `--mate` brings
 * somebody along.
 *
 * The stand-in (`sensible.ts`, `roleBot.ts`) shoots at whoever it is likeliest to hit, takes
 * cover, and uses its Role's move when it can. It plays worse than a person and does not plan, so
 * these are for comparing one with another and nothing else.
 */
import { FEUD_NAMES, seededRng, type CardId } from "../../src/engine";
import type { FoeRole, Sheet } from "../../src/engine/skirmish";
import tales from "../../src/data/missions/tales.json";
import { fightAt } from "../../src/engine/skirmish/__tests__/anywhere";
import { feudFight } from "../../src/engine/skirmish/__tests__/feudFights";
import { playedOut } from "../../src/engine/skirmish/__tests__/sensible";

const arg = (name: string, or: string) => {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? or : process.argv[at + 1]!;
};
const list = (name: string, or: string) => arg(name, or).split(",").filter(Boolean);
const N = Number(arg("n", "80"));
const HARD = tales.hard;
const PLACES = ["g6", "a13", "d1", "g2", "x1"];
export const GUNS: Record<string, { itemId: string; spare: Sheet["spare"] }> = {
  pistol: { itemId: "heavy_pistol", spare: { basic: 60 } },
  rifle: { itemId: "assault_rifle", spare: { basic: 60 } },
  shotgun: { itemId: "shotgun", spare: { basic: 40 } },
};
const at = (i: number) => PLACES[i % PLACES.length]!;
type Mine = Partial<Sheet>;
const WITH = { friend: "smg", as: "trigger", told: true } as const;
export const FIGHTS: Record<
  string,
  (
    i: number,
    sheet: Mine,
    rng: () => number,
    cards: readonly CardId[],
    mate: boolean,
  ) => ReturnType<typeof fightAt>
> = {
  "3 gangers": (i, sheet, rng, cards, mate) =>
    fightAt(at(i), ["pistol", "pistol", "smg"], rng, { sheet, cards, ...(mate && WITH) }),
  "4 armed": (i, sheet, rng, cards, mate) =>
    fightAt(at(i), ["smg", "smg", "enforcer", "pistol"], rng, {
      ...{ sheet, cards },
      ...(mate && WITH),
    }),
  "enemy 2": (i, sheet, rng, cards, mate) =>
    feudFight(
      {
        ...{ name: FEUD_NAMES[i % 6]!, danger: 2, n: 2, kind: "self", sheet, place: at(i) },
        ...{ cards, ...(mate && { mate: "trigger" }) },
      },
      rng,
    ),
  "enemy 3": (i, sheet, rng, cards, mate) =>
    feudFight(
      {
        ...{ name: FEUD_NAMES[i % 6]!, danger: 3, n: 3, kind: "self", sheet, place: at(i) },
        ...{ cards, ...(mate && { mate: "trigger" }) },
      },
      rng,
    ),
  serious: (i, sheet, rng, cards, mate) =>
    fightAt(at(i), ["solo", "smg", "smg"], rng, { sheet, cards, ...(mate && WITH) }),
  // The hardest there is, put together the way `tales/complications.ts` does it.
  blood: (i, sheet, rng, cards, mate) => {
    const [here, late, more] = [...HARD.who].sort(() => rng() - 0.5);
    return fightAt(at(i), ["solo", "smg", "smg"], rng, {
      ...{ sheet, cards, loyal: 2, foes: [undefined, here!.as as FoeRole] },
      waves: [
        {
          round: HARD.round,
          warned: HARD.warned,
          foes: [{ role: late!.as as FoeRole }, { role: more!.as as FoeRole }],
        },
      ],
      ...(mate && WITH),
    });
  },
};

if (import.meta.main)
  for (const role of list("roles", "fixer"))
    for (const rank of list("ranks", "4,5,6,7").map(Number))
      for (const total of list("totals", "13").map(Number))
        for (const gun of list("guns", "rifle"))
          for (const own of list("cards", "none")) {
            const cards = own === "none" ? [] : (own.split("+") as CardId[]);
            const line: string[] = [];
            for (const fight of list("fights", Object.keys(FIGHTS).join(","))) {
              let won = 0;
              let came = 0;
              for (let i = 0; i < N; i++) {
                const rng = seededRng(i * 97 + 13);
                const { itemId, spare } = GUNS[gun]!;
                const start = FIGHTS[fight]!(
                  i,
                  {
                    hp: 40,
                    hpMax: 40,
                    chrome: ["neural_link", ...list("chrome", "")],
                    role,
                    rank,
                    spare,
                    guns: [{ id: "row", itemId, loaded: null, total }],
                    stealth: Number(arg("stealth", "9")),
                    grenades: { frag: Number(arg("frags", "0")) },
                    blades: [{ itemId: arg("blade", "light_melee"), total }],
                  } satisfies Mine,
                  rng,
                  cards,
                  process.argv.includes("--mate"),
                );
                const plays = arg("plays", "") as
                  NonNullable<Parameters<typeof playedOut>[2]>["plays"] | "";
                const { state, events } = playedOut(start, rng, {
                  role: true,
                  ...(plays && { plays }),
                });
                if (state.outcome === "won") won++;
                if (events.some((e) => e.type === "card")) came++;
              }
              line.push(
                `${fight} ${Math.round((won / N) * 100)}` +
                  (cards.length ? ` (came up ${Math.round((came / N) * 100)})` : ""),
              );
            }
            console.log([role, `rank ${rank}`, `total ${total}`, gun, own, ...line].join(" | "));
          }
