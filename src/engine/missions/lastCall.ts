export const LAST_CALL_CREW = [
  { id: "shift_ren", name: "Ren Seo" },
  { id: "shift_kit", name: "Kit Flores" },
  { id: "shift_val", name: "Val Reed" },
] as const;

/** Two agreed pickup points per venue. Other doors do not have a ride waiting. */
export const LAST_CALL_SITES = [
  {
    recipe: "nightclub",
    name: "The Undertow",
    venue: "Nightclub",
    station: "DJ booth",
    routine:
      "Normally the DJ calls the crew after the last set. Tonight the music stopped mid-set. Use the club PA at the booth for a false call or the crew channel for a real one.",
    channel: "club PA",
    page: "The owner wants the floor cleared. Cars are waiting.",
    playback: "Loop the house mic’s two-note stage call.",
    fixture: "performance",
    exits: ["Front door", "Stage door"],
    call: "The music cut out halfway through Ren’s set. Now the crew can hear someone kicking in the green room door.",
    hint: "The whole floor feeds into narrow doors. Keep clear of the one you call.",
  },
  {
    recipe: "warehouse",
    name: "Pier Nine",
    venue: "Warehouse",
    station: "Dispatch desk",
    routine:
      "Dispatch calls the last shuttle over the yard intercom. Tonight the crew are scattered between the racks. The loading dock has a wide pickup zone.",
    channel: "yard intercom",
    page: "Last shuttle of the night. All hands aboard.",
    playback: "Patch the dispatch chime into the yard speakers.",
    fixture: "reception",
    exits: ["Receiving", "Loading dock"],
    call: "Val’s last message was a recording of boots between the racks. The night crew are separated and the loading dock is wide open.",
    hint: "One truck is at Receiving. The other can take the crew across the full width of the loading dock.",
  },
  {
    recipe: "garage",
    name: "Redline Motors",
    venue: "Garage",
    station: "Shop bench",
    routine:
      "At closing, the service bell brings the shift to the bench and the driver checks in for the keys. Tonight the collectors have locked the shift inside. A familiar pickup tone could draw attention away from the real exit.",
    access:
      "Kit has the customer’s keys. There’s no confirmed spare. Neither pickup requires the keys, so the crew can leave with them.",
    channel: "service PA",
    page: "Driver’s here for the keys. Bring the whole shift.",
    playback: "Replay a service bell and the pickup tone.",
    fixture: "workbench",
    exits: ["Reception", "Vehicle bay"],
    call: "Kit still has the keys to a customer’s ride. The people who came for it have locked the shift in with them.",
    hint: "The parked cars break sightlines. A route through the vehicle bay may save a long walk around the shop.",
  },
  {
    recipe: "intersection",
    name: "Midnight Market",
    venue: "Street",
    station: "Vendor relay",
    routine:
      "The stallholders normally wait for the loudspeaker call before packing into the vans. Tonight the block emptied early. The two vans can take separate groups.",
    channel: "market loudspeakers",
    page: "Night crew, your van is leaving. Get aboard.",
    playback: "Loop the van’s arrival signal over the stalls.",
    fixture: "vendor",
    exits: ["West pickup", "East pickup"],
    call: "The night market emptied in a minute. Three stallholders are still out there. Two vans are waiting on opposite ends of the block.",
    hint: "The street has room to split up. Check who has to cross open ground to reach each van.",
  },
] as const;

export type LastCallSite = (typeof LAST_CALL_SITES)[number];
export const lastCallId = (site: LastCallSite) => "last_call_" + site.recipe;
export const lastCallSite = (id?: string | null) =>
  LAST_CALL_SITES.find((site) => lastCallId(site) === id);
