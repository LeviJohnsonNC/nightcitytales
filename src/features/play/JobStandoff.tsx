import { StandoffCard } from "@/features/life/StandoffCard";
import "@/features/life/life.css";
import type { usePlay } from "./usePlay";

/** The card Life has for the moment before a fight, on a job. */
export function JobStandoff({ play }: { play: ReturnType<typeof usePlay> }) {
  const { standoff, bundle } = play;
  if (!bundle || !standoff.pending) return null;
  const { facing } = standoff;
  if (!facing)
    return play.busy ? null : (
      <button type="button" className="life-check-button" onClick={standoff.settle}>
        See what comes of it
      </button>
    );
  return (
    <StandoffCard
      key={facing.id}
      facing={facing}
      beside={standoff.beside}
      own={standoff.own}
      cash={bundle.vitals.eurobucks}
      busy={play.busy}
      luckRemaining={play.luck.remaining}
      check={standoff.check}
      odds={play.checkOdds}
      roll={play.rollCheck}
      onRolled={standoff.roll}
      unsaved={standoff.unsaved}
      onRetry={standoff.again}
      onEnd={standoff.end}
      onIdea={standoff.idea}
      onFight={standoff.fight}
    />
  );
}
