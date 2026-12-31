import { useState, useMemo } from "react";
import { Check, Dices, Undo2 } from "lucide-react";
import { HOME_OUTFIT, WARDROBE, type Wardrobe as Outfit } from "@/engine/homeRoom/wardrobe";
import type { HomeStage } from "../home/stage/stage";
import { HABITS } from "../skirmish/figures/bearing";
import { FINISHES, SIGNATURE, inMirror } from "./style";
import { PRINTS } from "./prints";
import type { Resident } from "./MirrorButton";
import Turntable from "./Turntable";
import type { HeldKind } from "../play/people/figureParts";
import type { Light, Pose } from "./preview";
import "./wardrobe.css";

const mode = { equipped: "Gear", street: "Street", home: "Home" };
const cut = {
  own: "My clothes",
  racer: "Racer jacket",
  duster: "Long coat",
  tailored: "Tailored",
  vest: "Sleeveless",
};
const light = { day: "Studio", neon: "Neon", amber: "Amber", frost: "Frost" } as const;
const movement = { idle: "Idle", walk: "Walk", ready: "Combat" } as const;
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
export default function Wardrobe({
  stage,
  name,
  resident,
  busy,
  setBusy,
  close,
}: {
  stage: HomeStage;
  name: string;
  resident: Resident;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  close: () => void;
}) {
  const [saved] = useState(stage.home.wardrobe ?? HOME_OUTFIT);
  const [choice, setChoice] = useState(saved);
  const [pose, setPose] = useState<Exclude<Pose, "still">>("idle");
  const [lighting, setLight] = useState<Light>("neon");
  const [error, setError] = useState("");
  const { look, street, casual } = resident;
  const role = look.style!.role;
  const habit = HABITS[role];
  // The held weapon is a preview, never a new loadout choice.
  const [weapon, setWeapon] = useState<HeldKind | null | undefined>(undefined);
  const weapons =
    look.kit?.weapons.filter((w, i, list) => list.findIndex((v) => v.kind === w.kind) === i) ?? [];
  const preview = useMemo(
    () =>
      inMirror(
        { look, street, casual },
        pose === "ready" ? { ...choice, wear: "equipped" } : choice,
      ),
    [look, street, casual, choice, pose],
  );
  function patch(by: Partial<Outfit>) {
    setChoice((c) => ({ ...c, ...by }));
    if (by.wear || by.cut) setPose("idle");
    setError("");
  }
  const save = async () => {
    setBusy(true);
    try {
      if (await stage.wear(choice)) close();
      else setError("Finish the current action and try again.");
    } catch {
      setError("The outfit couldn’t load. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const selected = choice.print === "signature" ? SIGNATURE[role] : choice.print;
  const hint =
    choice.wear === "home"
      ? "Off duty. Bare arms and no outer gear."
      : choice.wear === "street"
        ? "Your street clothes, with armor and weapons put away."
        : "Your equipped armor, weapons and gear.";
  return (
    <div className="wm-layout">
      <div className="wm-glass">
        <Turntable
          look={preview}
          pose={pose}
          weapon={weapon}
          lighting={lighting}
          injury={resident.injury}
          hurt={resident.hurt}
        />
        <div className="wm-frame" aria-hidden>
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="wm-subject">
          <span>
            {role} <i />{" "}
            {pose === "ready" ? "In combat" : pose === "walk" ? "In motion" : habit.gesture}
          </span>
          <strong>{name}</strong>
        </div>
        <div className="wm-motion" role="group" aria-label="Preview motion">
          {(Object.keys(movement) as (keyof typeof movement)[]).map((id) => (
            <button type="button" key={id} aria-pressed={pose === id} onClick={() => setPose(id)}>
              {movement[id]}
            </button>
          ))}
        </div>
      </div>
      <section className="wm-panel" aria-label="Personal style">
        <div className="wm-heading">
          <h3>Wardrobe</h3>
          <button
            type="button"
            disabled={busy}
            title="Try a random street look"
            onClick={() =>
              patch({
                wear: "street",
                cut: pick(WARDROBE.cut.slice(1)),
                color: pick(WARDROBE.color.slice(1)),
                print: pick(WARDROBE.print.slice(1, -1)),
              })
            }
          >
            <Dices aria-hidden /> Shuffle
          </button>
        </div>
        <fieldset className="wm-options" disabled={busy}>
          <div>
            <div className="wm-label">At the apartment</div>
            <div className="wm-group" role="group" aria-label="At the apartment">
              {WARDROBE.wear.map((wear) => (
                <button
                  key={wear}
                  type="button"
                  aria-pressed={choice.wear === wear}
                  onClick={() => patch({ wear })}
                >
                  {mode[wear]}
                </button>
              ))}
            </div>
            <p>
              {pose === "ready"
                ? "Previewing combat gear. Your apartment choice stays selected."
                : hint}
            </p>
          </div>
          <div className="wm-lines">
            {pose === "ready" && weapons.length ? (
              <label>
                <span className="wm-label">Preview weapon</span>
                <select
                  value={weapon === undefined ? weapons[0]!.kind : (weapon ?? "")}
                  onChange={(e) =>
                    setWeapon(weapons.find((w) => w.kind === e.target.value)?.kind ?? null)
                  }
                >
                  {weapons.map((w) => (
                    <option key={w.kind} value={w.kind}>
                      {w.name}
                    </option>
                  ))}
                  <option value="">Free hands</option>
                </select>
              </label>
            ) : (
              <label>
                <span className="wm-label">Street cut</span>
                <select
                  value={choice.cut}
                  onChange={(e) => patch({ wear: "street", cut: e.target.value as Outfit["cut"] })}
                >
                  {WARDROBE.cut.map((id) => (
                    <option key={id} value={id}>
                      {cut[id]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              <span className="wm-label">Attitude</span>
              <select
                value={choice.attitude}
                onChange={(e) => patch({ attitude: e.target.value as Outfit["attitude"] })}
              >
                {WARDROBE.attitude.map((id) => (
                  <option key={id} value={id}>
                    {id === "role" ? capital(role) : capital(id)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div>
            <div className="wm-label">
              Colors <span>{FINISHES[choice.color][0]}</span>
            </div>
            <div className="wm-swatches" role="group" aria-label="Colors">
              {WARDROBE.color.map((id) => {
                const [label, cloth, base, glow] = FINISHES[id];
                return (
                  <button
                    type="button"
                    aria-pressed={choice.color === id}
                    aria-label={label}
                    title={label}
                    key={id}
                    onClick={() => patch({ color: id })}
                  >
                    {id === "original" ? (
                      <Undo2 />
                    ) : (
                      <i
                        style={{
                          background: `linear-gradient(135deg, ${cloth} 45%,${glow} 46% 55%, ${base} 56%)`,
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <div className="wm-label">
              Print{" "}
              <span>
                {choice.print === "signature" ? capital(role) + " · " : ""}
                {capital(selected)}
              </span>
            </div>
            <div className="wm-group wm-prints" role="group" aria-label="Print">
              {WARDROBE.print.map((id) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={choice.print === id}
                  aria-label={id === "signature" ? "Role print" : capital(id)}
                  title={id === "signature" ? "Role print" : capital(id)}
                  onClick={() => patch({ print: id })}
                >
                  {id === "signature" ? (
                    "Role"
                  ) : id === "none" ? (
                    "None"
                  ) : (
                    <svg viewBox="0 0 100 100" aria-hidden fill="currentColor" fillRule="evenodd">
                      <path d={PRINTS[id][0]} />
                      <path
                        d={PRINTS[id][1]}
                        fill={choice.print === id ? FINISHES[choice.color][3] : "currentColor"}
                      />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="wm-label">Mirror lighting</div>
            <div className="wm-group" role="group" aria-label="Mirror lighting">
              {(Object.keys(light) as Light[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={lighting === id}
                  onClick={() => setLight(id)}
                >
                  {light[id]}
                </button>
              ))}
            </div>
          </div>
        </fieldset>
        <div className="wm-actions">
          {error ? (
            <p role="alert">{error}</p>
          ) : (
            <p>Style only. Fights always use your equipped gear.</p>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setChoice(saved);
              setWeapon(undefined);
              setPose("idle");
              setError("");
            }}
          >
            Reset
          </button>
          <button type="button" disabled={busy} onClick={() => void save()}>
            <Check /> {busy ? "Changing…" : "Wear this"}
          </button>
        </div>
      </section>
    </div>
  );
}
