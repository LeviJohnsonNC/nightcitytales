import {
  activeHold,
  heldBalance,
  holdDeposit,
  holdPlacedEventData,
  HOLD_PLACED_EVENT,
} from "@/engine/merchantTies";
import { canAfford } from "@/engine/downtime";
import { type Card, type Room, menus } from "../menu";
import type { Plan } from "./plan";
import { haggleOption, pitches, type Visit } from "./haggle";

// Capabilities describe the actual option. They cannot be filled by the model.
export type Capability = {
  card: Card;
  purpose: Plan["purpose"];
  subject: string;
  methods: readonly Plan["method"][];
  place: Plan["place"];
  broadcast: boolean;
  price: number;
};
type Reservation = {
  day: number;
  cash: number;
  seller: "mara" | "ivo";
  events: readonly { type: string; data?: unknown }[];
};
export type Counter = Reservation | Visit;
// Additional, opt-in Life fixture only. The player is at this counter with
// one held item on the shelf. The fixture never enters the archived menus.
export function counterFixture(): Reservation {
  return {
    seller: "mara",
    day: 5,
    cash: 120,
    events: [
      {
        type: HOLD_PLACED_EVENT,
        data: holdPlacedEventData({
          vendorId: "mara",
          vendorLabel: "Mara Soto",
          kind: "street",
          itemId: "case",
          name: "tool case",
          price: 120,
          deposit: holdDeposit(120),
          day: 4,
        }),
      },
    ],
  };
}

function collection(counter: Reservation): Capability {
  const hold = activeHold(counter.events, counter.day);
  const price = hold ? heldBalance(hold) : 0;
  const reason = !hold
    ? "There is no active reservation."
    : hold.vendorId !== counter.seller
      ? "The reservation is at another counter."
      : !canAfford(counter.cash, price)
        ? "You cannot cover the remaining " + price + " eb."
        : undefined;
  return {
    subject: counter.seller,
    price,
    purpose: "collect",
    methods: ["none", "deal"],
    place: "here",
    broadcast: false,
    card: {
      id: "collect",
      access: reason ? "blocked" : "now",
      cost: 0,
      route: "counter",
      effect: hold
        ? "You pay " + price + " eb and take the " + hold.name + " yourself. The hold ends."
        : "",
      ...(reason ? { reason } : {}),
    },
  };
}

export function optionIds(room: Room, purpose: Plan["purpose"], counter?: Counter): string[] {
  if (room === "life" && counter && "vendorId" in counter) return [...pitches];
  const ids = menus[room].map((c) => c.id);
  if (room === "life" && counter && purpose === "collect") ids.push("collect");
  return ids;
}

export function capability(
  room: Room,
  id: string | null,
  counter?: Counter,
): Capability | undefined {
  if (room === "life" && counter) {
    if ("vendorId" in counter) return haggleOption(counter, id);
    if (id === "collect") return collection(counter);
    // This counter's current hold is the only source for these facts.
    const h = activeHold(counter.events, counter.day);
    if (!h || (id !== "expiry" && id !== "deposit" && id !== "balance")) return;
    const effect =
      id === "expiry"
        ? "Held through day " + h.until + "."
        : id === "deposit"
          ? "You paid a deposit of " + h.deposit + " eb."
          : "You owe " + heldBalance(h) + " eb.";
    return {
      purpose: id,
      subject: "none",
      methods: ["ledger", "none"],
      place: "none",
      broadcast: false,
      price: 0,
      card: { id, effect, access: "fact" },
    };
  }
  const card = menus[room].find((c) => c.id === id);
  if (!card) return;
  const [family, who = "none"] = card.id.split(".");
  const describe = (
    purpose: Plan["purpose"],
    methods: Capability["methods"],
    subject = who,
    place: Plan["place"] = "none",
    broadcast = false,
  ): Capability => ({ card, purpose, methods, subject, place, broadcast, price: 0 });
  switch (family) {
    case "observe":
      return describe("read", ["silent"]);
    case "probe":
      return describe("read", ["cue"]);
    case "stall":
      return describe("delay", ["acting", "none"], who, "here");
    case "talk":
      return describe("delay", ["questions", "none"]);
    case "pause":
      return describe("pause", ["deal", "questions", "none"]);
    case "space":
      return describe("space", ["deal", "questions", "none"]);
    case "page":
      return describe("lure", ["page"], "both", who === "staff" ? "staff" : "reception", true);
    case "voice":
    case "recording":
      return describe("lure", [family], "raider_one", who === "0" ? "reception" : "bay", true);
    case "health":
      return describe("health", ["silent", "map", "none"]);
    case "door":
    case "desk":
      return describe(family, ["map", "none"]);
    case "exposure":
      return describe("exposure", ["map", "none"], "crew", "reception");
    case "balance":
    case "expiry":
    case "deposit":
      return describe(family, ["ledger", "none"]);
    default:
      return;
  }
}
