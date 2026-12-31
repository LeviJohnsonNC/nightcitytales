import { lazy, Suspense, useRef } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { NotebookText } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LifeBundle } from "@/features/life/lifeBundleOps";
import type { PlayBundle } from "./playBundleOps";

const InPlaySheet = lazy(() => import("../roster/sheet/InPlaySheet"));

export function SheetDrawer({
  bundle,
  label = "Character sheet",
  compact = false,
}: {
  bundle: LifeBundle | PlayBundle;
  label?: string;
  compact?: boolean;
}) {
  const content = useRef<HTMLDivElement>(null);
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button variant="secondary" size="default" aria-label={label}>
          <NotebookText />
          {compact ? "Sheet" : label}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 overflow-y-auto bg-black">
          <Dialog.Content
            ref={content}
            className="min-h-full"
            aria-describedby={undefined}
            onEscapeKeyDown={(e) => {
              // Radix consumes Escape before a native modal gets its cancel event.
              const inner = content.current?.querySelector<HTMLDialogElement>("dialog[open]");
              if (!inner) return;
              e.preventDefault();
              inner.close();
            }}
          >
            <Dialog.Title className="sr-only">
              {bundle.character.character.name} · Character sheet
            </Dialog.Title>
            <Suspense
              fallback={<Dialog.Close className="p-5">Loading character… Close</Dialog.Close>}
            >
              <InPlaySheet bundle={bundle} />
            </Suspense>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
