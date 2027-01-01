import {
  factsAbout,
  getVendor,
  isVendorId,
  LEDGER_EVENTS,
  openMatters,
  readShopSeenEventData,
} from "@/engine";
import {
  acquaintanceOf,
  betweenYou,
  introduced,
  knownAs,
  peopleRemember,
} from "@/features/campaign/people";
import {
  rapSheet,
  sourceFromCharacter,
  type RapAssociate,
} from "@/features/rapsheet/rapSheetModel";
import type { CampaignEvent, CampaignNpc } from "@/lib/backend";
import type { SheetFile } from "../living";

export function directory(file: SheetFile, events: CampaignEvent[]) {
  const live = file.live;
  const npcs = live?.npcs ?? [];
  const today = live?.campaign.day ?? 0;
  const people = peopleRemember({ memories: events, events: [], npcs, dead: live?.dead ?? [] });
  const matters = openMatters(people, today);
  function contact(face: RapAssociate, npc?: CampaignNpc) {
    const met = npc && acquaintanceOf(npc);
    return {
      ...face,
      id: npc?.id ?? face.relation,
      met: met ? introduced(met) : null,
      open: betweenYou(matters, npc, today),
      facts: npc ? factsAbout(people, knownAs(npc), 5) : [],
    };
  }
  const cast = rapSheet(live?.source ?? sourceFromCharacter(file.data)).associates;
  const contacts = cast.map((face) =>
    contact(
      face,
      npcs.find((npc) => npc.name === face.name && !acquaintanceOf(npc)),
    ),
  );
  for (const npc of npcs) {
    const met = acquaintanceOf(npc);
    if (!met) continue;
    // A chance acquaintance can share an atlas name without being that person.
    contacts.push(
      contact(
        {
          name: npc.name,
          relation: "Contact",
          image: null,
          tone: npc.status === "dead" ? "dead" : "neutral",
        },
        npc,
      ),
    );
  }
  const seen = new Map<string, number>();
  for (const event of events) {
    if (event.type !== LEDGER_EVENTS.shopSeen) continue;
    const row = readShopSeenEventData(event.data);
    if (row && isVendorId(row.vendorId)) seen.set(row.vendorId, row.day);
  }
  const suppliers = [...seen]
    .map(([id, day]) => ({ vendor: getVendor(id), day }))
    .sort((a, b) => b.day - a.day);
  return { contacts, matters, today, suppliers };
}
export type Contact = ReturnType<typeof directory>["contacts"][number];
