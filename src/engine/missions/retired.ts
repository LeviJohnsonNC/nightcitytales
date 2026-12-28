/** The jobs the game used to have.
 *
 * None of them is offered or played any more. A campaign that was in one is let go of it
 * (`features/life/oldJob.ts`), and one that finished some still has them in its record, so
 * looking one up gives back its name and a page that says it is over, and nothing else. */
import type { Mission } from "../mission";

const OVER = "resolution";

export const retiredMission = (id: string, title: string): Mission => ({
  id,
  title,
  source: "An old job",
  retired: true,
  startBeatId: OVER,
  beats: [{ id: OVER, type: "resolution", title: "Over and done with", gmBrief: "", exits: [] }],
});

/** The written ones, by the name they went under. */
const WRITTEN: Record<string, string> = {
  "night-at-the-opera": "A Night at the Opera",
  warehouse_manifest: "The Warehouse Manifest",
  garage_holdout: "Garage Holdout",
  last_call_nightclub: "Last Call · The Undertow",
  last_call_warehouse: "Last Call · Pier Nine",
  last_call_garage: "Last Call · Redline Motors",
  last_call_intersection: "Last Call · Midnight Market",
  "battlefield-playtest": "Battlefield Playtest",
};

export function retiredFromId(id: string): Mission | null {
  const title = Object.hasOwn(WRITTEN, id) ? WRITTEN[id] : undefined;
  return title ? retiredMission(id, title) : null;
}
