/** Toggle has one fixed, level lane. The distance and the screen are the
 * only variables. A sight picture uses real odds and never resolves a shot. */
import local from "@/data/rules/counter-finds.json";
import { centreOf, TILE_METRES } from "../grid";
import { enlist, type Carried } from "./enlist";
import { startFight } from "./fight";
import { shotOdds } from "./odds";
import { panelAt } from "./panels";
import { SKIRMISH } from "./rules";
import type { CounterKit } from "./counter";
import { youIn } from "./who";

export const LANE = local.laneMetres;
export const MAX_CARRIED_GUNS = SKIRMISH.kit.most;
const tile = { col: 1, row: 1 };
export function compareLoadout(kit: CounterKit, itemId: string, total: number) {
  if (!Object.hasOwn(SKIRMISH.kit.guns, itemId)) return null;
  const offer: Carried = { itemId, total, id: "counter", loaded: null };
  const before = enlist({ ...kit, tile }).guns;
  const after = enlist({ ...kit, guns: [...kit.guns, offer], tile }).guns;
  const carries = after.some((g) => g.id === offer.id);
  const cut = before.find((g) => !after.some((kept) => kept.id === g.id));
  const carried = before.map((g) => kit.guns.find((i) => i.id === g.id)!);
  return {
    offer,
    carried,
    carries,
    displaced: cut ? carried.find((i) => i.id === cut.id) : undefined,
  };
}

/** A full magazine for each demonstration. Use the round the player has in
 * their own weapon. No roll, hidden player or surprise first action. */
export function sightPicture(kit: CounterKit, gun: Carried, metres: number, screen: boolean) {
  if (!LANE.includes(metres)) return null;
  const { self } = enlist({ ...kit, tile, guns: [{ ...gun, loaded: null }] });
  if (!self.guns.length) return null;
  const target = { col: tile.col + metres / TILE_METRES, row: tile.row };
  // A Fixer's optional stash is immaterial on the lane. Its private
  // placement never reads the campaign's random source.
  const state = startFight(
    {
      arena: {
        key: "shop:lane",
        label: "Toggle’s lane",
        extent: { width: Math.max(...LANE) + 4 * TILE_METRES, height: 3 * TILE_METRES },
        playerStart: centreOf(tile),
        hostileSlots: [centreOf(target)],
        cover: [],
      },
      you: self,
      others: [
        {
          id: "paper",
          name: "Paper target",
          side: "them",
          role: "gunner",
          tile: target,
          hp: 1,
          hpMax: 1,
          armor: 0,
          skill: 0,
          move: 0,
        },
      ],
      exit: { label: "Lane", tiles: [], yours: true },
      deadly: null,
    },
    () => 0.5,
  );
  if (screen)
    state.arena = { ...state.arena, cover: [panelAt(state, { ...target, col: target.col - 1 })] };
  const shooter = youIn(state);
  const odds = shotOdds(state, shooter, state.fighters["paper"]!);
  return odds && { ...odds, percent: odds.tenths * 10 };
}
