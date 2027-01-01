import type { ReactNode } from "react";
import { getCyberware, type CatalogCyberware } from "@/engine/catalog";
import { BODY_PARTS, partOf, type BodyPart } from "@/engine/firstChrome";
import type { Placement } from "@/engine/likeness";
import type { CyberwarePreview, FittingRoom } from "@/engine/cyberwarePreview";
import type { CyberwareInstallPlan } from "@/engine/cyberwareInstall";
import type { GameClock } from "@/engine/campaign";
import type { RipperdocQuote } from "@/features/life/useRipperdoc";
import { foundationSide } from "@/features/likeness/chrome";
import type { Pin } from "./pin";

/** An existing mount is identified by its row. A missing mount may have
 * compatible alternatives, so keep the chosen catalog entry until fitted. */
export type Choice = { itemId: string; foundationId?: string; foundationKind?: string };
export type Person = {
  name: string;
  placement: Placement;
  day?: number;
  maximum?: number | null;
  emp?: number | null;
};

type Shared = {
  room: FittingRoom;
  who: Person;
  initial: Choice;
  leave: () => void;
};
export type Creation = Shared & {
  mode: "creation";
  onPart: (part: BodyPart) => void;
  put: (choice: Choice) => string | null;
  remove: (id: string) => void;
};
export type Sheet = Shared & {
  mode: "sheet";
  pin: Pin;
  inspect: (id: string) => void;
  photo: ReactNode;
};
export type Clinic = Shared & {
  mode: "life";
  pin: Pin;
  clock: GameClock;
  practice: string;
  doctor: string;
  here: boolean;
  passesHook: boolean;
  busy: boolean;
  quote: (choice: Choice) => RipperdocQuote;
  install: (choice: Choice, success: (plan: CyberwareInstallPlan) => void) => void;
  message: string | null;
  failed: boolean;
  clearMessage: () => void;
  directions?: ReactNode;
};
export type StudioProps = Creation | Sheet | Clinic;

export const price = (amount: number) => amount.toLocaleString("en-US") + " eb";
export const days = (n: number) => (n === 1 ? "1 day" : n + " days");
export const range = (a: number, b: number) => (a === b ? String(a) : a + "–" + b);
export const pct = (n: number) =>
  n > 0 && n < 0.01
    ? "<1%"
    : n < 1 && n > 0.99
      ? ">99%"
      : Intl.NumberFormat("en-US", {
          style: "percent",
          maximumFractionDigits: 0,
        }).format(n);
export const partName = (part: BodyPart) => BODY_PARTS.find((p) => p.id === part)!.name;
export const imagePath = (name: string) => "/images/sheet/chrome/" + name + ".webp";
export const selectedBase = (c: Choice) => (c.foundationId ? [c.foundationId] : []);
export const itemName = (id: string) => getCyberware(id).name;
export const countName = (item: CatalogCyberware, count: number) =>
  count > 1 ? `${count} × ${item.name}` : item.name;
export function dosage(plan: CyberwarePreview) {
  return (
    plan.steps
      .map((s) =>
        s.item.humanityLossDice
          ? (s.quantity > 1 ? s.quantity + " × " : "") + s.item.humanityLossDice
          : null,
      )
      .filter(Boolean)
      .join(" + ") || "0"
  );
}

// An opening spread for each body area. The full catalog is always reachable.
const spreads: Record<BodyPart, string[]> = {
  mind: ["chipware_socket", "interface_plugs", "braindance_recorder", "kerenzikov"],
  eyes: ["virtuality", "low_light_infrared_uv", "image_enhance", "anti_dazzle"],
  ears: ["amplified_hearing", "audio_recorder", "internal_agent", "voice_stress_analyzer"],
  arms: ["popup_ranged", "wolvers", "cyberarm_cyberdeck", "grapple_hand"],
  legs: ["jump_booster", "skate_foot", "grip_foot", "talon_foot"],
  skin: ["skinwatch", "techhair", "light_tattoo", "subdermal_armor"],
  inside: ["grafted_muscle_bone_lace", "enhanced_antibodies", "toxin_binders", "gills"],
};
export function firstChoice(part: BodyPart, foundationId?: string): Choice {
  return { itemId: spreads[part][0]!, ...(foundationId && { foundationId }) };
}

export function spreadFor(itemId: string, catalog: CatalogCyberware[]) {
  const part = partOf(itemId);
  const ids = catalog.filter((c) => partOf(c.id) === part).map((c) => c.id);
  const group = [...new Set([...spreads[part].filter((id) => ids.includes(id)), ...ids])];
  const offset = Math.floor(group.indexOf(itemId) / 4) * 4;
  return {
    items: group.slice(offset, offset + 4),
    before: group[offset > 0 ? offset - 4 : Math.floor((group.length - 1) / 4) * 4]!,
    after: group[offset + 4] ?? group[0]!,
    multiple: group.length > 4,
  };
}

export type Strip = CyberwarePreview["strips"][number];

export function sideOf(plan: CyberwarePreview, base: Strip, who: Person) {
  return foundationSide(
    base.itemId,
    plan.strips.filter((s) => s.itemId === base.itemId).indexOf(base),
    who.placement,
  );
}

export function baseName(plan: CyberwarePreview, base: Strip, who: Person) {
  const side = sideOf(plan, base, who);
  const name = itemName(base.itemId);
  if (side) return (side === "left" ? "Left " : "Right ") + name;
  const mounts = plan.strips.filter((s) => s.itemId === base.itemId);
  return mounts.length > 1 ? name + " " + (mounts.indexOf(base) + 1) : name;
}

/** Name the missing piece and distinguish a second eye from a whole pair. */
export function needsText(plan: CyberwarePreview) {
  const first = plan.breakdown[0]!;
  if (first.item.id === "cybereye" && plan.procedure.quantity > 1)
    return first.quantity > 1 ? "Needs two Cybereyes" : "Needs a second eye";
  return "Needs " + countName(first.item, first.quantity);
}

export function riskText(forecast: import("@/engine/humanityForecast").HumanityForecast) {
  if (forecast.riskChance) return pct(forecast.riskChance) + " chance of cyberpsychosis";
  if (forecast.empChance)
    return (
      pct(forecast.empChance) +
      " chance of losing " +
      (forecast.empLost === 1 ? "1 Empathy" : "Empathy")
    );
  return "No Empathy drop";
}
