/** The map of a fight a job came to, as it stands once nobody is talking any more. */
import { composeAdventureScene } from "./adventureScene";
import type { AuthoredScene } from "./authoredScene";
import { rangeMetres } from "./battlefield";
import { centreOf, reachableTiles, tileOf } from "./grid";
import { openingNow, type JobFight } from "./jobFight";
import { fighterProfile } from "./lifeFight";
import { byTheDoor } from "./lifeFightScene";
import { readSceneManifest } from "./persistentScene";
import type { Standoff } from "./standoff";
import { threatFor } from "./threats";

/** The job's own scene, with what the standoff did to it: whoever left is gone, whoever was
 * called is here, what was wrecked is wrecked, and somebody caught running is by the way out.
 * Null where the job has no map of its own to change (`composeAdventureScene`). */
export function composeJobFight(
  held: JobFight,
  now: Pick<Standoff, "against" | "backup" | "wrecked" | "edge">,
  where: { identity: string; locationKey: string },
): AuthoredScene | null {
  const { sceneFacts, ...opening } = openingNow(held, now);
  const scene = composeAdventureScene({ ...opening, ...where, facts: sceneFacts });
  if (!scene) return null;
  const { arena } = scene.layout;
  const wrecked = now.wrecked.map((t) => t.piece);
  if (wrecked.length) {
    arena.cover = (arena.cover ?? []).filter((piece) => !wrecked.includes(piece.id));
    if (arena.environment)
      arena.environment.props = arena.environment.props.filter((p) => !wrecked.includes(p.coverId));
  }
  const taken = scene.actors.map((a) => a.position);
  const open = () =>
    [
      ...reachableTiles({
        arena,
        cover: {},
        from: tileOf(arena, arena.playerStart),
        allowance: 1000,
      }).values(),
    ]
      .map(({ tile }) => centreOf(tile))
      .filter((p) => ![arena.playerStart, ...taken].some((o) => o.x === p.x && o.y === p.y));
  // An evidence room is laid out round where the player comes in, and has to stay that way.
  if (now.edge === "door" && !sceneFacts?.objects.length)
    arena.playerStart = byTheDoor(arena, arena.playerStart, open());
  const { backup } = now;
  const { playerStart: you } = arena;
  const spot = backup && open().sort((a, b) => rangeMetres(a, you) - rangeMetres(b, you))[0];
  if (backup && spot)
    scene.actors.push({
      id: backup.id,
      name: backup.name,
      side: "friendly",
      position: spot,
      profile: { ...threatFor(fighterProfile(backup.kind)) },
    });
  return readSceneManifest({ version: 1, scene });
}

/** Pieces something in the job's own scene is made of. Knocking over what they came for is
 * not a way out of a fight. */
export const spokenFor = (scene: AuthoredScene): ReadonlySet<string> =>
  new Set((scene.context?.objects ?? []).flatMap((o) => o.coverIds));
