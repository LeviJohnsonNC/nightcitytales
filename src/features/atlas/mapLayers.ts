import { resolvePosition } from "@/engine/geography";
import type { HauntPerson } from "@/engine/haunts";
import { activeHold, heldBalance } from "@/engine/merchantTies";
import { matterLine, openMatters } from "@/engine/memories";
import { regularOf } from "@/engine/placeIntel";
import { tagsOf } from "@/engine/places";
import { staplesFor } from "@/engine/shopStock";
import { shopsAt } from "@/engine/vendors";
import { peopleRemember } from "@/features/campaign/people";
import { localExpertIn } from "@/features/play/playModel";
import type { MapCampaign } from "./campaignAtlas";
import { needs, normalize, type Entry } from "./directory";
import { mapJob } from "./mapJob";
import { districtSecurity, type Coverage } from "./mapSecurity";

export const layerNames = {
  street: "Street life",
  contacts: "Contacts",
  security: "Security",
  business: "Business",
  personal: "Personal",
  jobs: "Jobs",
};
export type Layer = keyof typeof layerNames;
export const layers = Object.keys(layerNames) as Layer[];

export type LayerNote = {
  layer: Layer;
  title: string;
  detail?: string;
  stock?: string[];
};
export type LayerIndex = {
  addresses: Map<string, LayerNote[]>;
  unplaced: LayerNote[];
};

const supply = {
  ammunition: "Ammo",
  weapon: "Weapons",
  armor: "Armor",
  gear: "Gear",
  home: "Furniture",
  cyberware: "Cyberware",
  fashion: "Fashion",
};

/** Read-only annotations. Never evaluate presence, roll stock or enumerate
 * situations here. Only the already budgeted signals describe live activity. */
export function mapLayers(
  bundle: MapCampaign,
  entries: Map<string, Entry>,
  people: HauntPerson[],
): LayerIndex {
  const { campaign, character, places, events, npcs, memories, dead } = bundle;
  const addresses = new Map<string, LayerNote[]>();
  const unplaced: LayerNote[] = [];
  function add(key: string | null, note: LayerNote) {
    if (!key || !entries.has(key)) {
      unplaced.push(note);
      return;
    }
    const list = addresses.get(key) ?? [];
    list.push(note);
    addresses.set(key, list);
  }
  const job = mapJob(bundle);
  if (job) add(job.site, { layer: "jobs", title: job.title, detail: job.detail });

  // Memories say where the conversation took place. They do not put the
  // other party there now, nor tell us where an appointment will be.
  if (memories && dead) {
    const remembered = peopleRemember({ memories, events, npcs, dead });
    for (const matter of openMatters(remembered, campaign.day)) {
      const at = resolvePosition(matter.at);
      const key = at?.placeKey ?? at?.districtKey ?? null;
      const due = matter.due === undefined ? "" : " · Due day " + matter.due;
      add(key, {
        layer: "personal",
        title: matterLine(matter),
        detail: (key ? "Discussed here" : "Open matter") + due,
      });
    }
  }

  const hold = activeHold(events, campaign.day);
  for (const entry of entries.values()) {
    const { key, district, signal, isDistrict, closed } = entry;
    if (entry.home) add(key, { layer: "personal", title: "Home" });
    if (isDistrict) {
      add(key, {
        layer: "security",
        ...districtSecurity(district, places, localExpertIn(character, district.key)),
      });
      continue;
    }

    // A district entry can echo its venue's signal. Only index the source.
    if (signal)
      add(key, {
        layer: signal.kind === "person" ? "contacts" : "street",
        title: signal.label,
        detail: signal.kind === "person" ? "Reported now" : "City signal",
      });
    if (places[key]?.visits && tagsOf(key).some((tag) => regularOf(tag, places) === key)) {
      add(key, {
        layer: "personal",
        title: "You're a regular",
        detail: places[key].visits + " visits",
      });
    }

    const sellers = shopsAt(key);
    for (const vendor of sellers) {
      if (hold?.vendorId === vendor.id) {
        const note = {
          title: "On hold · " + hold.name,
          detail: heldBalance(hold) + "eb left to pay · Through day " + hold.until,
        };
        add(key, { layer: "personal", ...note });
        if (!closed) add(key, { layer: "business", ...note });
      }
      if (!closed)
        add(key, {
          layer: "business",
          title: vendor.deals.map((kind) => supply[kind]).join(" · "),
          detail: vendor.label,
          stock: staplesFor(vendor).map((i) => i.name),
        });
    }
    if (closed) continue;
    const services = entry.services
      .filter(
        (id) =>
          !(id === "lodging" && entry.home) &&
          !(sellers.length && (id === "ammo" || id === "armor")),
      )
      .map((id) => needs[id]);
    if (services.length)
      add(key, {
        layer: "business",
        title: entry.practice
          ? "Your ripperdoc"
          : entry.clinic
            ? "Stackside Clinic"
            : services.join(" · "),
        detail: entry.practice ? "Cyberware installations" : entry.clinic ? "Medical" : "",
      });
  }
  for (const person of people) {
    for (const key of person.haunts) {
      const entry = entries.get(key);
      const practice = person.role === "ripperdoc" && entry?.practice;
      if (!entry || entry.closed || (!entry.known && !practice)) continue;
      if (entry.signal?.source === "person:" + person.name) continue;
      add(key, {
        layer: "contacts",
        title: person.name,
        detail: practice ? "Ripperdoc practice" : "Regular haunt",
      });
    }
  }
  return { addresses, unplaced };
}

/** Preserve a single clickable destination even when several layers agree.
 * Readable facts are searchable only while their layer is in use. */
export function activeLayers(index: LayerIndex, active: Layer[], area: Coverage | null = null) {
  const notes = new Map<string, LayerNote[]>();
  const terms = new Map<string, string>();
  for (const [key, rows] of index.addresses) {
    const visible = rows
      .filter((row) => active.includes(row.layer))
      .sort((a, b) => active.indexOf(a.layer) - active.indexOf(b.layer))
      // A hold belongs to both Business and Personal. Show its balance once.
      .filter(
        (note, i, list) =>
          i ===
          list.findIndex(
            (n) => n.title === note.title && n.detail === note.detail && n.stock === note.stock,
          ),
      );
    if (!visible.length) continue;
    notes.set(key, visible);
    terms.set(
      key,
      normalize(
        visible
          .map(({ title, detail, stock }) => [title, detail, ...(stock ?? [])].join(" "))
          .join(" "),
      ),
    );
  }
  return {
    active,
    area,
    notes,
    terms,
    unplaced: index.unplaced.filter((row) => active.includes(row.layer)),
  };
}
export type ActiveLayers = ReturnType<typeof activeLayers>;
