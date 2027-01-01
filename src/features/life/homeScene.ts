/** People in the current Life passage, for drawing only. The saved guest
 * list still exclusively owns invitations, visits and their consequences. */
import {
  readAgentCallEventData,
  readGmNotes,
  readHomeSleep,
  readHomeMoment,
  readHomeSequence,
  readNarrationPlace,
  type PersonLook,
} from "@/engine";
import { seatedNow, type Caller, type HomeSequence, type Table } from "@/engine/homeRoom";
import { hasTurned, upAndAbout } from "@/features/campaign/friendState";
import { callersOf } from "@/features/campaign/homeGuests";
import { keyOf } from "@/features/campaign/people";
import { shortName } from "@/features/home/guestWords";
import type { WhereAtHome } from "@/features/home/stage/guests/scene";
import type { CampaignEvent } from "@/lib/backend";
import type { LifeBundle } from "./lifeBundleOps";
import type { SceneFace } from "./sceneFaceModel";
import { currentSceneNarration } from "./sceneMoment";
import { lastSceneWhereabouts, ownInterior } from "./sceneWhereabouts";
import { pilotKnownName, pilotPerson } from "./scenePilot";
import { besideNow } from "./gm/tonight";
import { lifeExchange, playerWords } from "./lifeExchange";
import type { HomeAction } from "@/features/home/homeActivity";
import { atHomeLines } from "./homeDialogue";
import { homeAction, spokenLine } from "./homeAction";

type Person = Omit<Caller, "who"> & { look?: PersonLook | undefined };
export type HomeScene = {
  seq: number;
  action?: HomeAction;
  sequence?: HomeSequence;
  table?: Table;
  answered?: "shared" | "passed";
  lines?: ReturnType<typeof atHomeLines>;
  reply?: { key: string; line: string };
  people: (Person & { by: WhereAtHome; speaking: boolean })[];
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** An untagged stranger may be standing right in the doorway, and a
 * recorded contact may only be called by their first name. Only accept
 * a present-tense placement outside dialogue, never a name on its own. */
export function positions(prose: string) {
  const placed = new Map<string, WhereAtHome>();
  const left: string[] = [];
  const sentences = prose.replace(/“[^”]*”|"[^"]*"/g, "\n").split(/[.!?\n]+/);
  for (const sentence of sentences) {
    const match = sentence
      .trim()
      .match(
        /^(?:(?:Behind you|Beside you|At the door|Inside|Outside),\s+)?([\p{Lu}][\p{L}’'-]*(?:\s+[\p{Lu}][\p{L}’'-]*){0,2})\s+(.+)$/u,
      );
    if (!match || /^(?:You|Your|The|A|He|She|They|His|Her|It|We|I)\b/.test(match[1]!)) continue;
    const [, name, action] = match as [string, string, string];
    if (
      /^(?:(?:leaves|has left)(?:$| the (?:room|apartment|flat|container)\b)|(?:steps|walks|heads) out\b|is gone\b|hangs up\b)/i.test(
        action,
      )
    ) {
      left.push(name);
      continue;
    }
    if (/\b(?:phone|agent|feed|screen|photo|picture|video|memory|recording)\b/i.test(sentence))
      continue;
    // An actual handoff or joining the player can be the only placement in a reply.
    if (
      /^(?:(?:takes|accepts|lifts|reaches for) (?:your |an? |the |their |her |his |one )?(?:second |other |spare )?(?:coffee|cup|mug|bowl|plate)|(?:sits down|settles|curls up) (?:beside|next to|with) you|joins you (?:at|on|in|for) (?:the )?(?:sofa|couch|table|kitchen|dinner|coffee))\b/i.test(
        action,
      )
    ) {
      placed.set(name, /\b(?:sofa|couch)\b/i.test(action) ? "seat" : "room");
      continue;
    }
    const spot = action.match(
      /^(?:stands|sits|waits|leans|kneels|crouches|stays(?: planted)?|remains|is (?:standing|sitting)) (?:still |right |just )?(?:in|at|on|by|beside|against|near|outside|inside|next to) ([^,;]+)/i,
    )?.[1];
    if (!spot) continue;
    const by = /\b(?:door(?:way)?|threshold|landing|container lane|hallway|stoop)\b/i.test(spot)
      ? "door"
      : /\btable\b/i.test(spot)
        ? "table"
        : /\b(?:sofa|couch|chair)\b/i.test(spot)
          ? "seat"
          : /\b(?:sink|counter)\b/i.test(spot)
            ? "sink"
            : /\b(?:bed|cot|mattress)\b/i.test(spot)
              ? "bed"
              : /\b(?:your side|room|window|apartment|container)\b/i.test(spot)
                ? "room"
                : null;
    if (by) placed.set(name, by);
  }
  return { placed, left };
}

export function homeScene(
  {
    events,
    npcs,
    clock,
    guests,
    dead,
    homeVisit,
    homeRoom,
  }: Pick<LifeBundle, "events" | "npcs" | "clock" | "guests" | "dead"> &
    Partial<Pick<LifeBundle, "homeVisit" | "homeRoom">>,
  location: string,
  residents: readonly string[],
  narration: CampaignEvent | undefined,
  faces: readonly SceneFace[],
  caller?: string,
): HomeScene | undefined {
  if (narration?.type === "life_narration" && readNarrationPlace(narration.data) === location) {
    const sleep = readHomeSleep(narration.data);
    if (sleep) {
      // Sleep deliberately crosses the day boundary. Don't carry yesterday's
      // walk-ons forward with it, or show it at a different clock or address.
      if (
        sleep.day === clock.day &&
        sleep.minute === clock.minute &&
        !caller &&
        !events.some(
          (e) =>
            e.seq > narration.seq &&
            ["travelled", "moved_house", "life_narration", "encounter_started"].includes(e.type),
        ) &&
        ownInterior(lastSceneWhereabouts(events, location, true), residents)
      ) {
        return {
          seq: narration.seq,
          people: [],
          action: { activity: "sleep", shout: sleep.shout },
        };
      }
      return;
    }
  }
  const row = currentSceneNarration(location, events, narration);
  if (!row || readNarrationPlace(row.data) !== location) return;
  const day = (row.data as { day?: unknown } | null)?.day;
  if (day !== undefined && day !== clock.day) return;
  const notes = readGmNotes(row.data);
  if (notes?.view && notes.view.at !== location) return;
  if (!ownInterior(lastSceneWhereabouts(events, location, true), residents)) return;

  const remote = caller ?? readAgentCallEventData(row.data)?.name;
  const { placed, left } = positions(row.summary ?? "");
  const present = new Set(besideNow(events, location, clock.day));
  const speaker = notes?.view?.speaker;
  const available = upAndAbout(npcs, clock.day).filter((npc) => !hasTurned(npc));
  const callable = callersOf(available);
  // An explicitly present NPC can lack both an invitation and a cast
  // dossier. Draw them with their real key without making them callable.
  const known: Person[] = available.map(
    (n) =>
      callable.find((p) => p.key === keyOf(n)) ?? {
        key: keyOf(n),
        name: n.name,
        role: "met",
        disposition: n.disposition,
      },
  );
  const excluded = [
    ...residents,
    ...guests.here.map((g) => g.name),
    ...left,
    ...dead.map((d) => d.name),
    ...npcs.filter((n) => !available.includes(n)).map((n) => n.name),
    ...(remote ? [remote] : []),
  ].filter(Boolean);
  const people: HomeScene["people"] = [];
  const add = (p: Person, by: WhereAtHome, speaking = false) => {
    if (guests.here.some((g) => g.key === p.key) || dead.some((d) => d.id === p.key)) return;
    if (
      excluded.some(
        (n) => same(n, p.name) || same(n, shortName(p.name)) || same(shortName(n), p.name),
      )
    )
      return;
    const seen = people.find((other) => p.key === other.key || same(other.name, p.name));
    if (seen) {
      if (by !== "room") seen.by = by;
      seen.speaking ||= speaking;
    } else people.push({ ...p, by, speaking });
  };
  for (const p of known) {
    const speaking = speaker?.kind === "contact" && speaker.id === p.key;
    if (present.has(p.key) || speaking) add(p, "room", speaking);
  }
  const extra = (key: string, name: string, look?: PersonLook): Person => ({
    key,
    name,
    look,
    role: "met",
    disposition: 0,
  });
  for (const face of faces) {
    if (face.kind === "story")
      add(extra(face.key, face.name, face.look), "room", speaker?.id === face.id);
    if (face.kind === "walkon") {
      const named = face.name && known.find((p) => same(p.name, face.name!));
      add(
        named || extra(face.key, face.name || face.label, { gender: face.gender }),
        "room",
        speaker?.kind === "walkon" && speaker.id === face.subject,
      );
    }
  }
  if (speaker?.kind === "person") {
    const person = pilotPerson(
      location,
      speaker.id,
      clock.day,
      pilotKnownName(location, speaker.id, events, npcs),
    );
    if (person) add(extra(speaker.id, person.name), "room", true);
  }
  for (const [name, by] of placed) {
    // Prefer an identified speaker or companion over a namesake elsewhere in town.
    const named = (list: Person[]) => {
      const full = list.filter((p) => same(p.name, name));
      return full.length ? full : list.filter((p) => same(shortName(p.name), name));
    };
    const here = named(people);
    const matches = here.length ? here : named(known);
    if (matches.length > 1) continue;
    const p = matches[0] ?? extra("scene:" + name, name);
    add(p, by, speaker?.id === p.key);
  }
  // Keep a seated listener across a run of dialogue. The original guest
  // flag still has the last word about an invitation, even after a reload.
  const visit = homeVisit;
  const local = !remote && !notes?.fight && !notes?.threat && visit !== undefined && homeRoom;
  const table = local ? seatedNow(guests.kept, { ...clock, visit }, homeRoom.at) : undefined;
  const sequence = local ? readHomeSequence(row.data) : null;
  const playing = sequence?.visit === visit ? sequence : null;
  for (const p of [...(table?.people ?? []), ...(playing?.cast ?? [])]) {
    if (p.visitor) continue;
    const who = known.find((n) => n.key === p.key);
    if (!who && npcs.some((n) => keyOf(n) === p.key)) continue;
    add(who ?? extra(p.key, p.name), "room", speaker?.id === p.key);
  }
  // Give the speaker the first spot in a crowded room.
  people.sort((a, b) => Number(b.speaking) - Number(a.speaking));
  const scene: HomeScene = { seq: row.seq, people: people.slice(0, 4) };
  const here = (p: { key: string; visitor?: true }) =>
    p.visitor
      ? guests.here.some((g) => g.key === p.key && g.visit === visit)
      : scene.people.some((a) => a.key === p.key && a.by !== "door");
  if (table) {
    const seated = table.people.filter(here);
    if (seated.length) scene.table = { ...table, people: seated };
  }
  if (
    remote ||
    notes?.fight ||
    events.some(
      (e) =>
        e.seq > row.seq &&
        [
          "life_narration",
          "action_refused",
          "check_prompt",
          "player_input",
          "life_action",
        ].includes(e.type),
    )
  )
    return scene;
  const { player } = lifeExchange(events, row);
  if (!player?.summary) return scene;
  const visitors = guests.here.map(({ key, name }) => ({
    key,
    name,
    speaking: speaker?.kind === "contact" && speaker.id === key,
  }));
  const lines = atHomeLines(row.summary ?? "", [...visitors, ...scene.people]);
  if (lines.length) scene.lines = lines;
  if (playing) {
    if (playing.cast.every(here)) {
      scene.sequence = playing;
      const actor = [...visitors, ...scene.people].find((p) => p.speaking);
      const line = actor && spokenLine(row.summary ?? "");
      if (actor && line) scene.reply = { key: actor.key, line };
    }
    return scene;
  }
  const together = readHomeMoment(row.data);
  if (together) {
    const { activity, hosted, key, visit, seat } = together;
    const guest = guests.here.find((g) => g.key === key && g.visit === visit);
    if (!guest || !guests.kept.spare?.lives || guests.kept.spare.key !== key) return scene;
    scene.answered = activity === "pass" ? "passed" : "shared";
    const line = visitors.some((p) => p.key === key && p.speaking) && spokenLine(row.summary ?? "");
    if (activity !== "pass")
      scene.action = {
        activity,
        with: key,
        ...(hosted && { hosted: true }),
        ...(seat && { seat }),
        ...(line && { reply: line }),
      };
    else if (line) scene.reply = { key, line };
    return scene;
  }
  const action = homeAction(playerWords(player.summary), row.summary ?? "", [
    ...scene.people,
    ...visitors,
  ]);
  if (action) scene.action = action;
  else {
    const speaker = [...scene.people, ...visitors].find((p) => p.speaking);
    const line = speaker && spokenLine(row.summary ?? "");
    if (speaker && line) scene.reply = { key: speaker.key, line };
  }
  return scene;
}
