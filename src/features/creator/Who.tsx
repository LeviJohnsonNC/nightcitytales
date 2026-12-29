import { useState } from "react";
import { Dices } from "lucide-react";
import { AGE_MAX, AGE_MIN, HANDLES, SEXES, sexLabel } from "@/engine";
import { HANDLE_LONGEST } from "@/features/chargen/handleSuggestions";
import { useChargenStore } from "@/features/chargen/store";
import { ageNow, faceNow, outfitNow, walkIn } from "./answers";
import { outfitStill } from "./pictures";
import { ageSays } from "./readback";

/** Scene 2. What they call you, and who a stranger sees. */
export function Who() {
  const state = useChargenStore();
  const [real, setReal] = useState(!!state.name);
  const idea = () => {
    const at = HANDLES.indexOf(state.handle.trim());
    const next = at < 0 ? Math.floor(Math.random() * HANDLES.length) : at + 1;
    state.patch({ handle: HANDLES[next % HANDLES.length]! });
  };
  const handle = state.handle.trim();
  return (
    <div className="who">
      <img
        className="who-shape"
        src={outfitStill(outfitNow(state), faceNow(state).frame)}
        data-known={!!state.sex}
        alt=""
      />
      <div className="who-form">
        <div className="who-name">
          <label htmlFor="handle">What they call you</label>
          <div className="who-field">
            <input
              id="handle"
              value={state.handle}
              maxLength={HANDLE_LONGEST}
              autoComplete="off"
              autoCapitalize="words"
              spellCheck={false}
              enterKeyHint="done"
              placeholder="Your handle"
              data-missing={!handle || undefined}
              onChange={(e) => state.patch({ handle: e.target.value })}
            />
            <button type="button" className="quiet" onClick={idea}>
              <Dices aria-hidden /> Idea
            </button>
          </div>
        </div>

        <div
          className="who-gender"
          role="group"
          aria-label="Gender"
          data-missing={!state.sex || undefined}
        >
          {SEXES.map((sex) => (
            <button
              key={sex}
              type="button"
              className="card person"
              aria-pressed={state.sex === sex}
              onClick={() => state.patch(walkIn(state, { sex }))}
            >
              <img src={`/images/creator/sex-${sex}.webp`} alt="" />
              <span className="card-words">
                <b>{sexLabel(sex)}</b>
              </span>
            </button>
          ))}
        </div>

        <div className="who-age">
          <label htmlFor="age">
            <b>{ageNow(state)}</b> <span>{ageSays(ageNow(state))}</span>
          </label>
          <input
            id="age"
            type="range"
            min={AGE_MIN}
            max={AGE_MAX}
            value={ageNow(state)}
            aria-label="Age"
            onChange={(e) => state.patch(walkIn(state, { age: Number(e.target.value) }))}
          />
        </div>

        {real ? (
          <div className="who-real">
            <label htmlFor="real">The name you were born with</label>
            <input
              id="real"
              value={state.name}
              maxLength={40}
              autoComplete="off"
              enterKeyHint="done"
              onChange={(e) => state.patch({ name: e.target.value })}
            />
          </div>
        ) : (
          <button type="button" className="quiet who-more" onClick={() => setReal(true)}>
            Add your real name
          </button>
        )}
      </div>
    </div>
  );
}
