import { useState } from "react";
import { Dices, Minus, Plus, SlidersHorizontal } from "lucide-react";
import {
  adjustCompletePackageStat,
  STAT_ORDER,
  STAT_POINTS,
  tenDiceLeft,
  TEN_DICE_REROLLS,
  validateCompletePackageStats,
  type StatBlock,
  type StatKey,
} from "@/engine";
import { STAT_SCALE, statColor } from "@/features/chargen/statBands";
import { STAT_ICONS } from "@/features/chargen/statIcons";
import { useChargenStore } from "@/features/chargen/store";
import { numbered, pointsNow, youOf } from "./answers";
import { again } from "./dice";
import { Figure } from "./Figure";
import { throwDice, useSeat } from "./seat";

/** What each of them is, short enough to read with a thumb on it. */
const STATS: Record<StatKey, { name: string; does: string }> = {
  int: { name: "Intelligence", does: "Noticing, knowing, hacking" },
  ref: { name: "Reflexes", does: "Shooting and driving" },
  dex: { name: "Dexterity", does: "Fighting up close, dodging, sneaking" },
  tech: { name: "Technique", does: "Fixing things, breaking in, patching people up" },
  cool: { name: "Cool", does: "Talking, lying, keeping your head" },
  will: { name: "Willpower", does: "Nerve, and part of how much you can take" },
  luck: { name: "Luck", does: "Points to spend on the rolls that matter" },
  move: { name: "Movement", does: "How far you get in a turn" },
  body: { name: "Body", does: "Muscle, and most of how much you can take" },
  emp: { name: "Empathy", does: "Reading people, and room for chrome" },
};
const HALF = STAT_ORDER.length / 2;

/** Scene 9. Ten numbers, by hand or by dice, round whoever they are about. */
export function Numbers() {
  const state = useChargenStore();
  const { numbers } = youOf(state);
  const [open, setOpen] = useState<StatKey>("int");
  // What the dice came to is read off the dice, not off the page behind them.
  const flying = useSeat((s) => s.throwing !== null && !s.landed);
  const use = (by: "points" | "dice") => state.patch(numbered(state, { by }));

  if (!numbers)
    return (
      <div className="doors" role="group" aria-label="Points or dice" data-missing>
        <button type="button" className="door" onClick={() => use("points")}>
          <SlidersHorizontal aria-hidden />
          <b>Hand them out</b>
          <span>
            {STAT_POINTS} points, already spent the way your work likes. Move any you don't agree
            with.
          </span>
        </button>
        <button type="button" className="door" data-dice onClick={() => use("dice")}>
          <Dices aria-hidden />
          <b>Throw ten dice</b>
          <span>
            One for each. Throw any {TEN_DICE_REROLLS} of them again, and keep the better number.
          </span>
        </button>
      </div>
    );

  const { by, dice } = numbers;
  const stats = state.stats;
  const left = by === "points" ? validateCompletePackageStats(stats).pointsRemaining : 0;
  const move = (delta: number) =>
    state.patch(
      numbered(state, {
        points: adjustCompletePackageStat(pointsNow(state), open, delta) as StatBlock,
      }),
    );
  const can = (delta: number) => adjustCompletePackageStat(stats, open, delta) !== stats;
  const value = stats[open];
  const column = (keys: readonly StatKey[]) => (
    <div className="stat-column">
      {keys.map((stat) => {
        const Icon = STAT_ICONS[stat];
        const now = flying ? undefined : stats[stat];
        return (
          <button
            key={stat}
            type="button"
            className="stat plate"
            data-stay
            aria-pressed={open === stat}
            aria-label={`${STATS[stat].name}: ${now ?? "not thrown yet"}`}
            onClick={() => setOpen(stat)}
            style={now === undefined ? undefined : ({ "--c": statColor(now) } as object)}
          >
            <Icon aria-hidden />
            <span>{stat}</span>
            <b>{now ?? "?"}</b>
            <i>
              {Array.from({ length: STAT_SCALE.max }, (_, i) => (
                <i key={i} data-on={i < (now ?? 0) || undefined} />
              ))}
            </i>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="numbers">
      <div className="numbers-by" role="group" aria-label="Points or dice">
        <button
          type="button"
          data-stay
          aria-pressed={by === "points"}
          onClick={() => use("points")}
        >
          Points
        </button>
        <button type="button" data-stay aria-pressed={by === "dice"} onClick={() => use("dice")}>
          Dice
        </button>
      </div>

      <div className="numbers-you">
        {column(STAT_ORDER.slice(0, HALF))}
        <Figure close={false} />
        {column(STAT_ORDER.slice(HALF))}
      </div>

      <div className="numbers-one" data-missing={left > 0 || undefined}>
        <span className="numbers-what">
          <b>{STATS[open].name}</b>
          <span>{STATS[open].does}</span>
        </span>
        {by === "points" ? (
          <span className="numbers-move">
            <button
              type="button"
              className="quiet"
              aria-label={`Less ${STATS[open].name}`}
              disabled={!can(-1)}
              onClick={() => move(-1)}
            >
              <Minus aria-hidden />
            </button>
            <strong aria-live="polite">{value}</strong>
            <button
              type="button"
              className="quiet"
              aria-label={`More ${STATS[open].name}`}
              disabled={!can(1)}
              onClick={() => move(1)}
            >
              <Plus aria-hidden />
            </button>
          </span>
        ) : (
          dice && (
            <button
              type="button"
              className="quiet numbers-again"
              disabled={flying || tenDiceLeft(dice) === 0}
              onClick={() => {
                const thrown = again(state, open, Math.random);
                if (thrown) throwDice(thrown);
              }}
            >
              <Dices aria-hidden /> Throw it again
            </button>
          )
        )}
      </div>

      <p className="numbers-left" role="status">
        {by === "points" ? (
          <>
            <b>{left}</b> {left === 1 ? "point" : "points"} left
            {left === 0 && ". Take from one to give to another."}
          </>
        ) : dice ? (
          <>
            {Array.from({ length: TEN_DICE_REROLLS }, (_, i) => (
              <i key={i} data-spent={i >= tenDiceLeft(dice) || undefined}>
                <Dices aria-hidden />
              </i>
            ))}
            <b>{tenDiceLeft(dice)}</b> {tenDiceLeft(dice) === 1 ? "reroll" : "rerolls"} left. You
            keep the best.
          </>
        ) : (
          "Ten dice, one for each of these."
        )}
      </p>
    </div>
  );
}
