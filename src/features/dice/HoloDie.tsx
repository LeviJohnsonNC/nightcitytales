/** Interactive wrapper used by the creator, character rolls, deals and NET. */
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { skipAll } from "./cascade";
import { GlassDie } from "./GlassDie";
import { playRattle, unlockDiceSound } from "./fx";
import { reduceDiceMotion } from "./glass";

export type DieTone = "crit" | "fumble" | "win" | "lose" | "top" | "mid" | null;
export type DiceRollOutcome = {
  face: number;
  commit: () => void;
  tone?: DieTone;
  extra?: number | null | undefined;
};

type Props = {
  silent?: boolean;
  sides: number;
  value: number | null;
  extra?: number | null | undefined;
  subtract?: boolean;
  roll?: () => DiceRollOutcome;
  size?: number;
  disabled?: boolean;
  label?: string;
  /** Animate on appearance, or only when a new face arrives after mount. */
  autoRoll?: "mount" | "change";
  delay?: number;
  tone?: DieTone;
  flashOnMount?: boolean;
  onSettled?: () => void;
  buttonProps?: React.ButtonHTMLAttributes<HTMLButtonElement> & Record<`data-${string}`, string>;
};

export function HoloDie({
  sides,
  value,
  extra,
  subtract,
  roll,
  size = 44,
  silent = false,
  disabled,
  label,
  autoRoll,
  delay = 0,
  tone = null,
  flashOnMount = false,
  onSettled,
  buttonProps,
}: Props) {
  const [outcome, setOutcome] = useState<(DiceRollOutcome & { energy: number }) | null>(null);
  const [shown, setShown] = useState(autoRoll === "mount" ? null : value);
  const [announce, setAnnounce] = useState("");
  const charge = useRef<{ at: number; timer: number } | null>(null);
  const locked = useRef(false);
  const automatic = !!autoRoll && value !== null && shown !== value;
  const rolling = automatic || !!outcome;
  const interactive = !!roll && !disabled;
  const face = outcome?.face ?? value;
  const second = outcome ? outcome.extra : extra;
  const aria =
    label ??
    (interactive
      ? `${value === null ? "Roll" : "Reroll"} d${sides}`
      : `d${sides}${face === null ? "" : ", " + face}`);

  useEffect(() => {
    if (value === null) setShown(null);
  }, [value]);
  useEffect(
    () => () => {
      window.clearTimeout(charge.current?.timer);
    },
    [],
  );

  function throwIt(energy: number) {
    if (!roll || disabled || rolling || locked.current) return;
    if (!silent) unlockDiceSound();
    const result = roll();
    locked.current = true;
    setOutcome({ ...result, energy });
  }

  function settle() {
    locked.current = false;
    setShown(face);
    setAnnounce(`Rolled ${face}${second ? " and " + second : ""}`);
    setOutcome(null);
    outcome?.commit();
    onSettled?.();
  }

  function endCharge() {
    const current = charge.current;
    if (!current) return 0;
    window.clearTimeout(current.timer);
    charge.current = null;
    return performance.now() - current.at;
  }

  return (
    <button
      {...buttonProps}
      type="button"
      aria-label={rolling ? "Skip the roll" : aria}
      title={rolling ? "Click to skip" : aria}
      aria-disabled={!interactive && !rolling}
      disabled={!interactive && !rolling}
      style={{ width: size, height: size }}
      className={cn(
        "holo-die relative shrink-0 select-none outline-none touch-none focus-visible:ring-2 focus-visible:ring-cool/70",
        interactive || rolling ? "cursor-pointer" : "cursor-default",
        rolling && "is-rolling",
        !rolling && tone && `tone-${tone}`,
        flashOnMount && "is-landed",
      )}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        if (rolling) {
          skipAll();
          return;
        }
        if (!interactive) return;
        if (!silent) unlockDiceSound();
        e.currentTarget.setPointerCapture(e.pointerId);
        const rattle = () => {
          if (!charge.current) return;
          const held = Math.min(1, (performance.now() - charge.current.at) / 760);
          if (!silent) playRattle(held);
          charge.current.timer = window.setTimeout(rattle, 175 - 95 * held);
        };
        charge.current = {
          at: performance.now(),
          timer: reduceDiceMotion() ? 0 : window.setTimeout(rattle, 175),
        };
      }}
      onPointerUp={(e) => {
        if (!e.isPrimary || !charge.current) return;
        const held = endCharge();
        throwIt(held < 140 ? 1 : 1 + Math.min(1, held / 700));
      }}
      onLostPointerCapture={endCharge}
      onPointerCancel={endCharge}
      onClick={(e) => {
        if (e.detail !== 0) return;
        if (rolling) skipAll();
        else throwIt(1);
      }}
    >
      <GlassDie
        sides={sides}
        value={face}
        extra={second}
        subtract={outcome ? outcome.tone === "fumble" : (subtract ?? tone === "fumble")}
        animate={rolling}
        warm={interactive && !rolling}
        small={size <= 52}
        silent={silent}
        cascade={automatic}
        delay={delay}
        energy={outcome?.energy ?? 1}
        onSettled={settle}
      />
      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </button>
  );
}

export const DiceRoll = HoloDie;
