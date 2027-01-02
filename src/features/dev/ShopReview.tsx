/**
 * `/shop-review`: the Counter from static fixtures, for looking at it.
 *
 * Renders the shipping `CounterView` with a controller built from the engine's
 * own shelf functions and sample state, so the layout can be checked and
 * screenshotted with no account, database or model call. It is not a second
 * shop: buying here changes nothing but a message. `?shop=d3|k3|t2`,
 * `&known=0` for a stranger, `&away=1` for somewhere that sells nothing.
 */
import { lastRefill, type CounterKit } from "@/engine/skirmish/counter";
import { carriedKit } from "@/features/play/carriedKit";
import { keeperImage } from "@/features/life/shop/keeperArt";
import { useMemo, useState } from "react";
import {
  FIXER_VENDOR,
  gadgetId,
  getVendor,
  hasFullCounter,
  holdDeposit,
  nearestShops,
  rangeTrial,
  weaponProfile,
  priceStock,
  saleQuote,
  type SaleQuote,
  daysToRestock,
  shopsAt,
  shopStock,
  shopQuote,
  type ShopQuote,
  type QuoteOptions,
  type Hold,
  HAGGLE_PITCH_MODIFIER,
  haggleRead,
  opposedPercent,
  type SkillCheckActor,
} from "@/engine";
import { moveIn, spaceFor } from "@/engine/homeRoom";
import { rollHaggle, sellOffers } from "@/features/campaign/shopping";
import type { StockedItem } from "@/features/campaign/shopping";
import { CounterView } from "@/features/life/shop/CounterView";
import { counterImage, placeThumb } from "@/features/life/shop/shopViewModel";
import type { HaggleScene, ShopController, ShopMessage } from "@/features/life/useShop";
import type { CampaignInventoryItem } from "@/lib/backend";

const SEED = "shop-review";

/** A made-up sheet for the review's haggle: COOL 5, Trading 4 (base 9). */
const REVIEW_ACTOR: SkillCheckActor = {
  stats: { cool: 5 },
  skills: [{ skillId: "trading", level: 4 }],
};
const DAY = 9;

function query(): URLSearchParams {
  return new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
}

const KIT: CampaignInventoryItem[] = [
  {
    id: "r1",
    item_id: "heavy_pistol",
    kind: "weapon",
    slot: "weapon",
    ammo_loaded: null,
    quantity: 1,
    equipped: true,
  },
  {
    id: "r2",
    item_id: "kevlar",
    kind: "armor",
    slot: "body",
    current_sp: null,
    quantity: 1,
    equipped: true,
  },
  {
    id: "r3",
    item_id: gadgetId("hush_wrap", "quiet", "none", 4),
    kind: "gear",
    slot: "gear",
    quantity: 1,
    equipped: false,
  },
  { id: "r4", item_id: "medscanner", kind: "gear", slot: "gear", quantity: 1, equipped: false },
] as unknown as CampaignInventoryItem[];

export function ShopReview() {
  const q = query();
  const placeKey = q.get("shop") ?? "d3";
  const known = q.get("known") !== "0";
  const away = q.get("away") === "1";
  const vendors = useMemo(
    () => (away ? [FIXER_VENDOR] : [...shopsAt(placeKey), FIXER_VENDOR]),
    [away, placeKey],
  );
  const [vendorId, setVendorId] = useState(
    () => vendors.find((v) => v.id === q.get("vendor"))?.id ?? vendors[0]!.id,
  );
  const [reply, setReply] = useState<string | null>(null);
  const [message, setMessage] = useState<ShopMessage | null>(null);
  const [interests, setInterests] = useState<string[]>(known ? ["quiet"] : []);
  const [fixerChosen, setFixerChosen] = useState(false);
  const [haggleDone, setHaggleDone] = useState<HaggleScene | null>(null);
  const vendor = vendors.find((v) => v.id === vendorId) ?? vendors[0]!;
  const fullCounter = hasFullCounter(vendor.id);
  const kit: CounterKit = {
    role: "solo",
    name: "On the lane",
    hp: 40,
    hpMax: 40,
    sp: 0,
    body: 6,
    move: 6,
    brawl: 9,
    blades: [],
    chrome: [],
    spare: {},
    grenades: {},
    injury: null,
    guns: [{ id: "r1", itemId: "heavy_pistol", loaded: 7, total: 12 }],
  };
  const pickup = known && q.get("pickup") === "rabbit" && vendor.id === "street@k3";
  const eurobucks = pickup ? 1830 : 1840;

  const seed =
    q.get("seed") ??
    (vendor.id === "gun_shop@d3"
      ? "shopping-review-0"
      : vendor.id === "home@h3" || vendor.id === "street@k3"
        ? "shopping-review-7"
        : SEED);
  const day = Math.max(1, Math.trunc(Number(q.get("day")) || DAY));
  // A separate return visit. Recreate the original offer from the review shelf.
  const parcel = useMemo(() => {
    if (!pickup) return null;
    const rabbit = shopStock({ vendor, seed, day: DAY, regular: known, backRoomOpen: known }).find(
      (i) => i.itemId === "rabbit",
    );
    if (!rabbit) return null;
    const { hold } = shopQuote(
      vendor,
      priceStock(rabbit, eurobucks),
      { day: DAY, cash: eurobucks, charged: false, inventory: KIT },
      { hold: true },
    );
    return hold && day >= hold.day && day <= hold.until
      ? { ...hold, receiptId: "sample-041" }
      : null;
  }, [vendor, seed, known, pickup, eurobucks, day]);
  const shelf = useMemo<StockedItem[]>(() => {
    const stock = shopStock({
      vendor,
      seed,
      day,
      regular: known,
      backRoomOpen: known,
      held: parcel,
    });
    return stock.map((i) =>
      priceStock(
        i,
        eurobucks,
        haggleDone?.vendorId === vendor.id && haggleDone.won ? haggleDone.percent : 0,
        parcel,
      ),
    );
  }, [vendor, known, seed, day, haggleDone, parcel, eurobucks]);

  const hold: Hold | null =
    parcel ??
    (known && q.get("hold") === "1"
      ? {
          vendorId: "gun_shop@l5",
          vendorLabel: "The Quartermaster",
          kind: "weapon",
          itemId: "assault_rifle",
          name: "Assault Rifle",
          price: 500,
          deposit: holdDeposit(500),
          day: Math.max(1, day - 2),
          until: day + 5,
        }
      : null);

  const say = (text: string) =>
    setMessage({ tone: "bought", text: `${text} (review only: nothing was saved)` });

  const shop = {
    vendor,
    day,
    vendors,
    atShop: vendors.length > 1,
    fixerChosen,
    chooseFixer: () => setFixerChosen(true),
    setVendor: (id: string) => setVendorId(id),
    hagglePercent: 5,
    haggleSpent: haggleDone?.vendorId === vendor.id,
    haggleDiscount: haggleDone?.won && haggleDone.vendorId === vendor.id ? haggleDone.percent : 0,
    room: moveIn(),
    kit,
    shopper: { name: "Zero", campaignId: "shop-review", minute: 1274 },
    refill:
      vendor.id === "street@k3" && known
        ? lastRefill(
            [
              {
                type: "purchase",
                data: {
                  vendorId: vendor.id,
                  kind: "ammunition",
                  itemId: "basic_ammo",
                  day: 2,
                  quantity: 2,
                  cost: 20,
                  form: "rounds",
                },
              },
            ],
            shelf,
            kit,
          )
        : null,
    attackWith: (id: string) => ({
      skillLabel: weaponProfile(id).skillName,
      statLabel: "REF",
      statValue: 7,
      skillValue: 7,
      total: 14,
    }),
    // The real roll, on the review's own made-up sheet: Trading 4, COOL 5.
    rollHaggle: (approachId: string) => {
      const outcome = rollHaggle({
        vendorId: vendor.id,
        actor: REVIEW_ACTOR,
        actorName: "You",
        isFixer: false,
        operatorRank: 0,
        approachId,
      });
      const side = (r: typeof outcome.result.actor) => ({
        total: r.total,
        rolls: r.rolls,
        critical: r.critical,
        formula: r.formula,
        modifiers: r.modifiers,
      });
      const scene: HaggleScene = {
        vendorId: vendor.id,
        approachId,
        won: outcome.won,
        percent: outcome.percent,
        tie: outcome.result.tie,
        margin: outcome.result.margin,
        yours: side(outcome.result.actor),
        theirs: side(outcome.result.opponent),
      };
      setHaggleDone(scene);
      return scene;
    },
    haggleSetup: {
      base: 9,
      against: vendor.haggle.cool + vendor.haggle.trading,
      pitch: HAGGLE_PITCH_MODIFIER,
      readSkill: "Human Perception",
      readLevel: known ? 6 : 2,
      ...haggleRead(vendor, known ? 6 : 2),
    },
    haggleOdds: opposedPercent(9, vendor.haggle.cool + vendor.haggle.trading),
    lastHaggle: haggleDone,
    keeper: vendor.keeper ? { ...vendor.keeper, image: keeperImage(vendor.id) } : null,
    operatorRank: 0,
    shelf,
    fresh: [],
    backRoomClosed: !known && vendor.backRoom.length > 0,
    restockIn: daysToRestock(day),
    loading: false,
    eurobucks,
    message,
    clearMessage: () => setMessage(null),
    busy: false,
    hold,
    knowsYou: known,
    interests,
    setInterests,
    orders: [],
    bag: carriedKit(KIT),
    payment: {
      charged: false,
      retry: null,
      saving: false,
      pending: null,
      end: () => {},
      quote: (item: StockedItem, options: QuoteOptions = {}) =>
        shopQuote(vendor, item, { day, cash: eurobucks, charged: false, inventory: KIT }, options),
      submit: async (quote: ShopQuote, refill = false) => {
        setMessage({
          tone: "bought",
          text:
            (quote.hold ? `They will hold ${quote.what}.` : `Bought ${quote.what}.`) +
            " (review only: nothing was saved)",
          receipt: { deal: quote, refill, preview: true },
        });
        return true;
      },
    },
    callOffHold: () => say("Back on the shelf."),
    word: [],
    tryOnRange: (itemId: string) => rangeTrial(itemId, 14),
    furniture: vendor.deals.includes("home"),
    piecesHad: known ? 3 : 1,
    spaceFor: (good: string) => spaceFor(moveIn(), good),
    recordOf: (row: { id: string }) =>
      row.id === "r1"
        ? "Bought at Toggle's Temple, day 3 · 14 shots, 9 hit."
        : row.id === "r3"
          ? "used 2 times."
          : null,
    reload: () => say("Loaded."),
    reloadable: [],
    spareRounds: 0,
    offers: sellOffers(vendor, KIT),
    quoteSale: (row: CampaignInventoryItem) => saleQuote(vendor, row, day, eurobucks),
    sell: async (deal: SaleQuote) => {
      setMessage({
        tone: "bought",
        text: `Sample sale · ${deal.name}`,
        saleReceipt: { deal, preview: true },
      });
      return true;
    },
    endVisit: () => setMessage(null),
  } as unknown as ShopController;

  return (
    <main
      className={fullCounter ? "mx-auto max-w-[100rem]" : "mx-auto max-w-[74rem] px-3 py-4 sm:px-6"}
    >
      <p className="mb-2 text-xs text-text-muted">
        Counter preview · Day {day} · Sample character · No saves
      </p>
      <CounterView
        shop={shop}
        image={counterImage(vendor)}
        near={nearestShops(placeKey).slice(0, 4)}
        imageOf={placeThumb}
        onClose={() => say("Left.")}
        onTravel={(key) => say(`Travelled to ${key}.`)}
        onTalk={() => say("Back to the scene.")}
        talk={{
          onSay: async (text) => {
            if (vendor.id === "street@k3")
              setReply("Preview only. In Life the shopkeeper will respond to your words.");
            else if (fullCounter) setReply(`You said: ${text} (review only: nothing was saved)`);
            else say(`You said: ${text}`);
            return true;
          },
          busy: false,
          last: fullCounter
            ? reply
            : "The vendor flicks ash into an empty bean tin and nods at the case. 'Looking to scrap, build, or just browsing the bench?'",
          waitingOnRoll: false,
          onScene: () => say("Back to the scene."),
        }}
      />
    </main>
  );
}
