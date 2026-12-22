import { listed } from "@/engine";
import type { PendingFight } from "./gm/gmFightOps";

/** The scene stopped on the first blow. This is the way into it. */
export function FightStart({
  fight: { fight },
  beside,
  busy,
  onStart,
}: {
  fight: Extract<PendingFight, { stage: "start" }>;
  /** Whoever is about to step in on their side. */
  beside: string | undefined;
  busy: boolean;
  onStart: () => void;
}) {
  return (
    <section className="life-check" aria-labelledby="life-fight">
      <div className="life-check-heading">
        <h2 id="life-fight">You against {listed(fight.against.map((f) => f.name))}</h2>
        <p>
          {beside ? `${beside} is with you. ` : ""}
          {fight.wants === "kill"
            ? "They mean to kill you. "
            : "If you go down, they will leave it there. "}
          Reach a way out and you can leave.
        </p>
      </div>
      <div className="life-check-controls">
        <span />
        <button type="button" className="life-check-button" disabled={busy} onClick={onStart}>
          Fight
        </button>
      </div>
    </section>
  );
}
