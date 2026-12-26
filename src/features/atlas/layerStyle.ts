import { BriefcaseBusiness, ContactRound, Radio, ShieldCheck, Star, Store } from "lucide-react";
import type { Entry } from "./directory";
import type { LayerNote } from "./mapLayers";
import { coverageOf } from "./mapSecurity";

export const layerIcons = {
  street: Radio,
  contacts: ContactRound,
  security: ShieldCheck,
  business: Store,
  personal: Star,
  jobs: BriefcaseBusiness,
};

export const layerPrompts = {
  street: "Market, event or place",
  contacts: "Contact or haunt",
  security: "District, provider or gang",
  business: "Service, item or seller",
  personal: "Home, regular spot or promise",
  jobs: "Objective or location",
};

export function layerColor(note: LayerNote, entry: Entry) {
  return note.layer === "security" ? coverageOf(entry.district).color : undefined;
}
