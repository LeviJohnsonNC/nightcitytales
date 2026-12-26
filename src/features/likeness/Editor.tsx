import { useEffect, useRef, useState } from "react";
import { RotateCcw, RotateCw, Check, ScanFace } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TRAITS, MIN_HEIGHT, MAX_HEIGHT, type Likeness } from "@/engine/likeness";
import { CharacterPortrait } from "../roster/CharacterPortrait";
import { playerAppearance } from "../play/people/appearance";
import { Preview } from "./preview";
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
function Turntable({ model, traits }: { model: Model; traits: Likeness }) {
  const surface = useRef<HTMLDivElement>(null);
  const preview = useRef<Preview | null>(null);
  const drag = useRef<number | null>(null);
  const [angle, setAngle] = useState(14);
  const [zoom, setZoom] = useState(true);
  const [neon, setNeon] = useState(false);
  const [status, setStatus] = useState("Loading figure…");
  useEffect(() => {
    // Strict Mode can immediately mount again. A disposed WebGL context
    // belongs to its canvas forever, so never reuse that element.
    const node = document.createElement("canvas");
    node.width = 800;
    node.height = 900;
    node.setAttribute("aria-label", "Rotating 3D character preview");
    let view: Preview;
    try {
      view = new Preview(node);
    } catch {
      setStatus("3D preview unavailable. You can still edit and save.");
      return;
    }
    surface.current!.append(node);
    const lost = () => setStatus("The 3D preview stopped. Reopen Appearance to retry.");
    node.addEventListener("webglcontextlost", lost);
    preview.current = view;
    return () => {
      preview.current = null;
      node.removeEventListener("webglcontextlost", lost);
      node.remove();
      view.dispose();
    };
  }, []);
  useEffect(() => {
    const view = preview.current;
    if (!view) return;
    let active = true;
    const look = playerAppearance(model.name, { ...model.look, likeness: traits });
    void view.dress(look).then(
      () => {
        if (active) setStatus("");
      },
      () => {
        if (active) setStatus("Could not load the figure. You can still edit and save.");
      },
    );
    return () => {
      active = false;
    };
  }, [model.name, model.look, traits]);
  useEffect(() => {
    preview.current?.view(angle, zoom, neon);
  }, [angle, zoom, neon]);
  return (
    <div className="pc-stage" data-neon={neon}>
      <div
        className="pc-surface"
        ref={surface}
        onPointerDown={(e) => {
          drag.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current !== null) {
            const step = e.clientX - drag.current;
            drag.current = e.clientX;
            setAngle((a) => a - step * 0.8);
          }
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      />
      {status && <p role="status">{status}</p>}
      {(model.portraitId || model.portraitPath) && (
        <div className="pc-ref">
          <CharacterPortrait
            name={model.name}
            handle={null}
            portraitPath={model.portraitPath ?? null}
            portraitId={model.portraitId ?? null}
          />
        </div>
      )}
      <div className="pc-camera">
        <button type="button" aria-label="Rotate left" onClick={() => setAngle((a) => a - 30)}>
          <RotateCcw />
        </button>
        <button type="button" onClick={() => setZoom(!zoom)}>
          {zoom ? "Full body" : "Close-up"}
        </button>
        <button type="button" aria-pressed={neon} onClick={() => setNeon(!neon)}>
          Neon
        </button>
        <button type="button" aria-label="Rotate right" onClick={() => setAngle((a) => a + 30)}>
          <RotateCw />
        </button>
      </div>
    </div>
  );
}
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
        <Turntable model={model} traits={traits} />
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
