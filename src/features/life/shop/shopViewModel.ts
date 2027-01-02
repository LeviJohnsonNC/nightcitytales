/**
 * The Counter, as data: how a seller's shelf is laid out on screen.
 *
 * Every rule about what is on the shelf lives in the engine and in
 * `features/campaign/shopping.ts`; this only sorts what they decided into the
 * places the eye goes — the finds on the counter, the shop's own line, the
 * shelves behind, the back room — and says in a word what each thing's state
 * is. Pure, so the layout is tested without a browser.
 */
import {
  catalogItem,
  type Hold,
  getArmor,
  getWeapon,
  ammoPerPrice,
  ammoForms,
  type AmmoForm,
  gadgetTags,
  PIECES_FOR_BACK,
  readGadget,
  type Vendor,
} from "@/engine";
import { goodOf, piecesAt, type Space } from "@/engine/homeRoom";
import { PLACE_DOSSIERS } from "@/features/atlas/placeDossiers";
import { USE } from "@/features/home/homeWords";
import { compareLoadout } from "@/engine/skirmish/lane";
import type { ShopController } from "../useShop";
import type { StockedItem } from "@/features/campaign/shopping";

export type CounterSections = {
  /** This week's finds, anything sold back, and the thing held for you: the counter itself. */
  counter: StockedItem[];
  /** What the shop always carries: its line. */
  line: StockedItem[];
  /** Everything else, by kind, in the order the seller deals in them. */
  shelves: { kind: string; items: StockedItem[] }[];
  /** What came out of the back for somebody they know. Empty for a stranger. */
  backRoom: StockedItem[];
};

function shelfRank(item: StockedItem): number {
  if (!item.available) return 2;
  return item.layer === "unusual" ? 0 : 1;
}

/** Lay a shelf out. `deals` is the seller's kinds, in their order. */
export function counterSections(
  shelf: readonly StockedItem[],
  deals: readonly string[],
): CounterSections {
  const counter = shelf.filter(
    (i) => i.layer === "find" || i.layer === "local" || i.layer === "piece" || i.key === "held",
  );
  const onCounter = new Set(counter.map((i) => `${i.kind}:${i.itemId}`));
  const rest = shelf.filter((i) => !onCounter.has(`${i.kind}:${i.itemId}`));
  // Held first, then what was set aside for you, then the rest, dearest first.
  const rank = (i: StockedItem) => (i.key === "held" ? 0 : i.forYou ? 1 : 2);
  return {
    counter: [...counter].sort((a, b) => rank(a) - rank(b) || b.price - a.price),
    line: rest.filter((i) => i.layer === "line"),
    backRoom: rest.filter((i) => i.layer === "back_room"),
    shelves: deals
      .map((kind) => ({
        kind,
        // What came in this week first, then the everyday stock, then what is
        // out: a long shelf is previewed from the top, and the top should be
        // the part worth reading.
        items: rest
          .filter((i) => i.kind === kind && (i.layer === "staple" || i.layer === "unusual"))
          .sort((a, b) => shelfRank(a) - shelfRank(b) || a.price - b.price),
      }))
      .filter((s) => s.items.length > 0),
  };
}

/** What a kind is called on a shelf label. */
export const SHELF_LABELS: Record<string, string> = {
  weapon: "Weapons",
  armor: "Armor",
  ammunition: "Ammunition",
  gear: "Kit",
  home: "For the home",
};

export type StockMark = {
  /** One word or two for the tag. */
  text: string;
  /** How it should read: in, low, gone, or one of the seller's own. */
  tone: "in" | "low" | "gone" | "theirs" | "hot" | "held";
  /** The longer reason, for a tooltip or the detail. */
  title: string;
};

/** What a row says about its stock, in a word. Null for staple stock, which is simply there. */
export function stockMark(item: StockedItem): StockMark | null {
  switch (item.key) {
    case "conversion":
      return {
        text: "Your panel",
        tone: "held",
        title: "Made to order from the panel you brought back.",
      };
    case "special":
      return { text: "One in the shop", title: "Only here, while it lasts.", tone: "theirs" };
    case "fixture":
      return { text: "On the floor", title: "Regular stock at the Shed.", tone: "in" };
    case "ordinary":
      return null;
    case "line":
      return {
        text: `${item.left} this week`,
        tone: "theirs",
        title: "What this shop is for: always carried, a few a week.",
      };
    case "back_room":
      return {
        text: "from the back",
        tone: "theirs",
        title: "Brought out because this place has taken to you.",
      };
    case "reach":
      return {
        text: "on reach",
        tone: "theirs",
        title: "Inside your Operator Reach: you can always source this.",
      };
    case "piece":
      return {
        text: "only one",
        tone: "theirs",
        title: "One of it, out this week. Something else will be standing here next week.",
      };
    case "in":
      return { text: `${item.left} in`, tone: "in", title: "This week's stock roll came up in." };
    case "last_one":
      return {
        text: "last one",
        tone: "low",
        title: "One left, and they know it: the price does not move.",
      };
    case "out":
      return {
        text: "out",
        tone: "gone",
        title: "This week's roll came up empty. It will not change until they restock.",
      };
    case "sold_out":
      if (item.kind === "home")
        return { text: "yours", tone: "held", title: "It's at home, or on its way there." };
      return {
        text: "cleared out",
        tone: "gone",
        title: "You bought everything they had of this this week.",
      };
    case "held":
      return {
        text: "held for you",
        tone: "held",
        title: "Held at the price on the day; the deposit comes off at the till.",
      };
    case "resold":
      return {
        text: "yours, once",
        tone: "theirs",
        title: "The one you sold them. Still here, at their price.",
      };
    case "find": {
      const hot = readGadget(item.itemId)?.provenance?.kind === "hot";
      return hot
        ? { text: "hot", tone: "hot", title: "Cheap for a reason. Somebody wants it back." }
        : {
            text: "a find",
            tone: "theirs",
            title: "Turned up this week. One of it, gone once bought.",
          };
    }
  }
}

/**
 * Pips for a counted stock: how many are left out of what a week brings.
 * Null where nothing is counted (staples, reach).
 */
export function stockPips(item: StockedItem): { filled: number; total: number } | null {
  if (item.left === null) return null;
  const total = item.key === "last_one" ? 1 : Math.max(item.left, 1);
  return {
    filled: item.available ? item.left : 0,
    total: item.available ? total : Math.max(total, 1),
  };
}

export type FindCard = {
  /** "Quiet · One use". */
  tags: string;
  /** What the engine guarantees, in the contract's own words. */
  contract: string;
  /** What it physically is. */
  what: string;
  /** Where it came from, when the engine recorded it. */
  origin: string | null;
  quirk: string;
  hot: boolean;
};

/** A find's card copy, split the way the screen splits it: what it does, and what it is. */
export function findCard(itemId: string): FindCard | null {
  const gadget = readGadget(itemId);
  if (!gadget) return null;
  return {
    tags: gadgetTags(gadget),
    contract: gadget.contract,
    what: gadget.what,
    origin: gadget.origin,
    quirk: gadget.quirk,
    hot: gadget.provenance?.kind === "hot",
  };
}

export type PieceCard = {
  /** "1.7 × 0.8 m, 1.1 m high". */
  size: string;
  line: string;
  /** What can be done with it at home, or null for something only to look at. */
  does: string | null;
};
/** What a counter says of a piece of furniture. */
export function pieceCard(itemId: string): PieceCard | null {
  const good = goodOf(itemId);
  if (!good) return null;
  const [wide, deep, high] = good.size;
  const uses = (good.uses ?? []).map((use) => USE[use]);
  if (good.light) uses.push("Turn it on");
  return {
    size:
      good.on === "wall"
        ? `${wide} × ${high} m, on a wall`
        : `${wide} × ${deep} m, ${high} m ${good.on === "ceiling" ? "down from the ceiling" : "high"}`,
    line: good.line,
    does: [...new Set(uses)].join(" · ") || null,
  };
}
/** Whether it would go at home, for whoever is about to pay for it. */
export const SPACE: Record<Space, string> = {
  fits: "There's room for it at home.",
  crowded: "It goes at home if you move something.",
  too_big: "It won't go anywhere in the home you have now. It would stay in its box.",
};
/** What it takes to be shown the best thing a furniture shop has. */
export function backRoomAsk(have: number): string {
  const more = PIECES_FOR_BACK - have;
  const so = have ? `You have ${have}. ` : "";
  return `The best thing they have. ${so}Take ${more} ${have ? "more" : "pieces"} of theirs home and they'll show you.`;
}

/** "restocks tomorrow" / "restocks in 4 days". */
export function restockLine(days: number | null): string | null {
  if (days === null) return null;
  return days === 1 ? "restocks tomorrow" : `restocks in ${days} days`;
}

/** Only the visible shelf. A tag can narrow a query, never reveal a hidden line. */
export function shelfMatches(shelf: readonly StockedItem[], item: string) {
  const tokens = (value: string) =>
    value
      .toLowerCase()
      .match(/[a-z0-9]+/g)
      ?.map((w) =>
        w === "ammo" ? "ammunition" : w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w,
      );
  // The visible stock tag can disambiguate a shelf label. It is not
  // part of the product name, and must still match the row today.
  const tagged = /\s+(?:marked|labelled|labeled|tagged) ["“]?last one["”]?$/i.exec(item);
  const name = tagged ? item.slice(0, tagged.index) : item;
  const amount = /(?:^|\s)(\d{1,6}|fifty)\s*(?:eb|eddies)\b/i.exec(name);
  const cap = amount ? (amount[1]!.toLowerCase() === "fifty" ? 50 : Number(amount[1])) : Infinity;
  const term = amount ? name.replace(amount[0], " ") : name;
  const words = tokens(
    term.replace(/^(?:(?:a|some|any|the) )?(?:bottles?|boxes?|packs?|cans?) of /i, ""),
  );
  const pin = /\b(pin|pins|pinned|pinning|suppression)\b/i.test(term);
  const help = /\b(friend|them|ally|partner|companion|mate)\b/i.test(term);
  const matches = shelf.filter((row) => {
    if ((tagged && row.key !== "last_one") || row.price > cap) return false;
    if (pin)
      return (
        row.available &&
        (row.itemId === "rabbit" ||
          row.itemId === "smoke_ammo" ||
          (!help && row.itemId === "grapple_gun"))
      );
    if (!words?.length) return !!amount;
    const extra =
      row.kind === "home"
        ? "furniture " + goodOf(row.itemId)?.cat
        : row.itemId === "last_stop"
          ? "cover panel barricade"
          : row.itemId === "rabbit"
            ? "decoy crawler"
            : row.kind === "gear"
              ? "kit"
              : row.kind === "weapon"
                ? "gun"
                : "";
    const label = tokens([row.kind, row.name, extra].join(" ")) ?? [];
    return words.every(
      (word) =>
        label.includes(word) || (word.length >= 3 && label.some((token) => token.startsWith(word))),
    );
  });
  return matches.sort(
    (a, b) =>
      Number(b.available) - Number(a.available) ||
      Number(b.itemId === "rabbit" && pin) - Number(a.itemId === "rabbit" && pin),
  );
}

export function shelfAnswer(shelf: readonly StockedItem[], item: string) {
  const matches = shelfMatches(shelf, item);
  const here = matches.filter((row) => row.available);
  if (!here.length)
    return matches.length
      ? "Listed here but unavailable · " + item
      : "No visible shelf match for “" + item + "”.";
  const names = here.slice(0, 4).map((row) => row.name + " · " + row.price + " eb");
  return "On this shelf · " + names.join(", ") + (here.length > names.length ? " and more" : "");
}

export function laneFor(shop: ShopController, itemId: string) {
  const score = shop.attackWith?.(itemId);
  return score && shop.kit ? compareLoadout(shop.kit, itemId, score.total) : null;
}

export function demoName(item: StockedItem, shop: ShopController) {
  if (item.kind === "home" && shop.room) return "See at home";
  if (item.kind === "weapon" && shop.vendor.range && laneFor(shop, item.itemId))
    return "Try on range";
  if (item.itemId === "rabbit") return "Run it";
  if (item.itemId === "last_stop") return "Brace it";
  return null;
}

export function featured(shelf: readonly StockedItem[], fromLead?: string) {
  const available = shelf.filter((i) => i.available);
  return (
    // Someone who crossed town and tapped See should land on that product,
    // even with a different pickup or pricier requested item waiting here.
    available.find((i) => i.itemId === fromLead) ??
    available.find((i) => i.pickup) ??
    available.find((i) => i.panel) ??
    available.find((i) => i.forYou && i.key === "special") ??
    available.find((i) => i.forYou && i.layer === "find") ??
    available.find((i) => i.forYou) ??
    available.find((i) => i.key === "special") ??
    available.find((i) => i.key === "fixture") ??
    available.find((i) => i.layer === "find") ??
    available.find((i) => i.itemId === "dock") ??
    available.find((i) => i.layer === "piece") ??
    available.find((i) => i.layer === "line") ??
    available.find((i) => i.key === "back_room") ??
    available.find((i) => i.kind === "ammunition") ??
    available[0]
  );
}

export function counterFeature(shop: ShopController, fromLead?: string) {
  const { vendor, shelf } = shop;
  const usual = featured(
    shelf.filter(
      (item) =>
        vendor.id !== "street@k3" ||
        item.kind !== "home" ||
        item.pickup ||
        item.itemId === fromLead,
    ),
    fromLead,
  );
  if (
    !vendor.place ||
    (fromLead && usual?.itemId === fromLead) ||
    usual?.pickup ||
    usual?.forYou ||
    (usual?.layer === "local" && (usual.kind !== "home" || shop.furniture)) ||
    usual?.layer === "find" ||
    usual?.panel
  )
    return usual;

  const kind = vendor.deals.includes("weapon")
    ? "weapon"
    : vendor.deals.includes("armor")
      ? "armor"
      : vendor.deals.includes("gear")
        ? "gear"
        : undefined;
  const specialties = shelf.filter((item) => item.kind === kind && item.available && !item.pickup);
  return (
    specialties.find((item) => item.affordable && vendor.signature.includes(item.itemId)) ??
    specialties.find((item) => item.affordable) ??
    specialties.find((item) => vendor.signature.includes(item.itemId)) ??
    specialties[0] ??
    usual
  );
}

/** Accent palette for counters with distinct shop art and presentation. */
export function counterPalette(vendorId: string) {
  switch (vendorId) {
    case "gun_shop@e7":
      return "pawn";
    case "street@h4":
      return "bodega";
    case "armorer@g15":
      return "armor";
    default:
      if (vendorId.startsWith("home@")) return "furniture";
      if (vendorId.startsWith("armorer@")) return "armor";
      if (vendorId.startsWith("gun_shop@")) return "range";
      if (vendorId !== "street@k3" && vendorId.startsWith("street@")) return "market";
      return undefined;
  }
}

const COUNTER_PAINTINGS: Record<string, string> = {
  "home@h3": "/images/home-goods/steves-shed.webp",
  "gun_shop@w1": "/images/shops/faisals-drawer.webp",
  "armorer@t2": "/images/shops/armory-plate-racks.webp",
  "gun_shop@d3": "/images/shops/toggles-temple-counter.webp",
  "home@r2": "/images/shops/oasis-home-gallery.webp",
  "street@o3": "/images/shops/ganymede-counter.webp",
};

export function counterImage(vendor: Vendor, showKeeper = true): string | null {
  const painting = showKeeper ? COUNTER_PAINTINGS[vendor.id] : undefined;
  return painting ?? (vendor.place ? placeImage(vendor.place) : null);
}

export function homeCollection(shop: ShopController) {
  const pieces = piecesAt(shop.vendor.place ?? "");
  return shop.furniture
    ? pieces
    : pieces.filter((piece) => piece.offer === "always" || piece.offer === "weekly");
}

/** A place's painting, the wide cut, or null when it has none. */
export function placeImage(placeKey: string): string | null {
  const slug = PLACE_DOSSIERS[placeKey]?.image;
  return slug ? `/images/places/${slug}.webp` : null;
}

/** The small cut, for thumbnails. */
export function placeThumb(placeKey: string): string | null {
  const slug = PLACE_DOSSIERS[placeKey]?.image;
  return slug ? `/images/places/${slug}-640.webp` : null;
}

export function greeting(shop: ShopController, item?: StockedItem) {
  if (shop.vendor.keeper && !shop.keeper) return "Someone else is minding the counter today.";
  if (item?.pickup) return "Right where I put it. Still got the tag on.";
  switch (shop.vendor.id) {
    case "home@h3":
      if (item?.panel)
        return item.panel.damage
          ? "You want the holes filled, or are we telling people?"
          : "Kept the timetable. Figured you’d want that bit.";
      if (shop.boughtDog) return "How’s the dog? Still chasing the lift?";
      if (item?.itemId === "borrowed_sun") return "Go on. Tell me what time it is under there.";
      if (item?.itemId === "cab_light") return "Kept the meter. You decide who rides.";
      return "Pick a spot for it. I’ll take care of the stairs.";
    case "street@k3":
      return item?.itemId === "rabbit"
        ? "Hold my coffee. Actually, move it."
        : "Shake it first. Hear that? That’s the expensive bit.";
    case "gun_shop@d3":
      return item?.itemId === "last_stop"
        ? "Transit cut the route. I kept the stop."
        : "Pick a distance. The lane’s yours.";
  }
  return shop.vendor.line;
}

export function tag(item: StockedItem, shop: ShopController) {
  if (item.pickup) return "Ready for pickup";
  if (item.panel) return "From your fight";
  if (item.key === "resold") return "Previously sold";
  if (item.forYou) return "You asked for this";
  if (item.key === "special") return "One this week";
  if (shop.fresh.some((i) => i.itemId === item.itemId && i.kind === item.kind))
    return "Back in stock";
  if (item.layer === "find") return "Off the street";
  if (item.layer === "piece") return "On the floor";
  if (item.key === "back_room") return "From the back";
  return stockMark(item)?.text ?? "On the counter";
}

export function shortLine(item: StockedItem) {
  if (item.panel)
    return `Your panel from ${item.panel.place}, day ${item.panel.day}. The Shed welds the legs on.`;
  if (item.pickup) return `${item.pickup.deposit}eb paid. Pick up by day ${item.pickup.until}.`;
  switch (item.itemId) {
    case "rabbit":
      return "Break a pin on you or a friend in sight. One action, one use.";
    case "last_stop":
      return "Put up cover. Bring it home if it survives the fight.";
    case "borrowed_sun":
      return "A square of morning at 2 a.m. Your cat gets first dibs.";
    case "cab_light":
      return "Flips to HIRED when somebody takes the sofa.";
    case "dock":
      return "Set down his dock and he’ll meet you at the door.";
  }
  const gadget = findCard(item.itemId);
  if (gadget) return gadget.contract;
  if (item.kind === "weapon") {
    const w = getWeapon(item.itemId);
    return [w.damage, w.magazine && w.magazine + " rounds", w.concealable ? "Concealable" : null]
      .filter(Boolean)
      .join(" · ");
  }
  if (item.kind === "armor") {
    const armor = getArmor(item.itemId);
    return [armor.sp !== null ? `${armor.sp} SP` : null, armor.locations.join(", ")]
      .filter(Boolean)
      .join(" · ");
  }
  return goodOf(item.itemId)?.line || "Check what it does and what you’ll pay.";
}

export const eb = (amount: number) => amount.toLocaleString("en-US") + " eb";
/** The number is a visual shorthand only. Payments always use the whole ledger identity. */
export function claimNumber(hold: Hold) {
  const digits = hold.receiptId?.replace(/\D/g, "");
  return (digits || String(hold.day)).slice(-3).padStart(3, "0");
}

export const packLabel = (form: AmmoForm) =>
  form === "rounds" ? ammoPerPrice(form) + " rounds" : form === "grenade" ? "Grenade" : "Rocket";

export function itemLine(item: StockedItem, shop: ShopController) {
  if (
    !item.available ||
    item.pickup ||
    item.forYou ||
    item.layer === "back_room" ||
    item.key === "resold"
  )
    return tag(item, shop);
  const find = findCard(item.itemId);
  if (find) return find.tags;
  if (item.itemId === "marrows_mug") return "Only at The Swap";
  if (item.kind === "ammunition") return ammoForms(item.itemId).map(packLabel).join(" / ");
  return stockMark(item)?.text ?? "Always carried";
}

/** What a catalog thing does, in its own printed words. */
export function printedText(kind: string, itemId: string): string | null {
  try {
    const raw = catalogItem(kind as never, itemId) as {
      description?: string | null;
      notes?: string | null;
    };
    return raw.description ?? raw.notes ?? null;
  } catch {
    return null;
  }
}
