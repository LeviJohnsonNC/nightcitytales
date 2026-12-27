/** Who everybody in a fight out of the game is drawn as: the clothes, faces and colors the
 * drawn people of that same fight would have had (`play/people/appearance.ts`). */
import { mannerOf, type Fighter, type FoeRole } from "@/engine/skirmish";
import { playerFigure } from "@/features/play/encounterModel";
import { combatStyle } from "../likeness/style";
import { withChrome, type Implant } from "../likeness/chrome";
import { equippedLook, type InFight } from "../likeness/equipment";
import type { CampaignInventoryItem, FullCharacter } from "@/lib/backend";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { appearances, type Appearance } from "@/features/play/people/appearance";
import type { Manner } from "./figures/moves";
import { CAST, partOf, type Casting, type Part } from "./skirmishCast";

const DOES: Partial<Record<Fighter["role"], string>> = {
  brawler: "Fists. Comes straight at you.",
  knifer: "Something sharp. Comes straight at you.",
  tough: "Handgun. Not paid enough to die here.",
  ganger: "Submachine gun. Goes round your cover.",
  scavver: "Shotgun. Wants to be close.",
  chromer: "Handgun, and chrome for when you get close.",
  guard: "Handgun. Keeps their distance.",
  cop: "Handgun. Won't run.",
  enforcer: "Rifle. Keeps your head down.",
  pro: "A professional. Goes round your cover, and hits hard.",
  shield: CAST.aegis.does,
  burner: CAST.kiln.does,
  sniper: "Sniper. First a red line, then the shot.",
  runner: CAST.zero.does,
  puppet: CAST.jax.does,
  marionette: CAST.tomas.does,
  mauler: CAST.meathook.does,
  conductor: CAST.maestro.does,
};
const MANNERS: Partial<Record<ReturnType<typeof mannerOf> | Fighter["role"], Manner>> = {
  rusher: "rusher",
  flanker: "ghost",
  gunner: "heavy",
  sniper: "ghost",
  shield: "shield",
  burner: "heavy",
  guard: "suit",
  cop: "heavy",
  pro: "ghost",
  runner: CAST.zero.manner,
  puppet: CAST.jax.manner,
  marionette: CAST.tomas.manner,
  mauler: CAST.meathook.manner,
  conductor: CAST.maestro.manner,
  minded: CAST.noor.manner,
  trigger: CAST.ash.manner,
  bruiser: CAST.rook.manner,
  wirehead: CAST.sparrow.manner,
};

const partFor = (name: string, look: Appearance): Pick<Part, "name" | "voice" | "look"> => ({
  name,
  look,
  voice: look.build === "w" ? "high" : "low",
});

// A roster edit can be newer than the saved fight. Refresh only the cast.
// Keep the encounter's outfit and all saved damage, armor and turns.
export function refreshedCast(live: LiveEncounter, character: FullCharacter) {
  const player = Object.values(live.state.combatants).find((c) => c.isPlayer);
  if (!player) return live.data;
  const current = live.data[player.id];
  const file = playerFigure(character, player.spBody);
  if (!current || !file.likeness) return live.data;
  const look = { ...(current.look ?? file), likeness: file.likeness };
  return { ...live.data, [player.id]: { ...current, look } };
}

/** The looks are worked out once: nobody changes clothes halfway through. */
export function lifeCast(
  live: Pick<LiveEncounter, "id" | "state" | "data" | "sceneContext">,
  equipment?: {
    wardrobe?: import("@/engine/homeRoom").Wardrobe | undefined;
    implants?: readonly Implant[];
    rows: CampaignInventoryItem[];
    startSp: number;
    gunRows: string[];
  },
): Casting {
  const looks = appearances(live);
  const player = Object.values(live.state.combatants).find((c) => c.isPlayer);
  if (equipment && player) {
    const look = looks.get(player.id);
    const from: InFight = {
      armor: live.data[player.id]?.armor,
      body: equipment.startSp,
      head: player.spHead,
      gunRows: equipment.gunRows,
    };
    if (look)
      looks.set(
        player.id,
        withChrome(equippedLook(look, equipment.rows, from), equipment.implants),
      );
  }
  return (f, who) => {
    const actor = Object.values(live.state.combatants).find((c) =>
      f.id === "you" ? c.isPlayer : c.id === f.id,
    );
    const look = actor && looks.get(actor.id);
    // Whoever turned up during it: backup, or what a Tech set down.
    if (!look) return partOf(f, who);
    const part = partFor(actor.name, look);
    if (f.id === "you")
      return {
        ...part,
        look: combatStyle(look, who, equipment?.wardrobe),
        does: "",
        manner: CAST[who].manner,
      };
    const role = f.role as FoeRole;
    if (f.role === "bystander")
      return { ...part, does: "Nothing to do with this.", manner: "runner" };
    return {
      ...part,
      does: actor.side === "friendly" ? "On your side." : (DOES[role] ?? ""),
      manner: MANNERS[role] ?? MANNERS[mannerOf(role)] ?? "runner",
      ...(role === "shield" && { carries: "held-shield" as const }),
      ...(role === "burner" && { carries: "held-tank" as const }),
    };
  };
}
