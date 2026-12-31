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

type KnownFace = (id: string) => string | null | undefined;

/** One verified identity across the reply, the room and the job file. */
export function StoryFace({
  face: { id, name, card, look },
  speaking,
  known,
}: {
  face: Extract<SceneFace, { kind: "story" }>;
  speaking?: boolean;
  known?: KnownFace | undefined;
}) {
  const painting = known?.(id);
  const drawn = useDrawnFace(id, name, look, !painting);
  const src = painting ?? drawn;
  if (speaking)
    return (
      <div className="job-speaker">
        <FacePlate src={src} name={name} className="size-12 shrink-0" />
        <strong>{name}</strong>
      </div>
    );
  return (
    <div title={card} className="flex w-[5.5rem] shrink-0 flex-col gap-1 text-left">
      <FacePlate src={src} name={name} alt={`${name}. ${card}`} className="size-[5.5rem]" />
      <span className="line-clamp-2 text-xs font-semibold leading-tight text-foreground">
        {name}
      </span>
    </div>
  );
}

export function SceneFaces({
  faces,
  compact = false,
  known,
}: {
  faces: readonly SceneFace[];
  compact?: boolean;
  known?: KnownFace;
}) {
  if (faces.length === 0) return null;
  return (
    <section aria-label="Who is here" className={compact ? "life-faces" : "space-y-2"}>
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        {compact ? "In this scene" : "Here"}
      </p>
      <ul className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
        {faces.map((face) => (
          <li key={face.key} className="shrink-0">
            {face.kind === "story" ? (
              <StoryFace face={face} known={known} />
            ) : face.kind === "person" ? (
              <NpcFace npc={face.npc} ringClass={face.tone ? RING[face.tone] : undefined} />
            ) : (
              <WalkOnFace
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
