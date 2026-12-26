import { useEffect, useRef, useState } from "react";
import { RotateCcw, RotateCw } from "lucide-react";
import { CharacterPortrait } from "../roster/CharacterPortrait";
import { Preview } from "./preview";
import type { Appearance } from "../play/people/appearance";
import type { Model } from "./AppearanceButton";

export default function Turntable({ model, look }: { model?: Model; look: Appearance }) {
  const surface = useRef<HTMLDivElement>(null);
  const preview = useRef<Preview | null>(null);
  const drag = useRef<number | null>(null);
  const [extended, setExtended] = useState(-1);
  const devices = look.chrome?.devices ?? [];
  const [angle, setAngle] = useState(14);
  const [zoom, setZoom] = useState(!!model);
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
      setStatus("3D preview unavailable.");
      return;
    }
    surface.current!.append(node);
    const lost = () => setStatus("The 3D preview stopped. Close and reopen this panel to retry.");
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
    void view.dress(look).then(
      () => {
        if (active) {
          setStatus("");
          setExtended(-1);
          view.deploy();
        }
      },
      () => {
        if (active) setStatus("Could not load the figure.");
      },
    );
    return () => {
      active = false;
    };
  }, [look]);
  useEffect(() => {
    preview.current?.view(angle, zoom, neon ? "neon" : "day");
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
      {status && (
        <p role="status">
          {status}
          {model && status !== "Loading figure…" && " You can still edit and save."}
        </p>
      )}
      {model && (model.portraitId || model.portraitPath) && (
        <div className="pc-ref">
          <CharacterPortrait
            name={model.name}
            handle={null}
            portraitPath={model.portraitPath ?? null}
            portraitId={model.portraitId ?? null}
          />
        </div>
      )}
      {!model && devices.length > 0 && !status && (
        <button
          className="pc-deploy"
          type="button"
          onClick={() => {
            const next = extended + 1 < devices.length ? extended + 1 : -1;
            setExtended(next);
            setZoom(false);
            preview.current?.deploy(devices[next]);
          }}
        >
          {extended + 1 < devices.length ? "Deploy " + devices[extended + 1]!.name : "Retract"}
        </button>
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
        {!model && (
          <button type="button" onClick={() => setAngle((a) => a + 180)}>
            Flip
          </button>
        )}
        <button type="button" aria-label="Rotate right" onClick={() => setAngle((a) => a + 30)}>
          <RotateCw />
        </button>
      </div>
    </div>
  );
}
