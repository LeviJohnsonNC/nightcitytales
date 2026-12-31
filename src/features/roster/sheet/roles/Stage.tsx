import { useId, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowUpRight, Scan, X } from "lucide-react";
import { liveRoleAbility } from "@/features/play/roleAbilityModel";
import type { SheetFile } from "../living";

export type Props = { file: SheetFile };
export const artwork = (name: string) => "/images/sheet/roles/" + name + ".webp";
export const handle = (file: SheetFile) =>
  file.build.handle?.trim() || file.build.name || file.role;
export const rankOf = (file: SheetFile) => liveRoleAbility(file.data)?.rank ?? 0;

/** Art stays in the stage. Names, counts and receipts belong to the character. */
export function Stage({
  title,
  status,
  children,
  back,
  label,
}: {
  title: string;
  status?: ReactNode;
  children: ReactNode;
  back?: () => void;
  label?: string;
}) {
  return (
    <section className="rs">
      <div className="rs-head">
        {back ? (
          <button type="button" className="rs-back" onClick={back}>
            <ArrowLeft aria-hidden />
            {label ?? "Back"}
          </button>
        ) : (
          <h2>{title}</h2>
        )}
        <span>{back ? title : status}</span>
      </div>
      {children}
    </section>
  );
}

export function Readout({
  title,
  tag,
  children,
  action,
  onClick,
}: {
  title: ReactNode;
  tag?: ReactNode;
  children?: ReactNode;
  action?: string;
  onClick?: () => void;
}) {
  return (
    <div className="rs-readout">
      <div aria-live="polite">
        <h3>
          {title}
          {tag && <small>{tag}</small>}
        </h3>
        {children}
      </div>
      {action && onClick && (
        <button type="button" className="rs-go" onClick={onClick}>
          {action}
          <ArrowUpRight aria-hidden />
        </button>
      )}
    </div>
  );
}

export function Picks({
  label,
  items,
  selected,
  change,
}: {
  label: string;
  items: readonly string[];
  selected: number;
  change: (index: number) => void;
}) {
  return (
    <div className="rs-picks" role="group" aria-label={label}>
      {items.map((name, i) => (
        <button key={i} type="button" aria-pressed={selected === i} onClick={() => change(i)}>
          {name}
        </button>
      ))}
    </div>
  );
}

/** A physical detail can be examined without leaving the tab. A native dialog
 * returns focus to the exact control that opened it, including inside Life. */
export function Inspect({
  title,
  trigger,
  children,
  className,
  point,
}: {
  title: string;
  trigger?: ReactNode;
  children: ReactNode;
  className?: string;
  point?: [number, number];
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className={className ?? (point ? "rs-pin" : "rs-zoom")}
        style={point ? { left: point[0] + "%", top: point[1] + "%" } : undefined}
        aria-label={title}
        title={title}
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
      >
        {trigger ?? (point ? <span /> : <Scan aria-hidden />)}
        {className === "rs-go" && <ArrowUpRight aria-hidden />}
      </button>
      <dialog
        onClose={() => setOpen(false)}
        ref={ref}
        className="rs-modal"
        aria-labelledby={id}
        onClick={(e) => {
          if (e.target === e.currentTarget) ref.current?.close();
        }}
      >
        <div>
          <header>
            <h3 id={id}>{title}</h3>
            <button type="button" aria-label="Close detail" onClick={() => ref.current?.close()}>
              <X aria-hidden />
            </button>
          </header>
          {open && children}
        </div>
      </dialog>
    </>
  );
}
export function Keepsake({
  src,
  title,
  point,
  children,
  scale = 2.8,
}: {
  src: string;
  title: string;
  point: [number, number];
  children: ReactNode;
  scale?: number;
}) {
  const [x, y] = point;
  // Clamp the crop so inspecting a corner never reveals the edge of the plate.
  const offset = (n: number) => Math.min(0, Math.max(100 - scale * 100, 50 - n * scale)) + "%";
  return (
    <Inspect point={point} title={title}>
      <div className="rs-closeup">
        <img
          src={src}
          alt=""
          style={{ width: scale * 100 + "%", left: offset(x), top: offset(y) }}
        />
      </div>
      <p>{children}</p>
    </Inspect>
  );
}
