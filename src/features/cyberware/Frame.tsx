import type { ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronRight, X } from "lucide-react";
import { imagePath } from "./model";
import "./studio.css";

/** The two halves of the chair painting are illustrations of a visit.
 * Identity, location and amounts are typeset from the active save. */
export function Frame({
  mode,
  title,
  crumb,
  eyebrow,
  caption,
  detail,
  nav,
  children,
  close,
}: {
  mode: "creation" | "life";
  title: string;
  crumb: string;
  eyebrow: string;
  caption: ReactNode;
  detail: ReactNode;
  nav?: ReactNode;
  children: ReactNode;
  close: () => void;
}) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="cw-shade cw-base" />
      <Dialog.Content className="cw cw-frame" data-mode={mode} aria-describedby={undefined}>
        <div className="cw-stage">
          <aside className="cw-cover">
            <div className="cw-paint" style={{ backgroundImage: `url(${imagePath("chair")})` }} />
            <div className="cw-caption">
              <b>{eyebrow}</b>
              <Dialog.Title>{title}</Dialog.Title>
              <h3>{caption}</h3>
              <div>{detail}</div>
            </div>
          </aside>
          <main className="cw-bench">
            <header className="cw-nav">
              <span>{mode === "creation" ? "Character creation" : "Life"}</span>
              <ChevronRight />
              <b>{crumb}</b>
              {nav}
              <button
                type="button"
                className="cw-icon"
                aria-label="Close cyberware"
                onClick={close}
              >
                <X />
              </button>
            </header>
            {children}
          </main>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
