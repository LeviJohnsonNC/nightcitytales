import { useState } from "react";
import { Dices, Minus, Plus } from "lucide-react";
import {
  adjustCompletePackageStat,
  STAT_ORDER,
  STAT_POINTS,
  NOT_THROWN,
  toThrow,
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
import { again, throwStats } from "./dice";
import { Figure } from "./Figure";
import { Pic } from "./Pic";
import { numbersPicture } from "./pictures";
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
        <button type="button" className="card door" onClick={() => use("points")}>
          <Pic of={numbersPicture("points")} sizes="(min-width: 1000px) 40vw, 100vw" />
          <span className="card-words">
            <b>Hand them out</b>
            <span>
              {STAT_POINTS} points, already spent the way your work likes. Move any you don't agree
              with.
            </span>
          </span>
        </button>
        <button type="button" className="card door" onClick={() => use("dice")}>
          <Pic of={numbersPicture("dice")} sizes="(min-width: 1000px) 40vw, 100vw" />
          <span className="card-words">
            <b>Throw ten dice</b>
            <span>
              One for each, one at a time or all together. You get {TEN_DICE_REROLLS} rerolls, and
              you keep whatever they come to.
            </span>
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
  const still = by === "dice" ? toThrow(dice ?? NOT_THROWN) : [];
  const waiting = still.includes(open);
  /** Look at one of them, and throw it if nobody has yet. */
  const turnTo = (stat: StatKey) => {
    setOpen(stat);
    if (still.includes(stat) && !flying) throwDice(throwStats(state, Math.random, stat));
  };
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
            data-throw={(still.includes(stat) && !flying) || undefined}
            aria-label={`${STATS[stat].name}: ${now ?? "not thrown yet. Throw it"}`}
            onClick={() => turnTo(stat)}
            style={now === undefined ? undefined : ({ "--c": statColor(now) } as object)}
          >
            <Icon aria-hidden />
            <span>{stat}</span>
            <b>{now ?? <Dices aria-hidden />}</b>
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
          !waiting && (
            <button
              type="button"
              className="quiet numbers-again"
              disabled={flying || !dice || tenDiceLeft(dice) === 0}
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
        ) : still.length ? (
          <>
            <Dices aria-hidden /> Tap one to throw it, or throw{" "}
            {still.length < STAT_ORDER.length ? "the rest" : "all ten"} at once.
          </>
        ) : (
          <>
            {Array.from({ length: TEN_DICE_REROLLS }, (_, i) => (
              <i key={i} data-spent={i >= tenDiceLeft(dice!) || undefined}>
                <Dices aria-hidden />
              </i>
            ))}
            <b>{tenDiceLeft(dice!)}</b> {tenDiceLeft(dice!) === 1 ? "reroll" : "rerolls"} left.
            {tenDiceLeft(dice!) > 0 && " The new number stands."}
          </>
        )}
      </p>
    </div>
  );
}
