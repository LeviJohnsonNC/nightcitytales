import { WANTS, wantSteps } from "@/engine";
import { useChargenStore } from "@/features/chargen/store";
import { wanting, wantNow } from "./past";
import { Pic } from "./Pic";
import { wantPicture } from "./pictures";

/** Scene 8. One thing they want, what that means in the game, and the three steps to having it. */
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
              {(on || !picked) && <span className="want-plain">{want.plain}</span>}
              {on && (
                <>
                  <span className="want-line">{want.line}</span>
                  <Rungs of={wantSteps(want)} />
                  <span className="want-end">Get all three and the city hears about it.</span>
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
export const Rungs = ({ of }: { of: readonly { name: string; how?: string }[] }) => (
  <span className="rungs">
    {of.map(({ name, how }, i) => (
      <span key={name} data-rung={i + 1}>
        <i>{i + 1}</i>
        <span>
          {name}
          {how && <small>{how}</small>}
        </span>
      </span>
    ))}
  </span>
);
