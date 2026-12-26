/**
 * Who is in the scene, as faces.
 *
 * The pictures of people used to hang off each paragraph: a collapsed strip under
 * whatever the narrator had just tagged, and a thumbnail in front of every mention
 * of a name. Faces belong to the scene, not to the sentence. This reads one row
 * from what the engine and the passage agree on, in the order a player would look:
 *
 *  1. the people the current passage NAMES, since they are who it is about;
 *  2. the walk-ons the narrator tagged this turn.
 *
 * The people the engine says are standing in the place but whom the passage never
 * mentions (a cook, a receptionist) are NOT here: the row shows who the scene
 * has, not who the place could have. A named person must also be somebody the
 * engine has at this place (`present`), so a name in a memory or a phone call
 * is not a face in the room.
 *
 * Each person once, capped, and nothing is invented: every face traces to a
 * directory entry, a tag the interface already validated, or a role the place
 * has. Presentation only; no rule reads it.
 */
import type { PersonLook } from "@/engine/personLook";
import { flavorArt, flavorSubjectLabel, type FlavorGender } from "@/features/cast/flavorArt";
import { isPerson, type NpcEntry } from "@/features/cast/npcDirectory";
import { npcsNamedIn } from "@/features/cast/npcMentions";
import { dispositionBand, type PersonTone } from "./hud/hudModel";

/** A room, not a roll call. */
export const MAX_SCENE_FACES = 6;

export type SceneFace =
  | {
      /** Somebody in the job they are on, drawn as they would be in a fight. */
      kind: "story";
      key: string;
      id: string;
      name: string;
      card: string;
      look: PersonLook;
    }
  | {
      kind: "person";
      key: string;
      npc: NpcEntry;
      /** How they feel about the character, when the character knows them. */
      tone: PersonTone | null;
    }
  | {
      kind: "walkon";
      key: string;
      subject: string;
      gender: FlavorGender;
      label: string;
      /** What the passage called them, when it did; shown over the role. */
      name?: string;
      /** Which of the role's faces (the catalog id); absent for a walk-on stored before there were several. */
      face?: string;
    };

export function sceneFaces(input: {
  /** The passage the player is reading, or "" when there is none. */
  text: string;
  /** Walk-ons the narrator tagged this turn, already resolved to a face. */
  walkOns: readonly { subject: string; gender: FlavorGender; face?: string; name?: string }[];
  /**
   * Names of the standing cast the engine has at this place. A person the passage
   * names is shown only when they are in it; omitted where there is no such
   * answer to ask (a Job's beat decides who is in the scene).
   */
  present?: readonly string[];
  /** The people the character knows, for the ring. */
  people: readonly { name: string; disposition: number }[];
  max?: number;
  /** Whoever the job they are on has here that this passage names. */
  story?: readonly { id: string; name: string; card: string; look: PersonLook }[] | undefined;
}): SceneFace[] {
  const out: SceneFace[] = (input.story ?? []).map(({ id, name, card, look }) => ({
    kind: "story",
    key: `story:${id}`,
    id,
    name,
    card,
    look,
  }));
  const rings = new Map(input.people.map((p) => [p.name, dispositionBand(p.disposition).tone]));
  const people = new Set<string>();
  for (const npc of npcsNamedIn(input.text)) {
    if (!isPerson(npc) || people.has(npc.id)) continue;
    if (input.present && !input.present.includes(npc.name)) continue;
    people.add(npc.id);
    out.push({ kind: "person", key: `person:${npc.id}`, npc, tone: rings.get(npc.name) ?? null });
  }
  const subjects = new Set<string>();
  for (const w of input.walkOns) {
    if (subjects.has(w.subject)) continue;
    const art = flavorArt(w.subject, w.gender, w.face);
    // A subject with no picture on file is left out, the same rule the strip follows.
    if (!art) continue;
    subjects.add(w.subject);
    out.push({
      kind: "walkon",
      key: `walkon:${w.subject}`,
      subject: w.subject,
      gender: w.gender,
      label: flavorSubjectLabel(w.subject),
      ...(w.face ? { face: w.face } : {}),
      ...(w.name ? { name: w.name } : {}),
    });
  }
  return out.slice(0, input.max ?? MAX_SCENE_FACES);
}
