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
import { memoryNames, type MemoryKind, type Moment, type PlaceKnowledge } from "./personalMap";
import type { MapCampaign } from "./campaignAtlas";
import { needs, normalize, type Entry } from "./directory";
import { mapJobs } from "./mapJob";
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
  personal?: "favorites" | "history" | "intel";
  facts?: string[];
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
  for (const job of mapJobs(bundle))
    add(job.site, { layer: "jobs", title: job.title, detail: job.detail });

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

export const personalTabs = {
  stops: "My stops",
  favorites: "Favorites",
  history: "History",
  intel: "Intel",
};
export type PersonalTab = keyof typeof personalTabs;
export type PersonalSelection = {
  tab: PersonalTab;
  favorites: ReadonlySet<string>;
  knowledge: ReadonlyMap<string, PlaceKnowledge>;
  history: ReadonlyMap<string, Moment[]>;
  topic: MemoryKind | null;
};

/** A personal tab changes only the Personal layer. Keep the other active
 * layers intact and do not promote past events to live reports. */
function personalRows(index: LayerIndex, p: PersonalSelection) {
  const addresses = new Map(index.addresses);
  if (p.tab !== "stops") {
    for (const [key, rows] of addresses)
      addresses.set(
        key,
        rows.filter((r) => r.layer !== "personal"),
      );
  }
  function mark(key: string, title: string, detail: string, facts: string[] = []) {
    addresses.set(key, [
      {
        layer: "personal",
        title,
        detail,
        facts,
        personal: p.tab === "stops" ? "favorites" : p.tab,
      },
      ...(addresses.get(key) ?? []),
    ]);
  }
  if (p.tab === "stops" || p.tab === "favorites") {
    for (const key of p.favorites) mark(key, "Favorite", "");
  } else if (p.tab === "intel") {
    for (const [key, info] of p.knowledge) {
      const visits = info.visits;
      mark(
        key,
        visits ? visits + (visits === 1 ? " visit" : " visits") : "Local Expert",
        info.known.length + " known " + (info.known.length === 1 ? "detail" : "details"),
        info.known,
      );
    }
  } else {
    for (const [key, all] of p.history) {
      const moments = p.topic ? all.filter((m) => m.kind === p.topic) : all;
      const first = moments[0];
      if (!first) continue;
      const label =
        first.day === null
          ? memoryNames[first.kind]
          : "Day " + first.day + " · " + memoryNames[first.kind];
      mark(
        key,
        label,
        first.title,
        moments.map((m) =>
          [m.day === null ? null : "Day " + m.day, memoryNames[m.kind], m.title, m.detail]
            .filter(Boolean)
            .join(" · "),
        ),
      );
    }
  }
  return {
    addresses,
    unplaced:
      p.tab === "stops" ? index.unplaced : index.unplaced.filter((n) => n.layer !== "personal"),
  };
}

/** Preserve a single clickable destination even when several layers agree.
 * Readable facts are searchable only while their layer is in use. */
export function activeLayers(
  base: LayerIndex,
  active: Layer[],
  area: Coverage | null = null,
  personal?: PersonalSelection,
) {
  const index = active.includes("personal") && personal ? personalRows(base, personal) : base;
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
          .map(({ title, detail, stock, facts }) =>
            [title, detail, ...(facts ?? []), ...(stock ?? [])].join(" "),
          )
          .join(" "),
      ),
    );
  }
  return {
    active,
    area,
    personal: active.includes("personal") ? personal : undefined,
    notes,
    terms,
    unplaced: index.unplaced.filter((row) => active.includes(row.layer)),
  };
}
export type ActiveLayers = ReturnType<typeof activeLayers>;
