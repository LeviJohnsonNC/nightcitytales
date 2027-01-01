import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { DialogClose } from "@/components/ui/dialog";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { LifeBundle } from "@/features/life/lifeBundleOps";
import type { PlayBundle } from "@/features/play/playBundleOps";
import { Identity } from "./Identity";
import { SheetTabs } from "./SheetTabs";
import { livingSheet } from "./living";
import { readHistory } from "./readAdventure";
import { savedSheet } from "./saved";
import "@/features/likeness/appearance.css";
import "./sheet.css";

/** Use the open scene's own vitals and kit, even mid-turn. A failure reading
 * older receipts must never take away the sheet or the way back to play. */
export default function InPlaySheet({ bundle }: { bundle: LifeBundle | PlayBundle }) {
  const { character, campaign } = bundle;
  const history = useQuery({
    queryKey: [
      "character",
      character.character.id,
      "history",
      campaign.id,
      bundle.events.at(-1)?.seq,
    ],
    queryFn: () => readHistory(campaign.id),
    retry: false,
  });
  const file = useMemo(
    () =>
      livingSheet(savedSheet(character), {
        campaign,
        inventory: bundle.inventory,
        events: history.data ?? bundle.mapEvents ?? [],
        vitals: bundle.vitals,
        injury: bundle.injury ?? null,
        npcs: bundle.npcs,
        ...("chairWaits" in bundle && { chairWaits: bundle.chairWaits }),
        ...("dead" in bundle && { dead: bundle.dead }),
        tally: bundle.tally,
        cyberware: bundle.cyberware,
        standings: "factionStandings" in bundle ? bundle.factionStandings : bundle.standings,
        ...("known" in bundle && { known: bundle.known }),
      }),
    [bundle, character, campaign, history.data],
  );
  return (
    <div className="cs cs-in-play">
      <Identity
        file={file}
        back={
          <DialogClose className="cs-back">
            <ArrowLeft aria-hidden /> Back to game
          </DialogClose>
        }
      >
        <div className="cs-play">
          <DialogClose className="cs-start">
            Return to game <ArrowRight aria-hidden />
          </DialogClose>
        </div>
        {history.isError && <p role="status">Some earlier history is unavailable.</p>}
      </Identity>
      <SheetTabs file={file} userId={campaign.user_id} inPlay />
    </div>
  );
}
