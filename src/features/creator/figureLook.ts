/** The person being made, as the figure the rest of the game draws. */
import { outfitPieces, type CartLine, type MannerId } from "@/engine";
import type { Likeness } from "@/engine/likeness";
import { playerLook } from "@/engine/personLook";
import { CHARACTERS, type CharacterId } from "@/engine/skirmish";
import type { PortraitMoment } from "@/features/chargen/portraitPrompt";
import type { ChargenState } from "@/features/chargen/store";
import { homeLooks, inMirror } from "@/features/likeness/style";
import { playerAppearance } from "@/features/play/people/appearance";
import type { CampaignInventoryItem } from "@/lib/backend";
import { mannerNow, outfitNow } from "./answers";
import { faceAt } from "./past";
import { chromeNow } from "./street";

/** Clothes as the wardrobe reads them: the outfit's own catalog pieces, worn. */
const worn = (outfit: string) =>
  outfitPieces(outfit).map((item_id, i) => ({
    id: `outfit-${i}`,
    slot: item_id.split(":")[2],
    item_id,
    kind: "gear",
    quantity: 1,
    condition: "ok",
    equipped: true,
  })) as unknown as CampaignInventoryItem[];

export function dressed(who: {
  role: string | null;
  outfit: string;
  manner: MannerId;
  face: Likeness;
  /** Whatever is in them. */
  chrome?: readonly CartLine[];
}) {
  const role: CharacterId = CHARACTERS.find((c) => c === who.role) ?? "solo";
  const look = { ...playerLook({ role, identity: { age: null, sex: null } }), likeness: who.face };
  // Their face is already on it, so the name only has to be the same every time.
  const installed = (who.chrome ?? []).map((l) => ({
    id: l.lineId,
    item_id: l.itemId,
    foundational_for: l.foundationLineId ?? null,
  }));
  const looks = homeLooks(playerAppearance("you", look), worn(who.outfit), installed, role);
  return inMirror(looks, {
    wear: "street",
    cut: "own",
    color: "original",
    print: "none",
    attitude: who.manner,
  });
}

export const figureOfNow = (state: ChargenState, moment: PortraitMoment = "door") =>
  dressed({
    role: state.roleId,
    outfit: outfitNow(state),
    manner: mannerNow(state),
    face: faceAt(state, moment),
    chrome: chromeNow(state),
  });
