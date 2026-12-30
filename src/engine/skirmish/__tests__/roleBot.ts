/** The move each Role has, used the way somebody would who had read what it does and no more:
 * soon, and where it catches the most of them. For measuring with. */
import { tilesFor } from "../../grid";
import {
  beside,
  foesInView,
  heardBy,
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
      return seen.length > 1 || foes.length === 1 ? can(role()) : null;
    case "netrunner": {
      const { uses } = roleMoveOf("netrunner", rank).turn;
      const well = seen.filter((f) => !f.trouble && !f.turned && !f.dazed);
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
      const by = toughest(foes.filter((f) => beside(f.tile, you.tile)));
      if (you.hp < you.hpMax * 0.55) return can(role({ how: "patch" }));
      return by ? can(role({ how: "dose", targetId: by.id })) : null;
    }
    case "rockerboy":
      return heardBy(s).length >= Math.min(2, foes.length) ? can(role()) : null;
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
      const at = most(
        tilesFor(s.arena).filter((t) => hits(ridePath(s, t) ?? []) && can(role({ at: t }))),
        (t) => hits(ridePath(s, t)!),
      );
      return at ? role({ at }) : null;
    }
  }
}
