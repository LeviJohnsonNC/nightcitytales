import type { lifeExit } from "../lifeExitCombat";

/** Leaving is always on the table in a fight the player walked into from Life. */
export function LifeExitControls({
  exit,
  onLeave,
  error,
  onDismiss,
}: {
  exit: NonNullable<ReturnType<typeof lifeExit>>;
  onLeave?: (() => void) | undefined;
  error?: string | undefined;
  onDismiss?: (() => void) | undefined;
}) {
  return (
    <section className="combat-manifest" aria-label="Way out">
      <div className="combat-manifest-status" aria-live="polite">
        <strong>{exit.label}</strong>
        <span>
          {exit.reached
            ? (exit.refusal ?? "You can leave now.")
            : `${exit.metres} m away. Reach it to leave the fight.`}
        </span>
      </div>
      {onLeave && !exit.refusal && (
        <button type="button" onClick={onLeave}>
          Leave the fight
        </button>
      )}
      {error && (
        <div className="combat-manifest-message" role="alert">
          {error}{" "}
          <button type="button" onClick={onDismiss}>
            Dismiss
          </button>
        </div>
      )}
    </section>
  );
}
