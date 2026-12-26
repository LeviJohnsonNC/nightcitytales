import { useMemo, useState } from "react";
import { Check, ScanFace } from "lucide-react";
import { Button } from "@/components/ui/button";
import { equippedLook } from "./equipment";
import { withChrome, FIRST } from "./chrome";
import { SITES, TRAITS, MIN_HEIGHT, MAX_HEIGHT, type Likeness } from "@/engine/likeness";
import Turntable from "./Turntable";
import { playerAppearance } from "../play/people/appearance";
import { SKIN, SWATCHES, described } from "./describe";
import type { Model, Profile } from "./AppearanceButton";

type Field = keyof typeof TRAITS;
const labels: Record<Field, string> = {
  build: "Build",
  frame: "Frame",
  face: "Face shape",
  nose: "Nose",
  brow: "Eyebrows",
  eyes: "Eye shape",
  hair: "Cut",
  length: "Length",
  beard: "Facial hair",
  ink: "Tattoo",
  scar: "Scar",
  metal: "Piercing",
  makeup: "Makeup",
  optics: "Optics",
  age: "Skin texture",
};
const paint = { skin: "Skin tone", color: "Hair color", accent: "Highlights", iris: "Eye color" };
const sections = ["Look", "Face", "Hair", "Details"] as const;
export default function Editor({
  model,
  save,
  cancel,
  error,
  busy,
  action,
}: {
  model: Model;
  save: (p: Profile) => void;
  cancel: () => void;
  error: string;
  busy: boolean;
  action: string;
}) {
  const [traits, setTraits] = useState(model.traits);
  const look = useMemo(() => {
    const person = playerAppearance(model.name, { ...model.look, likeness: traits });
    return model.implants?.length ? withChrome(equippedLook(person, []), model.implants) : person;
  }, [model.name, model.look, traits, model.implants]);
  const [description, setText] = useState(model.description);
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState<(typeof sections)[number]>("Look");
  const patch = (p: Partial<Likeness>) => setTraits((prev) => ({ ...prev, ...p }));
  const fields = (...keys: Field[]) => (
    <div className="pc-fields">
      {keys.map((key) => (
        <label key={key}>
          {labels[key]}
          <select value={traits[key]} onChange={(e) => patch({ [key]: e.currentTarget.value })}>
            {TRAITS[key].map((opt) => (
              <option key={opt} value={opt}>
                {opt[0]!.toUpperCase() + opt.slice(1)}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
  const colors = (key: keyof typeof paint, palette: string[]) => (
    <fieldset className="pc-colors">
      <legend>{paint[key]}</legend>
      <div>
        {key === "accent" && (
          <button
            type="button"
            aria-pressed={!traits.accent}
            onClick={() => patch({ accent: null })}
          >
            Off
          </button>
        )}
        {palette.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={traits[key] === c}
            style={{ backgroundColor: c }}
            aria-label={
              paint[key] + " " + (Object.entries(SWATCHES).find(([, v]) => v === c)?.[0] ?? c)
            }
            onClick={() => patch({ [key]: c })}
          >
            {traits[key] === c && <Check />}
          </button>
        ))}
        <label title="Custom color">
          <input
            type="color"
            aria-label={"Custom " + paint[key].toLowerCase()}
            value={traits[key] ?? "#64d9ee"}
            onChange={(e) => patch({ [key]: e.target.value })}
          />
        </label>
      </div>
    </fieldset>
  );
  return (
    <>
      <div className="pc-work">
        <Turntable model={model} look={look} />
        <div className="pc-sidebar">
          <div className="pc-tabs">
            {sections.map((name) => (
              <button
                type="button"
                key={name}
                aria-pressed={tab === name}
                onClick={() => setTab(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <fieldset disabled={busy} className="pc-panel" key={tab}>
            {tab === "Look" && (
              <>
                <label>
                  Describe your look
                  <textarea
                    value={description}
                    rows={3}
                    maxLength={3000}
                    placeholder="Dark brown skin, silver braids with cyan tips, amber eyes, cheek scar…"
                    onChange={(e) => {
                      setText(e.target.value);
                      setMessage(
                        e.target.value.trim()
                          ? "Use Match description to apply the new text. Saving keeps the features shown."
                          : "",
                      );
                    }}
                  />
                </label>
                <div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={!description.trim()}
                    onClick={() => {
                      const changes = described(description);
                      const matched = Object.keys(changes).map(
                        (k) =>
                          (
                            ({
                              ...labels,
                              ...paint,
                              height: "Height",
                              freckles: "Freckles",
                            }) as Record<string, string>
                          )[k],
                      );
                      patch(changes);
                      setMessage(
                        matched.length
                          ? "Matched " + matched.join(", ") + "."
                          : "No matching features. Choose details below or in the other tabs.",
                      );
                    }}
                  >
                    <ScanFace /> Match description
                  </Button>
                  <p role="status">
                    {message || "Apply recognized details, then fine-tune any of them."}
                  </p>
                </div>
                {fields("frame", "build")}
                <label>
                  Height · {traits.height} cm
                  <input
                    aria-label="Height in centimeters"
                    type="range"
                    min={MIN_HEIGHT}
                    max={MAX_HEIGHT}
                    value={traits.height}
                    onChange={(e) => patch({ height: e.target.valueAsNumber })}
                  />
                </label>
                {colors("skin", SKIN)}
              </>
            )}
            {tab === "Face" && (
              <>
                {fields("face", "nose", "brow", "eyes", "age", "optics")}
                {colors("iris", [
                  "#382422",
                  "#975b39",
                  "#78814d",
                  "#4e9567",
                  "#96adb9",
                  "#35689a",
                  SWATCHES.cyan,
                  SWATCHES.violet,
                  SWATCHES.amber,
                  SWATCHES.red,
                ])}
                <label className="pc-tick">
                  <input
                    type="checkbox"
                    checked={traits.freckles}
                    onChange={() => patch({ freckles: !traits.freckles })}
                  />{" "}
                  Freckles
                </label>
              </>
            )}
            {tab === "Hair" && (
              <>
                {fields("hair", "beard")}
                {["bob", "braids", "long", "ponytail", "mohawk", "spikes"].includes(traits.hair) &&
                  fields("length")}
                {colors("color", [
                  SWATCHES.black,
                  SWATCHES.brown,
                  SWATCHES.chestnut,
                  SWATCHES.auburn,
                  SWATCHES.ginger,
                  SWATCHES.blonde,
                  SWATCHES.platinum,
                  SWATCHES.gray,
                  SWATCHES.silver,
                  SWATCHES.white,
                  SWATCHES.red,
                  SWATCHES.pink,
                  SWATCHES.purple,
                  SWATCHES.blue,
                  SWATCHES.green,
                ])}
                {colors("accent", [
                  SWATCHES.white,
                  SWATCHES.black,
                  SWATCHES.red,
                  SWATCHES.pink,
                  SWATCHES.orange,
                  SWATCHES.violet,
                  SWATCHES.cyan,
                  SWATCHES.blue,
                  SWATCHES.green,
                ])}
              </>
            )}
            {tab === "Details" && (
              <>
                {fields("scar", "ink", "metal", "makeup")}
                <p>Visible skin shows your ink. Optics and accessories are cosmetic.</p>
                <strong>Implant placement</strong>
                <p>
                  Choose where your first implant appears. A second one takes the opposite side.
                  Only installed chrome appears in play.
                </p>
                <div className="pc-fields">
                  {SITES.map((site) => (
                    <label key={site}>
                      {
                        {
                          arm: "First cyberarm",
                          leg: "First cyberleg",
                          eye: "First cybereye",
                          ear: "Cyberaudio",
                        }[site]
                      }
                      <select
                        value={traits.placement?.[site] ?? FIRST[site]}
                        onChange={(e) =>
                          patch({
                            placement: {
                              ...traits.placement,
                              [site]: e.currentTarget.value === "left" ? "left" : "right",
                            },
                          })
                        }
                      >
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                      </select>
                    </label>
                  ))}
                </div>
              </>
            )}
          </fieldset>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <footer>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setTraits(model.traits);
            setText(model.description);
            setMessage("");
          }}
        >
          Reset
        </button>
        <Button type="button" variant="ghost" disabled={busy} onClick={cancel}>
          Cancel
        </Button>
        <Button type="button" disabled={busy} onClick={() => save({ traits, description })}>
          {busy ? "Saving…" : action}
        </Button>
      </footer>
    </>
  );
}
