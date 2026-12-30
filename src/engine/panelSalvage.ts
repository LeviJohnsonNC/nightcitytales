/** What Steve can make depends on a particular saved win. A receipt for one
 * of the panels from that fight uses up just that panel, even after a move. */
export const RECOVERED_EVENT = "panel_recovered";
export type Salvage = {
  encounterId: string;
  id: string;
  day: number;
  place: string;
  damage: number;
};
export const panelStory = (p: Salvage) =>
  `Day ${p.day} at ${p.place}. ${p.damage ? `Took ${p.damage} damage. Still has the scars.` : "Came through without a scratch."}`;

export function readPanel(raw: unknown): Salvage | undefined {
  const p = raw as Salvage | null;
  if (
    !p ||
    typeof p.encounterId !== "string" ||
    !p.encounterId ||
    typeof p.id !== "string" ||
    !/^last_stop_\d+$/.test(p.id) ||
    !Number.isSafeInteger(p.day) ||
    p.day < 1 ||
    typeof p.place !== "string" ||
    !p.place.trim() ||
    !Number.isSafeInteger(p.damage) ||
    p.damage < 0
  )
    return;
  const { encounterId, id, day, place, damage } = p;
  return { encounterId, id, day, place, damage };
}

export function waitingAtSteve(events: readonly { type: string; data?: unknown }[]): Salvage[] {
  const parts = new Map<string, Salvage>();
  const key = (p: Salvage) => p.encounterId + "/" + p.id;
  for (const event of events) {
    const data = event.data as { itemId?: string; panels?: unknown[]; panel?: unknown } | null;
    if (event.type === RECOVERED_EVENT && Array.isArray(data?.panels))
      for (const raw of data.panels) {
        const p = readPanel(raw);
        if (p) parts.set(key(p), p);
      }
    if (event.type === "purchase" && data?.itemId === "last_stop_table") {
      const p = readPanel(data.panel);
      if (p) parts.delete(key(p));
    }
  }
  return [...parts.values()];
}
