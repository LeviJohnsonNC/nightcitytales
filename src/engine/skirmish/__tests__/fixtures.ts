/** Everything somebody could do now, for tests that want to see all of it done. */
import type { RNG } from "../../types";
import { rollDie } from "../../dice";
import { tilesFor } from "../../grid";
import {
  gunIn,
  reachOf,
  refusal,
  standing,
  waysOf,
  youIn,
  type Skirmish,
  type SkirmishAction,
} from "..";

const KINDS = ["shoot", "role", "chrome", "shoot", "role", "chrome"] as const;
const REST = ["move", "throw", "takedown", "reload", "swap", "hunker", "watch", "end"] as const;

function every(s: Skirmish, kind: SkirmishAction["kind"]): SkirmishAction[] {
  const you = youIn(s);
  const foes = standing(s, "them");
  switch (kind) {
    case "shoot":
      return foes.flatMap((f) =>
        waysOf(gunIn(you)).map((how) => ({ kind, targetId: f.id, how }) as const),
      );
    case "takedown":
      return foes.map((f) => ({ kind, targetId: f.id }));
    case "move":
      return [...reachOf(s, you, s.actions).values()]
        .filter((r) => r.cost)
        .map((r) => ({ kind, to: r.tile }));
    case "throw":
      return tilesFor(s.arena).map((at) => ({ kind, at }));
    case "chrome":
      return [
        { kind },
        ...foes.map((f) => ({ kind, targetId: f.id })),
        ...tilesFor(s.arena).map((at) => ({ kind, at })),
      ];
    case "role":
      return [
        { kind },
        { kind, how: "patch" },
        ...foes.flatMap((f): SkirmishAction[] => [
          { kind, targetId: f.id },
          ...(["jam", "blind", "turn", "dose"] as const).map(
            (how) => ({ kind, how, targetId: f.id }) as const,
          ),
        ]),
        ...tilesFor(s.arena).map((at) => ({ kind, at })),
      ];
    default:
      return [{ kind }];
  }
}
/** One of them, by its kind first: there are a great many squares and only one trigger. */
export function anything(s: Skirmish, rng: RNG): SkirmishAction {
  const kinds: SkirmishAction["kind"][] = [...KINDS, ...REST];
  while (kinds.length) {
    const [kind] = kinds.splice(rollDie(kinds.length, rng) - 1, 1);
    const of = every(s, kind!).filter((a) => !refusal(s, a));
    if (of.length) return of[rollDie(of.length, rng) - 1]!;
  }
  return { kind: "end" };
}
