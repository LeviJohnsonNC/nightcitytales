import type { ReactNode } from "react";
import { LocateFixed, Eye, Hand, Maximize, Minus, Plus, RotateCcw } from "lucide-react";
import { battlefieldCameraPreset } from "../courtyard/courtyardPresentation";
import type { BoardArena, CameraView } from "./boardTypes";

/** The map's caption and its camera controls: reveal, art or diagram, zoom, pan, reset. */
export function CameraControls({
  arena,
  hasScenicArt,
  artEnabled,
  setArtEnabled,
  artReady,
  revealActivity,
  setRevealActivity,
  camera,
  setCamera,
  tool,
  setTool,
  frameAction,
  focusPlayer,
  legend,
}: {
  arena: BoardArena;
  hasScenicArt: boolean;
  artEnabled: boolean;
  setArtEnabled: (enabled: boolean) => void;
  artReady: boolean;
  revealActivity: boolean;
  setRevealActivity: (reveal: boolean) => void;
  camera: CameraView;
  setCamera: (camera: CameraView | null) => void;
  tool: "select" | "pan";
  setTool: (tool: "select" | "pan") => void;
  frameAction: () => void;
  focusPlayer: (() => void) | undefined;
  legend?: ReactNode;
}) {
  const maxZoom = arena.environment ? 3.5 : 2.5;
  return (
    <div className="combat-map-chrome">
      <div className="combat-map-caption">
        <span className="combat-eyebrow">{arena.label}</span>
        <span className="combat-map-scale">
          {arena.extent.width} × {arena.extent.height} m
        </span>
        {legend}
      </div>
      <div className="combat-camera" aria-label="Camera controls">
        {hasScenicArt && artEnabled && arena.environment && !arena.environment.interior && (
          <button
            className="combat-icon"
            aria-label="Reveal activity behind buildings"
            title="Reveal activity behind buildings (walls still block movement and shots)"
            aria-pressed={revealActivity}
            onClick={() => setRevealActivity(!revealActivity)}
          >
            <Eye size={17} />
          </button>
        )}
        {hasScenicArt && (
          <button
            className="combat-view-toggle"
            onClick={() => setArtEnabled(!artEnabled)}
            aria-label={artEnabled ? "Diagram view" : "Scenic view"}
            title={
              artEnabled && !artReady
                ? "Scenery loading. Select to stay in diagram view."
                : undefined
            }
            aria-pressed={artEnabled}
          >
            {artEnabled ? "Diagram view" : "Scenic view"}
            {artEnabled && !artReady && <span className="combat-building">Loading art…</span>}
          </button>
        )}
        {focusPlayer && (
          <button
            className="combat-icon"
            aria-label="Focus on your character"
            title="Focus on your character"
            onClick={focusPlayer}
          >
            <LocateFixed size={17} />
          </button>
        )}
        <button
          className="combat-icon"
          aria-label="Zoom in"
          disabled={camera.zoom >= maxZoom}
          onClick={() => setCamera({ ...camera, zoom: Math.min(maxZoom, camera.zoom + 0.25) })}
        >
          <Plus size={17} />
        </button>
        <button
          className="combat-icon"
          aria-label="Zoom out"
          disabled={camera.zoom <= 0.75}
          onClick={() => setCamera({ ...camera, zoom: Math.max(0.75, camera.zoom - 0.25) })}
        >
          <Minus size={17} />
        </button>
        <button
          className={`combat-icon ${tool === "pan" ? "is-selected" : ""}`}
          aria-label="Pan battlefield"
          aria-pressed={tool === "pan"}
          onClick={() => setTool(tool === "pan" ? "select" : "pan")}
        >
          <Hand size={17} />
        </button>
        <button
          className="combat-icon"
          aria-label="Reset camera"
          title={arena.environment ? "Frame the current participants" : "Reset camera"}
          onClick={frameAction}
        >
          <RotateCcw size={17} />
        </button>
        {arena.environment && (
          <button
            className="combat-icon"
            aria-label="Overview"
            title="Overview"
            onClick={() => setCamera(battlefieldCameraPreset(arena, "overview"))}
          >
            <Maximize size={17} />
          </button>
        )}
      </div>
    </div>
  );
}
