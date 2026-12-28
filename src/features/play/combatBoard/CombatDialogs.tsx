import type { ReactNode } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { NpcDossier } from "@/features/cast/NpcName";
import type { findNpcNumbered } from "@/features/cast/npcDirectory";

/** The combat screen's dialogs: a combatant's dossier, and the journal. */
export function CombatDialogs({
  dossierNpc,
  setDossier,
  panel,
  setPanel,
  journal,
}: {
  dossierNpc: ReturnType<typeof findNpcNumbered>;
  setDossier: (name: string | null) => void;
  panel: "journal" | null;
  setPanel: (panel: "journal" | null) => void;
  journal: ReactNode;
}) {
  return (
    <>
      {dossierNpc && (
        <NpcDossier
          npc={dossierNpc}
          open={true}
          onOpenChange={(open) => {
            if (!open) setDossier(null);
          }}
        />
      )}
      <Dialog
        open={panel !== null}
        onOpenChange={(open) => {
          if (!open) setPanel(null);
        }}
      >
        <DialogContent className="combat-dialog">
          <DialogTitle>Combat journal</DialogTitle>
          <DialogDescription>
            The scene, your character, and the record of the fight.
          </DialogDescription>
          <div className="combat-dialog-body">{journal}</div>
        </DialogContent>
      </Dialog>
    </>
  );
}
