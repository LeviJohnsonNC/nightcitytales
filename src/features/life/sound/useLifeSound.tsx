import { useEffect, useRef, useState } from "react";
import { DEFAULT_START, placeKeyOf } from "@/engine";
import type { useLife } from "../useLife";
import { lifeCues, lifeSpace } from "./lifeSound";
import { LifeMixer, quietMix, savedMix, saveMix, type LifeMix } from "./lifeMixer";

/** The audio context belongs to this Life visit, even when the radio is collapsed. `away` is
 * while something else has the screen, and makes its own noise. */
export function useLifeSound(life: ReturnType<typeof useLife>, away = false) {
  const [preferences, setPreferences] = useState(quietMix);
  const [visible, setVisible] = useState(true);
  const [cues] = useState(() => lifeCues());
  const mixer = useRef<LifeMixer | null>(null);
  const { bundle, fight, pendingCheck, checkBusy, agentCall, awaitingReply } = life;

  useEffect(() => {
    const owner = new LifeMixer();
    mixer.current = owner;
    setPreferences(savedMix());
    const visibility = () => setVisible(!document.hidden);
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      mixer.current = null;
      owner.close();
    };
  }, []);

  const active =
    !!bundle &&
    preferences.enabled &&
    visible &&
    !away &&
    !fight &&
    (life.phase === "life" ||
      life.phase === "hook" ||
      (life.phase === "job" && !!(bundle.story || bundle.job)));
  useEffect(() => {
    const player = mixer.current!;
    if (!active) {
      player.update(undefined, preferences);
      cues(null, performance.now());
      return;
    }
    const location = bundle.campaign.location_key ?? DEFAULT_START;
    const home = bundle.campaign.home_place_key ?? bundle.character.finance?.home_place_key;
    const space = lifeSpace(
      bundle.events,
      location,
      !!home && placeKeyOf(location) === home,
      bundle.clock.minute,
    );
    player.update(space, preferences);
    const cue = cues(
      {
        events: bundle.events,
        call: agentCall,
        location,
        cash: bundle.vitals.eurobucks,
        held: !!pendingCheck || checkBusy,
        waiting: awaitingReply,
      },
      performance.now(),
    );
    if (pendingCheck || checkBusy) player.stopCue();
    else if (cue && (cue !== "reply" || preferences.reply)) void player.cue(cue);
  }, [active, preferences, bundle, agentCall, pendingCheck, checkBusy, awaitingReply, cues]);

  useEffect(() => {
    if (!active) return;
    const player = mixer.current!;
    player.unlock();
    window.addEventListener("pointerdown", player.unlock);
    window.addEventListener("keydown", player.unlock);
    return () => {
      window.removeEventListener("pointerdown", player.unlock);
      window.removeEventListener("keydown", player.unlock);
    };
  }, [active]);

  function change(patch: Partial<LifeMix>) {
    const next = { ...preferences, ...patch };
    saveMix(next);
    setPreferences(next);
  }

  return (
    <div className="ncamp-window ncamp-life" role="group" aria-label="Life sound">
      <button
        type="button"
        role="switch"
        aria-label="Life sound"
        aria-checked={preferences.enabled}
        onClick={() => change({ enabled: !preferences.enabled })}
      >
        Life sound <span>{preferences.enabled ? "On" : "Off"}</span>
      </button>
      {preferences.enabled && (
        <>
          {(["ambience", "effects"] as const).map((id) => (
            <label key={id}>
              {id === "ambience" ? "Ambience" : "Effects"}
              <input
                type="range"
                min="0"
                max="100"
                value={preferences[id]}
                aria-valuetext={preferences[id] + "%"}
                onChange={(event) => change({ [id]: event.target.valueAsNumber })}
              />
              <span>{preferences[id]}%</span>
            </label>
          ))}
          <button
            type="button"
            role="switch"
            aria-label="Reply cue after 4 seconds"
            aria-checked={preferences.reply}
            onClick={() => change({ reply: !preferences.reply })}
          >
            Reply cue after 4s <span>{preferences.reply ? "On" : "Off"}</span>
          </button>
        </>
      )}
    </div>
  );
}
