import { lazy, Suspense, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Cpu } from "lucide-react";
import type { TravelMode } from "@/engine";
import { DockTile } from "./hud/DockTile";
import type { LifeBundle } from "./lifeOps";
import { useRipperdoc } from "./useRipperdoc";

const RipperdocChair = lazy(() => import("./RipperdocChair"));

export type Visit = {
  bundle: LifeBundle;
  onTravel?: ((placeKey: string) => void) | undefined;
  travelBusy?: boolean | undefined;
  travelMode?: TravelMode | undefined;
};

export function RipperdocSheet({
  narrate,
  ...visit
}: Visit & {
  narrate: (facts: string) => Promise<boolean>;
}) {
  // Keep the prepared transaction across close/reopen, including a retry
  // after a lost response. Only mount the catalog when the tile opens.
  const clinic = useRipperdoc(visit.bundle, narrate);
  const [open, setOpen] = useState(false);
  function change(next: boolean) {
    if (!next && clinic.busy) return;
    setOpen(next);
    if (!next) clinic.clearMessage();
  }
  return (
    <Dialog.Root open={open} onOpenChange={change}>
      <Dialog.Trigger asChild>
        <DockTile icon={<Cpu className="size-6" />} label="Ripperdoc" />
      </Dialog.Trigger>
      {open && (
        <Suspense fallback={<p role="status">Opening the clinic…</p>}>
          <RipperdocChair {...visit} clinic={clinic} close={() => change(false)} />
        </Suspense>
      )}
    </Dialog.Root>
  );
}
