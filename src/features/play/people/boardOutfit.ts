/** Presentation only. The older board gets one costume at the start,
 * exactly as it gets a fixed atlas for each weapon. Use the live rows and
 * saved SP even when the character's appearance changed after the save. */
import { CHARACTERS } from "@/engine/skirmish";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import type { PlayBundle } from "../playBundleOps";
import { liveInventory } from "../liveInventory";
import { playerFigure } from "../encounterModel";
import { equippedLook } from "../../likeness/equipment";
import { withChrome } from "../../likeness/chrome";
import { combatStyle } from "../../likeness/style";
import type { Appearance } from "./appearance";

export type BoardOutfit = Pick<PlayBundle, "character" | "inventory" | "cyberware" | "wardrobe">;

export function boardOutfit(live: LiveEncounter, id: string, look: Appearance, gear: BoardOutfit) {
  const player = live.state.combatants[id];
  if (!player?.isPlayer) return look;
  const { character, inventory, cyberware, wardrobe } = gear;
  const face = playerFigure(character, player.spBody).likeness;
  const rows = liveInventory(inventory, character);
  const refreshed: Appearance = face
    ? {
        ...look,
        likeness: face,
        size: face.height / 180,
        build: face.frame === "curved" ? "w" : "m",
        colors: { ...look.colors, skin: face.skin, hair: face.color },
      }
    : look;
  const dressed = equippedLook(refreshed, rows, {
    armor: live.data[id]?.armor,
    head: player.spHead,
    body: player.spBody,
    gunRows: rows.filter((r) => r.slot === "weapon").map((r) => r.id),
  });
  const role = CHARACTERS.find((c) => c === character.character.role) ?? "solo";
  return combatStyle(withChrome(dressed, cyberware), role, wardrobe);
}
