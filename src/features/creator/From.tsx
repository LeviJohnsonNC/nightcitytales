import { getDistrict, getSkill, ORIGINS, STREET_LEVELS } from "@/engine";
import { useChargenStore } from "@/features/chargen/store";
import { bornIn, originNow } from "./past";
import { Deal } from "./Deal";
import { Pic } from "./Pic";
import { originPicture } from "./pictures";

/** Scene 6. Eight places to have grown up. The one that is picked opens; the rest stay in reach. */
export function From() {
  const state = useChargenStore();
  const picked = originNow(state);
  return (
    <div
      className="from"
      role="group"
      aria-label="Where you're from"
      data-picked={!!picked || undefined}
      data-missing={!picked || undefined}
    >
      {ORIGINS.map((origin) => {
        const on = picked === origin;
        return (
          <button
            key={origin.id}
            type="button"
            className="card"
            aria-pressed={on}
            onClick={() => state.patch(bornIn(state, origin.id))}
          >
            <Pic
              of={originPicture(origin)}
              sizes={on ? "(min-width: 1000px) 50vw, 100vw" : "(min-width: 1000px) 20vw, 50vw"}
            />
            <span className="card-words">
              <b>{origin.name}</b>
              {(on || !picked) && <span>{origin.line}</span>}
              {on && (
                <Deal
                  gains={[
                    `+${STREET_LEVELS} ${getSkill(origin.skill).name}, and you know ${getDistrict(origin.district)!.name}`,
                  ]}
                  prices={[origin.price]}
                />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
