/** The new fight in a real place, with whoever the Game Master said was there. */
import { composeLifeFight } from "../../lifeFightScene";
import type { FighterKind, LifeFight } from "../../lifeFight";
import { tileOf } from "../../grid";
import type { RNG } from "../../types";
import type { Asked } from "../fight";
import type { CardId } from "../../climb";
import type { FriendRole, Voice } from "..";
import type { FoeRole } from "../rules";
import type { Wave } from "../types";
import { enlist, exitsOf, startFight, theOthers, type Sheet, type Skirmish } from "..";

export const SHEET: Omit<Sheet, "tile"> = {
  role: "solo",
  name: "Vex",
  hp: 35,
  hpMax: 40,
  sp: 11,
  body: 6,
  move: 6,
  guns: [
    { id: "row_pistol", itemId: "heavy_pistol", loaded: 8, total: 12 },
    { id: "row_rifle", itemId: "assault_rifle", loaded: null, total: 14 },
  ],
  blades: [{ itemId: "light_melee", total: 11 }],
  brawl: 9,
  chrome: ["neural_link", "sandevistan", "wolvers"],
  spare: { basic: 30 },
  grenades: {},
  injury: null,
};
export function fightAt(
  place: string,
  kinds: FighterKind[],
  rng: RNG,
  {
    sheet = {},
    ground,
    friend,
    deadly = null,
    goal,
    as,
    told = false,
    pair = false,
    voices,
    learned,
    kick,
    cards,
    foes = [],
    waves,
    loyal = 0,
  }: {
    sheet?: Partial<Sheet>;
    ground?: LifeFight["ground"];
    friend?: FighterKind;
    deadly?: number | null;
    goal?: Asked;
    /** What the friend is good at, whether they do as they are told, and whether they and the
     * player would bleed for each other. */
    as?: FriendRole;
    told?: boolean;
    pair?: boolean;
    voices?: Voice[];
    learned?: { as: FriendRole; from: string };
    kick?: { from: string };
    /** What they picked as they got better. */
    cards?: readonly CardId[];
    /** What each of them fights as, where that is not what their gun says, and who comes later. */
    foes?: readonly (FoeRole | undefined)[];
    waves?: Wave[];
    /** No money moves whoever leads them. */
    loyal?: number;
  } = {},
): Skirmish {
  const { layout, actors } = composeLifeFight({
    id: "narration",
    locationKey: place,
    name: "Somewhere",
    where: "at the bar",
    fight: {
      against: kinds.map((kind, i) => ({ id: `foe_${i}`, name: `Dex ${i}`, kind })),
      others: [{ id: "keeper", name: "Olin" }],
      crowd: "few",
      wants: deadly ? "kill" : "beat",
      ...(ground && { ground }),
    },
    ...(friend && { beside: [{ id: "friend", name: "Rook", kind: friend }] }),
  });
  const { arena } = layout;
  const foeAs = (id: string) => foes[kinds.findIndex((_, i) => id === `foe_${i}`)];
  return startFight(
    {
      arena,
      you: enlist({ ...SHEET, tile: tileOf(arena, arena.playerStart), ...sheet }).self,
      others: theOthers(
        actors.map((a) => ({
          id: a.id,
          name: a.name,
          side: a.side === "hostile" ? "them" : a.side === "friendly" ? "you" : "nobody",
          tile: tileOf(arena, a.position),
          hp: a.profile?.hp ?? 20,
          hpMax: a.profile?.hp ?? 20,
          sp: a.profile?.sp ?? 0,
          profile: a.profile,
          ...(a.id === "friend" && as && { as }),
          ...(Number(a.id.slice(4)) < loyal && { loyal: true as const }),
          ...(foeAs(a.id) && { as: foeAs(a.id)! }),
        })),
      ),
      exit: { ...exitsOf(arena), yours: true },
      deadly,
      ...(goal && { goal }),
      ...(told && { mate: "friend" }),
      ...(pair && { pair: "friend" }),
      ...(voices && { voices }),
      ...(learned && { learned }),
      ...(kick && { kick }),
      ...(cards && { cards }),
      ...(waves && { waves }),
    },
    rng,
  );
}
