import { fixerCandidates } from "@/engine";
import { fixerShortName, fixerVoice } from "@/features/chargen/interview";
import { useChargenStore } from "@/features/chargen/store";
import { sitWith } from "./answers";
import { Loop } from "./Loop";
import { fixerPictures } from "./pictures";

/** Scene 1. Three fixers will see you. */
export function Meet() {
  const state = useChargenStore();
  const plan = state.castPlan;
  if (!plan) return null;
  const chosen = plan.picks.fixer;
  return (
    <div className="meet" role="group" aria-label="Fixers" data-missing={!chosen || undefined}>
      {fixerCandidates(plan.seed).map((name) => {
        const { sitting, take } = fixerPictures(name);
        const picked = chosen === name;
        return (
          <button
            key={name}
            type="button"
            className="card"
            aria-pressed={picked}
            onClick={() => state.patch(sitWith(state, name))}
          >
            {sitting && <img src={sitting} alt="" />}
            {picked && take && <Loop src={take} rest={1800} />}
            <span className="card-words">
              <b>{fixerShortName(name)}</b>
              <span>{fixerVoice(name)?.sitdown.hook}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
