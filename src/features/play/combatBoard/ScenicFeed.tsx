import type { LiveEncounter } from "@/features/campaign/encounterState";
import type { PlaybackFrame } from "../combatPlayback";
import type { Interaction } from "../combatInteraction";
import { CourtyardLayer } from "../courtyard/CourtyardLayer";
import { REFLECTION_MODE_DEFAULT, type ReflectionMode } from "../courtyard/groundReflection";
import { overlayMode } from "../overlayModel";
import type { WeaponKind } from "../people/appearance";
import type { Point, Tile } from "@/engine";
import type {
  BoardActor,
  BoardArena,
  CameraView,
  EdgeRun,
  LitSquare,
  RoutePreview,
} from "./boardTypes";

/**
 * The interactive diagram stays visible until Phaser draws a frame.
 * A failed renderer leaves it playable, with Scenic view available to retry.
 */
export function ScenicFeed({
  hasScenicArt,
  covered,
  artEnabled,
  artReady,
  arena,
  live,
  revealActivity,
  lights,
  night,
  reflections,
  playback,
  onMovement,
  displayCamera,
  aimed,
  playerWeapon,
  playerOutfit,
  scenic,
  showSquares,
  litSquares,
  route,
  spotTile,
  interaction,
  reachEdge,
  setArtReady,
  handleArtFailure,
}: {
  hasScenicArt: boolean;
  covered: boolean;
  artEnabled: boolean;
  artReady: boolean;
  arena: BoardArena;
  live: LiveEncounter;
  revealActivity: boolean;
  lights: boolean | undefined;
  night: boolean | undefined;
  reflections: ReflectionMode | undefined;
  playback: PlaybackFrame | null | undefined;
  onMovement: ((foot: Point) => void) | undefined;
  displayCamera: CameraView;
  aimed: BoardActor | undefined;
  playerWeapon: WeaponKind | null;
  playerOutfit?: import("@/features/play/people/boardOutfit").BoardOutfit | undefined;
  scenic: boolean;
  showSquares: boolean;
  litSquares: LitSquare[];
  route: RoutePreview | null;
  spotTile: Tile | null;
  interaction: Interaction;
  reachEdge: EdgeRun;
  setArtReady: (ready: boolean) => void;
  handleArtFailure: () => void;
}) {
  return (
    <>
      {hasScenicArt && (artEnabled || artReady) && (
        <CourtyardLayer
          key={arena.key}
          paused={covered || !artEnabled}
          live={live}
          revealActivity={revealActivity}
          lights={lights !== false}
          night={night !== false}
          reflections={reflections ?? REFLECTION_MODE_DEFAULT}
          playback={playback}
          onMovement={onMovement}
          camera={displayCamera}
          aimTargetId={aimed?.actor.id ?? null}
          playerWeapon={playerWeapon}
          playerOutfit={playerOutfit}
          // Over the art the squares belong ON the floor, under everything
          // standing on it, so the scene draws them rather than the SVG.
          grid={
            scenic && showSquares
              ? {
                  squares: litSquares,
                  chosen: route?.ok ? spotTile : null,
                  route: route?.ok ? route.path : null,
                  mode: overlayMode(interaction.type),
                  edge: reachEdge,
                }
              : null
          }
          onReady={setArtReady}
          onFailure={handleArtFailure}
        />
      )}
      {/* The SVG is playable immediately. Keep an already built scene
          asleep in diagram view, and release it when this board unmounts. */}
      {hasScenicArt && artEnabled && (
        <span className={`combat-boot sr-only ${artReady ? "is-live" : ""}`} role="status">
          {artReady ? "Scenery ready" : "Establishing feed"}
        </span>
      )}
    </>
  );
}
