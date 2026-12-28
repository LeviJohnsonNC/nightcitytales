import { WANTS } from "@/engine";
import { useChargenStore } from "@/features/chargen/store";
import { wanting, wantNow } from "./past";
import { Pic } from "./Pic";
import { wantPicture } from "./pictures";

/** Scene 8. One thing they want, and the three steps to having it. */
export function Want() {
  const state = useChargenStore();
  const picked = wantNow(state);
  return (
    <div
      className="want"
      role="group"
      aria-label="What you want"
      data-picked={!!picked || undefined}
      data-missing={!picked || undefined}
    >
      {WANTS.map((want) => {
        const on = picked === want;
        return (
          <button
            key={want.id}
            type="button"
            className="card"
            aria-pressed={on}
            onClick={() => state.patch(wanting(state, want.id))}
          >
            <Pic of={wantPicture(want)} sizes="(min-width: 1000px) 40vw, 100vw" />
            <span className="card-words">
              <b>{want.name}</b>
              {on && (
                <>
                  <span>{want.line}</span>
                  <Rungs of={want.rungs} />
                </>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Three steps up, the last of them the brightest. */
export const Rungs = ({ of }: { of: readonly string[] }) => (
  <span className="rungs">
    {of.map((rung, i) => (
      <span key={rung} data-rung={i + 1}>
        {rung}
      </span>
    ))}
  </span>
);
