import {
  BriefcaseBusiness,
  ContactRound,
  History,
  ScanLine,
  Radio,
  ShieldCheck,
  Star,
  Store,
} from "lucide-react";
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

export function layerGlyph(note: LayerNote) {
  if (note.personal === "history") return History;
  if (note.personal === "intel") return ScanLine;
  return layerIcons[note.layer];
}

export function layerColor(note: LayerNote, entry: Entry) {
  if (note.personal === "favorites") return "#ffdb71";
  return note.layer === "security" ? coverageOf(entry.district).color : undefined;
}
