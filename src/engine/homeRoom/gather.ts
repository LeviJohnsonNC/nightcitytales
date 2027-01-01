/** The result of an accepted turn. Live controls call this only at the
 * destination. The walkers watching a Life reply never call it. */
import { flip } from "./change";
import {
  isSeated,
  leaveTable,
  seatedNow,
  type Cue,
  type Evening,
  type HomeSequence,
  type Table,
} from "./evening";
import { finishRoutine, sharedWith, type When, type KeptGuests } from "./guests";
import { SHARED } from "./activities";
import { goodOf } from "./goods";
import type { HomeRoom } from "./room";

export function switchLights(room: HomeRoom, steps: readonly Cue[], before = false) {
  let next = room;
  for (const { lamp } of before ? [...steps].reverse() : steps) {
    if (!lamp) continue;
    const item = next.items.find((it) => it.id === lamp.id);
    if (item && goodOf(item.good)?.cat === "light" && item.on !== (before ? lamp.was : lamp.on))
      next = flip(next, item.id);
  }
  return next;
}

export function rememberEvening(
  kept: KeptGuests,
  sequence: HomeSequence,
  when: Pick<When, "visit" | "day" | "minute">,
  address: string,
  seats?: ReadonlyMap<string, number>,
): KeptGuests {
  if (sequence.visit !== when.visit) return kept;
  const { visit, day, minute } = when;
  const evening: Evening = { ...(kept.evening?.address === address && kept.evening), address };
  let table = seatedNow(kept, when, address);
  let next = kept;
  const left = { ...evening.left };
  for (const step of sequence.steps) {
    const { kind, keys, seat, occasion } = step;
    if (kind === "light" || kind === "photo") continue;
    if (kind === "pause" || kind === "resume") {
      if (table?.kind === "watch") {
        const { paused: _, ...was } = table;
        table = kind === "pause" ? { ...was, paused: true } : was;
      }
      continue;
    }
    if (kind === "stand") {
      table = undefined;
      continue;
    }
    const people = keys.flatMap((key) => {
      const who = sequence.cast.find((p) => p.key === key);
      if (!who || (who.visitor && !kept.here.some((g) => g.visit === visit && g.key === key)))
        return [];
      return [{ key, name: who.name, ...(who.visitor && { visitor: true as const }) }];
    });
    if (people.length !== keys.length) continue;
    const shared = SHARED.find((s) => s === kind);
    for (const p of people) {
      if (!p.visitor) continue;
      if (shared) next = sharedWith(next, p.key, shared, seats?.get(p.key), when);
      else if (next.spare?.lives && next.spare.key === p.key)
        next = finishRoutine(next, p.key, when);
    }
    const at = { day, minute, visit, people, ...(seat && { seat }), ...(occasion && { occasion }) };
    if (kind === "welcome") {
      table = { ...at, kind: "talk" };
      continue;
    }
    if (kind === "tidy" || kind === "wash") {
      delete left.cups;
      delete left.bowls;
      if (kind === "tidy") delete left.cards;
    }
    const n = people.length + 1;
    if (kind === "dinner") left.bowls = n;
    if (kind === "coffee" || kind === "toast") left.cups = n;
    if (kind === "cards") left.cards = true;
    const same =
      table &&
      people.length === table.people.length &&
      table.people.every((p) => keys.includes(p.key));
    const stays =
      ((kind === "talk" && !seat) ||
        kind === "comfort" ||
        kind === "close" ||
        kind === "introduce") &&
      same;
    if (!stays) {
      const seated: Table["kind"] | undefined = isSeated(kind)
        ? kind
        : kind === "close" || kind === "comfort" || kind === "introduce"
          ? "talk"
          : undefined;
      table = seated && people.length ? { ...at, kind: seated } : undefined;
    }
    evening.last = { day, kind, names: people.map((p) => p.name), ...(occasion && { occasion }) };
  }
  if (table) evening.table = table;
  else delete evening.table;
  if (Object.keys(left).length) evening.left = left;
  else delete evening.left;
  if (!evening.left && !evening.table && !evening.last) return leaveTable(next);
  return { ...next, evening };
}

export function resumeStep(table: Table): Cue {
  const { seat, occasion } = table;
  return {
    kind: table.kind,
    keys: table.people.map((p) => p.key),
    ...(seat && { seat }),
    ...(occasion && { occasion }),
  };
}
