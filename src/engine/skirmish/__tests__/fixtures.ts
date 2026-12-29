/** Everything somebody could do now, for tests that want to see all of it done. */
import type { RNG } from "../../types";
import { rollDie } from "../../dice";
import { tilesFor } from "../../grid";
import {
  bagged,
  beside,
  dangersOf,
  gunIn,
  itemsIn,
  lend,
  mateReady,
  reachOf,
  refusal,
  ROUNDS,
  standing,
  waysOf,
  youIn,
  type MateAction,
  type Skirmish,
  type SkirmishAction,
} from "..";

const KINDS = ["shoot", "role", "chrome", "shoot", "role", "chrome"] as const;
const REST = [
  ...(["move", "throw", "takedown", "reload", "swap", "hunker", "watch", "end"] as const),
  ...(["wreck", "topple", "douse", "return", "hide", "talk"] as const),
];
/** Only where there is something to hit with, or somewhere to go: the test fights have neither. */
const ALSO = ["strike", "strike", "leave"] as const;

function every(s: Skirmish, kind: SkirmishAction["kind"]): SkirmishAction[] {
  const you = youIn(s);
  const foes = standing(s, "them");
  switch (kind) {
    case "shoot": {
      const gun = gunIn(you);
      return foes.flatMap((f) =>
        (gun ? waysOf(gun) : []).flatMap((how) => [
          { kind, targetId: f.id, how } as const,
          { kind, targetId: f.id, how, luck: 1 } as const,
        ]),
      );
    }
    case "talk":
    case "strike":
    case "takedown":
      return foes.map((f) => ({ kind, targetId: f.id }));
    case "move": {
      const to = [...reachOf(s, you, s.actions).values()].filter((r) => r.cost).map((r) => r.tile);
      // Half the time to somebody, for a good deal can only be done from beside them.
      const near = to.filter((t) => foes.some((f) => beside(t, f.tile)));
      return (near.length && s.round % 2 ? near : to).map((at) => ({ kind, to: at }));
    }
    case "throw":
      return bagged(s.grenades).flatMap(({ id: what }) =>
        tilesFor(s.arena).map((at) => ({ kind, at, what })),
      );
    case "chrome":
      return s.fitted.flatMap((piece): SkirmishAction[] => [
        { kind, piece },
        ...foes.map((f) => ({ kind, piece, targetId: f.id })),
        ...tilesFor(s.arena).map((at) => ({ kind, piece, at })),
      ]);
    case "role": {
      // Rarely on offer, and a case with two uses in it is soon spent on anything else.
      const dose = foes
        .map((f) => ({ kind, how: "dose", targetId: f.id }) as const)
        .filter((a) => !refusal(s, a));
      if (dose.length) return dose;
      return [
        { kind },
        { kind, how: "patch" },
        ...foes.flatMap((f): SkirmishAction[] => [
          { kind, targetId: f.id },
          ...(["jam", "blind", "turn"] as const).map(
            (how) => ({ kind, how, targetId: f.id }) as const,
          ),
        ]),
        ...tilesFor(s.arena).map((at) => ({ kind, at })),
      ];
    }
    case "item":
      return itemsIn(s).flatMap(({ id: what }): SkirmishAction[] => [
        { kind, what },
        ...foes.map((f) => ({ kind, what, targetId: f.id })),
        ...tilesFor(s.arena).map((at) => ({ kind, what, at })),
      ]);
    case "reload":
      return [{ kind }, ...ROUNDS.map((round) => ({ kind, with: round }))];
    case "return":
      return (s.lobs ?? []).map((l) => ({ kind, lob: l.id }));
    case "wreck":
    case "topple":
      return [...dangersOf(s.arena).keys()].map((coverId) => ({ kind, coverId }));
    case "pair":
    case "learned":
      return [{ kind }, ...foes.map((f) => ({ kind, targetId: f.id }))];
    case "help":
      return s.order.map((targetId) => ({ kind, targetId }));
    // Whatever they are told to do is one of the player's own, done by somebody else.
    case "mate":
      return mateReady(s)
        ? (["move", "shoot", "strike", "takedown", "reload", "hunker", "work", "help"] as const)
            .flatMap((k) => every(lend(s), k))
            .map((does) => ({ kind, does: does as MateAction }))
        : [];
    default:
      return [{ kind }];
  }
}
/** One of them, by its kind first: there are a great many squares and only one trigger. */
export function anything(s: Skirmish, rng: RNG): SkirmishAction {
  const kinds: SkirmishAction["kind"][] = [
    ...KINDS,
    ...REST,
    ...(s.items ? (["item", "item"] as const) : []),
    ...(s.mate ? (["mate", "mate", "mate"] as const) : []),
    ...(s.pair ? (["pair"] as const) : []),
    ...(s.learned ? (["learned"] as const) : []),
    ...(s.goal?.work ? (["work", "work"] as const) : []),
    ...(s.order.some((id) => s.fighters[id]!.side === "you" && s.fighters[id]!.down)
      ? (["help"] as const)
      : []),
    ...ALSO.filter((k) => (k === "leave" ? s.exit?.yours : youIn(s).blade)),
  ];
  while (kinds.length) {
    const [kind] = kinds.splice(rollDie(kinds.length, rng) - 1, 1);
    const of = every(s, kind!).filter((a) => !refusal(s, a));
    if (of.length) return of[rollDie(of.length, rng) - 1]!;
  }
  return { kind: "end" };
}
