/**
 * "Here": the faces in the scene, in one row above the prose.
 *
 * Replaces a collapsed strip under each paragraph and a thumbnail in front of
 * each name. A row the player can see at a glance, that is the same on every
 * turn in the same place and changes when somebody arrives, is what makes a
 * scene feel populated rather than decorated. What is in it is `sceneFaces`'s
 * decision; this only lays it out (and scrolls sideways on a phone rather than
 * wrapping into a wall of portraits).
 */
import { NpcFace } from "@/features/cast/NpcName";
import { WalkOnFace } from "@/features/cast/WalkOnStrip";
import { RING } from "./hud/hudModel";
import type { SceneFace } from "./sceneFaceModel";
import { FacePlate } from "@/features/cast/FacePlate";
import { useDrawnFace } from "@/features/play/people/drawnFace";

/** Somebody in the job they are on: nobody painted them, so they are drawn as in a fight. */
function StoryFace({
  face: { id, name, card, look },
  scene,
}: {
  face: Extract<SceneFace, { kind: "story" }>;
  scene: boolean;
}) {
  const src = useDrawnFace(id, name, look);
  return (
    <div
      title={card}
      className={scene ? "opera-face" : "flex w-[5.5rem] shrink-0 flex-col gap-1 text-left"}
    >
      <FacePlate
        src={src}
        name={name}
        alt={`${name}. ${card}`}
        className={scene ? "opera-face-image" : "size-[5.5rem]"}
      />
      <span
        className={
          scene
            ? "opera-face-name"
            : "line-clamp-2 text-xs font-semibold leading-tight text-foreground"
        }
      >
        {name}
      </span>
    </div>
  );
}

export function SceneFaces({
  faces,
  compact = false,
  scene = false,
}: {
  faces: readonly SceneFace[];
  compact?: boolean;
  scene?: boolean;
}) {
  if (faces.length === 0) return null;
  return (
    <section
      aria-label="Who is here"
      className={scene ? "opera-faces" : compact ? "life-faces" : "space-y-2"}
    >
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        {compact || scene ? "In this scene" : "Here"}
      </p>
      <ul className={scene ? "opera-cast" : "-mx-1 flex gap-3 overflow-x-auto px-1 pb-1"}>
        {faces.map((face) => (
          <li key={face.key} className="shrink-0">
            {face.kind === "story" ? (
              <StoryFace face={face} scene={scene} />
            ) : face.kind === "person" ? (
              <NpcFace
                scene={scene}
                npc={face.npc}
                ringClass={face.tone ? RING[face.tone] : undefined}
              />
            ) : (
              <WalkOnFace
                scene={scene}
                subject={face.subject}
                gender={face.gender}
                face={face.face}
                name={face.name}
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
