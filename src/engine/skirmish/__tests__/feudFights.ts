/** The fights that whoever wants the player dead starts (`engine/feud.ts`), as the game sets them
 * up, for measuring with. */
import type { CardId } from "../../climb";
import { feudFighters, feudPlan, type FeudDanger, type FeudHabit, type FeudKind } from "../../feud";
import { tileOf } from "../../grid";
import { composeLifeFight } from "../../lifeFightScene";
import type { RNG } from "../../types";
import {
  enlist,
  exitsOf,
  startFight,
  theOthers,
  type FriendRole,
  type Sheet,
  type Skirmish,
} from "..";
import { SHEET } from "./anywhere";

export type FeudFight = {
  name: string;
  danger: FeudDanger;
  n: number;
  kind: FeudKind;
  habit?: FeudHabit;
  sheet?: Partial<Sheet>;
  /** Whoever is with the player, and what they are good at. */
  mate?: FriendRole;
  place?: string;
  cards?: readonly CardId[];
};
export function feudFight(from: FeudFight, rng: RNG): Skirmish {
  const { name, danger, n, kind, habit, sheet, mate, place = "g6", cards } = from;
  const foe = { key: "foe", name };
  const sent = feudFighters(foe, { n, kind, ...(habit && { habit }) }, danger)!;
  const plan = feudPlan(foe, sent.as);
  const { layout, actors } = composeLifeFight({
    ...{ id: "narration", locationKey: place, name: "Somewhere", where: "the door" },
    fight: {
      against: sent.against,
      others: [],
      crowd: "few",
      wants: kind === "self" ? "kill" : "beat",
    },
    ...(mate && { beside: [{ id: "friend", name: "Rook", kind: "smg" as const }] }),
  });
  const { arena } = layout;
  return startFight(
    {
      arena,
      you: enlist({ ...SHEET, tile: tileOf(arena, arena.playerStart), ...sheet }).self,
      others: theOthers(
        actors.map((a) => ({
          ...{ id: a.id, name: a.name, tile: tileOf(arena, a.position), profile: a.profile },
          side: a.side === "hostile" ? "them" : a.side === "friendly" ? "you" : "nobody",
          ...{ hp: a.profile?.hp ?? 20, hpMax: a.profile?.hp ?? 20, sp: a.profile?.sp ?? 0 },
          ...(a.id === "friend" ? mate && { as: mate } : sent.as[a.id] && { as: sent.as[a.id]! }),
        })),
      ),
      exit: { ...exitsOf(arena), yours: true },
      // BODY, for the Death Saves.
      deadly: kind === "self" ? 6 : null,
      ...(cards && { cards }),
      ...(plan?.goal && { goal: plan.goal }),
      ...(mate && { mate: "friend", ...(kind === "friend" && { after: "friend" }) }),
    },
    rng,
  );
}
