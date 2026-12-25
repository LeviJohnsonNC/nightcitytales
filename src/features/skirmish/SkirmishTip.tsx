/** What a button does, said beside it in the game's own look. Works on a button that is
 * switched off too, which is when anybody wants to know why. */
import { cloneElement, useId, type ReactElement } from "react";

export function Tip({
  title,
  hotkey,
  text,
  cost,
  why,
  next,
  side,
  children,
}: {
  title: string;
  hotkey?: string | undefined;
  text: string;
  /** What it takes: an action, the turn, nothing. */
  cost?: string | undefined;
  /** Why it cannot be done now. */
  why?: string | null | undefined;
  /** What would make it better. */
  next?: string | null | undefined;
  /** Which edge it lines up with, near the side of the screen. */
  side?: "left" | "right" | undefined;
  children: ReactElement<{ "aria-describedby"?: string }>;
}) {
  const id = useId();
  return (
    <div className="sk-tipped">
      {cloneElement(children, { "aria-describedby": id })}
      <div role="tooltip" id={id} className="sk-tip" data-side={side}>
        <p>
          <strong>{title}</strong>
          {cost && <span>{cost}</span>}
          {hotkey && <kbd>{hotkey}</kbd>}
        </p>
        <p>{text}</p>
        {next && <p className="sk-tip-next">{next}</p>}
        {why && <p className="sk-tip-why">{why}</p>}
      </div>
    </div>
  );
}
