import { presetsFor } from "@/engine";
import { useChargenStore } from "@/features/chargen/store";
import { readYou, workAs } from "./answers";
import { wayPicture } from "./pictures";
import { WAYS } from "./ways";

/** Scene 4. Three ways to be the Role they just said they were. */
export function Way() {
  const state = useChargenStore();
  const { way } = readYou(state.lifepath.general);
  const role = state.roleId;
  if (!role) return null;
  return (
    <div className="way" role="group" aria-label="Ways to work" data-missing={!way || undefined}>
      {presetsFor(role).map((preset) => {
        const { src, small } = wayPicture(role, preset.id);
        return (
          <button
            key={preset.id}
            type="button"
            className="card"
            aria-pressed={way === preset.id}
            onClick={() => state.patch(workAs(state, preset.id))}
          >
            <img
              src={src}
              srcSet={small ? `${small} 640w, ${src} 1448w` : undefined}
              sizes="(min-width: 1000px) 40vw, 100vw"
              alt=""
            />
            <span className="card-words">
              <b>{preset.name}</b>
              <span>{WAYS[role]?.[preset.id]?.line ?? preset.pitch}</span>
              <span className="way-skills">Best at {preset.focus.slice(0, 3).join(", ")}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
