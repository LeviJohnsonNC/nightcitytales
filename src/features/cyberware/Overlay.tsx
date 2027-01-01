import * as Dialog from "@radix-ui/react-dialog";
import { useState, type ReactNode } from "react";
import { X } from "lucide-react";

/** Radix restores focus to the control that opened this layer, including
 * inside the in-play character sheet or the first-night chair. */
export function Overlay({
  title,
  kicker,
  close,
  children,
  kind = "",
  locked = false,
}: {
  title: string;
  kicker: string;
  close: () => void;
  children: ReactNode;
  kind?: string;
  locked?: boolean;
}) {
  const [opener] = useState(() => document.activeElement);
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !locked) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="cw-shade" />
        <Dialog.Content
          className={"cw cw-pop " + kind}
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener instanceof HTMLElement && opener.isConnected)
              opener.focus({ preventScroll: true });
          }}
        >
          <header className="cw-pop-head">
            <div>
              <small>{kicker}</small>
              <Dialog.Title>{title}</Dialog.Title>
            </div>
            <Dialog.Close aria-label="Close" disabled={locked} className="cw-icon">
              <X />
            </Dialog.Close>
          </header>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
