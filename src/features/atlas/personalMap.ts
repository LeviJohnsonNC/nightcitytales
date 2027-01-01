import { resolvePosition } from "@/engine/geography";
import {
  LEDGER_EVENTS,
  readClosingFrameEventData,
  readEvidenceEnding,
  readJobSettledMeta,
  readLifeFightMarks,
  readLifeFightSettled,
  readMovedHouseEventData,
  readPeopleRemember,
  readPlaceChangedEventData,
} from "@/engine/ledger";
import { readJobAfter } from "@/engine/jobAfter";
import { factsAbout, isMatterKind, matterLine, type MatterChange } from "@/engine/memories";
import { effectiveRungs, INTEL_LADDER, placeIntel } from "@/engine/placeIntel";
import type { PlaceState } from "@/engine/placeState";
import { localExpertIn } from "@/features/play/playModel";
import type { CampaignEvent, FullCharacter } from "@/lib/backend";
import type { Entry } from "./directory";

export const memoryNames = {
  fight: "Fight",
  people: "People",
  decision: "Decision",
  change: "Change",
};
export type MemoryKind = keyof typeof memoryNames;
export type Moment = {
  kind: MemoryKind;
  day: number | null;
  title: string;
  detail?: string;
};

type Row = Pick<CampaignEvent, "type" | "data" | "seq" | "summary">;
const outcomes = {
  leaked: "You leaked the evidence.",
  buried: "You buried the evidence.",
  delivered: "You delivered the evidence.",
};

/** The location belongs to the receipt. Neither the current position nor
 * a name in dialogue is evidence that something happened at that address.
 * A page may overlap the live ledger or the archive used in Life. */
export function personalHistory(rows: readonly Row[]) {
  const events = [...new Map(rows.map((row) => [row.seq, row])).values()].sort(
    (a, b) => b.seq - a.seq,
  );
  const history = new Map<string, Moment[]>();
  const changes = new Map<string, MatterChange[]>();
  const recorded = new Set<string>();
  function add(raw: string | null, item: Moment) {
    const at = raw && resolvePosition(raw);
    if (!at) return;
    const key = at.placeKey ?? at.districtKey;
    const list = history.get(key) ?? [];
    list.push(item);
    history.set(key, list);
  }
  for (const { type, data, summary } of events) {
    switch (type) {
      case LEDGER_EVENTS.lifeFightSettled: {
        const marks = readLifeFightMarks(data);
        if (!marks || marks.undone) break;
        const result = readLifeFightSettled(data);
        const title =
          summary?.trim() ||
          (marks.quiet ? "The standoff ended without a fight." : "A fight broke out.");
        const report = result?.report.trim();
        add(marks.at, {
          kind: marks.quiet ? "decision" : "fight",
          day: marks.day,
          title,
          ...(report && report !== title && { detail: report }),
        });
        break;
      }
      case LEDGER_EVENTS.jobSettled: {
        const { day, placeKey } = readJobSettledMeta(data);
        const frame = readClosingFrameEventData(data);
        const decision = readEvidenceEnding(data);
        const title = frame?.title || summary?.trim();
        const marks = readJobAfter(data)?.places ?? [];
        for (const { at, sight } of marks)
          if (at !== placeKey)
            add(at, { kind: "change", day, title: title || "After the job", detail: sight });
        const here = marks.find((m) => m.at === placeKey);
        if (!title && !decision && !here) break;
        const detail = [decision && outcomes[decision], here?.sight ?? frame?.peak?.headline]
          .filter(Boolean)
          .join(" ");
        add(placeKey, {
          kind: decision ? "decision" : "change",
          day,
          title: title || "Job closed",
          ...(detail && { detail }),
        });
        break;
      }
      case LEDGER_EVENTS.placeChanged: {
        const change = readPlaceChangedEventData(data);
        if (change && summary?.trim())
          add(change.placeKey, { kind: "change", day: change.day, title: summary.trim() });
        break;
      }
      case LEDGER_EVENTS.movedHouse: {
        const move = readMovedHouseEventData(data);
        if (move && move.fromPlace !== move.toPlace) {
          add(move.toPlace, { kind: "decision", day: move.day, title: "You moved in." });
          add(move.fromPlace, { kind: "decision", day: move.day, title: "You moved out." });
        }
        break;
      }
      case LEDGER_EVENTS.peopleRemember: {
        const people = readPeopleRemember(data);
        if (!people) break;
        // Newest rows first. A later resolution annotates the original
        // conversation, never a guessed meeting place.
        for (const c of [...people.changes].reverse()) {
          const later = changes.get(c.id) ?? [];
          later.unshift(c);
          changes.set(c.id, later);
        }
        for (const memory of people.memories) {
          if (recorded.has(memory.id)) continue;
          recorded.add(memory.id);
          const { kind, day, name, fact, at } = memory;
          if (isMatterKind(kind)) {
            const [ended] = factsAbout(
              { memories: [memory], changes: changes.get(memory.id) ?? [], warmer: [] },
              { key: memory.who },
              1,
            );
            add(at, { kind: "people", day, title: ended ?? matterLine({ ...memory, kind }) });
          } else add(at, { kind: "people", day, title: name, detail: fact });
        }
        break;
      }
    }
  }
  return history;
}

export function knowledgeOf(
  entries: Map<string, Entry>,
  places: Record<string, PlaceState>,
  character: FullCharacter,
) {
  const knowledge = new Map<string, PlaceKnowledge>();
  for (const entry of entries.values()) {
    if (entry.isDistrict) continue;
    const state = places[entry.key];
    const level = localExpertIn(character, entry.district.key);
    if (!state?.visits && !level) continue;
    const intel = placeIntel(entry.key, state, level);
    if (!intel) continue;
    const opened = effectiveRungs(intel.visits, level);
    if (!opened.length && !intel.visits) continue;
    const next = INTEL_LADDER.find((step) => !opened.includes(step.rung));
    knowledge.set(entry.key, {
      known: intel.known,
      asALocal: intel.asALocal,
      visits: intel.visits,
      // Neighbourhood knowledge adds facts without unlocking the
      // venue's final, visit-only tier.
      opened: INTEL_LADDER.filter((step) => opened.includes(step.rung)).length,
      next: next?.visits ?? null,
    });
  }
  return knowledge;
}
export type PlaceKnowledge = {
  known: string[];
  asALocal: string[];
  visits: number;
  opened: number;
  next: number | null;
};
