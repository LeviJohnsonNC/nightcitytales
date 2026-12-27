/** What a fight in the game came to, for everybody who was in it: the card at the end of one. */
import { remainingBodySp } from "@/engine/skirmish/enlist";
import { counted, lifeFightId } from "@/engine";
import { youIn, type Skirmish } from "@/engine/skirmish";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { goalSaid } from "./goalWords";
import { looseIn, readyUsed, roundsIn, spent, thrown, type SavedFight } from "./fightState";

const counts = (n: number) => (n === 1 ? "Helped with one attack" : `Helped with ${n} attacks`);
export function whatHappened(
  state: Skirmish,
  { live, saved }: { live: LiveEncounter; saved: Pick<SavedFight, "from"> },
) {
  const others = Object.values(state.fighters).filter((f) => live.state.combatants[f.id]);
  const who = (list: typeof others) =>
    counted(list.map((f) => ({ id: live.data[f.id]!.key, name: f.name ?? "Somebody" })));
  const [dead, down, ran, gaveUp] = [
    others.filter((f) => f.down && !f.gone && f.beyond),
    others.filter((f) => f.down && !f.gone && !f.gaveUp && !f.beyond),
    others.filter((f) => f.gone),
    others.filter((f) => f.gaveUp),
  ];
  const { from } = saved;
  const you = youIn(state);
  const [had, has] = [from, state].map((_, i) =>
    from.guns.reduce(
      (n, g, k) => n + (i ? roundsIn(from, state, k) : g.magazine ? (g.loaded ?? g.magazine) : 0),
      i ? looseIn(from, state) : from.rounds.reduce((n, r) => n + r.n, 0),
    ),
  ) as [number, number];
  const { tally, goal } = state;
  const grenades = thrown(from, state);
  const items = spent(from, state);
  const ready = readyUsed(from, state);
  const luck = (from.luck ?? 0) - (state.luck ?? from.luck ?? 0);
  return {
    title: state.died
      ? "Flatlined"
      : state.outcome === "lost"
        ? "You went down"
        : state.outcome === "left"
          ? "You got out"
          : "You’re still standing",
    people: [
      dead.length && `Dead: ${who(dead)}.`,
      down.length && `Down: ${who(down)}.`,
      ran.length && `Ran: ${who(ran)}.`,
      gaveUp.length && `Gave up: ${who(gaveUp)}.`,
    ].filter((line) => !!line) as string[],
    tally: [
      ...(goal && goal.kind !== "all"
        ? [
            [
              goal.says ?? "What it was about",
              goal.now === "met" ? goalSaid(state, "met") : goalSaid(state, "missed"),
            ],
          ]
        : []),
      ["Rounds", `${state.round}`],
      ...(tally.fired ? [["Shots landed", `${tally.hits} of ${tally.fired}`]] : []),
      ["Damage taken", `${tally.taken}`],
      ...(state.outcome === "lost" ? [] : [["You have left", `${you.hp} of ${you.hpMax} HP`]]),
      ...(had - has > 0 ? [["Ammunition spent", `${had - has}`]] : []),
      ...(grenades.length ? [["Grenades used", grenades.join(", ")]] : []),
      ...(items.length ? [["Used up", items.join(", ")]] : []),
      ...(luck > 0 ? [["Luck spent", `${luck}, with ${state.luck} left`]] : []),
      ...(ready
        ? [
            [
              "What you did at home",
              ready.sure
                ? counts(ready.sure.left - state.sure!.left)
                : `Took ${ready.extra! - (state.extra ?? 0)} damage for you`,
            ],
          ]
        : []),
      ...(from.ward && state.ward === 0 ? [["Your shield", "Broken, and gone"]] : []),
      ...(from.sp && tally.struck
        ? [["Your armor", `${from.sp} SP, now ${remainingBodySp(from.sp, tally.struck)}`]]
        : []),
    ] as [string, string][],
    injury: state.injury !== from.injury ? state.injury : null,
    // In Life the Game Master says where they come round, and what it cost them.
    after:
      state.outcome === "lost" && !state.died && !lifeFightId(live.origin)
        ? "You come round where you fell, on 1 HP. Whoever put you there has gone, and the job is still yours to finish."
        : null,
  };
}
