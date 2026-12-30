/** The move each Role has, used the way somebody would who had read what it does and no more:
 * soon, and where it catches the most of them. For measuring with. */
import { tilesFor } from "../../grid";
import {
  beside,
  CARDS,
  catchesIt,
  foesInView,
  heardBy,
  inItsWay,
  metresOf,
  reachOf,
  refusal,
  ridePath,
  roleMoveOf,
  standing,
  turretSpots,
  youIn,
  type Fighter,
  type Skirmish,
  type SkirmishAction,
} from "..";

const role = (more: object = {}) => ({ kind: "role", ...more }) as SkirmishAction;
const most = <T>(list: readonly T[], of: (one: T) => number): T | undefined =>
  [...list].sort((a, b) => of(b) - of(a))[0];

export function roleMove(s: Skirmish): SkirmishAction | null {
  if (s.special < 1 || s.locked) return null;
  const you = youIn(s);
  const foes = standing(s, "them");
  if (!foes.length) return null;
  const can = (a: SkirmishAction) => (refusal(s, a) ? null : a);
  const seen = foesInView(s);
  const rank = s.rank;
  const toughest = (list: readonly Fighter[]) => most(list, (f) => f.hp + f.armor * 3);
  switch (s.who) {
    case "solo":
      if (s.cards?.includes("one_after_another") && you.gun < 0)
        return foes.filter((f) => metresOf(f.tile, you.tile) <= 7).length > 1 ? can(role()) : null;
      // Somebody who means to do it by hand puts the gun away first.
      if (s.cards?.includes("one_after_another") && you.blade && you.blade !== "fists") return null;
      return seen.length > 1 || foes.length === 1 ? can(role()) : null;
    case "netrunner": {
      const { uses } = roleMoveOf("netrunner", rank).turn;
      const well = seen.filter((f) => !f.trouble && !f.turned && !f.dazed);
      // Two guns at once is worth more than one of them turning round.
      const both = seen.find((f) => f.guns.length && !f.trouble && catchesIt(s, f, "jam"));
      const two = both && can(role({ how: "jam", targetId: both.id }));
      if (two) return two;
      const loud =
        s.cards?.includes("in_their_hands") && !s.done?.includes("in_their_hands")
          ? toughest(well.filter((f) => f.guns.length))
          : undefined;
      if (loud) return can(role({ how: "jam", targetId: loud.id }));
      if (s.special >= uses && foes.length > 1)
        for (const f of well) {
          const turn = can(role({ how: "turn", targetId: f.id }));
          if (turn) return turn;
        }
      const armed = toughest(well.filter((f) => f.guns.length));
      return armed ? can(role({ how: "jam", targetId: armed.id })) : null;
    }
    case "tech": {
      const spot = most(turretSpots(s), (t) => -Math.min(...foes.map((f) => metresOf(f.tile, t))));
      return spot ? can(role({ at: spot })) : null;
    }
    case "medtech": {
      const by = toughest(foes.filter((f) => can(role({ how: "dose", targetId: f.id }))));
      if (you.hp < you.hpMax * 0.55) return can(role({ how: "patch" }));
      if (by) return can(role({ how: "dose", targetId: by.id }));
      // Over there and into their neck, when it is one walk away.
      if (s.moved || s.actions < 2) return null;
      const to = most(
        [...reachOf(s, you, 1).values()].filter(
          (r) => r.cost && foes.some((f) => f.hp > 12 && beside(f.tile, r.tile)),
        ),
        (r) => -r.cost,
      );
      return to ? can({ kind: "move", to: to.tile }) : null;
    }
    case "rockerboy": {
      // Up to the front of the stage first, for somebody who has a reason to be there.
      const near = (t: { col: number; row: number }) =>
        foes.filter((f) => metresOf(f.tile, t) <= CARDS.front_row.metres).length;
      if (s.cards?.includes("front_row") && !s.moved && s.actions > 1) {
        const to = most(
          [...reachOf(s, you, 1).values()].filter((r) => r.cost),
          (r) => near(r.tile) - r.cost * 0.01,
        );
        if (to && near(to.tile) > near(you.tile)) return can({ kind: "move", to: to.tile });
      }
      return heardBy(s).length >= Math.min(2, foes.length) ? can(role()) : null;
    }
    case "media":
      return foes.length > 1 ? can(role()) : null;
    case "lawman":
      return can(role());
    case "exec": {
      const worst = toughest(seen.filter((f) => can(role({ targetId: f.id }))));
      return worst ? role({ targetId: worst.id }) : null;
    }
    case "fixer": {
      const { stash } = s;
      const { radius } = roleMoveOf("fixer", rank);
      if (!stash) return null;
      if (!beside(you.tile, stash)) {
        const near = [...reachOf(s, you, 2).values()]
          .filter((r) => r.cost && beside(r.tile, stash))
          .sort((a, b) => a.cost - b.cost)[0];
        return near && !s.moved ? can({ kind: "move", to: near.tile }) : null;
      }
      const at = most(
        tilesFor(s.arena).filter(
          (t) =>
            metresOf(you.tile, t) > radius + 0.5 &&
            foes.some((f) => metresOf(f.tile, t) <= radius) &&
            can(role({ at: t })),
        ),
        (t) =>
          foes.filter((f) => metresOf(f.tile, t) <= radius).length -
          Math.min(...foes.map((f) => metresOf(f.tile, t))) * 0.01,
      );
      return at ? role({ at }) : null;
    }
    case "nomad": {
      const hits = (path: { col: number; row: number }[]) =>
        foes.filter((f) => path.some((t) => t.col === f.tile.col && t.row === f.tile.row)).length;
      const rows = tilesFor(s.arena).filter((t) => hits(ridePath(s, t) ?? []));
      const best = (list: typeof rows) => most(list, (t) => hits(ridePath(s, t)!));
      const at = best(rows.filter((t) => can(role({ at: t }))));
      // Out of the road first, for a car that would get more of them.
      const row = s.special
        ? best(
            rows.filter(
              (t) =>
                inItsWay(s, t) &&
                !can(role({ at: t })) &&
                hits(ridePath(s, t)!) > (at ? hits(ridePath(s, at)!) : 0),
            ),
          )
        : undefined;
      if (at && (!row || s.moved || s.actions < 2)) return role({ at });
      if (!row || s.moved || s.actions < 2) return null;
      const aside = most(
        [...reachOf(s, you, 1).values()].filter((r) => r.cost && r.tile.row !== row.row),
        (r) => -r.cost,
      );
      return aside ? can({ kind: "move", to: aside.tile }) : null;
    }
  }
}
