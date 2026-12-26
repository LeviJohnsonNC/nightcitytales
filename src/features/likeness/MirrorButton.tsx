import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Shirt } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import type { HomeStage } from "../home/stage/stage";
import type { Appearance } from "../play/people/appearance";
import type { Injury } from "@/engine/skirmish";
import { KitButton } from "./KitButton";
import { combatStyle } from "./style";

const Wardrobe = lazy(() => import("./Wardrobe"));
export type Resident = {
  look: Appearance;
  street: Appearance;
  casual: Appearance;
  injury?: Injury | null;
  hurt?: number;
};
type Fit = { name: string; stage: HomeStage; resident: Resident };
export function MirrorButton({ stage, name, resident }: Fit) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    stage.inMirror = open;
    if (open) stage.blur();
    return () => {
      stage.inMirror = false;
    };
  }, [open, stage]);
  useEffect(() => {
    stage.mirror = () => setOpen(true);
    return () => {
      stage.mirror = null;
    };
  }, [stage]);
  const { look } = resident;
  const outfit = stage.home.wardrobe;
  const gear = useMemo(() => combatStyle(look, look.style!.role, outfit), [look, outfit]);
  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!busy) setOpen(next);
        }}
      >
        <DialogTrigger asChild>
          <button
            type="button"
            className="hm-icon"
            aria-label="Wardrobe"
            title="Wardrobe"
            disabled={!stage.read().ready || stage.read().locked}
          >
            <Shirt aria-hidden />
          </button>
        </DialogTrigger>
        <DialogContent className="pc-fit pc-mirror">
          <DialogTitle className="sr-only">{name} / Wardrobe</DialogTitle>
          <DialogDescription className="sr-only">
            Try a look and choose how you move. Combat always uses your equipped gear.
          </DialogDescription>
          <Suspense fallback={<p role="status">Opening wardrobe…</p>}>
            {open && (
              <Wardrobe
                name={name}
                stage={stage}
                resident={resident}
                busy={busy}
                setBusy={setBusy}
                close={() => setOpen(false)}
              />
            )}
          </Suspense>
        </DialogContent>
      </Dialog>
      <KitButton name={name} look={gear} />
    </>
  );
}
