import {
  catalogItem,
  hasFlag,
  hasFullCounter,
  readCounterTalk,
  shopBarred,
  shopsAt,
} from "@/engine";
import { goodOf } from "@/engine/homeRoom";
import { standingAt } from "@/features/campaign/favours";
import { loadShopEvents, shopShelf, type StockedItem } from "@/features/campaign/shopping";
import { keeperOf } from "@/features/campaign/theDead";
import { liveRoleAbility } from "@/features/play/roleAbilityModel";
import { listCampaignFlags } from "@/lib/backend";
import type { GmAsk } from "./gm/schema";
import type { LifeBundle } from "./lifeBundleOps";

export const MARROWS_MUG_DENT =
  "Rabbit clipped it on a test run. The mug hit the edge of the bench.";

const TOP_PRICE = /\b(?:most expensive|priciest|highest[- ]priced|top[- ]priced)\b/i;
const MUG = /\b(?:mug|coffee cup)\b/i;
const DAMAGE = /\b(?:dent\w*|chip\w*|crack\w*|happen\w*|knock\w*)\b/i;
const NAME_IT =
  /\b(?:name (?:it|the (?:item|piece|thing))|what(?:['’]s| is) (?:it|the name)|which (?:one|item|piece))\b/i;
const STOCK_QUESTION =
  /\b(?:how much|price (?:of|for|on)|what does .+ cost|in stock|do you (?:have|carry|sell))\b/i;

const wordsOf = (text: string) =>
  ` ${text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()} `;

function stockDetails({ kind, itemId }: StockedItem): string | undefined {
  if (kind === "home") return goodOf(itemId)?.line;
  const item = catalogItem(kind, itemId);
  if ("description" in item && item.description) return item.description;
  if ("notes" in item && item.notes) return item.notes;
  if ("damage" in item) return `${item.category} · ${item.damage} damage · ROF ${item.rof}`;
  if ("unit" in item) return item.unit;
  return;
}

export async function counterConversation(
  bundle: LifeBundle,
  player: string,
  replyTo?: string,
): Promise<GmAsk["counter"]> {
  const top = TOP_PRICE.test(player);
  const mug = MUG.test(player) && DAMAGE.test(player);
  const stockQuestion = STOCK_QUESTION.test(player);
  // In Life itself, only an unambiguous question about this counter stays here.
  if (!replyTo && !top && !mug && !stockQuestion && !NAME_IT.test(player)) return;
  const here = standingAt(bundle.campaign);
  if (!here) return;
  const vendors = shopsAt(here);
  const question = wordsOf(player);
  const namedVendors = vendors.filter(
    ({ label, keeper }) =>
      question.includes(wordsOf(label)) || (!!keeper && question.includes(wordsOf(keeper.name))),
  );
  const vendor = replyTo
    ? vendors.find(({ id }) => id === replyTo)
    : vendors.length === 1
      ? vendors[0]
      : namedVendors.length === 1
        ? namedVendors[0]
        : undefined;
  if (!vendor || !hasFullCounter(vendor.id) || hasFlag(bundle.places[here], "shut")) return;
  const keeper = keeperOf(vendor, bundle.dead);
  if (!keeper || (mug && here !== "k3" && !replyTo)) return;
  const recent = bundle.events
    .flatMap((event) => {
      const talk = event.type === "life_narration" && readCounterTalk(event.data);
      return talk && talk.vendorId === vendor.id && talk.keeper === keeper.name && event.summary
        ? [{ player: talk.player, scene: event.summary }]
        : [];
    })
    .slice(-3);
  const last = recent.at(-1);
  const priceQuestion = top
    ? player
    : NAME_IT.test(player) && last && TOP_PRICE.test(last.player)
      ? last.player
      : undefined;
  if (!replyTo && !priceQuestion && !mug && !stockQuestion) return;

  const campaignId = bundle.campaign.id;
  const day = bundle.clock.day;
  const cash = bundle.vitals.eurobucks;
  const [events, flags] = await Promise.all([
    loadShopEvents(campaignId),
    listCampaignFlags(campaignId),
  ]);
  if (shopBarred(events, here, day)) return;
  const role = liveRoleAbility(bundle.character);
  const { shelf } = shopShelf({
    vendor,
    campaignId,
    day,
    eurobucks: cash,
    context: { events, flags, places: bundle.places },
    operatorRank: role?.info.abilityId === "operator" ? role.rank : 0,
  });
  const stock = shelf
    .filter((item) => item.available && !item.pickup)
    .sort((a, b) => b.price - a.price);
  const affordable = /\b(?:can afford|in my budget|within my budget)\b/i.test(priceQuestion ?? "");
  const highest = affordable ? stock.find(({ price }) => price <= cash) : stock[0];
  const hasMug = here === "k3";
  const matches = stockQuestion
    ? shelf.filter((item) => !item.pickup && question.includes(wordsOf(item.name)))
    : [];
  // A short name can be part of a longer one, such as Armorjack and Light Armorjack.
  const precise = matches.filter(
    (item) =>
      !matches.some(
        (other) =>
          other.name.length > item.name.length && wordsOf(other.name).includes(wordsOf(item.name)),
      ),
  );
  const named = precise.length === 1 ? precise[0] : undefined;
  if (!replyTo && stockQuestion && !priceQuestion && !mug && !named) return;
  const exactReply = priceQuestion
    ? highest
      ? `“${highest.name}. ${highest.price.toLocaleString("en-US")} eb.”${highest.price > cash ? ` You’re ${(highest.price - cash).toLocaleString("en-US")} eb short.` : ""}`
      : affordable
        ? "“I’ve got nothing on the shelf in that budget today.”"
        : "“Nothing left for sale on this shelf today.”"
    : hasMug && mug
      ? `“${MARROWS_MUG_DENT}”`
      : named
        ? named.available
          ? `“${named.name}. ${named.price.toLocaleString("en-US")} eb.”`
          : `“${named.name} is off the shelf right now.”`
        : undefined;
  const words = `${player}\n${last?.scene ?? ""}`.toLowerCase();
  const mentioned = stock.filter(({ name }) => words.includes(name.toLowerCase()));
  const withinBudget = stock.filter(({ price }) => price <= cash).slice(0, 4);
  return {
    vendorId: vendor.id,
    keeper: keeper.name,
    description: keeper.who,
    cash,
    recent,
    shelf: [...new Set([...mentioned, ...withinBudget, ...stock])]
      .slice(0, 12)
      .map((item) => ({ name: item.name, eb: item.price, details: stockDetails(item) })),
    ...(hasMug && { mug: MARROWS_MUG_DENT }),
    ...(exactReply && { exactReply }),
  };
}
