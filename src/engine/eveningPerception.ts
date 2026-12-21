import type { EveningArea, EveningCue, EveningVenue } from "./eveningVenue";
import { perceive } from "./scenePerception";

export type EveningObservation = {
  focus: string;
  sense: "sight" | "sound" | "privacy" | "any";
  person: string;
  area: string;
};

function reaches(v: EveningVenue, here: string, room: EveningArea, cue: EveningCue) {
  return (
    (room.id === here || cue.from?.includes(here) === true) &&
    (!cue.person || v.people.some((p) => p.id === cue.person && p.area === room.id))
  );
}

/** The reader may select what to investigate. Only the engine supplies the answer. */
export function eveningCues(v: EveningVenue, here: string, withTopics = false) {
  return v.areas.flatMap((room) =>
    (room.cues ?? [])
      .filter((c) => reaches(v, here, room, c))
      .map(({ id, subject, person, sense, report }) => ({
        id,
        subject,
        ...(withTopics && report && { reportTopic: report.topic }),
        sense,
        person: person ?? "",
        area: room.id,
      })),
  );
}

// Surveying a room neither makes a call nor moves anyone into that room.
// An occupied private room works for talking to its lone occupant but
// that same person could overhear a phone call.
function survey(v: EveningVenue, here: EveningArea, request: EveningObservation) {
  const places = v.areas.filter(
    (r) =>
      (!request.area || request.area === r.id) &&
      (!request.person || v.people.some((p) => p.id === request.person && p.area === r.id)) &&
      (r.id === here.id ||
        r.cues?.some((c) => c.survey && c.sense === "sight" && reaches(v, here.id, r, c))),
  );
  if (!places.length)
    return {
      ok: false,
      line: `From ${here.name} you can’t tell who might overhear you there. Nothing said.`,
    };
  const quiet = places.filter((r) => r.private);
  if (!quiet.length)
    return {
      ok: true,
      line: "The space you can check is open to passersby. You can’t count on having a private conversation here.",
    };
  if (request.person && v.people.find((p) => p.id === request.person)?.canHear === false)
    return {
      ok: true,
      line: "The spot is screened, but the person you want to speak to can’t hear you there.",
    };
  const free = quiet.find(
    (r) =>
      !v.people.some(
        (p) =>
          p.area === r.id &&
          p.id !== request.person &&
          p.canHear !== false &&
          p.hearsQuiet !== false,
      ),
  );
  if (free)
    return {
      ok: true,
      line: `${free.name} is screened from passersby. ${request.person ? "Only the two of you would be in earshot." : "There’s nobody there to overhear a quiet call right now."}`,
    };
  return {
    ok: true,
    line: quiet
      .map(
        (r) =>
          `${r.name} is quieter, but someone ${request.person ? "else " : ""}there could hear you.`,
      )
      .join(" "),
  };
}

export function observeEvening(v: EveningVenue, area: string, request: EveningObservation) {
  const here = v.areas.find((r) => r.id === area);
  if (!here) throw Error("This part of the venue has changed.");
  if (request.sense === "privacy") return survey(v, here, request);
  const person = v.people.find((p) => p.id === request.person);
  const subject = request.area || person?.area;
  const sound = request.sense === "sound";
  const obstruction = sound
    ? `From ${here.name} you can’t make that out by ear.`
    : `You can’t make that out from ${here.name}.`;
  const blocked = { ok: false, line: obstruction };
  if (request.person && !person) return blocked;

  // Keep general surveys distinct from a directed look. No anonymous scenery
  // can answer a question about a particular activity or a particular sound.
  if (
    !request.focus &&
    !sound &&
    (!subject || subject === area) &&
    (person || request.sense === "any")
  ) {
    if (person)
      return person.area === area
        ? { ok: true, line: person.name + " · " + person.appearance }
        : blocked;
    const exits = here.exits.map((id) => v.areas.find((r) => r.id === id)?.name).join(" · ");
    return {
      ok: true,
      line: [
        here.description,
        ...here.details,
        ...(exits ? ["Ways through · " + exits + "."] : []),
      ].join(" "),
    };
  }
  const evidence: string[] = [];
  for (const room of v.areas) {
    if (subject && room.id !== subject) continue;
    for (const cue of room.cues ?? []) {
      if (request.focus && request.focus !== cue.id) continue;
      if (person && cue.person !== person.id) continue;
      const allowed = reaches(v, area, room, cue);
      const result = perceive({
        sense: request.sense === "any" ? cue.sense : request.sense,
        visible: allowed && cue.sense === "sight",
        audible: allowed && cue.sense === "sound",
        evidence: cue.evidence,
        obstruction,
      });
      if (request.focus) return result;
      if (result.ok) evidence.push(result.line);
    }
  }
  return evidence.length ? { ok: true, line: evidence.join(" ") } : blocked;
}
