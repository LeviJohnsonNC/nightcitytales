import { clampLuckSpend } from "@/engine/luck";

/** Luck can only be dedicated before the throw. The check owns the live pool. */
export function LuckStepper({
  value,
  remaining,
  onChange,
  disabled,
}: {
  value: number;
  remaining: number;
  onChange: (next: number) => void;
  disabled: boolean;
}) {
  return (
    <div className="gc-luck">
      <div className="gc-luck-title">
        <b>Luck</b>
        <span>{remaining - value} left</span>
      </div>
      <div className="gc-stepper" role="group" aria-label="Luck to spend">
        <button
          type="button"
          disabled={disabled || value <= 0}
          aria-label="Dedicate one less Luck Point"
          onClick={() => onChange(clampLuckSpend(value - 1, remaining))}
        >
          −
        </button>
        <output aria-label="Luck selected" className={value ? "gc-active" : undefined}>
          {value}
        </output>
        <button
          type="button"
          disabled={disabled || value >= remaining}
          aria-label="Dedicate one more Luck Point"
          onClick={() => onChange(clampLuckSpend(value + 1, remaining))}
        >
          +
        </button>
      </div>
    </div>
  );
}
