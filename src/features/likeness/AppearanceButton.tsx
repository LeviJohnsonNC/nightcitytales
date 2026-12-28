import { PauseRoom } from "./RoomBackdrop";
import { lazy, Suspense, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScanFace } from "lucide-react";
import type { Likeness } from "@/engine/likeness";
import type { PersonLook } from "@/engine/personLook";
import "./appearance.css";

const Editor = lazy(() => import("./Editor"));
export type Profile = { traits: Likeness; description: string };
export type Model = Profile & {
  name: string;
  look: PersonLook;
  implants?: readonly import("./chrome").Implant[];
  portraitPath?: string | null;
  portraitId?: string | null;
};
export function AppearanceButton({
  model,
  onSave,
  action = "Save appearance",
  label = "Appearance",
}: {
  model: Model;
  onSave: (profile: Profile) => void | Promise<void>;
  action?: string;
  label?: string;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!busy) {
          setOpen(value);
          setError("");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="no-print">
          <ScanFace aria-hidden />
          <span className="pc-label">{label}</span>
        </Button>
      </DialogTrigger>
      <DialogContent
        className="pc-fit"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          heading.current?.focus();
        }}
      >
        <header>
          <DialogTitle ref={heading} tabIndex={-1}>
            {model.name || "Your character"} <span>/ Appearance</span>
          </DialogTitle>
          <DialogDescription>
            Fine-tune your 3D character for combat and home. Your portrait and stats stay as they
            are.
          </DialogDescription>
        </header>
        <PauseRoom />
        <Suspense fallback={<p role="status">Opening the fitting room…</p>}>
          <Editor
            model={model}
            busy={busy}
            error={error}
            action={action}
            cancel={() => setOpen(false)}
            save={async (profile) => {
              setBusy(true);
              setError("");
              try {
                await onSave(profile);
                setOpen(false);
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : "Could not save your appearance. Try again.",
                );
              } finally {
                setBusy(false);
              }
            }}
          />
        </Suspense>
      </DialogContent>
    </Dialog>
  );
}
