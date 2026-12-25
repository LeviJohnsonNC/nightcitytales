/** Guns that do not stop at one person: fire, over everybody down one way, and a rail, through
 * whoever it is pointed at and whoever is behind them. */
import { centreOf, tilesFor, type Tile } from "../grid";
import { burnable } from "./dangers";
import { groundOf, lobs, sees } from "./ground";
import { metresOf, soak } from "./odds";
import { blaze } from "./room";
import { gunOf, SKIRMISH, type GunId } from "./rules";
import { gunIn, type Turn } from "./turn";
import type { Fighter, Skirmish } from "./types";
import { kindOfFoe } from "./who";

const F = SKIRMISH.tricks.stream;

/** How far along a line from somewhere to somewhere a square is, and how far off it. */
function along(from: Tile, at: Tile, tile: Tile) {
  const [a, b, c] = [centreOf(from), centreOf(at), centreOf(tile)];
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const long = Math.hypot(dx, dy) || 1;
  const [x, y] = [c.x - a.x, c.y - a.y];
  return { on: (x * dx + y * dy) / long, off: Math.abs(x * dy - y * dx) / long, long };
}
/** Everywhere fire from there, pointed at that, goes, and everybody it goes over. It widens
 * as it goes, and nothing but a wall or something as tall as one is in its way. */
export function sprayOf(state: Skirmish, from: Tile, at: Tile, gun: GunId) {
  const metres = gunOf(gun).stream!;
  const ground = groundOf(state.arena, state.cover);
  const over = (tile: Tile) => {
    const { on, off } = along(from, at, tile);
    return (
      on > 0.5 &&
      metresOf(from, tile) <= metres &&
      off <= F.wide + on * F.widens &&
      sees(ground, from, tile)
    );
  };
  return {
    tiles: tilesFor(state.arena).filter(over),
    people: state.order.filter((id) => {
      const f = state.fighters[id]!;
      return !f.down && over(f.tile);
    }),
  };
}
export function torch(turn: Turn, shooter: Fighter, target: Fighter) {
  const { state } = turn;
  const gun = gunIn(shooter)!;
  const at = target.tile;
  const { tiles, people } = sprayOf(state, shooter.tile, at, gun);
  if (shooter.id === "you") {
    shooter.loaded[shooter.gun]!--;
    state.tally.fired++;
    if (people.length) state.tally.hits++;
  }
  const caught = people.map((id) => state.fighters[id]!).filter((f) => f.id !== shooter.id);
  const hurt = caught.flatMap((f) => {
    const raw = turn.between(gunOf(gun).damage);
    const { ward } = turn.warded(f, raw) ?? {};
    if (ward !== undefined) return [];
    const damage = turn.noticed(f, shooter, soak(raw, f.armor));
    turn.hurt(f, damage, shooter);
    if (f.id === "you") state.tally.struck++;
    return [{ id: f.id, damage, hp: f.hp }];
  });
  turn.say({
    type: "torch",
    id: shooter.id,
    targetId: target.id,
    gun,
    from: shooter.tile,
    at,
    tiles,
    hurt,
  });
  for (const f of caught) {
    turn.settleDown(f, shooter);
    if (!f.down) turn.rattle(f);
    alight(turn, f, shooter);
  }
  // The floor catches where it was pointed, and not all the way there.
  blaze(
    turn,
    tiles.filter((t) => metresOf(t, at) <= F.floor),
    at,
    shooter,
  );
}
/** They are on fire, unless they came dressed for it. */
export function alight(turn: Turn, who: Fighter, by: Fighter) {
  if (who.down || who.burning || !burnable(who) || kindOfFoe(who)?.tank) return;
  who.burning = by.id;
  turn.say({ type: "alight", id: who.id });
}
/** Everybody a shot through one of them would find on the far side. */
export function behindThem(state: Skirmish, shooter: Fighter, target: Fighter): Fighter[] {
  const ground = groundOf(state.arena, state.cover);
  const reach = along(shooter.tile, target.tile, target.tile).long;
  return state.order
    .map((id) => ({ f: state.fighters[id]! }))
    .filter(({ f }) => !f.down && f.id !== shooter.id && f.id !== target.id)
    .map(({ f }) => ({ f, ...along(shooter.tile, target.tile, f.tile) }))
    .filter(
      ({ f, on, off }) =>
        on > reach && on <= reach + F.past && off <= F.off && lobs(ground, shooter.tile, f.tile),
    )
    .sort((a, b) => a.on - b.on)
    .map(({ f }) => f);
}
